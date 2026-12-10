import React, { useId } from 'react';
import { X } from 'lucide-react';
import { useModalBehavior } from '../../hooks/useModalBehavior';

export interface AppModalShellProps {
  isOpen: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  contextLabel?: React.ReactNode;
  headerIcon?: React.ReactNode;
  headerRight?: React.ReactNode;
  showCloseButton?: boolean;
  footer?: React.ReactNode;
  zIndexClass?: string;
  maxWidthClass?: string;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  disabled?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  autoFocus?: boolean;
  returnFocus?: boolean;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  overlayClassName?: string;
  cardClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  onOverlayClickExtra?: () => void;
  children: React.ReactNode;
}

export const AppModalShell: React.FC<AppModalShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  contextLabel,
  headerIcon,
  headerRight,
  showCloseButton = true,
  footer,
  zIndexClass = 'z-[80]',
  maxWidthClass = 'max-w-lg',
  closeOnEscape = true,
  closeOnBackdrop = true,
  disabled = false,
  initialFocusRef,
  autoFocus = true,
  returnFocus = true,
  ariaLabelledBy,
  ariaDescribedBy,
  overlayClassName = '',
  cardClassName = '',
  headerClassName = '',
  bodyClassName = 'p-4 sm:p-6 overflow-y-auto flex-1',
  footerClassName = '',
  onOverlayClickExtra,
  children,
}) => {
  const generatedTitleId = useId();
  const titleId = ariaLabelledBy || (title ? generatedTitleId : undefined);

  const { dialogRef, handleBackdropMouseDown, handleBackdropClick } = useModalBehavior({
    isOpen,
    onClose,
    closeOnEscape,
    closeOnBackdrop,
    disabled,
    initialFocusRef,
    autoFocus,
    returnFocus,
  });

  if (!isOpen) return null;

  const hasStructuredHeader = Boolean(title || contextLabel || headerRight || (showCloseButton && onClose));

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-4 text-left animate-fade-in ${overlayClassName}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={ariaDescribedBy}
      onMouseDown={handleBackdropMouseDown}
      onClick={(e) => {
        if (e.target === e.currentTarget && onOverlayClickExtra) {
          onOverlayClickExtra();
        }
        handleBackdropClick(e);
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl w-full ${maxWidthClass} max-h-[92dvh] flex flex-col overflow-hidden text-left focus:outline-none ${cardClassName}`}
      >
        {hasStructuredHeader && (
          <div
            className={`px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0 ${headerClassName}`}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              {headerIcon && <div className="shrink-0 mt-0.5">{headerIcon}</div>}
              <div className="min-w-0 flex-1">
                {contextLabel && (
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                    {contextLabel}
                  </div>
                )}
                {title && (
                  <h3
                    id={titleId}
                    className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug"
                  >
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {(headerRight || (showCloseButton && onClose)) && (
              <div className="flex items-center gap-2 shrink-0">
                {headerRight}
                {showCloseButton && onClose && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={onClose}
                    aria-label="Tutup dialog"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {hasStructuredHeader || footer ? (
          <div className={bodyClassName}>{children}</div>
        ) : (
          children
        )}

        {footer && (
          <div
            className={`px-4 py-3 sm:px-6 sm:py-3.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 shrink-0 ${footerClassName}`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
