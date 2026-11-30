import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase.js';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';

const ICON_BG_PRESETS = [
    'bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-300',
    'bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-300',
    'bg-purple-50 text-purple-600 dark:bg-purple-950/70 dark:text-purple-300',
    'bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-300',
];

function cleanText(val) {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (str === '' || str === '-' || str.toLowerCase() === 'null') return '';
    return String(val);
}

function formatRupiah(num) {
    return `Rp ${Number(num || 0).toLocaleString('id-ID')}`;
}

function getStockStatusBadge(stock) {
    if (stock <= 0) {
        return {
            label: 'Habis',
            className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300',
        };
    }
    if (stock <= 10) {
        return {
            label: 'Stok Menipis',
            className: 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300',
        };
    }
    return {
        label: 'Tersedia',
        className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
    };
}

function getNextPrefixedCode(existingCodes = [], prefix = 'PRD', padLength = 3) {
    const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
    const maxNum = existingCodes.reduce((max, code) => {
        const match = String(code || '').trim().match(regex);
        if (!match) return max;
        const parsed = parseInt(match[1], 10);
        return Number.isNaN(parsed) ? max : Math.max(max, parsed);
    }, 0);

    return `${prefix}-${String(maxNum + 1).padStart(padLength, '0')}`;
}

function normalizeProductRow(row, idx, categoryById = new Map()) {
    const code =
        cleanText(row.kode) ||
        cleanText(row.kode_produk) ||
        cleanText(row.code) ||
        `PRD-${String(idx + 1).padStart(3, '0')}`;

    const matchedCategoryFromId = row.kategori_id ? categoryById.get(String(row.kategori_id)) : '';
    const categoryName =
        cleanText(row.kategori) ||
        cleanText(row.nama_kategori) ||
        cleanText(matchedCategoryFromId) ||
        '';

    return {
        rowId: row.id,
        id: code,
        name: cleanText(row.nama_produk) || cleanText(row.nama) || cleanText(row.name) || 'Produk Tanpa Nama',
        category: categoryName,
        categoryId: row.kategori_id || null,
        price: Number(row.harga_jual ?? row.harga ?? row.price ?? 0) || 0,
        stock: Number(row.stok ?? row.stock ?? 0) || 0,
        status: cleanText(row.status) || '',
        iconBg: ICON_BG_PRESETS[idx % ICON_BG_PRESETS.length],
    };
}

function normalizeCategoryRow(row, idx) {
    const code =
        cleanText(row.kode) ||
        cleanText(row.kode_kategori) ||
        `CAT-${String(idx + 1).padStart(3, '0')}`;
    const name =
        cleanText(row.nama_kategori) ||
        cleanText(row.nama) ||
        cleanText(row.name) ||
        '';
    const description =
        cleanText(row.keterangan) ||
        cleanText(row.deskripsi) ||
        cleanText(row.description) ||
        '-';

    return {
        rowId: row.id,
        id: code,
        name,
        description,
    };
}

