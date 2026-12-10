import React from "react";

interface UndoRedoButtonsProps {
  scopeId: string;
  groupLabel: string;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  onUndo: () => void;
  onRedo: () => void;
}

const historyBtnClass =
  "h-7 w-7 sm:h-8 sm:w-8 lg:h-7 lg:w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-slate-800 disabled:hover:text-slate-700 dark:disabled:hover:text-slate-200 shrink-0";

export const UndoRedoButtons: React.FC<UndoRedoButtonsProps> = ({
  scopeId,
  groupLabel,
  canUndo,
  canRedo,
  undoLabel,
  redoLabel,
  onUndo,
  onRedo,
}) => {
  const undoTitle = canUndo
    ? `Urungkan${undoLabel ? `: ${undoLabel}` : ""} (Ctrl+Z)`
    : "Tidak ada perubahan untuk diurungkan (Ctrl+Z)";
  const redoTitle = canRedo
    ? `Ulangi${redoLabel ? `: ${redoLabel}` : ""} (Ctrl+Y)`
    : "Tidak ada perubahan untuk diulangi (Ctrl+Y)";

  return (
    <div className="flex items-center gap-1 shrink-0" role="group" aria-label={groupLabel}>
      <button
        type="button"
        id={`btn-undo-${scopeId}`}
        onClick={onUndo}
        disabled={!canUndo}
        title={undoTitle}
        aria-label={undoTitle}
        className={historyBtnClass}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3"
          />
        </svg>
      </button>
      <button
        type="button"
        id={`btn-redo-${scopeId}`}
        onClick={onRedo}
        disabled={!canRedo}
        title={redoTitle}
        aria-label={redoTitle}
        className={historyBtnClass}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 15l6-6m0 0l-6-6m6 6H9a6 6 0 000 12h3"
          />
        </svg>
      </button>
    </div>
  );
};

interface TableHistoryToolbarProps extends UndoRedoButtonsProps {
  rightContent?: React.ReactNode;
}

export const TableHistoryToolbar: React.FC<TableHistoryToolbarProps> = ({
  rightContent,
  ...buttonProps
}) => {
  return (
    <div className="px-2.5 sm:px-4 py-1.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <UndoRedoButtons {...buttonProps} />
        {rightContent && (
          <>
            <div
              className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex items-center gap-2">{rightContent}</div>
          </>
        )}
      </div>
    </div>
  );
};
