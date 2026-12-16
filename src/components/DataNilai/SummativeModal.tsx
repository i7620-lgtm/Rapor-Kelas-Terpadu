import React, { useEffect, useRef, useState } from "react";
import { AutoSizingTextarea } from "./AutoSizingTextarea";
import { TPSelectionModal } from "./TPSelectionModal";
import { SummativeTableHeader } from "./SummativeTableHeader";
import { SummativeTableRow } from "./SummativeTableRow";
import { useSummativeModalLogic } from "./useSummativeModalLogic";
import { AppModalShell } from "../ui/AppModalShell";
import { useUiStore, type NavigationIntent } from "../../stores/useUiStore";

export interface SummativeModalProps {
  isOpen: boolean;
  onClose: () => void;
  modalData?: any;
  type?: string;
  item?: any;
  subject: any;
  students: any[];
  grades: any[];
  settings: any;
  objectives?: any;
  learningObjectives?: any;
  onUpdateObjectives?: any;
  onBulkUpdateGrades?: any;
  onUpdateGradeCalculation?: any;
  gradeNumber?: number;
  onSave?: (data: any) => void;
  showToast?: (message: string, type?: string) => void;
  predefinedCurriculum?: any;
  navHighlight?: {
    studentId: string;
    colIdx: number;
    intent: NavigationIntent;
    requestId: number;
  } | null;
  [key: string]: any;
}

