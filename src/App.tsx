import { useState, useCallback, useEffect, useRef, lazy, Suspense } from "react";
import localforage from "localforage";

localforage.config({
  name: "ERaporApp",
  version: 1.0,
  storeName: "erapor_data",
  description: "E-Rapor Application Data",
});

import { NAV_ITEMS } from "./constants";
import useServiceWorker from "./hooks/useServiceWorker";

import { useAppStorage } from "./hooks/useAppStorage";
import { useDataSyncCoordinators } from "./hooks/useDataSyncCoordinators";
import { useExcelManager } from "./hooks/useExcelManager";
import { useExitWarning } from "./hooks/useExitWarning";
import { useSettingsStore } from "./stores/useSettingsStore";
import { useUiStore } from "./stores/useUiStore";
import { useClassChangeCascade } from "./hooks/useClassChangeCascade";
import { flushAllPendingWrites } from "./stores/customPersistStorage";
import { flushRegisteredInputs } from "./utils/dataIntegrity";
import { handleGlobalFormKeyDown } from "./utils/keyboardNavigation";

import Navigation from "./components/Navigation";
import ActivePageRenderer from "./components/ActivePageRenderer";
import Toast from "./components/Toast";
import { ExitConfirmationModal } from "./components/ExitConfirmationModal";
import { ConfirmationModal as ClassChangeConfirmationModal } from "./components/Settings/ConfirmationModal";

const ERaporProcessorModal = lazy(() => import("./components/ERaporProcessorModal"));

