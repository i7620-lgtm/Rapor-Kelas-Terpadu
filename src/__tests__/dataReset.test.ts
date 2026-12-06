import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CLEAR_DATA_CATEGORIES,
  STUDENT_DEPENDENT_CLEAR_KEYS,
  createEmptyClearSelection,
  executeSelectiveDataClear,
  getClearDataSummaries,
  isCategoryLockedByStudentClear,
  toggleAllClearCategories,
  toggleClearCategory,
} from '../utils/dataReset';
import { initialSettings, defaultSubjects } from '../constants';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useFormativeStore } from '../stores/useFormativeStore';
import { useCocurricularStore } from '../stores/useCocurricularStore';
import { useExtracurricularStore } from '../stores/useExtracurricularStore';
import { useAttendanceStore } from '../stores/useAttendanceStore';
import { useNotesStore } from '../stores/useNotesStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useCurriculumStore } from '../stores/useCurriculumStore';
import { usePrintStore } from '../stores/usePrintStore';

const seedAllStores = () => {
  useStudentsStore.getState().setStudents([
    { id: 's1', namaLengkap: 'Siswa Satu' },
    { id: 's2', namaLengkap: 'Siswa Dua' },
  ]);
  useStudentsStore.getState().setAllStudentPhotoUrls({ s1: 'blob:photo-1' });
  usePrintStore.getState().setSelectedStudentId('s1');

  useNilaiStore.getState().setGrades([
    { studentId: 's1', detailedGrades: { MTK: { sts: 90, sas: 92, slm: [] } }, finalGrades: { MTK: 91 } },
  ]);
  useFormativeStore.getState().setFormativeJournal({
    s1: [{ id: 'f1', date: '2026-08-01', description: 'Aktif berdiskusi' }],
  });
  useCocurricularStore.getState().setCocurricularData({
    s1: { dimensionRatings: { keimanan: 'SB' } },
  });
  useExtracurricularStore.getState().setStudentExtracurriculars([
    { studentId: 's1', assignedActivities: ['Pramuka'], descriptions: { Pramuka: 'Baik' } },
  ]);
  useAttendanceStore.getState().setAttendance([
    { studentId: 's1', sakit: 1, izin: 0, alpa: 0 },
  ]);
  useNotesStore.getState().setNotes({
    s1: 'Pertahankan prestasimu.',
  });
  useSettingsStore.getState().setSettings({
    ...initialSettings,
    nama_sekolah: 'SD Negeri 1 Nusantara',
    nama_kelas: '6A',
    semester: 'Ganjil',
  });
  useSettingsStore.getState().setSubjects([
    { ...defaultSubjects[0], active: false },
  ]);
  useCurriculumStore.getState().setLearningObjectives({
    'Kelas 6': { Matematika: [{ id: 'slm1', name: 'Bilangan', tps: ['TP 1'] }] },
  });
};

describe('Selective Data Reset Utility & Modal Invariants', () => {
  beforeEach(() => {
    seedAllStores();
  });

  it('auto-checks and locks all student-dependent categories when Data Siswa is checked', () => {
    let selection = createEmptyClearSelection();
    selection = toggleClearCategory(selection, 'students');

    expect(selection.students).toBe(true);
    for (const depKey of STUDENT_DEPENDENT_CLEAR_KEYS) {
      expect(selection[depKey]).toBe(true);
      expect(isCategoryLockedByStudentClear(selection, depKey)).toBe(true);
      // Attempting to toggle off a locked dependent key must leave it checked
      selection = toggleClearCategory(selection, depKey);
      expect(selection[depKey]).toBe(true);
    }
    expect(selection.settingsAndCurriculum).toBe(false);

    // Unchecking students unlocks dependent keys
    selection = toggleClearCategory(selection, 'students');
    expect(selection.students).toBe(false);
    expect(isCategoryLockedByStudentClear(selection, 'grades')).toBe(false);
    selection = toggleClearCategory(selection, 'grades');
    expect(selection.grades).toBe(false);
  });

  it('computes accurate summaries for populated and empty stores', () => {
    const summaries = getClearDataSummaries();
    expect(summaries.students.count).toBe(2);
    expect(summaries.grades.count).toBe(1);
    expect(summaries.formative.count).toBe(1);
    expect(summaries.cocurricular.count).toBe(1);
    expect(summaries.studentExtracurriculars.count).toBe(1);
    expect(summaries.attendance.count).toBe(1);
    expect(summaries.notes.count).toBe(1);
    expect(summaries.settingsAndCurriculum.count).toBe(1);
  });

  it('clears only selected categories while leaving unselected data intact', async () => {
    let selection = createEmptyClearSelection();
    selection = toggleClearCategory(selection, 'grades');
    selection = toggleClearCategory(selection, 'notes');

    const result = await executeSelectiveDataClear(selection);
    expect(result.clearedKeys).toEqual(['grades', 'notes']);

    expect(useNilaiStore.getState().grades).toEqual([]);
    expect(useNotesStore.getState().notes).toEqual({});

    // Unselected data must stay intact
    expect(useStudentsStore.getState().students).toHaveLength(2);
    expect(useAttendanceStore.getState().attendance).toHaveLength(1);
    expect(useFormativeStore.getState().formativeJournal.s1).toHaveLength(1);
    expect(useSettingsStore.getState().settings.nama_sekolah).toBe('SD Negeri 1 Nusantara');
  });

  it('clears all data and resets settings/curriculum back to app defaults when all categories are selected', async () => {
    const allSelected = toggleAllClearCategories(true);
    const result = await executeSelectiveDataClear(allSelected);

    expect(result.clearedCount).toBe(CLEAR_DATA_CATEGORIES.length);
    expect(useStudentsStore.getState().students).toEqual([]);
    expect(useStudentsStore.getState().studentPhotoUrls).toEqual({});
    expect(usePrintStore.getState().selectedStudentId).toBe('all');
    expect(useNilaiStore.getState().grades).toEqual([]);
    expect(useFormativeStore.getState().formativeJournal).toEqual({});
    expect(useCocurricularStore.getState().cocurricularData).toEqual({});
    expect(useExtracurricularStore.getState().studentExtracurriculars).toEqual([]);
    expect(useAttendanceStore.getState().attendance).toEqual([]);
    expect(useNotesStore.getState().notes).toEqual({});
    expect(useSettingsStore.getState().settings.nama_sekolah).toBe('');
    expect(useSettingsStore.getState().settings.nama_kelas).toBe('');
    expect(useSettingsStore.getState().subjects).toHaveLength(defaultSubjects.length);
    expect(useCurriculumStore.getState().learningObjectives).toEqual({});
  });

  it('enforces mandatory Excel backup gating in ClearDataModal UI', () => {
    const modalText = readFileSync(resolve(process.cwd(), 'src/components/Settings/ClearDataModal.tsx'), 'utf-8');
    expect(modalText).toContain('disabled={!hasDownloadedBackup || isExporting || isClearing}');
    expect(modalText).toContain('onExportAll');
    expect(modalText).toContain('executeSelectiveDataClear');
  });
});
