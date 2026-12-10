import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  pushModalToStack,
  removeModalFromStack,
  isTopModalInStack,
  getModalStackLength,
  resetModalStackForTests,
} from '../hooks/useModalBehavior';

const SRC_ROOT = path.resolve(process.cwd(), 'src');

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === 'dist') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Modal stack & native modal replacement consistency', () => {
  beforeEach(() => {
    resetModalStackForTests();
  });

  it('tracks stacked modals LIFO so Escape only closes the topmost modal', () => {
    pushModalToStack('parent-modal');
    expect(getModalStackLength()).toBe(1);
    expect(isTopModalInStack('parent-modal')).toBe(true);

    pushModalToStack('nested-confirm-modal');
    expect(getModalStackLength()).toBe(2);
    expect(isTopModalInStack('parent-modal')).toBe(false);
    expect(isTopModalInStack('nested-confirm-modal')).toBe(true);

    // Pushing duplicate ID does not duplicate entries
    pushModalToStack('nested-confirm-modal');
    expect(getModalStackLength()).toBe(2);

    // Popping topmost returns control to parent modal
    removeModalFromStack('nested-confirm-modal');
    expect(getModalStackLength()).toBe(1);
    expect(isTopModalInStack('parent-modal')).toBe(true);
    expect(isTopModalInStack('nested-confirm-modal')).toBe(false);

    removeModalFromStack('parent-modal');
    expect(getModalStackLength()).toBe(0);
    expect(isTopModalInStack('parent-modal')).toBe(false);
  });

  it('contains zero native window.confirm, window.alert, or window.prompt calls across src/', () => {
    const files = collectSourceFiles(SRC_ROOT);
    const violations: string[] = [];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      if (/\bwindow\.(confirm|alert|prompt)\s*\(/.test(content)) {
        violations.push(`${path.relative(SRC_ROOT, filePath)}: window.* dialog call`);
      }
      // Also guard against bare confirm(, alert(, or prompt( calls (excluding promptEvent.prompt())
      if (/(?<![.\w])(alert|confirm|prompt)\s*\(/.test(content)) {
        violations.push(`${path.relative(SRC_ROOT, filePath)}: bare native dialog call`);
      }
      if (/<dialog[\s>]/.test(content)) {
        violations.push(`${path.relative(SRC_ROOT, filePath)}: native <dialog> element`);
      }
    }

    expect(violations).toEqual([]);
  });

  it('routes all application modals through AppModalShell or useModalBehavior with unified ARIA and overlay', () => {
    const modalFiles = [
      'components/ui/ConfirmActionModal.tsx',
      'components/DataNilai/ManageSlmModal.tsx',
      'components/DataNilai/TPSelectionModal.tsx',
      'components/DataNilai/SummativeModal.tsx',
      'components/DataNilai/GradeSettingsModal.tsx',
      'components/DataNilai/OfflineOcrAssistantModal.tsx',
      'components/DataSiswa/BulkAddRowModal.tsx',
      'components/JurnalFormatif/StudentJournalModal.tsx',
      'components/JurnalFormatif/NoteEditorModal.tsx',
      'components/Settings/ConfirmationModal.tsx',
      'components/Settings/ClearDataModal.tsx',
      'components/Settings/TransliterationModal.tsx',
      'components/Settings/KopSuratEditorModal.tsx',
      'components/ERapor/ConfirmationModal.tsx',
      'components/ERaporProcessorModal.tsx',
      'components/PrintPiagam/PiagamEditorModal.tsx',
      'components/ExitConfirmationModal.tsx',
      'components/IncompleteDataModal.tsx',
      'components/ExportProgressModal.tsx',
      'components/PWAInstallButton.tsx',
    ];

    for (const relPath of modalFiles) {
      const content = fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf-8');
      const usesUnifiedFoundation =
        content.includes('AppModalShell') ||
        content.includes('ConfirmActionModal') ||
        content.includes('useModalBehavior');
      expect(usesUnifiedFoundation, `${relPath} must use unified modal foundation`).toBe(true);
    }

    const shellContent = fs.readFileSync(path.join(SRC_ROOT, 'components/ui/AppModalShell.tsx'), 'utf-8');
    expect(shellContent).toContain('bg-black/65 backdrop-blur-sm');
    expect(shellContent).toContain('role="dialog"');
    expect(shellContent).toContain('aria-modal="true"');
    expect(shellContent).toContain('dark:bg-slate-900');

    const clearModalContent = fs.readFileSync(path.join(SRC_ROOT, 'components/Settings/ClearDataModal.tsx'), 'utf-8');
    expect(clearModalContent).toContain('bg-black/65 backdrop-blur-sm');
    expect(clearModalContent).toContain('role="dialog"');
    expect(clearModalContent).toContain('aria-modal="true"');
  });

  it('passes item-specific deletion details to ConfirmActionModal for DataSiswa, StudentJournal, and ManageSlm', () => {
    const dataSiswa = fs.readFileSync(path.join(SRC_ROOT, 'components/DataSiswaPage.tsx'), 'utf-8');
    expect(dataSiswa).toContain('ConfirmActionModal');
    expect(dataSiswa).toContain('studentToDelete.namaLengkap');
    expect(dataSiswa).toContain('NISN / NIS');

    const journalModal = fs.readFileSync(path.join(SRC_ROOT, 'components/JurnalFormatif/StudentJournalModal.tsx'), 'utf-8');
    expect(journalModal).toContain('ConfirmActionModal');
    expect(journalModal).toContain('Cuplikan Catatan');
    expect(journalModal).toContain('Jenis Asesmen');

    const manageSlm = fs.readFileSync(path.join(SRC_ROOT, 'components/DataNilai/ManageSlmModal.tsx'), 'utf-8');
    expect(manageSlm).toContain('ConfirmActionModal');
    expect(manageSlm).toContain('slmToDelete.name');
    expect(manageSlm).toContain('Jumlah TP Terkait');
  });

  it('portals all modals above table stacking contexts and confines them safely below the top navigation bar', () => {
    const navContent = fs.readFileSync(path.join(SRC_ROOT, 'components/Navigation.tsx'), 'utf-8');
    expect(navContent).toContain('--app-nav-height');
    expect(navContent).toContain('ResizeObserver');

    for (const relPath of ['components/ui/AppModalShell.tsx', 'components/Settings/ClearDataModal.tsx']) {
      const content = fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf-8');
      expect(content, `${relPath} must use createPortal`).toContain('createPortal');
      expect(content, `${relPath} must clear --app-nav-height`).toContain('top-[var(--app-nav-height,0px)]');
      expect(content, `${relPath} must constrain card with max-h-full`).toContain('max-h-full');
      expect(content, `${relPath} must allow body flex shrinking with min-h-0`).toContain('min-h-0');
      expect(content).not.toContain('max-h-[92dvh]');
    }

    const modalFiles = [
      'components/DataNilai/ManageSlmModal.tsx',
      'components/DataNilai/TPSelectionModal.tsx',
      'components/DataNilai/SummativeModal.tsx',
      'components/DataNilai/GradeSettingsModal.tsx',
      'components/DataNilai/OfflineOcrAssistantModal.tsx',
      'components/PrintPiagam/PiagamEditorModal.tsx',
      'components/Settings/KopSuratEditorModal.tsx',
      'components/JurnalFormatif/StudentJournalModal.tsx',
      'components/JurnalFormatif/NoteEditorModal.tsx',
      'components/ERaporProcessorModal.tsx',
      'components/IncompleteDataModal.tsx',
      'components/ExportProgressModal.tsx',
      'components/PWAInstallButton.tsx',
      'components/ui/ConfirmActionModal.tsx',
    ];

    for (const relPath of modalFiles) {
      const content = fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf-8');
      expect(content, `${relPath} must not override modal height beyond safe viewport`).not.toMatch(/9[245]d?vh/);
    }
  });
});
