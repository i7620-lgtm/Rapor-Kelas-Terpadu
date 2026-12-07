import React from 'react';
import {
  MAX_FONT_SCALE_LEVEL,
  MIN_FONT_SCALE_LEVEL,
  getFontSizePx,
  useAppearanceStore,
} from '../stores/useAppearanceStore';

interface AppearanceControlsProps {
  compact?: boolean;
}

export const AppearanceControls: React.FC<AppearanceControlsProps> = ({ compact = false }) => {
  const {
    theme,
    toggleTheme,
    fontScaleLevel,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
  } = useAppearanceStore();

  const currentPx = getFontSizePx(fontScaleLevel);
  const isAtMin = fontScaleLevel <= MIN_FONT_SCALE_LEVEL;
  const isAtMax = fontScaleLevel >= MAX_FONT_SCALE_LEVEL;

  return (
    <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
      {/* Font Size Selector: A- | A | A+ */}
      <div 
        className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 p-0.5 shadow-xs"
        role="group"
        aria-label="Pengaturan ukuran font"
      >
        <button
          type="button"
          onClick={decreaseFontSize}
          disabled={isAtMin}
          title={
            isAtMin
              ? `Ukuran font sudah minimal (${currentPx}px)`
              : `Perkecil ukuran font (saat ini ${currentPx}px)`
          }
          aria-label="Perkecil ukuran font"
          aria-pressed={fontScaleLevel < 0}
          className={`h-7 min-w-[28px] lg:h-auto lg:min-w-0 px-1.5 py-0.5 text-xs font-semibold rounded transition-all cursor-pointer inline-flex items-center justify-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-40 disabled:cursor-not-allowed ${
            fontScaleLevel < 0
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700'
          }`}
        >
          A-
        </button>
        <button
          type="button"
          onClick={resetFontSize}
          title={
            fontScaleLevel === 0
              ? `Ukuran font normal (${currentPx}px)`
              : `Kembalikan ke ukuran font normal (16px, saat ini ${currentPx}px)`
          }
          aria-label="Kembalikan ukuran font normal"
          aria-pressed={fontScaleLevel === 0}
          className={`h-7 min-w-[28px] lg:h-auto lg:min-w-0 px-1.5 py-0.5 text-xs font-semibold rounded transition-all cursor-pointer inline-flex items-center justify-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 ${
            fontScaleLevel === 0
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700'
          }`}
        >
          A
        </button>
        <button
          type="button"
          onClick={increaseFontSize}
          disabled={isAtMax}
          title={
            isAtMax
              ? `Ukuran font sudah maksimal (${currentPx}px)`
              : `Perbesar ukuran font (saat ini ${currentPx}px)`
          }
          aria-label="Perbesar ukuran font"
          aria-pressed={fontScaleLevel > 0}
          className={`h-7 min-w-[28px] lg:h-auto lg:min-w-0 px-1.5 py-0.5 text-xs font-semibold rounded transition-all cursor-pointer inline-flex items-center justify-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:opacity-40 disabled:cursor-not-allowed ${
            fontScaleLevel > 0
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700'
          }`}
        >
          A+
        </button>
      </div>

      {/* Dark / Light Mode Toggle Button */}
      <button
        type="button"
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
        aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
        className="h-8 w-8 sm:w-auto lg:h-auto lg:w-auto inline-flex items-center justify-center p-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors shadow-xs cursor-pointer"
      >
        {theme === 'dark' ? (
          // Sun Icon (Switch to light)
          <svg className="w-3.5 h-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        ) : (
          // Moon Icon (Switch to dark)
          <svg className="w-3.5 h-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
        )}
        {!compact && (
          <span className="ml-1.5 hidden sm:inline text-[11px] font-medium">
            {theme === 'dark' ? 'Gelap' : 'Terang'}
          </span>
        )}
      </button>
    </div>
  );
};
