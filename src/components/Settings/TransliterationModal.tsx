import React, { useState, useEffect, useRef } from 'react';
import { transliterate } from '../../utils/TransliterationUtil';
import { AppModalShell } from '../ui/AppModalShell';

interface TransliterationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (text: string) => void;
  initialText?: string;
}

export const TransliterationModal: React.FC<TransliterationModalProps> = ({
  isOpen,
  onClose,
  onApply,
  initialText,
}) => {
  const [latinText, setLatinText] = useState('');
  const [balineseText, setBalineseText] = useState('');
  const latinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      const latinOnly = initialText?.replace(/[^\u0000-\u007F]/g, '') || '';
      setLatinText(latinOnly);
    }
  }, [isOpen, initialText]);

  useEffect(() => {
    setBalineseText(transliterate(latinText));
  }, [latinText]);

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[60]"
      maxWidthClass="max-w-lg"
      initialFocusRef={latinInputRef}
      contextLabel="Editor Kop Surat / Aksara Bali"
      title="Alat Tulis Aksara Bali"
      bodyClassName="p-3 sm:p-4 lg:p-6 space-y-3 sm:space-y-4 overflow-y-auto flex-1 min-h-0"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto bg-white dark:bg-slate-800 py-1.5 px-3.5 lg:py-2 lg:px-4 h-8 lg:h-auto border border-slate-300 dark:border-slate-600 rounded-lg text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onApply(balineseText)}
            className="w-full sm:w-auto py-1.5 px-3.5 lg:py-2 lg:px-4 h-8 lg:h-auto border border-transparent rounded-lg text-xs sm:text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
          >
            Gunakan Teks Ini
          </button>
        </>
      }
    >
      <div>
        <label
          htmlFor="latin-input"
          className="block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
        >
          Ketik teks Latin di sini:
        </label>
        <input
          ref={latinInputRef}
          id="latin-input"
          type="text"
          value={latinText}
          onChange={(e) => setLatinText(e.target.value)}
          className="w-full px-2.5 py-1.5 lg:p-2.5 h-9 lg:h-auto text-xs sm:text-sm border border-slate-300 dark:border-slate-600 rounded-md text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
          placeholder="Contoh: om swastyastu"
        />
      </div>
      <div>
        <label className="block text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
          Hasil Aksara Bali (Pratinjau):
        </label>
        <div className="w-full p-3 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800/60 min-h-[4rem] font-aksara-bali text-2xl text-slate-900 dark:text-slate-100">
          {balineseText}
        </div>
      </div>
    </AppModalShell>
  );
};
