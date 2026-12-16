import React, { useEffect, useRef, useCallback } from "react";
import { COCURRICULAR_DIMENSIONS } from "../../constants";
import {
  computeCursorInsertResult,
  isEditableTextControlElement,
  resolvePasteIntent,
  restoreInputCaretPosition,
} from "../../utils/clipboard";
import { useGridSelection } from "../../hooks/useGridSelection";
import { useTableVirtualizer } from "../../hooks/useTableVirtualizer";
import { useTableUndoRedo } from "../../hooks/useTableUndoRedo";
import { useStudentsStore } from "../../stores/useStudentsStore";
import { useSettingsStore } from "../../stores/useSettingsStore";
import { useCocurricularStore } from "../../stores/useCocurricularStore";
import { useTableHistoryStore } from "../../stores/useTableHistoryStore";

export const useDataKokurikulerPageLogic = (props: any) => {
  const storeStudents = useStudentsStore((state) => state.students);
  const storeSettings = useSettingsStore((state) => state.settings);
  const storeCocurricularData = useCocurricularStore((state) => state.cocurricularData);

  const students = props.students || storeStudents;
  const settings = props.settings || storeSettings;
  const cocurricularData = props.cocurricularData || storeCocurricularData;
  const showToast = props.showToast;

  const onUpdateCocurricularData = props.onUpdateCocurricularData || ((sid: string, did: string, val: any) => {
    useCocurricularStore.getState().updateCocurricularData(sid, did, val);
  });

  const onBulkUpdateCocurricularData = useCallback(
    (nextData: Record<string, any>) => {
      if (props.onBulkUpdateCocurricularData) {
        props.onBulkUpdateCocurricularData(nextData);
      } else {
        useCocurricularStore.getState().setCocurricularData(nextData);
      }
    },
    [props],
  );

  const onSettingsChange = props.onSettingsChange || ((e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    useSettingsStore.getState().updateSettingValue(name, value);
  });

  const dimensionField = "dimensionRatings";
  const tableContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    handleUndo,
    handleRedo,
  } = useTableUndoRedo<Record<string, any>>({
    scope: "kokurikuler",
    tableContainerRef,
    onApplySnapshot: onBulkUpdateCocurricularData,
    showToast,
    disabled: students.length === 0,
  });

  const [showIncompleteHighlight, setShowIncompleteHighlight] = React.useState(true);
  const [showBelowKkmHighlight, setShowBelowKkmHighlight] = React.useState(true);

  const stats = React.useMemo(() => {
    let incompleteCount = 0;
    let belowKkmCount = 0;
    let filledCount = 0;
    const totalCells = students.length * COCURRICULAR_DIMENSIONS.length;

    students.forEach((student: any) => {
      const studentRatings = cocurricularData[student.id]?.[dimensionField] || {};
      COCURRICULAR_DIMENSIONS.forEach((dim) => {
        const val = studentRatings[dim.id];
        if (val === "BB") {
          belowKkmCount++;
          filledCount++;
        } else if (val && val !== "-" && val !== "") {
          filledCount++;
        } else {
          incompleteCount++;
        }
      });
    });

    return { incompleteCount, belowKkmCount, filledCount, totalCells };
  }, [students, cocurricularData, dimensionField]);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const getKokurikulerRowKey = useCallback(
    (idx: number) => students[idx]?.id ?? idx,
    [students],
  );

  const {
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    measureRow,
    scrollToIndex,
  } = useTableVirtualizer({
    count: students.length,
    scrollContainerRef,
    estimateRowHeight: 60,
    overscan: 8,
    getItemKey: getKokurikulerRowKey,
  });

  const commitBatchMutation = (
    nextData: Record<string, any>,
    changes: Array<{ studentId: string; dimensionId: string; value: any }>,
    label: string,
    before: Record<string, any>,
  ) => {
    if (props.onUpdateCocurricularData && !props.onBulkUpdateCocurricularData) {
      changes.forEach((ch) =>
        props.onUpdateCocurricularData(ch.studentId, ch.dimensionId, ch.value),
      );
    } else {
      onBulkUpdateCocurricularData(nextData);
    }
    useTableHistoryStore
      .getState()
      .recordHistory("kokurikuler", label, before, nextData);
  };

  const onGridPasteRef = useRef<((e: ClipboardEvent, anchor: { r: number; c: number }) => void) | null>(null);

  const {
    isSelecting,
    setIsSelecting,
    getSelectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell
  } = useGridSelection({
    rowsCount: students.length,
    colsCount: COCURRICULAR_DIMENSIONS.length,
    minColIndex: -2,
    containerClass: "cocurricular-table-container",
    onEnsureRowVisible: scrollToIndex,
    onGridPaste: (e, anchor) => onGridPasteRef.current?.(e, anchor),
    onDeleteSelection: (bounds) => {
      const before = cocurricularData;
      const nextData: Record<string, any> = { ...before };
      const clonedStudents = new Set<string>();
      const changes: Array<{ studentId: string; dimensionId: string; value: any }> = [];
      let updatedCount = 0;

      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        for (let c = bounds.minC; c <= bounds.maxC; c++) {
          if (r >= 0 && c >= 0) {
            const student = students[r];
            const dim = COCURRICULAR_DIMENSIONS[c];
            if (student && dim) {
              const currentVal = before[student.id]?.[dimensionField]?.[dim.id];
              if (currentVal !== null && currentVal !== undefined && currentVal !== "") {
                if (!clonedStudents.has(student.id)) {
                  clonedStudents.add(student.id);
                  nextData[student.id] = {
                    ...(nextData[student.id] || {}),
                    [dimensionField]: {
                      ...(nextData[student.id]?.[dimensionField] || {}),
                    },
                  };
                }
                nextData[student.id][dimensionField][dim.id] = null;
                changes.push({ studentId: student.id, dimensionId: dim.id, value: null });
                updatedCount++;
              }
            }
          }
        }
      }
      if (updatedCount > 0) {
        commitBatchMutation(
          nextData,
          changes,
          `Hapus ${updatedCount} nilai kokurikuler`,
          before,
        );
        if (showToast) {
          showToast(`${updatedCount} data berhasil dihapus.`, "success");
        }
      }
    }
  });

  useEffect(() => {
    const handleCopyGlobal = (e: ClipboardEvent) => {
      const bounds = getSelectionBounds();
      if (!bounds) return;

      if (bounds.minR === bounds.maxR && bounds.minC === bounds.maxC) {
        if (
          document.activeElement &&
          (document.activeElement.tagName === "INPUT" ||
            document.activeElement.tagName === "TEXTAREA")
        ) {
          return;
        }
      }

      let tsv = "";
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        let rowData = [];
        for (let c = bounds.minC; c <= bounds.maxC; c++) {
          if (r === -1) {
            if (c === -2) rowData.push("No");
            else if (c === -1) rowData.push("Nama Siswa");
            else rowData.push(COCURRICULAR_DIMENSIONS[c]?.label || "");
          } else {
            const student = students[r];
            if (student) {
              if (c === -2) {
                rowData.push(r + 1);
              } else if (c === -1) {
                rowData.push(student.namaLengkap);
              } else {
                const dim = COCURRICULAR_DIMENSIONS[c];
                const val =
                  cocurricularData[student.id]?.[dimensionField]?.[dim.id] ||
                  "";
                rowData.push(val);
              }
            }
          }
        }
        tsv += rowData.join("\t") + "\n";
      }

      if (tsv) {
        e.preventDefault();
        e.clipboardData?.setData("text/plain", tsv.trimEnd());
        if (showToast) {
          showToast("Berhasil disalin ke clipboard", "success");
        }
      }
    };

    document.addEventListener("copy", handleCopyGlobal);
    return () => document.removeEventListener("copy", handleCopyGlobal);
  }, [getSelectionBounds, students, cocurricularData, dimensionField, showToast]);

  const handleRatingChange = (studentId: string, dimensionId: string, value: string) => {
    const normalizedVal = value === "" ? null : value.toUpperCase();
    const before = cocurricularData;
    const after: Record<string, any> = {
      ...before,
      [studentId]: {
        ...(before[studentId] || {}),
        [dimensionField]: {
          ...(before[studentId]?.[dimensionField] || {}),
          [dimensionId]: normalizedVal,
        },
      },
    };
    onUpdateCocurricularData(studentId, dimensionId, normalizedVal);
    useTableHistoryStore
      .getState()
      .recordHistory(
        "kokurikuler",
        "Ubah nilai kokurikuler",
        before,
        after,
        `kokurikuler:${studentId}:${dimensionId}`,
      );
  };

  const handlePaste = async (e: any, startStudentId: string, startDimensionId: string) => {
    const rawTarget = (e?.currentTarget || e?.target) as HTMLElement | null;
    const targetEl = isEditableTextControlElement(rawTarget) ? rawTarget : null;
    const selStart = targetEl ? targetEl.selectionStart : null;
    const selEnd = targetEl ? targetEl.selectionEnd : null;
    const currentVal = targetEl ? targetEl.value : "";

    if (e?.preventDefault) {
      e.preventDefault();
    }

    const bounds = getSelectionBounds();
    const hasMultiCellSelection = Boolean(bounds && (bounds.maxR > bounds.minR || bounds.maxC > bounds.minC));
    const intent = await resolvePasteIntent(e, {
      hasMultiCellSelection,
      allowSemicolonGridSplit: true,
      allowWhitespaceNumericGridSplit: false,
      activeElement: targetEl,
    });

    const spaceParts = intent.text.trim().split(/\s+/);
    const isSpaceSeparatedRatingList =
      spaceParts.length > 1 &&
      spaceParts.every((part) => {
        const clean = part.toUpperCase().trim();
        return clean === "" || clean === "-" || ["SB", "BSH", "MB", "BB"].includes(clean);
      });

    if (intent.mode === "cursor" && !isSpaceSeparatedRatingList && targetEl) {
      const { nextValue, nextCaret } = computeCursorInsertResult(
        currentVal,
        selStart,
        selEnd,
        intent.text,
      );
      handleRatingChange(startStudentId, startDimensionId, nextValue);
      restoreInputCaretPosition(targetEl, nextCaret);
      return;
    }

    const pasteData = intent.text;
    if (!pasteData) return;

    let rows = pasteData.split(/\r\n|\n|\r/);
    if (rows.length > 0 && rows[rows.length - 1] === "") {
      rows.pop();
    }

    if (rows.length === 0) return;

    const studentIndex = students.findIndex((s: any) => s.id === startStudentId);
    const dimensionIndex = COCURRICULAR_DIMENSIONS.findIndex(
      (d) => d.id === startDimensionId,
    );

    if (studentIndex === -1 || dimensionIndex === -1) return;

    const before = cocurricularData;
    const nextData: Record<string, any> = { ...before };
    const clonedStudents = new Set<string>();
    const changes: Array<{ studentId: string; dimensionId: string; value: any }> = [];
    let updatedCount = 0;

    rows.forEach((row, rIndex) => {
      const currentStudentIndex = studentIndex + rIndex;
      if (currentStudentIndex >= students.length) return;
      const student = students[currentStudentIndex];

      let columns = row.split("\t");
      if (!row.includes("\t") && row.includes(";")) {
        columns = row.split(";");
      } else if (!row.includes("\t") && !row.includes(";")) {
        const spaceParts = row.trim().split(/\s+/);
        if (spaceParts.length > 1) {
          const isProbablySpaceSeparated = spaceParts.every((part) => {
            const clean = part.toUpperCase().trim();
            return (
              clean === "" ||
              clean === "-" ||
              ["SB", "BSH", "MB", "BB"].includes(clean)
            );
          });
          if (isProbablySpaceSeparated) {
            columns = spaceParts;
          }
        }
      }
      if (
        columns.length > 0 &&
        columns[0].trim().toLowerCase() === student.namaLengkap.toLowerCase()
      ) {
        columns = columns.slice(1);
      }

      columns.forEach((val, cIndex) => {
        const currentDimIndex = dimensionIndex + cIndex;
        if (currentDimIndex >= COCURRICULAR_DIMENSIONS.length) return;
        const dim = COCURRICULAR_DIMENSIONS[currentDimIndex];

        let cleanVal = val.trim();
        const upperVal = cleanVal.toUpperCase();
        if (["BB", "MB", "BSH", "SB", "-"].includes(upperVal)) {
          cleanVal = upperVal;
        }

        const finalVal = cleanVal === "" ? null : cleanVal;

        if (!clonedStudents.has(student.id)) {
          clonedStudents.add(student.id);
          nextData[student.id] = {
            ...(nextData[student.id] || {}),
            [dimensionField]: {
              ...(nextData[student.id]?.[dimensionField] || {}),
            },
          };
        }
        nextData[student.id][dimensionField][dim.id] = finalVal;
        changes.push({ studentId: student.id, dimensionId: dim.id, value: finalVal });
        updatedCount++;
      });
    });

    if (updatedCount > 0) {
      commitBatchMutation(
        nextData,
        changes,
        `Tempel ${updatedCount} nilai kokurikuler`,
        before,
      );
      if (showToast) {
        showToast(`${updatedCount} nilai berhasil ditempel.`, "success");
      }
    }
  };

  onGridPasteRef.current = (e, anchor) => {
    const student = students[anchor.r];
    const dim = COCURRICULAR_DIMENSIONS[anchor.c];
    if (!student || !dim) return;
    handlePaste(e, student.id, dim.id);
  };

  const handleSetAllRatings = (dimensionId: string, rating: string) => {
    if (students.length === 0) return;
    const before = cocurricularData;
    const nextData: Record<string, any> = { ...before };
    const changes: Array<{ studentId: string; dimensionId: string; value: any }> = [];

    students.forEach((student: any) => {
      nextData[student.id] = {
        ...(nextData[student.id] || {}),
        [dimensionField]: {
          ...(nextData[student.id]?.[dimensionField] || {}),
          [dimensionId]: rating,
        },
      };
      changes.push({ studentId: student.id, dimensionId, value: rating });
    });

    commitBatchMutation(
      nextData,
      changes,
      `Terapkan ${rating} ke semua siswa`,
      before,
    );

    if (showToast) {
      showToast(
        `Nilai ${rating} diterapkan ke semua siswa untuk dimensi ini.`,
        "success",
      );
    }
  };

  return {
    students,
    settings,
    cocurricularData,
    dimensionField,
    isSelecting,
    setIsSelecting,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleRatingChange,
    handlePaste,
    handleSetAllRatings,
    onSettingsChange,
    showIncompleteHighlight,
    setShowIncompleteHighlight,
    showBelowKkmHighlight,
    setShowBelowKkmHighlight,
    stats,
    tableContainerRef,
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
  };
};
