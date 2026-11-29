import { describe, it, expect, beforeEach } from 'vitest';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useNilaiHistoryStore } from '../stores/useNilaiHistoryStore';
import { computeSummarySnapshot } from '../stores/useSummaryStore';
import { calculateFinalGrade } from '../utils/gradeCalculations';
import {
  computeQualitativeGradingMap,
  getNumericValue,
  getQualitativeCode,
} from '../utils/nilaiHelpers';
import {
  cleanupOrphanedRecords,
  registerPendingFlush,
  flushRegisteredInputs,
} from '../utils/dataIntegrity';

const baseSettings = {
  nama_kelas: 'Kelas 6A',
  semester: 'Ganjil',
  predikats: { a: '90', b: '80', c: '70', d: '0' },
  qualitativeGradingMap: computeQualitativeGradingMap({ a: '90', b: '80', c: '70', d: '0' }),
  gradeCalculation: {
    PP: { method: 'rata-rata' },
  },
};

const baseSubjects = [
  { id: 'PP', label: 'PP', fullName: 'Pendidikan Pancasila', active: true },
  { id: 'MTK', label: 'MTK', fullName: 'Matematika', active: true },
];

describe('useNilaiStore & Summary Synchronization', () => {
  beforeEach(() => {
    useNilaiStore.getState().initGrades([
      {
        studentId: 's1',
        detailedGrades: {
          PP: {
            slm: [{ id: 'slm1', name: 'Bab 1', scores: [80] }],
            sts: null,
            sas: null,
          },
          MTK: {
            slm: [{ id: 'slm1', name: 'Bab 1', scores: [90] }],
            sts: null,
            sas: null,
          },
        },
        finalGrades: {
          PP: 80,
          MTK: 90,
        },
      },
    ]);
    useNilaiHistoryStore.getState().clearAllHistory();
  });

  it('keeps grades array and gradesByStudentId index identical when editing a single cell (80 + 33 -> 57)', () => {
    const initialState = useNilaiStore.getState();
    expect(initialState.grades[0]).toBe(initialState.gradesByStudentId['s1']);
    expect(initialState.grades[0].finalGrades?.PP).toBe(80);

    useNilaiStore.getState().updateSingleGrade(
      's1',
      'PP',
      33,
      'tp',
      'slm1',
      1,
      'Bab 1',
      {
        settings: baseSettings,
        learningObjectives: {},
        predefinedCurriculum: {},
        subjects: baseSubjects,
      }
    );

    const nextState = useNilaiStore.getState();
    expect(nextState.grades).not.toBe(initialState.grades);
    expect(nextState.grades[0]).toBe(nextState.gradesByStudentId['s1']);
    expect(nextState.grades[0].detailedGrades?.PP?.slm?.[0]?.scores).toEqual([80, 33]);
    expect(nextState.grades[0].finalGrades?.PP).toBe(57);
    expect(nextState.gradesByStudentId['s1'].finalGrades?.PP).toBe(57);

    const summary = computeSummarySnapshot({
      settings: baseSettings,
      subjects: baseSubjects,
      students: [{ id: 's1', namaLengkap: 'Siswa Uji', agama: 'Islam' }],
      grades: nextState.grades,
      cocurricularData: {},
      studentExtracurriculars: [],
      attendance: [],
      notes: {},
    });

    const gradesCheck = summary.completenessChecks.find((c) => c.category === 'Data Nilai');
    expect(gradesCheck?.percentage).toBe(100);

    const ppAlert = summary.academicAlerts.find((a) => a.title === 'Siswa Uji');
    expect(ppAlert?.description).toContain('PP (57)');
  });

  it('keeps grades and gradesByStudentId in sync across description edits, bulk updates, SLM additions, final recalculation, and undo/redo', () => {
    useNilaiStore.getState().updateSingleDescription('s1', 'PP', 'highest', 'Sangat baik');
    let state = useNilaiStore.getState();
    expect(state.grades[0]).toBe(state.gradesByStudentId['s1']);
    expect(state.grades[0].detailedGrades?.PP?.descriptions?.highest).toBe('Sangat baik');

    useNilaiStore.getState().bulkAddSlm('PP', {
      id: 'slm2',
      label: 'Bab 2',
      ratio: 1,
      maxTps: 1,
      scores: [null],
    });
    state = useNilaiStore.getState();
    expect(state.grades[0]).toBe(state.gradesByStudentId['s1']);
    expect(state.grades[0].detailedGrades?.PP?.slm?.some((s: any) => s.id === 'slm2')).toBe(true);

    useNilaiStore.getState().updateFinalGrades('PP', () => 75);
    state = useNilaiStore.getState();
    expect(state.grades[0]).toBe(state.gradesByStudentId['s1']);
    expect(state.grades[0].finalGrades?.PP).toBe(75);

    useNilaiStore.getState().applyHistoryChanges(
      'PP',
      [
        {
          kind: 'cell',
          studentId: 's1',
          field: 'tp',
          slmId: 'slm1',
          slmName: 'Bab 1',
          tpIndex: 1,
          prevValue: null,
          nextValue: 33,
        },
      ],
      'redo',
      {
        settings: baseSettings,
        learningObjectives: {},
        predefinedCurriculum: {},
        subjects: baseSubjects,
      }
    );
    state = useNilaiStore.getState();
    expect(state.grades[0]).toBe(state.gradesByStudentId['s1']);
    expect(state.grades[0].finalGrades?.PP).toBe(57);
  });
});

describe('Grade Calculations & Data Integrity', () => {
  it('computes final grades accurately for rata-rata and pembobotan methods', () => {
    const avgResult = calculateFinalGrade(
      { slm: [{ id: 'slm1', scores: [80, 33] }], sts: null, sas: null },
      { method: 'rata-rata' },
      baseSettings,
      'PP',
      {},
      'Kelas 6',
      'Pendidikan Pancasila'
    );
    expect(avgResult).toBe(57);

    const weightedResult = calculateFinalGrade(
      { slm: [{ id: 'slm1', scores: [80] }], sts: 90, sas: 100 },
      {
        method: 'pembobotan',
        weights: {
          TP: { slm1: [50] },
          STS: 25,
          SAS: 25,
        },
      },
      baseSettings,
      'PP',
      {},
      'Kelas 6',
      'Pendidikan Pancasila'
    );
    expect(weightedResult).toBe(88);
  });

  it('converts between numeric and qualitative descriptors accurately', () => {
    const map = computeQualitativeGradingMap({ a: '90', b: '80', c: '70', d: '0' });
    expect(getNumericValue('SB', map)).toBe(95);
    expect(getQualitativeCode(85, { a: '90', b: '80', c: '70' })).toBe('BSH');
  });

  it('strips orphaned grade records and flushes pending registered inputs', () => {
    const cleaned = cleanupOrphanedRecords({
      students: [{ id: 's1', namaLengkap: 'Valid' }],
      grades: [
        { studentId: 's1', detailedGrades: {}, finalGrades: {} },
        { studentId: 'orphan', detailedGrades: {}, finalGrades: {} },
      ],
    });
    expect(cleaned.grades).toHaveLength(1);
    expect(cleaned.grades[0].studentId).toBe('s1');
    expect(cleaned.changed.grades).toBe(true);

    let flushed = false;
    const unregister = registerPendingFlush('test-key', () => {
      flushed = true;
    });
    flushRegisteredInputs();
    unregister();
    expect(flushed).toBe(true);
  });
});
