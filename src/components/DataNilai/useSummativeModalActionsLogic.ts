import { useCallback } from "react";
import {
  generateSubjectDescription,
  splitRowIntoColumns,
  syncDetailedSubjectDescriptions,
} from "../../utils/nilaiHelpers";
import { getClipboardText } from "../../utils/clipboard";
import { QUALITATIVE_DESCRIPTORS } from "../../constants";
import { cloneDetailedGrade } from "../../stores/useNilaiHistoryStore";

export const useSummativeModalActionsLogic = ({
  relevantStudents,
  subject,
  settings,
  localObjectives,
  currentObjectives,
  activeSlmIds,
  setLocalGrades,
  showToast,
  isSLM,
  item,
  slmName,
  type,
}: any) => {
  const effectiveObjectives = currentObjectives || localObjectives;
  const resolvedActiveSlmIds = activeSlmIds ?? settings?.slmVisibility?.[subject?.id];

  const handleBulkGenerateDescriptions = () => {
    setLocalGrades((prevGrades: any) => {
      const newGrades = { ...prevGrades };
      relevantStudents.forEach((student: any) => {
        const detailedGrade = cloneDetailedGrade(newGrades[student.id]) || {
          slm: [],
          sts: null,
          sas: null,
        };

        const generated = generateSubjectDescription(
          student,
          detailedGrade,
          effectiveObjectives,
          settings,
          resolvedActiveSlmIds
        );

        detailedGrade.descriptions = {
          ...(detailedGrade.descriptions || {}),
          highest: generated.highest,
          lowest: generated.lowest,
          manualHighest: false,
          manualLowest: false,
        };
        newGrades[student.id] = detailedGrade;
      });
      return newGrades;
    });
    showToast("Deskripsi kompetensi berhasil digenerate otomatis.", "success");
  };

  const handlePaste = useCallback(
    async (e: any, startStudentId: string, tpIndex: number | null = null) => {
      e.preventDefault();
      const pasteData = await getClipboardText(e);
      const pastedRows = pasteData.split(/\r\n|\n|\r/);
      if (pastedRows.length > 0 && pastedRows[pastedRows.length - 1] === "") {
        pastedRows.pop();
      }
      if (pastedRows.length === 0) return;

      const studentIds = relevantStudents.map((s: any) => s.id);
      const startStudentIndex = studentIds.indexOf(startStudentId);

      if (startStudentIndex === -1) return;

      setLocalGrades((prevLocalGrades: Record<string, any>) => {
        const newLocalGrades: Record<string, any> = {};
        for (const sid of Object.keys(prevLocalGrades || {})) {
          newLocalGrades[sid] = cloneDetailedGrade(prevLocalGrades[sid]);
        }
        let updatedCount = 0;

        pastedRows.forEach((pastedValue, rowIndex) => {
          const currentStudentIndex = startStudentIndex + rowIndex;
          if (currentStudentIndex >= studentIds.length) return;

          const student = relevantStudents[currentStudentIndex];
          const studentIdToUpdate = studentIds[currentStudentIndex];
          const studentGradeToUpdate = newLocalGrades[studentIdToUpdate] || {
            slm: [],
            sts: null,
            sas: null,
          };
          newLocalGrades[studentIdToUpdate] = studentGradeToUpdate;

          if (!studentGradeToUpdate.slm) {
            studentGradeToUpdate.slm = [];
          }

          let rowUpdated = false;
          const valuesInRow = splitRowIntoColumns(pastedValue);
          valuesInRow.forEach((val, colIndex) => {
            const gradeValueStr = val.trim();
            const currentTpIndex = tpIndex !== null ? tpIndex + colIndex : null;

            if (isSLM && currentTpIndex !== null && currentTpIndex >= localObjectives.length) return;

            if (gradeValueStr === "") {
              updatedCount++;
              rowUpdated = true;
              if (isSLM) {
                let slm = studentGradeToUpdate.slm?.find(
                  (s: any) => s.id === item.id
                );
                if (!slm) {
                  slm = {
                    id: item.id,
                    name: slmName,
                    scores: Array(localObjectives.length).fill(null),
                  };
                  studentGradeToUpdate.slm.push(slm);
                }
                while (slm.scores.length < localObjectives.length) {
                  slm.scores.push(null);
                }
                if (
                  currentTpIndex !== null &&
                  currentTpIndex < slm.scores.length
                ) {
                  slm.scores[currentTpIndex] = null;
                }
              } else {
                if (colIndex === 0) {
                  studentGradeToUpdate[type] = null;
                }
              }
              return;
            }

            let finalValue: number | string | null = null;
            const qualitativeCode = gradeValueStr.toUpperCase();

            if (Object.prototype.hasOwnProperty.call(QUALITATIVE_DESCRIPTORS, qualitativeCode)) {
              finalValue = qualitativeCode;
            } else {
              let numericValue = parseFloat(gradeValueStr.replace(",", "."));
              if (!isNaN(numericValue)) {
                numericValue = Math.round(numericValue);
                if (numericValue >= 0 && numericValue <= 100) {
                  finalValue = numericValue;
                }
              }
            }

            if (finalValue !== null) {
              updatedCount++;
              rowUpdated = true;
              if (isSLM) {
                let slm = studentGradeToUpdate.slm?.find(
                  (s: any) => s.id === item.id
                );
                if (!slm) {
                  slm = {
                    id: item.id,
                    name: slmName,
                    scores: Array(localObjectives.length).fill(null),
                  };
                  studentGradeToUpdate.slm.push(slm);
                }
                while (slm.scores.length < localObjectives.length) {
                  slm.scores.push(null);
                }
                if (
                  currentTpIndex !== null &&
                  currentTpIndex < slm.scores.length
                ) {
                  slm.scores[currentTpIndex] = finalValue;
                }
              } else {
                if (colIndex === 0) {
                  studentGradeToUpdate[type] = finalValue;
                }
              }
            }
          });

          if (rowUpdated) {
            syncDetailedSubjectDescriptions({
              student,
              detailedGrade: studentGradeToUpdate,
              objectivesForSubject: effectiveObjectives,
              settings,
              activeSlmIds: resolvedActiveSlmIds,
            });
          }
        });

        if (updatedCount > 0) {
          showToast(`${updatedCount} nilai berhasil ditempel.`, "success");
        } else {
          showToast(
            "Tidak ada nilai valid yang ditemukan untuk ditempel.",
            "error"
          );
        }

        return newLocalGrades;
      });
    },
    [relevantStudents, isSLM, item, slmName, localObjectives, effectiveObjectives, settings, resolvedActiveSlmIds, type, showToast, setLocalGrades]
  );

  return {
    handleBulkGenerateDescriptions,
    handlePaste,
  };
};
