import { useEffect, useRef, useState, useCallback } from "react";
import {
  useUiStore,
  type NavigationIntent,
  type NavigationTarget,
} from "../stores/useUiStore";

export interface ResolvedControlTarget {
  elementId?: string;
  fallbackElementId?: string;
  cellRow?: number;
  cellCol?: number;
  focusGridCell?: boolean;
}

export interface UseTableNavigationHighlightOptions<T> {
  page: string;
  subjectId?: string;
  rows: T[];
  getRowId: (row: T) => string;
  scrollToIndex?: (index: number, align?: "nearest" | "start" | "center") => void;
  resolveTargetControl?: (
    row: T,
    rowIndex: number,
    target: NavigationTarget,
  ) => ResolvedControlTarget;
  onFocusCell?: (row: number, col: number) => void;
  onBeforeHighlight?: (target: NavigationTarget, row: T, rowIndex: number) => void;
  readyToHighlight?: boolean;
  highlightDurationMs?: number;
}

export const getNavRowHighlightClass = (
  isHighlighted: boolean,
  intent: NavigationIntent | null,
): string => {
  if (!isHighlighted) return "";
  if (intent === "tied_rank") return "nav-target-row nav-target-row-tied";
  if (intent === "below_kkm" || intent === "below_kkm_co") {
    return "nav-target-row nav-target-row-attention";
  }
  return "nav-target-row nav-target-row-missing";
};

export const getNavCellHighlightClass = (
  isHighlighted: boolean,
  intent: NavigationIntent | null,
): string => {
  if (!isHighlighted) return "";
  if (intent === "tied_rank") return "nav-target-cell nav-target-cell-tied";
  if (intent === "below_kkm" || intent === "below_kkm_co") {
    return "nav-target-cell nav-target-cell-attention";
  }
  return "nav-target-cell nav-target-cell-missing";
};

export const HEADER_CLEARANCE_PX = 6;

const findScrollableTableContainer = (el: HTMLElement | null): HTMLElement | null => {
  let cur = el?.parentElement || null;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const tag = cur.tagName;
    if (tag !== "TABLE" && tag !== "TBODY" && tag !== "THEAD" && tag !== "TR") {
      const style = typeof window !== "undefined" ? window.getComputedStyle(cur) : null;
      const overflowY = style?.overflowY || "";
      const overflowX = style?.overflowX || "";
      if (
        overflowY === "auto" ||
        overflowY === "scroll" ||
        overflowX === "auto" ||
        overflowX === "scroll" ||
        cur.classList.contains("overflow-auto")
      ) {
        return cur;
      }
    }
    cur = cur.parentElement;
  }
  return null;
};

const ensureTableContainerInViewport = (scrollContainer: HTMLElement) => {
  if (typeof window === "undefined") return;
  const navHeader = document.querySelector("header");
  const navBottom = navHeader ? Math.max(0, navHeader.getBoundingClientRect().bottom) : 0;
  const mainEl = scrollContainer.closest("main") as HTMLElement | null;
  const cRect = scrollContainer.getBoundingClientRect();

  if (cRect.top < navBottom + 4) {
    const diff = navBottom + 8 - cRect.top;
    if (mainEl && mainEl.scrollTop > 0) {
      mainEl.scrollTop = Math.max(0, mainEl.scrollTop - diff);
    }
    if (window.scrollY > 0) {
      window.scrollTo({ top: Math.max(0, window.scrollY - diff), behavior: "auto" });
    }
  } else if (cRect.top > window.innerHeight - 160) {
    const shift = cRect.top - (navBottom + 12);
    if (shift > 0) {
      if (mainEl && mainEl.scrollHeight > mainEl.clientHeight) {
        mainEl.scrollTop += shift;
      } else {
        window.scrollTo({ top: window.scrollY + shift, behavior: "auto" });
      }
    }
  }
};

export const alignRowBelowStickyHeader = (
  rowEl: HTMLElement,
  scrollContainer: HTMLElement,
  clearancePx = HEADER_CLEARANCE_PX,
): number => {
  const tableEl = rowEl.closest("table");
  const thead = tableEl?.querySelector("thead") as HTMLElement | null;
  const containerRect = scrollContainer.getBoundingClientRect();
  const theadRect = thead ? thead.getBoundingClientRect() : null;
  const theadBottom =
    theadRect && theadRect.height > 0 ? theadRect.bottom : containerRect.top;
  const rowRect = rowEl.getBoundingClientRect();
  const desiredRowTop = theadBottom + clearancePx;
  const deltaY = rowRect.top - desiredRowTop;

  if (Math.abs(deltaY) < 1) return 0;

  const maxScrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
  const prevScrollTop = scrollContainer.scrollTop;
  const nextScrollTop = Math.max(0, Math.min(maxScrollTop, prevScrollTop + deltaY));
  scrollContainer.scrollTop = nextScrollTop;
  return Math.abs(nextScrollTop - prevScrollTop);
};

