import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logoImg from '../assets/logo.png';
import { supabase } from '../lib/supabase.js';

const MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', to: '/dashboard' },
  { id: 'kasir', label: 'Kasir & Transaksi', shortLabel: 'Kasir', to: '/kasir' },
  { id: 'produk', label: 'Produk & Kategori', shortLabel: 'Produk', to: '/produk' },
  { id: 'pendapatan', label: 'Pendapatan', shortLabel: 'Pendapatan', to: '/pendapatan' },
  { id: 'pembelian', label: 'Pembelian & Pemasok', shortLabel: 'Pemasok', to: '/pemasok' },
  { id: 'pengguna', label: 'Pengguna', shortLabel: 'Akun', to: '/pengguna' },
];

function MenuIcon({ id }) {
  switch (id) {
    case 'dashboard':
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'kasir':
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      );
    case 'produk':
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      );
    case 'pendapatan':
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case 'pembelian':
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
        </svg>
      );
    default:
      return (
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      );
  }
}

export default function Sidebar({ activeMenu = 'dashboard', onSelectMenu = () => { } }) {
  const location = useLocation();
  const navigate = useNavigate();

  const resolvedActiveMenu =
    location.pathname === '/pengguna'
      ? 'pengguna'
      : location.pathname === '/pemasok'
        ? 'pembelian'
        : location.pathname === '/pendapatan'
          ? 'pendapatan'
          : location.pathname === '/produk'
            ? 'produk'
            : location.pathname === '/kasir'
              ? 'kasir'
              : location.pathname === '/dashboard'
                ? 'dashboard'
                : activeMenu;

  const handleItemClick = (item) => {
    onSelectMenu(item.id);
    if (item.to) {
      navigate(item.to);
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('kasiraya_profil_gerai');
      await supabase.auth.signOut();
    } finally {
      navigate('/', { replace: true });
    }
  };

  return (
    <>
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 select-none">
        {/* Brand Header */}
        <div className="flex h-[84px] items-center justify-center overflow-hidden px-4 border-b border-slate-100 dark:border-slate-800/80">
          <Link to="/" className="flex items-center justify-center">
            <img
              src={logoImg}
              alt="Kasiraya - Satu Kasir, Segala Usaha"
              className="h-28 w-auto max-w-none scale-110 object-contain bg-transparent"
            />
          </Link>
        </div>

        {/* Menu Utama + Tombol Keluar */}
        <div className="px-3 pt-3">
          <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            MENU UTAMA
          </p>
          <nav className="space-y-0.5">
            {MENU_ITEMS.map((item) => {
              const isActive = resolvedActiveMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={
                    isActive
                      ? 'w-full flex items-center gap-3 rounded-lg bg-teal-50 px-3 py-2 text-[13px] font-semibold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300'
                      : 'w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition cursor-pointer'
                  }
                >
                  <MenuIcon id={item.id} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-50/80 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition cursor-pointer"
            >
              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Bagian Bawah Pengisi Ruang agar Tidak Melompong */}
        <div className="mt-auto p-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Shift Kasir Aktif
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                Online
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
              Kasiraya POS · Outlet Utama
            </p>
          </div>
        </div>
      </aside>

      {/* Bottom Navigation Bar Khusus Mobile */}
      <nav
        aria-label="Navigasi menu utama mobile"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden select-none"
      >
        <div className="flex items-center justify-between gap-1 overflow-x-auto px-2 py-1.5">
          {MENU_ITEMS.map((item) => {
            const isActive = resolvedActiveMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemClick(item)}
                className={
                  isActive
                    ? 'flex min-w-[64px] flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-teal-50 px-2 py-1.5 text-[10px] font-bold text-teal-700 dark:bg-teal-950/80 dark:text-teal-300 transition cursor-pointer shrink-0'
                    : 'flex min-w-[64px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 transition cursor-pointer shrink-0'
                }
              >
                <MenuIcon id={item.id} />
                <span className="truncate max-w-[72px]">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}