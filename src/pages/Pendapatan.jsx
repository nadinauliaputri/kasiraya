import React, { useMemo, useState, useEffect, useCallback } from 'react';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

function formatRupiah(num) {
    const val = Number(num || 0);
    const sign = val < 0 ? '-' : '';
    return `${sign}Rp ${Math.abs(val).toLocaleString('id-ID')}`;
}

function escapeXml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function buildWorksheetXml(sheetName, rows) {
    const safeRows = Array.isArray(rows) && rows.length > 0 ? rows : [{ Keterangan: 'Tidak ada data' }];
    const headers = Object.keys(safeRows[0]);

    const headerCells = headers
        .map((h) => `<Cell ss:StyleID="HeaderStyle"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
        .join('');

    const bodyRows = safeRows
        .map((row) => {
            const cells = headers
                .map((h) => {
                    const val = row[h];
                    if (typeof val === 'number' && !Number.isNaN(val)) {
                        return `<Cell ss:StyleID="NumberStyle"><Data ss:Type="Number">${val}</Data></Cell>`;
                    }
                    return `<Cell ss:StyleID="TextStyle"><Data ss:Type="String">${escapeXml(val ?? '')}</Data></Cell>`;
                })
                .join('');
            return `<Row>${cells}</Row>`;
        })
        .join('');

    return `
      <Worksheet ss:Name="${escapeXml(sheetName.slice(0, 31))}">
        <Table>
          <Row>${headerCells}</Row>
          ${bodyRows}
        </Table>
      </Worksheet>
    `;
}

function toLocalDateKey(rawDate) {
    const d = rawDate ? new Date(rawDate) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function formatDateHeading(dateKey) {
    if (!dateKey) return '-';
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatMonthKey(dateKey) {
    return dateKey ? dateKey.slice(0, 7) : '';
}

function formatMonthLabel(monthKey) {
    if (!monthKey) return '';
    const [y, m] = monthKey.split('-').map(Number);
    const dt = new Date(y || 2026, (m || 1) - 1, 1);
    return dt.toLocaleDateString('id-ID', {
        month: 'long',
        year: 'numeric',
    });
}

function formatTimeOnly(rawDate) {
    const d = rawDate ? new Date(rawDate) : null;
    if (!d || Number.isNaN(d.getTime())) return '-';
    return d.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getProfitLossMeta(netAmount) {
    if (netAmount > 0) {
        return {
            status: 'Untung',
            badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
            textClass: 'text-emerald-700 dark:text-emerald-400',
        };
    }
    if (netAmount < 0) {
        return {
            status: 'Rugi',
            badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300',
            textClass: 'text-rose-700 dark:text-rose-400',
        };
    }
    return {
        status: 'Impas',
        badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
        textClass: 'text-slate-700 dark:text-slate-300',
    };
}

function normalizeTrxRow(row, detailsByTrxId = new Map(), idx = 0) {
    const rawTime = row.waktu || row.created_at || row.tanggal_transaksi || new Date().toISOString();
    const parsedTime = new Date(rawTime);
    const timestamp = Number.isNaN(parsedTime.getTime()) ? Date.now() : parsedTime.getTime();

    const dateKey =
        (typeof row.tanggal_transaksi === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.tanggal_transaksi.slice(0, 10))
            ? row.tanggal_transaksi.slice(0, 10)
            : '') || toLocalDateKey(parsedTime);

    const detailList = row.id ? detailsByTrxId.get(row.id) || [] : [];
    const detailSubtotal = detailList.reduce(
        (sum, det) => sum + (Number(det.sub_total ?? Number(det.harga_satuan || 0) * Number(det.jumlah || 1)) || 0),
        0
    );

    const itemsSummary =
        detailList.length > 0
            ? detailList.map((det) => `${det.nama_item || 'Item'} (${det.jumlah || 1})`).join(', ')
            : row.item || row.ringkasan_item || 'Item transaksi';

    const amount =
        Number(row.sub_total ?? row.total ?? row.total_harga ?? detailSubtotal ?? 0) || 0;

    const methodRaw = String(row.metode || row.metode_pembayaran || 'Tunai');
    const method = methodRaw.toLowerCase().includes('qris') ? 'QRIS' : 'Tunai';

    return {
        uid: row.id || `trx-${idx + 1}`,
        noTransaksi: row.no_transaksi || row.kode_transaksi || row.id || `TRX-${idx + 1}`,
        customer: row.pelanggan || 'Pelanggan Umum',
        cashier: row.kasir || 'Kasir Kasiraya',
        dateKey,
        monthKey: formatMonthKey(dateKey),
        yearKey: dateKey ? dateKey.slice(0, 4) : '',
        timeLabel: formatTimeOnly(parsedTime),
        timestamp,
        itemsSummary,
        method,
        amount,
    };
}

function normalizePurchaseRow(row, idx = 0) {
    const rawDate = row.tanggal || row.created_at || new Date().toISOString();
    const dateKey =
        (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.slice(0, 10))
            ? rawDate.slice(0, 10)
            : '') || toLocalDateKey(rawDate);

    const qtyNumber = Number(row.jumlah ?? row.qty ?? 0) || 0;
    const qtyLabel = qtyNumber > 0 ? (row.satuan ? `${qtyNumber} ${row.satuan}` : `${qtyNumber} unit`) : '-';

    return {
        uid: row.id || `pur-${idx + 1}`,
        noPembelian: row.no_pembelian || row.kode_pembelian || row.id || `PB-${idx + 1}`,
        dateKey,
        monthKey: formatMonthKey(dateKey),
        yearKey: dateKey ? dateKey.slice(0, 4) : '',
        item: row.item || row.nama_item || row.nama_produk || 'Item Pembelian',
        qtyLabel,
        supplier: row.pemasok || row.supplier || row.nama_pemasok || 'Pemasok Umum',
        recordedBy: row.dicatat_oleh || row.recorded_by || 'Admin',
        amount: Number(row.total ?? row.total_harga ?? 0) || 0,
    };
}

export default function Pendapatan({ darkMode = false, toggleDark = () => { } }) {
    const { user, loading: authLoading } = useAuth();
    const userId = user?.id || null;

    const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
    const currentMonthKey = useMemo(() => formatMonthKey(todayKey), [todayKey]);
    const currentYearKey = useMemo(() => (todayKey ? todayKey.slice(0, 4) : '2026'), [todayKey]);

    const [transactions, setTransactions] = useState([]);
    const [purchases, setPurchases] = useState([]);
    const [periodType, setPeriodType] = useState('Semua Periode');
    const [selectedDate, setSelectedDate] = useState(todayKey);
    const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
    const [rangeStartMonth, setRangeStartMonth] = useState(currentMonthKey);
    const [rangeEndMonth, setRangeEndMonth] = useState(currentMonthKey);
    const [selectedYear, setSelectedYear] = useState(currentYearKey);
    const [isLive, setIsLive] = useState(false);

    const resolveActiveUserId = useCallback(async () => {
        if (userId) return userId;
        const { data } = await supabase.auth.getUser();
        return data?.user?.id || null;
    }, [userId]);

    const fetchRevenueAndPurchases = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setTransactions([]);
            setPurchases([]);
            return;
        }

        const [
            { data: trxRows, error: trxError },
            { data: detailRows, error: detailError },
            { data: purRows, error: purError },
        ] = await Promise.all([
            supabase.from('transaksi').select('*').eq('user_id', activeUserId),
            supabase.from('detail_transaksi').select('*').eq('user_id', activeUserId),
            supabase.from('pembelian').select('*').eq('user_id', activeUserId),
        ]);

        if (trxError) {
            console.warn('Gagal mengambil data transaksi untuk pendapatan:', trxError.message);
        } else {
            const detailsByTrxId = new Map();
            (Array.isArray(detailRows) ? detailRows : []).forEach((det) => {
                if (!det.transaksi_id) return;
                const list = detailsByTrxId.get(det.transaksi_id) || [];
                list.push(det);
                detailsByTrxId.set(det.transaksi_id, list);
            });

            const normalizedTrx = (Array.isArray(trxRows) ? trxRows : [])
                .map((row, idx) => normalizeTrxRow(row, detailsByTrxId, idx))
                .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

            setTransactions(normalizedTrx);
        }

        if (detailError) {
            console.warn('Gagal mengambil detail transaksi:', detailError.message);
        }

        if (purError) {
            console.warn('Gagal mengambil data pembelian pemasok:', purError.message);
        } else {
            const normalizedPur = (Array.isArray(purRows) ? purRows : [])
                .map((row, idx) => normalizePurchaseRow(row, idx))
                .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1));

            setPurchases(normalizedPur);
        }
    }, [resolveActiveUserId]);

    useEffect(() => {
        setTransactions([]);
        setPurchases([]);
        setIsLive(false);

        if (authLoading) return;

        let activeChannel = null;

        (async () => {
            const activeUserId = await resolveActiveUserId();
            if (!activeUserId) return;

            await fetchRevenueAndPurchases();

            activeChannel = supabase
                .channel(`pendapatan-laba-rugi-${activeUserId}`)
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'transaksi', filter: `user_id=eq.${activeUserId}` },
                    () => fetchRevenueAndPurchases()
                )
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'detail_transaksi', filter: `user_id=eq.${activeUserId}` },
                    () => fetchRevenueAndPurchases()
                )
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'pembelian', filter: `user_id=eq.${activeUserId}` },
                    () => fetchRevenueAndPurchases()
                )
                .subscribe((status) => {
                    setIsLive(status === 'SUBSCRIBED');
                });
        })();

        return () => {
            if (activeChannel) {
                supabase.removeChannel(activeChannel);
            }
        };
    }, [userId, authLoading, resolveActiveUserId, fetchRevenueAndPurchases]);

    const matchesSelectedPeriod = useCallback(
        (item) => {
            if (periodType === 'Satu Tanggal') {
                return item.dateKey === selectedDate;
            }
            if (periodType === 'Satu Bulan') {
                return item.monthKey === selectedMonth;
            }
            if (periodType === 'Rentang Bulan') {
                if (!item.monthKey) return false;
                const start = rangeStartMonth || '';
                const end = rangeEndMonth || '';
                if (start && item.monthKey < start) return false;
                if (end && item.monthKey > end) return false;
                return true;
            }
            if (periodType === 'Tahun') {
                return item.yearKey === selectedYear;
            }
            return true;
        },
        [periodType, selectedDate, selectedMonth, rangeStartMonth, rangeEndMonth, selectedYear]
    );

    const availableYears = useMemo(() => {
        const set = new Set([currentYearKey]);
        transactions.forEach((t) => {
            if (t.yearKey) set.add(t.yearKey);
        });
        purchases.forEach((p) => {
            if (p.yearKey) set.add(p.yearKey);
        });
        return Array.from(set).sort().reverse();
    }, [transactions, purchases, currentYearKey]);

    const filteredTransactions = useMemo(
        () => transactions.filter(matchesSelectedPeriod),
        [transactions, matchesSelectedPeriod]
    );

    const filteredPurchases = useMemo(
        () => purchases.filter(matchesSelectedPeriod),
        [purchases, matchesSelectedPeriod]
    );

    const periodDescription = useMemo(() => {
        if (periodType === 'Satu Tanggal') {
            return `Menampilkan pendapatan, pembelian & laba/rugi pada tanggal ${formatDateHeading(selectedDate)}`;
        }
        if (periodType === 'Satu Bulan') {
            return `Menampilkan pendapatan, pembelian & laba/rugi bulan ${formatMonthLabel(selectedMonth)}`;
        }
        if (periodType === 'Rentang Bulan') {
            return `Menampilkan pendapatan, pembelian & laba/rugi ${formatMonthLabel(rangeStartMonth)} s/d ${formatMonthLabel(rangeEndMonth)}`;
        }
        if (periodType === 'Tahun') {
            return `Menampilkan pendapatan, pembelian & laba/rugi tahun ${selectedYear}`;
        }
        return 'Menampilkan seluruh rekap pendapatan, pembelian pemasok & laba/rugi';
    }, [periodType, selectedDate, selectedMonth, rangeStartMonth, rangeEndMonth, selectedYear]);

    const totalRevenue = useMemo(
        () => filteredTransactions.reduce((sum, trx) => sum + Number(trx.amount || 0), 0),
        [filteredTransactions]
    );

    const totalPurchases = useMemo(
        () => filteredPurchases.reduce((sum, pur) => sum + Number(pur.amount || 0), 0),
        [filteredPurchases]
    );

    const netProfitLoss = totalRevenue - totalPurchases;
    const summaryProfitMeta = useMemo(() => getProfitLossMeta(netProfitLoss), [netProfitLoss]);

    const dailyGroups = useMemo(() => {
        const map = new Map();

        filteredTransactions.forEach((trx) => {
            const key = trx.dateKey || todayKey;
            if (!map.has(key)) {
                map.set(key, {
                    dateKey: key,
                    title: formatDateHeading(key),
                    isToday: key === todayKey,
                    totalRevenue: 0,
                    totalPurchases: 0,
                    transactions: [],
                    purchases: [],
                });
            }
            const entry = map.get(key);
            entry.totalRevenue += Number(trx.amount || 0);
            entry.transactions.push(trx);
        });

        filteredPurchases.forEach((pur) => {
            const key = pur.dateKey || todayKey;
            if (!map.has(key)) {
                map.set(key, {
                    dateKey: key,
                    title: formatDateHeading(key),
                    isToday: key === todayKey,
                    totalRevenue: 0,
                    totalPurchases: 0,
                    transactions: [],
                    purchases: [],
                });
            }
            const entry = map.get(key);
            entry.totalPurchases += Number(pur.amount || 0);
            entry.purchases.push(pur);
        });

        return Array.from(map.values())
            .map((entry) => {
                const netAmount = entry.totalRevenue - entry.totalPurchases;
                return {
                    ...entry,
                    netAmount,
                    profitMeta: getProfitLossMeta(netAmount),
                };
            })
            .sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1));
    }, [filteredTransactions, filteredPurchases, todayKey]);

    const handleExportExcel = () => {
        const summaryRows = dailyGroups.map((g) => ({
            Tanggal: g.dateKey,
            'Total Pendapatan': g.totalRevenue,
            'Total Pembelian': g.totalPurchases,
            'Laba / Rugi': g.netAmount,
            Status: g.profitMeta.status,
        }));

        summaryRows.push({
            Tanggal: 'TOTAL PERIODE',
            'Total Pendapatan': totalRevenue,
            'Total Pembelian': totalPurchases,
            'Laba / Rugi': netProfitLoss,
            Status: summaryProfitMeta.status,
        });

        const trxRows = filteredTransactions.map((t) => ({
            'No. Transaksi': t.noTransaksi,
            Tanggal: t.dateKey,
            Waktu: t.timeLabel,
            Pelanggan: t.customer,
            Kasir: t.cashier,
            Item: t.itemsSummary,
            Metode: t.method,
            Pendapatan: t.amount,
        }));

        const purRows = filteredPurchases.map((p) => ({
            'No. Pembelian': p.noPembelian,
            Tanggal: p.dateKey,
            Item: p.item,
            Jumlah: p.qtyLabel,
            Pemasok: p.supplier,
            'Dicatat Oleh': p.recordedBy,
            'Total Pembelian': p.amount,
        }));

        const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="HeaderStyle">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="TextStyle">
      <Font ss:Color="#0F172A"/>
    </Style>
    <Style ss:ID="NumberStyle">
      <Font ss:Color="#0F172A"/>
      <NumberFormat ss:Format="#,##0"/>
    </Style>
  </Styles>
  ${buildWorksheetXml('Ringkasan Laba Rugi', summaryRows)}
  ${buildWorksheetXml('Riwayat Transaksi', trxRows)}
  ${buildWorksheetXml('Riwayat Pembelian', purRows)}
</Workbook>`;

        const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `rekap-keuangan-kasiraya-${todayKey}.xls`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            <Sidebar activeMenu="pendapatan" />

            <div className="flex-1 flex flex-col min-w-0">
                <DashboardHeader
                    currentPageLabel="Pendapatan"
                    darkMode={darkMode}
                    toggleDark={toggleDark}
                />

                <main className="flex-1 px-4 pt-5 pb-28 sm:p-6 sm:pb-8 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                                REKAPITULASI KEUANGAN & LABA RUGI
                            </p>
                            <div className="flex items-center gap-2.5 mt-0.5">
                                <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                    Pendapatan & Laba Rugi
                                </h1>
                                <span
                                    className={
                                        isLive
                                            ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                            : 'inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                    }
                                >
                                    <span className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                                    <span>{isLive ? 'Real-time' : 'Sinkron'}</span>
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Rekap pendapatan transaksi, pembelian pemasok, dan status untung/rugi sesuai filter periode.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={handleExportExcel}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition shrink-0 cursor-pointer"
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            <span>Export Excel</span>
                        </button>
                    </div>

                    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-3">
                                <span className="h-9 w-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                </span>
                                <div>
                                    <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                                        Filter periode rekapitulasi
                                    </h2>
                                    <p className="text-[11px] text-slate-400">
                                        Berlaku untuk pendapatan transaksi, pembelian pemasok, dan perhitungan laba/rugi.
                                    </p>
                                </div>
                            </div>

                            <span className="rounded-full bg-teal-50 dark:bg-teal-950/60 px-3 py-1 text-[11px] font-bold text-teal-700 dark:text-teal-300">
                                {periodType}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
                            <div className="md:col-span-4">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                    JENIS PERIODE
                                </label>
                                <select
                                    value={periodType}
                                    onChange={(e) => setPeriodType(e.target.value)}
                                    className="w-full rounded-xl border border-teal-600/70 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white focus:border-teal-600 focus:outline-none"
                                >
                                    <option value="Semua Periode">Semua Periode</option>
                                    <option value="Satu Tanggal">Satu Tanggal</option>
                                    <option value="Satu Bulan">Satu Bulan</option>
                                    <option value="Rentang Bulan">Rentang Bulan</option>
                                    <option value="Tahun">Tahun</option>
                                </select>
                            </div>

                            {periodType === 'Satu Tanggal' && (
                                <div className="md:col-span-3">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                        TANGGAL
                                    </label>
                                    <input
                                        type="date"
                                        value={selectedDate}
                                        onChange={(e) => setSelectedDate(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white"
                                    />
                                </div>
                            )}

                            {periodType === 'Satu Bulan' && (
                                <div className="md:col-span-3">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                        BULAN
                                    </label>
                                    <input
                                        type="month"
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white"
                                    />
                                </div>
                            )}

                            {periodType === 'Rentang Bulan' && (
                                <>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                            DARI BULAN
                                        </label>
                                        <input
                                            type="month"
                                            value={rangeStartMonth}
                                            onChange={(e) => setRangeStartMonth(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                            SAMPAI BULAN
                                        </label>
                                        <input
                                            type="month"
                                            value={rangeEndMonth}
                                            onChange={(e) => setRangeEndMonth(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white"
                                        />
                                    </div>
                                </>
                            )}

                            {periodType === 'Tahun' && (
                                <div className="md:col-span-3">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                        TAHUN
                                    </label>
                                    <select
                                        value={selectedYear}
                                        onChange={(e) => setSelectedYear(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white"
                                    >
                                        {availableYears.map((yr) => (
                                            <option key={yr} value={yr}>
                                                {yr}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className={periodType === 'Semua Periode' ? 'md:col-span-8' : periodType === 'Rentang Bulan' ? 'md:col-span-4' : 'md:col-span-5'}>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                    KETERANGAN
                                </label>
                                <div className="w-full rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {periodDescription}
                                </div>
                            </div>
                        </div>
                    </section>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <section className="rounded-2xl bg-gradient-to-r from-[#062a26] via-[#073732] to-[#08443d] p-5 text-white shadow-sm space-y-1.5">
                            <span className="inline-flex items-center rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                                Total Pendapatan
                            </span>
                            <p className="text-2xl font-extrabold tracking-tight pt-1">
                                {formatRupiah(totalRevenue)}
                            </p>
                            <p className="text-[11px] text-emerald-100/80">
                                Dari {filteredTransactions.length} transaksi pada periode aktif
                            </p>
                        </section>

                        <section className="rounded-2xl border border-amber-200/90 bg-amber-50/40 dark:border-amber-900/60 dark:bg-slate-900 p-5 shadow-2xs space-y-1.5">
                            <span className="inline-flex items-center rounded-md bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                Total Pembelian Pemasok
                            </span>
                            <p className="text-2xl font-extrabold tracking-tight text-amber-900 dark:text-amber-300 pt-1">
                                {formatRupiah(totalPurchases)}
                            </p>
                            <p className="text-[11px] text-amber-800/70 dark:text-slate-400">
                                Dari {filteredPurchases.length} catatan pembelian pada periode aktif
                            </p>
                        </section>

                        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                    Selisih Laba / Rugi
                                </span>
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${summaryProfitMeta.badgeClass}`}>
                                    {summaryProfitMeta.status}
                                </span>
                            </div>
                            <p className={`text-2xl font-extrabold tracking-tight pt-1 ${summaryProfitMeta.textClass}`}>
                                {formatRupiah(netProfitLoss)}
                            </p>
                            <p className="text-[11px] text-slate-400">
                                Pendapatan dikurangi pembelian pemasok periode ini
                            </p>
                        </section>
                    </div>

                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                Rekap pendapatan, pembelian & laba/rugi per tanggal
                            </h2>
                            <span className="text-xs text-slate-400">
                                {dailyGroups.length} catatan hari ditemukan
                            </span>
                        </div>

                        {dailyGroups.length === 0 ? (
                            <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 py-14 text-center text-xs text-slate-400">
                                Tidak ada data pendapatan maupun pembelian pada periode yang dipilih.
                            </section>
                        ) : (
                            dailyGroups.map((group) => (
                                <section
                                    key={group.dateKey}
                                    className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 p-5 shadow-2xs space-y-4"
                                >
                                    {/* Header Tanggal & Ringkasan Harian */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                                        <div className="flex items-center gap-2.5">
                                            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                                {group.title}
                                            </h3>
                                            {group.isToday && (
                                                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                                    Hari Ini
                                                </span>
                                            )}
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${group.profitMeta.badgeClass}`}>
                                                {group.profitMeta.status}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-4 text-xs">
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase text-slate-400 mr-1.5">
                                                    PENDAPATAN:
                                                </span>
                                                <span className="font-extrabold text-teal-700 dark:text-teal-400">
                                                    {formatRupiah(group.totalRevenue)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase text-slate-400 mr-1.5">
                                                    PEMBELIAN:
                                                </span>
                                                <span className="font-extrabold text-amber-700 dark:text-amber-400">
                                                    {formatRupiah(group.totalPurchases)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold uppercase text-slate-400 mr-1.5">
                                                    {group.profitMeta.status.toUpperCase()}:
                                                </span>
                                                <span className={`text-sm font-extrabold ${group.profitMeta.textClass}`}>
                                                    {formatRupiah(group.netAmount)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bubble 1: Riwayat Transaksi (Nuansa Teal / Emerald) */}
                                    <div className="rounded-2xl border border-teal-200/80 bg-teal-50/35 dark:border-teal-900/50 dark:bg-teal-950/20 p-4 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="h-2.5 w-2.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                                                <span className="text-xs font-extrabold uppercase tracking-wider text-teal-900 dark:text-teal-300">
                                                    Riwayat Transaksi ({group.transactions.length})
                                                </span>
                                            </div>
                                            <span className="rounded-full bg-teal-100/90 dark:bg-teal-950 px-3 py-0.5 text-[11px] font-bold text-teal-800 dark:text-teal-300">
                                                Subtotal Pendapatan: {formatRupiah(group.totalRevenue)}
                                            </span>
                                        </div>

                                        <div className="overflow-x-auto rounded-xl border border-teal-200/70 dark:border-teal-900/50 bg-white dark:bg-slate-900">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-teal-50/70 dark:bg-teal-950/40 border-b border-teal-200/60 dark:border-teal-900/50 text-[10px] font-bold uppercase tracking-wider text-teal-900/70 dark:text-teal-300/80">
                                                        <th className="py-2.5 px-4">NO. TRANSAKSI</th>
                                                        <th className="py-2.5 px-4">WAKTU</th>
                                                        <th className="py-2.5 px-4">PELANGGAN</th>
                                                        <th className="py-2.5 px-4">ITEM</th>
                                                        <th className="py-2.5 px-4">METODE</th>
                                                        <th className="py-2.5 px-4 text-right">PENDAPATAN</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-teal-100/70 dark:divide-slate-800/80 text-xs">
                                                    {group.transactions.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="py-4 px-4 text-center text-slate-400">
                                                                Tidak ada transaksi pada tanggal ini.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        group.transactions.map((trx) => (
                                                            <tr key={trx.uid} className="hover:bg-teal-50/40 dark:hover:bg-slate-800/40">
                                                                <td className="py-2.5 px-4 font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                                                                    {trx.noTransaksi}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                    {trx.timeLabel}
                                                                </td>
                                                                <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                                    {trx.customer}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                                                    {trx.itemsSummary}
                                                                </td>
                                                                <td className="py-2.5 px-4 whitespace-nowrap">
                                                                    <span
                                                                        className={
                                                                            trx.method === 'QRIS'
                                                                                ? 'inline-flex items-center rounded-md bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 dark:bg-teal-950/80 dark:text-teal-300'
                                                                                : 'inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                                                        }
                                                                    >
                                                                        {trx.method}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2.5 px-4 text-right font-bold text-teal-800 dark:text-teal-300 whitespace-nowrap">
                                                                    {formatRupiah(trx.amount)}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Bubble 2: Riwayat Pembelian Pemasok (Nuansa Amber) */}
                                    <div className="rounded-2xl border border-amber-200/85 bg-amber-50/45 dark:border-amber-900/50 dark:bg-amber-950/20 p-4 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="h-2.5 w-2.5 rounded-full bg-amber-500 dark:bg-amber-400" />
                                                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                                                    Riwayat Pembelian Pemasok ({group.purchases.length})
                                                </span>
                                            </div>
                                            <span className="rounded-full bg-amber-100/90 dark:bg-amber-950 px-3 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                                Subtotal Pembelian: {formatRupiah(group.totalPurchases)}
                                            </span>
                                        </div>

                                        <div className="overflow-x-auto rounded-xl border border-amber-200/75 dark:border-amber-900/50 bg-white dark:bg-slate-900">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-amber-50/80 dark:bg-amber-950/40 border-b border-amber-200/60 dark:border-amber-900/50 text-[10px] font-bold uppercase tracking-wider text-amber-900/75 dark:text-amber-300/80">
                                                        <th className="py-2.5 px-4">NO. PEMBELIAN</th>
                                                        <th className="py-2.5 px-4">ITEM</th>
                                                        <th className="py-2.5 px-4">JUMLAH</th>
                                                        <th className="py-2.5 px-4">PEMASOK</th>
                                                        <th className="py-2.5 px-4">DICATAT OLEH</th>
                                                        <th className="py-2.5 px-4 text-right">TOTAL PEMBELIAN</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-amber-100/70 dark:divide-slate-800/80 text-xs">
                                                    {group.purchases.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="py-4 px-4 text-center text-slate-400">
                                                                Tidak ada pembelian pemasok pada tanggal ini.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        group.purchases.map((pur) => (
                                                            <tr key={pur.uid} className="hover:bg-amber-50/45 dark:hover:bg-slate-800/40">
                                                                <td className="py-2.5 px-4 font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                                                    {pur.noPembelian}
                                                                </td>
                                                                <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-200">
                                                                    {pur.item}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                                    {pur.qtyLabel}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                                    {pur.supplier}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                    {pur.recordedBy}
                                                                </td>
                                                                <td className="py-2.5 px-4 text-right font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                                                    {formatRupiah(pur.amount)}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </section>
                            ))
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
