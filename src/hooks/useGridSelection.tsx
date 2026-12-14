import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  isBlockedByTopmostOverlay,
  isElementVisible,
  isGridCellElement,
  parseGridCellCoords,
} from "../utils/keyboardNavigation";
import { isEditableTextControlElement } from "../utils/clipboard";

const scrollCellIntoView = (el: HTMLElement | null, containerClass: string) => {
    if (!el) return;
    el.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
    
    // Adjust scroll due to sticky headers/columns
    setTimeout(() => {
        const container = (el.closest(`.${containerClass}`) || el.closest('.overflow-auto') || el.closest('.overflow-y-auto') || el.closest('div[style*="overflow"]')) as HTMLElement | null;
        if (!container) return;
        
        const containerRect = container.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        
        let maxStickyTop = 0;
        let maxStickyLeft = 0;

        const elStyle = window.getComputedStyle(el);
        const isElStickyTop = el.classList.contains('sticky') && (elStyle.top !== 'auto' || el.classList.contains('top-0'));
        const isElStickyLeft = el.classList.contains('sticky') && (elStyle.left !== 'auto' || el.classList.contains('left-0'));
        
        // Find sticky siblings/parents
        const stickies = container.querySelectorAll('.sticky');
        stickies.forEach(sticky => {
            if (sticky === el) return; // Ignore itself when determining obstacle boundaries

            const style = window.getComputedStyle(sticky);
            const rect = sticky.getBoundingClientRect();
            
            // Estimate if it's a top header
            if ((style.top !== 'auto' || sticky.classList.contains('top-0')) && rect.top <= containerRect.top + 100) {
                maxStickyTop = Math.max(maxStickyTop, rect.bottom - containerRect.top);
            }
            // Estimate if it's a left col
            if ((style.left !== 'auto' || sticky.classList.contains('left-0')) && (rect.left - containerRect.left) < containerRect.width / 2) {
                maxStickyLeft = Math.max(maxStickyLeft, rect.right - containerRect.left);
            }
        });
        
        // Add a bit of padding to the offsets, but only if the target element isn't itself a sticky element of that type
        const topOffset = (!isElStickyTop && maxStickyTop > 0) ? maxStickyTop + 10 : 0;
        const leftOffset = (!isElStickyLeft && maxStickyLeft > 0) ? maxStickyLeft + 10 : 0;
        const bottomOffset = 20;
        const rightOffset = 20;

        if (topOffset > 0 && elRect.top < containerRect.top + topOffset) {
            container.scrollTop -= (containerRect.top + topOffset - elRect.top);
        } else if (elRect.bottom > containerRect.bottom - bottomOffset) {
            container.scrollTop += (elRect.bottom - (containerRect.bottom - bottomOffset));
        }

        if (leftOffset > 0 && elRect.left < containerRect.left + leftOffset) {
            container.scrollLeft -= (containerRect.left + leftOffset - elRect.left);
        } else if (elRect.right > containerRect.right - rightOffset) {
            container.scrollLeft += (elRect.right - (containerRect.right - rightOffset));
        }
    }, 10);
};

const findFocusableTargetInCell = (cellEl: HTMLElement): HTMLElement => {
  const tag = cellEl.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return cellEl;
  }

  const formControls = Array.from(
    cellEl.querySelectorAll(
      'input:not([type="hidden"]):not([type="file"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
    ),
  ) as HTMLElement[];

  for (let i = 0; i < formControls.length; i++) {
    if (isElementVisible(formControls[i])) {
      return formControls[i];
    }
  }

  const interactiveControls = Array.from(
    cellEl.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ) as HTMLElement[];

  for (let i = 0; i < interactiveControls.length; i++) {
    if (isElementVisible(interactiveControls[i])) {
      return interactiveControls[i];
    }
  }

  return cellEl;
};

export interface GridSelectionBounds {
  minR: number;
  maxR: number;
  minC: number;
  maxC: number;
}

