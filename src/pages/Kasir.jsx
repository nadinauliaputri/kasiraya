import React, { useMemo, useState, useEffect, useCallback } from 'react';
import StrukModal from '../components/StrukModal.jsx';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORIES = ['Semua', 'Makanan', 'Minuman', 'Camilan', 'Lainnya'];

function formatRupiah(num) {
    return `Rp ${Number(num || 0).toLocaleString('id-ID')}`;
}

function formatFullDateId(date = new Date()) {
    return date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function formatIsoDateOnly(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatShortDateTimeId(rawDate) {
    const d = rawDate ? new Date(rawDate) : new Date();
    if (Number.isNaN(d.getTime())) return String(rawDate || '-');
    return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

async function saveCustomerIfNeeded(rawName, userId) {
    const cleanName = String(rawName || '').trim();
    if (!cleanName || !userId) return null;

    const lower = cleanName.toLowerCase();
    if (lower === 'pelanggan umum' || lower === 'umum' || lower === '-') {
        return null;
    }

    const { data: existingRows, error: selectError } = await supabase
        .from('pelanggan')
        .select('id, nama_pelanggan')
        .eq('user_id', userId)
        .ilike('nama_pelanggan', cleanName)
        .limit(1);

    if (!selectError && Array.isArray(existingRows) && existingRows.length > 0) {
        return existingRows[0];
    }

    const { data: insertedRow, error: insertError } = await supabase
        .from('pelanggan')
        .insert({ nama_pelanggan: cleanName, user_id: userId })
        .select('id, nama_pelanggan')
        .single();

    if (insertError) {
        console.warn('Gagal menyimpan pelanggan ke tabel pelanggan:', insertError.message);
        return null;
    }

    return insertedRow;
}

function normalizeProduct(row, idx) {
    const category = row.kategori || row.category || 'Lainnya';
    const bannerMap = {
        Makanan: 'bg-emerald-50/80 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
        Minuman: 'bg-purple-50/80 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
        Camilan: 'bg-amber-50/80 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
        Lainnya: 'bg-sky-50/80 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
    };

    return {
        id: row.id ?? `prod-${idx + 1}`,
        name: row.nama_produk || row.nama || row.name || 'Produk Tanpa Nama',
        category,
        price: Number(row.harga_jual ?? row.harga ?? row.price ?? 0) || 0,
        stock: Number(row.stok ?? row.stock ?? 0) || 0,
        bannerClass: bannerMap[category] || bannerMap.Lainnya,
    };
}

function normalizeTransaction(row, detailsByTrxId = new Map(), idx = 0) {
    const rawTime = row.waktu || row.created_at || row.tanggal_transaksi || new Date().toISOString();
    const d = new Date(rawTime);
    const timestamp = Number.isNaN(d.getTime()) ? Date.now() : d.getTime();
    const dateLabel = Number.isNaN(d.getTime()) ? formatFullDateId() : formatFullDateId(d);

    const methodRaw = String(row.metode || row.metode_pembayaran || 'Tunai');
    const method = methodRaw.toLowerCase().includes('qris') ? 'QRIS' : 'Tunai';

    const detailRows = row.id ? detailsByTrxId.get(row.id) || [] : [];
    const mappedDetails = detailRows.map((det) => ({
        name: det.nama_item || 'Item',
        qty: Number(det.jumlah ?? 1) || 1,
        price: Number(det.harga_satuan ?? 0) || 0,
        subtotal: Number(det.sub_total ?? (Number(det.jumlah ?? 1) * Number(det.harga_satuan ?? 0))) || 0,
    }));

    const itemsSummary =
        mappedDetails.length > 0
            ? mappedDetails.map((i) => `${i.name} (${i.qty})`).join(', ')
            : row.item || 'Item transaksi';

    const subtotalFromDetails = mappedDetails.reduce((sum, i) => sum + i.subtotal, 0);
    const subtotal = Number(row.sub_total ?? row.total ?? (subtotalFromDetails || 0)) || 0;
    const cashPaid = Number(row.nominal_bayar ?? subtotal) || subtotal;
    const change = Number(row.kembalian ?? 0) || 0;

    return {
        dbId: row.id || null,
        id: row.no_transaksi || row.id || `TRX-${idx + 1}`,
        customer: row.pelanggan || 'Pelanggan Umum',
        cashier: row.kasir || 'Kasir Kasiraya',
        dateLabel,
        time: formatShortDateTimeId(rawTime),
        timestamp,
        method,
        status: row.status_bayar || 'Lunas',
        items: mappedDetails,
        itemsSummary,
        subtotal,
        discount: 0,
        total: subtotal,
        cashPaid,
        change,
    };
}

function ProductBannerIcon({ category }) {
    if (category === 'Minuman') {
        return (
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
        );
    }
    if (category === 'Lainnya') {
        return (
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
        );
    }
    return (
        <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    );
}

export default function Kasir({ darkMode = false, toggleDark = () => { } }) {
    const { user, loading: authLoading } = useAuth();
    const userId = user?.id || null;

    const [activeTab, setActiveTab] = useState('kasir');
    const [products, setProducts] = useState([]);
    const [history, setHistory] = useState([]);

    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [searchQuery, setSearchQuery] = useState('');
    const [cart, setCart] = useState([]);
    const [customerName, setCustomerName] = useState('');
    const [cashierName, setCashierName] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('Tunai');
    const [cashPaid, setCashPaid] = useState('');
    const [discount, setDiscount] = useState(0);
    const [statusMessage, setStatusMessage] = useState('');
    const [savingTrx, setSavingTrx] = useState(false);

    const [receiptModal, setReceiptModal] = useState(null);
    const [paperSize, setPaperSize] = useState('58mm');

    const resolveActiveUserId = useCallback(async () => {
        if (userId) return userId;
        const { data } = await supabase.auth.getUser();
        return data?.user?.id || null;
    }, [userId]);

    const fetchDefaultCashier = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setCashierName('');
            return;
        }

        const { data } = await supabase
            .from('profil_gerai')
            .select('nama_administrator')
            .eq('id', activeUserId)
            .maybeSingle();

        const name = data?.nama_administrator || user?.user_metadata?.full_name || 'Kasir Kasiraya';
        setCashierName(name);
    }, [resolveActiveUserId, user]);

    const fetchProducts = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setProducts([]);
            return;
        }

        const { data, error } = await supabase
            .from('produk')
            .select('*')
            .eq('user_id', activeUserId);

        if (error) {
            console.warn('Gagal mengambil produk:', error.message);
            return;
        }
        const rows = Array.isArray(data) ? data : [];
        setProducts(rows.map((row, idx) => normalizeProduct(row, idx)));
    }, [resolveActiveUserId]);

    const fetchHistory = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setHistory([]);
            return;
        }

        const [{ data: trxRows, error: trxError }, { data: detailRows, error: detailError }] =
            await Promise.all([
                supabase.from('transaksi').select('*').eq('user_id', activeUserId).order('waktu', { ascending: false }),
                supabase.from('detail_transaksi').select('*').eq('user_id', activeUserId),
            ]);

        if (trxError) {
            console.warn('Gagal mengambil riwayat transaksi:', trxError.message);
            return;
        }
        if (detailError) {
            console.warn('Gagal mengambil detail transaksi:', detailError.message);
        }

        const detailsByTrxId = new Map();
        (Array.isArray(detailRows) ? detailRows : []).forEach((det) => {
            if (!det.transaksi_id) return;
            const list = detailsByTrxId.get(det.transaksi_id) || [];
            list.push(det);
            detailsByTrxId.set(det.transaksi_id, list);
        });

        const normalized = (Array.isArray(trxRows) ? trxRows : [])
            .map((row, idx) => normalizeTransaction(row, detailsByTrxId, idx))
            .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

        setHistory(normalized);
    }, [resolveActiveUserId]);

    useEffect(() => {
        setProducts([]);
        setHistory([]);
        setCart([]);
        setCashPaid('');
        setCustomerName('');
        setStatusMessage('');
        setReceiptModal(null);

        if (authLoading) return;

        fetchDefaultCashier();
        fetchProducts();
        fetchHistory();

        const channelId = userId || 'session';

        const productChannel = supabase
            .channel(`kasir-produk-${channelId}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'produk' },
                () => {
                    fetchProducts();
                }
            )
            .subscribe();

        const transactionChannel = supabase
            .channel(`kasir-transaksi-detail-${channelId}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'transaksi' },
                () => {
                    fetchHistory();
                }
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'detail_transaksi' },
                () => {
                    fetchHistory();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(productChannel);
            supabase.removeChannel(transactionChannel);
        };
    }, [userId, authLoading, fetchDefaultCashier, fetchProducts, fetchHistory]);

    const todayDateLabel = useMemo(() => formatFullDateId(new Date()), []);

    const groupedHistory = useMemo(() => {
        const groups = [];
        const map = new Map();

        const sortedHistory = [...history].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

        sortedHistory.forEach((trx) => {
            const key = trx.dateLabel || todayDateLabel;
            if (!map.has(key)) {
                const entry = {
                    dateLabel: key,
                    isToday: key === todayDateLabel,
                    totalAmount: 0,
                    transactions: [],
                };
                map.set(key, entry);
                groups.push(entry);
            }
            const target = map.get(key);
            target.totalAmount += Number(trx.total || 0);
            target.transactions.push(trx);
        });

        return groups;
    }, [history, todayDateLabel]);

    const filteredProducts = useMemo(() => {
        return products.filter((item) => {
            const matchCategory = selectedCategory === 'Semua' || item.category === selectedCategory;
            const q = searchQuery.trim().toLowerCase();
            const matchSearch =
                !q ||
                item.name.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q);
            return matchCategory && matchSearch;
        });
    }, [products, selectedCategory, searchQuery]);

    const totalItems = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);
    const subtotal = useMemo(() => cart.reduce((acc, item) => acc + item.price * item.qty, 0), [cart]);
    const grandTotal = Math.max(0, subtotal - Number(discount || 0));

    const parsedCashPaid = useMemo(() => {
        const cleaned = String(cashPaid || '').replace(/[^\d]/g, '');
        return cleaned ? Number(cleaned) : 0;
    }, [cashPaid]);

    const changeAmount = useMemo(() => {
        if (paymentMethod !== 'Tunai') return 0;
        return Math.max(0, parsedCashPaid - grandTotal);
    }, [paymentMethod, parsedCashPaid, grandTotal]);

    const handleAddToCart = (product) => {
        setStatusMessage('');
        if (product.stock <= 0) return;

        setCart((prev) => {
            const existing = prev.find((c) => c.productId === product.id);
            if (existing) {
                if (existing.qty >= product.stock) return prev;
                return prev.map((c) =>
                    c.productId === product.id ? { ...c, qty: c.qty + 1 } : c
                );
            }
            return [...prev, { productId: product.id, name: product.name, price: product.price, qty: 1 }];
        });
    };

    const handleUpdateQty = (productId, delta) => {
        setStatusMessage('');
        const prod = products.find((p) => p.id === productId);
        const maxStock = prod ? prod.stock : 99;

        setCart((prev) =>
            prev
                .map((item) => {
                    if (item.productId !== productId) return item;
                    const nextQty = item.qty + delta;
                    if (nextQty <= 0) return null;
                    if (nextQty > maxStock) return item;
                    return { ...item, qty: nextQty };
                })
                .filter(Boolean)
        );
    };

    const handleClearCart = () => {
        setCart([]);
        setCashPaid('');
        setStatusMessage('');
    };

    const openReceipt = (trx) => {
        setReceiptModal(trx);
    };

    const generateSequentialId = async (targetDate = new Date()) => {
        const dateStr = `${targetDate.getFullYear()}${String(targetDate.getMonth() + 1).padStart(2, '0')}${String(targetDate.getDate()).padStart(2, '0')}`;
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) return `TRX-${dateStr}-1`;

        const { data, error } = await supabase
            .from('transaksi')
            .select('no_transaksi')
            .eq('user_id', activeUserId)
            .ilike('no_transaksi', `TRX-${dateStr}-%`);

        if (error) {
            console.warn('Gagal fetch transaksi ID:', error.message);
        }

        const rows = Array.isArray(data) ? data : [];
        const maxSeq = rows
            .map((row) => {
                const match = String(row.no_transaksi || '').match(/^TRX-\d{8}-(\d+)$/);
                return match ? parseInt(match[1], 10) : 0;
            })
            .reduce((a, b) => Math.max(a, b), 0);

        return `TRX-${dateStr}-${maxSeq + 1}`;
    };

    const handlePrintAndSave = async () => {
        const activeUserId = await resolveActiveUserId();
        if (cart.length === 0 || savingTrx) return;
        if (!activeUserId) {
            setStatusMessage('Sesi akun belum terbaca. Silakan refresh halaman atau login ulang.');
            return;
        }
        if (paymentMethod === 'Tunai' && parsedCashPaid < grandTotal) {
            setStatusMessage('Uang bayar kurang dari total pembayaran.');
            return;
        }

        setSavingTrx(true);
        setStatusMessage('');

        try {
            const now = new Date();
            const isoTime = now.toISOString();
            const dateOnly = formatIsoDateOnly(now);
            const trimmedCustomer = customerName.trim();
            const finalCustomer = trimmedCustomer || 'Pelanggan Umum';
            const finalCashier = cashierName.trim() || 'Kasir Kasiraya';
            const newTrxId = await generateSequentialId(now);
            const dateLabel = formatFullDateId(now);
            const nowFormatted = formatShortDateTimeId(now);

            const itemsSnapshot = cart.map((c) => ({
                productId: c.productId,
                name: c.name,
                qty: c.qty,
                price: c.price,
                subtotal: c.price * c.qty,
            }));

            const itemsSummary = itemsSnapshot.map((c) => `${c.name} (${c.qty})`).join(', ');
            const finalCashPaid = paymentMethod === 'Tunai' ? parsedCashPaid : grandTotal;
            const finalChange = paymentMethod === 'Tunai' ? changeAmount : 0;

            await saveCustomerIfNeeded(trimmedCustomer, activeUserId);

            const { data: insertedTrx, error: trxError } = await supabase
                .from('transaksi')
                .insert({
                    no_transaksi: newTrxId,
                    pelanggan: finalCustomer,
                    kasir: finalCashier,
                    waktu: isoTime,
                    tanggal_transaksi: dateOnly,
                    item: itemsSummary,
                    metode: paymentMethod,
                    sub_total: grandTotal,
                    nominal_bayar: finalCashPaid,
                    kembalian: finalChange,
                    status_bayar: 'Lunas',
                    user_id: activeUserId,
                })
                .select()
                .single();

            if (trxError) {
                console.warn('Insert ke tabel transaksi gagal:', trxError.message);
                setStatusMessage(`Gagal simpan transaksi ke database: ${trxError.message}`);
                return;
            }

            const insertedTrxId = insertedTrx?.id;
            if (insertedTrxId) {
                const detailPayloads = itemsSnapshot.map((item) => ({
                    transaksi_id: insertedTrxId,
                    nama_item: item.name,
                    harga_satuan: item.price,
                    jumlah: item.qty,
                    sub_total: item.subtotal,
                    user_id: activeUserId,
                }));

                const { error: detailError } = await supabase
                    .from('detail_transaksi')
                    .insert(detailPayloads);

                if (detailError) {
                    console.warn('Insert ke detail_transaksi gagal:', detailError.message);
                }
            }

            for (const item of cart) {
                const prod = products.find((p) => p.id === item.productId);
                if (!prod) continue;
                const nextStock = Math.max(0, prod.stock - item.qty);
                await supabase
                    .from('produk')
                    .update({ stok: nextStock })
                    .eq('id', item.productId)
                    .eq('user_id', activeUserId);
            }

            await Promise.all([fetchHistory(), fetchProducts()]);

            const newRecord = {
                dbId: insertedTrxId || null,
                id: newTrxId,
                customer: finalCustomer,
                cashier: finalCashier,
                dateLabel,
                time: nowFormatted,
                timestamp: now.getTime(),
                method: paymentMethod,
                status: 'Lunas',
                items: itemsSnapshot,
                itemsSummary,
                subtotal: grandTotal,
                discount: Number(discount || 0),
                total: grandTotal,
                cashPaid: finalCashPaid,
                change: finalChange,
            };

            openReceipt(newRecord);
            setCart([]);
            setCashPaid('');
            setCustomerName('');
            setStatusMessage(`Transaksi ${newTrxId} berhasil disimpan.`);
        } finally {
            setSavingTrx(false);
        }
    };

    return (
        <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            <Sidebar activeMenu="kasir" />

            <div className="flex-1 flex flex-col min-w-0">
                <DashboardHeader
                    currentPageLabel="Kasir & Transaksi"
                    darkMode={darkMode}
                    toggleDark={toggleDark}
                />

                <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pb-24 lg:p-6 space-y-5">
                    <div>
                        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Kasir & Transaksi
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Kelola pesanan dan proses pembayaran pelanggan.
                        </p>
                    </div>

                    <div className="flex items-center gap-5 border-b border-slate-200/80 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setActiveTab('kasir')}
                            className={
                                activeTab === 'kasir'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <span>Kasir</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setActiveTab('riwayat');
                                fetchHistory();
                            }}
                            className={
                                activeTab === 'riwayat'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>Riwayat Transaksi ({history.length})</span>
                        </button>
                    </div>

                    {statusMessage && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                            {statusMessage}
                        </div>
                    )}

                    {activeTab === 'kasir' ? (
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                            <section className="xl:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                    <div className="relative flex-1">
                                        <svg
                                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            viewBox="0 0 24 24"
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Cari produk atau menu..."
                                            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {CATEGORIES.map((category) => {
                                            const isActive = selectedCategory === category;
                                            return (
                                                <button
                                                    key={category}
                                                    type="button"
                                                    onClick={() => setSelectedCategory(category)}
                                                    className={
                                                        isActive
                                                            ? 'rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white dark:bg-teal-600'
                                                            : 'rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition'
                                                    }
                                                >
                                                    {category}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {filteredProducts.length === 0 ? (
                                        <p className="col-span-full py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                                            Belum ada produk yang tersedia di database.
                                        </p>
                                    ) : (
                                        filteredProducts.map((product) => (
                                            <button
                                                key={product.id}
                                                type="button"
                                                onClick={() => handleAddToCart(product)}
                                                disabled={product.stock <= 0}
                                                className="group text-left rounded-2xl border border-slate-200/80 bg-white overflow-hidden hover:border-teal-500/70 hover:shadow-sm disabled:opacity-55 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-teal-500/50 transition flex flex-col justify-between"
                                            >
                                                <div className={`relative h-24 w-full flex items-center justify-center ${product.bannerClass}`}>
                                                    <span className="absolute top-2.5 right-2.5 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-900/80 dark:text-slate-300">
                                                        Stok {product.stock}
                                                    </span>
                                                    <ProductBannerIcon category={product.category} />
                                                </div>

                                                <div className="p-3.5 space-y-1">
                                                    <h3 className="text-xs font-bold text-slate-800 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-400 transition truncate">
                                                        {product.name}
                                                    </h3>
                                                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                                        {product.category}
                                                    </p>
                                                    <p className="pt-1 text-xs font-extrabold text-teal-700 dark:text-teal-400">
                                                        {formatRupiah(product.price)}
                                                    </p>
                                                </div>
                                            </button>
                                        ))
                                    )}
                                </div>
                            </section>

                            <aside className="xl:col-span-4 rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-4 sm:p-5 shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50 space-y-4">
                                <div className="flex items-center justify-between border-b border-emerald-200/70 pb-3 dark:border-slate-800">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-sm font-bold text-emerald-950 dark:text-white">
                                            Pesanan
                                        </h2>
                                        <span className="rounded-full bg-emerald-100/90 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-teal-950 dark:border-teal-800 dark:text-teal-300">
                                            {totalItems} item
                                        </span>
                                    </div>

                                    {cart.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleClearCart}
                                            className="text-[11px] font-semibold text-red-500 hover:text-red-600 dark:text-red-400 transition"
                                        >
                                            Hapus Semua
                                        </button>
                                    )}
                                </div>

                                <div className="space-y-3 max-h-60 overflow-y-auto pr-0.5">
                                    {cart.length === 0 ? (
                                        <p className="py-6 text-center text-xs text-emerald-900/60 dark:text-slate-400">
                                            Klik produk di sebelah kiri untuk menambahkan ke pesanan.
                                        </p>
                                    ) : (
                                        cart.map((item) => (
                                            <div
                                                key={item.productId}
                                                className="flex items-center justify-between gap-3 border-b border-emerald-200/60 pb-2.5 last:border-none dark:border-slate-800/80"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                                                        {item.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                        {formatRupiah(item.price)}
                                                    </p>
                                                </div>

                                                <div className="flex items-center gap-2 shrink-0">
                                                    <div className="inline-flex items-center rounded-lg border border-emerald-200 bg-white/90 dark:border-slate-700 dark:bg-slate-800">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUpdateQty(item.productId, -1)}
                                                            aria-label={`Kurangi jumlah ${item.name}`}
                                                            className="h-6 w-6 flex items-center justify-center text-xs font-bold text-slate-600 hover:bg-emerald-50 dark:text-slate-300 dark:hover:bg-slate-700 rounded-l-lg"
                                                        >
                                                            -
                                                        </button>
                                                        <span className="px-2 text-xs font-bold text-slate-800 dark:text-white">
                                                            {item.qty}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleUpdateQty(item.productId, 1)}
                                                            aria-label={`Tambah jumlah ${item.name}`}
                                                            className="h-6 w-6 flex items-center justify-center text-xs font-bold text-slate-600 hover:bg-emerald-50 dark:text-slate-300 dark:hover:bg-slate-700 rounded-r-lg"
                                                        >
                                                            +
                                                        </button>
                                                    </div>

                                                    <span className="w-16 text-right text-xs font-bold text-slate-800 dark:text-white">
                                                        {formatRupiah(item.price * item.qty)}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <div>
                                        <label className="block text-[11px] font-medium text-emerald-950/75 dark:text-slate-400 mb-1">
                                            Pelanggan
                                        </label>
                                        <input
                                            type="text"
                                            value={customerName}
                                            onChange={(e) => setCustomerName(e.target.value)}
                                            placeholder="Pelanggan Umum"
                                            className="w-full rounded-lg border border-emerald-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-medium text-emerald-950/75 dark:text-slate-400 mb-1">
                                            Kasir / Pengguna
                                        </label>
                                        <input
                                            type="text"
                                            value={cashierName}
                                            onChange={(e) => setCashierName(e.target.value)}
                                            className="w-full rounded-lg border border-emerald-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-emerald-950/75 dark:text-slate-400 mb-1.5">
                                        Metode Pembayaran
                                    </label>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {['Tunai', 'QRIS'].map((method) => {
                                            const active = paymentMethod === method;
                                            return (
                                                <button
                                                    key={method}
                                                    type="button"
                                                    onClick={() => setPaymentMethod(method)}
                                                    className={
                                                        active
                                                            ? 'rounded-lg border border-teal-600 bg-emerald-100/80 py-2 text-xs font-bold text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-300'
                                                            : 'rounded-lg border border-emerald-200/80 bg-white/90 py-2 text-xs font-medium text-slate-600 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 transition'
                                                    }
                                                >
                                                    {method}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {paymentMethod === 'Tunai' && (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[11px] font-medium text-emerald-950/75 dark:text-slate-400 mb-1">
                                                Uang Bayar
                                            </label>
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                value={cashPaid}
                                                onChange={(e) => setCashPaid(e.target.value)}
                                                placeholder="0"
                                                className="w-full rounded-lg border border-emerald-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-medium text-emerald-950/75 dark:text-slate-400 mb-1">
                                                Kembalian
                                            </label>
                                            <div className="rounded-lg border border-emerald-200/90 bg-white/85 px-2.5 py-1.5 text-xs font-bold text-teal-700 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
                                                {formatRupiah(changeAmount)}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-1.5 border-t border-emerald-200/75 pt-3 text-xs dark:border-slate-800">
                                    <div className="flex items-center justify-between text-emerald-950/70 dark:text-slate-400">
                                        <span>Subtotal</span>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                            {formatRupiah(subtotal)}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-emerald-950/70 dark:text-slate-400">
                                        <span>Diskon</span>
                                        <button
                                            type="button"
                                            onClick={() => setDiscount((prev) => (prev > 0 ? 0 : 5000))}
                                            className="font-semibold text-slate-800 hover:text-teal-600 dark:text-slate-200"
                                        >
                                            {discount > 0 ? `- ${formatRupiah(discount)}` : 'Rp 0'}
                                        </button>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 text-sm font-extrabold">
                                        <span className="text-emerald-950 dark:text-white">Total Pembayaran</span>
                                        <span className="text-base text-teal-700 dark:text-teal-400">
                                            {formatRupiah(grandTotal)}
                                        </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handlePrintAndSave}
                                    disabled={cart.length === 0 || savingTrx || authLoading}
                                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
                                >
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                    </svg>
                                    <span>{savingTrx ? 'Menyimpan...' : 'Cetak Struk'}</span>
                                </button>
                            </aside>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {groupedHistory.length === 0 ? (
                                <section className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
                                    Belum ada riwayat transaksi tersimpan.
                                </section>
                            ) : (
                                groupedHistory.map((group) => (
                                    <section
                                        key={group.dateLabel}
                                        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
                                            <div className="flex items-center gap-2.5">
                                                <span className="h-2.5 w-2.5 rounded-full bg-teal-600 shrink-0" />
                                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                                    {group.dateLabel}
                                                </h2>
                                                {group.isToday && (
                                                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                                        Hari Ini
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-2 text-xs">
                                                <span className="font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                                                    {group.isToday ? 'TOTAL HARI INI:' : 'TOTAL TANGGAL INI:'}
                                                </span>
                                                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                                    {formatRupiah(group.totalAmount)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                                                        <th className="py-2.5 px-4">NO. TRANSAKSI</th>
                                                        <th className="py-2.5 px-4">PELANGGAN</th>
                                                        <th className="py-2.5 px-4">KASIR</th>
                                                        <th className="py-2.5 px-4">WAKTU</th>
                                                        <th className="py-2.5 px-4">ITEM</th>
                                                        <th className="py-2.5 px-4">METODE</th>
                                                        <th className="py-2.5 px-4 text-right">SUB TOTAL</th>
                                                        <th className="py-2.5 px-4 text-right">STRUK</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                                                    {group.transactions.map((trx) => (
                                                        <tr key={trx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                                                            <td className="py-3 px-4 font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap">
                                                                {trx.id}
                                                            </td>
                                                            <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                                {trx.customer}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                {trx.cashier}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                {trx.time}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                                                {trx.itemsSummary}
                                                            </td>
                                                            <td className="py-3 px-4 whitespace-nowrap">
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
                                                            <td className="py-3 px-4 text-right font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                                {formatRupiah(trx.total)}
                                                            </td>
                                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openReceipt(trx)}
                                                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:border-slate-700 dark:text-teal-300 dark:hover:bg-teal-950/60 transition"
                                                                >
                                                                    Lihat Struk
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>
                                ))
                            )}
                        </div>
                    )}
                </main>
            </div>

            <StrukModal
                receipt={receiptModal}
                onClose={() => setReceiptModal(null)}
                paperSize={paperSize}
                onChangePaperSize={setPaperSize}
            />
        </div>
    );
}
