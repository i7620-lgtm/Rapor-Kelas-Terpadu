import React, { useRef, useState } from 'react';
import { Download, MoreVertical, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AppModalShell } from './ui/AppModalShell';

interface PWAInstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallGuideModal: React.FC<PWAInstallGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { isIOS, isAndroid, isInIframe } = usePWAInstall();
  const understandButtonRef = useRef<HTMLButtonElement | null>(null);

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
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[100]"
      maxWidthClass="max-w-sm"
      initialFocusRef={understandButtonRef}
      title={guide.title}
      bodyClassName="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1 min-h-0"
      footer={
        <button
          ref={understandButtonRef}
          type="button"
          onClick={onClose}
          className="w-full h-9 lg:h-auto py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          Mengerti
        </button>
      }
    >
      <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {guide.steps.map((step, index) => (
          <p key={index} className="flex items-start gap-2">
            <span className="font-bold text-indigo-600 dark:text-indigo-400">{index + 1}.</span>
            <span>{step}</span>
          </p>
        ))}
      </div>
      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 px-3 py-2 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
        Pembaruan aplikasi berjalan otomatis tanpa perlu menghapus cache atau data situs, sehingga data siswa dan nilai tetap aman.
      </div>
    </AppModalShell>
  );
};

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'header' | 'menu';
  responsiveVisibility?: 'always' | 'tablet-up' | 'phone-only';
  onOpenGuide?: () => void;
  onInstallTriggered?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant = 'header',
  responsiveVisibility = 'always',
  onOpenGuide,
  onInstallTriggered,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isInstallable) {
      onInstallTriggered?.();
      void install();
    } else if (onOpenGuide) {
      onOpenGuide();
    } else {
      setShowGuideModal(true);
    }
  };

  const buttonTitle = isInstallable
    ? 'Install aplikasi ke perangkat'
    : 'Cara install aplikasi ke perangkat';

  const displayClass =
    responsiveVisibility === 'tablet-up'
      ? 'hidden sm:inline-flex'
      : responsiveVisibility === 'phone-only'
        ? 'inline-flex sm:hidden'
        : 'inline-flex';

  const baseClass =
    variant === 'menu'
      ? `h-8 ${displayClass} items-center justify-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap`
      : compact
        ? `h-8 ${displayClass} items-center gap-1 px-2 sm:px-2.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap`
        : `${displayClass} items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer shrink-0 whitespace-nowrap`;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={buttonTitle}
        aria-label="Install App"
        className={baseClass}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {variant === 'menu' ? (
          <span>Install App</span>
        ) : compact ? (
          <>
            <span className="hidden sm:inline">Install App</span>
            <span className="sm:hidden">Install</span>
          </>
        ) : (
          <span>Install App</span>
        )}
      </button>

      {!onOpenGuide && (
        <PWAInstallGuideModal
          isOpen={showGuideModal}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
};
