import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useGridSelection } from "../../hooks/useGridSelection";
import { useTableVirtualizer } from "../../hooks/useTableVirtualizer";
import {
  buildCanonicalDisplaySubjects,
  computeCompetitionRanksWithTies,
  resolveStudentDisplayGrades,
} from "../../utils/nilaiHelpers";

export const useNilaiKeseluruhanLogic = ({
  students,
  grades,
  subjects,
  predikats: propPredikats,
  settings,
  showToast,
}) => {
  const predikats = propPredikats || settings?.predikats;
  const [sortBy, setSortBy] = useState("no");
  const [showIncompleteHighlight, setShowIncompleteHighlight] = useState(true);
  const [showBelowKkmHighlight, setShowBelowKkmHighlight] = useState(true);
  const [showMaxHighlight, setShowMaxHighlight] = useState(true);
  const [showMinHighlight, setShowMinHighlight] = useState(true);
  const [showTiedRankHighlight, setShowTiedRankHighlight] = useState(true);
  const activeSubjects = useMemo(
    () => subjects.filter((s) => s.active),
    [subjects],
  );

  const displaySubjects = useMemo(
    () => buildCanonicalDisplaySubjects(activeSubjects),
    [activeSubjects],
  );

  const processedData = useMemo(() => {
    const predicateCValue = parseInt(predikats?.c, 10);
    const gradeMap = new Map<string, any>();
    (grades || []).forEach((g) => {
      if (g?.studentId) gradeMap.set(String(g.studentId), g);
    });

    const dataWithCalculations = students.map((student, index) => {
      const studentGrades = gradeMap.get(String(student.id)) || {
        studentId: student.id,
        detailedGrades: {},
        finalGrades: {},
      };

      let hasFailingGrade = false;
      let hasMissingGrade = false;
      
      const studentReligionLower = String(student.agama || "")
        .trim()
        .toLowerCase();

      const relevantSubjectsForCheck = activeSubjects.filter((subject) => {
        const subjectFullNameLower = subject.fullName.toLowerCase();

        // Handle Kepercayaan explicitly
        if (
          subject.id === "PAKTTMYME" ||
          subjectFullNameLower.includes("kepercayaan terhadap tuhan")
        ) {
          return studentReligionLower === "kepercayaan";
        }

        if (subjectFullNameLower.startsWith("pendidikan agama")) {
          if (!studentReligionLower) return false;

          const religionMatch = subjectFullNameLower.match(/\(([^)]+)\)/);
          if (religionMatch) {
            return (
              religionMatch[1].trim().toLowerCase() === studentReligionLower
            );
          }
          return false;
        }
        return true;
      });

      for (const subject of relevantSubjectsForCheck) {
        const grade = studentGrades.finalGrades?.[subject.id];
        if (
          grade === undefined ||
          grade === null ||
          grade === ""
        ) {
          hasMissingGrade = true;
        } else if (
          !isNaN(predicateCValue) &&
          typeof grade === "number" &&
          grade < predicateCValue
        ) {
          hasFailingGrade = true;
        }
      }

      const resolved = resolveStudentDisplayGrades(
        student,
        studentGrades.finalGrades,
        activeSubjects,
        displaySubjects,
      );

      return {
        ...student,
        no: index + 1,
        grades: resolved.grades,
        total: resolved.total,
        average: resolved.average,
        hasFailingGrade,
        hasMissingGrade,
      };
    });

    const dataWithRanks = computeCompetitionRanksWithTies(dataWithCalculations, {
      tieBreakerMode: settings?.tieBreakerMode || "none",
      subjectIds: displaySubjects.map((s) => s.id),
    });

    if (sortBy === "rank") {
      return [...dataWithRanks].sort((a, b) => a.rank - b.rank || a.no - b.no);
    }
    return [...dataWithRanks].sort((a, b) => a.no - b.no);
  }, [students, grades, sortBy, activeSubjects, displaySubjects, predikats, settings]);

  const subjectStats = useMemo(() => {
    const stats = {};
    for (const subject of displaySubjects) {
      const validGrades = processedData
        .map((d) => d.grades[subject.id])
        .filter((g) => g !== undefined && g !== null && g !== "" && !isNaN(g))
        .map((g) => (typeof g === "string" ? parseFloat(g) : g));

      if (validGrades.length > 0) {
        const maxVal = Math.max(...validGrades);
        const minVal = Math.min(...validGrades);
        stats[subject.id] = {
          maxVal,
          minVal,
          hasMultipleValues: maxVal !== minVal,
        };
      } else {
        stats[subject.id] = {
          maxVal: null,
          minVal: null,
          hasMultipleValues: false,
        };
      }
    }
    return stats;
  }, [processedData, displaySubjects]);

  const colsCount = 2 + displaySubjects.length + 2;
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const getKeseluruhanRowKey = useCallback(
    (idx: number) => processedData[idx]?.id ?? idx,
    [processedData],
  );

  const {
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    measureRow,
    scrollToIndex,
  } = useTableVirtualizer({
    count: processedData.length,
    scrollContainerRef,
    estimateRowHeight: 48,
    overscan: 8,
    getItemKey: getKeseluruhanRowKey,
  });

  const {
    getSelectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell
  } = useGridSelection({
    rowsCount: processedData.length,
    colsCount: colsCount,
    containerClass: "keseluruhan-table-container",
    onEnsureRowVisible: scrollToIndex,
  });

  useEffect(() => {
    const handleCopyGlobal = (e) => {
      const bounds = getSelectionBounds();
      if (!bounds) return;

      if (bounds.minR === bounds.maxR && bounds.minC === bounds.maxC) {
        if (
          document.activeElement &&
          (document.activeElement.tagName === "INPUT" ||
            document.activeElement.tagName === "TEXTAREA" ||
            document.activeElement.tagName === "SELECT")
        ) {
          return;
        }
      }

      const isGridActive =
        document.activeElement?.tagName === "BODY" ||
        document.querySelector(".keseluruhan-table-container")?.contains(document.activeElement);
      if (!isGridActive) return;

      let tsv = "";
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        if (r < 0 || r >= processedData.length) continue;
        const row = processedData[r];
        let rowData = [];

        for (let c = bounds.minC; c <= bounds.maxC; c++) {
          if (c < 0 || c >= colsCount) continue;

          if (c === 0) {
            rowData.push(sortBy === "rank" ? row.rank : row.no);
          } else if (c === 1) {
            rowData.push(row.namaLengkap);
          } else if (c >= 2 && c < 2 + displaySubjects.length) {
            const subjectId = displaySubjects[c - 2].id;
            const grade = row.grades[subjectId];
            rowData.push(grade !== null && grade !== undefined && grade !== "" ? grade : "-");
          } else if (c === 2 + displaySubjects.length) {
            rowData.push(row.total);
          } else if (c === 2 + displaySubjects.length + 1) {
            rowData.push(row.average);
          }
        }
        tsv += rowData.join("\t") + "\n";
      }

      if (tsv) {
        e.preventDefault();
        e.clipboardData.setData("text/plain", tsv.trimEnd());
        if (showToast) {
          showToast("Berhasil disalin ke clipboard", "success");
        }
      }
    };

    document.addEventListener("copy", handleCopyGlobal);
    return () => document.removeEventListener("copy", handleCopyGlobal);
  }, [getSelectionBounds, processedData, displaySubjects, sortBy, colsCount, showToast]);

  return {
    predikats,
    sortBy,
    setSortBy,
    showIncompleteHighlight,
    setShowIncompleteHighlight,
    showBelowKkmHighlight,
    setShowBelowKkmHighlight,
    showMaxHighlight,
    setShowMaxHighlight,
    showMinHighlight,
    setShowMinHighlight,
    showTiedRankHighlight,
    setShowTiedRankHighlight,
    displaySubjects,
    processedData,
    subjectStats,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    scrollContainerRef,
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    measureRow,
    scrollToIndex,
  };
};
