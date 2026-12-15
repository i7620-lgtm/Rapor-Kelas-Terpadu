import { defaultSubjects, initialSettings } from '../constants';
import { flushAllPendingWrites } from '../stores/customPersistStorage';
import { useAttendanceStore } from '../stores/useAttendanceStore';
import { useCocurricularStore } from '../stores/useCocurricularStore';
import { useCurriculumStore } from '../stores/useCurriculumStore';
import { useExtracurricularStore } from '../stores/useExtracurricularStore';
import { useFormativeStore } from '../stores/useFormativeStore';
import { useNilaiHistoryStore } from '../stores/useNilaiHistoryStore';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useNotesStore } from '../stores/useNotesStore';
import { usePrintStore } from '../stores/usePrintStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useSummaryStore } from '../stores/useSummaryStore';
import { useTableHistoryStore } from '../stores/useTableHistoryStore';
import { flushRegisteredInputs } from './dataIntegrity';
import {
  IMAGE_KEYS,
  cleanupUnusedStudentPhotosInDB,
  deleteImageFromDB,
} from './imageDB';

export type ClearDataCategoryKey =
  | 'students'
  | 'grades'
  | 'formative'
  | 'cocurricular'
  | 'studentExtracurriculars'
  | 'attendance'
  | 'notes'
  | 'settingsAndCurriculum';

export type ClearDataSelection = Record<ClearDataCategoryKey, boolean>;

export interface ClearDataCategoryDescriptor {
  key: ClearDataCategoryKey;
  label: string;
  description: string;
  dependsOnStudents?: boolean;
}

export const CLEAR_DATA_CATEGORIES: ClearDataCategoryDescriptor[] = [
  {
    key: 'students',
    label: 'Data Siswa & Foto 3x4',
    description: 'Menghapus daftar siswa beserta seluruh foto 3x4 dan otomatis membersihkan data rapor siswa.',
  },
  {
    key: 'grades',
    label: 'Data Nilai & Riwayat Nilai',
    description: 'Menghapus seluruh nilai TP, STS, SAS, nilai akhir, serta deskripsi capaian mapel.',
    dependsOnStudents: true,
  },
  {
    key: 'formative',
    label: 'Jurnal Formatif',
    description: 'Menghapus seluruh catatan pengamatan dan jurnal formatif harian siswa.',
    dependsOnStudents: true,
  },
  {
    key: 'cocurricular',
    label: 'Data Kokurikuler',
    description: 'Menghapus penilaian dimensi profil lulusan dan deskripsi kokurikuler siswa.',
    dependsOnStudents: true,
  },
  {
    key: 'studentExtracurriculars',
    label: 'Data Ekstrakurikuler Siswa',
    description: 'Menghapus pilihan kegiatan dan deskripsi ekstrakurikuler tiap siswa (daftar ekstra tetap aman).',
    dependsOnStudents: true,
  },
  {
    key: 'attendance',
    label: 'Data Absensi',
    description: 'Menghapus seluruh catatan kehadiran (Sakit, Izin, Tanpa Keterangan) siswa.',
    dependsOnStudents: true,
  },
  {
    key: 'notes',
    label: 'Catatan Wali Kelas',
    description: 'Menghapus seluruh catatan wali kelas untuk setiap siswa.',
    dependsOnStudents: true,
  },
  {
    key: 'settingsAndCurriculum',
    label: 'Pengaturan Sekolah, Mapel & Kurikulum',
    description: 'Mengembalikan profil sekolah, logo, tanda tangan, mapel, predikat, dan TP ke bawaan awal aplikasi.',
  },
];

export const STUDENT_DEPENDENT_CLEAR_KEYS: ClearDataCategoryKey[] = [
  'grades',
  'formative',
  'cocurricular',
  'studentExtracurriculars',
  'attendance',
  'notes',
];

export const createEmptyClearSelection = (): ClearDataSelection => ({
  students: false,
  grades: false,
  formative: false,
  cocurricular: false,
  studentExtracurriculars: false,
  attendance: false,
  notes: false,
  settingsAndCurriculum: false,
});

