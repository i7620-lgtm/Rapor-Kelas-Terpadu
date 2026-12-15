import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import {
  CLEAR_DATA_CATEGORIES,
  ClearDataCategoryKey,
  ClearDataSelection,
  ClearCategorySummary,
  createEmptyClearSelection,
  executeSelectiveDataClear,
  getClearDataSummaries,
  getSelectedClearCategoryCount,
  isCategoryLockedByStudentClear,
  toggleAllClearCategories,
  toggleClearCategory,
} from '../../utils/dataReset';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExportAll?: () => Promise<boolean>;
  showToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose,
  onExportAll,
  showToast,
}) => {
  const [step, setStep] = useState<'select' | 'confirm'>('select');
  const [selection, setSelection] = useState<ClearDataSelection>(createEmptyClearSelection);
  const [hasDownloadedBackup, setHasDownloadedBackup] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [summaries, setSummaries] = useState<Record<ClearDataCategoryKey, ClearCategorySummary> | null>(null);

  const isBusy = isExporting || isClearing;
  const { dialogRef, handleBackdropMouseDown, handleBackdropClick } = useModalBehavior({
    isOpen,
    onClose,
    closeOnEscape: !isBusy,
    closeOnBackdrop: !isBusy,
    disabled: isBusy,
  });

  useEffect(() => {
    if (!isOpen) return;
    setStep('select');
    setSelection(createEmptyClearSelection());
    setHasDownloadedBackup(false);
    setBackupError(null);
    setIsExporting(false);
    setIsClearing(false);
    setSummaries(getClearDataSummaries());
  }, [isOpen]);

  const selectedCategories = useMemo(
    () => CLEAR_DATA_CATEGORIES.filter((cat) => selection[cat.key]),
    [selection]
  );

  const selectedCount = getSelectedClearCategoryCount(selection);
  const isAllSelected = selectedCount === CLEAR_DATA_CATEGORIES.length;

  if (!isOpen) return null;

  const handleToggleCategory = (key: ClearDataCategoryKey) => {
    setSelection((prev) => toggleClearCategory(prev, key));
    setHasDownloadedBackup(false);
    setBackupError(null);
  };

  const handleToggleAll = () => {
    setSelection(toggleAllClearCategories(!isAllSelected));
    setHasDownloadedBackup(false);
    setBackupError(null);
  };

  const handleBackupClick = async () => {
    if (!onExportAll) {
      setBackupError('Fungsi ekspor cadangan Excel tidak tersedia.');
      return;
    }
    setBackupError(null);
    setIsExporting(true);
    try {
      const ok = await onExportAll();
      if (ok) {
        setHasDownloadedBackup(true);
      } else {
        setHasDownloadedBackup(false);
        setBackupError('Pengunduhan cadangan Excel gagal. Silakan coba lagi sebelum mengosongkan data.');
      }
    } catch {
      setHasDownloadedBackup(false);
      setBackupError('Terjadi kesalahan saat membuat file cadangan Excel.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmClear = async () => {
    if (!hasDownloadedBackup || selectedCount === 0) return;
    setIsClearing(true);
    try {
      const result = await executeSelectiveDataClear(selection);
      if (result.clearedCount > 0) {
        showToast(
          result.clearedCount === CLEAR_DATA_CATEGORIES.length
            ? 'Seluruh data aplikasi berhasil dikosongkan ke pengaturan awal.'
            : `${result.clearedCount} bagian data berhasil dikosongkan.`,
          'success'
        );
      }
      onClose();
    } catch (err: any) {
      showToast(`Gagal mengosongkan data: ${err?.message || 'Terjadi kesalahan'}`, 'error');
    } finally {
      setIsClearing(false);
    }
  };

  const modalMarkup = (
    <div
      className="fixed inset-x-0 bottom-0 top-[var(--app-nav-height,0px)] z-[100] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4 lg:p-5 text-left animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-modal-title"
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl w-full max-w-xl max-h-full flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Modal Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Preferensi Sistem</span>
              <span aria-hidden="true">/</span>
              <span className="tabular-nums">
                {step === 'select' ? 'Langkah 1 dari 2' : 'Langkah 2 dari 2'}
              </span>
            </div>
            <h3
              id="clear-data-modal-title"
              className="mt-1 text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {step === 'select' ? 'Pilih Data yang Ingin Dikosongkan' : 'Konfirmasi & Unduh Cadangan Wajib'}
            </h3>
          </div>
          <button
            type="button"
            disabled={isExporting || isClearing}
            onClick={onClose}
            aria-label="Tutup dialog"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-150 cursor-pointer disabled:opacity-40 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {step === 'select' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Pilih semua atau hanya beberapa bagian data saja.{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {selectedCount} dari {CLEAR_DATA_CATEGORIES.length} bagian dipilih
                  </span>
                </p>
                <button
                  type="button"
                  onClick={handleToggleAll}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  {isAllSelected ? 'Batalkan Semua' : 'Pilih Semua Data'}
                </button>
              </div>

              <div className="border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                {CLEAR_DATA_CATEGORIES.map((category) => {
                  const checked = selection[category.key];
                  const locked = isCategoryLockedByStudentClear(selection, category.key);
                  const summary = summaries?.[category.key];

                  return (
                    <label
                      key={category.key}
                      className={`flex items-start gap-3 p-3 sm:px-4 sm:py-3 transition-colors duration-150 ${
                        locked
                          ? 'bg-slate-50/90 dark:bg-slate-800/40 cursor-not-allowed'
                          : checked
                            ? 'bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-50/80 dark:hover:bg-rose-950/30 cursor-pointer'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={locked}
                        onChange={() => handleToggleCategory(category.key)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500 disabled:opacity-60 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {category.label}
                          </span>
                          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            {summary?.detailText || 'Kosong'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {category.description}
                        </p>
                        {locked && (
                          <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                            Ikut dicentang otomatis karena Data Siswa dipilih.
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Rincian Bagian Data yang Akan Dikosongkan ({selectedCategories.length} bagian)
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Data yang sudah dikosongkan tidak dapat dikembalikan secara langsung kecuali melalui file cadangan Excel.
                </p>
                <ul className="mt-2.5 border border-slate-200 dark:border-slate-700 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                  {selectedCategories.map((cat) => (
                    <li
                      key={cat.key}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cat.label}
                      </span>
                      <span className="text-xs font-medium tabular-nums text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0">
                        {summaries?.[cat.key]?.detailText || 'Kosong'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Wajib: Unduh Cadangan Data Excel (.xlsx)
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Anda wajib mengunduh cadangan Excel terlebih dahulu sebelum tombol pengosongan data diaktifkan.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    disabled={isExporting || isClearing}
                    onClick={handleBackupClick}
                    className={`min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      hasDownloadedBackup
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      {hasDownloadedBackup ? (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      )}
                    </svg>
                    <span>
                      {isExporting
                        ? 'Menyiapkan Cadangan...'
                        : hasDownloadedBackup
                          ? 'Cadangan Diunduh · Unduh Ulang'
                          : 'Unduh Cadangan Excel'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 text-xs">
                    {hasDownloadedBackup ? (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="font-medium text-emerald-700 dark:text-emerald-300">
                          Cadangan terunduh, siap mengosongkan data.
                        </span>
                      </>
                    ) : (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <span className="font-medium text-amber-700 dark:text-amber-300">
                          Tombol kosongkan terkunci hingga unduh selesai.
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {backupError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {backupError}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 shrink-0">
          {step === 'select' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={() => setStep('confirm')}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                Lanjutkan ke Konfirmasi ({selectedCount})
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-col-reverse sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={isExporting || isClearing}
                  onClick={onClose}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isExporting || isClearing}
                  onClick={() => setStep('select')}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Ubah Pilihan
                </button>
              </div>
              <button
                type="button"
                disabled={!hasDownloadedBackup || isExporting || isClearing}
                onClick={handleConfirmClear}
                className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white shadow-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                {isClearing ? 'Mengosongkan Data...' : 'Kosongkan Data Terpilih'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalMarkup, document.body) : modalMarkup;
};
