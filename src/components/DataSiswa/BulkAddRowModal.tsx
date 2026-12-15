import React, { useState, useEffect, useRef } from 'react';
import { AppModalShell } from '../ui/AppModalShell';

interface BulkAddRowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (count: number) => void;
}

export const BulkAddRowModal: React.FC<BulkAddRowModalProps> = ({ isOpen, onClose, onAdd }) => {
  const [count, setCount] = useState<string>('1');
  const countInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) setCount('1');
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(count, 10);
    if (num > 0) {
      onAdd(num);
      onClose();
    }
  };

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[60]"
      maxWidthClass="max-w-sm"
      initialFocusRef={countInputRef}
      contextLabel="Data Siswa"
      title="Tambah Siswa"
      subtitle="Masukkan jumlah siswa untuk membuat baris kosong."
      bodyClassName="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-9 lg:h-auto text-xs sm:text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="bulk-add-row-form"
            className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-9 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
          >
            Tambahkan
          </button>
        </>
      }
    >
      <form id="bulk-add-row-form" onSubmit={handleSubmit}>
        <label
          htmlFor="bulk-add-count"
          className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          Jumlah Siswa
        </label>
        <input
          ref={countInputRef}
          id="bulk-add-count"
          type="number"
          min="1"
          max="100"
          value={count}
          onChange={(e) => setCount(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 focus:outline-none"
        />
      </form>
    </AppModalShell>
  );
};
