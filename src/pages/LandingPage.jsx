import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import logoKasiraya from '../assets/logo.png';

const BUSINESS_TYPES = [
  'Kedai Kopi',
  'Toko Retail',
  'Rumah Makan',
  'Barbershop',
  'Toko Kelontong',
];

const FEATURED_FEATURES = [
  {
    title: 'Kasir cepat & praktis',
    desc: 'Proses transaksi tunai, QRIS, dan transfer dengan alur yang ringkas.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    title: 'Stok selalu terpantau',
    desc: 'Pantau produk dan dapatkan penanda saat stok mulai menipis.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    ),
  },
  {
    title: 'Laporan real-time',
    desc: 'Ambil keputusan dengan ringkasan performa usaha yang mudah dibaca.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
      </svg>
    ),
  },
  {
    title: 'Pelanggan lebih dekat',
    desc: 'Simpan profil dan riwayat belanja untuk layanan lebih personal.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    title: 'Pembelian terorganisir',
    desc: 'Catat restock dan kelola seluruh pemasok dalam satu sistem.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
      </svg>
    ),
  },
  {
    title: 'Akses tim terkontrol',
    desc: 'Atur peran kasir, admin, dan pemilik dengan aman.',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
];

const CHART_BARS = [38, 62, 46, 78, 58, 92, 68];