export const toggleAllClearCategories = (selectAll: boolean): ClearDataSelection => ({
  students: selectAll,
  grades: selectAll,
  formative: selectAll,
  cocurricular: selectAll,
  studentExtracurriculars: selectAll,
  attendance: selectAll,
  notes: selectAll,
  settingsAndCurriculum: selectAll,
});

export const isCategoryLockedByStudentClear = (
  selection: ClearDataSelection,
  key: ClearDataCategoryKey
): boolean => Boolean(selection.students && STUDENT_DEPENDENT_CLEAR_KEYS.includes(key));

export const toggleClearCategory = (
  selection: ClearDataSelection,
  key: ClearDataCategoryKey
): ClearDataSelection => {
  if (isCategoryLockedByStudentClear(selection, key)) {
    return selection;
  }

  const nextValue = !selection[key];
  const next: ClearDataSelection = {
    ...selection,
    [key]: nextValue,
  };

  if (key === 'students' && nextValue) {
    for (const depKey of STUDENT_DEPENDENT_CLEAR_KEYS) {
      next[depKey] = true;
    }
  }

  return next;
};

export const normalizeClearSelection = (selection: ClearDataSelection): ClearDataSelection => {
  if (!selection.students) return { ...selection };
  const normalized = { ...selection };
  for (const depKey of STUDENT_DEPENDENT_CLEAR_KEYS) {
    normalized[depKey] = true;
  }
  return normalized;
};

export const getSelectedClearCategoryCount = (selection: ClearDataSelection): number =>
  CLEAR_DATA_CATEGORIES.filter((cat) => Boolean(selection[cat.key])).length;

export interface ClearCategorySummary {
  count: number;
  detailText: string;
}

const hasAnyGradeContent = (gradeItem: any): boolean => {
  if (!gradeItem || typeof gradeItem !== 'object') return false;
  const finals = gradeItem.finalGrades || {};
  for (const val of Object.values(finals)) {
    if (val !== null && val !== undefined && String(val).trim() !== '') return true;
  }
  const detailed = gradeItem.detailedGrades || {};
  for (const subjData of Object.values(detailed) as any[]) {
    if (!subjData || typeof subjData !== 'object') continue;
    if (subjData.sts !== null && subjData.sts !== undefined && String(subjData.sts).trim() !== '') return true;
    if (subjData.sas !== null && subjData.sas !== undefined && String(subjData.sas).trim() !== '') return true;
    if (Array.isArray(subjData.slm)) {
      for (const slm of subjData.slm) {
        if (Array.isArray(slm?.scores) && slm.scores.some((sc: any) => sc !== null && sc !== undefined && String(sc).trim() !== '')) {
          return true;
        }
      }
    }
    if (subjData.descriptions && (subjData.descriptions.highest?.trim() || subjData.descriptions.lowest?.trim())) {
      return true;
    }
  }
  return false;
};

const isSettingsCustomized = (settings: any, learningObjectives: any): boolean => {
  if (learningObjectives && Object.keys(learningObjectives).length > 0) return true;
  if (!settings || typeof settings !== 'object') return false;

  const textKeys = [
    'nama_dinas_pendidikan',
    'nama_sekolah',
    'npsn',
    'alamat_sekolah',
    'nama_kelas',
    'tahun_ajaran',
    'semester',
    'nama_kepala_sekolah',
    'nama_wali_kelas',
    'cocurricular_theme',
  ];
  for (const key of textKeys) {
    if (typeof settings[key] === 'string' && settings[key].trim() !== '') {
      return true;
    }
  }
  for (const imgKey of IMAGE_KEYS) {
    if (settings[imgKey]) return true;
  }
  if (Array.isArray(settings.kop_layout) && settings.kop_layout.length > 0) return true;
  if (Array.isArray(settings.piagam_layout) && settings.piagam_layout.length > 0) return true;
  return false;
};

