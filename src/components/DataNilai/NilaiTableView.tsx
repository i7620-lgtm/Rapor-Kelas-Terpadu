import React, { useCallback } from "react";
import { GradeSettingsModal } from "./GradeSettingsModal";
import { ManageSlmModal } from "./ManageSlmModal";
import { NilaiTableHeader } from "./NilaiTableHeader";
import { NilaiTableRow } from "./NilaiTableRow";
import { NilaiTableToolbar } from "./NilaiTableToolbar";
import { NilaiTableTooltip } from "./NilaiTableTooltip";
import { useNilaiTableViewLogic } from "./useNilaiTableViewLogic";
import { useTableNavigationHighlight } from "../../hooks/useNavigationHighlight";
import { getNumericValue } from "../../utils/nilaiHelpers";

export interface NilaiTableViewProps {
  subject: any;
  students: any[];
  grades: any[];
  settings: any;
  learningObjectives: any;
  onUpdateLearningObjectives: (gradeKey: string, subjectKey: string, list: any[]) => void;
  onBulkUpdateGrades: (updates: any[]) => void;
  onUpdateGradeCalculation: (subjectId: string, config: any) => void;
  onUpdatePredikats: (predikats: any) => void;
  onUpdateSlmVisibility?: (subjectId: string, activeIds: string[]) => void;
  mode: "kualitatif" | "kuantitatif";
  showToast?: (message: string, type?: string) => void;
  onUpdateDisplayMode?: (mode: string) => void;
  predefinedCurriculum?: any;
  subjects?: any[];
}

const TableHeadContent = () => (
  <thead className="text-xs text-slate-700 uppercase bg-slate-100 sticky top-0 z-30" />
);

