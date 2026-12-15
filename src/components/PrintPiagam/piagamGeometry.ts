export const PIAGAM_MARGIN_CM = 0.5;
export const PIAGAM_WIDTH = 1115;
export const PIAGAM_HEIGHT = 749;
export const PIAGAM_VIEWBOX = `0 0 ${PIAGAM_WIDTH} ${PIAGAM_HEIGHT}`;

export const PIAGAM_OUTER_STROKE_WIDTH = 15;
export const PIAGAM_FRAME_MARGIN = PIAGAM_OUTER_STROKE_WIDTH / 2;
export const PIAGAM_INNER_SAFE_MARGIN_Y = 34;

export const DEFAULT_PIAGAM_MOTIVATION_TEXT =
    'Penghargaan ini diberikan sebagai bentuk apresiasi dan motivasi untuk terus berusaha, berkembang,\nserta menginspirasi teman-teman lainnya.';

export function getTextLineHeight(el: any): number {
    const fontSize = Number(el?.fontSize) || 16;
    const explicit = Number(el?.lineHeight);
    if (Number.isFinite(explicit) && explicit > 0) {
        return explicit;
    }
    return Math.round(fontSize * 1.56);
}

export function normalizePiagamLayoutElements(rawElements: any[]): any[] {
    if (!Array.isArray(rawElements)) return [];

    const cloned = rawElements.map((el: any) => ({
        ...el,
        ...(el?.style ? { style: { ...el.style } } : {}),
    }));

    const idx1 = cloned.findIndex((el: any) => el?.id === 'motivation_text_1');
    const idx2 = cloned.findIndex((el: any) => el?.id === 'motivation_text_2');

    if (idx1 !== -1 && idx2 !== -1) {
        const el1 = cloned[idx1];
        const el2 = cloned[idx2];
        const part1 = String(el1.content ?? '');
        const part2 = String(el2.content ?? '');
        const combinedContent = part2.trim()
            ? (part1 ? `${part1}\n${part2}` : part2)
            : part1;
        const inferredLineHeight =
            typeof el1.y === 'number' && typeof el2.y === 'number' && el2.y > el1.y
                ? el2.y - el1.y
                : getTextLineHeight(el1);

        cloned[idx1] = {
            ...el1,
            content: combinedContent,
            lineHeight: Number(el1.lineHeight) || inferredLineHeight,
        };
        cloned.splice(idx2, 1);
    } else if (idx1 === -1 && idx2 !== -1) {
        cloned[idx2] = {
            ...cloned[idx2],
            id: 'motivation_text_1',
            lineHeight: Number(cloned[idx2].lineHeight) || getTextLineHeight(cloned[idx2]),
        };
    } else if (idx1 !== -1 && !cloned[idx1].lineHeight) {
        cloned[idx1] = {
            ...cloned[idx1],
            lineHeight: getTextLineHeight(cloned[idx1]),
        };
    }

    return cloned;
}

export interface PaperDimensionInput {
    width?: string | number;
    height?: string | number;
}

export interface PiagamFrameDimensions {
    paperWidthCm: number;
    paperHeightCm: number;
    innerWidthCm: number;
    innerHeightCm: number;
    frameWidth: number;
    frameHeight: number;
    frameViewBox: string;
}

function parseCmValue(val: string | number | undefined, fallback: number): number {
    if (typeof val === 'number') {
        return Number.isFinite(val) && val > 0 ? val : fallback;
    }
    if (typeof val === 'string') {
        const parsed = parseFloat(val);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    }
    return fallback;
}

export function computePiagamFrameDimensions(paper?: PaperDimensionInput): PiagamFrameDimensions {
    const paperWidthCm = parseCmValue(paper?.width, 29.7);
    const paperHeightCm = parseCmValue(paper?.height, 21);
    const innerWidthCm = Math.max(1, paperWidthCm - PIAGAM_MARGIN_CM * 2);
    const innerHeightCm = Math.max(1, paperHeightCm - PIAGAM_MARGIN_CM * 2);
    const frameWidth = PIAGAM_WIDTH;
    const frameHeight = Math.max(1, Math.round(PIAGAM_WIDTH * (innerHeightCm / innerWidthCm)));

    return {
        paperWidthCm,
        paperHeightCm,
        innerWidthCm,
        innerHeightCm,
        frameWidth,
        frameHeight,
        frameViewBox: `0 0 ${frameWidth} ${frameHeight}`,
    };
}

