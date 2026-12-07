import { useLayoutEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react';

export const CM_TO_PX = 37.7952755906;

export interface PaperDimensions {
  width: string;
  height: string;
}

export function calculatePrintPreviewScale(
  containerWidth: number,
  paperWidthCm: number
): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 1;
  if (!Number.isFinite(paperWidthCm) || paperWidthCm <= 0) return 1;

  const paperWidthPx = paperWidthCm * CM_TO_PX;
  const horizontalPadding = containerWidth < 640 ? 16 : 32;
  const availableWidth = Math.max(120, containerWidth - horizontalPadding);

  if (availableWidth < paperWidthPx) {
    return Math.max(0.1, availableWidth / paperWidthPx);
  }
  return 1;
}

export function buildScaledPageStyles(
  paper: PaperDimensions,
  scale: number,
  isPrintingNative = false
): {
  frameStyle: CSSProperties;
  pageStyle: CSSProperties;
  unscaledPageStyle: CSSProperties;
} {
  const effectiveScale = isPrintingNative ? 1 : scale;

  const unscaledPageStyle: CSSProperties = {
    width: paper.width,
    height: paper.height,
  };

  if (effectiveScale >= 1) {
    return {
      frameStyle: {
        width: paper.width,
        height: paper.height,
        marginLeft: 'auto',
        marginRight: 'auto',
        position: 'relative',
        flexShrink: 0,
      },
      pageStyle: unscaledPageStyle,
      unscaledPageStyle,
    };
  }

  return {
    frameStyle: {
      width: `calc(${paper.width} * ${effectiveScale})`,
      height: `calc(${paper.height} * ${effectiveScale})`,
      marginLeft: 'auto',
      marginRight: 'auto',
      position: 'relative',
      flexShrink: 0,
    },
    pageStyle: {
      width: paper.width,
      height: paper.height,
      transform: `scale(${effectiveScale})`,
      transformOrigin: 'top left',
    },
    unscaledPageStyle,
  };
}

interface UsePrintPreviewScaleOptions {
  containerRef: RefObject<HTMLElement | null>;
  paper: PaperDimensions;
  isPrintingNative?: boolean;
  reobserveKey?: string | number | boolean;
}

export function usePrintPreviewScale({
  containerRef,
  paper,
  isPrintingNative = false,
  reobserveKey,
}: UsePrintPreviewScaleOptions) {
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const element = containerRef.current;

    const updateScale = () => {
      if (isPrintingNative) {
        setScale(1);
        return;
      }
      const target = containerRef.current;
      if (!target) return;
      const paperWidthCm = parseFloat(paper.width);
      const nextScale = calculatePrintPreviewScale(target.clientWidth, paperWidthCm);
      setScale((prev) => (Math.abs(prev - nextScale) < 0.0005 ? prev : nextScale));
    };

    updateScale();

    let resizeObserver: ResizeObserver | null = null;
    if (element && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateScale();
      });
      resizeObserver.observe(element);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', updateScale);
    }

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', updateScale);
      }
    };
  }, [containerRef, paper.width, isPrintingNative, reobserveKey]);

  const styles = useMemo(
    () => buildScaledPageStyles(paper, scale, isPrintingNative),
    [paper, scale, isPrintingNative]
  );

  return {
    scale: isPrintingNative ? 1 : scale,
    ...styles,
  };
}
