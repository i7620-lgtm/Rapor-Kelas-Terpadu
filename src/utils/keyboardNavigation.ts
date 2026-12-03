export type NavigationDirection = 'up' | 'down' | 'left' | 'right';
export type SequentialDirection = 'next' | 'prev';

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
  'file',
  'hidden',
  'image',
  'range',
  'color',
]);

const NATIVE_ARROW_INPUT_TYPES = new Set([
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
]);

const GRID_CELL_ID_REGEX = /^(?:nilai-|cocurricular-)?cell-(-?\d+)-(-?\d+)$/;

const MODAL_OVERLAY_SELECTOR = '[role="dialog"], [aria-modal="true"], .fixed.inset-0';

function isHtmlElement(el: unknown): el is HTMLElement {
  if (!el || typeof el !== 'object') return false;
  if (typeof HTMLElement !== 'undefined') return el instanceof HTMLElement;
  return typeof (el as any).tagName === 'string';
}

function isInputElement(el: unknown): el is HTMLInputElement {
  if (!el || typeof el !== 'object') return false;
  if (typeof HTMLInputElement !== 'undefined') return el instanceof HTMLInputElement;
  return (el as any).tagName === 'INPUT';
}

function isTextAreaElement(el: unknown): el is HTMLTextAreaElement {
  if (!el || typeof el !== 'object') return false;
  if (typeof HTMLTextAreaElement !== 'undefined') return el instanceof HTMLTextAreaElement;
  return (el as any).tagName === 'TEXTAREA';
}

function isSelectElement(el: unknown): el is HTMLSelectElement {
  if (!el || typeof el !== 'object') return false;
  if (typeof HTMLSelectElement !== 'undefined') return el instanceof HTMLSelectElement;
  return (el as any).tagName === 'SELECT';
}

export function isElementVisible(el: Element): boolean {
  if (!isHtmlElement(el)) return false;
  if (el.hidden) return false;
  if (typeof el.closest === 'function' && el.closest('[hidden], .hidden')) return false;

  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    const docRect =
      typeof document !== 'undefined' ? document.documentElement?.getBoundingClientRect?.() : null;
    if (docRect && (docRect.width > 0 || docRect.height > 0)) {
      if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
    }
  }

  return true;
}

export function isOverlayElementBlocking(el: Element): boolean {
  if (!isElementVisible(el)) return false;
  if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.pointerEvents === 'none') return false;
    const opacity = style.opacity;
    if (opacity !== undefined && opacity !== '' && parseFloat(opacity) <= 0) {
      return false;
    }
  }
  return true;
}

export function isNavigableFormField(
  el: Element | null,
): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  if (!el) return false;
  if (isHtmlElement(el) && el.dataset?.skipKeyboardNav === 'true') {
    return false;
  }

  if (isInputElement(el)) {
    const type = (el.type || 'text').toLowerCase();
    if (NON_TEXT_INPUT_TYPES.has(type)) return false;
    if (el.disabled) return false;
    return isElementVisible(el);
  }

  if (isTextAreaElement(el)) {
    if (el.disabled) return false;
    return isElementVisible(el);
  }

  if (isSelectElement(el)) {
    if (el.disabled) return false;
    return isElementVisible(el);
  }

  return false;
}

export function isFocusableTargetField(
  el: Element | null,
): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  if (!isNavigableFormField(el)) return false;
  if ((isInputElement(el) || isTextAreaElement(el)) && el.readOnly) {
    return false;
  }
  if (typeof el.tabIndex === 'number' && el.tabIndex < 0) return false;
  return true;
}

export function parseGridCellCoords(el: Element | null): { r: number; c: number } | null {
  if (!el) return null;
  const matchOwn = GRID_CELL_ID_REGEX.exec(el.id || '');
  if (matchOwn) {
    return { r: parseInt(matchOwn[1], 10), c: parseInt(matchOwn[2], 10) };
  }
  if (typeof el.closest === 'function') {
    const cellAncestor = el.closest('[id^="cell-"], [id^="nilai-cell-"], [id^="cocurricular-cell-"]');
    if (cellAncestor) {
      const matchAnc = GRID_CELL_ID_REGEX.exec(cellAncestor.id || '');
      if (matchAnc) {
        return { r: parseInt(matchAnc[1], 10), c: parseInt(matchAnc[2], 10) };
      }
    }
  }
  return null;
}

export function isGridCellElement(el: Element | null): boolean {
  return parseGridCellCoords(el) !== null;
}

export function getElementZIndex(el: Element): number {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return 0;
  }
  const z = parseInt(window.getComputedStyle(el).zIndex || '0', 10);
  return Number.isNaN(z) ? 0 : z;
}

export function isBlockedByTopmostOverlay(containerEl: Element): boolean {
  const overlays = Array.from(document.querySelectorAll(MODAL_OVERLAY_SELECTOR)).filter(
    isOverlayElementBlocking,
  );
  if (overlays.length === 0) return false;

  const containerOverlay = containerEl.closest(MODAL_OVERLAY_SELECTOR);
  const containerZ = containerOverlay ? getElementZIndex(containerOverlay) : 0;

  let highestOverlay = overlays[0];
  let highestZ = getElementZIndex(highestOverlay);

  for (let i = 1; i < overlays.length; i++) {
    const z = getElementZIndex(overlays[i]);
    if (z >= highestZ) {
      highestZ = z;
      highestOverlay = overlays[i];
    }
  }

  if (highestOverlay.contains(containerEl)) return false;
  return highestZ >= containerZ;
}

