import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  computeCompetitionRanksWithTies,
  computeTiedRankSet,
} from '../utils/nilaiHelpers';

describe('Tied / Twin Ranking Logic (computeCompetitionRanksWithTies & computeTiedRankSet)', () => {
  it('assigns competition ranks and marks tied ranks across multiple students including 0/empty totals', () => {
    const input = [
      { id: 's1', total: 850 },
      { id: 's2', total: 900 },
      { id: 's3', total: 850 },
      { id: 's4', total: 0 },
      { id: 's5', total: 0 },
      { id: 's6', total: 780 },
    ];

    const ranked = computeCompetitionRanksWithTies(input);

    // s2 = 900 -> rank 1 (unique)
    expect(ranked[1]).toMatchObject({ id: 's2', rank: 1, isTiedRank: false });
    // s1 & s3 = 850 -> rank 2 (tied)
    expect(ranked[0]).toMatchObject({ id: 's1', rank: 2, isTiedRank: true });
    expect(ranked[2]).toMatchObject({ id: 's3', rank: 2, isTiedRank: true });
    // s6 = 780 -> rank 4 (unique)
    expect(ranked[5]).toMatchObject({ id: 's6', rank: 4, isTiedRank: false });
    // s4 & s5 = 0 -> rank 5 (tied, included!)
    expect(ranked[3]).toMatchObject({ id: 's4', rank: 5, isTiedRank: true });
    expect(ranked[4]).toMatchObject({ id: 's5', rank: 5, isTiedRank: true });
  });

  it('handles all-zero totals, single zero total, and empty arrays accurately', () => {
    expect(computeCompetitionRanksWithTies([])).toEqual([]);

    const singleZero = computeCompetitionRanksWithTies([{ id: 'only', total: 0 }]);
    expect(singleZero).toEqual([{ id: 'only', total: 0, rank: 1, isTiedRank: false }]);

    const allZero = computeCompetitionRanksWithTies([
      { id: 'a', total: 0 },
      { id: 'b', total: 0 },
      { id: 'c', total: 0 },
    ]);
    expect(allZero.map((x) => ({ rank: x.rank, isTiedRank: x.isTiedRank }))).toEqual([
      { rank: 1, isTiedRank: true },
      { rank: 1, isTiedRank: true },
      { rank: 1, isTiedRank: true },
    ]);
  });

  it('builds tied rank lookup set cleanly for fallback rendering', () => {
    const set = computeTiedRankSet([
      { rank: 1 },
      { rank: 1 },
      { rank: 3 },
      { rank: 4 },
      { rank: 4 },
      { rank: 4 },
      { rank: null },
    ]);
    expect(Array.from(set).sort((a, b) => a - b)).toEqual([1, 4]);
  });
});

describe('Tied Rank Highlight Priority & Wiring in Data Nilai Keseluruhan & Print Leger', () => {
  const readSrc = (relPath: string) => readFileSync(resolve(process.cwd(), relPath), 'utf-8');

  it('wires tied-rank light-purple highlighting exclusively to No/Rank and Name cells in Data Nilai Keseluruhan with Missing > BelowKKM > TiedRank priority', () => {
    const logic = readSrc('src/components/DataNilai/useNilaiKeseluruhanLogic.ts');
    const row = readSrc('src/components/DataNilai/KeseluruhanTableRow.tsx');
    const controls = readSrc('src/components/DataNilai/HighlightControls.tsx');
    const view = readSrc('src/components/DataNilai/NilaiKeseluruhanView.tsx');

    expect(logic).toContain('computeCompetitionRanksWithTies(dataWithCalculations,');
    expect(logic).toContain('showTiedRankHighlight');
    expect(logic).not.toContain('student.total > 0 ? rank : "-"');

    expect(controls).toContain('Ranking Kembar');
    expect(controls).toContain('bg-purple-100');

    expect(view).toContain('showTiedRankHighlight={showTiedRankHighlight}');
    expect(view).toContain('setShowTiedRankHighlight={setShowTiedRankHighlight}');

    // Verify exact priority ordering in KeseluruhanTableRow:
    // isStudentMissing (amber) -> isStudentFailing (rose) -> isStudentTiedRank (purple)
    const missingIdx = row.indexOf('isStudentMissing\n      ? "bg-amber-100');
    const failingIdx = row.indexOf(': isStudentFailing\n        ? "bg-rose-100');
    const tiedIdx = row.indexOf(': isStudentTiedRank\n          ? "bg-purple-100');
    expect(missingIdx).toBeGreaterThan(-1);
    expect(failingIdx).toBeGreaterThan(missingIdx);
    expect(tiedIdx).toBeGreaterThan(failingIdx);

    // Light purple highlight class should only appear once (inside studentHighlightClass for col 0 & col 1)
    expect(row.match(/bg-purple-100/g)?.length).toBe(1);
  });

  it('highlights full row in light purple for tied ranks in Print Leger and PDF export with Missing > BelowKKM > TiedRank > Top10 priority', () => {
    const legerLogic = readSrc('src/components/PrintLeger/usePrintLegerPageLogic.ts');
    const legerTable = readSrc('src/components/PrintLeger/LegerTable.tsx');
    const pdfTypes = readSrc('src/types/pdfExport.ts');
    const pdfGen = readSrc('src/workers/pdfVectorGenerator.ts');

    expect(legerLogic).toContain('computeCompetitionRanksWithTies(dataWithScores,');
    expect(legerLogic).toContain('isTiedRank: row.isTiedRank');
    expect(pdfTypes).toContain('isTiedRank?: boolean;');

    // LegerTable row priority: isTiedRank -> bg-purple-100 before rank === 1..10
    const tiedRowIdx = legerTable.indexOf("if (isTiedRank) return 'bg-purple-100';");
    const rank1RowIdx = legerTable.indexOf("if (rank === 1) return 'bg-yellow-200';");
    expect(tiedRowIdx).toBeGreaterThan(-1);
    expect(rank1RowIdx).toBeGreaterThan(tiedRowIdx);
    expect(legerTable).toContain('getRankColor(student.rank, student.isTiedRank)');
    expect(legerTable).toContain('bg-amber-100');
    expect(legerTable).toContain('bg-rose-100');

    // Vector PDF generator mirrors exact row & subject cell priority
    const pdfTiedIdx = pdfGen.indexOf('if (isTiedRank) pdf.setFillColor(243, 232, 255);');
    const pdfRank1Idx = pdfGen.indexOf('else if (student.rank === 1) pdf.setFillColor(254, 240, 138);');
    expect(pdfTiedIdx).toBeGreaterThan(-1);
    expect(pdfRank1Idx).toBeGreaterThan(pdfTiedIdx);
    expect(pdfGen).toContain('computeTiedRankSet');
    expect(pdfGen).toContain('pdf.setFillColor(254, 243, 199);');
    expect(pdfGen).toContain('pdf.setFillColor(255, 228, 230);');
  });
});