const App = () => {
  const { isUpdateAvailable, isUpdating, updateAssets } = useServiceWorker();
  const [activePage, setActivePage] = useState("DASHBOARD");
  const [targetSection, setTargetSection] = useState(null);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [isSessionClosed, setIsSessionClosed] = useState(false);
  const mainRef = useRef(null);

  const handleNavigate = useCallback((page, target = null) => {
    setActivePage(page);
    setTargetSection(target);
  }, []);

  useEffect(() => {
    const activeNavTarget = useUiStore.getState().navigationTarget;
    if (activeNavTarget && activeNavTarget.page === activePage) {
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
      if (mainRef.current) {
        mainRef.current.scrollTo({ top: 0, behavior: "auto" });
      }
      return;
    }
    if (targetSection) {
      const timer = setTimeout(() => {
        const el = document.getElementById(targetSection);
        if (el && mainRef.current) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 300);
      return () => clearTimeout(timer);
    } else if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [activePage, targetSection]);

  const {
    toast,
    setToast,
    showToast,
    isLoading,
    setIsLoading,
    activeNilaiTab,
    setActiveNilaiTab,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    isERaporModalOpen,
    setIsERaporModalOpen,
    isDataLoaded,
  } = useAppStorage();

  const enableExitWarning = useSettingsStore((state) => Boolean(state.settings?.enableExitWarning));
  const pendingClassLevelChange = useUiStore((state) => state.pendingClassLevelChange);
  const setPendingClassLevelChange = useUiStore((state) => state.setPendingClassLevelChange);

  useDataSyncCoordinators(isDataLoaded);

  const { executeClassChangeCascade } = useClassChangeCascade();

  const { handleExportAll, handleImportAll } = useExcelManager({
    setIsLoading,
    showToast,
  });

  useExitWarning({
    enabled: enableExitWarning,
    isSessionClosed,
  });

  useEffect(() => {
    window.addEventListener("keydown", handleGlobalFormKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalFormKeyDown);
  }, []);

  const handleDirectExit = useCallback(async () => {
    flushRegisteredInputs();
    if (useUiStore.getState().pendingClassLevelChange) {
      setIsExitModalOpen(false);
      return;
    }
    await flushAllPendingWrites();
    setIsExitModalOpen(false);
    setIsSessionClosed(true);
  }, []);

  const handleDownloadAndExit = useCallback(async (): Promise<boolean> => {
    flushRegisteredInputs();
    if (useUiStore.getState().pendingClassLevelChange) {
      setIsExitModalOpen(false);
      return false;
    }
    const ok = await handleExportAll();
    if (useUiStore.getState().pendingClassLevelChange) {
      setIsExitModalOpen(false);
      return false;
    }
    if (ok) {
      await flushAllPendingWrites();
      setIsExitModalOpen(false);
      setIsSessionClosed(true);
    }
    return ok;
  }, [handleExportAll]);

  if (isSessionClosed) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 font-sans transition-colors">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 sm:p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">Sesi Kerja Diakhiri</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Seluruh perubahan data telah disimpan ke penyimpanan lokal browser. Anda sekarang dapat menutup tab browser dengan aman.
          </p>
          <button
            type="button"
            onClick={() => setIsSessionClosed(false)}
            className="mt-6 w-full sm:w-auto px-5 py-2.5 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors cursor-pointer"
          >
            Kembali ke Aplikasi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navigation
          activePage={activePage}
          setActivePage={handleNavigate}
          onExport={handleExportAll}
          onImport={handleImportAll}
          onIsiERapor={() => setIsERaporModalOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
          setIsMobileMenuOpen={setIsMobileMenuOpen}
          currentPageName={NAV_ITEMS.find((i) => i.id === activePage)?.label || "Dashboard"}
          enableExitWarning={enableExitWarning}
          onRequestExit={() => setIsExitModalOpen(true)}
        />
        <main ref={mainRef} className="flex-1 flex flex-col min-h-0 min-w-0 overflow-auto px-2 pb-2.5 sm:px-4 sm:pb-4 lg:px-6 lg:pb-6 pt-2 sm:pt-2.5 lg:pt-4">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm font-medium">Memuat data aplikasi...</span>
            </div>
          ) : (
            <ActivePageRenderer
              activePage={activePage}
              handleNavigate={handleNavigate}
              activeNilaiTab={activeNilaiTab}
              setActiveNilaiTab={setActiveNilaiTab}
              showToast={showToast}
              onExportAll={handleExportAll}
              isUpdateAvailable={isUpdateAvailable}
              isUpdating={isUpdating}
              onUpdateApp={updateAssets}
            />
          )}
        </main>
      </div>

      {isERaporModalOpen && (
        <Suspense fallback={null}>
          <ERaporProcessorModal
            onClose={() => setIsERaporModalOpen(false)}
            showToast={showToast}
          />
        </Suspense>
      )}

      <ExitConfirmationModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onDirectExit={handleDirectExit}
        onDownloadAndExit={handleDownloadAndExit}
      />

      <ClassChangeConfirmationModal
        isOpen={Boolean(pendingClassLevelChange)}
        onClose={() => {
          setPendingClassLevelChange(null);
          showToast("Perubahan nama kelas dibatalkan.", "info");
        }}
        onConfirm={() => {
          if (!pendingClassLevelChange) return;
          const { newClassName, oldClassName } = pendingClassLevelChange;
          setPendingClassLevelChange(null);
          void executeClassChangeCascade(newClassName, oldClassName, showToast);
        }}
        title="Konfirmasi Perubahan Tingkat Kelas"
      >
        {pendingClassLevelChange && (
          <div className="space-y-3">
            <p>
              Anda akan mengubah kelas dari{" "}
              <strong>Kelas {pendingClassLevelChange.oldGradeNumber}</strong> ke{" "}
              <strong>Kelas {pendingClassLevelChange.newGradeNumber}</strong>.
            </p>
            <div className="p-3 bg-red-50 dark:bg-red-950/30 border-l-4 border-red-400 dark:border-red-700 text-red-800 dark:text-red-200 rounded-r-lg">
              <strong className="font-bold">PERHATIAN:</strong> Tindakan ini akan:
            </div>
            <ul className="list-disc list-inside pl-4 text-slate-600 dark:text-slate-300 text-sm space-y-1">
              <li>
                Memuat set Lingkup Materi &amp; Tujuan Pembelajaran (SLM &amp; TP) baru untuk Kelas{" "}
                {pendingClassLevelChange.newGradeNumber}.
              </li>
              <li>
                <strong>MENGHAPUS SEMUA DATA NILAI</strong> yang sudah ada untuk disesuaikan.
              </li>
            </ul>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Apakah Anda yakin ingin melanjutkan?
            </p>
          </div>
        )}
      </ClassChangeConfirmationModal>
    </div>
  );
};

export default App;

