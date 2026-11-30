import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase.js';

const AuthContext = createContext({
  user: null,
  session: null,
  profilGerai: null,
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [profilGerai, setProfilGerai] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadStoreProfile = useCallback(async (currentUser) => {
    if (!currentUser) {
      setProfilGerai(null);
      localStorage.removeItem('kasiraya_profil_gerai');
      return;
    }

    // Prioritaskan cari berdasarkan id auth.uid(), lalu fallback ke email_resmi
    let profileRow = null;

    const { data: byId, error: idError } = await supabase
      .from('profil_gerai')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle();

    if (!idError && byId) {
      profileRow = byId;
    } else if (currentUser.email) {
      const { data: byEmail, error: emailError } = await supabase
        .from('profil_gerai')
        .select('*')
        .eq('email_resmi', currentUser.email)
        .maybeSingle();

      if (emailError) {
        console.warn('Failed to load store profile:', emailError.message);
      } else {
        profileRow = byEmail;
      }
    }

    setProfilGerai(profileRow);
    if (profileRow) {
      localStorage.setItem('kasiraya_profil_gerai', JSON.stringify(profileRow));
      window.dispatchEvent(new CustomEvent('kasiraya:profile-updated', { detail: profileRow }));
    } else {
      localStorage.removeItem('kasiraya_profil_gerai');
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const syncAuthState = async (sess, event = '') => {
      if (!mounted) return;
      const nextSession = sess ?? null;
      const nextUser = nextSession?.user ?? null;

      setSession(nextSession);
      setUser(nextUser);

      if (event === 'SIGNED_OUT' || !nextUser) {
        setProfilGerai(null);
        localStorage.removeItem('kasiraya_profil_gerai');
        if (event === 'SIGNED_OUT') {
          window.dispatchEvent(new Event('kasiraya:auth-reset'));
        }
      } else {
        await loadStoreProfile(nextUser);
      }

      if (mounted) {
        setLoading(false);
      }
    };

    const init = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Failed to get initial session:', error.message);
        }
        await syncAuthState(data?.session ?? null, 'INITIAL_SESSION');
      } catch (err) {
        console.warn('Auth init error:', err);
        if (mounted) {
          setLoading(false);
        }
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange((event, sess) => {
      syncAuthState(sess, event);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [loadStoreProfile]);

  const clearSessionData = () => {
    setProfilGerai(null);
    try { localStorage.removeItem('kasiraya_profil_gerai'); } catch {}
    window.dispatchEvent(new Event('kasiraya:auth-reset'));
  };

  const value = {
    user,
    session,
    profilGerai,
    loading,
    clearSessionData,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};