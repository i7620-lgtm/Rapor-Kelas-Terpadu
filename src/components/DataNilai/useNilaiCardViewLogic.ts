import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { getGradeNumber, getNumericValue } from "../../utils/nilaiHelpers";
import { QUALITATIVE_DESCRIPTORS } from "../../constants";
import { useAllSlms } from "./useAllSlms";
import {
  getObjectivesForSubjectFromStore,
  getPredefinedSlmsForSubject,
  getRegisteredSlmsForSubject,
} from "../../utils/slmResolver";
import { useUiStore, type NavigationIntent } from "../../stores/useUiStore";

export interface CardModalNavHighlight {
  studentId: string;
  colIdx: number;
  intent: NavigationIntent;
  requestId: number;
}

export const useNilaiCardViewLogic = ({
  subject,
  students,
  grades,
  settings,
  learningObjectives,
  predefinedCurriculum,
}) => {
  const [isSummativeModalOpen, setIsSummativeModalOpen] = useState(false);
  const [modalData, setModalData] = useState<any>(null);
  const [isManageSlmModalOpen, setIsManageSlmModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [navHighlight, setNavHighlight] = useState<CardModalNavHighlight | null>(null);

  const navigationTarget = useUiStore((state) => state.navigationTarget);
  const processedNavRequestRef = useRef<number | null>(null);

  const gradeNumber = useMemo(
    () => getGradeNumber(settings.nama_kelas) ?? 6,
    [settings.nama_kelas],
  );

  const objectivesForSubject = useMemo(
    () => getObjectivesForSubjectFromStore(learningObjectives, gradeNumber, subject),
    [learningObjectives, gradeNumber, subject],
  );

  const predefinedSlms = useMemo(
    () => getPredefinedSlmsForSubject(predefinedCurriculum, subject),
    [predefinedCurriculum, subject],
  );

  const registeredSlms = useMemo(
    () => getRegisteredSlmsForSubject(settings, gradeNumber, subject.id),
    [settings, gradeNumber, subject.id],
  );

  const allSlms = useAllSlms({
    predefinedSlms,
    subjectId: subject.id,
    objectivesForSubject,
    grades,
    registeredSlms,
  });

  const activeSlmIds = useMemo(() => {
    const savedVisibility = settings.slmVisibility?.[subject.id];
    const allIds = allSlms.map((s) => s.id);
    if (savedVisibility && Array.isArray(savedVisibility)) {
      return savedVisibility.filter((id) => allIds.includes(id));
    }
    return allIds;
  }, [settings.slmVisibility, subject.id, allSlms]);

  const handleOpenModal = (type, item = null) => {
    setNavHighlight(null);
    setModalData({ type, item });
    setIsSummativeModalOpen(true);
  };

  const handleCloseSummativeModal = useCallback(() => {
    setIsSummativeModalOpen(false);
    setNavHighlight(null);
  }, []);

  const relevantStudents = useMemo(() => {
    const curriculumKey = subject.curriculumKey || subject.fullName;

    if (
      subject.id === "PAKTTMYME" ||
      curriculumKey.toLowerCase().includes("kepercayaan terhadap tuhan")
    ) {
      return students.filter(
        (s) =>
          String(s.agama || "")
            .trim()
            .toLowerCase() === "kepercayaan",
      );
    }

    if (curriculumKey.toLowerCase().startsWith("pendidikan agama")) {
      const religionMatch = curriculumKey.match(/\(([^)]+)\)/);
      if (religionMatch) {
        const religion = religionMatch[1].trim().toLowerCase();
        return students.filter(
          (s) => String(s.agama || "").toLowerCase() === religion,
        );
      }
    }

    return students;
  }, [students, subject.fullName, subject.curriculumKey, subject.id]);

  const gradeByStudentIdMap = useMemo(() => {
    const map = new Map<string, any>();
    (grades || []).forEach((g) => {
      if (g?.studentId) map.set(String(g.studentId), g);
    });
    return map;
  }, [grades]);

  useEffect(() => {
    if (!navigationTarget) return;
    if (navigationTarget.page !== "DATA_NILAI") return;
    if ((navigationTarget.subjectId || "") !== subject.id) return;
    if (!navigationTarget.studentId) return;
    if (processedNavRequestRef.current === navigationTarget.requestId) return;

    const targetStudentId = String(navigationTarget.studentId);
    const hasStudent = relevantStudents.some((s) => String(s.id) === targetStudentId);
    if (!hasStudent) return;

    processedNavRequestRef.current = navigationTarget.requestId;

    const studentDetailed = gradeByStudentIdMap.get(targetStudentId)?.detailedGrades?.[
      subject.id
    ];
    const visibleSlms = allSlms.filter((slm) => activeSlmIds.includes(slm.id));
    const intent = navigationTarget.intent || "missing";
    const isQualValue = (val: any) =>
      typeof val === "string" && Boolean(QUALITATIVE_DESCRIPTORS[val]);

    let chosenType: "slm" | "sts" | "sas" = visibleSlms.length > 0 ? "slm" : "sts";
    let chosenItem: any = visibleSlms.length > 0 ? visibleSlms[0] : {};
    let chosenColIdx = 0;

    if (intent === "below_kkm") {
      const kkmVal = parseInt(settings?.predikats?.c, 10);
      let firstBelow: { type: "slm" | "sts" | "sas"; item: any; colIdx: number } | null =
        null;
      let lowest: {
        score: number;
        type: "slm" | "sts" | "sas";
        item: any;
        colIdx: number;
      } | null = null;

      for (const slm of visibleSlms) {
        const slmData = studentDetailed?.slm?.find((s: any) => s.id === slm.id);
        const tpCount = Array.isArray(slm.tps) ? slm.tps.length : slmData?.scores?.length || 0;
        for (let tpIndex = 0; tpIndex < tpCount; tpIndex++) {
          const val = slmData?.scores?.[tpIndex] ?? null;
          const num = getNumericValue(val, settings?.qualitativeGradingMap);
          if (num !== null && Number.isFinite(num)) {
            const colIdx = isQualValue(val) ? tpIndex * 2 + 1 : tpIndex * 2;
            if (!isNaN(kkmVal) && num < kkmVal && !firstBelow) {
              firstBelow = { type: "slm", item: slm, colIdx };
            }
            if (!lowest || num < lowest.score) {
              lowest = { score: num, type: "slm", item: slm, colIdx };
            }
          }
        }
      }

      for (const nonTpType of ["sts", "sas"] as const) {
        const val =
          studentDetailed?.[nonTpType] ??
          (nonTpType === "sts"
            ? (studentDetailed?.sts2 ?? studentDetailed?.sts1)
            : (studentDetailed?.sas2 ?? studentDetailed?.sas1));
        const num = getNumericValue(val, settings?.qualitativeGradingMap);
        if (num !== null && Number.isFinite(num)) {
          const colIdx = isQualValue(val) ? 1 : 0;
          if (!isNaN(kkmVal) && num < kkmVal && !firstBelow) {
            firstBelow = { type: nonTpType, item: {}, colIdx };
          }
          if (!lowest || num < lowest.score) {
            lowest = { score: num, type: nonTpType, item: {}, colIdx };
          }
        }
      }

      const best = firstBelow || lowest;
      if (best) {
        chosenType = best.type;
        chosenItem = best.item;
        chosenColIdx = best.colIdx;
      }
    } else {
      let foundMissing = false;
      for (const slm of visibleSlms) {
        const slmData = studentDetailed?.slm?.find((s: any) => s.id === slm.id);
        const tpCount = Array.isArray(slm.tps) ? slm.tps.length : slmData?.scores?.length || 0;
        for (let tpIndex = 0; tpIndex < tpCount; tpIndex++) {
          const val = slmData?.scores?.[tpIndex];
          if (val === undefined || val === null || val === "") {
            chosenType = "slm";
            chosenItem = slm;
            chosenColIdx = tpIndex * 2;
            foundMissing = true;
            break;
          }
        }
        if (foundMissing) break;
      }

      if (!foundMissing) {
        for (const nonTpType of ["sts", "sas"] as const) {
          const val =
            studentDetailed?.[nonTpType] ??
            (nonTpType === "sts"
              ? (studentDetailed?.sts2 ?? studentDetailed?.sts1)
              : (studentDetailed?.sas2 ?? studentDetailed?.sas1));
          if (val === undefined || val === null || val === "") {
            chosenType = nonTpType;
            chosenItem = {};
            chosenColIdx = 0;
            foundMissing = true;
            break;
          }
        }
      }
    }

    setModalData({ type: chosenType, item: chosenItem });
    setNavHighlight({
      studentId: targetStudentId,
      colIdx: chosenColIdx,
      intent,
      requestId: navigationTarget.requestId,
    });
    setIsSummativeModalOpen(true);
  }, [
    navigationTarget,
    subject.id,
    relevantStudents,
    gradeByStudentIdMap,
    allSlms,
    activeSlmIds,
    settings?.predikats?.c,
    settings?.qualitativeGradingMap,
  ]);

  const getCompletionStatus = useCallback(
    (type, item) => {
      let filled = 0;
      let total = 0;

      relevantStudents.forEach((student) => {
        const studentGrades = gradeByStudentIdMap.get(String(student.id))
          ?.detailedGrades?.[subject.id];

        if (type === "slm" && studentGrades?.slm) {
          const slmData = studentGrades.slm.find((s) => s.id === item.id);
          if (slmData) {
            item.tps.forEach((_, tpIndex) => {
              total++;
              if (
                slmData.scores &&
                slmData.scores[tpIndex] !== undefined &&
                slmData.scores[tpIndex] !== null &&
                slmData.scores[tpIndex] !== ""
              ) {
                filled++;
              }
            });
          } else {
            total += item.tps.length;
          }
        } else if ((type === "sts" || type === "sas") && studentGrades) {
          total++;
          const scoreVal =
            studentGrades[type] ??
            (type === "sts"
              ? (studentGrades.sts2 ?? studentGrades.sts1)
              : (studentGrades.sas2 ?? studentGrades.sas1));
          if (scoreVal !== undefined && scoreVal !== null && scoreVal !== "") {
            filled++;
          }
        } else if (type === "sts" || type === "sas") {
          total++;
        }
      });

      return {
        filled,
        total,
        percentage: total > 0 ? Math.round((filled / total) * 100) : 0,
      };
    },
    [relevantStudents, gradeByStudentIdMap, subject.id],
  );

  return {
    isSummativeModalOpen,
    setIsSummativeModalOpen,
    modalData,
    isManageSlmModalOpen,
    setIsManageSlmModalOpen,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    allSlms,
    activeSlmIds,
    gradeNumber,
    handleOpenModal,
    handleCloseSummativeModal,
    getCompletionStatus,
    navHighlight,
  };
};
