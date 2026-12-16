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
  highlightDurationMs = 5000,
}: UseTableNavigationHighlightOptions<T>) {
  const navigationTarget = useUiStore((state) => state.navigationTarget);
  const clearNavigationTarget = useUiStore((state) => state.clearNavigationTarget);

  const [highlightedStudentId, setHighlightedStudentId] = useState<string | null>(null);
  const [highlightedCellId, setHighlightedCellId] = useState<string | null>(null);
  const [highlightedIntent, setHighlightedIntent] = useState<NavigationIntent | null>(null);

  const processedRequestIdRef = useRef<number | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearHighlight = useCallback(() => {
    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setHighlightedStudentId(null);
    setHighlightedCellId(null);
    setHighlightedIntent(null);
  }, []);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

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

    const targetStudentId = String(navigationTarget.studentId);
    const rowIndex = rows.findIndex((r) => String(getRowId(r)) === targetStudentId);
    if (rowIndex === -1) return;

    const matchedRow = rows[rowIndex];
    processedRequestIdRef.current = navigationTarget.requestId;

    onBeforeHighlight?.(navigationTarget, matchedRow, rowIndex);
    scrollToIndex?.(rowIndex, "center");

    const resolvedControl = resolveTargetControl
      ? resolveTargetControl(matchedRow, rowIndex, navigationTarget)
      : {};

    setHighlightedStudentId(targetStudentId);
    setHighlightedCellId(resolvedControl.elementId || resolvedControl.fallbackElementId || null);
    setHighlightedIntent(navigationTarget.intent || "missing");

    if (clearTimerRef.current) {
      clearTimeout(clearTimerRef.current);
    }
    clearTimerRef.current = setTimeout(() => {
      setHighlightedStudentId(null);
      setHighlightedCellId(null);
      setHighlightedIntent(null);
      clearTimerRef.current = null;
    }, highlightDurationMs);

    const requestId = navigationTarget.requestId;
    let attempts = 0;
    const maxAttempts = 20;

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
        scrollToIndex?.(rowIndex, "center");
        rafRef.current = requestAnimationFrame(focusAndScrollControl);
        return;
      }

      if (
        resolvedControl.focusGridCell &&
        onFocusCell &&
        resolvedControl.cellRow !== undefined &&
        resolvedControl.cellCol !== undefined
      ) {
        onFocusCell(resolvedControl.cellRow, resolvedControl.cellCol);
      }

      const scrollTarget = targetEl || rowEl;
      if (scrollTarget && typeof scrollTarget.scrollIntoView === "function") {
        scrollTarget.scrollIntoView({
          behavior: "smooth",
          block: "center",
          inline: "center",
        });
      }

      if (targetEl && typeof (targetEl as HTMLElement).focus === "function") {
        try {
          (targetEl as HTMLElement).focus({ preventScroll: true });
        } catch {
          (targetEl as HTMLElement).focus();
        }
      }

      clearNavigationTarget(requestId);
    };

    rafRef.current = requestAnimationFrame(focusAndScrollControl);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    navigationTarget,
    page,
    subjectId,
    rows,
    getRowId,
    scrollToIndex,
    resolveTargetControl,
    onFocusCell,
    onBeforeHighlight,
    readyToHighlight,
    highlightDurationMs,
    clearNavigationTarget,
  ]);

  return {
    highlightedStudentId,
    highlightedCellId,
    highlightedIntent,
    clearHighlight,
  };
}
