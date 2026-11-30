import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import logoImg from '../assets/logo.png';

export default function RegisterPage({ toggleDark, darkMode }) {
  const navigate = useNavigate();
  const timerRef = useRef(null);

  const [form, setForm] = useState({
    fullName: '',
    storeName: '',
    email: '',
    password: '',
    agreed: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const getRegisterErrorMessage = (err) => {
    const msg = (err?.message || '').toLowerCase();

    if (
      msg.includes('already registered') ||
      msg.includes('already exists') ||
      msg.includes('user already') ||
      msg.includes('email_exists')
    ) {
      return 'Email ini sudah pernah didaftarkan. Silakan masuk menggunakan akun tersebut atau gunakan email lain.';
    }
    if (msg.includes('password') && (msg.includes('6') || msg.includes('short') || msg.includes('least'))) {
      return 'Kata sandi minimal harus 6 karakter.';
    }
    if (msg.includes('invalid email') || msg.includes('valid email') || msg.includes('email address')) {
      return 'Format email tidak valid. Contoh yang benar: nama@email.com.';
    }
    if (msg.includes('rate limit') || msg.includes('too many requests')) {
      return 'Terlalu banyak percobaan pendaftaran. Tunggu sebentar lalu coba lagi.';
    }
    if (msg.includes('network') || msg.includes('fetch')) {
      return 'Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.';
    }

    return err?.message || 'Terjadi kesalahan saat mendaftar. Silakan coba lagi.';
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setError('');
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError('');
    setSuccess('');

    const cleanName = form.fullName.trim();
    const cleanStore = form.storeName.trim();
    const cleanEmail = form.email.trim().toLowerCase();

    if (!cleanName || !cleanStore) {
      setError('Nama lengkap dan nama usaha wajib diisi.');
      return;
    }

    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setError('Format email tidak valid. Contoh yang benar: nama@email.com.');
      return;
    }

    if (form.password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }

    if (!form.agreed) {
      setError('Anda harus menyetujui Ketentuan Layanan dan Kebijakan Privasi terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: form.password,
        options: {
          data: {
            full_name: cleanName,
            store_name: cleanStore,
          },
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      const isAlreadyRegistered =
        Array.isArray(signUpData?.user?.identities) && signUpData.user.identities.length === 0;

      if (isAlreadyRegistered) {
        setError('Email ini sudah pernah didaftarkan. Silakan masuk menggunakan akun tersebut atau gunakan email lain.');
        setLoading(false);
        return;
      }

      let activeSession = signUpData?.session || null;

      if (!activeSession) {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: form.password,
        });
        if (!signInError && signInData?.session) {
          activeSession = signInData.session;
        }
      }

      if (activeSession) {
        const { data: existingProfile } = await supabase
          .from('profil_gerai')
          .select('id')
          .eq('email_resmi', cleanEmail)
          .maybeSingle();

        if (!existingProfile) {
          const { error: insertError } = await supabase.from('profil_gerai').insert({
            nama_administrator: cleanName,
            role_pengguna: 'Admin',
            nama_toko: cleanStore,
            email_resmi: cleanEmail,
            no_whatsapp: '',
            jam_operasional: '',
            alamat_gerai: '',
          });

          if (insertError) {
            console.warn('Gagal menyimpan profil awal ke profil_gerai:', insertError.message);
          }
        }

        setSuccess('Pendaftaran berhasil! Mengarahkan ke dashboard...');
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 250);
      } else {
        setLoading(false);
        setSuccess('Akun berhasil dibuat. Silakan cek email untuk konfirmasi lalu masuk.');
      }
    } catch (err) {
      setError(getRegisterErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col-reverse lg:flex-row bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Kolom Form Register (Di bawah panel hijau saat mobile, di kiri saat desktop) */}
      <div className="flex-1 flex flex-col justify-between px-6 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="flex shrink-0 items-center">
            <img
              src={logoImg}
              alt="Kasiraya - Satu Kasir, Segala Usaha"
              className="h-14 sm:h-16 w-auto max-w-none object-contain bg-transparent"
            />
          </Link>

          <button
            type="button"
            onClick={toggleDark}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>{darkMode ? '☀' : '☾'}</span>
            <span>{darkMode ? 'Mode terang' : 'Mode gelap'}</span>
          </button>
        </div>

        <div className="w-full max-w-md mx-auto my-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 mb-6 transition"
          >
            <span>←</span>
            <span>Kembali ke beranda</span>
          </Link>

          <div className="mb-2">
            <span className="inline-block rounded-md bg-teal-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              DAFTAR GRATIS
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Mulai kelola usaha Anda
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 mb-6">
            Buat akun dan nikmati semua fitur Kasiraya.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama lengkap
                </label>
                <input
                  type="text"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Contoh: Maya Putri"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama usaha
                </label>
                <input
                  type="text"
                  name="storeName"
                  value={form.storeName}
                  onChange={handleChange}
                  placeholder="Contoh: Kedai Nusantara"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Email
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="nama@email.com"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Kata sandi
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? '🙈' : '👁'}
                </button>
              </div>
            </div>

            <div className="flex items-start pt-0.5">
              <label className="inline-flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  name="agreed"
                  checked={form.agreed}
                  onChange={handleChange}
                  required
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                />
                <span>
                  Saya menyetujui{' '}
                  <a href="#" className="font-semibold text-teal-600 hover:underline dark:text-teal-400">
                    Ketentuan Layanan
                  </a>{' '}
                  dan{' '}
                  <a href="#" className="font-semibold text-teal-600 hover:underline dark:text-teal-400">
                    Kebijakan Privasi
                  </a>
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              <span>{loading ? 'Mendaftarkan...' : 'Buat Akun Gratis'}</span>
              <span aria-hidden="true">→</span>
            </button>

            <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
              Sudah punya akun?{' '}
              <Link
                to="/login"
                className="font-semibold text-teal-600 hover:underline dark:text-teal-400"
              >
                Masuk di sini
              </Link>
            </p>
          </form>
        </div>

        <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
          © 2026 Kasiraya. Satu Kasir, Segala Usaha.
        </footer>
      </div>

      {/* Panel Hijau Kasiraya POS (Di atas saat mobile, di kanan saat desktop) */}
      <div className="flex w-full lg:w-1/2 flex-col justify-center items-center bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-950 text-white px-6 py-8 sm:p-12 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-teal-500/15" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border-[24px] border-teal-400/10" />

        <div className="relative z-10 w-full max-w-md space-y-3.5 sm:space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Kasiraya POS
          </h2>

          <p className="text-sm leading-relaxed text-teal-100/90">
            POS serbaguna untuk segala jenis usaha, mudah dipasang, data aman, dan terintegrasi.
          </p>

          <ol className="space-y-2 text-sm text-teal-50 list-decimal list-inside">
            <li>Buat akun & profil usaha</li>
            <li>Atur produk, kategori, dan stok awal</li>
            <li>Catat transaksi & pantau laporan harian</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