export const getClearDataSummaries = (): Record<ClearDataCategoryKey, ClearCategorySummary> => {
  const students = useStudentsStore.getState().students || [];
  const grades = useNilaiStore.getState().grades || [];
  const formativeJournal = useFormativeStore.getState().formativeJournal || {};
  const cocurricularData = useCocurricularStore.getState().cocurricularData || {};
  const studentExtracurriculars = useExtracurricularStore.getState().studentExtracurriculars || [];
  const attendance = useAttendanceStore.getState().attendance || [];
  const notes = useNotesStore.getState().notes || {};
  const settings = useSettingsStore.getState().settings;
  const learningObjectives = useCurriculumStore.getState().learningObjectives;

  const filledGradesCount = grades.filter(hasAnyGradeContent).length;

  let formativeCount = 0;
  for (const entries of Object.values(formativeJournal)) {
    if (Array.isArray(entries)) {
      formativeCount += entries.length;
    }
  }

  const cocurricularCount = Object.values(cocurricularData).filter((item: any) => {
    if (!item || typeof item !== 'object') return false;
    const ratings = item.dimensionRatings || {};
    const hasRating = Object.entries(ratings).some(([key, v]) => {
      if (key === 'manualDescription') {
        return typeof v === 'string' && v.trim() !== '';
      }
      return typeof v === 'string' ? v.trim() !== '' && v.trim() !== '-' : Boolean(v);
    });
    const hasManual = typeof item.manualDescription === 'string' && item.manualDescription.trim() !== '';
    const hasCustom = typeof item.customDescription === 'string' && item.customDescription.trim() !== '';
    return hasRating || hasManual || hasCustom;
  }).length;

  const extraCount = studentExtracurriculars.filter((se: any) => {
    const hasActivity = Array.isArray(se?.assignedActivities) && se.assignedActivities.some((a: any) => a !== null && a !== '');
    const hasDesc = se?.descriptions && Object.values(se.descriptions).some((d: any) => typeof d === 'string' && d.trim() !== '');
    return hasActivity || hasDesc;
  }).length;

  const attendanceCount = attendance.filter(
    (a: any) => a && (a.sakit !== null && a.sakit !== undefined || a.izin !== null && a.izin !== undefined || a.alpa !== null && a.alpa !== undefined)
  ).length;

  const notesCount = Object.values(notes).filter(
    (n) => typeof n === 'string' && n.trim() !== ''
  ).length;

  const customizedSettings = isSettingsCustomized(settings, learningObjectives);

  return {
    students: {
      count: students.length,
      detailText: students.length > 0 ? `${students.length} siswa` : 'Kosong',
    },
    grades: {
      count: filledGradesCount,
      detailText: filledGradesCount > 0 ? `${filledGradesCount} data nilai siswa` : 'Kosong',
    },
    formative: {
      count: formativeCount,
      detailText: formativeCount > 0 ? `${formativeCount} catatan formatif` : 'Kosong',
    },
    cocurricular: {
      count: cocurricularCount,
      detailText: cocurricularCount > 0 ? `${cocurricularCount} data kokurikuler` : 'Kosong',
    },
    studentExtracurriculars: {
      count: extraCount,
      detailText: extraCount > 0 ? `${extraCount} data ekstra siswa` : 'Kosong',
    },
    attendance: {
      count: attendanceCount,
      detailText: attendanceCount > 0 ? `${attendanceCount} data absensi` : 'Kosong',
    },
    notes: {
      count: notesCount,
      detailText: notesCount > 0 ? `${notesCount} catatan` : 'Kosong',
    },
    settingsAndCurriculum: {
      count: customizedSettings ? 1 : 0,
      detailText: customizedSettings ? 'Terisi (reset ke bawaan)' : 'Pengaturan bawaan',
    },
  };
};

const fetchDefaultPresetExtracurriculars = async (): Promise<any[]> => {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return [];
  }
  try {
    const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    const presetsUrl = baseUrl.endsWith('/') ? `${baseUrl}presets.json` : `${baseUrl}/presets.json`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(presetsUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.extracurriculars)) {
        return json.extracurriculars;
      }
    }
  } catch {
    // Fallback gracefully to empty array if offline or unavailable
  }
  return [];
};

