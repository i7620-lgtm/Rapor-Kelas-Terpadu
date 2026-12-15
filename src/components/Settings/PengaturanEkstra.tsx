import React, { useState } from 'react';
import { X } from 'lucide-react';
import { NONE_EXTRACURRICULAR_ID } from '../../constants';

interface Extracurricular {
    id: string;
    name: string;
    active: boolean;
}

interface PengaturanEkstraProps {
    extracurriculars: Extracurricular[];
    onUpdateExtracurriculars: (extracurriculars: Extracurricular[]) => void;
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const PengaturanEkstra = React.memo<PengaturanEkstraProps>(({ 
    extracurriculars, 
    onUpdateExtracurriculars, 
    showToast 
}) => {
    const [newExtraName, setNewExtraName] = useState('');

    // Opsi '-' hanya ditampilkan pada dropdown ekstrakurikuler, tidak di daftar pengaturan
    const visibleExtracurriculars = extracurriculars.filter(
        ex => ex.id !== NONE_EXTRACURRICULAR_ID && ex.name.trim() !== '-'
    );

    const handleToggle = (id: string) => {
        const updated = extracurriculars.map(ex => ex.id === id ? { ...ex, active: !ex.active } : ex);
        onUpdateExtracurriculars(updated);
    };

    const handleDelete = (extra: Extracurricular) => {
        onUpdateExtracurriculars(extracurriculars.filter(ex => ex.id !== extra.id));
        showToast(`Ekstrakurikuler "${extra.name}" dihapus.`, 'info');
    };

    const handleAdd = () => {
        const trimmed = newExtraName.trim();
        if (!trimmed) {
            showToast("Nama ekstrakurikuler tidak boleh kosong.", 'error');
            return;
        }
        if (trimmed === '-') {
            showToast("Opsi '-' sudah tersedia otomatis pada dropdown Data Ekstrakurikuler.", 'info');
            setNewExtraName('');
            return;
        }
        const newId = trimmed.toUpperCase().replace(/\s+/g, '_');
        if (extracurriculars.some(ex => ex.id === newId)) {
            showToast("Ekstrakurikuler dengan ID ini sudah ada.", 'error');
            return;
        }
        const newExtra = { id: newId, name: trimmed, active: true };
        onUpdateExtracurriculars([...extracurriculars, newExtra]);
        setNewExtraName('');
        showToast('Ekstrakurikuler baru berhasil ditambahkan.', 'success');
    };

    const handleKeyDownForAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleAdd();
        }
    };

    return (
        <div className="space-y-4 text-left">
            <div className="p-3 lg:p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <h4 className="text-sm sm:text-base font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
                    Pilih Ekstrakurikuler Aktif
                </h4>
                <div className="flex flex-wrap gap-1.5 lg:gap-2">
                    {visibleExtracurriculars.map(extra => {
                        if (extra.active) {
                            return (
                                <button
                                    key={extra.id}
                                    type="button"
                                    onClick={() => handleToggle(extra.id)}
                                    title={`${extra.name} (klik untuk nonaktifkan)`}
                                    className="px-2.5 py-1 lg:px-3 lg:py-1.5 h-8 lg:h-auto text-xs sm:text-sm font-medium rounded-lg transition-all duration-200 border bg-indigo-600 text-white border-indigo-600 shadow-sm hover:bg-indigo-700 whitespace-nowrap shrink-0"
                                >
                                    {extra.name}
                                </button>
                            );
                        }

                        return (
                            <div
                                key={extra.id}
                                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all duration-200 hover:border-indigo-200 dark:hover:border-indigo-800 overflow-hidden shrink-0"
                            >
                                <button
                                    type="button"
                                    onClick={() => handleToggle(extra.id)}
                                    title={`${extra.name} (klik untuk aktifkan)`}
                                    className="px-2.5 py-1 lg:pl-3 lg:pr-2 lg:py-1.5 h-8 lg:h-auto text-xs sm:text-sm font-medium hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
                                >
                                    {extra.name}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(extra)}
                                    aria-label={`Hapus ekstrakurikuler ${extra.name}`}
                                    title={`Hapus ekstrakurikuler ${extra.name}`}
                                    className="h-8 lg:h-auto self-stretch px-1.5 inline-flex items-center justify-center border-l border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                                >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="pt-3 lg:pt-4 border-t border-slate-200 dark:border-slate-700">
                <h4 className="text-sm sm:text-base font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Tambah Ekstrakurikuler Baru
                </h4>
                <div className="flex flex-col sm:flex-row items-end gap-3 lg:gap-4 p-3 lg:p-4 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="flex-1 w-full">
                        <label htmlFor="new-extra-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Nama Ekstrakurikuler
                        </label>
                        <input
                            type="text"
                            id="new-extra-name"
                            value={newExtraName}
                            onChange={e => setNewExtraName(e.target.value)}
                            onKeyDown={handleKeyDownForAdd}
                            placeholder="Contoh: Seni Lukis"
                            className="w-full px-2.5 py-1.5 lg:px-3 lg:py-2 h-9 lg:h-auto bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={handleAdd}
                        className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-9 lg:h-10 text-xs sm:text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-700 whitespace-nowrap shrink-0"
                    >
                        + Tambah
                    </button>
                </div>
            </div>
        </div>
    );
});
