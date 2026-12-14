import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defaultSubjects, initialSettings } from '../constants';
import {
  buildCanonicalDisplaySubjects,
  computeCompetitionRanksWithTies,
  resolveStudentDisplayGrades,
  SUBJECT_TIE_BREAKER_ORDER,
} from '../utils/nilaiHelpers';

describe('Ranking Tie-Breaker Engine', () => {
  it('keeps equal totals tied with isTiedRank: true when mode is none (default)', () => {
    const items = [
      { id: 'a', total: 270, grades: { PABP: 95, PP: 90, BIndo: 85 } },
      { id: 'b', total: 270, grades: { PABP: 85, PP: 90, BIndo: 95 } },
      { id: 'c', total: 240, grades: { PABP: 80, PP: 80, BIndo: 80 } },
    ];

    const ranked = computeCompetitionRanksWithTies(items, {
      tieBreakerMode: 'none',
      subjectIds: ['PABP', 'PP', 'BIndo'],
    });

    expect(ranked[0]).toMatchObject({ id: 'a', rank: 1, isTiedRank: true });
    expect(ranked[1]).toMatchObject({ id: 'b', rank: 1, isTiedRank: true });
    expect(ranked[2]).toMatchObject({ id: 'c', rank: 3, isTiedRank: false });
  });

  it('Mode 1 (highest_count): breaks ties by count of subjects achieving class highest score (> 0)', () => {
    // Class maxes: PABP=95, PP=92, BIndo=90, MTK=95
    // a: 95 + 88 + 90 + 95 = 368 -> hits class max in 3 subjects (PABP, BIndo, MTK)
    // b: 92 + 92 + 89 + 95 = 368 -> hits class max in 2 subjects (PP, MTK)
    // c: 96? no let's make c lower total so class max stays deterministic:
    // c: 80 + 80 + 80 + 80 = 320 -> hits class max in 0 subjects
    const items = [
      { id: 'b', total: 368, grades: { PABP: 92, PP: 92, BIndo: 89, MTK: 95 } },
      { id: 'a', total: 368, grades: { PABP: 95, PP: 88, BIndo: 90, MTK: 95 } },
      { id: 'c', total: 320, grades: { PABP: 80, PP: 80, BIndo: 80, MTK: 80 } },
    ];

    const ranked = computeCompetitionRanksWithTies(items, {
      tieBreakerMode: 'highest_count',
      subjectIds: ['PABP', 'PP', 'BIndo', 'MTK'],
    });

    const map = new Map(ranked.map((r) => [r.id, r]));
    expect(map.get('a')).toMatchObject({ rank: 1, isTiedRank: false });
    expect(map.get('b')).toMatchObject({ rank: 2, isTiedRank: false });
    expect(map.get('c')).toMatchObject({ rank: 3, isTiedRank: false });
  });

  it('Mode 1 (highest_count): leaves students tied when highest-count is also identical (including all-zero / empty)', () => {
    // Both a and b hit class max in 1 subject and have total 180
    const items = [
      { id: 'a', total: 180, grades: { PABP: 95, PP: 85 } },
      { id: 'b', total: 180, grades: { PABP: 85, PP: 95 } },
      { id: 'z1', total: 0, grades: {} },
      { id: 'z2', total: 0, grades: { PABP: 0, PP: 0 } },
    ];

    const ranked = computeCompetitionRanksWithTies(items, {
      tieBreakerMode: 'highest_count',
      subjectIds: ['PABP', 'PP'],
    });

    const map = new Map(ranked.map((r) => [r.id, r]));
    expect(map.get('a')).toMatchObject({ rank: 1, isTiedRank: true });
    expect(map.get('b')).toMatchObject({ rank: 1, isTiedRank: true });
    // Even if another student had 0 max, 0 does not count as achieving class max (> 0)
    expect(map.get('z1')).toMatchObject({ rank: 3, isTiedRank: true });
    expect(map.get('z2')).toMatchObject({ rank: 3, isTiedRank: true });
  });

  it('Mode 2 (subject_order): evaluates exact subject order PABP -> PP -> BIndo -> MTK -> IPAS -> SB -> PJOK -> BIng -> Mulok -> KodingAI', () => {
    expect(SUBJECT_TIE_BREAKER_ORDER).toEqual([
      'PABP',
      'PP',
      'BIndo',
      'MTK',
      'IPAS',
      'SB',
      'PJOK',
      'BIng',
      'Mulok',
      'KodingAI',
    ]);

    // Total equal (900) for two students; identical PABP..IPAS, differs at SB (88 vs 85)
    const base = {
      PABP: 90,
      PP: 90,
      BIndo: 90,
      MTK: 90,
      IPAS: 90,
      PJOK: 90,
      BIng: 90,
      Mulok: 90,
    };

    const sHighSB = { id: 'highSB', total: 895, grades: { ...base, SB: 90, PJOK: 85, KodingAI: 90 } };
    const sLowSB = { id: 'lowSB', total: 895, grades: { ...base, SB: 85, PJOK: 90, KodingAI: 90 } };

    const ranked = computeCompetitionRanksWithTies([sLowSB, sHighSB], {
      tieBreakerMode: 'subject_order',
      subjectIds: [...SUBJECT_TIE_BREAKER_ORDER],
    });

    const map = new Map(ranked.map((r) => [r.id, r]));
    expect(map.get('highSB')).toMatchObject({ rank: 1, isTiedRank: false });
    expect(map.get('lowSB')).toMatchObject({ rank: 2, isTiedRank: false });
  });

  it('Mode 2 (subject_order): uses KodingAI only when KKA is active and skips it when KKA is inactive', () => {
    const common = {
      PABP: 90,
      PP: 90,
      BIndo: 90,
      MTK: 90,
      IPAS: 90,
      SB: 90,
      PJOK: 90,
      BIng: 90,
      Mulok: 90,
    };

    const itemsWithKka = [
      { id: 'a', total: 900, grades: { ...common, KodingAI: 92 } },
      { id: 'b', total: 900, grades: { ...common, KodingAI: 88 } },
    ];

    // Total equal when KodingAI is excluded
    const itemsWithoutKka = [
      { id: 'a', total: 810, grades: { ...common, KodingAI: 92 } },
      { id: 'b', total: 810, grades: { ...common, KodingAI: 88 } },
    ];

    const activeSubjectIdsWithKka = buildCanonicalDisplaySubjects(defaultSubjects).map((s) => s.id);
    expect(activeSubjectIdsWithKka).toContain('KodingAI');

    const rankedWithKka = computeCompetitionRanksWithTies(itemsWithKka, {
      tieBreakerMode: 'subject_order',
      subjectIds: activeSubjectIdsWithKka,
    });
    expect(rankedWithKka.find((x) => x.id === 'a')).toMatchObject({ rank: 1, isTiedRank: false });
    expect(rankedWithKka.find((x) => x.id === 'b')).toMatchObject({ rank: 2, isTiedRank: false });

    const subjectsWithoutKka = defaultSubjects.map((s) =>
      s.id === 'KodingAI' ? { ...s, active: false } : s,
    );
    const activeSubjectIdsNoKka = buildCanonicalDisplaySubjects(subjectsWithoutKka).map((s) => s.id);
    expect(activeSubjectIdsNoKka).not.toContain('KodingAI');

    const rankedWithoutKka = computeCompetitionRanksWithTies(itemsWithoutKka, {
      tieBreakerMode: 'subject_order',
      subjectIds: activeSubjectIdsNoKka,
    });
    expect(rankedWithoutKka.find((x) => x.id === 'a')).toMatchObject({ rank: 1, isTiedRank: true });
    expect(rankedWithoutKka.find((x) => x.id === 'b')).toMatchObject({ rank: 1, isTiedRank: true });
  });

  it('Combined mode: applies highest_count first, falls back to subject_order, and keeps exact ties marked purple', () => {
    // Class maxes across 3 subjects: PABP=98, PP=96, BIndo=95
    // s1 (total 278): { PABP: 98(max), PP: 96(max), BIndo: 84 } -> 2 maxes
    // s2 (total 278): { PABP: 98(max), PP: 85, BIndo: 95(max) } -> 2 maxes (tie on Mode 1 -> Mode 2 checks PP: 96 > 85 -> s1 beats s2!)
    // s3 (total 278): { PABP: 98(max), PP: 90, BIndo: 90 } -> 1 max (loses on Mode 1 to s1 and s2!)
    // s4 & s5: exact identical scores -> remain tied
    const items = [
      { id: 's3', total: 278, grades: { PABP: 98, PP: 90, BIndo: 90 } },
      { id: 's2', total: 278, grades: { PABP: 98, PP: 85, BIndo: 95 } },
      { id: 's1', total: 278, grades: { PABP: 98, PP: 96, BIndo: 84 } },
      { id: 's4', total: 240, grades: { PABP: 80, PP: 80, BIndo: 80 } },
      { id: 's5', total: 240, grades: { PABP: 80, PP: 80, BIndo: 80 } },
    ];

    const ranked = computeCompetitionRanksWithTies(items, {
      tieBreakerMode: 'combined',
      subjectIds: ['PABP', 'PP', 'BIndo'],
    });

    const map = new Map(ranked.map((r) => [r.id, r]));
    expect(map.get('s1')).toMatchObject({ rank: 1, isTiedRank: false });
    expect(map.get('s2')).toMatchObject({ rank: 2, isTiedRank: false });
    expect(map.get('s3')).toMatchObject({ rank: 3, isTiedRank: false });
    expect(map.get('s4')).toMatchObject({ rank: 4, isTiedRank: true });
    expect(map.get('s5')).toMatchObject({ rank: 4, isTiedRank: true });
  });

  it('normalizes grouped Agama, Seni Budaya, and Muatan Lokal subjects consistently across students', () => {
    const activeSubjects = defaultSubjects.filter((s) => s.active);
    const displaySubjects = buildCanonicalDisplaySubjects(activeSubjects);

    expect(displaySubjects.map((s) => s.id)).toEqual([
      'PABP',
      'PP',
      'BIndo',
      'MTK',
      'IPAS',
      'SB',
      'PJOK',
      'BIng',
      'Mulok',
      'KodingAI',
    ]);

    const resolved = resolveStudentDisplayGrades(
      { id: 'st1', agama: 'Hindu' },
      {
        PAHindu: 92,
        PAIslam: 70, // should be ignored for Hindu student
        PP: 88,
        SeniRupa: 85,
        BBali: 91,
        KodingAI: 94,
      },
      activeSubjects,
      displaySubjects,
    );

    expect(resolved.grades.PABP).toBe(92);
    expect(resolved.grades.SB).toBe(85);
    expect(resolved.grades.Mulok).toBe(91);
    expect(resolved.grades.KodingAI).toBe(94);
    expect(resolved.total).toBe(92 + 88 + 85 + 91 + 94);
    expect(resolved.subjectCount).toBe(5);
  });
});

