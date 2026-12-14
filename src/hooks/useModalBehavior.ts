import React, { useEffect, useId, useRef } from 'react';
import { isEditableTextControlElement } from '../utils/clipboard';
import { isGridCellElement } from '../utils/keyboardNavigation';

const activeModalStack: string[] = [];
let previousBodyOverflow: string | null = null;

export const pushModalToStack = (modalId: string): void => {
  if (!activeModalStack.includes(modalId)) {
    activeModalStack.push(modalId);
  }
};

export const removeModalFromStack = (modalId: string): void => {
  const index = activeModalStack.lastIndexOf(modalId);
  if (index !== -1) {
    activeModalStack.splice(index, 1);
  }
};

export const isTopModalInStack = (modalId: string): boolean => {
  if (activeModalStack.length === 0) return false;
  return activeModalStack[activeModalStack.length - 1] === modalId;
};

export const getModalStackLength = (): number => activeModalStack.length;

export const resetModalStackForTests = (): void => {
  activeModalStack.length = 0;
  previousBodyOverflow = null;
};

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"]):not([disabled])',
].join(', ');

export interface UseModalBehaviorOptions {
  isOpen: boolean;
  onClose?: () => void;
  closeOnEscape?: boolean;
  closeOnBackdrop?: boolean;
  disabled?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  autoFocus?: boolean;
  returnFocus?: boolean;
  lockScroll?: boolean;
}

export interface UseModalBehaviorResult {
  modalId: string;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  handleBackdropMouseDown: (e: React.MouseEvent<HTMLElement>) => void;
  handleBackdropClick: (e: React.MouseEvent<HTMLElement>) => void;
}

export const useModalBehavior = ({
  isOpen,
  onClose,
  closeOnEscape = true,
  closeOnBackdrop = true,
  disabled = false,
  initialFocusRef,
  autoFocus = true,
  returnFocus = true,
  lockScroll = true,
}: UseModalBehaviorOptions): UseModalBehaviorResult => {
  const modalId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusedRef = useRef<HTMLElement | null>(null);
  const backdropPointerDownRef = useRef(false);
  const wasOpenRef = useRef(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closeOptionsRef = useRef({ closeOnEscape, disabled });
  closeOptionsRef.current = { closeOnEscape, disabled };

  // Stack registration, ESC listener (topmost modal only), and body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const hadModalsBefore = activeModalStack.length > 0;
    pushModalToStack(modalId);

    if (lockScroll && typeof document !== 'undefined' && !hadModalsBefore) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!isTopModalInStack(modalId)) return;

      const targetEl =
        (e.target instanceof HTMLElement ? e.target : null) ||
        (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      if (
        targetEl &&
        dialogRef.current?.contains(targetEl) &&
        isEditableTextControlElement(targetEl) &&
        isGridCellElement(targetEl)
      ) {
        return;
      }

      const { closeOnEscape: canEsc, disabled: isDisabled } = closeOptionsRef.current;
      if (canEsc && !isDisabled && onCloseRef.current) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      removeModalFromStack(modalId);

      if (lockScroll && typeof document !== 'undefined' && activeModalStack.length === 0) {
        if (previousBodyOverflow !== null) {
          document.body.style.overflow = previousBodyOverflow;
          previousBodyOverflow = null;
        } else {
          document.body.style.overflow = '';
        }
      }
    };
  }, [isOpen, modalId, lockScroll]);

  // Auto-focus on open and restore focus to trigger element on close
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      previousFocusedRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (autoFocus) {
        const rafId = window.requestAnimationFrame(() => {
          const explicitTarget = initialFocusRef?.current;
          if (explicitTarget && typeof explicitTarget.focus === 'function') {
            explicitTarget.focus({ preventScroll: true });
            return;
          }

          const container = dialogRef.current;
          if (!container) return;

          const dataAutoFocusTarget = container.querySelector<HTMLElement>('[data-modal-autofocus]');
          if (dataAutoFocusTarget && typeof dataAutoFocusTarget.focus === 'function') {
            dataAutoFocusTarget.focus({ preventScroll: true });
            return;
          }

          const firstFocusable = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
          if (firstFocusable && typeof firstFocusable.focus === 'function') {
            firstFocusable.focus({ preventScroll: true });
            return;
          }

          if (typeof container.focus === 'function') {
            container.focus({ preventScroll: true });
          }
        });

        return () => window.cancelAnimationFrame(rafId);
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      if (returnFocus) {
        const targetToRestore = previousFocusedRef.current;
        previousFocusedRef.current = null;
        if (targetToRestore && targetToRestore.isConnected) {
          window.requestAnimationFrame(() => {
            targetToRestore.focus({ preventScroll: true });
          });
        }
      }
    }
  }, [isOpen, autoFocus, returnFocus, initialFocusRef]);

  // Also restore focus if the modal component unmounts while still open
  useEffect(() => {
    return () => {
      if (wasOpenRef.current && returnFocus) {
        const targetToRestore = previousFocusedRef.current;
        previousFocusedRef.current = null;
        wasOpenRef.current = false;
        if (targetToRestore && targetToRestore.isConnected) {
          window.requestAnimationFrame(() => {
            targetToRestore.focus({ preventScroll: true });
          });
        }
      }
    };
  }, [returnFocus]);

  const handleBackdropMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    backdropPointerDownRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLElement>) => {
    const startedAndEndedOnBackdrop =
      e.target === e.currentTarget && backdropPointerDownRef.current;
    backdropPointerDownRef.current = false;

    if (!startedAndEndedOnBackdrop) return;
    if (closeOnBackdrop && !disabled && onCloseRef.current) {
      e.stopPropagation();
      onCloseRef.current();
    }
  };

  return {
    modalId,
    dialogRef,
    handleBackdropMouseDown,
    handleBackdropClick,
  };
};
