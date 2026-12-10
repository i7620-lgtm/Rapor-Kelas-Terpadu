import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { produce } from 'immer';
import { calculateFinalGrade } from "../utils/gradeCalculations";
import { getGradeNumber, syncDetailedSubjectDescriptions } from "../utils/nilaiHelpers";
import { resolveSubjectObjectives } from "../utils/slmResolver";
import { createCustomPersistStorage } from './customPersistStorage';
import { cloneDetailedGrade, type GradeSnapshotChange } from './useNilaiHistoryStore';
import { useStudentsStore } from './useStudentsStore';

export interface GradeItem {
  studentId: string;
  detailedGrades?: Record<string, any>;
  finalGrades?: Record<string, any>;
}

export interface GradeCalcContext {
  settings: any;
  learningObjectives: any;
  predefinedCurriculum: any;
  subjects: any[];
  students?: any[];
}

const buildGradesIndex = (grades: GradeItem[]): Record<string, GradeItem> => {
  const index: Record<string, GradeItem> = {};
  if (!Array.isArray(grades)) return index;
  for (const g of grades) {
    if (g?.studentId) {
      index[g.studentId] = g;
    }
  }
  return index;
};

const getDraftStudentGrade = (
  state: NilaiState,
  studentId: string,
  createIfMissing = true
): GradeItem | undefined => {
  const idx = state.grades.findIndex((g) => g?.studentId === studentId);
  if (idx !== -1) {
    const item = state.grades[idx];
    state.gradesByStudentId[studentId] = item;
    return item;
  }

  if (!createIfMissing) {
    if (studentId in state.gradesByStudentId) {
      delete state.gradesByStudentId[studentId];
    }
    return undefined;
  }

  const item: GradeItem = { studentId, detailedGrades: {}, finalGrades: {} };
  state.grades.push(item);
  state.gradesByStudentId[studentId] = item;
  return item;
};

const recomputeStudentSubjectDerived = (
  item: GradeItem,
  subjectId: string,
  calcContext?: GradeCalcContext
) => {
  if (!calcContext) return;
  const { settings, learningObjectives, predefinedCurriculum, subjects, students } = calcContext;
  const detailed = item.detailedGrades?.[subjectId];
  item.finalGrades = item.finalGrades ?? {};
  if (!detailed) {
    item.finalGrades[subjectId] = null;
    return;
  }
  const subject = (subjects || []).find((s) => s.id === subjectId);
  const gradeKey = `Kelas ${getGradeNumber(settings?.nama_kelas) || "6"}`;
  const curriculumKey = subject ? subject.curriculumKey || subject.fullName : null;

  item.finalGrades[subjectId] = calculateFinalGrade(
    detailed,
    settings?.gradeCalculation?.[subjectId] || { method: "rata-rata" },
    settings,
    subjectId,
    learningObjectives,
    gradeKey,
    curriculumKey,
    predefinedCurriculum
  );

  const studentList = students || useStudentsStore.getState().students || [];
  const student = studentList.find((s: any) => String(s?.id) === String(item.studentId)) || {
    id: item.studentId,
    namaLengkap: "",
  };
  const resolved = resolveSubjectObjectives({
    settings,
    subject: subject || { id: subjectId },
    learningObjectives,
    predefinedCurriculum,
    grades: [item],
  });

  syncDetailedSubjectDescriptions({
    student,
    detailedGrade: detailed,
    objectivesForSubject: resolved.flatObjectives,
    settings,
    activeSlmIds: resolved.activeSlmIds,
  });
};

interface NilaiState {
  grades: GradeItem[];
  gradesByStudentId: Record<string, GradeItem>;
  isLoaded: boolean;

  // Actions
  setGrades: (grades: GradeItem[] | ((prev: GradeItem[]) => GradeItem[])) => void;
  initGrades: (grades: GradeItem[]) => void;

  updateSingleGrade: (
    studentId: string,
    subjectId: string,
    value: any,
    type: string,
    slmId?: string,
    tpIndex?: number,
    slmName?: string,
    calcContext?: GradeCalcContext
  ) => void;

  updateSingleDescription: (
    studentId: string,
    subjectId: string,
    descType: 'highest' | 'lowest',
    value: string,
    fallbackDescriptions?: { highest?: string; lowest?: string }
  ) => void;

  applyHistoryChanges: (
    subjectId: string,
    changes: GradeSnapshotChange[],
    direction: 'undo' | 'redo',
    calcContext?: GradeCalcContext
  ) => void;

  updateFinalGrades: (
    subjectId: string,
    calculationFn: (studentId: string, detailedGrade: any) => number | null
  ) => void;

  bulkUpdateGrades: (
    updates: Array<{ studentId: string; subjectId: string; newDetailedGrade: any }>,
    settings: any,
    learningObjectives: any,
    predefinedCurriculum: any,
    subjects: any[],
    students?: any[]
  ) => void;

  bulkAddSlm: (
    subjectId: string,
    slm: { id: string; label: string; ratio: number; maxTps: number; scores: any[] }
  ) => void;
}

