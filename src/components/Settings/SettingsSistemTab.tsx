import React, { useState } from 'react';
import { ClearDataModal } from './ClearDataModal';

interface SettingsSistemTabProps {
    settings: any;
    onSettingsChange: (e: any) => void;
    onExportAll?: () => Promise<boolean>;
    showToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export const SettingsSistemTab: React.FC<SettingsSistemTabProps> = ({
    settings,
    onSettingsChange,
    onExportAll,
    showToast,
}) => {
    const [isClearDataModalOpen, setIsClearDataModalOpen] = useState(false);

    return (
        <section className="animate-fade-in space-y-8" id="section-sistem">
            <div>
                <div className="mb-6">
                    <h4 className="text-md font-semibold text-slate-700 dark:text-slate-200 mb-2">Penentuan Peringkat Kembar</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                        Pilih cara membedakan peringkat apabila terdapat lebih dari satu siswa dengan jumlah nilai keseluruhan yang sama. Jika seluruh nilai mata pelajaran tetap sama atau kosong, siswa tetap berstatus peringkat kembar.
                    </p>
                    <div className="space-y-2">
                        {[
                            {
                                value: 'none',
                                label: 'Tidak Dibedakan / Biarkan Kembar (Default)',
                                description: 'Siswa dengan jumlah nilai keseluruhan yang sama akan memperoleh peringkat yang sama.',
                            },
                            {
                                value: 'highest_count',
                                label: 'Mode 1: Banyaknya Nilai Tertinggi',
                                description: 'Membedakan peringkat kembar berdasarkan jumlah mata pelajaran di mana siswa meraih nilai tertinggi sekelas.',
                            },
                            {
                                value: 'subject_order',
                                label: 'Mode 2: Urutan Prioritas Mata Pelajaran',
                                description: 'Membedakan peringkat kembar dari nilai yang lebih besar sesuai urutan: PABP, PP, B. Indo, MTK, IPAS, S. Budaya, PJOK, B. Ing, B. Bali, lalu KKA (hanya jika KKA aktif).',
                            },
                            {
                                value: 'combined',
                                label: 'Gabungan Mode 1 dan Mode 2',
                                description: 'Gunakan banyaknya nilai tertinggi sekelas terlebih dahulu; jika masih sama, lanjutkan dengan urutan prioritas mata pelajaran.',
                            },
                        ].map((option) => {
                            const currentTieBreakerMode = settings?.tieBreakerMode || 'none';
                            const isSelected = currentTieBreakerMode === option.value;
                            return (
                                <label
                                    key={option.value}
                                    className={`flex items-start p-2.5 lg:p-3 border rounded-lg cursor-pointer transition-colors ${
                                        isSelected
                                            ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-400 dark:bg-indigo-950/30'
                                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="tieBreakerMode"
                                        value={option.value}
                                        checked={isSelected}
                                        onChange={onSettingsChange}
                                        className="h-4 w-4 text-indigo-600 mt-1 shrink-0"
                                    />
                                    <div className="ml-3 text-left">
                                        <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{option.label}</span>
                                        <span className="block text-sm text-slate-500 dark:text-slate-400">{option.description}</span>
                                    </div>
                                </label>
                            );
                        })}
                    </div>
                </div>

                <div className="animate-fade-in mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 mb-2">
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-3 pb-2">Preferensi Sistem</h3>
                    <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl mb-4">
                        <div>
                            <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Olah Nilai Otomatis</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                                Aktifkan pengolahan nilai otomatis dengan rumus persentase di halaman Data Nilai.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0 h-7 lg:h-auto">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={Boolean(settings?.enableAutoRegression)}
                                onChange={(e) => onSettingsChange({ target: { name: 'enableAutoRegression', value: e.target.checked, type: 'checkbox', checked: e.target.checked } })}
                            />
                            <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:relative after:inline-block after:mt-0.5 after:ml-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600" />
                        </label>
                    </div>
                    <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl mb-4">
                        <div>
                            <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Pengingat Keluar Aplikasi</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                                Tampilkan peringatan saat mencoba menutup tab/browser untuk mengingatkan Anda mengunduh (backup) data.
                            </p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0 h-7 lg:h-auto">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={Boolean(settings?.enableExitWarning)}
                                onChange={(e) => onSettingsChange({ target: { name: 'enableExitWarning', value: e.target.checked, type: 'checkbox', checked: e.target.checked } })}
                            />
                            <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:relative after:inline-block after:mt-0.5 after:ml-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600" />
                        </label>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl">
                        <div>
                            <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Kosongkan Data Aplikasi</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                                Hapus seluruh data atau pilih bagian tertentu saja yang ingin dikosongkan. Anda wajib mengunduh cadangan Excel terlebih dahulu sebelum data dihapus.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsClearDataModalOpen(true)}
                            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            <span>Pilih &amp; Kosongkan Data</span>
                        </button>
                    </div>
                </div>
            </div>
            <ClearDataModal
                isOpen={isClearDataModalOpen}
                onClose={() => setIsClearDataModalOpen(false)}
                onExportAll={onExportAll}
                showToast={showToast}
            />
        </section>
    );
};