export interface UseGridSelectionOptions {
  rowsCount: number;
  colsCount: number;
  minColIndex?: number;
  containerClass?: string;
  onDeleteSelection?: ((bounds: GridSelectionBounds) => void) | undefined;
  onEnsureRowVisible?: (rowIndex: number) => void;
  onGridPaste?: ((e: ClipboardEvent, anchor: { r: number; c: number }) => void) | undefined;
}

export function useGridSelection({
  rowsCount,
  colsCount,
  minColIndex = 0,
  containerClass = "grid-table-container",
  onDeleteSelection = undefined as any,
  onEnsureRowVisible,
  onGridPaste = undefined as any,
}: UseGridSelectionOptions) {
  const [selectionStart, setSelectionStart] = useState<{ r: number; c: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ r: number; c: number } | null>(null);
  const [isSelectingState, setIsSelectingState] = useState(false);
  const isSelectingRef = useRef(false);
  const selectionStartRef = useRef<{ r: number; c: number } | null>(null);
  const selectionEndRef = useRef<{ r: number; c: number } | null>(null);
  const isProgrammaticFocus = useRef(false);
  const programmaticFocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEnsureRowVisibleRef = useRef(onEnsureRowVisible);
  const rowsCountRef = useRef(rowsCount);
  const colsCountRef = useRef(colsCount);
  const minColIndexRef = useRef(minColIndex);
  const onDeleteSelectionRef = useRef(onDeleteSelection);
  const onGridPasteRef = useRef(onGridPaste);

  selectionStartRef.current = selectionStart;
  selectionEndRef.current = selectionEnd;
  onEnsureRowVisibleRef.current = onEnsureRowVisible;
  rowsCountRef.current = rowsCount;
  colsCountRef.current = colsCount;
  minColIndexRef.current = minColIndex;
  onDeleteSelectionRef.current = onDeleteSelection;
  onGridPasteRef.current = onGridPaste;

  const setIsSelecting = useCallback((val: boolean) => {
    isSelectingRef.current = val;
    setIsSelectingState(val);
  }, []);
  
  const isSelecting = isSelectingState;

  const selectionBounds = useMemo<GridSelectionBounds | null>(() => {
    if (!selectionStart || !selectionEnd) return null;
    return {
      minR: Math.min(selectionStart.r, selectionEnd.r),
      maxR: Math.max(selectionStart.r, selectionEnd.r),
      minC: Math.min(selectionStart.c, selectionEnd.c),
      maxC: Math.max(selectionStart.c, selectionEnd.c),
    };
  }, [selectionStart, selectionEnd]);

  const selectionBoundsRef = useRef<GridSelectionBounds | null>(selectionBounds);
  selectionBoundsRef.current = selectionBounds;

  const getSelectionBounds = useCallback(() => selectionBounds, [selectionBounds]);

  useEffect(() => {
    let focusRafId: number | null = null;

    const clearProgrammaticFocusTimer = () => {
      if (programmaticFocusTimerRef.current !== null) {
        clearTimeout(programmaticFocusTimerRef.current);
        programmaticFocusTimerRef.current = null;
      }
    };

    const getActiveContainer = (): HTMLElement | null => {
      const containers = Array.from(document.querySelectorAll(`.${containerClass}`)) as HTMLElement[];
      if (containers.length === 0) return null;
      for (let i = containers.length - 1; i >= 0; i--) {
        if (!isBlockedByTopmostOverlay(containers[i])) {
          return containers[i];
        }
      }
      return null;
    };

    const findTargetCellElement = (containerEl: HTMLElement | null, r: number, c: number): HTMLElement | null => {
      if (containerEl) {
        const match =
          containerEl.querySelector(`[id="cell-${r}-${c}"]`) ||
          containerEl.querySelector(`[id="nilai-cell-${r}-${c}"]`) ||
          containerEl.querySelector(`[id="cocurricular-cell-${r}-${c}"]`);
        if (match) return match as HTMLElement;
      }
      return (
        document.getElementById(`cell-${r}-${c}`) ||
        document.getElementById(`nilai-cell-${r}-${c}`) ||
        document.getElementById(`cocurricular-cell-${r}-${c}`)
      );
    };

    const focusAndScrollTargetCell = (newR: number, newC: number, shouldFocusInput: boolean, attempt = 0) => {
      const containerEl = getActiveContainer();
      const cellEl = findTargetCellElement(containerEl, newR, newC);

      if (cellEl) {
        const focusTarget = findFocusableTargetInCell(cellEl);

        if (shouldFocusInput) {
          clearProgrammaticFocusTimer();
          isProgrammaticFocus.current = true;
          const prevActive = document.activeElement as HTMLElement | null;
          focusTarget.focus({ preventScroll: true });
          if (
            focusTarget === cellEl &&
            prevActive &&
            prevActive !== cellEl &&
            document.activeElement === prevActive &&
            typeof prevActive.blur === "function"
          ) {
            prevActive.blur();
          }
          if (focusTarget instanceof HTMLInputElement || focusTarget instanceof HTMLTextAreaElement) {
            const type = focusTarget instanceof HTMLInputElement ? (focusTarget.type || "text").toLowerCase() : "";
            if (type !== "date" && type !== "time" && typeof focusTarget.setSelectionRange === "function") {
              try {
                const len = (focusTarget.value || "").length;
                focusTarget.setSelectionRange(len, len);
              } catch {
                // Ignore selection error on unsupported input types
              }
            }
          }
          scrollCellIntoView(focusTarget, containerClass);
          programmaticFocusTimerRef.current = setTimeout(() => {
            isProgrammaticFocus.current = false;
            programmaticFocusTimerRef.current = null;
          }, 20);
        } else {
          scrollCellIntoView(cellEl, containerClass);
        }
        return;
      }

      if (attempt < 10) {
        focusRafId = requestAnimationFrame(() => {
          focusAndScrollTargetCell(newR, newC, shouldFocusInput, attempt + 1);
        });
      }
    };

    const handleMouseUpGlobal = () => setIsSelecting(false);
    const handleMouseMoveGlobal = (e: MouseEvent) => {
      if (isSelectingRef.current && e.buttons !== 1) {
        setIsSelecting(false);
      }
    };
    const handleMouseDownGlobal = (e: MouseEvent) => {
      const containerEl = getActiveContainer();
      const isGridActive = containerEl?.contains(e.target as Node);
      if (!isGridActive) {
        selectionStartRef.current = null;
        selectionEndRef.current = null;
        setSelectionStart(null);
        setSelectionEnd(null);
        setIsSelecting(false);
      }
    };
    const handleKeyDownGlobal = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      const containerEl = getActiveContainer();
      if (!containerEl) return;

      const currentRowsCount = rowsCountRef.current;
      const currentColsCount = colsCountRef.current;
      const currentMinCol = minColIndexRef.current;
      const activeEl = document.activeElement as HTMLElement | null;
      const isEditingTextControl = isEditableTextControlElement(activeEl);
      const isFormControl = Boolean(
        activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT"),
      );
      const isGridActive =
        activeEl?.tagName === "BODY" ||
        activeEl === containerEl ||
        Boolean(activeEl && containerEl.contains(activeEl) && (!isFormControl || isGridCellElement(activeEl)));

      if (e.key === "Escape") {
        if (activeEl && containerEl.contains(activeEl) && isEditingTextControl && isGridCellElement(activeEl)) {
          e.preventDefault();
          e.stopPropagation();

          const coords = parseGridCellCoords(activeEl) || selectionEndRef.current;
          const hostCell = (activeEl.closest("td, th") as HTMLElement | null) || containerEl;
          if (hostCell && typeof hostCell.focus === "function") {
            if (!hostCell.hasAttribute("tabindex") && hostCell.tabIndex < 0) {
              hostCell.tabIndex = -1;
            }
            clearProgrammaticFocusTimer();
            isProgrammaticFocus.current = true;
            hostCell.focus({ preventScroll: true });
            programmaticFocusTimerRef.current = setTimeout(() => {
              isProgrammaticFocus.current = false;
              programmaticFocusTimerRef.current = null;
            }, 20);
          } else if (typeof activeEl.blur === "function") {
            activeEl.blur();
          }

          if (coords) {
            selectionStartRef.current = coords;
            selectionEndRef.current = coords;
            setSelectionStart(coords);
            setSelectionEnd(coords);
          }
          setIsSelecting(false);
        }
        return;
      }

      if (e.key === "F2") {
        if (isGridActive && !isEditingTextControl && selectionEndRef.current) {
          const { r, c } = selectionEndRef.current;
          if (r >= 0 && c >= 0) {
            e.preventDefault();
            focusAndScrollTargetCell(r, c, true, 0);
          }
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        if (isEditingTextControl) {
          // Inside an input/textarea: let the browser select only the text inside that field.
          return;
        }
        if (isGridActive && currentRowsCount > 0 && currentColsCount > currentMinCol) {
          e.preventDefault();
          const sel = window.getSelection();
          if (sel) sel.removeAllRanges();
          const nextStart = { r: -1, c: currentMinCol };
          const nextEnd = { r: currentRowsCount - 1, c: currentColsCount - 1 };
          selectionStartRef.current = nextStart;
          selectionEndRef.current = nextEnd;
          setSelectionStart(nextStart);
          setSelectionEnd(nextEnd);
        }
      } else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Tab"].includes(e.key)) {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (currentRowsCount <= 0 || currentColsCount <= currentMinCol) return;
        if (!isGridActive) return;

        const prevEnd =
          selectionEndRef.current ??
          (activeEl && containerEl.contains(activeEl) ? parseGridCellCoords(activeEl) : null);
        if (!prevEnd) return;

        const isInputActive = activeEl?.tagName === "INPUT" || activeEl?.tagName === "TEXTAREA";

        if (activeEl instanceof HTMLInputElement && e.key !== "Enter" && e.key !== "Tab") {
          const inputType = (activeEl.type || "text").toLowerCase();
          if (["date", "time", "datetime-local", "month", "week"].includes(inputType)) {
            return;
          }
        }

        if (!e.shiftKey && isInputActive && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          const input = activeEl as HTMLInputElement | HTMLTextAreaElement;
          if (input.selectionStart !== null && input.selectionEnd !== null) {
            const isFullySelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
            const isAtStart = input.selectionStart === 0 && input.selectionEnd === 0;
            const isAtEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;

            if (!isFullySelected) {
              if (e.key === "ArrowLeft" && !isAtStart) return;
              if (e.key === "ArrowRight" && !isAtEnd) return;
            }
          }
        }

        if (!e.shiftKey && activeEl?.tagName === "TEXTAREA" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          const textarea = activeEl as HTMLTextAreaElement;
          if (textarea.selectionStart !== null && textarea.selectionEnd !== null) {
            const isFullySelected = textarea.selectionStart === 0 && textarea.selectionEnd === textarea.value.length;
            if (!isFullySelected) {
              if (e.key === "ArrowUp" && textarea.value.slice(0, textarea.selectionStart).includes("\n")) {
                return;
              }
              if (e.key === "ArrowDown" && textarea.value.slice(textarea.selectionEnd).includes("\n")) {
                return;
              }
            }
          }
        }

        e.preventDefault();

        let newR = prevEnd.r;
        let newC = prevEnd.c;

        if (e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey)) {
          newR = Math.max(0, newR - 1);
        }
        if (e.key === "ArrowDown" || (e.key === "Enter" && !e.shiftKey)) {
          newR = Math.min(currentRowsCount - 1, newR + 1);
        }
        if (e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)) {
          newC = Math.max(currentMinCol, newC - 1);
        }
        if (e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey)) {
          newC = Math.min(currentColsCount - 1, newC + 1);
        }

        const shouldResetStart = !e.shiftKey || e.key === "Enter" || e.key === "Tab";
        const nextCell = { r: newR, c: newC };
        if (shouldResetStart) {
          selectionStartRef.current = nextCell;
          setSelectionStart(nextCell);
        }
        selectionEndRef.current = nextCell;
        setSelectionEnd(nextCell);

        if (onEnsureRowVisibleRef.current) {
          onEnsureRowVisibleRef.current(newR);
        }

        if (focusRafId !== null) {
          cancelAnimationFrame(focusRafId);
          focusRafId = null;
        }
        focusAndScrollTargetCell(newR, newC, shouldResetStart, 0);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        const currentDeleteHandler = onDeleteSelectionRef.current;
        const currentBounds = selectionBoundsRef.current;
        if (!currentDeleteHandler || !currentBounds) return;

        if (isGridActive) {
          const isMultiSelect = currentBounds.maxR > currentBounds.minR || currentBounds.maxC > currentBounds.minC;
          if (isMultiSelect || !isEditingTextControl) {
            e.preventDefault();
            currentDeleteHandler(currentBounds);
          }
        }
      }
    };

    const handlePasteGlobal = (e: ClipboardEvent) => {
      if (e.defaultPrevented) return;
      const currentPasteHandler = onGridPasteRef.current;
      if (!currentPasteHandler) return;

      const containerEl = getActiveContainer();
      if (!containerEl) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (isEditableTextControlElement(activeEl)) {
        return;
      }

      const isGridFocused =
        activeEl?.tagName === "BODY" ||
        activeEl === containerEl ||
        Boolean(activeEl && containerEl.contains(activeEl));
      if (!isGridFocused) return;

      const bounds = selectionBoundsRef.current;
      if (!bounds) return;

      currentPasteHandler(e, {
        r: Math.max(0, bounds.minR),
        c: Math.max(0, bounds.minC),
      });
    };

    window.addEventListener("mousedown", handleMouseDownGlobal);
    window.addEventListener("mouseup", handleMouseUpGlobal);
    window.addEventListener("mousemove", handleMouseMoveGlobal);
    window.addEventListener("keydown", handleKeyDownGlobal);
    window.addEventListener("paste", handlePasteGlobal);
    return () => {
      if (focusRafId !== null) cancelAnimationFrame(focusRafId);
      clearProgrammaticFocusTimer();
      window.removeEventListener("mousedown", handleMouseDownGlobal);
      window.removeEventListener("mouseup", handleMouseUpGlobal);
      window.removeEventListener("mousemove", handleMouseMoveGlobal);
      window.removeEventListener("keydown", handleKeyDownGlobal);
      window.removeEventListener("paste", handlePasteGlobal);
    };
  }, [containerClass, setIsSelecting]);

  const getSelectionStyle = useCallback(
    (r: number, c: number) => {
      let isCellSelected = false;
      const selectionStyle: Record<string, any> = {};
      const boxShadows: string[] = [];
      let isLeftmost = false;
      let isRightmost = false;
      let isTopmost = false;
      let isBottommost = false;

      const bounds = selectionBounds;

      if (bounds) {
        isCellSelected =
          r >= bounds.minR &&
          r <= bounds.maxR &&
          c >= bounds.minC &&
          c <= bounds.maxC;

        if (isCellSelected) {
          selectionStyle.backgroundColor = "#e0e7ff"; // solid pastel indigo 100% opaque
          if (r === bounds.minR) {
            boxShadows.push("inset 0 2px 0 0 #4f46e5");
            isTopmost = true;
          }
          if (r === bounds.maxR) {
            boxShadows.push("inset 0 -2px 0 0 #4f46e5");
            isBottommost = true;
          }
          if (c === bounds.minC) {
            boxShadows.push("inset 2px 0 0 0 #4f46e5");
            isLeftmost = true;
          }
          if (c === bounds.maxC) {
            boxShadows.push("inset -2px 0 0 0 #4f46e5");
            isRightmost = true;
          }
        }
      }
      if (boxShadows.length > 0) {
        selectionStyle.boxShadow = boxShadows.join(", ");
      }

      const showTransparentInput = false;

      return {
        isCellSelected,
        selectionStyle,
        isLeftmost,
        isRightmost,
        isTopmost,
        isBottommost,
        boxShadows,
        showTransparentInput,
      };
    },
    [selectionBounds],
  );

  const handleMouseDownCell = useCallback((e: any, rowIndex: number, colIndex: number, _inputIdPrefix = "cell") => {
    const target = e.target as HTMLElement | null;
    const isTextControlTarget = isEditableTextControlElement(target);
    const isInteractiveTarget = Boolean(
      isTextControlTarget ||
      target?.tagName === "INPUT" ||
      target?.tagName === "TEXTAREA" ||
      target?.tagName === "SELECT" ||
      target?.tagName === "BUTTON" ||
      target?.closest?.("button, a, label"),
    );

    const nextCoord = { r: rowIndex, c: colIndex };
    if (e.shiftKey && selectionStartRef.current) {
      if (isTextControlTarget) {
        e.preventDefault();
      }
      selectionEndRef.current = nextCoord;
      setSelectionEnd(nextCoord);
      return;
    }

    if (isTextControlTarget) {
      // Let browser focus the input/textarea and place the caret at exact click point
      // without selecting all text or starting a multi-cell grid drag.
      setIsSelecting(false);
      selectionStartRef.current = nextCoord;
      selectionEndRef.current = nextCoord;
      setSelectionStart(nextCoord);
      setSelectionEnd(nextCoord);
      return;
    }

    if (!isInteractiveTarget) {
      e.preventDefault();
    }

    setIsSelecting(true);
    selectionStartRef.current = nextCoord;
    selectionEndRef.current = nextCoord;
    setSelectionStart(nextCoord);
    setSelectionEnd(nextCoord);

    if (!isInteractiveTarget) {
      const hostTarget = (e.currentTarget as HTMLElement | null) || target;
      if (hostTarget && typeof hostTarget.focus === "function") {
        if (!hostTarget.hasAttribute("tabindex") && hostTarget.tabIndex < 0) {
          hostTarget.tabIndex = -1;
        }
        if (programmaticFocusTimerRef.current !== null) {
          clearTimeout(programmaticFocusTimerRef.current);
        }
        isProgrammaticFocus.current = true;
        hostTarget.focus({ preventScroll: true });
        programmaticFocusTimerRef.current = setTimeout(() => {
          isProgrammaticFocus.current = false;
          programmaticFocusTimerRef.current = null;
        }, 20);
      }
    }
  }, [setIsSelecting]);

  const handleMouseEnterCell = useCallback((rowIndex: number, colIndex: number, e?: React.MouseEvent) => {
    if (isSelectingRef.current) {
      if (e && e.buttons !== 1) {
        setIsSelecting(false);
        return;
      }
      const nextCoord = { r: rowIndex, c: colIndex };
      selectionEndRef.current = nextCoord;
      setSelectionEnd(nextCoord);
    }
  }, [setIsSelecting]);

  const handleFocusCell = useCallback((rowIndex: number, colIndex: number) => {
    if (isProgrammaticFocus.current) return;
    if (isSelectingRef.current) return;
    const nextCoord = { r: rowIndex, c: colIndex };
    selectionStartRef.current = nextCoord;
    selectionEndRef.current = nextCoord;
    setSelectionStart((prevStart) => {
      if (prevStart?.r === rowIndex && prevStart?.c === colIndex) return prevStart;
      return nextCoord;
    });
    setSelectionEnd((prevEnd) => {
      if (prevEnd?.r === rowIndex && prevEnd?.c === colIndex) return prevEnd;
      return nextCoord;
    });
  }, []);

  return {
    selectionStart,
    setSelectionStart,
    selectionEnd,
    setSelectionEnd,
    selectionBounds,
    isSelecting,
    setIsSelecting,
    isProgrammaticFocus,
    getSelectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell
  };
}
