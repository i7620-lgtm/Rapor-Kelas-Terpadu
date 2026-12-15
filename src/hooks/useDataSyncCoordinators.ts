import { useEffect } from "react";
import { getGradeNumber, syncDetailedSubjectDescriptions } from "../utils/nilaiHelpers";
import { calculateFinalGrade } from "../utils/gradeCalculations";
import { resolveSubjectObjectives } from "../utils/slmResolver";
import { cloneDetailedGrade } from "../stores/useNilaiHistoryStore";
import { useStudentsStore } from "../stores/useStudentsStore";
import { useNilaiStore } from "../stores/useNilaiStore";
import { useSettingsStore } from "../stores/useSettingsStore";
import { useCurriculumStore } from "../stores/useCurriculumStore";

const ensureMissingGradeRows = () => {
  const students = useStudentsStore.getState().students;
  if (!students || students.length === 0) return;

  const currentGrades = useNilaiStore.getState().grades;
  const existingIds = new Set(currentGrades.map((g) => g.studentId));
  let hasMissing = false;
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    if (s?.id && !existingIds.has(s.id)) {
      hasMissing = true;
      break;
    }
  }
  if (!hasMissing) return;

  useNilaiStore.getState().setGrades((prevGrades) => {
    const prevIds = new Set(prevGrades.map((g) => g.studentId));
    const additions = students
      .filter((s) => s?.id && !prevIds.has(s.id))
      .map((s) => ({
        studentId: s.id,
        detailedGrades: {},
        finalGrades: {},
      }));
    return additions.length > 0 ? [...prevGrades, ...additions] : prevGrades;
  });
};

const recalculateDerivedForSubjects = (targetSubjectIds?: Set<string> | null) => {
  const { settings, subjects } = useSettingsStore.getState();
  const { learningObjectives, predefinedCurriculum } = useCurriculumStore.getState();
  const { students } = useStudentsStore.getState();
  const currentGrades = useNilaiStore.getState().grades;
  if (!currentGrades || currentGrades.length === 0 || !subjects || subjects.length === 0) return;

  const targetSubjects = targetSubjectIds
    ? subjects.filter((subj) => targetSubjectIds.has(subj.id))
    : subjects;
  if (targetSubjects.length === 0) return;

  const gradeKey = `Kelas ${getGradeNumber(settings?.nama_kelas) || "6"}`;
  const studentByIdMap = new Map<string, any>();
  (students || []).forEach((s) => {
    if (s?.id) studentByIdMap.set(String(s.id), s);
  });

  useNilaiStore.getState().setGrades((latestGrades) => {
    let anyChanged = false;
    const resolvedBySubjectId = new Map<string, ReturnType<typeof resolveSubjectObjectives>>();

    for (let i = 0; i < targetSubjects.length; i++) {
      const subj = targetSubjects[i];
      resolvedBySubjectId.set(
        subj.id,
        resolveSubjectObjectives({
          settings,
          subject: subj,
          learningObjectives,
          predefinedCurriculum,
          grades: latestGrades,
        })
      );
    }

    const newGrades = latestGrades.map((studentGrade) => {
      let studentChanged = false;
      let newFinalGrades: Record<string, any> | null = null;
      let newDetailedGrades: Record<string, any> | null = null;
      const student = studentByIdMap.get(String(studentGrade.studentId)) || {
        id: studentGrade.studentId,
        namaLengkap: "",
      };

      for (let i = 0; i < targetSubjects.length; i++) {
        const subj = targetSubjects[i];
        const detailed = studentGrade.detailedGrades?.[subj.id];
        const prevVal = (newFinalGrades ?? studentGrade.finalGrades)?.[subj.id];

        if (!detailed) {
          if (prevVal !== null && prevVal !== undefined) {
            if (!newFinalGrades) {
              newFinalGrades = { ...(studentGrade.finalGrades || {}) };
            }
            newFinalGrades[subj.id] = null;
            studentChanged = true;
          }
          continue;
        }

        const config = settings?.gradeCalculation?.[subj.id] || { method: "rata-rata" };
        const curriculumKey = subj.curriculumKey || subj.fullName;
        const calculated = calculateFinalGrade(
          detailed,
          config,
          settings,
          subj.id,
          learningObjectives,
          gradeKey,
          curriculumKey,
          predefinedCurriculum
        );

        if (calculated !== prevVal) {
          if (!newFinalGrades) {
            newFinalGrades = { ...(studentGrade.finalGrades || {}) };
          }
          newFinalGrades[subj.id] = calculated;
          studentChanged = true;
        }

        const resolved = resolvedBySubjectId.get(subj.id);
        if (resolved) {
          const clonedDetailed = cloneDetailedGrade(detailed);
          const descChanged = syncDetailedSubjectDescriptions({
            student,
            detailedGrade: clonedDetailed,
            objectivesForSubject: resolved.flatObjectives,
            settings,
            activeSlmIds: resolved.activeSlmIds,
          });
          if (descChanged) {
            if (!newDetailedGrades) {
              newDetailedGrades = { ...(studentGrade.detailedGrades || {}) };
            }
            newDetailedGrades[subj.id] = clonedDetailed;
            studentChanged = true;
          }
        }
      }

      if (studentChanged) {
        anyChanged = true;
        return {
          ...studentGrade,
          ...(newFinalGrades ? { finalGrades: newFinalGrades } : {}),
          ...(newDetailedGrades ? { detailedGrades: newDetailedGrades } : {}),
        };
      }
      return studentGrade;
    });

    return anyChanged ? newGrades : latestGrades;
  });
};