describe('Tie-Breaker Settings & Report Page Wiring', () => {
  const readSrc = (relPath: string) => readFileSync(resolve(process.cwd(), relPath), 'utf-8');

  it('includes tieBreakerMode default in initialSettings and exposes all 4 modes in Settings > Sistem', () => {
    expect(initialSettings.tieBreakerMode).toBe('none');

    const tab = readSrc('src/components/Settings/SettingsSistemTab.tsx');
    expect(tab).toContain('Penentuan Peringkat Kembar');
    expect(tab).toContain('name="tieBreakerMode"');
    expect(tab).toContain("'none'");
    expect(tab).toContain("'highest_count'");
    expect(tab).toContain("'subject_order'");
    expect(tab).toContain("'combined'");
  });

  it('separates Pengaturan Nilai and Pengaturan Sistem into distinct tabs with the correct labels and subcomponents', () => {
    const logicSrc = readSrc('src/components/Settings/useSettingsPageLogic.ts');
    const pageSrc = readSrc('src/components/SettingsPage.tsx');
    const nilaiTab = readSrc('src/components/Settings/SettingsPenilaianTab.tsx');
    const sistemTab = readSrc('src/components/Settings/SettingsSistemTab.tsx');

    // Verify 5 tabs in useSettingsPageLogic
    expect(logicSrc).toContain("id: 'penilaian', label: 'Pengaturan Nilai'");
    expect(logicSrc).toContain("id: 'sistem', label: 'Pengaturan Sistem'");

    // Verify SettingsPage renders both tabs
    expect(pageSrc).toContain("activeTab === 'penilaian'");
    expect(pageSrc).toContain('<SettingsPenilaianTab');
    expect(pageSrc).toContain("activeTab === 'sistem'");
    expect(pageSrc).toContain('<SettingsSistemTab');

    // Pengaturan Nilai contains grading inputs, predicates, and calculation methods, but no system preferences
    expect(nilaiTab).toContain('Tampilan Input Nilai');
    expect(nilaiTab).toContain('Rentang Nilai (Predikat)');
    expect(nilaiTab).toContain('Cara Pengolahan Nilai Akhir Mapel');
    expect(nilaiTab).not.toContain('Penentuan Peringkat Kembar');
    expect(nilaiTab).not.toContain('Preferensi Sistem');

    // Pengaturan Sistem contains tie breaker and system preferences
    expect(sistemTab).toContain('Penentuan Peringkat Kembar');
    expect(sistemTab).toContain('Preferensi Sistem');
    expect(sistemTab).toContain('Olah Nilai Otomatis');
    expect(sistemTab).toContain('Pengingat Keluar Aplikasi');
    expect(sistemTab).toContain('Kosongkan Data Aplikasi');
  });

  it('wires tieBreakerMode consistently across Data Nilai, Print Leger, Print Piagam, Print Rapor, and Catatan Wali Kelas', () => {
    const dataNilai = readSrc('src/components/DataNilai/useNilaiKeseluruhanLogic.ts');
    const leger = readSrc('src/components/PrintLeger/usePrintLegerPageLogic.ts');
    const piagam = readSrc('src/components/PrintPiagam/usePrintPiagamPageLogic.ts');
    const rapor = readSrc('src/components/PrintRapor/usePrintRaporPageLogic.ts');
    const catatan = readSrc('src/components/CatatanWaliKelas/useCatatanWaliKelasPageLogic.ts');

    for (const src of [dataNilai, leger, piagam, rapor, catatan]) {
      expect(src).toContain('buildCanonicalDisplaySubjects');
      expect(src).toContain('resolveStudentDisplayGrades');
      expect(src).toContain('computeCompetitionRanksWithTies');
      expect(src).toContain('settings?.tieBreakerMode');
    }
  });
});
