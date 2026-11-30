import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';

function formatRupiah(num) {
    return `Rp ${Number(num || 0).toLocaleString('id-ID')}`;
}

function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatFullDateId(isoDate) {
    if (!isoDate) return formatFullDateId(getTodayIso());
    const parts = String(isoDate).split('T')[0].split('-');
    if (parts.length === 3) {
        const [y, m, d] = parts;
        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
        if (!Number.isNaN(dateObj.getTime())) {
            return dateObj.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            });
        }
    }
    const fallback = new Date(isoDate);
    if (!Number.isNaN(fallback.getTime())) {
        return fallback.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    }
    return String(isoDate);
}

function formatShortDateId(isoDate) {
    if (!isoDate) return formatShortDateId(getTodayIso());
    const parts = String(isoDate).split('T')[0].split('-');
    if (parts.length === 3) {
        const [y, m, d] = parts;
        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
        if (!Number.isNaN(dateObj.getTime())) {
            return dateObj.toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        }
    }
    const fallback = new Date(isoDate);
    if (!Number.isNaN(fallback.getTime())) {
        return fallback.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    }
    return String(isoDate);
}

function getNextSupplierCode(existingCodes = []) {
    const maxNum = existingCodes.reduce((max, code) => {
        const match = String(code || '').trim().match(/^SUP-(\d+)$/i);
        if (!match) return max;
        const parsed = parseInt(match[1], 10);
        return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 0);

    return `SUP-${String(maxNum + 1).padStart(3, '0')}`;
}

function getNextPurchaseCode(existingCodes = [], dateIso = getTodayIso()) {
    const compactDate = String(dateIso || getTodayIso()).replace(/-/g, '').slice(2, 8);
    const maxNum = existingCodes.reduce((max, code) => {
        const match = String(code || '').trim().match(/^PB-(?:\d{4,6}-)?(\d+)$/i);
        if (!match) return max;
        const parsed = parseInt(match[1], 10);
        return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 0);

    return `PB-${compactDate}-${String(maxNum + 1).padStart(3, '0')}`;
}

function normalizeSupplier(row, idx) {
    return {
        uuid: row.id,
        rowId: row.id,
        id: row.kode || row.kode_pemasok || row.id || `SUP-${String(idx + 1).padStart(3, '0')}`,
        name: row.nama_pemasok || row.nama || row.name || 'Pemasok Tanpa Nama',
        category: row.kategori || row.category || 'Pemasok Umum',
        contact: row.kontak || row.telepon || row.no_hp || row.contact || '-',
        address: row.alamat || row.address || '-',
    };
}

function normalizePurchase(row, idx) {
    const rawDate = row.tanggal || row.created_at || getTodayIso();
    const dateIso = String(rawDate).split('T')[0];
    const qtyNumber = Number(row.jumlah ?? row.qty ?? 0) || 0;
    const unitLabel = row.satuan ? `${qtyNumber} ${row.satuan}` : `${qtyNumber} unit`;

    return {
        rowId: row.id,
        id: row.no_pembelian || row.kode_pembelian || row.id || `PB-${idx + 1}`,
        dateIso,
        fullDateLabel: formatFullDateId(dateIso),
        shortDateLabel: formatShortDateId(dateIso),
        item: row.item || row.nama_item || row.nama_produk || 'Item Pembelian',
        qtyNumber,
        qtyLabel: qtyNumber > 0 ? unitLabel : '1 unit',
        supplierId: row.pemasok_id || row.id_pemasok || null,
        supplier: row.pemasok || row.supplier || row.nama_pemasok || 'Pemasok Umum',
        recordedBy: row.dicatat_oleh || row.recorded_by || row.kasir || 'Admin',
        total: Number(row.total ?? row.total_harga ?? 0) || 0,
    };
}

export default function Pemasok({ darkMode = false, toggleDark = () => { } }) {
    const { user, loading: authLoading } = useAuth();
    const userId = user?.id || null;

    const [activeTab, setActiveTab] = useState('riwayat');
    const [purchases, setPurchases] = useState([]);
    const [suppliers, setSuppliers] = useState([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [statusMessage, setStatusMessage] = useState('');
    const [saving, setSaving] = useState(false);

    const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
    const [editingPurchase, setEditingPurchase] = useState(null);
    const [formCode, setFormCode] = useState('');
    const [formDate, setFormDate] = useState(() => getTodayIso());
    const [formItem, setFormItem] = useState('');
    const [formQty, setFormQty] = useState('');
    const [formSupplierId, setFormSupplierId] = useState('');
    const [formSupplier, setFormSupplier] = useState('');
    const [formRecordedBy, setFormRecordedBy] = useState('Admin');
    const [formTotal, setFormTotal] = useState('');

    const [newSupplierName, setNewSupplierName] = useState('');
    const [newSupplierCategory, setNewSupplierCategory] = useState('');
    const [newSupplierContact, setNewSupplierContact] = useState('');
    const [newSupplierAddress, setNewSupplierAddress] = useState('');

    const resolveActiveUserId = useCallback(async () => {
        if (userId) return userId;
        const { data } = await supabase.auth.getUser();
        return data?.user?.id || null;
    }, [userId]);

    const fetchDefaultRecorder = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) return;

        const { data } = await supabase
            .from('profil_gerai')
            .select('nama_administrator')
            .eq('id', activeUserId)
            .maybeSingle();

        const adminName = data?.nama_administrator || user?.user_metadata?.full_name || 'Admin';
        setFormRecordedBy((prev) => prev || adminName);
    }, [resolveActiveUserId, user]);

    const fetchSuppliers = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setSuppliers([]);
            return;
        }

        const { data, error } = await supabase
            .from('pemasok')
            .select('*')
            .eq('user_id', activeUserId)
            .order('created_at', { ascending: true });

        if (error) {
            console.warn('Gagal mengambil data pemasok:', error.message);
            return;
        }
        const rows = Array.isArray(data) ? data : [];
        const normalized = rows.map((row, idx) => normalizeSupplier(row, idx));
        setSuppliers(normalized);
        if (normalized.length > 0) {
            setFormSupplierId((prev) => prev || normalized[0].uuid || '');
            setFormSupplier((prev) => prev || normalized[0].name);
        }
    }, [resolveActiveUserId]);

    const fetchPurchases = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setPurchases([]);
            return;
        }

        const { data, error } = await supabase
            .from('pembelian')
            .select('*')
            .eq('user_id', activeUserId);

        if (error) {
            console.warn('Gagal mengambil riwayat pembelian:', error.message);
            return;
        }
        const rows = Array.isArray(data) ? data : [];
        const normalized = rows.map((row, idx) => normalizePurchase(row, idx));
        normalized.sort((a, b) => String(b.dateIso).localeCompare(String(a.dateIso)));
        setPurchases(normalized);
    }, [resolveActiveUserId]);

    useEffect(() => {
        setSuppliers([]);
        setPurchases([]);
        setStatusMessage('');

        if (authLoading) return;

        fetchDefaultRecorder();
        fetchSuppliers();
        fetchPurchases();

        const channelId = userId || 'session';

        const supplierChannel = supabase
            .channel(`realtime-pemasok-${channelId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'pemasok' }, () => {
                fetchSuppliers();
            })
            .subscribe();

        const purchaseChannel = supabase
            .channel(`realtime-pembelian-${channelId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'pembelian' }, () => {
                fetchPurchases();
            })
            .subscribe();

        const productChannel = supabase
            .channel(`realtime-produk-pemasok-${channelId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'produk' }, () => {
                fetchPurchases();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(supplierChannel);
            supabase.removeChannel(purchaseChannel);
            supabase.removeChannel(productChannel);
        };
    }, [userId, authLoading, fetchDefaultRecorder, fetchSuppliers, fetchPurchases]);

    const filteredPurchases = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return purchases;
        return purchases.filter(
            (item) =>
                item.item.toLowerCase().includes(q) ||
                item.supplier.toLowerCase().includes(q) ||
                String(item.id).toLowerCase().includes(q) ||
                item.recordedBy.toLowerCase().includes(q) ||
                item.fullDateLabel.toLowerCase().includes(q)
        );
    }, [purchases, searchQuery]);

    const groupedByDate = useMemo(() => {
        const groups = [];
        const map = new Map();
        const todayIso = getTodayIso();

        filteredPurchases.forEach((trx) => {
            const key = trx.dateIso || trx.fullDateLabel;
            if (!map.has(key)) {
                const entry = {
                    dateKey: key,
                    fullDateLabel: trx.fullDateLabel || formatFullDateId(key),
                    isToday: key === todayIso,
                    totalDay: 0,
                    transactions: [],
                };
                map.set(key, entry);
                groups.push(entry);
            }
            const target = map.get(key);
            target.totalDay += Number(trx.total || 0);
            target.transactions.push(trx);
        });

        return groups;
    }, [filteredPurchases]);

    const openAddPurchaseModal = async () => {
        const today = getTodayIso();
        const firstSupplier = suppliers[0];
        setEditingPurchase(null);
        setFormDate(today);
        setFormItem('');
        setFormQty('');
        setFormSupplierId(firstSupplier?.uuid || '');
        setFormSupplier(firstSupplier?.name || 'Pemasok Umum');
        setFormTotal('');
        setFormCode(getNextPurchaseCode(purchases.map((p) => p.id), today));
        setIsPurchaseModalOpen(true);

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) return;

        const { data } = await supabase
            .from('pembelian')
            .select('no_pembelian')
            .eq('user_id', activeUserId);

        if (Array.isArray(data)) {
            setFormCode(getNextPurchaseCode(data.map((r) => r.no_pembelian), today));
        }
    };

    const openEditPurchaseModal = (trx) => {
        const matchedSupplier =
            suppliers.find((s) => s.uuid && s.uuid === trx.supplierId) ||
            suppliers.find((s) => s.name.toLowerCase() === String(trx.supplier || '').toLowerCase());

        setEditingPurchase(trx);
        setFormCode(trx.id);
        setFormDate(trx.dateIso || getTodayIso());
        setFormItem(trx.item);
        setFormQty(trx.qtyLabel);
        setFormSupplierId(matchedSupplier?.uuid || trx.supplierId || '');
        setFormSupplier(matchedSupplier?.name || trx.supplier);
        setFormRecordedBy(trx.recordedBy);
        setFormTotal(String(trx.total));
        setIsPurchaseModalOpen(true);
    };

    const handleSavePurchase = async (e) => {
        e.preventDefault();
        if (saving) return;

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setStatusMessage('Sesi pengguna tidak ditemukan. Silakan login ulang.');
            return;
        }

        const trimmedItem = formItem.trim();
        if (!trimmedItem) return;

        setSaving(true);
        setStatusMessage('');

        try {
            const cleanedTotal = Number(String(formTotal || '').replace(/[^\d]/g, '')) || 0;
            const finalQtyText = formQty.trim() || '1 unit';
            const matchedSupplier =
                suppliers.find((s) => s.uuid && String(s.uuid) === String(formSupplierId)) ||
                suppliers.find((s) => s.name.toLowerCase() === formSupplier.trim().toLowerCase());
            const finalSupplier = matchedSupplier?.name || formSupplier.trim() || 'Pemasok Umum';
            const finalSupplierId = matchedSupplier?.uuid || formSupplierId || null;
            const finalRecorder = formRecordedBy.trim() || 'Admin';
            const finalCode = formCode.trim() || getNextPurchaseCode(purchases.map((p) => p.id), formDate);
            const qtyNumber = Number(finalQtyText.replace(/[^\d]/g, '')) || 1;
            const extractedUnit = finalQtyText.replace(/[\d\s]/g, '').trim() || 'unit';

            const basePayload = {
                no_pembelian: finalCode,
                tanggal: formDate,
                item: trimmedItem,
                jumlah: qtyNumber,
                satuan: extractedUnit,
                pemasok_id: finalSupplierId,
                pemasok: finalSupplier,
                dicatat_oleh: finalRecorder,
                total: cleanedTotal,
                user_id: activeUserId,
            };

            const payloadWithoutSatuan = {
                no_pembelian: finalCode,
                tanggal: formDate,
                item: trimmedItem,
                jumlah: qtyNumber,
                pemasok_id: finalSupplierId,
                pemasok: finalSupplier,
                dicatat_oleh: finalRecorder,
                total: cleanedTotal,
                user_id: activeUserId,
            };

            if (editingPurchase) {
                const matchCol = editingPurchase.rowId !== undefined ? 'id' : 'no_pembelian';
                const matchVal = editingPurchase.rowId !== undefined ? editingPurchase.rowId : editingPurchase.id;

                let { error } = await supabase
                    .from('pembelian')
                    .update(basePayload)
                    .eq('user_id', activeUserId)
                    .eq(matchCol, matchVal);

                if (error && String(error.message || '').toLowerCase().includes('satuan')) {
                    ({ error } = await supabase
                        .from('pembelian')
                        .update(payloadWithoutSatuan)
                        .eq('user_id', activeUserId)
                        .eq(matchCol, matchVal));
                }

                if (error) {
                    setStatusMessage(`Gagal memperbarui pembelian: ${error.message}`);
                    return;
                }
            } else {
                let { error } = await supabase.from('pembelian').insert(basePayload);
                if (error && String(error.message || '').toLowerCase().includes('satuan')) {
                    ({ error } = await supabase.from('pembelian').insert(payloadWithoutSatuan));
                }

                if (error) {
                    setStatusMessage(`Gagal mencatat pembelian: ${error.message}`);
                    return;
                }

                if (qtyNumber > 0) {
                    const { data: prodRows } = await supabase
                        .from('produk')
                        .select('*')
                        .eq('user_id', activeUserId)
                        .ilike('nama_produk', trimmedItem);

                    const matchedProd = Array.isArray(prodRows) ? prodRows[0] : null;
                    if (matchedProd && matchedProd.id !== undefined) {
                        const currentStock = Number(matchedProd.stok ?? matchedProd.stock ?? 0) || 0;
                        await supabase
                            .from('produk')
                            .update({ stok: currentStock + qtyNumber })
                            .eq('id', matchedProd.id)
                            .eq('user_id', activeUserId);
                    }
                }
            }

            await fetchPurchases();
            setStatusMessage(`Pembelian "${trimmedItem}" berhasil ${editingPurchase ? 'diperbarui' : 'dicatat'}.`);
            setIsPurchaseModalOpen(false);
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePurchase = async (trx) => {
        setStatusMessage('');
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) return;

        const matchCol = trx.rowId !== undefined ? 'id' : 'no_pembelian';
        const matchVal = trx.rowId !== undefined ? trx.rowId : trx.id;
        const { error } = await supabase
            .from('pembelian')
            .delete()
            .eq('user_id', activeUserId)
            .eq(matchCol, matchVal);

        if (error) {
            setStatusMessage(`Gagal menghapus pembelian: ${error.message}`);
            return;
        }
        await fetchPurchases();
        setStatusMessage(`Riwayat pembelian ${trx.id} (${trx.item}) dihapus.`);
    };

    const handleAddSupplier = async (e) => {
        e.preventDefault();
        if (saving) return;

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setStatusMessage('Sesi pengguna tidak ditemukan. Silakan login ulang.');
            return;
        }

        const trimmedName = newSupplierName.trim();
        if (!trimmedName) return;

        setSaving(true);
        setStatusMessage('');

        try {
            const { data: userSuppliers } = await supabase
                .from('pemasok')
                .select('kode')
                .eq('user_id', activeUserId);

            const codePool = Array.isArray(userSuppliers) && userSuppliers.length > 0
                ? userSuppliers.map((r) => r.kode)
                : suppliers.map((s) => s.id);

            const nextId = getNextSupplierCode(codePool);
            const payload = {
                kode: nextId,
                nama_pemasok: trimmedName,
                kategori: newSupplierCategory.trim() || 'Pemasok Umum',
                kontak: newSupplierContact.trim() || '-',
                alamat: newSupplierAddress.trim() || '-',
                user_id: activeUserId,
            };

            const { data: insertedRows, error } = await supabase.from('pemasok').insert(payload).select();
            if (error) {
                setStatusMessage(`Gagal menambahkan pemasok: ${error.message}`);
                return;
            }

            await fetchSuppliers();
            const insertedSup = Array.isArray(insertedRows) ? insertedRows[0] : null;
            if (insertedSup?.id) {
                setFormSupplierId(insertedSup.id);
            }
            setFormSupplier(trimmedName);
            setNewSupplierName('');
            setNewSupplierCategory('');
            setNewSupplierContact('');
            setNewSupplierAddress('');
            setStatusMessage(`Pemasok "${trimmedName}" berhasil ditambahkan.`);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            <Sidebar activeMenu="pembelian" />

            <div className="flex-1 flex flex-col min-w-0">
                <DashboardHeader
                    currentPageLabel="Pembelian & Pemasok"
                    darkMode={darkMode}
                    toggleDark={toggleDark}
                />

                <main className="flex-1 px-4 pt-5 pb-36 sm:p-6 sm:pb-10 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Pembelian & Pemasok
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Catat restock barang dan kelola pemasok usaha Anda.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={openAddPurchaseModal}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition self-start sm:self-auto cursor-pointer"
                        >
                            <span className="text-sm leading-none">+</span>
                            <span>Catat Pembelian</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-6 border-b border-slate-200/80 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setActiveTab('riwayat')}
                            className={
                                activeTab === 'riwayat'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>Riwayat Pembelian</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('pemasok')}
                            className={
                                activeTab === 'pemasok'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                            </svg>
                            <span>Daftar Pemasok</span>
                        </button>
                    </div>

                    {statusMessage && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                            {statusMessage}
                        </div>
                    )}

                    {activeTab === 'riwayat' ? (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-4 shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50">
                                <div className="relative w-full sm:w-72">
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
                                        placeholder="Cari item atau pemasok..."
                                        className="w-full rounded-xl border border-emerald-200/90 bg-white/95 py-2 pl-9 pr-3.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                    />
                                </div>
                            </div>

                            {groupedByDate.length === 0 ? (
                                <div className="rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-8 text-center text-xs text-emerald-900/65 dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50 dark:text-slate-400">
                                    Belum ada riwayat pembelian atau tidak ada yang cocok dengan pencarian.
                                </div>
                            ) : (
                                groupedByDate.map((group) => (
                                    <section
                                        key={group.dateKey}
                                        className="rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-5 shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50 space-y-4"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/75 pb-3 dark:border-slate-800">
                                            <div className="flex items-center gap-2.5">
                                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 shrink-0" />
                                                <h2 className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-white">
                                                    {group.fullDateLabel}
                                                </h2>
                                            </div>

                                            <div className="flex items-center gap-2 text-xs">
                                                <span className="font-semibold uppercase tracking-wide text-emerald-900/65 dark:text-slate-500 text-[10px]">
                                                    {group.isToday ? 'TOTAL HARI INI:' : 'TOTAL TANGGAL INI:'}
                                                </span>
                                                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                                    {formatRupiah(group.totalDay)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="overflow-x-auto rounded-xl border border-emerald-200/75 bg-white/85 dark:border-slate-800 dark:bg-slate-900">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-emerald-50/80 dark:bg-slate-800/50 border-b border-emerald-200/70 text-[10px] font-bold uppercase tracking-wider text-emerald-900/70 dark:border-slate-800 dark:text-slate-500">
                                                        <th className="py-2.5 px-4">NO. PEMBELIAN</th>
                                                        <th className="py-2.5 px-4">TANGGAL</th>
                                                        <th className="py-2.5 px-4">ITEM</th>
                                                        <th className="py-2.5 px-4">JUMLAH</th>
                                                        <th className="py-2.5 px-4">PEMASOK</th>
                                                        <th className="py-2.5 px-4">DICATAT OLEH</th>
                                                        <th className="py-2.5 px-4">TOTAL</th>
                                                        <th className="py-2.5 px-4 text-right">AKSI</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-emerald-100/80 text-xs dark:divide-slate-800/80">
                                                    {group.transactions.map((trx) => (
                                                        <tr
                                                            key={`${trx.rowId ?? trx.id}-${trx.item}`}
                                                            className="hover:bg-emerald-50/60 dark:hover:bg-slate-800/40 transition"
                                                        >
                                                            <td className="py-3 px-4 font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap">
                                                                {trx.id}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                {trx.shortDateLabel}
                                                            </td>
                                                            <td className="py-3 px-4 font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                                {trx.item}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                                {trx.qtyLabel}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                                {trx.supplier}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                                {trx.recordedBy}
                                                            </td>
                                                            <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                                                {formatRupiah(trx.total)}
                                                            </td>
                                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEditPurchaseModal(trx)}
                                                                        aria-label={`Edit ${trx.id}`}
                                                                        className="h-7 w-7 rounded-lg border border-slate-200/90 bg-white text-slate-500 hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-teal-300 flex items-center justify-center transition cursor-pointer"
                                                                    >
                                                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                                        </svg>
                                                                    </button>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeletePurchase(trx)}
                                                                        aria-label={`Hapus ${trx.id}`}
                                                                        className="h-7 w-7 rounded-lg border border-slate-200/90 bg-white text-slate-500 hover:border-rose-500 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition cursor-pointer"
                                                                    >
                                                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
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
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pb-6">
                            <section className="lg:col-span-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                        Daftar Pemasok Terdaftar
                                    </h2>
                                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                                        Pemasok barang dan bahan baku untuk restock usaha.
                                    </p>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                                                <th className="py-2.5 pr-4">KODE</th>
                                                <th className="py-2.5 px-4">NAMA PEMASOK</th>
                                                <th className="py-2.5 px-4">KATEGORI</th>
                                                <th className="py-2.5 px-4">KONTAK</th>
                                                <th className="py-2.5 pl-4">ALAMAT</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                                            {suppliers.length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="py-6 text-center text-slate-400">
                                                        Belum ada pemasok terdaftar.
                                                    </td>
                                                </tr>
                                            ) : (
                                                suppliers.map((sup) => (
                                                    <tr key={`${sup.rowId ?? sup.id}-${sup.name}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                        <td className="py-3 pr-4 font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                                                            {sup.id}
                                                        </td>
                                                        <td className="py-3 px-4 font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                            {sup.name}
                                                        </td>
                                                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                            {sup.category}
                                                        </td>
                                                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                            {sup.contact}
                                                        </td>
                                                        <td className="py-3 pl-4 text-slate-500 dark:text-slate-400">
                                                            {sup.address}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>

                            <aside className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                                    Tambah Pemasok
                                </h2>
                                <form onSubmit={handleAddSupplier} className="space-y-3 text-xs">
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            Nama Pemasok
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={newSupplierName}
                                            onChange={(e) => setNewSupplierName(e.target.value)}
                                            placeholder="Contoh: PT Maju Jaya"
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            Kategori Barang
                                        </label>
                                        <input
                                            type="text"
                                            value={newSupplierCategory}
                                            onChange={(e) => setNewSupplierCategory(e.target.value)}
                                            placeholder="Contoh: Kemasan"
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            No. Telepon / Kontak
                                        </label>
                                        <input
                                            type="text"
                                            value={newSupplierContact}
                                            onChange={(e) => setNewSupplierContact(e.target.value)}
                                            placeholder="0812..."
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            Alamat
                                        </label>
                                        <input
                                            type="text"
                                            value={newSupplierAddress}
                                            onChange={(e) => setNewSupplierAddress(e.target.value)}
                                            placeholder="Alamat pemasok..."
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="w-full rounded-xl bg-teal-600 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                    >
                                        {saving ? 'Menyimpan...' : 'Simpan Pemasok'}
                                    </button>
                                </form>
                            </aside>
                        </div>
                    )}
                </main>
            </div>

            {isPurchaseModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                {editingPurchase ? 'Edit Pembelian' : 'Catat Pembelian Baru'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsPurchaseModalOpen(false)}
                                className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSavePurchase} className="mt-4 space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        No. Pembelian
                                    </label>
                                    <input
                                        type="text"
                                        value={formCode}
                                        onChange={(e) => setFormCode(e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Tanggal
                                    </label>
                                    <input
                                        type="date"
                                        value={formDate}
                                        onChange={(e) => setFormDate(e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Item
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formItem}
                                        onChange={(e) => setFormItem(e.target.value)}
                                        placeholder="Contoh: Susu UHT"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Jumlah
                                    </label>
                                    <input
                                        type="text"
                                        value={formQty}
                                        onChange={(e) => setFormQty(e.target.value)}
                                        placeholder="Contoh: 12 karton"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Pemasok
                                    </label>
                                    <select
                                        value={formSupplierId}
                                        onChange={(e) => {
                                            const selectedId = e.target.value;
                                            setFormSupplierId(selectedId);
                                            const found = suppliers.find((s) => String(s.uuid) === String(selectedId));
                                            setFormSupplier(found?.name || 'Pemasok Umum');
                                        }}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    >
                                        {suppliers.length === 0 ? (
                                            <option value="">Pemasok Umum</option>
                                        ) : (
                                            suppliers.map((sup) => (
                                                <option key={`${sup.uuid ?? sup.id}-${sup.name}`} value={sup.uuid || ''}>
                                                    {sup.name}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Dicatat Oleh
                                    </label>
                                    <input
                                        type="text"
                                        value={formRecordedBy}
                                        onChange={(e) => setFormRecordedBy(e.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                    Total Pembelian (Rp)
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    required
                                    value={formTotal}
                                    onChange={(e) => setFormTotal(e.target.value)}
                                    placeholder="450000"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsPurchaseModalOpen(false)}
                                    className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-teal-600 px-4 py-2 font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                >
                                    {saving ? 'Menyimpan...' : 'Simpan Pembelian'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}