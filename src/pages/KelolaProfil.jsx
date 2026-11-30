import React, { useRef, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase.js';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import DashboardHeader from '../components/DashboardHeader.jsx';

const EMPTY_PROFILE = {
    adminName: '',
    storeName: '',
    email: '',
    whatsapp: '',
    hours: '',
    address: '',
    avatarUrl: '',
};

function cleanTextField(value) {
    if (value === null || value === undefined) return '';
    const str = String(value).trim();
    if (str === '' || str === '-' || str.toLowerCase() === 'null') return '';
    return String(value);
}

function mapRowToProfile(row, fallbackEmail = '', fallbackAdminName = '', fallbackStoreName = '') {
    const cleanFallbackEmail = cleanTextField(fallbackEmail);
    const cleanFallbackAdmin = cleanTextField(fallbackAdminName);
    const cleanFallbackStore = cleanTextField(fallbackStoreName);

    if (!row) {
        return {
            ...EMPTY_PROFILE,
            email: cleanFallbackEmail,
            adminName: cleanFallbackAdmin,
            storeName: cleanFallbackStore,
        };
    }

    return {
        adminName:
            cleanTextField(row.nama_administrator) ||
            cleanTextField(row.nama_admin) ||
            cleanTextField(row.admin_name) ||
            cleanTextField(row.adminName) ||
            cleanFallbackAdmin,
        storeName:
            cleanTextField(row.nama_toko) ||
            cleanTextField(row.nama_gerai) ||
            cleanTextField(row.store_name) ||
            cleanTextField(row.storeName) ||
            cleanFallbackStore,
        email:
            cleanTextField(row.email_resmi) ||
            cleanTextField(row.email) ||
            cleanFallbackEmail,
        whatsapp:
            cleanTextField(row.no_whatsapp) ||
            cleanTextField(row.whatsapp) ||
            cleanTextField(row.telepon) ||
            cleanTextField(row.no_hp),
        hours:
            cleanTextField(row.jam_operasional) ||
            cleanTextField(row.hours),
        address:
            cleanTextField(row.alamat_gerai) ||
            cleanTextField(row.alamat) ||
            cleanTextField(row.alamat_lengkap) ||
            cleanTextField(row.address),
        avatarUrl:
            cleanTextField(row.foto_profil) ||
            cleanTextField(row.avatar_url) ||
            cleanTextField(row.avatarUrl),
    };
}

function broadcastProfileUpdate(profileData) {
    try {
        localStorage.setItem('kasiraya_profil_gerai', JSON.stringify(profileData));
        window.dispatchEvent(new CustomEvent('kasiraya:profile-updated', { detail: profileData }));
    } catch {
        // Abaikan jika storage dibatasi
    }
}

export default function KelolaProfil({ darkMode = false, toggleDark = () => { } }) {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);

    const [profile, setProfile] = useState(EMPTY_PROFILE);
    const [formState, setFormState] = useState(EMPTY_PROFILE);
    const [statusMessage, setStatusMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [saving, setSaving] = useState(false);

    // Modal Ubah Kata Sandi
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [updatingPassword, setUpdatingPassword] = useState(false);

    const fetchProfileData = useCallback(async () => {
        const { data: authData } = await supabase.auth.getUser();
        const user = authData?.user || null;
        const userEmail = user?.email || '';
        const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
        const metaStore = user?.user_metadata?.store_name || '';

        let matchedRow = null;

        if (userEmail) {
            const { data } = await supabase
                .from('profil_gerai')
                .select('*')
                .eq('email_resmi', userEmail)
                .maybeSingle();
            matchedRow = data || null;
        }

        const mapped = mapRowToProfile(matchedRow, userEmail, metaName, metaStore);
        setProfile(mapped);
        setFormState(mapped);
        broadcastProfileUpdate(mapped);
    }, []);

    useEffect(() => {
        fetchProfileData();

        const channel = supabase
            .channel('realtime-profil-gerai')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'profil_gerai' },
                () => {
                    fetchProfileData();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [fetchProfileData]);

    const handleFieldChange = (field, value) => {
        setFormState((prev) => ({ ...prev, [field]: value }));
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
        const maxBytes = 2 * 1024 * 1024;

        if (!validTypes.includes(file.type)) {
            setErrorMessage('Format foto harus JPG, PNG, atau WEBP.');
            e.target.value = '';
            return;
        }

        if (file.size > maxBytes) {
            setErrorMessage('Ukuran foto maksimal 2 MB.');
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const resultUrl = typeof reader.result === 'string' ? reader.result : '';
            setFormState((prev) => {
                const next = { ...prev, avatarUrl: resultUrl };
                broadcastProfileUpdate(next);
                return next;
            });
            setProfile((prev) => ({ ...prev, avatarUrl: resultUrl }));
            setErrorMessage('');
            setStatusMessage('Foto profil gerai berhasil diperbarui. Klik "Simpan Perubahan" untuk menyimpan ke database.');
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveAvatar = () => {
        setFormState((prev) => {
            const next = { ...prev, avatarUrl: '' };
            broadcastProfileUpdate(next);
            return next;
        });
        setProfile((prev) => ({ ...prev, avatarUrl: '' }));
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        setErrorMessage('');
        setStatusMessage('Foto profil dihapus. Klik "Simpan Perubahan" untuk menyimpan ke database.');
    };

    const saveProfileRow = async (cleanData, officialEmail) => {
        const cleanEmail = String(officialEmail || '').trim().toLowerCase();

        const fullPayload = {
            email_resmi: cleanEmail,
            nama_administrator: cleanData.adminName,
            nama_toko: cleanData.storeName,
            no_whatsapp: cleanData.whatsapp,
            jam_operasional: cleanData.hours,
            alamat_gerai: cleanData.address,
            foto_profil: cleanData.avatarUrl || null,
        };

        const withoutAvatarPayload = {
            email_resmi: cleanEmail,
            nama_administrator: cleanData.adminName,
            nama_toko: cleanData.storeName,
            no_whatsapp: cleanData.whatsapp,
            jam_operasional: cleanData.hours,
            alamat_gerai: cleanData.address,
        };

        const minimalPayload = {
            email_resmi: cleanEmail,
            nama_administrator: cleanData.adminName,
            nama_toko: cleanData.storeName,
            no_whatsapp: cleanData.whatsapp,
            alamat_gerai: cleanData.address,
        };

        const { data: existingRow, error: lookupError } = await supabase
            .from('profil_gerai')
            .select('id')
            .eq('email_resmi', cleanEmail)
            .maybeSingle();

        if (lookupError) {
            return { error: lookupError };
        }

        const payloads = [fullPayload, withoutAvatarPayload, minimalPayload];
        let lastError = null;

        for (const payload of payloads) {
            const query = existingRow?.id
                ? supabase.from('profil_gerai').update(payload).eq('id', existingRow.id)
                : supabase.from('profil_gerai').insert(payload);

            const { error } = await query;
            if (!error) {
                return { error: null };
            }

            lastError = error;
            const msg = String(error.message || '').toLowerCase();
            if (!msg.includes('schema cache') && !msg.includes('column')) {
                break;
            }
        }

        return { error: lastError };
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (saving) return;

        if (
            !formState.adminName.trim() ||
            !formState.storeName.trim() ||
            !formState.email.trim() ||
            !formState.whatsapp.trim() ||
            !formState.address.trim()
        ) {
            setErrorMessage('Harap lengkapi semua kolom bertanda bintang (*).');
            return;
        }

        setSaving(true);
        setErrorMessage('');
        setStatusMessage('');

        try {
            const cleanData = {
                adminName: formState.adminName.trim(),
                storeName: formState.storeName.trim(),
                email: formState.email.trim(),
                whatsapp: formState.whatsapp.trim(),
                hours: formState.hours.trim(),
                address: formState.address.trim(),
                avatarUrl: formState.avatarUrl || '',
            };

            const { data: authData } = await supabase.auth.getUser();
            const user = authData?.user || null;
            const officialEmail = user?.email || cleanData.email;

            const { error } = await saveProfileRow(cleanData, officialEmail);
            if (error) {
                setErrorMessage(`Gagal menyimpan profil: ${error.message}`);
                return;
            }

            setProfile(cleanData);
            setFormState(cleanData);
            broadcastProfileUpdate(cleanData);
            setErrorMessage('');
            setStatusMessage('Perubahan informasi profil & gerai berhasil disimpan.');
        } finally {
            setSaving(false);
        }
    };

    const handleSavePassword = async (e) => {
        e.preventDefault();
        if (updatingPassword) return;
        setPasswordError('');

        if (!currentPassword.trim() || !newPassword.trim() || !confirmPassword.trim()) {
            setPasswordError('Semua kolom kata sandi wajib diisi.');
            return;
        }

        if (newPassword.length < 6) {
            setPasswordError('Kata sandi baru minimal 6 karakter.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
            return;
        }

        setUpdatingPassword(true);
        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) {
                setPasswordError(`Gagal memperbarui kata sandi: ${error.message}`);
                return;
            }

            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setIsPasswordModalOpen(false);
            setErrorMessage('');
            setStatusMessage('Kata sandi akun berhasil diperbarui.');
        } finally {
            setUpdatingPassword(false);
        }
    };

    const handleLogout = async () => {
        try {
            localStorage.removeItem('kasiraya_profil_gerai');
        } catch {
            // Abaikan jika storage dibatasi
        }
        await supabase.auth.signOut();
        navigate('/');
    };

    const initials = (profile?.adminName || 'KA')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');

    return (
        <div className="min-h-screen flex bg-[#f4f7f8] text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
            <Sidebar activeMenu="pengguna" />

            <div className="flex-1 flex flex-col min-w-0">
                <DashboardHeader
                    currentPageLabel="Pengguna"
                    darkMode={darkMode}
                    toggleDark={toggleDark}
                    profile={profile}
                />

                <main className="flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pb-24 lg:p-6 space-y-5">
                    <div>
                        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                            Profil Administrator & Pengaturan Gerai
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Kelola identitas pemilik gerai, logo/foto profil toko, informasi kontak gerai, dan keamanan kata sandi.
                        </p>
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

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        <div className="lg:col-span-4 space-y-5">
                            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900 flex flex-col items-center text-center">
                                <div className="relative">
                                    <div className="h-24 w-24 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                                        {formState.avatarUrl ? (
                                            <img
                                                src={formState.avatarUrl}
                                                alt={profile?.adminName || 'Administrator'}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <span className="text-xl font-extrabold text-teal-700 dark:text-teal-300">
                                                {initials || 'KA'}
                                            </span>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        aria-label="Unggah foto profil"
                                        className="absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-full bg-teal-600 text-white shadow-sm hover:bg-teal-700 flex items-center justify-center transition cursor-pointer"
                                    >
                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                    </button>
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleFileChange}
                                    className="hidden"
                                />

                                <div className="mt-4 flex items-center justify-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                                    >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                        </svg>
                                        <span>Ganti Foto</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleRemoveAvatar}
                                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100/80 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300 transition cursor-pointer"
                                    >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                        <span>Hapus</span>
                                    </button>
                                </div>

                                <p className="mt-2.5 text-[11px] text-slate-400 dark:text-slate-500">
                                    Format: JPG, PNG, WEBP (maks. 2 MB)
                                </p>

                                <div className="mt-4 w-full border-t border-slate-100 dark:border-slate-800 pt-4">
                                    <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        {profile?.adminName || 'Administrator'}
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        {profile?.storeName || '-'}
                                    </p>

                                    <div className="mt-3">
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            <span>Aktif & Terverifikasi</span>
                                        </span>
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                                <div className="flex items-center gap-3">
                                    <span className="h-9 w-9 rounded-xl bg-slate-900 text-teal-400 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                                        </svg>
                                    </span>
                                    <div>
                                        <h2 className="text-xs font-extrabold text-slate-900 dark:text-white">
                                            Keamanan Akun
                                        </h2>
                                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                            Kata sandi & autentikasi
                                        </p>
                                    </div>
                                </div>

                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    Disarankan untuk memperbarui kata sandi secara berkala guna melindungi data transaksi dan privasi gerai.
                                </p>

                                <div className="space-y-2.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPasswordError('');
                                            setIsPasswordModalOpen(true);
                                        }}
                                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#071921] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
                                    >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                        <span>Ubah Kata Sandi</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-300 transition cursor-pointer"
                                    >
                                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                                        </svg>
                                        <span>Keluar Akun</span>
                                    </button>
                                </div>
                            </section>
                        </div>

                        <section className="lg:col-span-8 rounded-2xl border border-emerald-200/85 bg-gradient-to-b from-[#eaf8f1] via-[#f2fbf7] to-[#e7f6ef] p-4 sm:p-6 shadow-2xs dark:border-emerald-900/60 dark:from-emerald-950/60 dark:via-slate-900 dark:to-teal-950/50">
                            <div className="border-b border-emerald-200/75 dark:border-slate-800 pb-4">
                                <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white">
                                    Informasi Profil & Gerai
                                </h2>
                                <p className="text-xs text-emerald-900/65 dark:text-slate-500 mt-0.5">
                                    Informasi ini akan tercetak otomatis pada struk nota pelanggan
                                </p>
                            </div>

                            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4 text-xs">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                            Nama Administrator <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formState.adminName}
                                            onChange={(e) => handleFieldChange('adminName', e.target.value)}
                                            placeholder="Contoh: Maya Putri"
                                            className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                            Nama Toko / Brand <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formState.storeName}
                                            onChange={(e) => handleFieldChange('storeName', e.target.value)}
                                            placeholder="Contoh: Kedai Nusantara"
                                            className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                            Email Resmi Gerai <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="email"
                                            value={formState.email}
                                            onChange={(e) => handleFieldChange('email', e.target.value)}
                                            placeholder="Contoh: nama@email.com"
                                            className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                        <p className="mt-1 text-[11px] text-emerald-900/60 dark:text-slate-500">
                                            Digunakan untuk pemberitahuan dan rekap laporan gerai.
                                        </p>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                            No. Whatsapp Layanan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formState.whatsapp}
                                            onChange={(e) => handleFieldChange('whatsapp', e.target.value)}
                                            placeholder="Contoh: 081234567890"
                                            className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                        Jam Operasional Toko
                                    </label>
                                    <input
                                        type="text"
                                        value={formState.hours}
                                        onChange={(e) => handleFieldChange('hours', e.target.value)}
                                        placeholder="Contoh: 08.00 - 21.00 WIB"
                                        className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-emerald-950/85 dark:text-slate-200 mb-1.5">
                                        Alamat Lengkap Gerai <span className="text-rose-500">*</span>
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={formState.address}
                                        onChange={(e) => handleFieldChange('address', e.target.value)}
                                        placeholder="Contoh: Jl. Pemuda No. 12, Semarang"
                                        className="w-full rounded-xl border border-emerald-200/90 bg-white/95 px-3.5 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 resize-y"
                                    />
                                </div>

                                <div className="pt-2 flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                    >
                                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                                        </svg>
                                        <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                                    </button>
                                </div>
                            </form>
                        </section>
                    </div>
                </main>
            </div>

            {isPasswordModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                Ubah Kata Sandi
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsPasswordModalOpen(false)}
                                className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSavePassword} className="mt-4 space-y-3 text-xs">
                            {passwordError && (
                                <div className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                                    {passwordError}
                                </div>
                            )}

                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                    Kata Sandi Saat Ini
                                </label>
                                <input
                                    type="password"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Masukkan kata sandi saat ini"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                    Kata Sandi Baru
                                </label>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="Minimal 6 karakter"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                                    Konfirmasi Kata Sandi Baru
                                </label>
                                <input
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Ulangi kata sandi baru"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsPasswordModalOpen(false)}
                                    className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={updatingPassword}
                                    className="rounded-xl bg-teal-600 px-4 py-2 font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition cursor-pointer"
                                >
                                    {updatingPassword ? 'Menyimpan...' : 'Simpan Sandi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
