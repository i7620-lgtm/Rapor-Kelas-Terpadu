import { describe, it, expect, beforeEach } from 'vitest';
import { useTableHistoryStore } from '../stores/useTableHistoryStore';
import fs from 'fs';
import path from 'path';

describe('Pengaturan History Store & Undo/Redo Integration', () => {
  beforeEach(() => {
    useTableHistoryStore.getState().clearAllHistory();
  });

  it('records history in the "pengaturan" scope and supports undo / redo', () => {
    const beforeSnapshot = {
      settings: { nama_sekolah: 'SD Negeri 1' },
      subjects: [{ id: 'mat', name: 'Matematika' }],
      extracurriculars: [{ id: 'pramuka', name: 'Pramuka' }],
    };

    const afterSnapshot = {
      settings: { nama_sekolah: 'SD Negeri 2' },
      subjects: [{ id: 'mat', name: 'Matematika' }],
      extracurriculars: [{ id: 'pramuka', name: 'Pramuka' }],
    };

    useTableHistoryStore
      .getState()
      .recordHistory('pengaturan', 'Ubah Nama Sekolah', beforeSnapshot, afterSnapshot);

    const historyState = useTableHistoryStore.getState().historyByScope.pengaturan;
    expect(historyState).toBeDefined();
    expect(historyState?.past.length).toBe(1);
    expect(historyState?.past[0].label).toBe('Ubah Nama Sekolah');

    // Perform Undo
    const undoEntry = useTableHistoryStore.getState().popUndo('pengaturan');
    expect(undoEntry).toBeDefined();
    expect(undoEntry?.before.settings.nama_sekolah).toBe('SD Negeri 1');

    // Perform Redo
    const redoEntry = useTableHistoryStore.getState().popRedo('pengaturan');
    expect(redoEntry).toBeDefined();
    expect(redoEntry?.after.settings.nama_sekolah).toBe('SD Negeri 2');
  });

  it('coalesces rapid keystrokes within the coalesce window', () => {
    const initial = { settings: { nama_sekolah: 'S' }, subjects: [], extracurriculars: [] };
    const step1 = { settings: { nama_sekolah: 'SD' }, subjects: [], extracurriculars: [] };
    const step2 = { settings: { nama_sekolah: 'SD Negeri' }, subjects: [], extracurriculars: [] };

    useTableHistoryStore
      .getState()
      .recordHistory('pengaturan', 'Ubah Nama Sekolah', initial, step1, 'setting_nama_sekolah');

    useTableHistoryStore
      .getState()
      .recordHistory('pengaturan', 'Ubah Nama Sekolah', step1, step2, 'setting_nama_sekolah');

    const historyState = useTableHistoryStore.getState().historyByScope.pengaturan;
    expect(historyState?.past.length).toBe(1);
    expect(historyState?.past[0].before.settings.nama_sekolah).toBe('S');
    expect(historyState?.past[0].after.settings.nama_sekolah).toBe('SD Negeri');
  });

  it('verifies FileInputField configuration for automatic transparency in settings tabs', () => {
    const profilTabPath = path.resolve(__dirname, '../components/Settings/SettingsProfilTab.tsx');
    const profilContent = fs.readFileSync(profilTabPath, 'utf-8');

    // Check that logo_sekolah, logo_dinas, logo_cover have autoTransparent={true}
    expect(profilContent).toMatch(/id="logo_sekolah"[\s\S]*?autoTransparent=\{true\}/);
    expect(profilContent).toMatch(/id="logo_dinas"[\s\S]*?autoTransparent=\{true\}/);
    expect(profilContent).toMatch(/id="logo_cover"[\s\S]*?autoTransparent=\{true\}/);

    // Check that piagam_background has autoTransparent={false}
    expect(profilContent).toMatch(/id="piagam_background"[\s\S]*?autoTransparent=\{false\}/);

    const akademikTabPath = path.resolve(__dirname, '../components/Settings/SettingsAkademikTab.tsx');
    const akademikContent = fs.readFileSync(akademikTabPath, 'utf-8');

    // Check that ttd_kepala_sekolah and ttd_wali_kelas have autoTransparent={true}
    expect(akademikContent).toMatch(/id="ttd_kepala_sekolah"[\s\S]*?autoTransparent=\{true\}/);
    expect(akademikContent).toMatch(/id="ttd_wali_kelas"[\s\S]*?autoTransparent=\{true\}/);
  });

  it('verifies SettingsPage layout has UndoRedoButtons to the left of tab nav', () => {
    const settingsPagePath = path.resolve(__dirname, '../components/SettingsPage.tsx');
    const settingsContent = fs.readFileSync(settingsPagePath, 'utf-8');

    expect(settingsContent).toContain('UndoRedoButtons');
    expect(settingsContent).toContain('scopeId="pengaturan"');
    expect(settingsContent).toContain('groupLabel="Riwayat Pengaturan"');

    // Verify UndoRedoButtons comes before the nav element in settings-tab-nav
    const tabNavIdx = settingsContent.indexOf('id="settings-tab-nav"');
    const undoRedoIdx = settingsContent.indexOf('<UndoRedoButtons', tabNavIdx);
    const navIdx = settingsContent.indexOf('<nav', tabNavIdx);

    expect(tabNavIdx).toBeGreaterThan(-1);
    expect(undoRedoIdx).toBeGreaterThan(tabNavIdx);
    expect(navIdx).toBeGreaterThan(undoRedoIdx);
  });

  it('verifies FileInputField preserves manual "Buat Transparan" button', () => {
    const fileInputFieldPath = path.resolve(__dirname, '../components/Settings/FileInputField.tsx');
    const fileContent = fs.readFileSync(fileInputFieldPath, 'utf-8');

    expect(fileContent).toContain('Buat Transparan');
    expect(fileContent).toContain('handleManualMakeTransparent');
    expect(fileContent).toContain('autoTransparent = false');
    expect(fileContent).toContain('removeImageBackground');
  });
});
