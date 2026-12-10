import React from 'react';
import { Loader2, FileDown } from 'lucide-react';
import { AppModalShell } from './ui/AppModalShell';

interface ExportProgressModalProps {
  isOpen: boolean;
  current: number;
  total: number;
  statusText?: string;
  title?: string;
}

export const ExportProgressModal: React.FC<ExportProgressModalProps> = ({
  isOpen,
  current,
  total,
  statusText = 'Mempersiapkan dokumen...',
  title = 'Sedang Mengunduh PDF',
}) => {
  const percentage = total > 0 ? Math.round((current / total) * 100) : 0;

  return (
    <AppModalShell
      isOpen={isOpen}
      zIndexClass="z-[9999]"
      maxWidthClass="max-w-md"
      closeOnEscape={false}
      closeOnBackdrop={false}
      showCloseButton={false}
      ariaLabelledBy="export-progress-title"
      cardClassName="p-6 sm:p-8 text-center overflow-y-auto"
    >
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/60 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <FileDown className="w-8 h-8 animate-bounce" />
          </div>
          <div className="absolute -inset-1 rounded-full border border-indigo-100 dark:border-indigo-900 animate-ping opacity-75" />
        </div>
      </div>

      <h3
        id="export-progress-title"
        className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2"
      >
        {title}
      </h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        Sistem sedang mengubah tampilan rapor menjadi file PDF berkualitas tinggi. Mohon tunggu sejenak.
      </p>

      <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-5 border border-slate-200 dark:border-slate-700 mb-6">
        <div className="flex justify-between items-center text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
          <span>PROGRES</span>
          <span className="text-slate-700 dark:text-slate-200 font-bold tabular-nums">{percentage}%</span>
        </div>

        <div className="w-full bg-slate-200 dark:bg-slate-700 h-3 rounded-full overflow-hidden mb-3">
          <div
            className="bg-indigo-600 h-full rounded-full transition-all duration-300 ease-out"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
          {current} dari {total} halaman/siswa selesai
        </div>
      </div>

      <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 rounded-lg p-3 text-left text-xs mb-4">
        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-amber-600 dark:text-amber-400" />
        <p className="leading-snug">
          <strong>Penting:</strong> Jangan menutup atau berpindah dari halaman ini agar proses pembuatan file tidak terputus.
        </p>
      </div>

      {statusText && (
        <div className="text-xs text-slate-400 dark:text-slate-500 italic">
          Status: {statusText}
        </div>
      )}
    </AppModalShell>
  );
};
