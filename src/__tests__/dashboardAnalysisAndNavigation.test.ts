import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computeSummarySnapshot } from '../stores/useSummaryStore';
import { useUiStore } from '../stores/useUiStore';
import {
  alignRowBelowStickyHeader,
  HEADER_CLEARANCE_PX,
} from '../hooks/useNavigationHighlight';

const makeSubjects = () => [
  { id: 'MTK', label: 'MTK', fullName: 'Matematika', active: true },
  { id: 'BIN', label: 'BIN', fullName: 'Bahasa Indonesia', active: true },
];

const makeCompleteSettings = (overrides: Record<string, any> = {}) => ({
  nama_sekolah: 'SDN 1 Contoh',
  nama_kelas: '6A',
  tahun_ajaran: '2026/2027',
  semester: 'Ganjil',
  nama_wali_kelas: 'Budi Santoso, S.Pd',
  predikats: { a: 90, b: 80, c: 70 },
  tieBreakerMode: 'none',
  ...overrides,
});

const makeStudent = (id: string, name: string, agama = 'Islam') => ({
  id,
  namaLengkap: name,
  namaPanggilan: name.split(' ')[0],
  nisn: '001',
  nis: '101',
  tempatLahir: 'Denpasar',
  tanggalLahir: '2014-01-01',
  jenisKelamin: 'Laki-laki',
  agama,
  pendidikanSebelumnya: 'TK',
  alamatSiswa: 'Jl. Merdeka',
  namaAyah: 'Ayah',
  namaIbu: 'Ibu',
  pekerjaanAyah: 'Swasta',
  pekerjaanIbu: 'Swasta',
  alamatOrangTuaJalan: 'Jl. Merdeka',
  alamatOrangTuaKelurahan: 'Padang',
  alamatOrangTuaKecamatan: 'Barat',
  alamatOrangTuaKota: 'Denpasar',
  alamatOrangTuaProvinsi: 'Bali',
});