export const NilaiTableView: React.FC<NilaiTableViewProps> = (props) => {
  const {
    subject,
    students,
    grades,
    settings,
    learningObjectives,
    onUpdateLearningObjectives,
    onBulkUpdateGrades,
    onUpdateGradeCalculation,
    mode,
    showToast,
    onUpdateDisplayMode,
    predefinedCurriculum,
  } = props;

  const logic = useNilaiTableViewLogic(props);

  const {
    isManageSlmModalOpen,
    setIsManageSlmModalOpen,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    tooltip,
    isCapaianPinned,
    handleToggleCapaianPinned,
    tableContainerRef,
    gradeNumber,
    slmTextRefs,
    isWeighting,
    weights,
    objectivesForSubject,
    allSlms,
    activeSlmIds,
    relevantStudents,
    slmHeaders,
    tpHeaders,
    columnKeys,
    selectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleSaveSlmSettings,
    handleSingleGradeChange,
    handleDescriptionChange,
    handleBulkGenerateDescriptions,
    handleAutoRegression,
    handleAutoRegressionNonTP,
    handleWeightChange,
    handlePaste,
    getHasMultiCellSelection,
    showTooltip,
    hideTooltip,
    headerRowSpan,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    handleUndo,
    handleRedo,
    scrollContainerRef,
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    measureRow,
    scrollToIndex,
  } = logic;

  const getRowId = useCallback((student: any) => String(student.id), []);
  const resolveTargetControl = useCallback(
    (student: any, rowIndex: number, target: any) => {
      const studentDetailed = grades.find(
        (g: any) => String(g.studentId) === String(student.id)
      )?.detailedGrades?.[subject.id];
      const slmScoresMap = new Map<string, any[]>();
      if (Array.isArray(studentDetailed?.slm)) {
        studentDetailed.slm.forEach((s: any) => {
          if (s?.id) slmScoresMap.set(s.id, s.scores || []);
        });
      }

      const candidateValues: Array<{ colIdx: number; value: any }> = tpHeaders.map(
        (h: any, idx: number) => ({
          colIdx: idx,
          value: slmScoresMap.get(h.slmId)?.[h.tpIndex] ?? null,
        })
      );
      candidateValues.push({ colIdx: tpHeaders.length, value: studentDetailed?.sts ?? null });
      candidateValues.push({ colIdx: tpHeaders.length + 1, value: studentDetailed?.sas ?? null });

      let targetColIdx = 0;
      if (target?.intent === "below_kkm") {
        const kkmVal = parseInt(settings?.predikats?.c, 10);
        let lowestScore = Infinity;
        let lowestCol = -1;
        let firstBelowKkmCol = -1;
        for (const item of candidateValues) {
          const num = getNumericValue(item.value, settings?.qualitativeGradingMap);
          if (num !== null && Number.isFinite(num)) {
            if (!isNaN(kkmVal) && num < kkmVal && firstBelowKkmCol === -1) {
              firstBelowKkmCol = item.colIdx;
            }
            if (num < lowestScore) {
              lowestScore = num;
              lowestCol = item.colIdx;
            }
          }
        }
        targetColIdx =
          firstBelowKkmCol !== -1 ? firstBelowKkmCol : lowestCol !== -1 ? lowestCol : 0;
      } else {
        const missingItem = candidateValues.find(
          (item) => item.value === undefined || item.value === null || item.value === ""
        );
        targetColIdx = missingItem ? missingItem.colIdx : 0;
      }

      return {
        elementId: `nilai-cell-${rowIndex}-${targetColIdx}`,
        fallbackElementId: `nilai-cell-${rowIndex}--1`,
        cellRow: rowIndex,
        cellCol: targetColIdx,
        focusGridCell: true,
      };
    },
    [grades, subject.id, tpHeaders, settings]
  );

  const { highlightedStudentId, highlightedCellId, highlightedIntent } =
    useTableNavigationHighlight({
      page: "DATA_NILAI",
      subjectId: subject.id,
      rows: relevantStudents,
      getRowId,
      scrollToIndex,
      resolveTargetControl,
      onFocusCell: handleFocusCell,
    });

  return (
    <div
      ref={tableContainerRef}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm flex flex-col sticky top-0 z-20 max-h-[calc(100dvh-7.25rem)] sm:max-h-[calc(100dvh-7.5rem)] lg:max-h-[calc(100dvh-9.5rem)] overflow-hidden relative"
    >
      {isManageSlmModalOpen && (
        <ManageSlmModal
          isOpen={isManageSlmModalOpen}
          onClose={() => setIsManageSlmModalOpen(false)}
          onSave={{ onSaveSlmSettings: handleSaveSlmSettings, settings }}
          subject={subject}
          students={students}
          grades={grades}
          learningObjectives={learningObjectives}
          onUpdateLearningObjectives={onUpdateLearningObjectives}
          onBulkUpdateGrades={onBulkUpdateGrades}
          allSlms={allSlms}
          initialActiveIds={activeSlmIds}
          showToast={showToast}
          gradeNumber={gradeNumber}
          predefinedCurriculum={predefinedCurriculum}
        />
      )}
      <GradeSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        subject={subject}
        settings={settings}
        onUpdatePredikats={props.onUpdatePredikats}
        onUpdateGradeCalculation={onUpdateGradeCalculation}
        onUpdateDisplayMode={onUpdateDisplayMode}
      />
      <NilaiTableTooltip
        visible={tooltip.visible}
        content={tooltip.content}
        x={tooltip.x}
        y={tooltip.y}
      />
      <NilaiTableToolbar
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenManageSlm={() => setIsManageSlmModalOpen(true)}
        canUndo={canUndo}
        canRedo={canRedo}
        undoLabel={undoLabel}
        redoLabel={redoLabel}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-auto mapel-table-container nilai-table-container focus:outline-none"
      >
        {relevantStudents.length > 0 ? (
          <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400 border-separate border-spacing-0">
            <thead className="text-xs text-slate-700 dark:text-slate-200 uppercase bg-slate-100 dark:bg-slate-800 shadow-sm sticky top-0 z-30">
              <NilaiTableHeader
                headerRowSpan={headerRowSpan}
                getSelectionStyle={getSelectionStyle}
                handleMouseDownCell={handleMouseDownCell}
                handleMouseEnterCell={handleMouseEnterCell}
                slmHeaders={slmHeaders}
                tpHeaders={tpHeaders}
                isWeighting={isWeighting}
                settings={settings}
                weights={weights}
                handleWeightChange={handleWeightChange}
                handleAutoRegression={handleAutoRegression}
                handleAutoRegressionNonTP={handleAutoRegressionNonTP}
                showTooltip={showTooltip}
                hideTooltip={hideTooltip}
                slmTextRefs={slmTextRefs}
                isCapaianPinned={isCapaianPinned}
                handleToggleCapaianPinned={handleToggleCapaianPinned}
                handleBulkGenerateDescriptions={handleBulkGenerateDescriptions}
                gradeNumber={gradeNumber}
              />
            </thead>
            <tbody
              onMouseDown={(e) => {
                if (e.button !== 0) return;
                const targetEl = e.target as HTMLElement;
                const td = targetEl.closest("td");
                if (!td || !td.id) return;
                const targetTagName = targetEl.tagName;
                if (
                  targetTagName === "INPUT" ||
                  targetTagName === "TEXTAREA" ||
                  targetTagName === "SELECT"
                )
                  return;

                const match = td.id.match(/^nilai-cell-(\d+)-(.+)$/);
                if (match) {
                  const rowIndex = parseInt(match[1], 10);
                  const colIdx = Number(match[2]);
                  if (!Number.isNaN(colIdx)) {
                    handleMouseDownCell(e, rowIndex, colIdx, "nilai-cell");
                  }
                }
              }}
              onMouseOver={(e) => {
                const td = (e.target as HTMLElement).closest("td");
                if (!td || !td.id) return;
                const match = td.id.match(/^nilai-cell-(\d+)-(.+)$/);
                if (match) {
                  const rowIndex = parseInt(match[1], 10);
                  const colIdx = Number(match[2]);
                  if (!Number.isNaN(colIdx)) {
                    handleMouseEnterCell(rowIndex, colIdx);
                  }
                }
              }}
            >
              {topSpacerHeight > 0 && (
                <tr key="__top-spacer__" aria-hidden={true} className="pointer-events-none">
                  <td
                    colSpan={tpHeaders.length + 6}
                    style={{ height: `${topSpacerHeight}px`, padding: 0, border: 0 }}
                  />
                </tr>
              )}
              {relevantStudents.slice(startIndex, endIndex + 1).map((student, sliceIdx) => {
                const index = startIndex + sliceIdx;
                return (
                  <NilaiTableRow
                    key={student.id}
                    student={student}
                    index={index}
                    subject={subject}
                    objectivesForSubject={objectivesForSubject}
                    settings={settings}
                    activeSlmIds={activeSlmIds}
                    tpHeaders={tpHeaders}
                    selectionBounds={selectionBounds}
                    getSelectionStyle={getSelectionStyle}
                    handleMouseDownCell={handleMouseDownCell}
                    handleMouseEnterCell={handleMouseEnterCell}
                    handleSingleGradeChange={handleSingleGradeChange}
                    handleFocusCell={handleFocusCell}
                    handlePaste={handlePaste}
                    getHasMultiCellSelection={getHasMultiCellSelection}
                    handleDescriptionChange={handleDescriptionChange}
                    isCapaianPinned={isCapaianPinned}
                    mode={mode}
                    onRowRef={measureRow}
                    isNavHighlighted={highlightedStudentId === String(student.id)}
                    highlightedCellId={
                      highlightedStudentId === String(student.id) ? highlightedCellId : null
                    }
                    navHighlightIntent={
                      highlightedStudentId === String(student.id) ? highlightedIntent : null
                    }
                  />
                );
              })}
              {bottomSpacerHeight > 0 && (
                <tr key="__bottom-spacer__" aria-hidden={true} className="pointer-events-none">
                  <td
                    colSpan={tpHeaders.length + 6}
                    style={{ height: `${bottomSpacerHeight}px`, padding: 0, border: 0 }}
                  />
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left text-slate-500 border-separate border-spacing-0">
            <TableHeadContent />
            <tbody>
              <tr>
                <td
                  colSpan={columnKeys.length + (isCapaianPinned ? 2 : 1) + 2}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  Tidak ada data siswa
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
