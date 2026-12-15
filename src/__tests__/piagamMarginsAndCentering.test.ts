import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  PIAGAM_MARGIN_CM,
  PIAGAM_WIDTH,
  PIAGAM_HEIGHT,
  PIAGAM_OUTER_STROKE_WIDTH,
  PIAGAM_FRAME_MARGIN,
  computePiagamFrameDimensions,
  computePiagamMarginPercentages,
  computePiagamVerticalCenterOffset,
  DEFAULT_PIAGAM_MOTIVATION_TEXT,
  getTextLineHeight,
  normalizePiagamLayoutElements,
} from '../components/PrintPiagam/piagamGeometry';
import { PAPER_SIZES, generateInitialPiagamLayout } from '../components/PrintPiagam/utils';

const SRC_ROOT = path.resolve(__dirname, '..');

describe('Piagam Symmetric 0.5cm Margins & Vertical Centering', () => {
  it('places the default outer blue stroke flush at the 0.5cm margin on all 4 sides', () => {
    expect(PIAGAM_MARGIN_CM).toBe(0.5);
    expect(PIAGAM_FRAME_MARGIN).toBe(PIAGAM_OUTER_STROKE_WIDTH / 2);

    const a4 = computePiagamFrameDimensions(PAPER_SIZES.A4);
    expect(a4.innerWidthCm).toBeCloseTo(28.7, 5);
    expect(a4.innerHeightCm).toBeCloseTo(20.0, 5);
    expect(a4.frameWidth).toBe(PIAGAM_WIDTH);
    expect(a4.frameHeight).toBe(777);

    const f4 = computePiagamFrameDimensions(PAPER_SIZES.F4);
    expect(f4.frameWidth).toBe(PIAGAM_WIDTH);
    expect(f4.frameHeight).toBe(714);

    const letter = computePiagamFrameDimensions(PAPER_SIZES.Letter);
    expect(letter.frameWidth).toBe(PIAGAM_WIDTH);
    expect(letter.frameHeight).toBe(852);

    const legal = computePiagamFrameDimensions(PAPER_SIZES.Legal);
    expect(legal.frameWidth).toBe(PIAGAM_WIDTH);
    expect(legal.frameHeight).toBe(664);

    const pcts = computePiagamMarginPercentages(PAPER_SIZES.A4);
    expect(parseFloat(pcts.top)).toBeCloseTo((0.5 / 21) * 100, 3);
    expect(parseFloat(pcts.bottom)).toBeCloseTo((0.5 / 21) * 100, 3);
    expect(parseFloat(pcts.left)).toBeCloseTo((0.5 / 29.7) * 100, 3);
    expect(parseFloat(pcts.right)).toBeCloseTo((0.5 / 29.7) * 100, 3);
  });

  it('centers visible piagam content vertically regardless of Aksara Bali toggle, multi-line description, or shifted layout', () => {
    const baseSettings = {
      nama_dinas_pendidikan: 'Dinas Pendidikan',
      nama_sekolah: 'SD Negeri 2 Padangsambian',
      kota_kabupaten: 'Denpasar',
      provinsi: 'Bali',
      show_aksara_bali: true,
    };

    const computeBounds = (els: any[]) => {
      const top = Math.min(
        ...els.map((el: any) =>
          el.type === 'text' ? el.y - (el.fontSize || 16) * 0.85 : el.y
        )
      );
      const bottom = Math.max(
        ...els.map((el: any) => {
          if (el.type !== 'text') return el.y + (el.height || 0);
          const lines = String(el.content ?? '').split('\n');
          const extraLines = Math.max(0, lines.length - 1);
          return el.y + (el.fontSize || 16) * 0.22 + extraLines * getTextLineHeight(el);
        })
      );
      return { top, bottom };
    };

    const withAksara = generateInitialPiagamLayout(baseSettings);
    const deltaWithAksara = computePiagamVerticalCenterOffset(withAksara);
    const boundsWith = computeBounds(withAksara);
    expect(boundsWith.top + deltaWithAksara).toBeCloseTo(
      PIAGAM_HEIGHT - (boundsWith.bottom + deltaWithAksara),
      0
    );

    const withoutAksara = generateInitialPiagamLayout({ ...baseSettings, show_aksara_bali: false });
    const deltaWithoutAksara = computePiagamVerticalCenterOffset(withoutAksara);
    expect(deltaWithoutAksara).toBeGreaterThan(0);

    const boundsWithout = computeBounds(withoutAksara);
    expect(boundsWithout.top + deltaWithoutAksara).toBeCloseTo(
      PIAGAM_HEIGHT - (boundsWithout.bottom + deltaWithoutAksara),
      0
    );

    // Multi-line description spanning 4 lines when placed as bottom-most text should adjust offset
    const multiLineLayout = [
      { id: 'piagam_title', type: 'text', y: 180, fontSize: 38, content: 'PIAGAM PENGHARGAAN' },
      {
        id: 'motivation_text_1',
        type: 'text',
        y: 620,
        fontSize: 16,
        lineHeight: 25,
        content: 'Baris 1\nBaris 2\nBaris 3\nBaris 4',
      },
    ];
    const deltaMulti = computePiagamVerticalCenterOffset(multiLineLayout);
    const boundsMulti = computeBounds(multiLineLayout);
    expect(boundsMulti.top + deltaMulti).toBeCloseTo(
      PIAGAM_HEIGHT - (boundsMulti.bottom + deltaMulti),
      0
    );
  });

  it('normalizes legacy split motivation_text_1 + motivation_text_2 into unified multi-line motivation_text_1', () => {
    const legacyLayout = [
      { id: 'piagam_title', type: 'text', y: 180, fontSize: 38, content: 'PIAGAM PENGHARGAAN' },
      {
        id: 'motivation_text_1',
        type: 'text',
        y: 511,
        fontSize: 16,
        content: 'Penghargaan ini diberikan sebagai bentuk apresiasi,',
      },
      {
        id: 'motivation_text_2',
        type: 'text',
        y: 536,
        fontSize: 16,
        content: 'serta menginspirasi teman-teman lainnya.',
      },
    ];

    const normalized = normalizePiagamLayoutElements(legacyLayout);
    expect(normalized).toHaveLength(2);
    const merged = normalized.find((el: any) => el.id === 'motivation_text_1');
    expect(merged).toBeDefined();
    expect(merged.content).toBe(
      'Penghargaan ini diberikan sebagai bentuk apresiasi,\nserta menginspirasi teman-teman lainnya.'
    );
    expect(merged.lineHeight).toBe(25);
    expect(normalized.find((el: any) => el.id === 'motivation_text_2')).toBeUndefined();

    // Preserves unified layout emitted by generateInitialPiagamLayout
    const initial = generateInitialPiagamLayout({ nama_sekolah: 'SD Test' });
    const motivationElements = initial.filter((el: any) => el.id.startsWith('motivation_text_'));
    expect(motivationElements).toHaveLength(1);
    expect(motivationElements[0].content).toBe(DEFAULT_PIAGAM_MOTIVATION_TEXT);
    const reNormalized = normalizePiagamLayoutElements(initial);
    expect(reNormalized.find((el: any) => el.id === 'motivation_text_1')?.content).toBe(
      DEFAULT_PIAGAM_MOTIVATION_TEXT
    );
  });

  it('wires frame dimensions, 0.5cm margins, multi-line description, and Desain Piagam button cleanly across UI & PDF', () => {
    const piagamPage = fs.readFileSync(path.join(SRC_ROOT, 'components/PrintPiagam/PiagamPage.tsx'), 'utf-8');
    expect(piagamPage).toContain("paperSize = 'A4'");
    expect(piagamPage).toContain('computePiagamFrameDimensions');
    expect(piagamPage).toContain('computePiagamVerticalCenterOffset');
    expect(piagamPage).toContain("top: '0.5cm', left: '0.5cm', right: '0.5cm', bottom: '0.5cm'");
    expect(piagamPage).toContain('viewBox={frameViewBox}');
    expect(piagamPage).toContain('normalizePiagamLayoutElements');
    expect(piagamPage).toContain('<tspan');

    const piagamPreview = fs.readFileSync(path.join(SRC_ROOT, 'components/Settings/PiagamPreview.tsx'), 'utf-8');
    expect(piagamPreview).toContain('normalizePiagamLayoutElements');
    expect(piagamPreview).toContain('<tspan');

    const printPiagamPage = fs.readFileSync(path.join(SRC_ROOT, 'components/PrintPiagamPage.tsx'), 'utf-8');
    expect(printPiagamPage).toContain('paperSize={paperSize}');

    const defaultBg = fs.readFileSync(path.join(SRC_ROOT, 'components/PrintPiagam/DefaultPiagamBackground.tsx'), 'utf-8');
    expect(defaultBg).toContain('PIAGAM_FRAME_MARGIN');
    expect(defaultBg).toContain('PIAGAM_OUTER_STROKE_WIDTH');

    const vectorPdf = fs.readFileSync(path.join(SRC_ROOT, 'workers/pdfVectorGenerator.ts'), 'utf-8');
    expect(vectorPdf).toContain('PIAGAM_MARGIN_CM');
    expect(vectorPdf).toContain('computePiagamVerticalCenterOffset');
    expect(vectorPdf).toContain('normalizePiagamLayoutElements');
    expect(vectorPdf).toContain('pad + halfOuter');

    const profilTab = fs.readFileSync(path.join(SRC_ROOT, 'components/Settings/SettingsProfilTab.tsx'), 'utf-8');
    expect(profilTab).toContain('id="btn-design-piagam"');
    expect(profilTab).toContain('Desain Piagam');
    expect(profilTab).toContain('setIsPiagamEditorOpen(true)');

    const settingsPage = fs.readFileSync(path.join(SRC_ROOT, 'components/SettingsPage.tsx'), 'utf-8');
    expect(settingsPage).toContain('PiagamEditorModal');
    expect(settingsPage).toContain('isPiagamEditorOpen');
    expect(settingsPage).toContain('onUpdatePiagamLayout');

    const settingsLogic = fs.readFileSync(path.join(SRC_ROOT, 'components/Settings/useSettingsPageLogic.ts'), 'utf-8');
    expect(settingsLogic).toContain('isPiagamEditorOpen');
    expect(settingsLogic).toContain('Ubah Desain Piagam');

    const editorModal = fs.readFileSync(path.join(SRC_ROOT, 'components/PrintPiagam/PiagamEditorModal.tsx'), 'utf-8');
    expect(editorModal).toContain('id="piagam-description-textarea"');
    expect(editorModal).toContain('id="btn-reset-piagam-layout"');
    expect(editorModal).toContain('normalizePiagamLayoutElements');
    expect(editorModal).toContain('<tspan');
  });
});
