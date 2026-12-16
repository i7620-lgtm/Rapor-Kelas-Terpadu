import { useEffect, useRef, useCallback } from "react";
import { useGridSelection } from '../../hooks/useGridSelection';
import { useTableVirtualizer } from '../../hooks/useTableVirtualizer';
import { useTableUndoRedo } from '../../hooks/useTableUndoRedo';
import {
  computeCursorInsertResult,
  isEditableTextControlElement,
  resolvePasteIntent,
  restoreInputCaretPosition,
} from "../../utils/clipboard";
import { useStudentsStore } from "../../stores/useStudentsStore";
import { useNotesStore } from "../../stores/useNotesStore";
import { useNilaiStore } from "../../stores/useNilaiStore";
import { useSettingsStore } from "../../stores/useSettingsStore";
import { useTableHistoryStore } from "../../stores/useTableHistoryStore";
import {
  buildCanonicalDisplaySubjects,
  computeCompetitionRanksWithTies,
  resolveStudentDisplayGrades,
} from "../../utils/nilaiHelpers";

export const useCatatanWaliKelasPageLogic = (props: any) => {
  const storeStudents = useStudentsStore((state) => state.students);
  const storeNotes = useNotesStore((state) => state.notes);
  const storeGrades = useNilaiStore((state) => state.grades);
  const storeSubjects = useSettingsStore((state) => state.subjects);
  const storeSettings = useSettingsStore((state) => state.settings);

  const students = props.students || storeStudents;
  const notes = props.notes || storeNotes;
  const grades = props.grades || storeGrades;
  const subjects = props.subjects || storeSubjects;
  const settings = props.settings || storeSettings;
  const showToast = props.showToast;

  const onUpdateNote = props.onUpdateNote || ((sid: string, note: string) => {
    useNotesStore.getState().updateNote(sid, note);
  });

  const onBulkUpdateNotes = useCallback(
    (nextNotes: Record<string, string>) => {
      if (props.onBulkUpdateNotes) {
        props.onBulkUpdateNotes(nextNotes);
      } else {
        useNotesStore.getState().setNotes(nextNotes);
      }
    },
    [props],
  );

  const tableContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    handleUndo,
    handleRedo,
  } = useTableUndoRedo<Record<string, string>>({
    scope: "catatan",
    tableContainerRef,
    onApplySnapshot: onBulkUpdateNotes,
    showToast,
    disabled: students.length === 0,
  });

  const getNoteKey = (studentId: string) => studentId;

  const handleGenerateNote = (student: any) => {
    const nickname =
      student.namaPanggilan || (student.namaLengkap || "").split(" ")[0];
    const activeSubjects = subjects.filter((s: any) => s.active);

    // --- STEP 1: Calculate Rank for the current student (honoring tie-breaker rules) ---
    const canonicalSubjects = buildCanonicalDisplaySubjects(activeSubjects);
    const studentItems = students.map((s: any) => {
      const sGradeData = grades.find((g: any) => g.studentId === s.id);
      const resolved = resolveStudentDisplayGrades(
        s,
        sGradeData?.finalGrades,
        activeSubjects,
        canonicalSubjects,
      );
      return {
        id: s.id,
        grades: resolved.grades,
        total: resolved.total,
      };
    });

    const rankedStudents = computeCompetitionRanksWithTies(studentItems, {
      tieBreakerMode: settings?.tieBreakerMode || "none",
      subjectIds: canonicalSubjects.map((c) => c.id),
    });

    const rankEntry = rankedStudents.find((s) => s.id === student.id);
    const rank = rankEntry ? rankEntry.rank : 1;

    // --- STEP 2: Find Highest Grade(s) & Subject Names ---
    const studentGradeData = grades.find((g) => g.studentId === student.id);
    const finalGrades = studentGradeData ? studentGradeData.finalGrades : {};

    let maxScore = -1;
    // Find max
    activeSubjects.forEach((s: any) => {
      const grade = finalGrades[s.id];
      if (typeof grade === "number" && grade > maxScore) {
        maxScore = grade;
      }
    });

    let subjectsString = "";

    if (maxScore > 0) {
      const topSubjects = activeSubjects.filter(
        (s: any) => finalGrades[s.id] === maxScore,
      );

      // Format subject names
      const subjectNames = topSubjects.map((s: any) => {
        const name = s.fullName;
        const id = s.id;

        if (id === "PJOK") return "PJOK";
        if (id === "IPAS") return "IPAS";

        if (name.startsWith("Pendidikan Agama")) {
          const match = name.match(/\(([^)]+)\)/);
          if (match) return `Agama ${match[1]}`;
          return "Pendidikan Agama";
        }

        if (name.startsWith("Muatan Lokal")) {
          const match = name.match(/\(([^)]+)\)/);
          return match ? match[1] : "Muatan Lokal";
        }

        if (name.startsWith("Seni Budaya")) {
          const match = name.match(/\(([^)]+)\)/);
          return match ? match[1] : name;
        }

        return name;
      });

      // Join names grammatically
      if (subjectNames.length === 1) {
        subjectsString = subjectNames[0];
      } else if (subjectNames.length === 2) {
        subjectsString = `${subjectNames[0]} dan ${subjectNames[1]}`;
      } else {
        const last = subjectNames.pop();
        subjectsString = `${subjectNames.join(", ")}, dan ${last}`;
      }
    } else {
      // Fallback if no grades
      subjectsString = "berbagai kegiatan";
    }

    // --- STEP 3: Determine Mastery Description based on Predicate ---
    const predA = parseInt(settings.predikats?.a || 90, 10);
    const predB = parseInt(settings.predikats?.b || 80, 10);
    const predC = parseInt(settings.predikats?.c || 70, 10);

    let masteryDescription = "menunjukkan kemampuan dalam"; // Default fallback

    if (maxScore >= predA) {
      masteryDescription = "sangat baik dalam";
    } else if (maxScore >= predB) {
      masteryDescription = "baik dalam";
    } else if (maxScore >= predC) {
      masteryDescription = "cukup baik dalam";
    }

    // --- STEP 4: Generate Description based on Rank using "Ia" ---
    let note = "";

    if (rank <= 10) {
      note = `${nickname} menunjukkan prestasi akademik yang sangat membanggakan dan konsisten sepanjang semester. Ia ${masteryDescription} mata pelajaran ${subjectsString}. Pertahankan semangat belajar yang luar biasa ini, rendah hati, dan jadilah inspirasi bagi teman-teman di kelas.`;
    } else if (rank <= 20) {
      note = `${nickname} menunjukkan perkembangan akademik yang positif dan stabil. Potensinya terlihat kuat, dimana ia ${masteryDescription} mata pelajaran ${subjectsString}. Dengan meningkatkan ketelitian dan lebih aktif berdiskusi di kelas, Ibu/Bapak yakin ia dapat meraih hasil yang lebih maksimal di semester depan.`;
    } else if (rank <= 30) {
      note = `${nickname} telah berusaha mengikuti kegiatan pembelajaran dengan cukup baik. Capaiannya ${masteryDescription} mata pelajaran ${subjectsString}. Untuk meningkatkan prestasi secara keseluruhan, ia perlu lebih fokus saat di kelas, berani bertanya, dan menambah waktu belajar mandiri di rumah.`;
    } else {
      note = `${nickname} memiliki bakat yang unik. Ia ${masteryDescription} mata pelajaran ${subjectsString}. Namun, ia perlu lebih disiplin dan tekun dalam mengejar ketertinggalan di mata pelajaran lainnya. Jangan mudah menyerah, dengan bimbingan yang tepat dan kemauan yang kuat, ia pasti bisa lebih baik lagi.`;
    }

    const before = notes;
    const after = { ...before, [student.id]: note };
    onUpdateNote(student.id, note);
    useTableHistoryStore
      .getState()
      .recordHistory("catatan", "Buat catatan otomatis", before, after);
  };

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const getCatatanRowKey = useCallback(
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
    estimateRowHeight: 170,
    overscan: 6,
    getItemKey: getCatatanRowKey,
  });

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
    colsCount: 1,
    minColIndex: -2,
    containerClass: 'catatan-table-container',
    onEnsureRowVisible: scrollToIndex,
    onGridPaste: (e, anchor) => onGridPasteRef.current?.(e, anchor),
    onDeleteSelection: (bounds) => {
      const before = notes;
      const nextNotes = { ...before };
      const changedIds: string[] = [];
      let updatedCount = 0;
      
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        for (let c = bounds.minC; c <= bounds.maxC; c++) {
          if (r >= 0 && c === 0) {
            const student = students[r];
            if (student) {
              if (before[student.id]) {
                nextNotes[student.id] = "";
                changedIds.push(student.id);
                updatedCount++;
              }
            }
          }
        }
      }
      
      if (updatedCount > 0) {
        if (props.onUpdateNote && !props.onBulkUpdateNotes) {
          changedIds.forEach((sid) => props.onUpdateNote(sid, ""));
        } else {
          onBulkUpdateNotes(nextNotes);
        }
        useTableHistoryStore
          .getState()
          .recordHistory(
            "catatan",
            `Hapus ${updatedCount} catatan wali kelas`,
            before,
            nextNotes,
          );
        if (showToast) {
          showToast(`${updatedCount} catatan berhasil dihapus.`, "success");
        }
      }
    }
  });

  useEffect(() => {
    const handleCopyGlobal = (e: ClipboardEvent) => {
      const bounds = getSelectionBounds();
      if (!bounds) return;

      if (bounds.minR === bounds.maxR && bounds.minC === bounds.maxC) {
        if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA")) {
          return;
        }
      }

      let tsv = "";
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        let rowData = [];
        for (let c = bounds.minC; c <= bounds.maxC; c++) {
          if (r === -1) {
            if (c === -2) rowData.push("No");
            else if (c === -1) rowData.push("Nama Lengkap");
            else if (c === 0) rowData.push("Catatan Wali Kelas");
          } else {
            const student = students[r];
            if (student) {
              if (c === -2) {
                rowData.push(r + 1);
              } else if (c === -1) {
                rowData.push(student.namaLengkap);
              } else {
                let noteStr = notes[getNoteKey(student.id)] || "";
                noteStr = noteStr.replace(/[\n\t]/g, " ");
                rowData.push(noteStr);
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
  }, [getSelectionBounds, students, notes, showToast]);

  const handleNoteChange = (studentId: string, note: string) => {
    const before = notes;
    const after = { ...before, [studentId]: note };
    onUpdateNote(studentId, note);
    useTableHistoryStore
      .getState()
      .recordHistory(
        "catatan",
        "Ubah catatan wali kelas",
        before,
        after,
        `catatan:${studentId}`,
      );
  };

  const handlePaste = async (e: React.ClipboardEvent | ClipboardEvent, startStudentId: string) => {
    const rawTarget = ((e as any)?.currentTarget || (e as any)?.target) as HTMLElement | null;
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
      allowSemicolonGridSplit: false,
      allowWhitespaceNumericGridSplit: false,
      activeElement: targetEl,
    });

    if (intent.mode === "cursor" && targetEl) {
      const { nextValue, nextCaret } = computeCursorInsertResult(
        currentVal,
        selStart,
        selEnd,
        intent.text,
      );
      handleNoteChange(startStudentId, nextValue);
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

    const studentIndex = students.findIndex((s) => s.id === startStudentId);
    if (studentIndex === -1) return;

    const before = notes;
    const nextNotes = { ...before };
    const changes: Array<{ studentId: string; note: string }> = [];
    let updatedCount = 0;

    rows.forEach((row, rIndex) => {
      let currentStudentIndex = studentIndex + rIndex;
      if (currentStudentIndex >= students.length) return;

      const student = students[currentStudentIndex];
      const columns = row.includes("\t") ? row.split("\t") : (row.includes(";") ? row.split(";") : [row]);

      if (rows.length === 1 && columns.length > 1) {
        columns.forEach((colVal, cIndex) => {
          const transposedStudentIndex = studentIndex + cIndex;
          if (transposedStudentIndex >= students.length) return;
          const targetStudent = students[transposedStudentIndex];
          nextNotes[targetStudent.id] = colVal;
          changes.push({ studentId: targetStudent.id, note: colVal });
          updatedCount++;
        });
        return;
      }

      const noteValue = columns[0];
      nextNotes[student.id] = noteValue;
      changes.push({ studentId: student.id, note: noteValue });
      updatedCount++;
    });

    if (updatedCount > 0) {
      if (props.onUpdateNote && !props.onBulkUpdateNotes) {
        changes.forEach((ch) => props.onUpdateNote(ch.studentId, ch.note));
      } else {
        onBulkUpdateNotes(nextNotes);
      }
      useTableHistoryStore
        .getState()
        .recordHistory(
          "catatan",
          `Tempel ${updatedCount} catatan wali kelas`,
          before,
          nextNotes,
        );
      if (showToast) {
        showToast(`${updatedCount} catatan berhasil ditempel.`, "success");
      }
    }
  };

  onGridPasteRef.current = (e, anchor) => {
    const student = students[anchor.r];
    if (!student) return;
    handlePaste(e, student.id);
  };

  return {
    students,
    notes,
    getNoteKey,
    handleGenerateNote,
    isSelecting,
    setIsSelecting,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleNoteChange,
    handlePaste,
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
