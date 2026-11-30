import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase.js';

const PROFILE_STORAGE_KEY = 'kasiraya_profil_gerai';
const PROFILE_UPDATED_EVENT = 'kasiraya:profile-updated';

const DEFAULT_PROFILE = {
    adminName: 'Administrator',
    storeName: 'KASIRAYA POS',
    email: '',
    whatsapp: '',
    hours: '',
    address: '',
};

function cleanText(val) {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (!str || str === '-' || str.toLowerCase() === 'null') return '';
    return String(val).trim();
}

function formatRupiah(num) {
    return `Rp ${Number(num || 0).toLocaleString('id-ID')}`;
}

function normalizeProfile(row = {}, fallbackEmail = '', fallbackAdmin = '') {
    return {
        adminName:
            cleanText(row.adminName) ||
            cleanText(row.nama_administrator) ||
            cleanText(row.nama_admin) ||
            cleanText(row.admin_name) ||
            cleanText(fallbackAdmin) ||
            DEFAULT_PROFILE.adminName,
        storeName:
            cleanText(row.storeName) ||
            cleanText(row.nama_toko) ||
            cleanText(row.nama_gerai) ||
            cleanText(row.store_name) ||
            DEFAULT_PROFILE.storeName,
        email:
            cleanText(row.email) ||
            cleanText(row.email_resmi) ||
            cleanText(fallbackEmail) ||
            '',
        whatsapp:
            cleanText(row.whatsapp) ||
            cleanText(row.no_whatsapp) ||
            cleanText(row.telepon) ||
            cleanText(row.no_hp) ||
            '',
        hours:
            cleanText(row.hours) ||
            cleanText(row.jam_operasional) ||
            '',
        address:
            cleanText(row.address) ||
            cleanText(row.alamat_gerai) ||
            cleanText(row.alamat) ||
            cleanText(row.alamat_lengkap) ||
            '',
    };
}

