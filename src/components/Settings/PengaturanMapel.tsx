import React, { useState } from 'react';
import { X } from 'lucide-react';

interface Subject {
    id: string;
    fullName: string;
    label: string;
    active: boolean;
}

interface PengaturanMapelProps {
    subjects: Subject[];
    onUpdateSubjects: (subjects: Subject[]) => void;
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const PengaturanMapel = React.memo<PengaturanMapelProps>(({ 
    subjects, 
    onUpdateSubjects, 
    showToast 
}) => {
    const [newSubjectName, setNewSubjectName] = useState('');
    const [newSubjectLabel, setNewSubjectLabel] = useState('');

    const handleToggle = (subjectId: string) => {
        onUpdateSubjects(subjects.map(s => s.id === subjectId ? { ...s, active: !s.active } : s));
    };

    const handleDelete = (subject: Subject) => {
        onUpdateSubjects(subjects.filter(s => s.id !== subject.id));
        showToast(`Mata pelajaran "${subject.label}" dihapus.`, 'info');
    };

    const handleAddSubject = (): boolean => {
        if (!newSubjectName.trim() || !newSubjectLabel.trim()) {
            showToast("Nama mata pelajaran dan singkatan tidak boleh kosong.", 'error');
            return false;
        }
        const newId = newSubjectLabel.trim().toUpperCase().replace(/\s+/g, '');
        if (subjects.some(s => s.id === newId)) {
            showToast("Singkatan mata pelajaran sudah ada. Harap gunakan singkatan yang unik.", 'error');
            return false;
        }

        const newSubject = {
            id: newId,
            fullName: newSubjectName.trim(),
            label: newSubjectLabel.trim(),
            active: true
        };

        onUpdateSubjects([...subjects, newSubject]);
        setNewSubjectName('');
        setNewSubjectLabel('');
        showToast('Mata pelajaran baru berhasil ditambahkan.', 'success');
        return true;
    };

    const handleKeyDownForAdd = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (e.currentTarget.id === 'new-subject-name' && !newSubjectLabel.trim()) {
                const labelInput = document.getElementById('new-subject-label') as HTMLInputElement | null;
                if (labelInput) {
                    labelInput.focus();
                    labelInput.select();
                }
                return;
            }
            const added = handleAddSubject();
            if (added) {
                requestAnimationFrame(() => {
                    const nameInput = document.getElementById('new-subject-name') as HTMLInputElement | null;
                    nameInput?.focus();
                });
            }
        }
    };

    return (
        <div className="space-y-4 text-left">
            <div className="p-3 lg:p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <h4 className="text-sm sm:text-base font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
                    Pilih Mata Pelajaran Aktif
                </h4>
                <div className="flex flex-wrap gap-1.5 lg:gap-2">
                    {subjects.map(subject => {
                        if (subject.active) {
                            return (
                                <button
                                    key={subject.id}
                                    type="button"
                                    onClick={() => handleToggle(subject.id)}
                                    title={`${subject.fullName} (klik untuk nonaktifkan)`}
                                    className="px-2.5 py-1 lg:px-3 lg:py-1.5 h-8 lg:h-auto text-xs sm:text-sm font-medium rounded-lg transition-all duration-200 border bg-indigo-600 text-white border-indigo-600 shadow-sm hover:bg-indigo-700 whitespace-nowrap shrink-0"
                                >
                                    {subject.label}
                                </button>
                            );
                        }

                        return (
                            <div
                                key={subject.id}
                                className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all duration-200 hover:border-indigo-200 dark:hover:border-indigo-800 overflow-hidden shrink-0"
                            >
                                <button
                                    type="button"
                                    onClick={() => handleToggle(subject.id)}
                                    title={`${subject.fullName} (klik untuk aktifkan)`}
                                    className="px-2.5 py-1 lg:pl-3 lg:pr-2 lg:py-1.5 h-8 lg:h-auto text-xs sm:text-sm font-medium hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap"
                                >
                                    {subject.label}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(subject)}
                                    aria-label={`Hapus mata pelajaran ${subject.label}`}
                                    title={`Hapus mata pelajaran ${subject.label}`}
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
                    Tambah Mata Pelajaran Baru
                </h4>
                <div className="flex flex-col sm:flex-row items-end gap-3 lg:gap-4 p-3 lg:p-4 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="flex-1 w-full">
                        <label htmlFor="new-subject-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Nama Mata Pelajaran
                        </label>
                        <input
                            type="text"
                            id="new-subject-name"
                            value={newSubjectName}
                            onChange={e => setNewSubjectName(e.target.value)}
                            onKeyDown={handleKeyDownForAdd}
                            placeholder="Contoh: Bahasa Sunda"
                            className="w-full px-2.5 py-1.5 lg:px-3 lg:py-2 h-9 lg:h-auto bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                    </div>
                    <div className="flex-1 w-full">
                        <label htmlFor="new-subject-label" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Singkatan (ID Unik)
                        </label>
                        <input
                            type="text"
                            id="new-subject-label"
                            value={newSubjectLabel}
                            onChange={e => setNewSubjectLabel(e.target.value)}
                            onKeyDown={handleKeyDownForAdd}
                            placeholder="Contoh: BSunda"
                            className="w-full px-2.5 py-1.5 lg:px-3 lg:py-2 h-9 lg:h-auto bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={handleAddSubject}
                        className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-9 lg:h-10 text-xs sm:text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-700 whitespace-nowrap shrink-0"
                    >
                        + Tambah
                    </button>
                </div>
            </div>
        </div>
    );
});
