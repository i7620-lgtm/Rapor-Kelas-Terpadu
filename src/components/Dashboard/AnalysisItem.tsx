import React from 'react';

export interface AnalysisItemProps {
  missingItems?: { label: string; onClick: () => void }[];
  inlinePrefix?: string;
  inlineItems?: { label: string; onClick: () => void }[];
  title: string;
  description: string;
  status: 'complete' | 'incomplete' | 'attention' | 'tied';
  actionText?: string | null;
  onActionClick?: (() => void) | null;
}

export const AnalysisItem: React.FC<AnalysisItemProps> = ({
  title,
  description,
  status,
  actionText,
  onActionClick,
  missingItems,
  inlinePrefix,
  inlineItems,
}) => {
  const statusClasses = {
    complete: 'bg-green-100 text-green-800 border-green-400 dark:bg-green-900/35 dark:text-green-200 dark:border-green-500',
    incomplete: 'bg-yellow-100 text-yellow-800 border-yellow-400 dark:bg-amber-900/35 dark:text-amber-200 dark:border-amber-500',
    attention: 'bg-red-100 text-red-800 border-red-400 dark:bg-red-900/35 dark:text-red-200 dark:border-red-500',
    tied: 'bg-purple-100 text-purple-800 border-purple-400 dark:bg-purple-900/35 dark:text-purple-200 dark:border-purple-500',
  };

  const statusText = {
    complete: 'Lengkap',
    incomplete: 'Belum Lengkap',
    attention: 'Perhatian',
    tied: 'Ranking Kembar',
  };

  const chips = inlineItems && inlineItems.length > 0 ? inlineItems : missingItems;
  const chipPrefix =
    inlineItems && inlineItems.length > 0
      ? inlinePrefix || 'Ranking kembar:'
      : 'Belum lengkap:';
  const chipStyleClass =
    status === 'tied'
      ? 'bg-purple-200 dark:bg-purple-800/60 text-purple-900 dark:text-purple-100 hover:bg-purple-300 dark:hover:bg-purple-700/70'
      : 'bg-yellow-200 dark:bg-amber-800/60 text-yellow-800 dark:text-amber-100 hover:bg-yellow-300 dark:hover:bg-amber-700/70';

  return (
    <div
      onClick={onActionClick || undefined}
      className={`bg-white dark:bg-slate-900 p-3 sm:p-3.5 rounded-lg shadow-sm border-l-4 ${
        statusClasses[status]
      } flex flex-col justify-between overflow-hidden ${
        onActionClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''
      }`}
    >
      <div className="overflow-hidden">
        <div className="flex justify-between items-start gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-slate-800 dark:text-slate-100 text-xs sm:text-sm truncate" title={title}>
              {title}
            </h4>
            {chips && chips.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400 my-auto">{chipPrefix}</span>
                {chips.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      item.onClick();
                    }}
                    className={`h-7 lg:h-auto text-[11px] font-semibold px-2 py-0.5 rounded transition-colors shadow-sm inline-flex items-center whitespace-nowrap shrink-0 tabular-nums ${chipStyleClass}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : description ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2" title={description}>
                {description}
              </p>
            ) : null}
          </div>
          <span
            className={`ml-2 flex-shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${statusClasses[status]}`}
          >
            {statusText[status]}
          </span>
        </div>
      </div>
      {onActionClick && actionText && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActionClick();
          }}
          className="mt-1.5 h-7 lg:h-auto py-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 text-right self-end truncate max-w-full inline-flex items-center"
        >
          {actionText} →
        </button>
      )}
    </div>
  );
};
