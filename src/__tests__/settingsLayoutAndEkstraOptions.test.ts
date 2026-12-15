import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { NONE_EXTRACURRICULAR_ID, NONE_EXTRACURRICULAR_OPTION } from '../constants';

const SRC_ROOT = path.resolve(__dirname, '..');

describe('Pengaturan Mapel/Ekstra Delete Buttons, Dropdown "-" Option & Profil Layout', () => {
  it('renders delete button ("x") only on inactive subjects in PengaturanMapel', () => {
    const filePath = path.join(SRC_ROOT, 'components/Settings/PengaturanMapel.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    expect(content).toContain('handleDelete');
    expect(content).toContain('if (subject.active)');
    expect(content).toContain('Hapus mata pelajaran ${subject.label}');
    expect(content).toContain('onUpdateSubjects(subjects.filter(s => s.id !== subject.id))');
  });

  it('renders delete button ("x") only on inactive extracurriculars and excludes "-" from PengaturanEkstra list', () => {
    const filePath = path.join(SRC_ROOT, 'components/Settings/PengaturanEkstra.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    expect(content).toContain('handleDelete');
    expect(content).toContain('if (extra.active)');
    expect(content).toContain('Hapus ekstrakurikuler ${extra.name}');
    expect(content).toContain('ex.id !== NONE_EXTRACURRICULAR_ID');
    expect(content).toContain('onUpdateExtracurriculars(extracurriculars.filter(ex => ex.id !== extra.id))');
  });

  it('defines "-" dropdown option with "-" description and supports it in DataEkstrakurikuler & PrintRapor', () => {
    expect(NONE_EXTRACURRICULAR_ID).toBe('-');
    expect(NONE_EXTRACURRICULAR_OPTION).toEqual({ id: '-', name: '-', active: true });

    const logicContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/DataEkstrakurikuler/useDataEkstrakurikulerPageLogic.ts'),
      'utf-8'
    );
    expect(logicContent).toContain('NONE_EXTRACURRICULAR_OPTION');
    expect(logicContent).toContain('newActivityId === NONE_EXTRACURRICULAR_ID');
    expect(logicContent).toContain('newDescriptions[newActivityId] = "-"');

    const footerContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/PrintRapor/ReportFooterContent.tsx'),
      'utf-8'
    );
    expect(footerContent).toContain('NONE_EXTRACURRICULAR_ID');

    const chunksContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/PrintRapor/useReportChunks.ts'),
      'utf-8'
    );
    expect(chunksContent).toContain('NONE_EXTRACURRICULAR_ID');

    const printRaporLogicContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/PrintRapor/usePrintRaporPageLogic.ts'),
      'utf-8'
    );
    expect(printRaporLogicContent).toContain('NONE_EXTRACURRICULAR_ID');
  });

  it('arranges SettingsProfilTab as 50/50 split with KopSuratPreview top-right, landscape piagam_background below, and 3 logos in 1 bottom row', () => {
    const profilContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/SettingsProfilTab.tsx'),
      'utf-8'
    );

    // 50/50 split instead of 2/3 - 1/3
    expect(profilContent).toContain('lg:grid-cols-2');
    expect(profilContent).not.toContain('lg:grid-cols-3');

    // Compact fields on left
    expect(profilContent).toContain('compact={true}');

    // Right column order: KopSuratPreview above piagam_background with landscape-preview variant
    const kopIdx = profilContent.indexOf('<KopSuratPreview');
    const piagamIdx = profilContent.indexOf('id="piagam_background"');
    const bottomLogosIdx = profilContent.indexOf('id="profil-bottom-logos"');

    expect(kopIdx).toBeGreaterThan(-1);
    expect(piagamIdx).toBeGreaterThan(kopIdx);
    expect(bottomLogosIdx).toBeGreaterThan(piagamIdx);
    expect(profilContent).toMatch(/id="piagam_background"[\s\S]*?variant="landscape-preview"/);

    // Bottom 3 logos in 1 row
    const bottomSection = profilContent.slice(bottomLogosIdx);
    expect(bottomSection).toContain('md:grid-cols-3');
    expect(bottomSection).toContain('id="logo_sekolah"');
    expect(bottomSection).toContain('id="logo_dinas"');
    expect(bottomSection).toContain('id="logo_cover"');
  });

  it('supports landscape-preview variant with top action buttons in FileInputField', () => {
    const fileInputContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/FileInputField.tsx'),
      'utf-8'
    );

    expect(fileInputContent).toContain("variant === 'landscape-preview'");
    expect(fileInputContent).toContain('aspect-[16/10]');
    expect(fileInputContent).toContain('Buat Transparan');
  });
});
