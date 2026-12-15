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

  it('arranges SettingsProfilTab as balanced 50/50 split with kop controls in preview header, Pratinjau Background Piagam below, and 3 logos in 1 bottom row', () => {
    const profilContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/SettingsProfilTab.tsx'),
      'utf-8'
    );

    // 50/50 balanced stretch split
    expect(profilContent).toContain('lg:grid-cols-2');
    expect(profilContent).toContain('items-stretch');
    expect(profilContent).toContain('justify-between gap-y-4 h-full');
    expect(profilContent).not.toContain('lg:grid-cols-3');

    // Removed helper text under Kop Surat
    expect(profilContent).not.toContain('Tampilan ini digunakan saat mencetak rapor');

    // Renamed title to Pratinjau Background Piagam
    expect(profilContent).toContain('label="Pratinjau Background Piagam"');

    // Aksara Bali & Desain Kop Surat buttons moved inside profil-kop-preview-section
    const kopSectionIdx = profilContent.indexOf('id="profil-kop-preview-section"');
    const piagamSectionIdx = profilContent.indexOf('id="profil-piagam-bg-section"');
    const aksaraBtnIdx = profilContent.indexOf('id="btn-toggle-aksara-bali"');
    const designBtnIdx = profilContent.indexOf('id="btn-design-kop"');
    const kopIdx = profilContent.indexOf('<KopSuratPreview');
    const bottomLogosIdx = profilContent.indexOf('id="profil-bottom-logos"');

    expect(kopSectionIdx).toBeGreaterThan(-1);
    expect(aksaraBtnIdx).toBeGreaterThan(kopSectionIdx);
    expect(designBtnIdx).toBeGreaterThan(kopSectionIdx);
    expect(aksaraBtnIdx).toBeLessThan(piagamSectionIdx);
    expect(designBtnIdx).toBeLessThan(piagamSectionIdx);
    expect(kopIdx).toBeGreaterThan(designBtnIdx);
    expect(piagamSectionIdx).toBeGreaterThan(kopIdx);
    expect(bottomLogosIdx).toBeGreaterThan(piagamSectionIdx);
    expect(profilContent).toMatch(/id="piagam_background"[\s\S]*?variant="landscape-preview"/);

    // Bottom 3 logos in 1 row
    const bottomSection = profilContent.slice(bottomLogosIdx);
    expect(bottomSection).toContain('md:grid-cols-3');
    expect(bottomSection).toContain('id="logo_sekolah"');
    expect(bottomSection).toContain('id="logo_dinas"');
    expect(bottomSection).toContain('id="logo_cover"');
  });

  it('supports landscape-preview variant with flex-1 stretch and A4 landscape ratio in FileInputField', () => {
    const fileInputContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/FileInputField.tsx'),
      'utf-8'
    );

    expect(fileInputContent).toContain("variant === 'landscape-preview'");
    expect(fileInputContent).toContain('flex-1 flex flex-col');
    expect(fileInputContent).toContain('aspect-[297/210]');
    expect(fileInputContent).toContain('renderPreview');
    expect(fileInputContent).toContain('Buat Transparan');
    expect(fileInputContent).not.toContain('Format PNG atau JPG. Pratinjau otomatis menyesuaikan lebar piagam.');
  });

  it('integrates PiagamPreview inside SettingsProfilTab with aligned height and base Print Piagam layout', () => {
    const profilContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/SettingsProfilTab.tsx'),
      'utf-8'
    );
    expect(profilContent).toContain("import { PiagamPreview } from './PiagamPreview'");
    expect(profilContent).toContain('id="profil-piagam-bg-section"');
    expect(profilContent).toContain('flex-1 flex flex-col');
    expect(profilContent).toContain('<PiagamPreview settings={settings} backgroundUrl={imagePreview} />');

    const piagamPreviewContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/Settings/PiagamPreview.tsx'),
      'utf-8'
    );
    expect(piagamPreviewContent).toContain("aspectRatio: '297 / 210'");
    expect(piagamPreviewContent).toContain('computePiagamMarginPercentages');
    expect(piagamPreviewContent).toContain('computePiagamFrameDimensions');
    expect(piagamPreviewContent).toContain('computePiagamVerticalCenterOffset');
    expect(piagamPreviewContent).toContain('{!hasBackground && (');
    expect(piagamPreviewContent).toContain('<DefaultPiagamBackground');
    expect(piagamPreviewContent).toContain('object-cover');
    expect(piagamPreviewContent).toContain('I Made Hermawan Surya Putra');
    expect(piagamPreviewContent).toContain('ttd_kepala_sekolah');
    expect(piagamPreviewContent).toContain('ttd_wali_kelas');

    const defaultBgContent = fs.readFileSync(
      path.join(SRC_ROOT, 'components/PrintPiagam/DefaultPiagamBackground.tsx'),
      'utf-8'
    );
    expect(defaultBgContent).toContain('useId');
    expect(defaultBgContent).toContain('ornamentGradient_');
  });
});