const alignCellHorizontally = (
  targetEl: HTMLElement,
  rowEl: HTMLElement,
  scrollContainer: HTMLElement,
) => {
  const cellEl = (targetEl.closest("td, th") as HTMLElement | null) || targetEl;
  const cellPosition =
    typeof window !== "undefined" ? window.getComputedStyle(cellEl).position : "";
  if (cellPosition === "sticky") return;

  const containerRect = scrollContainer.getBoundingClientRect();
  if (containerRect.width <= 0) return;

  let stickyLeftEdge = containerRect.left;
  const rowCells = Array.from(rowEl.children) as HTMLElement[];
  for (let i = 0; i < rowCells.length; i++) {
    const cell = rowCells[i];
    const pos = typeof window !== "undefined" ? window.getComputedStyle(cell).position : "";
    if (pos === "sticky") {
      const rect = cell.getBoundingClientRect();
      if (rect.left - containerRect.left < containerRect.width * 0.65) {
        stickyLeftEdge = Math.max(stickyLeftEdge, rect.right);
      }
    }
  }

  const visibleLeft = stickyLeftEdge + 8;
  const visibleRight = containerRect.right - 12;
  const targetRect = targetEl.getBoundingClientRect();
  const maxScrollLeft = Math.max(0, scrollContainer.scrollWidth - scrollContainer.clientWidth);

  if (targetRect.left < visibleLeft) {
    scrollContainer.scrollLeft = Math.max(
      0,
      scrollContainer.scrollLeft - (visibleLeft - targetRect.left),
    );
  } else if (targetRect.right > visibleRight) {
    scrollContainer.scrollLeft = Math.min(
      maxScrollLeft,
      scrollContainer.scrollLeft + (targetRect.right - visibleRight),
    );
  }
};

