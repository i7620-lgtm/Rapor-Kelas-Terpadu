import React from "react";
import { TPSelectionModal } from "./TPSelectionModal";
import { OfflineOcrAssistantModal } from "./OfflineOcrAssistantModal";
import { ManageSlmItem } from "./ManageSlmItem";
import { useManageSlmLogic } from "./useManageSlmLogic";
import { AppModalShell } from "../ui/AppModalShell";
import { ConfirmActionModal } from "../ui/ConfirmActionModal";

export interface ManageSlmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: {
    onSaveSlmSettings: (activeIds: string[]) => void;
    settings: any;
  };
  subject: any;
  students: any[];
  grades: any[];
  learningObjectives: any;
  onUpdateLearningObjectives: (gradeKey: string, subjectKey: string, list: any[]) => void;
  onBulkUpdateGrades: (updates: any[]) => void;
  allSlms: any[];
  initialActiveIds: string[];
  showToast?: (message: string, type?: string) => void;
  gradeNumber: number;
  predefinedCurriculum?: any;
}

export const ManageSlmModal: React.FC<ManageSlmModalProps> = (props) => {
  const { isOpen, onClose, subject, showToast, predefinedCurriculum } = props;
  const logic = useManageSlmLogic(props);

  if (!isOpen) return null;

  const {
    localSlms,
    isTpSelectionModalOpen,
    setIsTpSelectionModalOpen,
    isProcessingOcr,
    fileInputRef,
    isOfflineOcrModalOpen,
    setIsOfflineOcrModalOpen,
    offlineOcrImageSrc,
    setOfflineOcrImageSrc,
    offlineOcrDetectedLines,
    offlineIsRunningOcr,
    availableTPsForSelection,
    handleApplyOfflineOcr,
    handleSlmNameChange,
    handleTpTextChange,
    handleAddCustomSlm,
    handleDeleteSlm,
    slmToDelete,
    confirmDeleteSlm,
    cancelDeleteSlm,
    handleAddManualTp,
    handleDeleteTp,
    handleOpenTpSelection,
    handleApplyTpSelection,
    handleOcrUpload,
    handleSaveChanges,
    setIsProcessingOcr,
  } = logic;

  return (
    <>
      <TPSelectionModal
        isOpen={isTpSelectionModalOpen}
        onClose={() => setIsTpSelectionModalOpen(false)}
        onApply={handleApplyTpSelection}
        subject={subject}
        availableTPs={availableTPsForSelection}
        isLoading={!predefinedCurriculum}
        currentGrade={props.gradeNumber}
      />

      <OfflineOcrAssistantModal
        isOpen={isOfflineOcrModalOpen}
        onClose={() => {
          setIsOfflineOcrModalOpen(false);
          setIsProcessingOcr(false);
          setOfflineOcrImageSrc((prev: string | null) => {
            if (prev && prev.startsWith("blob:")) {
              URL.revokeObjectURL(prev);
            }
            return null;
          });
        }}
        onApply={handleApplyOfflineOcr}
        imageSrc={offlineOcrImageSrc}
        detectedLines={offlineOcrDetectedLines}
        isRunningOcr={offlineIsRunningOcr}
        showToast={showToast}
      />

      <ConfirmActionModal
        isOpen={Boolean(slmToDelete)}
        onClose={cancelDeleteSlm}
        onConfirm={confirmDeleteSlm}
        variant="danger"
        zIndexClass="z-[110]"
        contextLabel={`Data Nilai · ${subject?.label || subject?.fullName || "Mata Pelajaran"}`}
        title="Hapus Lingkup Materi?"
        description="Apakah Anda yakin ingin menghapus Lingkup Materi ini dari daftar?"
        details={
          slmToDelete
            ? [
                {
                  label: "Lingkup Materi",
                  value: slmToDelete.name || "(Belum diberi nama)",
                },
                {
                  label: "Jumlah TP Terkait",
                  value: `${Array.isArray(slmToDelete.tps) ? slmToDelete.tps.length : 0} Tujuan Pembelajaran`,
                  mono: true,
                },
              ]
            : undefined
        }
        warningNote="Menghapus Lingkup Materi ini juga akan menghapus seluruh Tujuan Pembelajaran (TP) serta nilai siswa yang terkait saat perubahan disimpan."
        confirmLabel="Ya, Hapus Materi"
      />

      <AppModalShell
        isOpen={isOpen}
        onClose={onClose}
        zIndexClass="z-[70]"
        maxWidthClass="max-w-4xl"
        contextLabel="Data Nilai / Pengelolaan Materi"
        title={`Atur Lingkup Materi & TP untuk ${subject?.label || subject?.fullName || "Mapel"}`}
        bodyClassName="p-3 sm:p-4 lg:p-6 space-y-3 lg:space-y-4 overflow-y-auto flex-1 min-h-0"
        footer={
          <>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveChanges}
              className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Simpan &amp; Terapkan
            </button>
          </>
        }
      >
        {localSlms.length > 0 ? (
          localSlms.map((slm) => (
            <ManageSlmItem
              key={slm.id}
              slm={slm}
              onSlmNameChange={handleSlmNameChange}
              onDeleteSlm={handleDeleteSlm}
              onTpTextChange={handleTpTextChange}
              onDeleteTp={handleDeleteTp}
              onAddManualTp={handleAddManualTp}
              onOpenTpSelection={handleOpenTpSelection}
            />
          ))
        ) : (
          <p className="text-slate-500 dark:text-slate-400 text-center py-8">
            Belum ada Lingkup Materi untuk mata pelajaran ini.
          </p>
        )}

        <button
          type="button"
          onClick={handleAddCustomSlm}
          className="w-full mt-2 lg:mt-4 p-2 lg:p-3 h-9 lg:h-auto text-xs sm:text-sm border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-400 transition-colors cursor-pointer"
        >
          + Tambah Lingkup Materi Baru
        </button>

        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          onChange={handleOcrUpload}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessingOcr}
          className={`w-full mt-1.5 lg:mt-2 p-2 lg:p-3 h-9 lg:h-auto text-xs sm:text-sm border-2 border-dashed border-indigo-300 dark:border-indigo-700 rounded-lg text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-all cursor-pointer ${
            isProcessingOcr ? "opacity-50 cursor-not-allowed" : ""
          }`}
        >
          {isProcessingOcr
            ? "Memproses Gambar..."
            : "📷 Scan Lingkup Materi / TP dari Gambar (Offline)"}
        </button>
      </AppModalShell>
    </>
  );
};
