import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  isEditableTextControlElement,
  hasHtmlTableMultipleCells,
  parseHtmlTableToText,
  classifyClipboardTextForPaste,
  resolvePasteIntent,
  computeCursorInsertResult,
  restoreInputCaretPosition,
} from '../utils/clipboard';

const makeMockEl = (opts: {
  tagName?: string;
  type?: string;
  readOnly?: boolean;
  disabled?: boolean;
}) =>
  ({
    tagName: opts.tagName || 'INPUT',
    type: opts.type || 'text',
    readOnly: Boolean(opts.readOnly),
    disabled: Boolean(opts.disabled),
  }) as unknown as HTMLElement;

describe('Clipboard Paste Intent & Cursor Insertion Utilities', () => {
  it('accurately detects editable text controls vs non-editable or selection-only controls', () => {
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'text' }))).toBe(true);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'number' }))).toBe(true);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'TEXTAREA' }))).toBe(true);

    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'text', readOnly: true }))).toBe(false);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'text', disabled: true }))).toBe(false);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'file' }))).toBe(false);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'INPUT', type: 'checkbox' }))).toBe(false);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'SELECT' }))).toBe(false);
    expect(isEditableTextControlElement(makeMockEl({ tagName: 'TD' }))).toBe(false);
    expect(isEditableTextControlElement(null)).toBe(false);
  });

  it('distinguishes single-cell vs multi-cell HTML tables from Excel/Sheets', () => {
    const singleCellHtml = '<table><tr><td>Budi Santoso</td></tr></table>';
    const multiColHtml = '<table><tr><td>85</td><td>90</td></tr></table>';
    const multiRowHtml = '<table><tr><td>85</td></tr><tr><td>90</td></tr></table>';

    expect(hasHtmlTableMultipleCells('')).toBe(false);
    expect(hasHtmlTableMultipleCells('<b>Halo</b>')).toBe(false);
    expect(hasHtmlTableMultipleCells(singleCellHtml)).toBe(false);
    expect(hasHtmlTableMultipleCells(multiColHtml)).toBe(true);
    expect(hasHtmlTableMultipleCells(multiRowHtml)).toBe(true);
    expect(parseHtmlTableToText(singleCellHtml)).toBe(''); // DOMParser is undefined in Node, falls back gracefully
  });

  it('classifies plain single-cell text as cursor mode and Excel/tabular data as grid mode', () => {
    const textInput = makeMockEl({ tagName: 'INPUT', type: 'text' });
    const textarea = makeMockEl({ tagName: 'TEXTAREA' });
    const cellTd = makeMockEl({ tagName: 'TD' });
    const selectEl = makeMockEl({ tagName: 'SELECT' });

    // Single value copied from plain text or Excel single cell (trailing \r\n stripped)
    expect(classifyClipboardTextForPaste('Santoso', '', textInput)).toEqual({
      mode: 'cursor',
      text: 'Santoso',
    });
    expect(classifyClipboardTextForPaste('85\r\n', '', textInput)).toEqual({
      mode: 'cursor',
      text: '85',
    });

    // Multi-line note inside textarea without tabs/multi-cell HTML stays cursor mode
    expect(classifyClipboardTextForPaste('Baris 1\nBaris 2', '', textarea)).toEqual({
      mode: 'cursor',
      text: 'Baris 1\nBaris 2',
    });

    // Multi-line text pasted into single-line <input> becomes grid mode
    expect(classifyClipboardTextForPaste('Budi\nAni', '', textInput)).toEqual({
      mode: 'grid',
      text: 'Budi\nAni',
    });

    // Tab-separated data always becomes grid mode
    expect(classifyClipboardTextForPaste('85\t90', '', textInput)).toEqual({
      mode: 'grid',
      text: '85\t90',
    });
    expect(classifyClipboardTextForPaste('Catatan 1\tCatatan 2', '', textarea)).toEqual({
      mode: 'grid',
      text: 'Catatan 1\tCatatan 2',
    });

    // Multi-cell HTML table triggers grid mode even if plain text had no tabs
    expect(
      classifyClipboardTextForPaste('85 90', '<table><tr><td>85</td><td>90</td></tr></table>', textInput),
    ).toEqual({
      mode: 'grid',
      text: '85 90',
    });

    // Multi-cell selection forces grid paste even for a single value
    expect(
      classifyClipboardTextForPaste('90', '', textInput, { hasMultiCellSelection: true }),
    ).toEqual({
      mode: 'grid',
      text: '90',
    });

    // Non-text targets (cell selection mode TD or SELECT) always route to grid mode
    expect(classifyClipboardTextForPaste('90', '', cellTd)).toEqual({
      mode: 'grid',
      text: '90',
    });
    expect(classifyClipboardTextForPaste('BB', '', selectEl)).toEqual({
      mode: 'grid',
      text: 'BB',
    });

    // Whitespace-separated numeric/rating lists (e.g. DataAbsensi / DataKokurikuler)
    expect(
      classifyClipboardTextForPaste('1 2 0', '', textInput, { allowWhitespaceNumericGridSplit: true }),
    ).toEqual({
      mode: 'grid',
      text: '1 2 0',
    });
    expect(
      classifyClipboardTextForPaste('BB MB BSH', '', textInput, { allowWhitespaceNumericGridSplit: true }),
    ).toEqual({
      mode: 'grid',
      text: 'BB MB BSH',
    });

    // Semicolon-separated list when explicitly enabled
    expect(
      classifyClipboardTextForPaste('A;B', '', textInput, { allowSemicolonGridSplit: true }),
    ).toEqual({
      mode: 'grid',
      text: 'A;B',
    });
  });

  it('resolves paste intent from mock ClipboardEvent', async () => {
    const textInput = makeMockEl({ tagName: 'INPUT', type: 'text' });
    const mockEvent = {
      target: textInput,
      clipboardData: {
        getData: (mime: string) => {
          if (mime === 'text/plain') return 'Pratama';
          return '';
        },
      },
    };
    expect(await resolvePasteIntent(mockEvent)).toEqual({ mode: 'cursor', text: 'Pratama' });

    const multiEvent = {
      target: textInput,
      clipboardData: {
        getData: (mime: string) => {
          if (mime === 'text/plain') return '80\t90';
          return '';
        },
      },
    };
    expect(await resolvePasteIntent(multiEvent)).toEqual({ mode: 'grid', text: '80\t90' });
  });

  it('computes cursor insertion and partial selection replacement without wiping other text', () => {
    // Insert in the middle without wiping surrounding text
    expect(computeCursorInsertResult('Ahmad Fauzi', 5, 5, ' Budi')).toEqual({
      nextValue: 'Ahmad Budi Fauzi',
      nextCaret: 10,
    });

    // Insert at beginning
    expect(computeCursorInsertResult('Santoso', 0, 0, 'Dr. ')).toEqual({
      nextValue: 'Dr. Santoso',
      nextCaret: 4,
    });

    // Replace partial selection
    expect(computeCursorInsertResult('001234', 0, 2, '99')).toEqual({
      nextValue: '991234',
      nextCaret: 2,
    });

    // Null selection bounds default to appending at end
    expect(computeCursorInsertResult('8', null, null, '5')).toEqual({
      nextValue: '85',
      nextCaret: 2,
    });
  });

  it('restores caret position safely on active element', async () => {
    let appliedRange: [number, number] | null = null;
    const mockInput = {
      setSelectionRange: (s: number, e: number) => {
        appliedRange = [s, e];
      },
    } as unknown as HTMLInputElement;

    const origDoc = (globalThis as any).document;
    (globalThis as any).document = { activeElement: mockInput };
    try {
      restoreInputCaretPosition(mockInput, 7);
      await new Promise((r) => setTimeout(r, 25));
      expect(appliedRange).toEqual([7, 7]);
    } finally {
      (globalThis as any).document = origDoc;
    }
  });
});

