import React, { useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AppModalShell } from './ui/AppModalShell';

interface IncompleteDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onContinue: () => void;
  incompleteChecks: any[];
}

export const IncompleteDataModal: React.FC<IncompleteDataModalProps> = ({
  isOpen,
  onClose,
  onContinue,
  incompleteChecks,
}) => {
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  const hasKkmWarning = incompleteChecks.some(
    (check) =>
      (check.message && check.message.includes('KKM')) ||
      (check.description && check.description.includes('KKM'))
  );

  const modalTitle = hasKkmWarning
    ? 'Perhatian: Data Belum Lengkap / Nilai di Bawah KKM'
    : 'Perhatian: Data Belum Lengkap';

  const modalDescription = hasKkmWarning
    ? 'Terdapat data yang belum lengkap atau siswa dengan nilai di bawah KKM sebelum Anda melanjutkan proses pencetakan. Apakah Anda yakin ingin melanjutkan cetak?'
    : 'Terdapat data yang belum lengkap sebelum Anda melanjutkan proses pencetakan. Apakah Anda yakin ingin melanjutkan cetak dengan data yang belum lengkap?';

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[60]"
      maxWidthClass="max-w-lg"
      initialFocusRef={cancelButtonRef}
      headerIcon={
        <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="w-5 h-5" />
        </div>
      }
      headerClassName="bg-amber-50/50 dark:bg-amber-950/20"
      title={modalTitle}
      bodyClassName="p-3.5 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-3"
      footer={
        <>
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-1.5 lg:px-5 lg:py-2 h-9 lg:h-auto text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onContinue();
            }}
            className="w-full sm:w-auto px-4 py-1.5 lg:px-5 lg:py-2 h-9 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm cursor-pointer"
          >
            Lanjutkan Cetak
          </button>
        </>
      }
    >
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {modalDescription}
      </p>

      <div className="space-y-3">
        {incompleteChecks.map((check, index) => (
          <div
            key={index}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 sm:p-4"
          >
            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                {check.title}
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-xs mt-1 leading-relaxed">
                {check.message || check.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                check.onActionClick();
              }}
              className="whitespace-nowrap inline-flex items-center justify-center rounded-lg text-xs font-semibold px-3 py-1 lg:px-4 lg:py-2 h-8 lg:h-auto bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 shrink-0 cursor-pointer"
            >
              {check.actionText}
            </button>
          </div>
        ))}
      </div>
    </AppModalShell>
  );
};
