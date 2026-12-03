import { useState, useRef, useEffect, useCallback } from 'react';

export interface UseDragScrollOptions {
  dragThreshold?: number; // Distance in pixels before dragging starts (default: 4)
  enableInertia?: boolean; // Whether to glide after releasing drag (default: true)
  enableWheelScroll?: boolean; // Whether to convert vertical wheel to horizontal scroll (default: true)
}

export function useDragScroll<T extends HTMLElement = HTMLElement>(options: UseDragScrollOptions = {}) {
  const {
    dragThreshold = 4,
    enableInertia = true,
    enableWheelScroll = true,
  } = options;

  const ref = useRef<T | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const hasMovedRef = useRef(false);
  const suppressClickRef = useRef(false);

  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  const stopInertia = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const startInertia = useCallback(() => {
    const el = ref.current;
    if (!el || !enableInertia) return;

    let currentVelocity = velocityRef.current * 16; // convert to approx px/frame
    const friction = 0.94;
    const minVelocity = 0.5;

    const step = () => {
      if (!ref.current || Math.abs(currentVelocity) < minVelocity) {
        rafIdRef.current = null;
        return;
      }

      ref.current.scrollLeft -= currentVelocity;
      currentVelocity *= friction;
      rafIdRef.current = requestAnimationFrame(step);
    };

    rafIdRef.current = requestAnimationFrame(step);
  }, [enableInertia]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const onMouseDown = (e: MouseEvent) => {
      // Left click only
      if (e.button !== 0) return;

      stopInertia();
      isDraggingRef.current = true;
      hasMovedRef.current = false;
      suppressClickRef.current = false;

      startXRef.current = e.clientX;
      scrollLeftRef.current = el.scrollLeft;
      lastXRef.current = e.clientX;
      lastTimeRef.current = performance.now();
      velocityRef.current = 0;

      const onMouseMove = (moveEvent: MouseEvent) => {
        if (!isDraggingRef.current || !ref.current) return;

        const deltaX = moveEvent.clientX - startXRef.current;
        if (!hasMovedRef.current && Math.abs(deltaX) >= dragThreshold) {
          hasMovedRef.current = true;
          suppressClickRef.current = true;
          setIsDragging(true);
        }

        if (hasMovedRef.current) {
          ref.current.scrollLeft = scrollLeftRef.current - deltaX;

          const now = performance.now();
          const dt = now - lastTimeRef.current;
          if (dt > 10) {
            velocityRef.current = (moveEvent.clientX - lastXRef.current) / dt;
            lastXRef.current = moveEvent.clientX;
            lastTimeRef.current = now;
          }
        }
      };

      const onMouseUp = () => {
        if (isDraggingRef.current) {
          isDraggingRef.current = false;
          setIsDragging(false);

          if (hasMovedRef.current) {
            startInertia();
            // Keep suppressClick active for a brief moment to block the immediate click event
            setTimeout(() => {
              suppressClickRef.current = false;
            }, 50);
          }
        }

        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onDragStart = (e: DragEvent) => {
      // Prevent browser native ghost-dragging of links
      e.preventDefault();
    };

    const onWheel = (e: WheelEvent) => {
      if (!enableWheelScroll) return;
      // If user is scrolling vertical wheel and horizontal delta is 0, scroll horizontally
      if (Math.abs(e.deltaY) > 0 && Math.abs(e.deltaX) === 0) {
        el.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };

    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('dragstart', onDragStart);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      stopInertia();
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('dragstart', onDragStart);
      el.removeEventListener('wheel', onWheel);
    };
  }, [dragThreshold, enableWheelScroll, startInertia, stopInertia]);

  return {
    ref,
    isDragging,
  };
}