const createFreshInitialSettings = () => ({
  ...initialSettings,
  predikats: { ...initialSettings.predikats },
  qualitativeGradingMap: { ...initialSettings.qualitativeGradingMap },
  gradeCalculation: {},
  slmVisibility: {},
  slmRegistry: {},
  kop_layout: [],
  piagam_layout: [],
});

export interface ExecuteSelectiveClearResult {
  clearedKeys: ClearDataCategoryKey[];
  clearedCount: number;
}

export const executeSelectiveDataClear = async (
  selection: ClearDataSelection
): Promise<ExecuteSelectiveClearResult> => {
  const effective = normalizeClearSelection(selection);
  const clearedKeys = CLEAR_DATA_CATEGORIES
    .map((c) => c.key)
    .filter((key) => effective[key]);

  if (clearedKeys.length === 0) {
    return { clearedKeys: [], clearedCount: 0 };
  }

  flushRegisteredInputs();

  const hasIndexedDB = typeof indexedDB !== 'undefined';

  // 1. Clear Students first so grade sync coordinators do not recreate empty grade shells when both are cleared
  if (effective.students) {
    useStudentsStore.getState().setAllStudentPhotoUrls({});
    useStudentsStore.getState().setStudents([]);
    usePrintStore.getState().setSelectedStudentId('all');
    useTableHistoryStore.getState().clearScopeHistory('siswa');
    if (hasIndexedDB) {
      await cleanupUnusedStudentPhotosInDB(new Set());
    }
  }

  // 2. Clear Student-Dependent Academic & Rapor Stores
  if (effective.grades) {
    useNilaiStore.getState().setGrades([]);
    useNilaiHistoryStore.getState().clearAllHistory();
  }

  if (effective.formative) {
    useFormativeStore.getState().setFormativeJournal({});
  }

  if (effective.cocurricular) {
    useCocurricularStore.getState().setCocurricularData({});
    useTableHistoryStore.getState().clearScopeHistory('kokurikuler');
  }

  if (effective.studentExtracurriculars) {
    useExtracurricularStore.getState().setStudentExtracurriculars([]);
    useTableHistoryStore.getState().clearScopeHistory('ekstrakurikuler');
  }

  if (effective.attendance) {
    useAttendanceStore.getState().setAttendance([]);
    useTableHistoryStore.getState().clearScopeHistory('absensi');
  }

  if (effective.notes) {
    useNotesStore.getState().setNotes({});
    useTableHistoryStore.getState().clearScopeHistory('catatan');
  }

  // 3. Reset Settings, Images, Subjects, Extracurricular Presets & Curriculum back to initial app defaults
  if (effective.settingsAndCurriculum) {
    const currentSettings = useSettingsStore.getState().settings;
    if (currentSettings && typeof currentSettings === 'object') {
      for (const imgKey of IMAGE_KEYS) {
        const val = currentSettings[imgKey];
        if (typeof val === 'string' && val.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(val);
          } catch {
            // Ignore invalid URL revocation
          }
        }
      }
    }

    if (hasIndexedDB) {
      await Promise.allSettled(IMAGE_KEYS.map((key) => deleteImageFromDB(key)));
    }

    useSettingsStore.getState().setSettings(createFreshInitialSettings());
    useSettingsStore.getState().setSubjects(defaultSubjects.map((s) => ({ ...s })));

    const defaultExtras = await fetchDefaultPresetExtracurriculars();
    useSettingsStore.getState().setExtracurriculars(defaultExtras);

    useCurriculumStore.getState().setLearningObjectives({});
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      await useCurriculumStore.getState().loadPredefinedCurriculum(6).catch(() => null);
    }
  }

  await flushAllPendingWrites();
  useSummaryStore.getState().recomputeSummary();

  return {
    clearedKeys,
    clearedCount: clearedKeys.length,
  };
};
