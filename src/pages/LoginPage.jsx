import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import logoImg from '../assets/logo.png';

export default function LoginPage({ toggleDark, darkMode }) {
    const navigate = useNavigate();
    const timerRef = useRef(null);

    const [form, setForm] = useState({
        email: '',
        password: '',
        remember: false,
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

    const getLoginErrorMessage = (err) => {
        const msg = (err?.message || '').toLowerCase();

        if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
            return 'Email atau kata sandi salah, atau akun belum terdaftar.';
        }
        if (msg.includes('invalid email') || msg.includes('valid email')) {
            return 'Format email tidak valid. Contoh yang benar: nama@email.com.';
        }
        if (msg.includes('rate limit') || msg.includes('too many requests')) {
            return 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.';
        }
        if (msg.includes('network') || msg.includes('fetch')) {
            return 'Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.';
        }
        return err?.message || 'Email atau kata sandi salah, atau akun belum terdaftar.';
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

        const cleanEmail = form.email.trim().toLowerCase();

        if (!cleanEmail) {
            setError('Email wajib diisi.');
            return;
        }
        if (!form.password) {
            setError('Kata sandi wajib diisi.');
            return;
        }

        setLoading(true);
        try {
            const { data, error: signInError } = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password: form.password,
            });

            if (signInError) {
                throw signInError;
            }

            if (data?.session) {
                setSuccess('Berhasil masuk! Mengarahkan ke dashboard...');
                navigate('/dashboard', { replace: true });
            } else {
                setLoading(false);
                setError('Sesi masuk tidak ditemukan. Silakan coba masuk kembali.');
            }
        } catch (err) {
            setError(getLoginErrorMessage(err));
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex flex-col-reverse lg:flex-row bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            {/* Kolom Form Login (Di bawah panel hijau saat mobile, di kiri saat desktop) */}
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

                <div className="w-full max-w-md mx-auto my-8">
                    <Link
                        to="/"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 mb-6 transition"
                    >
                        <span>←</span>
                        <span>Kembali ke beranda</span>
                    </Link>

                    <div className="mb-2">
                        <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                            SELAMAT DATANG
                        </span>
                    </div>

                    <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        Masuk ke akun Kasiraya
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 mb-6">
                        Masukkan detail akun Anda untuk mulai melayani transaksi kasir.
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
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                Email
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={form.email}
                                onChange={handleChange}
                                placeholder="maya@kasiraya.id"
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
                                    placeholder="••••••••••••"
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

                        <div className="flex items-center pt-0.5">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                                <input
                                    type="checkbox"
                                    name="remember"
                                    checked={form.remember}
                                    onChange={handleChange}
                                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                                />
                                <span>Ingat saya</span>
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
                        >
                            <span>{loading ? 'Memeriksa akun...' : 'Masuk ke Kasir'}</span>
                            <span aria-hidden="true">→</span>
                        </button>

                        <p className="pt-1 text-center text-xs text-slate-600 dark:text-slate-400">
                            Belum punya akun?{' '}
                            <Link
                                to="/register"
                                className="font-semibold text-teal-600 hover:underline dark:text-teal-400"
                            >
                                Daftar gratis
                            </Link>
                        </p>
                    </form>
                </div>

                <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
                    © 2026 Kasiraya. Satu Kasir, Segala Usaha.
                </footer>
            </div>

            {/* Panel Hijau Alur Kasir (Di atas saat mobile, di kanan saat desktop) */}
            <div className="flex w-full lg:w-1/2 flex-col justify-center items-center bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-950 text-white px-6 py-8 sm:p-12 relative overflow-hidden">
                <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[28px] border-teal-500/15" />
                <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border-[24px] border-teal-400/10" />

                <div className="relative z-10 w-full max-w-md space-y-5 sm:space-y-6">
                    <span className="inline-block rounded-full bg-teal-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200">
                        ALUR KASIR & STRUK
                    </span>

                    <h2 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight text-white">
                        Proses transaksi kasir hingga cetak struk lebih praktis
                    </h2>

                    <p className="text-sm leading-relaxed text-teal-100/90">
                        Pilih produk pesanan, hitung total dan kembalian secara otomatis, lalu cetak struk transaksi untuk pelanggan dalam hitungan detik.
                    </p>

                    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5 backdrop-blur-xs">
                        <p className="text-xs font-semibold uppercase tracking-wider text-teal-200 mb-3">
                            Alur transaksi di kasir:
                        </p>
                        <ol className="space-y-3 text-sm text-teal-50">
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500/25 text-xs font-bold text-teal-200">
                                    1
                                </span>
                                <span>Pilih item produk dan atur jumlah pesanan pelanggan</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500/25 text-xs font-bold text-teal-200">
                                    2
                                </span>
                                <span>Proses pembayaran dan cek kembalian secara otomatis</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500/25 text-xs font-bold text-teal-200">
                                    3
                                </span>
                                <span>Cetak struk transaksi dan perbarui stok secara langsung</span>
                            </li>
                        </ol>
                    </div>

                    <p className="text-xs leading-relaxed text-teal-200/80">
                        Riwayat transaksi dan struk tersimpan rapi agar kasir bekerja cepat tanpa antrean menumpuk.
                    </p>
                </div>
            </div>
        </div>
    );
}