describe('Dashboard Analisis Data: Ranking Kembar & Navigation Metadata', () => {
  it('emits one tied-rank card per tied student including total 0 or empty scores', () => {
    const students = [
      makeStudent('s1', 'Ani Pertama'),
      makeStudent('s2', 'Budi Kembar'),
      makeStudent('s3', 'Citra Kembar'),
      makeStudent('s4', 'Dedi KosongA'),
      makeStudent('s5', 'Eka KosongB'),
    ];
    const grades = [
      { studentId: 's1', finalGrades: { MTK: 95, BIN: 95 } }, // total 190 -> rank 1 unique
      { studentId: 's2', finalGrades: { MTK: 80, BIN: 90 } }, // total 170 -> rank 2 tied
      { studentId: 's3', finalGrades: { MTK: 90, BIN: 80 } }, // total 170 -> rank 2 tied
      { studentId: 's4', finalGrades: {} },                    // total 0 -> rank 4 tied
      // s5 has no grade record at all                         // total 0 -> rank 4 tied
    ];

    const snapshot = computeSummarySnapshot({
      students,
      settings: makeCompleteSettings({ tieBreakerMode: 'none' }),
      subjects: makeSubjects(),
      grades,
      cocurricularData: {},
      studentExtracurriculars: [],
      attendance: [],
      notes: {},
    });

    const tiedAlerts = snapshot.academicAlerts.filter((a) => a.status === 'tied');
    // One card per tied student (s2, s3, s4, s5) and NOT s1
    expect(tiedAlerts.map((a) => a.studentId)).toEqual(['s2', 's3', 's4', 's5']);
    tiedAlerts.forEach((alert) => {
      expect(alert.targetPage).toBe('DATA_NILAI');
      expect(alert.subjectId).toBe('keseluruhan');
      expect(alert.intent).toBe('tied_rank');
      expect(alert.targetAnchor).toBe(alert.studentId);
      expect(alert.actionText).toBeNull();
      expect(alert.description).toBe('');
      expect(alert.inlinePrefix).toBe('Ranking kembar:');
      expect(alert.inlineItems).toHaveLength(1);
      expect(alert.inlineItems?.[0]).toMatchObject({
        label: 'Peringkat kembar (2)',
        targetPage: 'DATA_NILAI',
        subjectId: 'keseluruhan',
        studentId: alert.studentId,
        intent: 'tied_rank',
      });
    });
  });

  it('respects tieBreakerMode when ties are broken by subject order', () => {
    const students = [
      makeStudent('s2', 'Budi'),
      makeStudent('s3', 'Citra'),
    ];
    const subjects = [
      { id: 'BIndo', label: 'B. Indo', fullName: 'Bahasa Indonesia', active: true },
      { id: 'MTK', label: 'MTK', fullName: 'Matematika', active: true },
    ];
    const grades = [
      { studentId: 's2', finalGrades: { BIndo: 90, MTK: 80 } }, // total 170, BIndo higher
      { studentId: 's3', finalGrades: { BIndo: 80, MTK: 90 } }, // total 170, MTK higher
    ];

    const untiedSnapshot = computeSummarySnapshot({
      students,
      settings: makeCompleteSettings({ tieBreakerMode: 'subject_order' }),
      subjects,
      grades,
      cocurricularData: {},
      studentExtracurriculars: [],
      attendance: [],
      notes: {},
    });

    expect(untiedSnapshot.academicAlerts.filter((a) => a.status === 'tied')).toHaveLength(0);
  });

  it('populates studentId, fieldKey, and navigation intents for missing and below-KKM alerts', () => {
    const student = {
      ...makeStudent('stu-1', 'Sari'),
      nisn: '', // missing field
    };
    const snapshot = computeSummarySnapshot({
      students: [student],
      settings: makeCompleteSettings(),
      subjects: makeSubjects(),
      grades: [
        {
          studentId: 'stu-1',
          finalGrades: { MTK: 60 }, // below KKM (70), BIN missing
        },
      ],
      cocurricularData: {
        'stu-1': { dimensionRatings: { keimanan: 'BB' } },
      },
      studentExtracurriculars: [],
      attendance: [],
      notes: {},
    });

    const failingSubjectAlert = snapshot.academicAlerts.find(
      (a) => a.targetPage === 'DATA_NILAI' && a.status === 'attention'
    );
    expect(failingSubjectAlert).toMatchObject({
      studentId: 'stu-1',
      targetPage: 'DATA_NILAI',
      subjectId: 'MTK',
      intent: 'below_kkm',
    });

    const failingCoAlert = snapshot.academicAlerts.find(
      (a) => a.targetPage === 'DATA_KOKURIKULER' && a.status === 'attention'
    );
    expect(failingCoAlert).toMatchObject({
      studentId: 'stu-1',
      targetPage: 'DATA_KOKURIKULER',
      fieldKey: 'keimanan',
      intent: 'below_kkm_co',
    });

    const incompleteCard = snapshot.academicAlerts.find(
      (a) => a.status === 'incomplete' && a.studentId === 'stu-1'
    );
    expect(incompleteCard).toBeDefined();

    const missingProfileItem = incompleteCard!.missingItems?.find(
      (m) => m.targetPage === 'DATA_SISWA'
    );
    expect(missingProfileItem).toMatchObject({
      studentId: 'stu-1',
      targetPage: 'DATA_SISWA',
      fieldKey: 'nisn',
      intent: 'missing',
    });

    const missingGradeItem = incompleteCard!.missingItems?.find(
      (m) => m.targetPage === 'DATA_NILAI'
    );
    expect(missingGradeItem).toMatchObject({
      studentId: 'stu-1',
      targetPage: 'DATA_NILAI',
      subjectId: 'BIN',
      intent: 'missing',
    });
  });

  it('targets tab-mapel on settings when no subjects are active', () => {
    const snapshot = computeSummarySnapshot({
      students: [makeStudent('s1', 'Ani')],
      settings: makeCompleteSettings(),
      subjects: [{ id: 'MTK', label: 'MTK', fullName: 'Matematika', active: false }],
      grades: [],
      cocurricularData: {},
      studentExtracurriculars: [],
      attendance: [],
      notes: {},
    });

    const mapelCheck = snapshot.completenessChecks.find((c) => c.title === 'Data Nilai');
    expect(mapelCheck).toMatchObject({
      status: 'bad',
      targetPage: 'PENGATURAN',
      targetAnchor: 'tab-mapel',
    });
  });
});

