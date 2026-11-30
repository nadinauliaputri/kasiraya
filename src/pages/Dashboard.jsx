import React, { useMemo, useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

const CHART_MAX_BY_PERIOD = {
  '7d': 3000000,
  '1m': 12000000,
  '1y': 50000000,
};

const CHART_Y_TICKS_BY_PERIOD = {
  '7d': [
    { value: 3000000, label: '3 jt' },
    { value: 2250000, label: '2,25 jt' },
    { value: 1500000, label: '1,5 jt' },
    { value: 750000, label: '750 rb' },
    { value: 0, label: '0' },
  ],
  '1m': [
    { value: 12000000, label: '12 jt' },
    { value: 9000000, label: '9 jt' },
    { value: 6000000, label: '6 jt' },
    { value: 3000000, label: '3 jt' },
    { value: 0, label: '0' },
  ],
  '1y': [
    { value: 50000000, label: '50 jt' },
    { value: 37500000, label: '37,5 jt' },
    { value: 25000000, label: '25 jt' },
    { value: 12500000, label: '12,5 jt' },
    { value: 0, label: '0' },
  ],
};

const PAYMENT_FILTERS = ['Semua', 'Tunai', 'QRIS'];

const formatRupiah = (num) => `Rp ${Number(num || 0).toLocaleString('id-ID')}`;

const parseNumericTotal = (val) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9-]/g, '');
    return Number(cleaned) || 0;
  }
  return 0;
};

const getGreetingByHour = (hour = new Date().getHours()) => {
  if (hour >= 4 && hour <= 10) return 'Selamat pagi';
  if (hour >= 11 && hour <= 14) return 'Selamat siang';
  if (hour >= 15 && hour <= 17) return 'Selamat sore';
  return 'Selamat malam';
};

