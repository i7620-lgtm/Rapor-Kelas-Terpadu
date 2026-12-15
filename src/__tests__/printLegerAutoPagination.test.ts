import { describe, it, expect } from 'vitest';
import {
  PRINTER_MIN_MARGIN_CM,
  AESTHETIC_MARGIN_CM,
  LEGER_SINGLE_PAGE_TIERS,
  getLegerTierConfig,
  calculateLegerPagePartition,
} from '../components/PrintLeger/usePrintLegerPageLogic';
import { computeKopVisualHeightCm } from '../components/PrintLeger/LegerReportHeader';
import { buildVectorPdfArrayBuffer } from '../workers/pdfVectorGenerator';
import type { VectorLegerPayload } from '../types/pdfExport';

describe('Print Leger Adaptive Margin & Auto-Pagination', () => {
  describe('margin & tier configuration', () => {
    it('enforces 0.5 cm standard printer minimum margin and 1.5 cm aesthetic margin', () => {
      expect(PRINTER_MIN_MARGIN_CM).toBe(0.5);
      expect(AESTHETIC_MARGIN_CM).toBe(1.5);
    });

    it('progressively steps from 1.5 cm aesthetic margins to 0.5 cm margins before compressing density', () => {
      expect(LEGER_SINGLE_PAGE_TIERS.map((t) => t.mode)).toEqual([
        'single_standard',
        'single_relaxed_margin',
        'single_compact',
        'single_dense',
      ]);

      expect(LEGER_SINGLE_PAGE_TIERS[0]).toMatchObject({
        topMarginCm: 1.5,
        bottomMarginCm: 1.5,
        compactLevel: 0,
      });

      expect(LEGER_SINGLE_PAGE_TIERS[1]).toMatchObject({
        topMarginCm: 0.5,
        bottomMarginCm: 0.5,
        compactLevel: 0,
      });

      expect(LEGER_SINGLE_PAGE_TIERS[2]).toMatchObject({
        topMarginCm: 0.5,
        bottomMarginCm: 0.5,
        compactLevel: 1,
      });

      expect(LEGER_SINGLE_PAGE_TIERS[3]).toMatchObject({
        topMarginCm: 0.5,
        bottomMarginCm: 0.5,
        compactLevel: 2,
      });
    });

    it('reverts to spacious 1.5 cm layout when falling back to two_pages', () => {
      expect(getLegerTierConfig('two_pages')).toEqual({
        mode: 'two_pages',
        topMarginCm: 1.5,
        bottomMarginCm: 1.5,
        kopGapCm: 0.25,
        compactLevel: 0,
      });
    });
  });

  describe('computeKopVisualHeightCm', () => {
    it('computes tighter height for compact kop layouts without empty bottom viewBox padding', () => {
      const compactKop = [
        { id: 'latin_1', type: 'text', y: 36, fontSize: 16 },
        { id: 'line_1', type: 'line', y: 145, height: 3.5 },
      ];
      const fullKop = [
        { id: 'aksara_1', type: 'text', y: 13, fontSize: 13 },
        { id: 'line_1', type: 'line', y: 194, height: 3 },
      ];

      const compactH = computeKopVisualHeightCm(compactKop, 18);
      const fullH = computeKopVisualHeightCm(fullKop, 18);

      expect(compactH).toBeCloseTo(18 * (148.5 / 800), 3);
      expect(fullH).toBeCloseTo(18 * (197 / 800), 3);
      expect(compactH).toBeLessThan(fullH);
    });
  });

  describe('calculateLegerPagePartition', () => {
    it('divides 40 students into 20 and 20', () => {
      const res = calculateLegerPagePartition(40);
      expect(res.page1Count).toBe(20);
      expect(res.page2Count).toBe(20);
    });

    it('divides 35 students into 20 and 15 (filling page 1 first)', () => {
      const res = calculateLegerPagePartition(35);
      expect(res.page1Count).toBe(20);
      expect(res.page2Count).toBe(15);
    });

    it('divides large classes (> 40 students) evenly', () => {
      const res = calculateLegerPagePartition(45);
      expect(res.page1Count).toBe(23);
      expect(res.page2Count).toBe(22);
    });

    it('handles edge cases 0 and 1', () => {
      expect(calculateLegerPagePartition(0)).toEqual({ page1Count: 0, page2Count: 0 });
      expect(calculateLegerPagePartition(1)).toEqual({ page1Count: 1, page2Count: 0 });
    });
  });

  describe('buildVectorLeger adaptive modes', () => {
    it('generates ArrayBuffer for single_dense with 0.5 cm margins for 27-35 students', () => {
      const dummyStudents = Array.from({ length: 30 }, (_, i) => ({
        no: i + 1,
        namaLengkap: `Siswa ${i + 1}`,
        nisn: `000000000${i}`,
        nis: `100${i}`,
        grades: { MTK: 85, BINDO: 90 },
        total: 175,
        average: '87.50',
        rank: i + 1,
        isTiedRank: false,
      }));

      const payload: VectorLegerPayload = {
        kind: 'leger',
        formatWidth: 21,
        formatHeight: 29.7,
        orientation: 'portrait',
        settings: {
          nama_kelas: '5A',
          semester: '2 (Genap)',
          tahun_ajaran: '2025/2026',
        },
        layoutMode: 'single_dense',
        topMarginCm: 0.5,
        bottomMarginCm: 0.5,
        contentTopCm: 4.9,
        displaySubjects: [
          { id: 'MTK', label: 'MTK', fullName: 'Matematika' },
          { id: 'BINDO', label: 'B. INDO', fullName: 'Bahasa Indonesia' },
        ],
        processedData: dummyStudents,
        statistics: {
          subjects: {
            MTK: { max: 95, min: 70, sum: 2550, avg: '85.00' },
            BINDO: { max: 98, min: 75, sum: 2700, avg: '90.00' },
          },
          total: { max: 193, min: 145, sum: 5250, avg: '175.00' },
        },
        kkm: 70,
        printOptions: {
          showPrincipalSignature: true,
          showTeacherSignature: true,
        },
        kopElements: [],
        images: {},
      };

      const buffer = buildVectorPdfArrayBuffer(payload);
      expect(buffer).toBeInstanceOf(ArrayBuffer);
      expect(buffer.byteLength).toBeGreaterThan(1000);
    });

    it('generates ArrayBuffer for two_pages layout without throwing', () => {
      const dummyStudents = Array.from({ length: 48 }, (_, i) => ({
        no: i + 1,
        namaLengkap: `Siswa ${i + 1}`,
        nisn: `000000000${i}`,
        nis: `100${i}`,
        grades: { MTK: 85, BINDO: 90 },
        total: 175,
        average: '87.50',
        rank: i + 1,
        isTiedRank: false,
      }));

      const { page1Count } = calculateLegerPagePartition(48);
      const page1Data = dummyStudents.slice(0, page1Count);
      const page2Data = dummyStudents.slice(page1Count);

      const payload: VectorLegerPayload = {
        kind: 'leger',
        formatWidth: 21,
        formatHeight: 29.7,
        orientation: 'portrait',
        settings: {
          nama_kelas: '4A',
          semester: '1 (Ganjil)',
          tahun_ajaran: '2024/2025',
        },
        layoutMode: 'two_pages',
        topMarginCm: 1.5,
        bottomMarginCm: 1.5,
        contentTopCm: 6.0,
        page1Data,
        page2Data,
        displaySubjects: [
          { id: 'MTK', label: 'MTK', fullName: 'Matematika' },
          { id: 'BINDO', label: 'B. INDO', fullName: 'Bahasa Indonesia' },
        ],
        processedData: dummyStudents,
        statistics: null,
        kkm: 70,
        printOptions: {
          showPrincipalSignature: true,
          showTeacherSignature: true,
        },
        kopElements: [],
        images: {},
      };

      const buffer = buildVectorPdfArrayBuffer(payload);
      expect(buffer).toBeInstanceOf(ArrayBuffer);
      expect(buffer.byteLength).toBeGreaterThan(1000);
    });
  });
});
