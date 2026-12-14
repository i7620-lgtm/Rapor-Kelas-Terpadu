import React from 'react';
import { resolveKopLayout } from '../../utils/TransliterationUtil';

const DEFAULT_TOP_MARGIN_CM = 1.5;
const PAGE_LEFT_RIGHT_MARGIN_CM = 1.5;

export function computeKopVisualHeightCm(kopElements: any[], contentWidthCm: number): number {
    if (!Array.isArray(kopElements) || kopElements.length === 0) {
        return contentWidthCm * (200 / 800);
    }
    let maxY = 0;
    for (const el of kopElements) {
        if (!el) continue;
        if (el.type === 'line' || el.type === 'rect') {
            maxY = Math.max(maxY, (el.y || 0) + (el.height || 3));
        } else if (el.type === 'image') {
            maxY = Math.max(maxY, (el.y || 0) + (el.height || 80));
        } else if (el.type === 'text') {
            const fs = el.fontSize ?? 14;
            maxY = Math.max(maxY, (el.y || 0) + fs * 1.25);
        }
    }
    const clampedViewBoxY = Math.min(200, Math.max(80, maxY));
    return contentWidthCm * (clampedViewBoxY / 800);
}

export const LegerReportHeader = ({
    settings,
    topMarginCm = DEFAULT_TOP_MARGIN_CM,
}: {
    settings: any;
    topMarginCm?: number;
}) => {
    const currentSemester = settings?.semester || 'Ganjil';
    const layout = resolveKopLayout(settings, currentSemester);

    return (
        <div
            className="absolute"
            style={{
                top: `${topMarginCm}cm`,
                left: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                right: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
            }}
        >
            <div
                className="relative w-full"
                style={{ aspectRatio: '800 / 200' }}
            >
                <svg
                    className="absolute top-0 left-0 w-full h-full"
                    viewBox="0 0 800 200"
                    preserveAspectRatio="none"
                >
                    {layout.map((el) => {
                        if (el.type === 'text') {
                            let textAnchor: 'start' | 'middle' | 'end' = 'start';
                            let xPos = el.x;
                            if (el.textAlign === 'center') {
                                textAnchor = 'middle';
                                xPos = el.x + (el.width ?? 0) / 2;
                            } else if (el.textAlign === 'right') {
                                textAnchor = 'end';
                                xPos = el.x + (el.width ?? 0);
                            }
                            return (
                                <text
                                    key={el.id}
                                    x={xPos}
                                    y={el.y + (el.fontSize ?? 14)}
                                    fontSize={el.fontSize}
                                    fontWeight={el.fontWeight}
                                    textAnchor={textAnchor}
                                    fontFamily={el.fontFamily === 'Noto Sans Balinese' ? 'Noto Sans Balinese' : 'system-ui'}
                                >
                                    {el.content}
                                </text>
                            );
                        }
                        if (el.type === 'line') {
                            return (
                                <rect
                                    key={el.id}
                                    x={el.x}
                                    y={el.y}
                                    width={el.width}
                                    height={el.height}
                                    fill="black"
                                />
                            );
                        }
                        return null;
                    })}
                </svg>
                {layout.map((el) => {
                    if (el.type === 'image') {
                        const imageUrl = String(settings[el.content] || ''); 
                        if (!imageUrl) return null;
                        return (
                            <img
                                key={el.id}
                                src={imageUrl}
                                style={{
                                    position: 'absolute',
                                    left: `${(el.x / 800) * 100}%`,
                                    top: `${(el.y / 200) * 100}%`,
                                    width: `${(el.width / 800) * 100}%`,
                                    height: `${(el.height / 200) * 100}%`,
                                    objectFit: 'fill'
                                }}
                            />
                        );
                    }
                    return null;
                })}
            </div>
        </div>
    );
};
