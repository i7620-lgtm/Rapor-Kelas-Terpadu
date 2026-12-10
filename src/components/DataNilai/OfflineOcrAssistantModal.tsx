import React from "react";
import { OcrImagePreviewAndCropper } from "./OcrImagePreviewAndCropper";
import { OcrFullScanResults } from "./OcrFullScanResults";
import { OcrDraftEditor } from "./OcrDraftEditor";
import { useOfflineOcrAssistantLogic } from "./useOfflineOcrAssistantLogic";
import { AppModalShell } from "../ui/AppModalShell";

export const OfflineOcrAssistantModal = ({
  isOpen,
  onClose,
  onApply,
  imageSrc,
  detectedLines,
  isRunningOcr,
  showToast,
}: any) => {
  const {
    judulBab,
    setJudulBab,
    tps,
    localLines,
    setLocalLines,
    cropRole,
    setCropRole,
    isAnalyzingCrop,
    isFullOcrRunning,
    ocrStatus,
    imageRef,
    handleAddTpManual,
    handleUpdateTpText,
    handleRemoveTp,
    setAsJudulBab,
    addAsTp,
    handleClear,
    handleSubmit,
    processCroppedOcr,
    runFullOcr,
  } = useOfflineOcrAssistantLogic(
    isOpen,
    onClose,
    onApply,
    imageSrc,
    detectedLines,
    isRunningOcr,
    showToast
  );

  const showStatusBanner =
    ocrStatus.phase === "downloading" ||
    ocrStatus.phase === "initializing" ||
    ocrStatus.phase === "recognizing" ||
    ocrStatus.phase === "error";

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[100]"
      maxWidthClass="max-w-6xl"
      cardClassName="!bg-slate-900 !text-slate-100 !border-slate-700"
      headerClassName="!bg-slate-950 !border-slate-800 [&_.text-slate-900]:!text-white [&_.text-slate-500]:!text-slate-400"
      footerClassName="!bg-slate-950 !border-slate-800"
      contextLabel="Asisten Visual Offline"
      title="Asisten Input Gambar Offline (Penyunting Visual)"
      subtitle="Atur mode sorot manual di bawah gambar acuan, lalu seret kotak langsung ke area bab/TP pada gambar untuk mengambil teks otomatis secara rapi."
      bodyClassName="flex-grow overflow-y-auto p-4 sm:p-6 flex flex-col gap-4 min-h-0"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="w-full sm:w-auto px-4 py-1.5 lg:px-5 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-lg active:bg-indigo-700 transition-colors cursor-pointer"
          >
            Impor &amp; Masukkan ke Tabel
          </button>
        </>
      }
    >
      {showStatusBanner && (
        <div
          className={`px-4 py-3 rounded-lg border flex flex-col gap-1.5 flex-shrink-0 ${
            ocrStatus.phase === "error"
              ? "bg-red-950/60 border-red-800 text-red-100"
              : "bg-indigo-950/60 border-indigo-800/80 text-indigo-100"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold">
              {ocrStatus.message}
            </span>
            {ocrStatus.phase !== "error" && (
              <span className="text-xs font-mono tabular-nums font-bold text-indigo-300 shrink-0">
                {ocrStatus.progress}%
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {ocrStatus.detail}
          </p>
          {ocrStatus.phase !== "error" && (
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full bg-indigo-500 transition-all duration-200"
                style={{ width: `${ocrStatus.progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 flex-1">
        <OcrImagePreviewAndCropper
          imageSrc={imageSrc}
          cropRole={cropRole}
          setCropRole={setCropRole}
          isAnalyzingCrop={isAnalyzingCrop}
          onCropComplete={processCroppedOcr}
          imageRef={imageRef}
          showToast={showToast}
        />

        <div className="lg:col-span-7 flex flex-col gap-4 min-h-0">
          <OcrFullScanResults
            localLines={localLines}
            setLocalLines={setLocalLines}
            isRunningOcr={isRunningOcr}
            isFullOcrRunning={isFullOcrRunning}
            runFullOcr={runFullOcr}
            setAsJudulBab={setAsJudulBab}
            addAsTp={addAsTp}
          />
          <OcrDraftEditor
            judulBab={judulBab}
            setJudulBab={setJudulBab}
            tps={tps}
            handleUpdateTpText={handleUpdateTpText}
            handleRemoveTp={handleRemoveTp}
            handleAddTpManual={handleAddTpManual}
            handleClear={handleClear}
          />
        </div>
      </div>
    </AppModalShell>
  );
};