const formatTodayId = (date = new Date()) =>
  date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const getLocalDateKey = (rawDate, fallbackDateOnly = '') => {
  if (typeof fallbackDateOnly === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fallbackDateOnly.slice(0, 10))) {
    return fallbackDateOnly.slice(0, 10);
  }
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatTransactionTime = (rawDate) => {
  if (!rawDate) return '-';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

function PaymentBadge({ method }) {
  if (method === 'QRIS') {
    return (
      <span className="inline-flex items-center rounded-md bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
        QRIS
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
      Tunai
    </span>
  );
}

export default function Dashboard({ darkMode = false, toggleDark = () => { } }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id || null;

  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [period, setPeriod] = useState('7d');
  const [selectedFilter, setSelectedFilter] = useState('Semua');
  const [selectedTrx, setSelectedTrx] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [adminName, setAdminName] = useState('Admin');
  const [storeName, setStoreName] = useState('');
  const [greeting, setGreeting] = useState(() => getGreetingByHour());
  const [todayLabel, setTodayLabel] = useState(() => formatTodayId());

  const resolveActiveUserId = useCallback(async () => {
    if (userId) return userId;
    const { data } = await supabase.auth.getUser();
    return data?.user?.id || null;
  }, [userId]);

  const fetchAdminProfile = useCallback(async () => {
    setGreeting(getGreetingByHour());
    setTodayLabel(formatTodayId());

    const activeUserId = await resolveActiveUserId();
    if (!activeUserId) return;

    const fallbackName = user?.user_metadata?.full_name || 'Admin';
    const fallbackStore = user?.user_metadata?.store_name || '';

    const { data, error } = await supabase
      .from('profil_gerai')
      .select('nama_administrator, nama_toko')
      .eq('id', activeUserId)
      .maybeSingle();

    if (error) {
      setAdminName(fallbackName);
      setStoreName(fallbackStore);
      return;
    }

    setAdminName(data?.nama_administrator || fallbackName);
    setStoreName(data?.nama_toko || fallbackStore);
  }, [resolveActiveUserId, user]);

  const fetchTransactions = useCallback(async () => {
    const activeUserId = await resolveActiveUserId();
    if (!activeUserId) {
      setTransactions([]);
      return;
    }

    const [{ data, error }, { data: detailRows }] = await Promise.all([
      supabase.from('transaksi').select('*').eq('user_id', activeUserId),
      supabase.from('detail_transaksi').select('*').eq('user_id', activeUserId),
    ]);

    if (error) {
      console.warn('Failed to fetch transactions:', error.message);
      return;
    }

    const detailsByTrxId = new Map();
    (Array.isArray(detailRows) ? detailRows : []).forEach((det) => {
      if (!det.transaksi_id) return;
      const list = detailsByTrxId.get(det.transaksi_id) || [];
      list.push(det);
      detailsByTrxId.set(det.transaksi_id, list);
    });

    const rows = Array.isArray(data) ? data : [];
    const normalized = rows.map((t, idx) => {
      const rawTime = t.waktu || t.created_at || t.tanggal_transaksi || t.time || t.tanggal || '';
      const dateOnly = t.tanggal_transaksi || '';
      const methodRaw = String(t.metode || t.metode_pembayaran || t.method || t.pembayaran || 'Tunai');
      const normalizedMethod = methodRaw.toLowerCase().includes('qris') ? 'QRIS' : 'Tunai';

      const detailList = t.id ? detailsByTrxId.get(t.id) || [] : [];
      const detailSum = detailList.reduce(
        (sum, det) =>
          sum + parseNumericTotal(det.sub_total ?? (parseNumericTotal(det.harga_satuan) * (Number(det.jumlah) || 1))),
        0
      );

      const rawAmount = t.sub_total ?? t.total ?? t.total_harga ?? t.grand_total ?? 0;
      const numericTotal = parseNumericTotal(rawAmount) || detailSum;
      const itemsSummary =
        detailList.length > 0
          ? detailList.map((det) => `${det.nama_item || 'Item'} (${det.jumlah || 1})`).join(', ')
          : t.item || '';

      return {
        rowKey: t.id ? `${t.id}-${idx}` : `row-${idx}`,
        id: t.no_transaksi || t.kode_transaksi || t.id || `TRX-${idx + 1}`,
        customer: t.pelanggan || t.nama_pelanggan || t.customer || 'Pelanggan Umum',
        cashier: t.kasir || t.nama_kasir || t.cashier || 'Admin',
        rawTime,
        dateOnly,
        time: formatTransactionTime(rawTime),
        method: normalizedMethod,
        total: numericTotal,
        itemsSummary,
      };
    });

    normalized.sort((a, b) => {
      const ta = new Date(a.rawTime).getTime() || 0;
      const tb = new Date(b.rawTime).getTime() || 0;
      return tb - ta;
    });

    setTransactions(normalized);
  }, [resolveActiveUserId]);

  useEffect(() => {
    setTransactions([]);
    setSelectedTrx(null);

    if (authLoading) return;

    fetchAdminProfile();
    fetchTransactions();

    const channelId = userId || 'session';

    const profileChannel = supabase
      .channel(`realtime-dashboard-profil-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profil_gerai' },
        () => {
          fetchAdminProfile();
        }
      )
      .subscribe();

    const txnChannel = supabase
      .channel(`realtime-dashboard-transaksi-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transaksi' },
        () => {
          fetchTransactions();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'detail_transaksi' },
        () => {
          fetchTransactions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
      supabase.removeChannel(txnChannel);
    };
  }, [userId, authLoading, fetchAdminProfile, fetchTransactions]);

  const chartBars = useMemo(() => {
    const now = new Date();
    const map = {};

    transactions.forEach((t) => {
      const key = getLocalDateKey(t.rawTime, t.dateOnly);
      if (!key) return;
      map[key] = (map[key] || 0) + t.total;
    });

    if (period === '1m') {
      return [0, 1, 2, 3].map((weekIdx) => {
        const startOffset = (3 - weekIdx) * 7 + 6;
        const endOffset = (3 - weekIdx) * 7;
        let sum = 0;

        for (let offset = startOffset; offset >= endOffset; offset--) {
          const d = new Date(now);
          d.setDate(now.getDate() - offset);
          sum += map[getLocalDateKey(d)] || 0;
        }

        return {
          label: `Minggu ${weekIdx + 1}`,
          amount: sum,
          badge: sum > 0 ? formatRupiah(sum) : '0',
        };
      });
    }

    if (period === '1y') {
      const year = now.getFullYear();
      const monthTotals = Array(12).fill(0);

      transactions.forEach((t) => {
        const key = getLocalDateKey(t.rawTime, t.dateOnly);
        const d = key ? new Date(`${key}T00:00:00`) : new Date(t.rawTime);
        if (!Number.isNaN(d.getTime()) && d.getFullYear() === year) {
          monthTotals[d.getMonth()] += t.total;
        }
      });

      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      return monthNames.map((label, idx) => ({
        label,
        amount: monthTotals[idx],
        badge: monthTotals[idx] > 0 ? formatRupiah(monthTotals[idx]) : '0',
      }));
    }

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const label = d.toLocaleDateString('id-ID', { weekday: 'short' });
      const key = getLocalDateKey(d);
      const amount = map[key] || 0;
      days.push({
        label,
        amount,
        badge: amount > 0 ? formatRupiah(amount) : '0',
      });
    }
    return days;
  }, [transactions, period]);

  const maxChartValue = Math.max(
    ...chartBars.map((b) => b.amount),
    CHART_MAX_BY_PERIOD[period] || 3000000
  );
  const yTicks = CHART_Y_TICKS_BY_PERIOD[period] || CHART_Y_TICKS_BY_PERIOD['7d'];
  const isTwelveBars = period === '1y';

  const filteredTransactions = useMemo(() => {
    if (selectedFilter === 'Semua') return transactions;
    return transactions.filter((trx) => trx.method === selectedFilter);
  }, [selectedFilter, transactions]);

  const paymentStats = useMemo(() => {
    const totalCount = transactions.length;
    if (totalCount === 0) {
      return {
        countLabel: '0',
        tunaiPct: 0,
        qrisPct: 0,
      };
    }
    const countTunai = transactions.filter((t) => t.method === 'Tunai').length;
    const tunaiPct = Math.round((countTunai / totalCount) * 100);
    const qrisPct = 100 - tunaiPct;

    return {
      countLabel: totalCount.toLocaleString('id-ID'),
      tunaiPct,
      qrisPct,
    };
  }, [transactions]);

  const circumference = 2 * Math.PI * 44;

  return (
    <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      <Sidebar activeMenu={activeMenu} onSelectMenu={setActiveMenu} />

      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          currentPageLabel="Dashboard"
          darkMode={darkMode}
          toggleDark={toggleDark}
        />

        <main className="flex-1 px-4 pt-5 pb-28 sm:p-6 sm:pb-8 space-y-5">
          {/* Header Sapaan */}
          <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-800 dark:text-white">
                {greeting}, {adminName}!
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {storeName ? `${storeName} • ` : ''}Pantau ringkasan pendapatan dan transaksi gerai secara real-time.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {todayLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Kotak 1: Grafik Pendapatan (putih bersih) */}
            <section className="xl:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-base font-bold text-slate-800 dark:text-white">
                    Grafik Pendapatan
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                    Ringkasan pendapatan{' '}
                    {period === '7d'
                      ? '7 hari terakhir'
                      : period === '1m'
                        ? '1 bulan terakhir'
                        : '1 tahun terakhir'}
                  </p>
                </div>

                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  aria-label="Pilih rentang waktu grafik"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="7d">7 Hari Terakhir</option>
                  <option value="1m">1 Bulan Terakhir</option>
                  <option value="1y">1 Tahun Terakhir</option>
                </select>
              </div>

              <div className="overflow-x-auto pt-5">
                <div className={isTwelveBars ? 'min-w-[640px]' : ''}>
                  <div className="relative h-60 flex items-stretch">
                    <div className="relative w-14 pr-2.5 text-[10px] text-slate-400 dark:text-slate-500 select-none">
                      {yTicks.map((tick) => {
                        const tickPercent = (tick.value / maxChartValue) * 100;
                        return (
                          <span
                            key={tick.label}
                            style={{ bottom: `${tickPercent}%` }}
                            className="absolute right-2.5 translate-y-1/2 leading-none whitespace-nowrap"
                          >
                            {tick.label}
                          </span>
                        );
                      })}
                    </div>

                    <div className="relative flex-1 border-l border-b border-slate-200 dark:border-slate-800">
                      {yTicks
                        .filter((tick) => tick.value > 0)
                        .map((tick) => {
                          const tickPercent = (tick.value / maxChartValue) * 100;
                          return (
                            <div
                              key={tick.label}
                              style={{ bottom: `${tickPercent}%` }}
                              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-200/90 dark:border-slate-800"
                            />
                          );
                        })}

                      <div className="relative z-10 h-full flex items-end justify-around px-2 sm:px-4">
                        {chartBars.map((bar) => {
                          const hasValue = bar.amount > 0;
                          const heightPercent = hasValue
                            ? Math.min(100, (bar.amount / maxChartValue) * 100)
                            : 0;

                          return (
                            <div
                              key={bar.label}
                              className="relative flex flex-col items-center h-full justify-end group min-w-0"
                            >
                              <span
                                style={{ bottom: `calc(${heightPercent}% + 6px)` }}
                                className={
                                  hasValue
                                    ? 'absolute inline-flex items-center rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-2xs dark:bg-teal-500 whitespace-nowrap z-20'
                                    : 'absolute inline-flex items-center rounded-full bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-white dark:bg-slate-600 whitespace-nowrap z-20'
                                }
                              >
                                {bar.badge}
                              </span>

                              <div
                                style={{ height: `${heightPercent}%` }}
                                title={`${bar.label}: ${formatRupiah(bar.amount)}`}
                                className={
                                  hasValue
                                    ? 'w-4 sm:w-5 rounded-t-md bg-teal-600 group-hover:bg-teal-700 dark:bg-teal-500 transition-all duration-300'
                                    : 'w-4 sm:w-5 h-1 rounded-t-sm bg-sky-100 dark:bg-slate-800 transition-all duration-300'
                                }
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="ml-14 mt-2.5 flex justify-around px-2 sm:px-4 text-[10px] text-slate-400 dark:text-slate-500">
                    {chartBars.map((bar) => (
                      <span key={bar.label} className="truncate text-center">
                        {bar.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Kotak 2: Metode Pembayaran (diubah jadi hijau agar tidak putih semua) */}
            <section className="xl:col-span-4 rounded-2xl border border-emerald-600/80 bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 p-5 text-white shadow-sm flex flex-col justify-between dark:border-emerald-800 dark:from-emerald-900 dark:to-teal-950">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Metode Pembayaran
                  </h2>
                  <p className="text-xs text-emerald-100/90 mt-0.5">
                    Distribusi transaksi real-time
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Opsi metode pembayaran"
                  className="rounded-lg p-1 text-emerald-100 hover:bg-white/15 hover:text-white transition"
                >
                  •••
                </button>
              </div>

              <div className="my-4 flex items-center justify-center">
                <div className="relative h-40 w-40 flex items-center justify-center">
                  <svg className="h-40 w-40 -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="16"
                      className="text-white/20"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="#a7f3d0"
                      strokeWidth="16"
                      strokeDasharray={`${(paymentStats.tunaiPct / 100) * circumference} ${circumference}`}
                      strokeDashoffset="0"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="#042f2e"
                      strokeWidth="16"
                      strokeDasharray={`${(paymentStats.qrisPct / 100) * circumference} ${circumference}`}
                      strokeDashoffset={`${-((paymentStats.tunaiPct / 100) * circumference)}`}
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold text-white">
                      {paymentStats.countLabel}
                    </span>
                    <span className="text-[11px] text-emerald-100/90">
                      Transaksi
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 text-center">
                <div className="rounded-xl bg-white/15 px-2 py-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-50">
                    <span className="h-2 w-2 rounded-full bg-emerald-200" />
                    <span>Tunai</span>
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-white">
                    {paymentStats.tunaiPct}%
                  </div>
                </div>

                <div className="rounded-xl bg-white/15 px-2 py-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-50">
                    <span className="h-2 w-2 rounded-full bg-slate-900" />
                    <span>QRIS</span>
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-white">
                    {paymentStats.qrisPct}%
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Kotak 3: Transaksi Terbaru (putih bersih) */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-800 dark:text-white">
                  Transaksi Terbaru
                </h2>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  Daftar transaksi yang baru saja dilakukan
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50/70 p-0.5 dark:border-slate-700 dark:bg-slate-800/70">
                {PAYMENT_FILTERS.map((filter) => {
                  const active = selectedFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setSelectedFilter(filter)}
                      className={
                        active
                          ? 'rounded-md bg-white px-3 py-1 text-xs font-semibold text-slate-800 shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'rounded-md px-3 py-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition'
                      }
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedTrx && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2.5 text-xs text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100">
                <span>
                  Detail <strong>{selectedTrx.id}</strong> — {selectedTrx.customer} ({selectedTrx.method})
                  {selectedTrx.itemsSummary ? ` · ${selectedTrx.itemsSummary}` : ''} · Total{' '}
                  <strong>{formatRupiah(selectedTrx.total)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTrx(null)}
                  className="font-semibold text-teal-700 hover:underline dark:text-teal-300"
                >
                  Tutup
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                    <th className="py-3 pr-4">NO. TRANSAKSI</th>
                    <th className="py-3 px-4">PELANGGAN</th>
                    <th className="py-3 px-4">KASIR</th>
                    <th className="py-3 px-4">WAKTU</th>
                    <th className="py-3 px-4">PEMBAYARAN</th>
                    <th className="py-3 px-4 text-right">TOTAL</th>
                    <th className="py-3 pl-3 text-right w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-500">
                        Belum ada data transaksi untuk filter ini.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((trx) => (
                      <tr
                        key={trx.rowKey}
                        className={
                          selectedTrx?.rowKey === trx.rowKey
                            ? 'bg-teal-50/60 dark:bg-teal-950/30 transition'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition'
                        }
                      >
                        <td className="py-3.5 pr-4 font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap">
                          {trx.id}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {trx.customer}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {trx.cashier}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {trx.time}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <PaymentBadge method={trx.method} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-slate-800 dark:text-white whitespace-nowrap">
                          {formatRupiah(trx.total)}
                        </td>
                        <td className="py-3.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedTrx(trx)}
                            aria-label={`Lihat detail ${trx.id}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
                          >
                            ›
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