export function getNavigationScopeRoot(activeEl: HTMLElement): ParentNode {
  const modalRoot = typeof activeEl.closest === 'function' ? activeEl.closest(MODAL_OVERLAY_SELECTOR) : null;
  if (modalRoot) return modalRoot;

  const mainRoot = typeof activeEl.closest === 'function' ? activeEl.closest('main') : null;
  if (mainRoot) return mainRoot;

  return document.body;
}

export function getEditableFieldsInScope(scopeRoot: ParentNode): HTMLElement[] {
  const raw = Array.from(scopeRoot.querySelectorAll('input, textarea, select'));
  return raw.filter((el): el is HTMLElement => isFocusableTargetField(el));
}

export function canNavigateFromInputBoundary(
  el: HTMLInputElement | HTMLTextAreaElement,
  direction: NavigationDirection,
): boolean {
  if (isInputElement(el)) {
    const type = (el.type || 'text').toLowerCase();
    if (NATIVE_ARROW_INPUT_TYPES.has(type)) {
      return false;
    }

    if (direction === 'up' || direction === 'down') {
      return true;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null || start === undefined || end === undefined) {
      return true;
    }

    const len = (el.value || '').length;
    const isFullySelected = start === 0 && end === len;
    if (isFullySelected) return true;

    if (direction === 'left') return start === 0 && end === 0;
    if (direction === 'right') return start === len && end === len;
    return false;
  }

  const start = el.selectionStart;
  const end = el.selectionEnd;
  if (start === null || end === null || start === undefined || end === undefined) return true;

  const len = (el.value || '').length;
  const isFullySelected = start === 0 && end === len;
  if (isFullySelected) return true;

  if (direction === 'up' || direction === 'left') {
    return start === 0 && end === 0;
  }
  if (direction === 'down' || direction === 'right') {
    return start === len && end === len;
  }
  return false;
}

function hasMeasurableRects(elements: HTMLElement[]): boolean {
  let count = 0;
  for (let i = 0; i < elements.length; i++) {
    const r = elements[i].getBoundingClientRect();
    if (r.width > 0 || r.height > 0) {
      count++;
      if (count >= 2) return true;
    }
  }
  return false;
}

export function findSequentialNeighbor(
  current: HTMLElement,
  candidates: HTMLElement[],
  direction: SequentialDirection,
): HTMLElement | null {
  const index = candidates.indexOf(current);
  if (index === -1) return null;

  if (direction === 'next') {
    return index + 1 < candidates.length ? candidates[index + 1] : null;
  }
  return index - 1 >= 0 ? candidates[index - 1] : null;
}

export function findSpatialNeighbor(
  current: HTMLElement,
  candidates: HTMLElement[],
  direction: NavigationDirection,
): HTMLElement | null {
  if (!hasMeasurableRects(candidates)) {
    if (direction === 'down' || direction === 'right') {
      return findSequentialNeighbor(current, candidates, 'next');
    }
    return findSequentialNeighbor(current, candidates, 'prev');
  }

  const cur = current.getBoundingClientRect();
  const curCx = cur.left + cur.width / 2;
  const curCy = cur.top + cur.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    if (cand === current) continue;

    const r = cand.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;

    const rCx = r.left + r.width / 2;
    const rCy = r.top + r.height / 2;

    if (direction === 'down') {
      if (rCy <= curCy + 2 || r.top < cur.top + 2) continue;
      const overlap = Math.min(cur.right, r.right) - Math.max(cur.left, r.left);
      const dx = overlap > 0 ? Math.abs(rCx - curCx) * 0.1 : Math.abs(rCx - curCx) + 250;
      const dy = rCy - curCy;
      const score = dy * 2 + dx;
      if (score < bestScore - 0.5) {
        bestScore = score;
        best = cand;
      }
    } else if (direction === 'up') {
      if (rCy >= curCy - 2 || r.bottom > cur.bottom - 2) continue;
      const overlap = Math.min(cur.right, r.right) - Math.max(cur.left, r.left);
      const dx = overlap > 0 ? Math.abs(rCx - curCx) * 0.1 : Math.abs(rCx - curCx) + 250;
      const dy = curCy - rCy;
      const score = dy * 2 + dx;
      if (score < bestScore - 0.5) {
        bestScore = score;
        best = cand;
      }
    } else if (direction === 'right') {
      const rowTolerance = Math.max(cur.height, r.height) * 0.75;
      const verticalOverlap = Math.min(cur.bottom, r.bottom) - Math.max(cur.top, r.top);
      const sameRow = verticalOverlap > 0 || Math.abs(rCy - curCy) <= rowTolerance;
      if (!sameRow || rCx <= curCx + 2 || r.left < cur.left + 2) continue;
      const score = (rCx - curCx) + Math.abs(rCy - curCy) * 3;
      if (score < bestScore - 0.5) {
        bestScore = score;
        best = cand;
      }
    } else if (direction === 'left') {
      const rowTolerance = Math.max(cur.height, r.height) * 0.75;
      const verticalOverlap = Math.min(cur.bottom, r.bottom) - Math.max(cur.top, r.top);
      const sameRow = verticalOverlap > 0 || Math.abs(rCy - curCy) <= rowTolerance;
      if (!sameRow || rCx >= curCx - 2 || r.right > cur.right - 2) continue;
      const score = (curCx - rCx) + Math.abs(rCy - curCy) * 3;
      if (score < bestScore - 0.5) {
        bestScore = score;
        best = cand;
      }
    }
  }

  return best;
}