function readCachedProfile() {
    try {
        const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

function getTwoColumnHeader(profile, receipt) {
    const leftLines = [];
    if (profile.address) leftLines.push(profile.address);
    if (profile.hours) leftLines.push(`Jam: ${profile.hours}`);
    if (receipt?.time) leftLines.push(`Waktu: ${receipt.time}`);

    const rightLines = [];
    if (profile.whatsapp) rightLines.push(`WA: ${profile.whatsapp}`);
    if (profile.email) rightLines.push(`Email: ${profile.email}`);
    rightLines.push(`Admin: ${profile.adminName} · Kasir: ${receipt?.cashier || profile.adminName}`);

    return { leftLines, rightLines };
}

function downloadReceiptAsJpg(receipt, sizeLabel, profile) {
    if (!receipt) return;

    const { leftLines, rightLines } = getTwoColumnHeader(profile, receipt);
    const maxColRows = Math.max(leftLines.length, rightLines.length, 1);

    const width = sizeLabel === '80mm' ? 384 : 296;
    const padX = 14;
    const innerW = width - padX * 2;
    const colGap = 10;
    const colW = (innerW - colGap) / 2;

    const items =
        Array.isArray(receipt.items) && receipt.items.length > 0
            ? receipt.items
            : [{ name: receipt.itemsSummary || 'Pesanan', qty: 1, price: receipt.total || 0 }];
    const itemLines = items.length;
    const extraPaymentLines = receipt.method === 'Tunai' ? 2 : 0;
    const extraDiscountLine = receipt.discount > 0 ? 1 : 0;
    const height =
        320 +
        maxColRows * 12 +
        itemLines * 36 +
        (extraPaymentLines + extraDiscountLine) * 17;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    let y = 26;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(profile.storeName, width / 2, y);

    y += 14;
    const headerStartY = y;
    ctx.font = '8.5px sans-serif';
    ctx.fillStyle = '#64748b';

    ctx.textAlign = 'left';
    leftLines.forEach((line, idx) => {
        ctx.fillText(line, padX, headerStartY + idx * 12);
    });

    ctx.textAlign = 'right';
    rightLines.forEach((line, idx) => {
        ctx.fillText(line, width - padX, headerStartY + idx * 12);
    });

    y = headerStartY + maxColRows * 12 + 4;
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 20;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('STRUK TRANSAKSI', padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(String(receipt.id), width - padX, y);

    y += 10;
    const infoBoxHeight = 66;
    ctx.fillStyle = '#f0fdfa';
    ctx.strokeStyle = '#99f6e4';
    ctx.beginPath();
    ctx.roundRect(padX, y, innerW, infoBoxHeight, 8);
    ctx.fill();
    ctx.stroke();

    let iy = y + 18;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '10px sans-serif';
    ctx.fillText('Pelanggan', padX + 10, iy);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`: ${receipt.customer}`, padX + 86, iy);

    iy += 17;
    ctx.fillStyle = '#475569';
    ctx.font = '10px sans-serif';
    ctx.fillText('Metode Bayar', padX + 10, iy);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`: ${receipt.method}`, padX + 86, iy);

    iy += 18;
    ctx.fillStyle = '#475569';
    ctx.font = '10px sans-serif';
    ctx.fillText('Status', padX + 10, iy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#047857';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('✓ Lunas', width - padX - 10, iy);

    y += infoBoxHeight + 12;
    const totalQty = items.reduce((acc, i) => acc + Number(i.qty || 1), 0);
    const detailHeight = 32 + itemLines * 34 + 18 + (extraPaymentLines + extraDiscountLine) * 16;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(padX, y, innerW, detailHeight, 8);
    ctx.fill();
    ctx.stroke();

    let dy = y + 17;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('RINCIAN PESANAN', padX + 10, dy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f766e';
    ctx.fillText(`${totalQty} item`, width - padX - 10, dy);

    items.forEach((item) => {
        const qty = Number(item.qty || 1);
        const price = Number(item.price || 0);
        dy += 19;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(String(item.name || 'Item'), padX + 10, dy);

        ctx.textAlign = 'right';
        ctx.fillText(formatRupiah(qty * price), width - padX - 10, dy);

        dy += 12;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748b';
        ctx.font = '9px sans-serif';
        ctx.fillText(`${qty} x ${formatRupiah(price)}`, padX + 10, dy);
    });

    dy += 10;
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(padX + 10, dy);
    ctx.lineTo(width - padX - 10, dy);
    ctx.stroke();
    ctx.setLineDash([]);

    dy += 14;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px sans-serif';
    ctx.fillText('Subtotal', padX + 10, dy);
    ctx.textAlign = 'right';
    ctx.fillText(formatRupiah(receipt.subtotal), width - padX - 10, dy);

    if (receipt.discount > 0) {
        dy += 15;
        ctx.textAlign = 'left';
        ctx.fillText('Diskon', padX + 10, dy);
        ctx.textAlign = 'right';
        ctx.fillText(`- ${formatRupiah(receipt.discount)}`, width - padX - 10, dy);
    }

    if (receipt.method === 'Tunai') {
        dy += 15;
        ctx.textAlign = 'left';
        ctx.fillText('Uang Bayar', padX + 10, dy);
        ctx.textAlign = 'right';
        ctx.fillText(formatRupiah(receipt.cashPaid), width - padX - 10, dy);

        dy += 15;
        ctx.textAlign = 'left';
        ctx.fillText('Kembalian', padX + 10, dy);
        ctx.textAlign = 'right';
        ctx.fillText(formatRupiah(receipt.change), width - padX - 10, dy);
    }

    y += detailHeight + 10;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(padX, y, innerW, 48, 8);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 8.5px sans-serif';
    ctx.fillText('TOTAL', padX + 10, y + 17);
    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px sans-serif';
    ctx.fillText(`${receipt.method} · ${sizeLabel}`, padX + 10, y + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14.5px sans-serif';
    ctx.fillText(formatRupiah(receipt.total), width - padX - 10, y + 30);

    y += 68;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 9px sans-serif';
    ctx.fillText(`Terima kasih telah berbelanja di ${profile.storeName}.`, width / 2, y);
    y += 12;
    ctx.fillText('Sampai jumpa kembali!', width / 2, y);

    void colW;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Struk-${receipt.id}-${sizeLabel}.jpg`;
    link.click();
}

export default function StrukModal({
    receipt,
    onClose = () => { },
    paperSize = '58mm',
    onChangePaperSize = () => { },
    storeProfile = null,
}) {
    const [showPrinterSettings, setShowPrinterSettings] = useState(false);
    const [profile, setProfile] = useState(() => {
        const cached = readCachedProfile();
        return normalizeProfile({ ...(cached || {}), ...(storeProfile || {}) });
    });

    const loadProfile = useCallback(async () => {
        const cached = readCachedProfile();
        const { data: authData } = await supabase.auth.getUser();
        const user = authData?.user || null;
        const userEmail = user?.email || '';
        const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';

        let matchedRow = null;
        if (userEmail) {
            const { data } = await supabase
                .from('profil_gerai')
                .select('*')
                .eq('email_resmi', userEmail)
                .maybeSingle();
            matchedRow = data || null;
        }

        if (!matchedRow) {
            const { data: rows } = await supabase.from('profil_gerai').select('*').limit(1);
            matchedRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        }

        const merged = {
            ...(cached || {}),
            ...(matchedRow || {}),
            ...(storeProfile || {}),
        };

        setProfile(normalizeProfile(merged, userEmail, metaName));
    }, [storeProfile]);

    useEffect(() => {
        if (storeProfile) {
            setProfile((prev) => normalizeProfile({ ...prev, ...storeProfile }));
        }
    }, [storeProfile]);

    useEffect(() => {
        if (!receipt) return;
        setShowPrinterSettings(false);
        loadProfile();

        const handleUpdated = (e) => {
            const payload = e?.detail || readCachedProfile();
            if (payload) {
                setProfile((prev) => normalizeProfile({ ...prev, ...payload }));
            } else {
                loadProfile();
            }
        };

        window.addEventListener(PROFILE_UPDATED_EVENT, handleUpdated);
        return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleUpdated);
    }, [receipt, loadProfile]);

    if (!receipt) return null;

    const { leftLines, rightLines } = getTwoColumnHeader(profile, receipt);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden my-auto">
                <div className="bg-[#081326] text-white px-4 py-3 flex items-center justify-between">
                    <button
                        type="button"
                        onClick={() => setShowPrinterSettings((prev) => !prev)}
                        className={
                            showPrinterSettings
                                ? 'inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white transition'
                                : 'inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 transition'
                        }
                    >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>Pengaturan Printer</span>
                    </button>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal struk"
                        className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-xs text-slate-300 hover:text-white transition"
                    >
                        ✕
                    </button>
                </div>

                {showPrinterSettings && (
                    <div className="bg-[#081326] px-4 pb-4 text-white grid grid-cols-2 gap-3 text-[11px] border-t border-white/10 pt-3">
                        <div>
                            <label className="block text-slate-400 mb-1">Ukuran Kertas Thermal</label>
                            <select
                                value={paperSize}
                                onChange={(e) => onChangePaperSize(e.target.value)}
                                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-white focus:border-teal-500 focus:outline-none"
                            >
                                <option value="58mm">Thermal 58 mm (Standard)</option>
                                <option value="80mm">Thermal 80 mm (Lebar)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-slate-400 mb-1">Koneksi Printer</label>
                            <div className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-teal-300 font-medium truncate">
                                POS Printer Ready
                            </div>
                        </div>
                    </div>
                )}

                <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
                    <div className="border-b border-dashed border-slate-200 dark:border-slate-800 pb-3.5 space-y-2.5">
                        <h3 className="text-center text-base font-extrabold tracking-wide text-slate-900 dark:text-white">
                            {profile.storeName}
                        </h3>

                        <div className="grid grid-cols-2 gap-3 text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                            <div className="text-left space-y-0.5">
                                {leftLines.map((line, idx) => (
                                    <p key={`left-${idx}`}>{line}</p>
                                ))}
                            </div>
                            <div className="text-right space-y-0.5">
                                {rightLines.map((line, idx) => (
                                    <p key={`right-${idx}`}>{line}</p>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                            STRUK TRANSAKSI
                        </span>
                        <span className="rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                            {receipt.id}
                        </span>
                    </div>

                    <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 dark:border-teal-900/60 dark:bg-teal-950/30 p-3.5 text-xs space-y-1.5">
                        <div className="flex items-center gap-3">
                            <span className="w-24 shrink-0 text-slate-500 dark:text-slate-400">Pelanggan</span>
                            <span className="font-bold text-slate-800 dark:text-white">: {receipt.customer}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="w-24 shrink-0 text-slate-500 dark:text-slate-400">Metode Bayar</span>
                            <span className="font-bold text-slate-800 dark:text-white">: {receipt.method}</span>
                        </div>
                        <div className="flex items-center justify-between pt-0.5">
                            <span className="text-slate-500 dark:text-slate-400">Status</span>
                            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                ✓ Lunas
                            </span>
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                            <span className="text-[11px] font-bold uppercase text-slate-400">Rincian Pesanan</span>
                            <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400">
                                {(receipt.items || []).reduce((s, i) => s + Number(i.qty || 1), 0)} item
                            </span>
                        </div>

                        {(receipt.items || []).map((item, idx) => (
                            <div key={`${item.name}-${idx}`} className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-semibold text-slate-800 dark:text-white">{item.name}</p>
                                    <p className="text-[11px] text-slate-400">
                                        {item.qty} x {formatRupiah(item.price)}
                                    </p>
                                </div>
                                <span className="font-bold text-slate-800 dark:text-white">
                                    {formatRupiah(Number(item.qty || 1) * Number(item.price || 0))}
                                </span>
                            </div>
                        ))}

                        <div className="border-t border-dashed border-slate-200 dark:border-slate-800 pt-2 space-y-1 text-[11px]">
                            <div className="flex justify-between text-slate-500">
                                <span>Subtotal</span>
                                <span>{formatRupiah(receipt.subtotal)}</span>
                            </div>
                            {receipt.discount > 0 && (
                                <div className="flex justify-between text-slate-500">
                                    <span>Diskon</span>
                                    <span>- {formatRupiah(receipt.discount)}</span>
                                </div>
                            )}
                            {receipt.method === 'Tunai' && (
                                <>
                                    <div className="flex justify-between text-slate-500">
                                        <span>Uang Bayar</span>
                                        <span>{formatRupiah(receipt.cashPaid)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500">
                                        <span>Kembalian</span>
                                        <span>{formatRupiah(receipt.change)}</span>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 flex items-baseline justify-between">
                        <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">TOTAL</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {receipt.method} · {paperSize}
                            </p>
                        </div>
                        <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                            {formatRupiah(receipt.total)}
                        </span>
                    </div>

                    <p className="text-center italic text-[11px] text-slate-400">
                        "Terima kasih telah berbelanja di {profile.storeName}. Sampai jumpa kembali!"
                    </p>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3.5 flex items-center justify-between gap-2 bg-white dark:bg-slate-900">
                    <button
                        type="button"
                        onClick={() => downloadReceiptAsJpg(receipt, paperSize, profile)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                    >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        <span>Simpan JPG</span>
                    </button>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                        >
                            Tutup
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition"
                        >
                            <span>Cetak Struk</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}