const getChangedMapKeys = (
  prevMap: Record<string, any> | undefined,
  nextMap: Record<string, any> | undefined
): Set<string> => {
  const changed = new Set<string>();
  const prevObj = prevMap || {};
  const nextObj = nextMap || {};
  const keys = new Set([...Object.keys(prevObj), ...Object.keys(nextObj)]);
  keys.forEach((key) => {
    if (prevObj[key] !== nextObj[key]) {
      changed.add(key);
    }
  });
  return changed;
};

const collectChangedRegistrySubjects = (
  prevRegistry: Record<string, Record<string, any>> | undefined,
  nextRegistry: Record<string, Record<string, any>> | undefined
): Set<string> => {
  const changed = new Set<string>();
  const prevReg = prevRegistry || {};
  const nextReg = nextRegistry || {};
  const gradeKeys = new Set([...Object.keys(prevReg), ...Object.keys(nextReg)]);
  gradeKeys.forEach((gradeKey) => {
    if (prevReg[gradeKey] !== nextReg[gradeKey]) {
      getChangedMapKeys(prevReg[gradeKey], nextReg[gradeKey]).forEach((sid) =>
        changed.add(sid)
      );
    }
  });
  return changed;
};

/**
 * Headless store-subscription coordinator for grade row provisioning and
 * automatic final-grade & competency-description synchronization.
 */
export const useDataSyncCoordinators = (isDataLoaded: boolean) => {
  useEffect(() => {
    if (!isDataLoaded) return;

    ensureMissingGradeRows();
    recalculateDerivedForSubjects(null);

    const unsubStudents = useStudentsStore.subscribe((state, prevState) => {
      if (state.students !== prevState.students) {
        ensureMissingGradeRows();
        recalculateDerivedForSubjects(null);
      }
    });

    const unsubGradesLength = useNilaiStore.subscribe((state, prevState) => {
      if (state.grades.length !== prevState.grades.length) {
        ensureMissingGradeRows();
      }
    });

    const unsubSettings = useSettingsStore.subscribe((state, prevState) => {
      const s = state.settings;
      const ps = prevState.settings;
      const globalChanged =
        state.subjects !== prevState.subjects ||
        s?.predikats !== ps?.predikats ||
        s?.qualitativeGradingMap !== ps?.qualitativeGradingMap ||
        s?.semester !== ps?.semester ||
        s?.nama_kelas !== ps?.nama_kelas;

      if (globalChanged) {
        recalculateDerivedForSubjects(null);
        return;
      }

      const calcChanged = s?.gradeCalculation !== ps?.gradeCalculation;
      const visChanged = s?.slmVisibility !== ps?.slmVisibility;
      const regChanged = s?.slmRegistry !== ps?.slmRegistry;
      if (!calcChanged && !visChanged && !regChanged) return;

      const changedSubjectIds = new Set<string>();
      if (calcChanged) {
        getChangedMapKeys(ps?.gradeCalculation, s?.gradeCalculation).forEach((id) =>
          changedSubjectIds.add(id)
        );
      }
      if (visChanged) {
        getChangedMapKeys(ps?.slmVisibility, s?.slmVisibility).forEach((id) =>
          changedSubjectIds.add(id)
        );
      }
      if (regChanged) {
        collectChangedRegistrySubjects(ps?.slmRegistry, s?.slmRegistry).forEach((id) =>
          changedSubjectIds.add(id)
        );
      }

      if (changedSubjectIds.size > 0) {
        recalculateDerivedForSubjects(changedSubjectIds);
      }
    });

    const unsubCurriculum = useCurriculumStore.subscribe((state, prevState) => {
      if (
        state.learningObjectives !== prevState.learningObjectives ||
        state.predefinedCurriculum !== prevState.predefinedCurriculum
      ) {
        recalculateDerivedForSubjects(null);
      }
    });

    return () => {
      unsubStudents();
      unsubGradesLength();
      unsubSettings();
      unsubCurriculum();
    };
  }, [isDataLoaded]);
};
