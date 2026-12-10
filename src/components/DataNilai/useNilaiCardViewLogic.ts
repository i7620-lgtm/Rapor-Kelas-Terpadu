import { useState, useMemo, useCallback } from "react";
import { getGradeNumber } from "../../utils/nilaiHelpers";
import { useAllSlms } from "./useAllSlms";
import {
  getObjectivesForSubjectFromStore,
  getPredefinedSlmsForSubject,
  getRegisteredSlmsForSubject,
} from "../../utils/slmResolver";

export const useNilaiCardViewLogic = ({
  subject,
  students,
  grades,
  settings,
  learningObjectives,
  predefinedCurriculum,
}) => {
  const [isSummativeModalOpen, setIsSummativeModalOpen] = useState(false);
  const [modalData, setModalData] = useState(null);
  const [isManageSlmModalOpen, setIsManageSlmModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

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
    setModalData({ type, item });
    setIsSummativeModalOpen(true);
  };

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
    getCompletionStatus,
  };
};