export function useTableNavigationHighlight<T>({
  page,
  subjectId,
  rows,
  getRowId,
  scrollToIndex,
  resolveTargetControl,
  onFocusCell,
  onBeforeHighlight,
  readyToHighlight = true,
}: UseTableNavigationHighlightOptions<T>) {
  const navigationTarget = useUiStore((state) => state.navigationTarget);
  const clearNavigationTarget = useUiStore((state) => state.clearNavigationTarget);

  const [highlightedStudentId, setHighlightedStudentId] = useState<string | null>(null);
  const [highlightedCellId, setHighlightedCellId] = useState<string | null>(null);
  const [highlightedIntent, setHighlightedIntent] = useState<NavigationIntent | null>(null);

  const processedRequestIdRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const interactionCleanupRef = useRef<(() => void) | null>(null);

  const rowsRef = useRef(rows);
  const getRowIdRef = useRef(getRowId);
  const scrollToIndexRef = useRef(scrollToIndex);
  const resolveTargetControlRef = useRef(resolveTargetControl);
  const onFocusCellRef = useRef(onFocusCell);
  const onBeforeHighlightRef = useRef(onBeforeHighlight);
  rowsRef.current = rows;
  getRowIdRef.current = getRowId;
  scrollToIndexRef.current = scrollToIndex;
  resolveTargetControlRef.current = resolveTargetControl;
  onFocusCellRef.current = onFocusCell;
  onBeforeHighlightRef.current = onBeforeHighlight;

  const detachInteractionListeners = useCallback(() => {
    if (interactionCleanupRef.current) {
      interactionCleanupRef.current();
      interactionCleanupRef.current = null;
    }
  }, []);

  const clearHighlight = useCallback(() => {
    detachInteractionListeners();
    setHighlightedStudentId(null);
    setHighlightedCellId(null);
    setHighlightedIntent(null);
  }, [detachInteractionListeners]);

  useEffect(() => {
    return () => {
      detachInteractionListeners();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [detachInteractionListeners]);

  useEffect(() => {
    if (!readyToHighlight) return;
    if (!navigationTarget) return;
    if (navigationTarget.page !== page) return;
    if (subjectId !== undefined) {
      const targetSubject = navigationTarget.subjectId || "keseluruhan";
      if (targetSubject !== subjectId) return;
    }
    if (!navigationTarget.studentId) return;
    if (processedRequestIdRef.current === navigationTarget.requestId) return;

    const currentRows = rowsRef.current;
    const targetStudentId = String(navigationTarget.studentId);
    const rowIndex = currentRows.findIndex(
      (r) => String(getRowIdRef.current(r)) === targetStudentId,
    );
    if (rowIndex === -1) return;

    const matchedRow = currentRows[rowIndex];
    processedRequestIdRef.current = navigationTarget.requestId;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    detachInteractionListeners();

    onBeforeHighlightRef.current?.(navigationTarget, matchedRow, rowIndex);
    scrollToIndexRef.current?.(rowIndex, "start");

    const resolvedControl = resolveTargetControlRef.current
      ? resolveTargetControlRef.current(matchedRow, rowIndex, navigationTarget)
      : {};

    setHighlightedStudentId(targetStudentId);
    setHighlightedCellId(resolvedControl.elementId || resolvedControl.fallbackElementId || null);
    setHighlightedIntent(navigationTarget.intent || "missing");

    const requestId = navigationTarget.requestId;
    let attempts = 0;
    let settledPasses = 0;
    const maxAttempts = 30;

    const focusAndScrollControl = () => {
      const rowEl = document.getElementById(targetStudentId);
      const primaryEl = resolvedControl.elementId
        ? document.getElementById(resolvedControl.elementId)
        : null;
      const fallbackEl = resolvedControl.fallbackElementId
        ? document.getElementById(resolvedControl.fallbackElementId)
        : null;
      const targetEl = primaryEl || fallbackEl;

      if (!rowEl && !targetEl && attempts < maxAttempts) {
        attempts++;
        scrollToIndexRef.current?.(rowIndex, "start");
        rafRef.current = requestAnimationFrame(focusAndScrollControl);
        return;
      }

      if (rowEl) {
        const scrollContainer = findScrollableTableContainer(rowEl);
        if (scrollContainer) {
          ensureTableContainerInViewport(scrollContainer);
          const appliedDelta = alignRowBelowStickyHeader(rowEl, scrollContainer);
          if (appliedDelta >= 1 && attempts < maxAttempts) {
            settledPasses = 0;
            attempts++;
            rafRef.current = requestAnimationFrame(focusAndScrollControl);
            return;
          }
          if (settledPasses < 2 && attempts < maxAttempts) {
            settledPasses++;
            attempts++;
            rafRef.current = requestAnimationFrame(focusAndScrollControl);
            return;
          }
          if (targetEl) {
            alignCellHorizontally(targetEl, rowEl, scrollContainer);
          }
        }
      }

      rafRef.current = null;

      if (
        resolvedControl.focusGridCell &&
        onFocusCellRef.current &&
        resolvedControl.cellRow !== undefined &&
        resolvedControl.cellCol !== undefined
      ) {
        onFocusCellRef.current(resolvedControl.cellRow, resolvedControl.cellCol);
      }

      if (targetEl && typeof (targetEl as HTMLElement).focus === "function") {
        try {
          (targetEl as HTMLElement).focus({ preventScroll: true });
        } catch {
          (targetEl as HTMLElement).focus();
        }
      }

      clearNavigationTarget(requestId);

      if (typeof document !== "undefined") {
        const targetCellEl =
          (targetEl?.closest("td, th") as HTMLElement | null) || targetEl || rowEl;

        let armed = false;
        const armTimer = setTimeout(() => {
          armed = true;
        }, 0);

        const isInsideTargetCell = (node: EventTarget | null) => {
          if (!node || !(node instanceof Node)) return false;
          if (targetCellEl && targetCellEl.contains(node)) return true;
          if (targetEl && targetEl.contains(node)) return true;
          return false;
        };

        const handlePointerDown = (e: PointerEvent) => {
          if (!armed) return;
          if (isInsideTargetCell(e.target)) return;
          clearHighlight();
        };

        const handleFocusIn = (e: FocusEvent) => {
          if (!armed) return;
          if (isInsideTargetCell(e.target)) return;
          clearHighlight();
        };

        document.addEventListener("pointerdown", handlePointerDown, true);
        document.addEventListener("focusin", handleFocusIn, true);
        interactionCleanupRef.current = () => {
          clearTimeout(armTimer);
          document.removeEventListener("pointerdown", handlePointerDown, true);
          document.removeEventListener("focusin", handleFocusIn, true);
        };
      }
    };

    rafRef.current = requestAnimationFrame(focusAndScrollControl);
  }, [
    navigationTarget,
    page,
    subjectId,
    rows.length,
    readyToHighlight,
    clearNavigationTarget,
    clearHighlight,
    detachInteractionListeners,
  ]);

  return {
    highlightedStudentId,
    highlightedCellId,
    highlightedIntent,
    clearHighlight,
  };
}
