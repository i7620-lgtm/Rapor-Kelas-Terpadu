import React from "react";

export interface HighlightControlsProps {
  showIncompleteHighlight: boolean;
  setShowIncompleteHighlight: (val: boolean) => void;
  showBelowKkmHighlight: boolean;
  setShowBelowKkmHighlight?: (val: boolean) => void;
  showMaxHighlight: boolean;
  setShowMaxHighlight: (val: boolean) => void;
  showMinHighlight: boolean;
  setShowMinHighlight: (val: boolean) => void;
  showTiedRankHighlight?: boolean;
  setShowTiedRankHighlight?: (val: boolean) => void;
  sortBy: "no" | "rank" | string;
  setSortBy: (val: "no" | "rank") => void;
}

export const HighlightControls: React.FC<HighlightControlsProps> = ({
  showIncompleteHighlight,
  setShowIncompleteHighlight,
  showBelowKkmHighlight,
  setShowBelowKkmHighlight,
  showMaxHighlight,
  setShowMaxHighlight,
  showMinHighlight,
  setShowMinHighlight,
  showTiedRankHighlight = true,
  setShowTiedRankHighlight,
  sortBy,
  setSortBy,
}) => {
  return (
    <div className="px-2.5 sm:px-4 py-1.5 border-b border-slate-200 dark:border-slate-700 flex flex-col lg:flex-row lg:justify-between lg:items-center flex-shrink-0 gap-1.5">
      <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold select-none flex-nowrap overflow-x-auto lg:flex-wrap scrollbar-hide w-full lg:w-auto">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowIncompleteHighlight(!showIncompleteHighlight);
          }}
          className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
            showIncompleteHighlight
              ? "bg-red-100 dark:bg-red-900/40 border-red-300 dark:border-red-700 text-red-700 dark:text-red-200"
              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full inline-block shrink-0 ${
              showIncompleteHighlight ? "bg-red-500" : "bg-slate-300 dark:bg-slate-600"
            }`}
          />
          <span>Nilai Tidak Lengkap</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (setShowBelowKkmHighlight) {
              setShowBelowKkmHighlight(!showBelowKkmHighlight);
            }
          }}
          className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
            showBelowKkmHighlight
              ? "bg-rose-50 dark:bg-rose-900/40 border-rose-200 dark:border-rose-700 text-rose-600 dark:text-rose-200"
              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full inline-block shrink-0 ${
              showBelowKkmHighlight ? "bg-rose-500" : "bg-slate-300 dark:bg-slate-600"
            }`}
          />
          <span>Nilai di Bawah KKM</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowMaxHighlight(!showMaxHighlight);
          }}
          className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
            showMaxHighlight
              ? "bg-blue-100 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-200"
              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full inline-block shrink-0 ${
              showMaxHighlight ? "bg-blue-500" : "bg-slate-300 dark:bg-slate-600"
            }`}
          />
          <span>Nilai Tertinggi</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowMinHighlight(!showMinHighlight);
          }}
          className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
            showMinHighlight
              ? "bg-orange-100 dark:bg-orange-900/40 border-orange-200 dark:border-orange-700 text-orange-700 dark:text-orange-200"
              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full inline-block shrink-0 ${
              showMinHighlight ? "bg-orange-500" : "bg-slate-300 dark:bg-slate-600"
            }`}
          />
          <span>Nilai Terendah</span>
        </button>

        {setShowTiedRankHighlight && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowTiedRankHighlight(!showTiedRankHighlight);
            }}
            className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
              showTiedRankHighlight
                ? "bg-purple-100 dark:bg-purple-900/40 border-purple-300 dark:border-purple-700 text-purple-800 dark:text-purple-200"
                : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full inline-block shrink-0 ${
                showTiedRankHighlight ? "bg-purple-500" : "bg-slate-300 dark:bg-slate-600"
              }`}
            />
            <span>Ranking Kembar</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-200">
          Urutkan:
        </span>
        <div className="flex items-center gap-3">
          <label className="h-6 lg:h-auto flex items-center cursor-pointer">
            <input
              type="radio"
              name="sort"
              value="no"
              checked={sortBy === "no"}
              onChange={() => setSortBy("no")}
              className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600"
            />
            <span className="ml-1.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
              No. Absen
            </span>
          </label>
          <label className="h-6 lg:h-auto flex items-center cursor-pointer">
            <input
              type="radio"
              name="sort"
              value="rank"
              checked={sortBy === "rank"}
              onChange={() => setSortBy("rank")}
              className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600"
            />
            <span className="ml-1.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Peringkat (Rank)
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