export function computePiagamMarginPercentages(paper?: PaperDimensionInput): {
    top: string;
    bottom: string;
    left: string;
    right: string;
} {
    const paperWidthCm = parseCmValue(paper?.width, 29.7);
    const paperHeightCm = parseCmValue(paper?.height, 21);
    const topBottomPct = ((PIAGAM_MARGIN_CM / paperHeightCm) * 100).toFixed(4);
    const leftRightPct = ((PIAGAM_MARGIN_CM / paperWidthCm) * 100).toFixed(4);

    return {
        top: `${topBottomPct}%`,
        bottom: `${topBottomPct}%`,
        left: `${leftRightPct}%`,
        right: `${leftRightPct}%`,
    };
}

export interface VerticalCenterOptions {
    canvasHeight?: number;
    safeMarginY?: number;
    showPrincipalSignature?: boolean;
    hasPrincipalSignature?: boolean;
    showTeacherSignature?: boolean;
    hasTeacherSignature?: boolean;
}

export function computePiagamVerticalCenterOffset(
    visibleElements: any[],
    options?: VerticalCenterOptions
): number {
    if (!Array.isArray(visibleElements) || visibleElements.length === 0) {
        return 0;
    }

    let minY = Infinity;
    let maxY = -Infinity;

    for (const el of visibleElements) {
        if (!el || typeof el.y !== 'number' || !Number.isFinite(el.y)) continue;

        if (el.type === 'text') {
            const fontSize = Number(el.fontSize) || 16;
            const isMiddle = el.dominantBaseline === 'middle';
            const lines = String(el.content ?? '').split('\n');
            const extraLines = Math.max(0, lines.length - 1);
            const lineHeight = getTextLineHeight(el);
            let elTop = isMiddle ? el.y - fontSize * 0.55 : el.y - fontSize * 0.85;
            let elBottom =
                (isMiddle ? el.y + fontSize * 0.55 : el.y + fontSize * 0.22) +
                extraLines * lineHeight;

            if (el.id === 'piagam_title') {
                elBottom += 3;
            }
            if (
                el.id === 'headmaster_name' &&
                options?.showPrincipalSignature &&
                options?.hasPrincipalSignature
            ) {
                elTop = Math.min(elTop, el.y - 78);
            } else if (
                el.id === 'teacher_name' &&
                options?.showTeacherSignature &&
                options?.hasTeacherSignature
            ) {
                elTop = Math.min(elTop, el.y - 75);
            }

            if (elTop < minY) minY = elTop;
            if (elBottom > maxY) maxY = elBottom;
        } else if (el.type === 'image' || el.type === 'rect' || el.type === 'line') {
            const height = Number(el.height) || 0;
            const elTop = el.y;
            const elBottom = el.y + height;

            if (elTop < minY) minY = elTop;
            if (elBottom > maxY) maxY = elBottom;
        }
    }

    if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY <= minY) {
        return 0;
    }

    const canvasHeight = options?.canvasHeight ?? PIAGAM_HEIGHT;
    const safeMarginY = options?.safeMarginY ?? PIAGAM_INNER_SAFE_MARGIN_Y;
    const contentCenterY = (minY + maxY) / 2;
    const idealDelta = canvasHeight / 2 - contentCenterY;

    const minAllowedDelta = safeMarginY - minY;
    const maxAllowedDelta = canvasHeight - safeMarginY - maxY;

    if (minAllowedDelta <= maxAllowedDelta) {
        return Math.min(maxAllowedDelta, Math.max(minAllowedDelta, idealDelta));
    }

    return idealDelta;
}