export const SummativeModal: React.FC<SummativeModalProps> = (props) => {
  const { isOpen, onClose, settings, subject, navHighlight } = props;
  const logic = useSummativeModalLogic(props);
  const clearNavigationTarget = useUiStore((state) => state.clearNavigationTarget);

  const [activeHighlight, setActiveHighlight] = useState<{
    studentId: string;
    cellId: string;
    intent: NavigationIntent;
  } | null>(null);
  const processedNavIdRef = useRef<number | null>(null);

  const {
    isSLM,
    type,
    item,
    isWeighting,
    weights,
    qualitativeGradingMap,
    currentObjectives,
    slmName,
    setSlmName,
    localObjectives,
    isTpSelectionModalOpen,
    setIsTpSelectionModalOpen,
    localGrades,
    activeInput,
    relevantStudents,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleSave,
    handleLocalGradeChange,
    handleLocalDescriptionChange,
    handleBulkGenerateDescriptions,
    handlePaste,
    getHasMultiCellSelection,
    handleWeightChange,
    handleAddManualTp,
    handleUpdateTpText,
    handleDeleteTp,
    headerRowSpan,
    handleTpSelectionModalClose,
    predefinedCurriculum,
    availableTPsForSelection,
    gradeNumber,
  } = logic;

  useEffect(() => {
    if (!isOpen || !navHighlight) {
      setActiveHighlight(null);
      return;
    }
    if (processedNavIdRef.current === navHighlight.requestId) return;

    const rowIndex = relevantStudents.findIndex(
      (s: any) => String(s.id) === String(navHighlight.studentId),
    );
    if (rowIndex === -1) return;

    processedNavIdRef.current = navHighlight.requestId;
    const cellId = `cell-${rowIndex}-${navHighlight.colIdx}`;
    setActiveHighlight({
      studentId: String(navHighlight.studentId),
      cellId,
      intent: navHighlight.intent,
    });

    let rafId: number | null = null;
    let attempts = 0;

    const focusTarget = () => {
      const targetInput = document.getElementById(cellId) as HTMLElement | null;
      const targetRow = document.getElementById(
        `summative-row-${navHighlight.studentId}`,
      );
      if (!targetInput && !targetRow && attempts < 20) {
        attempts++;
        rafId = requestAnimationFrame(focusTarget);
        return;
      }

      handleFocusCell(rowIndex, navHighlight.colIdx);
      const scrollEl = targetInput || targetRow;
      if (scrollEl && typeof scrollEl.scrollIntoView === "function") {
        scrollEl.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "center",
        });
      }
      if (targetInput && typeof targetInput.focus === "function") {
        try {
          targetInput.focus({ preventScroll: true });
        } catch {
          targetInput.focus();
        }
      }
      clearNavigationTarget(navHighlight.requestId);
    };

    rafId = requestAnimationFrame(focusTarget);
    const timer = setTimeout(() => {
      setActiveHighlight(null);
    }, 5000);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [isOpen, navHighlight, relevantStudents, handleFocusCell, clearNavigationTarget]);

  if (!isOpen) return null;

  return (
    <>
      <TPSelectionModal
        isOpen={isTpSelectionModalOpen}
        onClose={() => setIsTpSelectionModalOpen(false)}
        onApply={handleTpSelectionModalClose}
        subject={subject}
        availableTPs={availableTPsForSelection}
        isLoading={!predefinedCurriculum}
        currentGrade={gradeNumber}
      />

      <AppModalShell
        isOpen={isOpen}
        onClose={onClose}
        zIndexClass="z-[60]"
        maxWidthClass="max-w-6xl"
        cardClassName="max-h-full"
        autoFocus={!navHighlight}
        ariaLabelledBy={!isSLM ? "summative-modal-title" : undefined}
      >
        <div className="p-2.5 sm:p-3.5 lg:p-5 border-b border-slate-200 dark:border-slate-800 flex-shrink-0 flex flex-col lg:flex-row lg:justify-between lg:items-center gap-2 lg:gap-3">
          {isSLM ? (
            <input
              type="text"
              data-modal-autofocus
              value={slmName}
              onChange={(e) => setSlmName(e.target.value)}
              placeholder="Nama Lingkup Materi"
              aria-label="Nama Lingkup Materi"
              className={`text-base sm:text-xl font-bold text-slate-800 dark:text-slate-100 border-b-2 outline-none flex-grow bg-transparent py-1 ${
                slmName && slmName.trim() !== ""
                  ? "border-green-500"
                  : "border-red-500"
              }`}
            />
          ) : (
            <h3
              id="summative-modal-title"
              className="text-base sm:text-xl font-bold text-slate-800 dark:text-slate-100"
            >
              {type === "sts"
                ? settings?.semester === "Genap"
                  ? "Input Nilai STS II"
                  : "Input Nilai STS I"
                : type === "sas"
                  ? settings?.semester === "Genap"
                    ? gradeNumber === 6
                      ? "Input Nilai US"
                      : "Input Nilai SAS II"
                    : "Input Nilai SAS I"
                  : `Input Nilai ${type.toUpperCase()}`}
            </h3>
          )}

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Batal
            </button>
            {isSLM && (
              <button
                type="button"
                onClick={handleAddManualTp}
                className="px-2.5 py-1 lg:px-3 lg:py-2 h-8 lg:h-auto text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
              >
                Ketik TP Manual
              </button>
            )}
            {isSLM && (
              <button
                type="button"
                onClick={() => setIsTpSelectionModalOpen(true)}
                className="px-2.5 py-1 lg:px-3 lg:py-2 h-8 lg:h-auto text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
              >
                Pilih TP dari Data
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="px-3 py-1 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Simpan &amp; Tutup
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          {isSLM && (
            <div className="p-2.5 sm:p-3 lg:p-4 border-b border-slate-200 dark:border-slate-800 space-y-1.5 lg:space-y-2">
              {localObjectives.map((tp: any, index: number) => (
                <div key={tp.id} className="flex items-start gap-1.5 sm:gap-2">
                  <span className="font-bold text-xs sm:text-sm text-slate-500 dark:text-slate-400 pt-1.5 lg:pt-2 tabular-nums shrink-0">
                    {`TP ${index + 1}:`}
                  </span>
                  <AutoSizingTextarea
                    value={tp.text}
                    onChange={(e) => handleUpdateTpText(tp.id, e.target.value)}
                    placeholder="Deskripsi Tujuan Pembelajaran"
                    className={`flex-grow p-1.5 lg:p-2 border rounded-md text-xs sm:text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 resize-none overflow-hidden ${
                      tp.text && tp.text.trim() !== ""
                        ? "border-green-500 ring-1 ring-green-500"
                        : "border-red-500 ring-1 ring-red-500"
                    }`}
                    rows={1}
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteTp(tp.id, index)}
                    aria-label={`Hapus TP ${index + 1}`}
                    className="text-red-500 hover:text-red-700 w-7 h-7 lg:w-auto lg:h-auto flex items-center justify-center p-1 text-xl leading-none flex-shrink-0 mt-0.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto nilai-table-container focus:outline-none">
            <table className="w-full text-sm text-left">
              <SummativeTableHeader
                isSLM={isSLM}
                isWeighting={isWeighting}
                headerRowSpan={headerRowSpan}
                getSelectionStyle={getSelectionStyle}
                handleMouseDownCell={handleMouseDownCell}
                handleMouseEnterCell={handleMouseEnterCell}
                localObjectives={localObjectives}
                type={type}
                weights={weights}
                item={item}
                handleWeightChange={handleWeightChange}
                handleBulkGenerateDescriptions={handleBulkGenerateDescriptions}
              />
              <tbody>
                {relevantStudents.map((student: any, index: number) => {
                  const studentGrade = localGrades[student.id] || {};
                  const isRowHighlighted =
                    activeHighlight?.studentId === String(student.id);
                  return (
                    <SummativeTableRow
                      key={student.id}
                      student={student}
                      index={index}
                      studentGrade={studentGrade}
                      currentObjectives={currentObjectives}
                      settings={settings}
                      subject={subject}
                      isSLM={isSLM}
                      item={item}
                      type={type}
                      qualitativeGradingMap={qualitativeGradingMap}
                      activeInput={activeInput}
                      getSelectionStyle={getSelectionStyle}
                      handleMouseDownCell={handleMouseDownCell}
                      handleMouseEnterCell={handleMouseEnterCell}
                      handleFocusCell={handleFocusCell}
                      handlePaste={handlePaste}
                      getHasMultiCellSelection={getHasMultiCellSelection}
                      handleLocalGradeChange={handleLocalGradeChange}
                      handleLocalDescriptionChange={handleLocalDescriptionChange}
                      isNavHighlighted={isRowHighlighted}
                      highlightedCellId={isRowHighlighted ? activeHighlight?.cellId || null : null}
                      navHighlightIntent={isRowHighlighted ? activeHighlight?.intent || null : null}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </AppModalShell>
    </>
  );
};