export default function LandingPage({ darkMode = false, toggleDark = () => { } }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* 1. Navbar Atas */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <Link to="/" onClick={closeMobileMenu} className="flex shrink-0 items-center">
            <img
              src={logoKasiraya}
              alt="Kasiraya - Satu Kasir, Segala Usaha"
              className="h-12 w-auto max-w-none object-contain bg-transparent sm:h-20"
            />
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#fitur" className="transition hover:text-teal-600 dark:hover:text-teal-400">
              Fitur
            </a>
            <a href="#solusi" className="transition hover:text-teal-600 dark:hover:text-teal-400">
              Solusi
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={toggleDark}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:px-3"
            >
              <span>{darkMode ? '☀' : '☾'}</span>
              <span className="hidden sm:inline">{darkMode ? 'Mode terang' : 'Mode gelap'}</span>
            </button>

            <Link
              to="/login"
              className="text-xs font-medium text-slate-700 transition hover:text-teal-600 dark:text-slate-300 dark:hover:text-teal-400 sm:text-sm"
            >
              Masuk
            </Link>

            <Link
              to="/register"
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
            >
              <span>Mulai Gratis</span>
              <span aria-hidden="true">→</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 md:hidden"
            >
              {mobileMenuOpen ? (
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Panel Navigasi Mobile */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 md:hidden">
            <nav className="flex flex-col gap-1 text-sm font-semibold text-slate-700 dark:text-slate-200">
              <a
                href="#fitur"
                onClick={closeMobileMenu}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 transition hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
              >
                <span>Fitur</span>
                <span aria-hidden="true" className="text-xs text-slate-400">→</span>
              </a>
              <a
                href="#solusi"
                onClick={closeMobileMenu}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 transition hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
              >
                <span>Solusi</span>
                <span aria-hidden="true" className="text-xs text-slate-400">→</span>
              </a>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* 2. Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pb-24 md:pt-16">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Kiri */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                <span>POS serbaguna untuk usaha Indonesia</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
                Satu kasir untuk{' '}
                <span className="text-teal-600 dark:text-teal-400">
                  segala jenis usaha.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Kelola penjualan, stok, pelanggan, hingga pembelian dalam satu aplikasi yang mudah dipahami dan siap berkembang bersama bisnis Anda.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
                >
                  <span>Coba Gratis Sekarang</span>
                  <span aria-hidden="true">→</span>
                </Link>

                <a
                  href="#fitur"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Lihat Semua Fitur
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
                <div className="flex items-center gap-1.5">
                  <span className="text-teal-600 dark:text-teal-400">✓</span>
                  <span>Siap pakai kapan saja</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-teal-600 dark:text-teal-400">✓</span>
                  <span>Setup hitungan menit</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-teal-600 dark:text-teal-400">✓</span>
                  <span>Data aman per akun</span>
                </div>
              </div>
            </div>

            {/* Hero Kanan: Mockup Dashboard + Floating Cards */}
            <div className="relative lg:col-span-6">
              {/* Floating Card Kiri Atas */}
              <div className="relative z-20 mb-3 inline-flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:absolute sm:-left-4 sm:-top-5 sm:mb-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Penjualan hari ini
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Rp 8.420.000
                  </div>
                </div>
              </div>

              {/* Window Mockup Utama */}
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="flex min-h-[340px]">
                  {/* Mini Sidebar Mockup */}
                  <div className="flex w-14 flex-col items-center gap-3 border-r border-slate-100 bg-slate-50/80 py-4 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
                      K
                    </div>
                    <div className="h-6 w-6 rounded-md bg-teal-600/90" />
                    <div className="h-6 w-6 rounded-md bg-slate-200 dark:bg-slate-800" />
                    <div className="h-6 w-6 rounded-md bg-slate-200 dark:bg-slate-800" />
                    <div className="h-6 w-6 rounded-md bg-slate-200 dark:bg-slate-800" />
                    <div className="h-6 w-6 rounded-md bg-slate-200 dark:bg-slate-800" />
                  </div>

                  {/* Area Konten Mockup */}
                  <div className="flex-1 space-y-4 p-4 sm:p-5">
                    {/* Bar atas mockup */}
                    <div className="flex items-center justify-between">
                      <div className="h-2.5 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
                      <div className="h-6 w-6 rounded-full bg-teal-100 dark:bg-teal-950" />
                    </div>

                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Ringkasan hari ini
                    </div>

                    {/* 3 Kartu Metrik */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Pendapatan
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                          Rp 8,4 jt
                        </div>
                        <div className="mt-0.5 text-[10px] font-medium text-teal-600 dark:text-teal-400">
                          +12,5%
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Transaksi
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                          248
                        </div>
                        <div className="mt-0.5 text-[10px] font-medium text-teal-600 dark:text-teal-400">
                          +8,2%
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Produk
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
                          126
                        </div>
                        <div className="mt-0.5 text-[10px] font-medium text-teal-600 dark:text-teal-400">
                          Aktif
                        </div>
                      </div>
                    </div>

                    {/* Bagian Bawah Mockup: Grafik Batang & Pesanan Terbaru */}
                    <div className="grid gap-3 sm:grid-cols-12">
                      <div className="flex h-32 items-end justify-between gap-1.5 rounded-xl border border-slate-100 bg-slate-50/50 px-3 pb-2.5 pt-4 dark:border-slate-800 dark:bg-slate-950/40 sm:col-span-7">
                        {CHART_BARS.map((height, idx) => (
                          <div
                            key={idx}
                            style={{ height: `${height}%` }}
                            className="w-full rounded-t-md bg-teal-600/90 dark:bg-teal-500"
                          />
                        ))}
                      </div>

                      <div className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40 sm:col-span-5">
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          Pesanan terbaru
                        </div>
                        {[0, 1, 2].map((row) => (
                          <div key={row} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="h-4 w-4 shrink-0 rounded bg-slate-200 dark:bg-slate-800" />
                              <span className="h-2 w-12 rounded-full bg-slate-200 dark:bg-slate-800" />
                            </div>
                            <span className="h-2 w-6 shrink-0 rounded-full bg-teal-200 dark:bg-teal-800" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating Card Kanan Bawah */}
              <div className="relative z-20 mt-3 inline-flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:absolute sm:-bottom-4 sm:-right-3 sm:mt-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-sm font-bold text-teal-600 dark:bg-teal-950 dark:text-teal-400">
                  ✓
                </div>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Transaksi berhasil
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    TRX-240315-084
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Jenis Usaha & Fitur Unggulan */}
        <section id="solusi" className="border-t border-slate-100 py-14 dark:border-slate-800/80">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              DIPERCAYA OLEH BERBAGAI JENIS USAHA
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
              {BUSINESS_TYPES.map((business) => (
                <span key={business}>{business}</span>
              ))}
            </div>
          </div>
        </section>

        <section id="fitur" className="mx-auto max-w-6xl px-6 pb-20 pt-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
              FITUR UNGGULAN
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Semua yang dibutuhkan usaha Anda
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 sm:text-base">
              Dari transaksi harian hingga laporan bisnis, semuanya tersusun rapi dalam satu tempat.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-teal-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-800"
              >
                <div>
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/80 dark:text-teal-400">
                    {feature.icon}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {feature.desc}
                  </p>
                </div>

                <Link
                  to="/register"
                  className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 transition hover:text-teal-700 dark:text-teal-400 dark:hover:text-teal-300"
                >
                  <span>Pelajari lebih lanjut</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Banner CTA Gelap */}
        <section className="mx-auto max-w-6xl px-6 pb-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-slate-900 px-8 py-10 text-white shadow-lg dark:bg-slate-800/90 md:flex-row md:items-center md:px-12 md:py-12">
            <div className="max-w-xl space-y-2.5">
              <span className="inline-block rounded-md bg-teal-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                MULAI HARI INI
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Siap membuat operasional usaha lebih mudah?
              </h2>
              <p className="text-sm text-slate-300 sm:text-base">
                Bergabunglah dengan ribuan pemilik usaha yang tumbuh bersama kasiraya.
              </p>
            </div>

            <Link
              to="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-500"
            >
              <span>Buat Akun Gratis</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-8 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm md:flex-row">
          <div className="flex shrink-0 items-center">
            <img
              src={logoKasiraya}
              alt="Kasiraya - Satu Kasir, Segala Usaha"
              className="h-14 w-auto max-w-none object-contain bg-transparent sm:h-16"
            />
          </div>

          <div className="text-center text-xs text-slate-500 dark:text-slate-400">
            © 2026 Kasiraya. Dibuat untuk usaha Indonesia.
          </div>

          <div className="flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
            <a href="#ketentuan" className="transition hover:text-teal-600 dark:hover:text-teal-400">
              Ketentuan
            </a>
            <a href="#privasi" className="transition hover:text-teal-600 dark:hover:text-teal-400">
              Privasi
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