export const useNilaiStore = create<NilaiState>()(
  persist(
    (set) => ({
      grades: [],
      gradesByStudentId: {},
      isLoaded: false,

      initGrades: (grades) => {
        set({ grades, gradesByStudentId: buildGradesIndex(grades), isLoaded: true });
      },

      setGrades: (gradesAction) => {
        set((state) => {
          const newGrades = typeof gradesAction === 'function' ? gradesAction(state.grades) : gradesAction;
          return { grades: newGrades, gradesByStudentId: buildGradesIndex(newGrades) };
        });
      },

      updateSingleGrade: (
        studentId,
        subjectId,
        value,
        type,
        slmId,
        tpIndex,
        slmName,
        calcContext
      ) => {
        set(
          produce((state: NilaiState) => {
            const grade = getDraftStudentGrade(state, studentId, true)!;
            grade.detailedGrades = grade.detailedGrades ?? {};
            grade.detailedGrades[subjectId] = grade.detailedGrades[subjectId] ?? {
              slm: [],
              sts: null,
              sas: null,
            };
            const subjectGrades = grade.detailedGrades[subjectId];

            if (type === "tp" && slmId !== undefined && tpIndex !== undefined && tpIndex !== null) {
              subjectGrades.slm = subjectGrades.slm ?? [];
              let slmObj = subjectGrades.slm.find((s: any) => s.id === slmId);

              if (!slmObj) {
                slmObj = { id: slmId, name: slmName, scores: [] };
                subjectGrades.slm.push(slmObj);
              }
              if (!Array.isArray(slmObj.scores)) {
                slmObj.scores = [];
              }
              while (slmObj.scores.length <= tpIndex) {
                slmObj.scores.push(null);
              }
              slmObj.scores[tpIndex] = value;
            } else {
              subjectGrades[type] = value;
            }

            recomputeStudentSubjectDerived(grade, subjectId, calcContext);
          })
        );
      },

      updateSingleDescription: (
        studentId,
        subjectId,
        descType,
        value,
        fallbackDescriptions
      ) => {
        set(
          produce((state: NilaiState) => {
            const grade = getDraftStudentGrade(state, studentId, true)!;
            grade.detailedGrades = grade.detailedGrades ?? {};
            grade.detailedGrades[subjectId] = grade.detailedGrades[subjectId] ?? {
              slm: [],
              sts: null,
              sas: null,
            };
            const subjectGrades = grade.detailedGrades[subjectId];

            if (!subjectGrades.descriptions || typeof subjectGrades.descriptions !== 'object') {
              subjectGrades.descriptions = {
                highest: fallbackDescriptions?.highest ?? '',
                lowest: fallbackDescriptions?.lowest ?? '',
                manualHighest: false,
                manualLowest: false,
              };
            } else {
              if (
                descType !== 'highest' &&
                !subjectGrades.descriptions.manualHighest &&
                (!subjectGrades.descriptions.highest || !String(subjectGrades.descriptions.highest).trim()) &&
                fallbackDescriptions?.highest
              ) {
                subjectGrades.descriptions.highest = fallbackDescriptions.highest;
              }
              if (
                descType !== 'lowest' &&
                !subjectGrades.descriptions.manualLowest &&
                (!subjectGrades.descriptions.lowest || !String(subjectGrades.descriptions.lowest).trim()) &&
                fallbackDescriptions?.lowest
              ) {
                subjectGrades.descriptions.lowest = fallbackDescriptions.lowest;
              }
            }

            subjectGrades.descriptions[descType] = value;
            if (descType === 'highest') {
              subjectGrades.descriptions.manualHighest = true;
            } else {
              subjectGrades.descriptions.manualLowest = true;
            }
          })
        );
      },

      applyHistoryChanges: (subjectId, changes, direction, calcContext) => {
        set(
          produce((state: NilaiState) => {
            for (const change of changes) {
              if (!change?.studentId) continue;

              if (change.kind === 'cell') {
                const targetValue = direction === 'undo' ? change.prevValue : change.nextValue;
                const grade = getDraftStudentGrade(state, change.studentId, true)!;
                grade.detailedGrades = grade.detailedGrades ?? {};
                grade.detailedGrades[subjectId] = grade.detailedGrades[subjectId] ?? {
                  slm: [],
                  sts: null,
                  sas: null,
                };
                const subjectGrades = grade.detailedGrades[subjectId];

                if (change.field === 'desc' && change.descType) {
                  if (direction === 'undo' && change.prevDescriptionsExisted === false) {
                    delete subjectGrades.descriptions;
                    recomputeStudentSubjectDerived(grade, subjectId, calcContext);
                  } else {
                    if (!subjectGrades.descriptions || typeof subjectGrades.descriptions !== 'object') {
                      subjectGrades.descriptions = {
                        highest: '',
                        lowest: '',
                        manualHighest: false,
                        manualLowest: false,
                        ...(change.baselineOtherDescType
                          ? { [change.baselineOtherDescType]: change.baselineOtherDescValue ?? '' }
                          : {}),
                      };
                    }
                    subjectGrades.descriptions[change.descType] = targetValue ?? '';
                    const manualKey = change.descType === 'highest' ? 'manualHighest' : 'manualLowest';
                    if (direction === 'redo') {
                      subjectGrades.descriptions[manualKey] = true;
                    } else if (change.prevManualFlag !== undefined) {
                      subjectGrades.descriptions[manualKey] = change.prevManualFlag;
                    } else {
                      subjectGrades.descriptions[manualKey] = false;
                    }
                    if (!subjectGrades.descriptions[manualKey]) {
                      recomputeStudentSubjectDerived(grade, subjectId, calcContext);
                    }
                  }
                } else if (
                  change.field === 'tp' &&
                  change.slmId !== undefined &&
                  change.tpIndex !== undefined
                ) {
                  subjectGrades.slm = subjectGrades.slm ?? [];
                  let slmObj = subjectGrades.slm.find((s: any) => s.id === change.slmId);
                  if (!slmObj) {
                    slmObj = { id: change.slmId, name: change.slmName, scores: [] };
                    subjectGrades.slm.push(slmObj);
                  }
                  if (!Array.isArray(slmObj.scores)) {
                    slmObj.scores = [];
                  }
                  while (slmObj.scores.length <= change.tpIndex) {
                    slmObj.scores.push(null);
                  }
                  slmObj.scores[change.tpIndex] = targetValue ?? null;
                  recomputeStudentSubjectDerived(grade, subjectId, calcContext);
                } else {
                  subjectGrades[change.field] = targetValue ?? null;
                  recomputeStudentSubjectDerived(grade, subjectId, calcContext);
                }
              } else {
                const targetSnapshot = direction === 'undo' ? change.before : change.after;
                const clonedSnapshot = cloneDetailedGrade(targetSnapshot);

                if (clonedSnapshot === undefined || clonedSnapshot === null) {
                  const grade = getDraftStudentGrade(state, change.studentId, false);
                  if (grade) {
                    if (grade.detailedGrades) {
                      delete grade.detailedGrades[subjectId];
                    }
                    if (grade.finalGrades) {
                      grade.finalGrades[subjectId] = null;
                    }
                  }
                } else {
                  const targetGrade = getDraftStudentGrade(state, change.studentId, true)!;
                  targetGrade.detailedGrades = targetGrade.detailedGrades ?? {};
                  targetGrade.detailedGrades[subjectId] = clonedSnapshot;
                  recomputeStudentSubjectDerived(targetGrade, subjectId, calcContext);
                }
              }
            }
          })
        );
      },

      updateFinalGrades: (subjectId, calculateFn) => {
        set(
          produce((state: NilaiState) => {
            state.grades.forEach((grade) => {
              const finalVal = calculateFn(grade.studentId, grade.detailedGrades?.[subjectId]);

              if (grade.finalGrades?.[subjectId] !== finalVal) {
                grade.finalGrades = grade.finalGrades ?? {};
                grade.finalGrades[subjectId] = finalVal;
              }
              if (grade.studentId) {
                state.gradesByStudentId[grade.studentId] = grade;
              }
            });
          })
        );
      },

      bulkUpdateGrades: (updates, settings, learningObjectives, predefinedCurriculum, subjects, students) => {
        set(
          produce((state: NilaiState) => {
            const calcContext: GradeCalcContext = {
              settings,
              learningObjectives,
              predefinedCurriculum,
              subjects,
              students,
            };

            for (const update of updates) {
              if (!update?.studentId) continue;

              if (update.newDetailedGrade === undefined || update.newDetailedGrade === null) {
                const existing = getDraftStudentGrade(state, update.studentId, false);
                if (existing) {
                  if (existing.detailedGrades) {
                    delete existing.detailedGrades[update.subjectId];
                  }
                  if (existing.finalGrades) {
                    existing.finalGrades[update.subjectId] = null;
                  }
                }
                continue;
              }

              const targetItem = getDraftStudentGrade(state, update.studentId, true)!;
              targetItem.detailedGrades = targetItem.detailedGrades ?? {};
              targetItem.detailedGrades[update.subjectId] = update.newDetailedGrade;
              recomputeStudentSubjectDerived(targetItem, update.subjectId, calcContext);
            }
          })
        );
      },

      bulkAddSlm: (subjectId, slm) => {
        set(
          produce((state: NilaiState) => {
            state.grades.forEach((g) => {
              g.detailedGrades = g.detailedGrades ?? {};
              g.detailedGrades[subjectId] = g.detailedGrades[subjectId] ?? {
                slm: [],
                sts: null,
                sas: null,
              };

              const d = g.detailedGrades[subjectId];
              d.slm = d.slm ?? [];

              if (!d.slm.some((s: any) => s.id === slm.id)) {
                d.slm.push({
                  ...slm,
                  scores: [...slm.scores],
                });
              }

              if (g.studentId) {
                state.gradesByStudentId[g.studentId] = g;
              }
            });
          })
        );
      },
    }),
    {
      name: 'appGrades',
      storage: createCustomPersistStorage<NilaiState>('grades'),
      partialize: (state) => ({ grades: state.grades }) as any,
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.gradesByStudentId = buildGradesIndex(state.grades || []);
        }
      },
    }
  )
);