describe('Uniform Ctrl+A, Ctrl+V, Esc, and Click-to-Caret Wiring Across Tables & Modals', () => {
  const readSrc = (relPath: string) => readFileSync(resolve(process.cwd(), relPath), 'utf-8');

  it('separates Ctrl+A, Esc, and paste handling cleanly in useGridSelection and useModalBehavior', () => {
    const gridHook = readSrc('src/hooks/useGridSelection.tsx');
    expect(gridHook).toContain('isEditableTextControlElement');
    expect(gridHook).toContain('if (isEditingTextControl) {');
    expect(gridHook).toContain('if (e.key === "Escape") {');
    expect(gridHook).toContain('isEditingTextControl && isGridCellElement(activeEl)');
    expect(gridHook).toContain('onGridPaste');
    expect(gridHook).toContain('handlePasteGlobal');
    expect(gridHook).toContain('window.addEventListener("paste", handlePasteGlobal)');
    expect(gridHook).not.toContain('focusTarget.select()');
    expect(gridHook).not.toContain('inputEl.select()');

    const modalBehavior = readSrc('src/hooks/useModalBehavior.ts');
    expect(modalBehavior).toContain('isEditableTextControlElement');
    expect(modalBehavior).toContain('isGridCellElement');
  });

  it('wires cursor-aware paste, grid paste, and host cell tabIndex=-1 across DataNilai and SummativeModal', () => {
    const gradeInput = readSrc('src/components/DataNilai/GradeInput.tsx');
    expect(gradeInput).toContain('resolvePasteIntent');
    expect(gradeInput).toContain('computeCursorInsertResult');
    expect(gradeInput).toContain('restoreInputCaretPosition');
    expect(gradeInput).toContain('getHasMultiCellSelection');

    const nilaiTableLogic = readSrc('src/components/DataNilai/useNilaiTableViewLogic.ts');
    expect(nilaiTableLogic).toContain('onGridPaste');
    expect(nilaiTableLogic).toContain('isBlockedByTopmostOverlay');

    const nilaiTableRow = readSrc('src/components/DataNilai/NilaiTableRow.tsx');
    expect(nilaiTableRow).toContain('tabIndex={-1}');
    const nilaiTableRowParts = readSrc('src/components/DataNilai/NilaiTableRowParts.tsx');
    expect(nilaiTableRowParts).toContain('tabIndex={-1}');

    const summativeParts = readSrc('src/components/DataNilai/SummativeRowParts.tsx');
    expect(summativeParts).toContain('tabIndex={-1}');
    expect(summativeParts).toContain('resolvePasteIntent');
    expect(summativeParts).toContain('computeCursorInsertResult');
    expect(summativeParts).toContain('onPaste={(e) => handleNumericInputPaste');
    expect(summativeParts).toContain('onPaste={(e) => handlePaste');

    const summativeLogic = readSrc('src/components/DataNilai/useSummativeModalLogic.ts');
    expect(summativeLogic).toContain('onGridPaste');
    expect(summativeLogic).toContain('isBlockedByTopmostOverlay');
    expect(summativeLogic).toContain('if (c < 0) continue;');
  });

  it('wires cursor-aware paste, grid paste, and host cell tabIndex=-1 across DataSiswa, Kokurikuler, Ekstrakurikuler, Absensi, and CatatanWaliKelas', () => {
    const targets = [
      {
        logic: 'src/components/DataSiswa/useDataSiswaPageLogic.ts',
        page: 'src/components/DataSiswaPage.tsx',
      },
      {
        logic: 'src/components/DataKokurikuler/useDataKokurikulerPageLogic.ts',
        page: 'src/components/DataKokurikulerPage.tsx',
      },
      {
        logic: 'src/components/DataEkstrakurikuler/useDataEkstrakurikulerPageLogic.ts',
        page: 'src/components/DataEkstrakurikulerPage.tsx',
      },
      {
        logic: 'src/components/DataAbsensi/useDataAbsensiPageLogic.ts',
        page: 'src/components/DataAbsensiPage.tsx',
      },
      {
        logic: 'src/components/CatatanWaliKelas/useCatatanWaliKelasPageLogic.ts',
        page: 'src/components/CatatanWaliKelasPage.tsx',
      },
    ];

    for (const { logic, page } of targets) {
      const logicSrc = readSrc(logic);
      const pageSrc = readSrc(page);
      expect(logicSrc).toContain('resolvePasteIntent');
      expect(logicSrc).toContain('computeCursorInsertResult');
      expect(logicSrc).toContain('restoreInputCaretPosition');
      expect(logicSrc).toContain('onGridPaste');
      expect(pageSrc).toContain('tabIndex={-1}');
      expect(pageSrc).toContain('handleMouseDownCell');
    }
  });
});
