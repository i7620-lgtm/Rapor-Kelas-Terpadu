import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  canNavigateFromInputBoundary,
  findSequentialNeighbor,
  findSpatialNeighbor,
  isFocusableTargetField,
  isGridCellElement,
  isOverlayElementBlocking,
  parseGridCellCoords,
  handleGlobalFormKeyDown,
} from '../utils/keyboardNavigation';

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };

const makeField = (opts: {
  id: string;
  tagName?: 'INPUT' | 'TEXTAREA' | 'SELECT';
  type?: string;
  value?: string;
  readOnly?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  tabIndex?: number;
  selectionStart?: number | null;
  selectionEnd?: number | null;
  rect?: Rect;
  closestMap?: Record<string, any>;
}) => {
  const state = {
    focused: false,
    selected: false,
    caretRange: null as [number, number] | null,
  };
  const rect = opts.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  const el: any = {
    id: opts.id,
    tagName: opts.tagName || 'INPUT',
    type: opts.type || 'text',
    value: opts.value ?? '',
    readOnly: Boolean(opts.readOnly),
    disabled: Boolean(opts.disabled),
    hidden: Boolean(opts.hidden),
    tabIndex: opts.tabIndex ?? 0,
    selectionStart: opts.selectionStart !== undefined ? opts.selectionStart : 0,
    selectionEnd: opts.selectionEnd !== undefined ? opts.selectionEnd : 0,
    dataset: {},
    getBoundingClientRect: () => rect,
    getClientRects: () => (rect.width > 0 ? [rect] : []),
    closest: (sel: string) => (opts.closestMap ? opts.closestMap[sel] ?? null : null),
    focus: () => {
      state.focused = true;
    },
    select: () => {
      state.selected = true;
    },
    setSelectionRange: (s: number, e: number) => {
      state.caretRange = [s, e];
    },
    scrollIntoView: () => {},
    _state: state,
  };
  return el;
};

