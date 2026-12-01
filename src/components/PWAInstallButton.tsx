import React, { useState } from 'react';
import { Download, MoreVertical, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isInstallable) {
      void install();
    } else {
      setShowGuideModal(true);
    }
  };

  const buttonTitle = isInstallable
    ? 'Install aplikasi ke perangkat'
    : 'Cara install aplikasi ke perangkat';

  const getGuideContent = () => {
    if (isInIframe) {
      return {
        title: 'Install Aplikasi',
        steps: [
          'Saat ini aplikasi sedang dibuka di dalam bingkai pratinjau (preview), sehingga browser menonaktifkan dialog install otomatis.',
          'Buka alamat aplikasi langsung di tab browser utama (misalnya link Vercel Anda di Chrome, Edge, atau Safari), lalu tekan kembali tombol Install App.',
        ],
      };
    }

    if (isIOS) {
      return {
        title: 'Install di iPhone / iPad',
        steps: [
          <span key="ios-1">
            Ketuk ikon{' '}
            <strong className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-100">
              <Share className="w-3.5 h-3.5 inline" /> Bagikan (Share)
            </strong>{' '}
            di bilah browser Safari.
          </span>,
          <span key="ios-2">
            Gulir ke bawah lalu pilih{' '}
            <strong className="text-slate-800 dark:text-slate-100">
              Tambahkan ke Layar Utama (Add to Home Screen)
            </strong>
            .
          </span>,
        ],
      };
    }

    if (isAndroid) {
      return {
        title: 'Install di Android',
        steps: [
          <span key="and-1">
            Ketuk ikon menu{' '}
            <strong className="inline-flex items-center gap-0.5 text-slate-800 dark:text-slate-100">
              <MoreVertical className="w-3.5 h-3.5 inline" /> Lainnya
            </strong>{' '}
            di pojok kanan atas Chrome.
          </span>,
          <span key="and-2">
            Pilih <strong className="text-slate-800 dark:text-slate-100">Install aplikasi</strong>{' '}
            atau <strong className="text-slate-800 dark:text-slate-100">Tambahkan ke layar utama</strong>.
          </span>,
        ],
      };
    }

    return {
      title: 'Install di Desktop',
      steps: [
        <span key="desk-1">
          Klik ikon <strong className="text-slate-800 dark:text-slate-100">Install</strong> di sisi kanan bilah alamat (<em>address bar</em>) browser Chrome atau Edge.
        </span>,
        <span key="desk-2">
          Atau buka menu browser{' '}
          <strong className="inline-flex items-center gap-0.5 text-slate-800 dark:text-slate-100">
            <MoreVertical className="w-3.5 h-3.5 inline" />
          </strong>{' '}
          lalu pilih <strong className="text-slate-800 dark:text-slate-100">Install RKT</strong>.
        </span>,
      ],
    };
  };

  const guide = getGuideContent();

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={buttonTitle}
        aria-label="Install App"
        className={
          compact
            ? 'h-8 inline-flex items-center gap-1 px-2 sm:px-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer shrink-0'
            : 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {compact ? (
          <>
            <span className="hidden sm:inline">Install App</span>
            <span className="sm:hidden">Install</span>
          </>
        ) : (
          <span>Install App</span>
        )}
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={(e) => {
            e.stopPropagation();
            setShowGuideModal(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {guide.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {guide.steps.map((step, index) => (
                <p key={index} className="flex items-start gap-2">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{index + 1}.</span>
                  <span>{step}</span>
                </p>
              ))}
            </div>
            <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 px-3 py-2 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
              Pembaruan aplikasi berjalan otomatis tanpa perlu menghapus cache atau data situs, sehingga data siswa dan nilai tetap aman.
            </div>
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-3.5 w-full h-8 lg:h-auto py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