describe('Navigation Target Store & Page Highlight Wiring', () => {
  it('tracks monotonic requestId and ignores stale clearNavigationTarget calls', () => {
    const store = useUiStore.getState();
    store.clearNavigationTarget();

    store.setNavigationTarget({
      page: 'DATA_NILAI',
      studentId: 's1',
      subjectId: 'keseluruhan',
      intent: 'tied_rank',
    });
    const first = useUiStore.getState().navigationTarget;
    expect(first).not.toBeNull();

    store.setNavigationTarget({
      page: 'DATA_SISWA',
      studentId: 's2',
      fieldKey: 'nisn',
      intent: 'missing',
    });
    const second = useUiStore.getState().navigationTarget;
    expect(second).not.toBeNull();
    expect(second!.requestId).toBeGreaterThan(first!.requestId);

    // Stale clear with first.requestId must NOT remove second target
    store.clearNavigationTarget(first!.requestId);
    expect(useUiStore.getState().navigationTarget?.requestId).toBe(second!.requestId);

    // Valid clear with second.requestId clears it cleanly
    store.clearNavigationTarget(second!.requestId);
    expect(useUiStore.getState().navigationTarget).toBeNull();
  });

  it('wires tied-rank card styling and destination navigation highlighting across all target pages', () => {
    const readSrc = (relPath: string) => readFileSync(resolve(process.cwd(), relPath), 'utf-8');

    const analysisItem = readSrc('src/components/Dashboard/AnalysisItem.tsx');
    expect(analysisItem).toContain('Ranking Kembar');
    expect(analysisItem).toContain('bg-purple-100');
    expect(analysisItem).toContain('bg-purple-200');
    expect(analysisItem).toContain('Ranking kembar:');

    const dashboardLogic = readSrc('src/components/Dashboard/useDashboardLogic.ts');
    expect(dashboardLogic).toContain('setNavigationTarget');
    expect(dashboardLogic).toContain('inlineItems');

    const keseluruhanView = readSrc('src/components/DataNilai/NilaiKeseluruhanView.tsx');
    expect(keseluruhanView).toContain('setSortBy("rank")');
    expect(keseluruhanView).toContain('readyToHighlight');

    const appTsx = readSrc('src/App.tsx');
    expect(appTsx).toContain('navigationTarget');

    const pages = [
      'src/components/DataNilai/NilaiKeseluruhanView.tsx',
      'src/components/DataNilai/NilaiTableView.tsx',
      'src/components/DataSiswaPage.tsx',
      'src/components/DataKokurikulerPage.tsx',
      'src/components/DataEkstrakurikulerPage.tsx',
      'src/components/DataAbsensiPage.tsx',
      'src/components/CatatanWaliKelasPage.tsx',
    ];
    pages.forEach((p) => {
      const content = readSrc(p);
      expect(content, `${p} should use useTableNavigationHighlight`).toContain('useTableNavigationHighlight');
    });

    const cardLogic = readSrc('src/components/DataNilai/useNilaiCardViewLogic.ts');
    expect(cardLogic).toContain('setIsSummativeModalOpen(true)');
    expect(cardLogic).toContain('navHighlight');

    const summativeModal = readSrc('src/components/DataNilai/SummativeModal.tsx');
    expect(summativeModal).toContain('clearNavigationTarget');
    expect(summativeModal).toContain('summative-row-');

    const settingsPage = readSrc('src/components/SettingsPage.tsx');
    expect(settingsPage).toContain('navigationTarget');
    expect(settingsPage).toContain('section-mapel');
    expect(settingsPage).toContain('nama_wali_kelas');

    const navHighlightSrc = readSrc('src/hooks/useNavigationHighlight.ts');
    expect(navHighlightSrc).toContain('scrollToIndexRef.current?.(rowIndex, "start")');
    expect(navHighlightSrc).toContain('alignRowBelowStickyHeader');
    expect(navHighlightSrc).toContain('pointerdown');
    expect(navHighlightSrc).toContain('focusin');
    expect(navHighlightSrc).not.toContain('scrollTarget.scrollIntoView');

    const virtualizerSrc = readSrc('src/hooks/useTableVirtualizer.ts');
    expect(virtualizerSrc).toContain('sizeMapRef.current.get');
    expect(virtualizerSrc).toContain('startIndexRef.current');
    expect(virtualizerSrc).toContain('setScrollTop(targetTop)');
  });

  it('aligns target row cleanly right below sticky thead when row is obscured above header or scrolled past below', () => {
    const thead = {
      getBoundingClientRect: () => ({ top: 100, bottom: 184, height: 84 }),
    };
    const table = {
      querySelector: (selector: string) => (selector === 'thead' ? thead : null),
    };

    // Case 1: Row is hidden underneath sticky thead (row.top = 150 < thead.bottom = 184)
    const scrollContainerUp: any = {
      scrollTop: 500,
      scrollHeight: 1500,
      clientHeight: 500,
      getBoundingClientRect: () => ({ top: 100, bottom: 600, height: 500 }),
    };
    const rowObscured: any = {
      closest: (sel: string) => (sel === 'table' ? table : null),
      getBoundingClientRect: () => ({ top: 150, bottom: 196, height: 46 }),
    };

    const deltaUp = alignRowBelowStickyHeader(rowObscured, scrollContainerUp);
    expect(deltaUp).toBe(184 + HEADER_CLEARANCE_PX - 150);
    expect(scrollContainerUp.scrollTop).toBe(500 - (184 + HEADER_CLEARANCE_PX - 150));

    // Case 2: Row is below visible viewport (row.top = 740 > thead.bottom = 184)
    const scrollContainerDown: any = {
      scrollTop: 100,
      scrollHeight: 1500,
      clientHeight: 500,
      getBoundingClientRect: () => ({ top: 100, bottom: 600, height: 500 }),
    };
    const rowBelow: any = {
      closest: (sel: string) => (sel === 'table' ? table : null),
      getBoundingClientRect: () => ({ top: 740, bottom: 786, height: 46 }),
    };

    const deltaDown = alignRowBelowStickyHeader(rowBelow, scrollContainerDown);
    expect(deltaDown).toBe(740 - (184 + HEADER_CLEARANCE_PX));
    expect(scrollContainerDown.scrollTop).toBe(100 + (740 - (184 + HEADER_CLEARANCE_PX)));
  });
});
