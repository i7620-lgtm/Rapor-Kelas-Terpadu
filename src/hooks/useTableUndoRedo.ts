import React, { useCallback, useEffect } from "react";
import {
  cloneHistoryValue,
  TableHistoryScope,
  useTableHistoryStore,
} from "../stores/useTableHistoryStore";

interface UseTableUndoRedoOptions<T> {
  scope: TableHistoryScope;
  tableContainerRef: React.RefObject<HTMLElement | null>;
  onBeforeApply?: () => void;
  onApplySnapshot: (snapshot: T, direction: "undo" | "redo") => void;
  showToast?: (message: string, type?: string) => void;
  disabled?: boolean;
}

export const useTableUndoRedo = <T = any>({
  scope,
  tableContainerRef,
  onBeforeApply,
  onApplySnapshot,
  showToast,
  disabled = false,
}: UseTableUndoRedoOptions<T>) => {
  const scopeHistory = useTableHistoryStore(
    useCallback((state) => state.historyByScope[scope], [scope])
  );

  const canUndo = Boolean(scopeHistory && scopeHistory.past.length > 0);
  const canRedo = Boolean(scopeHistory && scopeHistory.future.length > 0);
  const undoLabel = canUndo
    ? scopeHistory!.past[scopeHistory!.past.length - 1]?.label
    : undefined;
  const redoLabel = canRedo
    ? scopeHistory!.future[scopeHistory!.future.length - 1]?.label
    : undefined;

  const handleUndo = useCallback(() => {
    onBeforeApply?.();
    const entry = useTableHistoryStore.getState().popUndo(scope);
    if (!entry) return;

    onApplySnapshot(cloneHistoryValue(entry.before) as T, "undo");
    if (showToast) {
      showToast(`Urungkan: ${entry.label}`, "info");
    }
  }, [scope, onBeforeApply, onApplySnapshot, showToast]);

  const handleRedo = useCallback(() => {
    onBeforeApply?.();
    const entry = useTableHistoryStore.getState().popRedo(scope);
    if (!entry) return;

    onApplySnapshot(cloneHistoryValue(entry.after) as T, "redo");
    if (showToast) {
      showToast(`Ulangi: ${entry.label}`, "info");
    }
  }, [scope, onBeforeApply, onApplySnapshot, showToast]);

  useEffect(() => {
    if (disabled) return;

    const handleUndoRedoKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;

      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = (key === "y" && !e.shiftKey) || (key === "z" && e.shiftKey);
      if (!isUndo && !isRedo) return;

      if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const isGridContext =
        !activeEl ||
        activeEl === document.body ||
        Boolean(tableContainerRef.current?.contains(activeEl));
      if (!isGridContext) return;

      e.preventDefault();
      if (isUndo) {
        handleUndo();
      } else {
        handleRedo();
      }
    };

    window.addEventListener("keydown", handleUndoRedoKeyDown);
    return () => window.removeEventListener("keydown", handleUndoRedoKeyDown);
  }, [disabled, tableContainerRef, handleUndo, handleRedo]);

  return {
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    handleUndo,
    handleRedo,
  };
};
