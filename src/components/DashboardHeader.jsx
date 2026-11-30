import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

function cleanText(val) {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str === '' || str === '-' || str.toLowerCase() === 'null') return '';
  return String(val);
}

function getGreetingByHour(hour = new Date().getHours()) {
  if (hour >= 4 && hour <= 10) return 'Selamat pagi';
  if (hour >= 11 && hour <= 14) return 'Selamat siang';
  if (hour >= 15 && hour <= 17) return 'Selamat sore';
  return 'Selamat malam';
}

function formatDateId(date = new Date()) {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getInitials(name) {
  const cleaned = cleanText(name);
  if (!cleaned) return 'KA';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'KA';
}

export default function DashboardHeader({
  currentPageLabel = 'Dashboard',
  darkMode = false,
  toggleDark = () => { },
  profile = null,
}) {
  const navigate = useNavigate();
  const menuRef = useRef(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [greeting, setGreeting] = useState(() => getGreetingByHour());
  const [dateLabel, setDateLabel] = useState(() => formatDateId());
  const [headerProfile, setHeaderProfile] = useState(() => ({
    adminName: '',
    storeName: '',
    roleLabel: 'Pengguna',
    avatarUrl: '',
  }));

  const applyProfileData = useCallback((incoming) => {
    if (!incoming) return;
    setHeaderProfile((prev) => ({
      adminName:
        cleanText(incoming.adminName) ||
        cleanText(incoming.nama_administrator) ||
        prev.adminName,
      storeName:
        cleanText(incoming.storeName) ||
        cleanText(incoming.nama_toko) ||
        prev.storeName,
      roleLabel:
        cleanText(incoming.roleLabel) ||
        cleanText(incoming.role_pengguna) ||
        prev.roleLabel ||
        'Pengguna',
      avatarUrl:
        incoming.avatarUrl !== undefined
          ? cleanText(incoming.avatarUrl)
          : incoming.foto_profil !== undefined
            ? cleanText(incoming.foto_profil)
            : prev.avatarUrl,
    }));
  }, []);

  useEffect(() => {
    if (profile) {
      applyProfileData(profile);
    }
  }, [profile, applyProfileData]);

  const syncFromSupabaseAndStorage = useCallback(async () => {
    setGreeting(getGreetingByHour());
    setDateLabel(formatDateId());

    try {
      const cachedRaw = localStorage.getItem('kasiraya_profil_gerai');
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && typeof cached === 'object') {
          applyProfileData(cached);
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }

    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user || null;
    if (!user) return;

    const metaName = cleanText(user.user_metadata?.full_name || user.user_metadata?.name);
    const metaStore = cleanText(user.user_metadata?.store_name);

    let row = null;
    if (user.email) {
      const { data } = await supabase
        .from('profil_gerai')
        .select('nama_administrator, nama_toko, role_pengguna, foto_profil')
        .eq('email_resmi', user.email)
        .maybeSingle();
      row = data || null;
    }

    setHeaderProfile({
      adminName: cleanText(row?.nama_administrator) || metaName || 'Admin',
      storeName: cleanText(row?.nama_toko) || metaStore || '',
      roleLabel: cleanText(row?.role_pengguna) || 'Pengguna',
      avatarUrl: cleanText(row?.foto_profil),
    });
  }, [applyProfileData]);

  useEffect(() => {
    syncFromSupabaseAndStorage();

    const handleProfileUpdated = (e) => {
      if (e?.detail) {
        applyProfileData(e.detail);
      } else {
        syncFromSupabaseAndStorage();
      }
    };

    window.addEventListener('kasiraya:profile-updated', handleProfileUpdated);

    const channel = supabase
      .channel('realtime-header-profil-gerai')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profil_gerai' },
        () => {
          syncFromSupabaseAndStorage();
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('kasiraya:profile-updated', handleProfileUpdated);
      supabase.removeChannel(channel);
    };
  }, [applyProfileData, syncFromSupabaseAndStorage]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setDropdownOpen(false);
    try {
      localStorage.removeItem('kasiraya_profil_gerai');
    } catch {
      // Abaikan jika storage dibatasi
    }
    await supabase.auth.signOut();
    navigate('/');
  };

  const displayAdmin = headerProfile.adminName || 'Admin';
  const displayStore = headerProfile.storeName;
  const displayAvatar = headerProfile.avatarUrl;
  const displayRole = headerProfile.roleLabel || 'Pengguna';

  return (
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
      {/* Kiri: Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="font-medium text-slate-400 hover:text-teal-600 dark:text-slate-500 dark:hover:text-teal-400 transition cursor-pointer"
        >
          Kasiraya
        </button>
        <span className="text-slate-300 dark:text-slate-600">›</span>
        <span className="text-sm font-bold text-slate-800 dark:text-white">
          {currentPageLabel}
        </span>
      </nav>

      {/* Kanan: Sapaan, Toggle Tema, & Profil */}
      <div className="flex items-center gap-4">
        <div className="hidden md:block text-right leading-tight">
          <p className="text-xs font-bold text-slate-800 dark:text-white">
            {greeting}, {displayAdmin}!
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
            {displayStore ? `${displayStore} • ` : ''}
            {dateLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleDark}
          aria-label={darkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={darkMode ? 'Mode terang' : 'Mode gelap'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
        >
          <span aria-hidden="true">{darkMode ? '☀' : '☾'}</span>
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition cursor-pointer"
          >
            <div className="h-9 w-9 rounded-full border border-slate-200 bg-teal-50 dark:border-slate-700 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0">
              {displayAvatar ? (
                <img
                  src={displayAvatar}
                  alt={displayAdmin}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                  {getInitials(displayAdmin)}
                </span>
              )}
            </div>

            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-bold text-slate-800 dark:text-white">
                {displayAdmin}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {displayRole}
              </p>
            </div>

            <svg
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''
                }`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900 z-40 text-xs">
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  navigate('/pengguna');
                }}
                className="w-full px-3.5 py-2 text-left font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Kelola Profil & Gerai
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full px-3.5 py-2 text-left font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                Keluar Akun
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