export default function Produk({ darkMode = false, toggleDark = () => { } }) {
    const { user, loading: authLoading } = useAuth();
    const userId = user?.id || null;

    const [activeTab, setActiveTab] = useState('produk');
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('Semua Kategori');
    const [statusMessage, setStatusMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [loadingSave, setLoadingSave] = useState(false);

    // Modal Tambah / Edit Produk
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [formCode, setFormCode] = useState('');
    const [formName, setFormName] = useState('');
    const [formCategory, setFormCategory] = useState('');
    const [formPrice, setFormPrice] = useState('');
    const [formStock, setFormStock] = useState('');

    // Tambah Kategori di tab Kategori Produk
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newCategoryDesc, setNewCategoryDesc] = useState('');
    const [savingCategory, setSavingCategory] = useState(false);

    const resolveActiveUserId = useCallback(async () => {
        if (userId) return userId;
        const { data } = await supabase.auth.getUser();
        const authUid = data?.user?.id || null;
        if (!authUid) return null;

        const { data: profil } = await supabase
            .from('profil_gerai')
            .select('id')
            .eq('id', authUid)
            .maybeSingle();

        return profil?.id || authUid;
    }, [userId]);

    const fetchProductsAndCategories = useCallback(async () => {
        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setProducts([]);
            setCategories([]);
            return;
        }

        let dbCategories = [];
        const { data: catProfileData, error: catProfileError } = await supabase
            .from('kategori_produk')
            .select('*')
            .eq('user_id', activeUserId);

        if (!catProfileError && Array.isArray(catProfileData)) {
            dbCategories = catProfileData
                .map((c, idx) => normalizeCategoryRow(c, idx))
                .filter((c) => c.name);
        } else {
            const { data: catFallbackData, error: catFallbackError } = await supabase
                .from('kategori')
                .select('*')
                .eq('user_id', activeUserId);
            if (!catFallbackError && Array.isArray(catFallbackData)) {
                dbCategories = catFallbackData
                    .map((c, idx) => normalizeCategoryRow(c, idx))
                    .filter((c) => c.name);
            }
        }

        const categoryById = new Map();
        dbCategories.forEach((c) => {
            if (c.rowId !== undefined && c.rowId !== null) {
                categoryById.set(String(c.rowId), c.name);
            }
        });

        let normalizedProducts = [];
        const { data: prodData, error: prodError } = await supabase
            .from('produk')
            .select('*')
            .eq('user_id', activeUserId);

        if (!prodError && Array.isArray(prodData)) {
            normalizedProducts = prodData.map((row, idx) => normalizeProductRow(row, idx, categoryById));
            setProducts(normalizedProducts);
        } else if (prodError) {
            console.warn('Gagal mengambil produk:', prodError.message);
            setProducts([]);
        }

        const mergedCategories = [...dbCategories];
        const existingNames = new Set(mergedCategories.map((c) => c.name.toLowerCase()));

        normalizedProducts.forEach((p) => {
            const catName = cleanText(p.category);
            if (catName && !existingNames.has(catName.toLowerCase())) {
                existingNames.add(catName.toLowerCase());
                mergedCategories.push({
                    rowId: p.categoryId || null,
                    id: `CAT-${String(mergedCategories.length + 1).padStart(3, '0')}`,
                    name: catName,
                    description: '-',
                });
            }
        });

        setCategories(mergedCategories);
    }, [resolveActiveUserId]);

    useEffect(() => {
        setProducts([]);
        setCategories([]);
        setStatusMessage('');
        setErrorMessage('');

        if (authLoading) return;

        fetchProductsAndCategories();

        const channelId = userId || 'session';

        const prodChannel = supabase
            .channel(`produk-realtime-${channelId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'produk' }, () => {
                fetchProductsAndCategories();
            })
            .subscribe();

        const catChannel = supabase
            .channel(`kategori-produk-realtime-${channelId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'kategori_produk' }, () => {
                fetchProductsAndCategories();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(prodChannel);
            supabase.removeChannel(catChannel);
        };
    }, [userId, authLoading, fetchProductsAndCategories]);

    const categoryFilterOptions = useMemo(() => {
        return ['Semua Kategori', ...categories.map((c) => c.name)];
    }, [categories]);

    const filteredProducts = useMemo(() => {
        return products.filter((item) => {
            const matchCategory =
                selectedCategory === 'Semua Kategori' || item.category === selectedCategory;
            const q = searchQuery.trim().toLowerCase();
            const matchSearch =
                !q ||
                item.name.toLowerCase().includes(q) ||
                String(item.id).toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q);
            return matchCategory && matchSearch;
        });
    }, [products, selectedCategory, searchQuery]);

    const openAddModal = async () => {
        setEditingProduct(null);
        setFormName('');
        setFormCategory(categories[0]?.name || '');
        setFormPrice('');
        setFormStock('');
        setErrorMessage('');
        setFormCode(getNextPrefixedCode(products.map((p) => p.id), 'PRD', 3));
        setIsModalOpen(true);

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) return;

        const { data, error } = await supabase
            .from('produk')
            .select('kode')
            .eq('user_id', activeUserId);

        if (!error && Array.isArray(data)) {
            setFormCode(getNextPrefixedCode(data.map((r) => r.kode), 'PRD', 3));
        }
    };

    const openEditModal = (product) => {
        setEditingProduct(product);
        setFormCode(product.id);
        setFormName(product.name);
        setFormCategory(product.category || categories[0]?.name || '');
        setFormPrice(String(product.price));
        setFormStock(String(product.stock));
        setErrorMessage('');
        setIsModalOpen(true);
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        if (loadingSave) return;

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setErrorMessage('Sesi pengguna tidak ditemukan. Silakan login ulang.');
            return;
        }

        const trimmedName = formName.trim();
        const trimmedCategory = formCategory.trim();
        const cleanedPrice = Number(String(formPrice || '').replace(/[^\d]/g, '')) || 0;
        const cleanedStock = Math.max(0, Number(String(formStock || '').replace(/[^\d]/g, '')) || 0);
        const finalCode = formCode.trim() || getNextPrefixedCode(products.map((p) => p.id), 'PRD', 3);
        const statusLabel = getStockStatusBadge(cleanedStock).label;

        if (!trimmedName) {
            setErrorMessage('Nama produk wajib diisi.');
            return;
        }

        setLoadingSave(true);
        setStatusMessage('');
        setErrorMessage('');

        try {
            const matchedCategoryObj = categories.find(
                (c) => c.name.toLowerCase() === trimmedCategory.toLowerCase()
            );
            const matchedCategoryId = matchedCategoryObj?.rowId || null;

            const basePayload = {
                kode: finalCode,
                nama_produk: trimmedName,
                kategori: trimmedCategory || null,
                kategori_id: matchedCategoryId,
                harga_jual: cleanedPrice,
                stok: cleanedStock,
                status: statusLabel,
                user_id: activeUserId,
            };

            const fallbackPayloadWithoutKategoriId = {
                kode: finalCode,
                nama_produk: trimmedName,
                kategori: trimmedCategory || null,
                harga_jual: cleanedPrice,
                stok: cleanedStock,
                status: statusLabel,
                user_id: activeUserId,
            };

            const minimalPayload = {
                kode: finalCode,
                nama_produk: trimmedName,
                kategori: trimmedCategory || null,
                harga_jual: cleanedPrice,
                stok: cleanedStock,
                user_id: activeUserId,
            };

            const payloads = [basePayload, fallbackPayloadWithoutKategoriId, minimalPayload];
            let savedOk = false;
            let lastError = null;

            for (const payload of payloads) {
                const { error } = editingProduct
                    ? await supabase
                        .from('produk')
                        .update(payload)
                        .eq('user_id', activeUserId)
                        .eq(
                            editingProduct.rowId !== undefined && editingProduct.rowId !== null
                                ? 'id'
                                : 'kode',
                            editingProduct.rowId !== undefined && editingProduct.rowId !== null
                                ? editingProduct.rowId
                                : editingProduct.id
                        )
                    : await supabase.from('produk').insert(payload);

                if (!error) {
                    savedOk = true;
                    break;
                }

                lastError = error;
                const msg = String(error.message || '').toLowerCase();
                if (!msg.includes('schema cache') && !msg.includes('column') && !msg.includes('null value')) {
                    break;
                }
            }

            if (!savedOk) {
                setErrorMessage(
                    `Gagal ${editingProduct ? 'memperbarui' : 'menambahkan'} produk ke database: ${lastError?.message || 'Terjadi kesalahan'
                    }`
                );
                return;
            }

            await fetchProductsAndCategories();
            setStatusMessage(
                `Produk "${trimmedName}" berhasil ${editingProduct ? 'diperbarui' : 'ditambahkan'}.`
            );
            setIsModalOpen(false);
        } finally {
            setLoadingSave(false);
        }
    };

    const handleDeleteProduct = async (product) => {
        setStatusMessage('');
        setErrorMessage('');

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setErrorMessage('Sesi pengguna tidak ditemukan.');
            return;
        }

        const query =
            product.rowId !== undefined && product.rowId !== null
                ? supabase.from('produk').delete().eq('id', product.rowId).eq('user_id', activeUserId)
                : supabase.from('produk').delete().eq('kode', product.id).eq('user_id', activeUserId);

        const { error } = await query;
        if (error) {
            setErrorMessage(`Gagal menghapus produk: ${error.message}`);
            return;
        }

        await fetchProductsAndCategories();
        setStatusMessage(`Produk "${product.name}" (${product.id}) dihapus dari daftar.`);
    };

    const handleAddCategory = async (e) => {
        e.preventDefault();
        if (savingCategory) return;

        const activeUserId = await resolveActiveUserId();
        if (!activeUserId) {
            setErrorMessage('Sesi pengguna tidak ditemukan. Silakan login ulang.');
            return;
        }

        const trimmed = newCategoryName.trim();
        if (!trimmed) {
            setErrorMessage('Nama kategori wajib diisi.');
            return;
        }

        setStatusMessage('');
        setErrorMessage('');

        const exists = categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());
        if (exists) {
            setErrorMessage(`Kategori "${trimmed}" sudah ada.`);
            return;
        }

        setSavingCategory(true);
        try {
            const { data: userCats } = await supabase
                .from('kategori_produk')
                .select('kode')
                .eq('user_id', activeUserId);

            const codePool = Array.isArray(userCats) && userCats.length > 0
                ? userCats.map((r) => r.kode)
                : categories.map((c) => c.id);

            const nextId = getNextPrefixedCode(codePool, 'CAT', 3);
            const desc = newCategoryDesc.trim() || '-';

            const payload = {
                kode: nextId,
                nama_kategori: trimmed,
                keterangan: desc,
                user_id: activeUserId,
            };

            const { error } = await supabase.from('kategori_produk').insert(payload);
            if (error) {
                setErrorMessage(`Gagal menyimpan kategori ke database: ${error.message}`);
                return;
            }

            await fetchProductsAndCategories();
            setNewCategoryName('');
            setNewCategoryDesc('');
            setStatusMessage(`Kategori "${trimmed}" berhasil ditambahkan.`);
        } finally {
            setSavingCategory(false);
        }
    };

    return (
        <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            <Sidebar activeMenu="produk" />

            <div className="flex-1 flex flex-col min-w-0">
                <DashboardHeader
                    currentPageLabel="Produk & Kategori"
                    darkMode={darkMode}
                    toggleDark={toggleDark}
                />

                <main className="flex-1 px-4 pt-5 pb-28 sm:p-6 sm:pb-8 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                                Produk & Kategori
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Atur daftar produk, harga, stok, dan pengelompokan kategori.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={openAddModal}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition self-start sm:self-auto cursor-pointer"
                        >
                            <span className="text-sm leading-none">+</span>
                            <span>Tambah Produk</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-6 border-b border-slate-200/80 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setActiveTab('produk')}
                            className={
                                activeTab === 'produk'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300 cursor-pointer'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                            </svg>
                            <span>Daftar Produk</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('kategori')}
                            className={
                                activeTab === 'kategori'
                                    ? 'inline-flex items-center gap-2 border-b-2 border-teal-600 pb-2.5 text-xs font-bold text-teal-700 dark:border-teal-400 dark:text-teal-300 cursor-pointer'
                                    : 'inline-flex items-center gap-2 border-b-2 border-transparent pb-2.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition cursor-pointer'
                            }
                        >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                            </svg>
                            <span>Kategori Produk</span>
                        </button>
                    </div>

                    {errorMessage && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                            {errorMessage}
                        </div>
                    )}

                    {statusMessage && !errorMessage && (
                        <div className="rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
                            {statusMessage}
                        </div>
                    )}

                    {activeTab === 'produk' ? (
                        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="relative w-full sm:w-64">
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
                                        placeholder="Cari nama atau kode produk..."
                                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                    />
                                </div>

                                <select
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 self-start sm:self-auto"
                                >
                                    {categoryFilterOptions.map((opt) => (
                                        <option key={opt} value={opt}>
                                            {opt}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:text-slate-500">
                                            <th className="py-3 pr-4">PRODUK</th>
                                            <th className="py-3 px-4">KODE</th>
                                            <th className="py-3 px-4">KATEGORI</th>
                                            <th className="py-3 px-4">HARGA JUAL</th>
                                            <th className="py-3 px-4">STOK</th>
                                            <th className="py-3 px-4">STATUS</th>
                                            <th className="py-3 pl-4 text-right">AKSI</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                                        {filteredProducts.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-slate-400">
                                                    Belum ada produk atau tidak ada yang cocok dengan filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProducts.map((product) => {
                                                const statusBadge = getStockStatusBadge(product.stock);
                                                return (
                                                    <tr
                                                        key={`${product.rowId ?? product.id}-${product.name}`}
                                                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                                                    >
                                                        <td className="py-3.5 pr-4 whitespace-nowrap">
                                                            <div className="flex items-center gap-3">
                                                                <span
                                                                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${product.iconBg}`}
                                                                >
                                                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                                                    </svg>
                                                                </span>
                                                                <span className="font-bold text-slate-800 dark:text-white">
                                                                    {product.name}
                                                                </span>
                                                            </div>
                                                        </td>

                                                        <td className="py-3.5 px-4 text-slate-400 dark:text-slate-500 whitespace-nowrap font-medium">
                                                            {product.id}
                                                        </td>

                                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                                                {product.category || '-'}
                                                            </span>
                                                        </td>

                                                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                            {formatRupiah(product.price)}
                                                        </td>

                                                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                                            {product.stock} unit
                                                        </td>

                                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.className}`}
                                                            >
                                                                {statusBadge.label}
                                                            </span>
                                                        </td>

                                                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditModal(product)}
                                                                    aria-label={`Edit ${product.name}`}
                                                                    className="h-7 w-7 rounded-lg border border-slate-200/90 text-slate-500 hover:border-teal-500 hover:text-teal-700 dark:border-slate-700 dark:text-slate-400 dark:hover:text-teal-300 flex items-center justify-center transition cursor-pointer"
                                                                >
                                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                                    </svg>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteProduct(product)}
                                                                    aria-label={`Hapus ${product.name}`}
                                                                    className="h-7 w-7 rounded-lg border border-slate-200/90 text-slate-500 hover:border-rose-500 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition cursor-pointer"
                                                                >
                                                                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    ) : (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                            <section className="lg:col-span-8 rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-5 shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50 space-y-4">
                                <div>
                                    <h2 className="text-sm font-bold text-emerald-950 dark:text-white">
                                        Daftar Kategori Produk
                                    </h2>
                                    <p className="text-xs text-emerald-900/65 dark:text-slate-400 mt-0.5">
                                        Jumlah produk terhitung otomatis berdasarkan kategori.
                                    </p>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-emerald-200/75 bg-white/85 dark:border-slate-800 dark:bg-slate-900">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-emerald-50/80 border-b border-emerald-200/70 text-[10px] font-bold uppercase tracking-wider text-emerald-900/70 dark:bg-slate-800/60 dark:border-slate-800 dark:text-slate-400">
                                                <th className="py-2.5 px-4">KODE</th>
                                                <th className="py-2.5 px-4">NAMA KATEGORI</th>
                                                <th className="py-2.5 px-4">KETERANGAN</th>
                                                <th className="py-2.5 px-4 text-right">JUMLAH PRODUK</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-emerald-100/80 text-xs dark:divide-slate-800/80">
                                            {categories.length === 0 ? (
                                                <tr>
                                                    <td colSpan={4} className="py-8 text-center text-emerald-900/60 dark:text-slate-400">
                                                        Belum ada kategori produk. Tambahkan kategori baru di panel sebelah kanan.
                                                    </td>
                                                </tr>
                                            ) : (
                                                categories.map((cat) => {
                                                    const count = products.filter((p) => p.category === cat.name).length;
                                                    return (
                                                        <tr
                                                            key={`${cat.rowId ?? cat.id}-${cat.name}`}
                                                            className="hover:bg-emerald-50/60 dark:hover:bg-slate-800/40"
                                                        >
                                                            <td className="py-3 px-4 font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                                                                {cat.id}
                                                            </td>
                                                            <td className="py-3 px-4 font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                                {cat.name}
                                                            </td>
                                                            <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                                                                {cat.description}
                                                            </td>
                                                            <td className="py-3 px-4 text-right font-bold text-slate-800 dark:text-white whitespace-nowrap">
                                                                {count} produk
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </section>

                            <aside className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                                    Tambah Kategori Baru
                                </h2>
                                <form onSubmit={handleAddCategory} className="space-y-3 text-xs">
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            Nama Kategori
                                        </label>
                                        <input
                                            type="text"
                                            value={newCategoryName}
                                            onChange={(e) => setNewCategoryName(e.target.value)}
                                            placeholder="Contoh: Paket Hemat"
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                            Keterangan
                                        </label>
                                        <input
                                            type="text"
                                            value={newCategoryDesc}
                                            onChange={(e) => setNewCategoryDesc(e.target.value)}
                                            placeholder="Deskripsi singkat kategori..."
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={savingCategory}
                                        className="w-full rounded-xl bg-teal-600 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                    >
                                        {savingCategory ? 'Menyimpan...' : 'Simpan Kategori'}
                                    </button>
                                </form>
                            </aside>
                        </div>
                    )}
                </main>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveProduct} className="mt-4 space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Kode Produk
                                    </label>
                                    <input
                                        type="text"
                                        value={formCode}
                                        onChange={(e) => setFormCode(e.target.value)}
                                        placeholder="Contoh: PRD-001"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Kategori
                                    </label>
                                    <input
                                        type="text"
                                        list="kategori-produk-options"
                                        value={formCategory}
                                        onChange={(e) => setFormCategory(e.target.value)}
                                        placeholder="Pilih atau ketik kategori"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                    <datalist id="kategori-produk-options">
                                        {categories.map((cat) => (
                                            <option key={`${cat.rowId ?? cat.id}-${cat.name}`} value={cat.name} />
                                        ))}
                                    </datalist>
                                </div>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                    Nama Produk
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    placeholder="Contoh: Es Kopi Susu"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Harga Jual (Rp)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        required
                                        value={formPrice}
                                        onChange={(e) => setFormPrice(e.target.value)}
                                        placeholder="Contoh: 15000"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                        Stok Awal (unit)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        required
                                        value={formStock}
                                        onChange={(e) => setFormStock(e.target.value)}
                                        placeholder="Contoh: 20"
                                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={loadingSave}
                                    className="rounded-xl bg-teal-600 px-4 py-2 font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                >
                                    {loadingSave ? 'Menyimpan...' : 'Simpan Produk'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
