import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CM_TO_PX,
  buildScaledPageStyles,
  calculatePrintPreviewScale,
} from '../hooks/usePrintPreviewScale';

describe('Print Preview Mobile Centering & Desktop Consistency (Rapor, Piagam, Leger)', () => {
  it('calculates proportional fit-to-width scale on smartphone for portrait and landscape sheets', () => {
    // 360px container minus 16px margin = 344px available
    const portraitScale = calculatePrintPreviewScale(360, 21);
    expect(portraitScale).toBeCloseTo(344 / (21 * CM_TO_PX), 4);
    expect(portraitScale).toBeGreaterThan(0.4);
    expect(portraitScale).toBeLessThan(0.5);

    // Piagam A4 landscape (29.7cm)
    const landscapeScale = calculatePrintPreviewScale(360, 29.7);
    expect(landscapeScale).toBeCloseTo(344 / (29.7 * CM_TO_PX), 4);
    expect(landscapeScale).toBeGreaterThan(0.28);
    expect(landscapeScale).toBeLessThan(0.35);

    // Desktop wide container uses 1:1 scale
    expect(calculatePrintPreviewScale(1280, 21)).toBe(1);
    expect(calculatePrintPreviewScale(1280, 29.7)).toBe(1);
  });

  it('uses top-left transform origin inside centered scaled bounding frames on mobile', () => {
    const paper = { width: '29.7cm', height: '21cm' };
    const { frameStyle, pageStyle, unscaledPageStyle } = buildScaledPageStyles(paper, 0.3, false);

    expect(frameStyle.width).toBe('calc(29.7cm * 0.3)');
    expect(frameStyle.height).toBe('calc(21cm * 0.3)');
    expect(frameStyle.marginLeft).toBe('auto');
    expect(frameStyle.marginRight).toBe('auto');

    expect(pageStyle.transform).toBe('scale(0.3)');
    expect(pageStyle.transformOrigin).toBe('top left');
    expect(pageStyle.width).toBe('29.7cm');
    expect(pageStyle.height).toBe('21cm');

    expect(unscaledPageStyle).toEqual({ width: '29.7cm', height: '21cm' });
  });

  it('forces full 1:1 desktop scale when native printing is active regardless of mobile scale', () => {
    const paper = { width: '21cm', height: '29.7cm' };
    const { frameStyle, pageStyle } = buildScaledPageStyles(paper, 0.42, true);

    expect(frameStyle.width).toBe('21cm');
    expect(frameStyle.height).toBe('29.7cm');
    expect(pageStyle.transform).toBeUndefined();
    expect(pageStyle.width).toBe('21cm');
    expect(pageStyle.height).toBe('29.7cm');
  });

  it('centers #print-area on all viewports across PrintRapor, PrintPiagam, and PrintLeger', () => {
    const raporPage = readFileSync(resolve(process.cwd(), 'src/components/PrintRaporPage.tsx'), 'utf-8');
    const piagamPage = readFileSync(resolve(process.cwd(), 'src/components/PrintPiagamPage.tsx'), 'utf-8');
    const legerPage = readFileSync(resolve(process.cwd(), 'src/components/PrintLegerPage.tsx'), 'utf-8');

    for (const content of [raporPage, piagamPage, legerPage]) {
      expect(content).toMatch(/id="print-area"[^>]*items-center/);
      expect(content).toMatch(/id="print-area"[^>]*overflow-x-hidden/);
      expect(content).not.toMatch(/id="print-area"[^>]*items-start/);
      expect(content).toContain('frameStyle');
    }
  });

  it('wraps pages in .print-page-frame and keeps Rapor measurement container unscaled', () => {
    const raporPages = readFileSync(resolve(process.cwd(), 'src/components/PrintRapor/ReportPagesForStudent.tsx'), 'utf-8');
    const piagamSheet = readFileSync(resolve(process.cwd(), 'src/components/PrintPiagam/PiagamPage.tsx'), 'utf-8');
    const legerPage = readFileSync(resolve(process.cwd(), 'src/components/PrintLegerPage.tsx'), 'utf-8');

    expect(raporPages).toContain('print-page-frame');
    expect(raporPages).toContain('effectiveUnscaledStyle');
    expect(piagamSheet).toContain('print-page-frame');
    expect(piagamSheet).toContain('piagam-page');
    expect(legerPage).toContain('print-page-frame');
  });

  it('wires beforeprint/afterprint and desktop export isolation across CSS, hooks, and PDF coordinator', () => {
    const raporLogic = readFileSync(resolve(process.cwd(), 'src/components/PrintRapor/usePrintRaporPageLogic.ts'), 'utf-8');
    const piagamLogic = readFileSync(resolve(process.cwd(), 'src/components/PrintPiagam/usePrintPiagamPageLogic.ts'), 'utf-8');
    const legerLogic = readFileSync(resolve(process.cwd(), 'src/components/PrintLeger/usePrintLegerPageLogic.ts'), 'utf-8');
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf-8');
    const coordinator = readFileSync(resolve(process.cwd(), 'src/utils/pdfExportCoordinator.ts'), 'utf-8');

    for (const logic of [raporLogic, piagamLogic, legerLogic]) {
      expect(logic).toContain('usePrintPreviewScale');
      expect(logic).toContain('beforeprint');
      expect(logic).toContain('afterprint');
      expect(logic).toContain('waitForDocumentFontsReady');
    }

    expect(css).toContain('.print-page-frame');
    expect(css).toContain('transform-origin: top left !important');
    expect(css).toContain('data-desktop-print-export="true"');

    expect(coordinator).toContain('data-desktop-print-export');
    expect(coordinator).toContain('targetWidthPx');
    expect(coordinator).toContain('targetHeightPx');
  });
});