export function focusFieldForImmediateInput(target: HTMLElement): void {
  target.focus({ preventScroll: false });
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  if (isInputElement(target)) {
    const type = (target.type || 'text').toLowerCase();
    if (!NATIVE_ARROW_INPUT_TYPES.has(type) && typeof target.select === 'function') {
      try {
        target.select();
      } catch {
        // Ignore selection errors on unsupported input types
      }
    }
  } else if (isTextAreaElement(target)) {
    if (isGridCellElement(target)) {
      try {
        target.select();
      } catch {
        // Ignore selection errors
      }
    } else {
      try {
        const len = (target.value || '').length;
        target.setSelectionRange(len, len);
      } catch {
        // Ignore selection errors
      }
    }
  }
}

export function moveFocusByFormNavigation(
  current: HTMLElement,
  mode: NavigationDirection | SequentialDirection,
): boolean {
  const scopeRoot = getNavigationScopeRoot(current);
  const candidates = getEditableFieldsInScope(scopeRoot);
  if (candidates.length === 0) return false;

  // Ensure current element is represented if it was temporarily non-standard
  const ordered = candidates.includes(current)
    ? candidates
    : (() => {
        const all = Array.from(scopeRoot.querySelectorAll('input, textarea, select')).filter(
          (el): el is HTMLElement => el === current || isFocusableTargetField(el),
        );
        return all;
      })();

  const target =
    mode === 'next' || mode === 'prev'
      ? findSequentialNeighbor(current, ordered, mode)
      : findSpatialNeighbor(current, ordered, mode);

  if (!target) return false;
  focusFieldForImmediateInput(target);
  return true;
}

function shouldLetFormSubmitOnEnter(el: HTMLElement): boolean {
  const form = typeof el.closest === 'function' ? el.closest('form') : null;
  if (!form) return false;
  const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
  if (!submitBtn) return false;
  const fieldsInForm = getEditableFieldsInScope(form);
  return fieldsInForm.length <= 1;
}

export function handleGlobalFormKeyDown(e: KeyboardEvent): boolean {
  if (e.defaultPrevented) return false;

  const activeEl = (e.target as HTMLElement | null) || (document.activeElement as HTMLElement | null);
  if (!isNavigableFormField(activeEl)) return false;

  // Spreadsheet grids are handled by useGridSelection
  if (isGridCellElement(activeEl)) return false;

  // Do not hijack Enter/Arrow keys when a higher modal blocks the current element
  const modalRoot = typeof activeEl.closest === 'function' ? activeEl.closest(MODAL_OVERLAY_SELECTOR) : null;
  if (!modalRoot) {
    const visibleModals = Array.from(document.querySelectorAll(MODAL_OVERLAY_SELECTOR)).filter(
      isOverlayElementBlocking,
    );
    if (visibleModals.length > 0) return false;
  }

  if (e.key === 'Enter') {
    if (e.altKey) return false;

    if (isTextAreaElement(activeEl)) {
      if (!(e.ctrlKey || e.metaKey || activeEl.dataset?.enterNext === 'true')) {
        return false;
      }
      e.preventDefault();
      return moveFocusByFormNavigation(activeEl, e.shiftKey ? 'prev' : 'next');
    }

    if (isSelectElement(activeEl)) {
      // Preserve native select confirmation with Enter
      return false;
    }

    if (e.ctrlKey || e.metaKey) return false;
    if (shouldLetFormSubmitOnEnter(activeEl)) return false;

    const moved = moveFocusByFormNavigation(activeEl, e.shiftKey ? 'prev' : 'next');
    if (moved) {
      e.preventDefault();
      return true;
    }
    return false;
  }

  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;

  const arrowMap: Record<string, NavigationDirection> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
  };
  const direction = arrowMap[e.key];
  if (!direction) return false;

  if (isSelectElement(activeEl)) {
    // Preserve native select option navigation
    return false;
  }

  if (!canNavigateFromInputBoundary(activeEl, direction)) {
    return false;
  }

  let moved = moveFocusByFormNavigation(activeEl, direction);
  if (!moved && (direction === 'down' || direction === 'up')) {
    // Fallback to sequential neighbor when stacked cleanly or transitioning across sections
    moved = moveFocusByFormNavigation(activeEl, direction === 'down' ? 'next' : 'prev');
  }

  if (moved) {
    e.preventDefault();
    return true;
  }

  return false;
}