describe('Keyboard Navigation Utilities & Grid Wiring', () => {
  const originalDocument = (globalThis as any).document;
  const originalWindow = (globalThis as any).window;

  beforeEach(() => {
    (globalThis as any).window = {
      getComputedStyle: () => ({ display: 'block', visibility: 'visible', zIndex: '0' }),
    };
  });

  afterEach(() => {
    (globalThis as any).document = originalDocument;
    (globalThis as any).window = originalWindow;
  });

  it('filters focusable target fields correctly (skips readonly, disabled, file, checkbox)', () => {
    expect(isFocusableTargetField(makeField({ id: 'a', type: 'text' }))).toBe(true);
    expect(isFocusableTargetField(makeField({ id: 'b', type: 'number' }))).toBe(true);
    expect(isFocusableTargetField(makeField({ id: 'c', readOnly: true }))).toBe(false);
    expect(isFocusableTargetField(makeField({ id: 'd', disabled: true }))).toBe(false);
    expect(isFocusableTargetField(makeField({ id: 'e', type: 'file' }))).toBe(false);
    expect(isFocusableTargetField(makeField({ id: 'f', type: 'checkbox' }))).toBe(false);
    expect(isFocusableTargetField(makeField({ id: 'g', hidden: true }))).toBe(false);
  });

  it('identifies grid cells without blocking header weights or standalone inputs', () => {
    expect(isGridCellElement(makeField({ id: 'cell-0-0' }))).toBe(true);
    expect(isGridCellElement(makeField({ id: 'nilai-cell-2-1' }))).toBe(true);
    expect(isGridCellElement(makeField({ id: 'cocurricular-cell-1-3' }))).toBe(true);
    expect(isGridCellElement(makeField({ id: 'nama_sekolah' }))).toBe(false);

    // Non-grid textarea inside a table container must not be treated as a grid cell
    const capaianTextarea = makeField({
      id: 'capaian-highest-1',
      tagName: 'TEXTAREA',
      closestMap: {
        '.nilai-table-container': {},
        'tbody': {},
      },
    });
    expect(isGridCellElement(capaianTextarea)).toBe(false);

    expect(parseGridCellCoords(makeField({ id: 'cell-12-4' }))).toEqual({ r: 12, c: 4 });
    expect(
      parseGridCellCoords(
        makeField({
          id: 'inner-input',
          closestMap: {
            '[id^="cell-"], [id^="nilai-cell-"], [id^="cocurricular-cell-"]': { id: 'nilai-cell-3-2' },
          },
        }),
      ),
    ).toEqual({ r: 3, c: 2 });
    expect(parseGridCellCoords(makeField({ id: 'standalone' }))).toBeNull();
  });

  it('ignores transparent, aria-hidden, and pointer-events-none overlays when checking modal blocks', () => {
    const visibleRect = { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 };
    const makeOverlay = (styleOverrides: Record<string, string>, ariaHidden?: string) => ({
      tagName: 'DIV',
      hidden: false,
      closest: () => null,
      getAttribute: (attr: string) => (attr === 'aria-hidden' ? ariaHidden ?? null : null),
      getClientRects: () => [visibleRect],
      _style: {
        display: 'block',
        visibility: 'visible',
        pointerEvents: 'auto',
        opacity: '1',
        zIndex: '50',
        ...styleOverrides,
      },
    });

    (globalThis as any).window = {
      getComputedStyle: (el: any) => el._style || { display: 'block', visibility: 'visible', zIndex: '0' },
    };
    (globalThis as any).document = {
      documentElement: { getBoundingClientRect: () => ({ width: 1024, height: 768 }) },
    };

    expect(isOverlayElementBlocking(makeOverlay({}) as unknown as Element)).toBe(true);
    expect(isOverlayElementBlocking(makeOverlay({ pointerEvents: 'none' }) as unknown as Element)).toBe(false);
    expect(isOverlayElementBlocking(makeOverlay({ opacity: '0' }) as unknown as Element)).toBe(false);
    expect(isOverlayElementBlocking(makeOverlay({}, 'true') as unknown as Element)).toBe(false);
  });

  it('respects text cursor boundaries for ArrowLeft/ArrowRight and ArrowUp/ArrowDown', () => {
    const midCursor = makeField({ id: 't1', value: 'Halo', selectionStart: 2, selectionEnd: 2 });
    expect(canNavigateFromInputBoundary(midCursor, 'left')).toBe(false);
    expect(canNavigateFromInputBoundary(midCursor, 'right')).toBe(false);
    expect(canNavigateFromInputBoundary(midCursor, 'down')).toBe(true);
    expect(canNavigateFromInputBoundary(midCursor, 'up')).toBe(true);

    const endCursor = makeField({ id: 't2', value: 'Halo', selectionStart: 4, selectionEnd: 4 });
    expect(canNavigateFromInputBoundary(endCursor, 'right')).toBe(true);
    expect(canNavigateFromInputBoundary(endCursor, 'left')).toBe(false);

    const startCursor = makeField({ id: 't3', value: 'Halo', selectionStart: 0, selectionEnd: 0 });
    expect(canNavigateFromInputBoundary(startCursor, 'left')).toBe(true);

    const allSelected = makeField({ id: 't4', value: 'Halo', selectionStart: 0, selectionEnd: 4 });
    expect(canNavigateFromInputBoundary(allSelected, 'left')).toBe(true);
    expect(canNavigateFromInputBoundary(allSelected, 'right')).toBe(true);

    const dateInput = makeField({ id: 'd1', type: 'date' });
    expect(canNavigateFromInputBoundary(dateInput, 'down')).toBe(false);

    const numberInput = makeField({ id: 'n1', type: 'number', selectionStart: null, selectionEnd: null });
    expect(canNavigateFromInputBoundary(numberInput, 'down')).toBe(true);
    expect(canNavigateFromInputBoundary(numberInput, 'right')).toBe(true);

    const midTextarea = makeField({ id: 'ta1', tagName: 'TEXTAREA', value: 'Line 1\nLine 2', selectionStart: 3, selectionEnd: 3 });
    expect(canNavigateFromInputBoundary(midTextarea, 'up')).toBe(false);
    expect(canNavigateFromInputBoundary(midTextarea, 'down')).toBe(false);
  });

  it('navigates spatially across multi-column form layouts without jumping columns on ArrowDown/ArrowUp', () => {
    const topLeft = makeField({ id: 'left1', rect: { left: 10, top: 10, right: 210, bottom: 50, width: 200, height: 40 } });
    const topRight = makeField({ id: 'right1', rect: { left: 250, top: 10, right: 450, bottom: 50, width: 200, height: 40 } });
    const bottomLeft = makeField({ id: 'left2', rect: { left: 10, top: 70, right: 210, bottom: 110, width: 200, height: 40 } });
    const bottomRight = makeField({ id: 'right2', rect: { left: 250, top: 70, right: 450, bottom: 110, width: 200, height: 40 } });
    const list = [topLeft, topRight, bottomLeft, bottomRight];

    expect(findSpatialNeighbor(topLeft, list, 'down')).toBe(bottomLeft);
    expect(findSpatialNeighbor(topRight, list, 'down')).toBe(bottomRight);
    expect(findSpatialNeighbor(bottomLeft, list, 'up')).toBe(topLeft);
    expect(findSpatialNeighbor(topLeft, list, 'right')).toBe(topRight);
    expect(findSpatialNeighbor(topRight, list, 'left')).toBe(topLeft);
    expect(findSequentialNeighbor(topLeft, list, 'next')).toBe(topRight);
    expect(findSequentialNeighbor(topRight, list, 'prev')).toBe(topLeft);
  });

  it('moves focus and selects target input immediately on Enter and ArrowDown via handleGlobalFormKeyDown', () => {
    const topInput = makeField({
      id: 'top',
      value: '90',
      rect: { left: 20, top: 20, right: 220, bottom: 56, width: 200, height: 36 },
    });
    const bottomInput = makeField({
      id: 'bottom',
      value: '80',
      rect: { left: 20, top: 80, right: 220, bottom: 116, width: 200, height: 36 },
    });

    const scopeRoot = {
      querySelectorAll: () => [topInput, bottomInput],
      querySelector: () => null,
    };

    topInput.closest = (sel: string) => (sel === 'main' ? scopeRoot : null);
    bottomInput.closest = (sel: string) => (sel === 'main' ? scopeRoot : null);

    (globalThis as any).document = {
      documentElement: { getBoundingClientRect: () => ({ width: 1024, height: 768 }) },
      body: scopeRoot,
      activeElement: topInput,
      querySelectorAll: () => [],
    };

    let prevented = false;
    const handledEnter = handleGlobalFormKeyDown({
      key: 'Enter',
      target: topInput,
      defaultPrevented: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      preventDefault: () => {
        prevented = true;
      },
    } as unknown as KeyboardEvent);

    expect(handledEnter).toBe(true);
    expect(prevented).toBe(true);
    expect(bottomInput._state.focused).toBe(true);
    expect(bottomInput._state.selected).toBe(true);

    bottomInput._state.focused = false;
    bottomInput._state.selected = false;

    let arrowPrevented = false;
    const handledArrow = handleGlobalFormKeyDown({
      key: 'ArrowDown',
      target: topInput,
      defaultPrevented: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      preventDefault: () => {
        arrowPrevented = true;
      },
    } as unknown as KeyboardEvent);

    expect(handledArrow).toBe(true);
    expect(arrowPrevented).toBe(true);
    expect(bottomInput._state.focused).toBe(true);
    expect(bottomInput._state.selected).toBe(true);
  });

  it('keeps grid cell navigation and settings Enter transitions wired cleanly without canceling focus rAF', () => {
    const gridHookText = readFileSync(resolve(process.cwd(), 'src/hooks/useGridSelection.tsx'), 'utf-8');
    expect(gridHookText).toContain('isBlockedByTopmostOverlay');
    expect(gridHookText).toContain('parseGridCellCoords(activeEl)');
    expect(gridHookText).toContain('not([type="file"])');
    expect(gridHookText).toContain('}, [containerClass, setIsSelecting]);');
    expect(gridHookText).toContain('focusAndScrollTargetCell(newR, newC, shouldResetStart, 0);');

    const gradeInputText = readFileSync(resolve(process.cwd(), 'src/components/DataNilai/GradeInput.tsx'), 'utf-8');
    expect(gradeInputText).toContain('commitIfDirty();');

    const settingsLogicText = readFileSync(resolve(process.cwd(), 'src/components/Settings/useSettingsPageLogic.ts'), 'utf-8');
    expect(settingsLogicText).toContain('moveFocusByFormNavigation');
  });
});
