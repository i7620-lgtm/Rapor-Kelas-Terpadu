import React, { useId, useRef } from 'react';
import { AlertTriangle, Info, Trash2 } from 'lucide-react';
import { AppModalShell } from './AppModalShell';

export interface ConfirmActionDetail {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}

export interface ConfirmActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  contextLabel?: string;
  description?: React.ReactNode;
  details?: ConfirmActionDetail[];
  warningNote?: React.ReactNode;
  children?: React.ReactNode;
  variant?: 'danger' | 'warning' | 'primary';
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  zIndexClass?: string;
  maxWidthClass?: string;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  contextLabel,
  description,
  details,
  warningNote,
  children,
  variant = 'danger',
  confirmLabel,
  cancelLabel = 'Batal',
  isLoading = false,
  zIndexClass = 'z-[110]',
  maxWidthClass = 'max-w-md',
}) => {
  const titleId = useId();
  const descId = useId();
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  const resolvedConfirmLabel =
    confirmLabel ||
    (variant === 'danger' ? 'Ya, Hapus' : variant === 'warning' ? 'Lanjutkan' : 'Konfirmasi');

  const iconContainerClass =
    variant === 'danger'
      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
      : variant === 'warning'
        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
        : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400';

  const confirmButtonClass =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-500 text-white'
      : variant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500 text-white'
        : 'bg-indigo-600 hover:bg-indigo-700 focus-visible:ring-indigo-500 text-white';

  const renderIcon = () => {
    if (variant === 'danger') return <Trash2 className="w-5 h-5" />;
    if (variant === 'warning') return <AlertTriangle className="w-5 h-5" />;
    return <Info className="w-5 h-5" />;
  };

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass={zIndexClass}
      maxWidthClass={maxWidthClass}
      closeOnEscape={!isLoading}
      closeOnBackdrop={!isLoading}
      disabled={isLoading}
      initialFocusRef={cancelButtonRef}
      ariaLabelledBy={titleId}
      ariaDescribedBy={description ? descId : undefined}
      showCloseButton={false}
      bodyClassName="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4"
      footer={
        <>
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={isLoading}
            onClick={onClose}
            className="w-full sm:w-auto min-h-[38px] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onConfirm()}
            className={`w-full sm:w-auto min-h-[38px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 ${confirmButtonClass}`}
          >
            {isLoading ? 'Memproses...' : resolvedConfirmLabel}
          </button>
        </>
      }
    >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconContainerClass}`}
          >
            {renderIcon()}
          </div>

          <div className="flex-1 min-w-0">
            {contextLabel && (
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                {contextLabel}
              </p>
            )}
            <h3
              id={titleId}
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug"
            >
              {title}
            </h3>
            {description && (
              <p
                id={descId}
                className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
              >
                {description}
              </p>
            )}
          </div>
        </div>

        {details && details.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 divide-y divide-slate-200 dark:divide-slate-700/80 overflow-hidden">
            {details.map((item, idx) => (
              <div
                key={idx}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-3 text-xs sm:text-sm"
              >
                <span className="font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  {item.label}
                </span>
                <span
                  className={`font-semibold text-slate-800 dark:text-slate-100 sm:text-right break-words ${
                    item.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {children && (
          <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-2">
            {children}
          </div>
        )}

        {warningNote && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
              variant === 'danger'
                ? 'border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                : 'border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
            }`}
          >
            {warningNote}
          </div>
        )}
    </AppModalShell>
  );
};
