import React, { useState, useEffect, useRef } from 'react';
import {
    generateInitialPiagamLayout,
    PIAGAM_VIEWBOX,
    PAPER_SIZES,
    DEFAULT_PIAGAM_MOTIVATION_TEXT,
    getTextLineHeight,
    normalizePiagamLayoutElements,
    computePiagamFrameDimensions,
    computePiagamMarginPercentages,
} from './utils';
import { DefaultPiagamBackground } from './DefaultPiagamBackground';
import { resolvePiagamFontFamily } from '../../utils/fontStacks';
import { AppModalShell } from '../ui/AppModalShell';

const renderSvgMultilineContent = (
    content: string,
    xPos: number,
    lineHeight: number
) => {
    const lines = String(content ?? '').split('\n');
    if (lines.length <= 1) {
        return lines[0] ?? '';
    }
    return lines.map((line, idx) => (
        <tspan key={idx} x={xPos} dy={idx === 0 ? 0 : lineHeight}>
            {line === '' ? '\u00A0' : line}
        </tspan>
    ));
};

export const PiagamEditorModal = ({ isOpen, onClose, settings, onSaveLayout }: any) => {
    const [elements, setElements] = useState<any[]>([]);
    const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const dragInfo = useRef<any>(null);
    const GRID_SIZE = 10;

    useEffect(() => {
        if (isOpen) {
            let rawLayout = settings?.piagam_layout ?? settings?.piagam_layout_Genap;
            if (typeof rawLayout === 'string') {
                try {
                    rawLayout = JSON.parse(rawLayout);
                } catch {
                    rawLayout = null;
                }
            }
            const layoutToLoad =
                Array.isArray(rawLayout) && rawLayout.length > 0
                    ? normalizePiagamLayoutElements(rawLayout)
                    : normalizePiagamLayoutElements(generateInitialPiagamLayout(settings));
            setElements(layoutToLoad);
            setSelectedElementId(null);
        }
    }, [isOpen, settings]);

    const handleSelectElement = (id: any, e: any) => {
        e.stopPropagation();
        setSelectedElementId(id);
    };

    const handleDeselect = () => setSelectedElementId(null);

    const updateElement = (id: any, updates: any) => {
        setElements(prev => prev.map(el => (el.id === id ? { ...el, ...updates } : el)));
    };

    const handlePointerDown = (e: any, el: any) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (!svgRef.current) return;
        e.stopPropagation();
        setSelectedElementId(el.id);

        const svg = svgRef.current;
        const ctm = svg.getScreenCTM()?.inverse();
        if (!ctm) return;

        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const transformedPt = pt.matrixTransform(ctm);

        dragInfo.current = {
            elementId: el.id,
            offset: { x: transformedPt.x - el.x, y: transformedPt.y - el.y },
            ctm,
        };

        const handlePointerMove = (moveEvent: any) => {
            if (!dragInfo.current) return;
            moveEvent.preventDefault();
            const ptMove = svg.createSVGPoint();
            ptMove.x = moveEvent.clientX;
            ptMove.y = moveEvent.clientY;
            const newTransformedPt = ptMove.matrixTransform(dragInfo.current.ctm);
            let newX = newTransformedPt.x - dragInfo.current.offset.x;
            let newY = newTransformedPt.y - dragInfo.current.offset.y;
            newX = Math.round(newX / GRID_SIZE) * GRID_SIZE;
            newY = Math.round(newY / GRID_SIZE) * GRID_SIZE;
            updateElement(dragInfo.current.elementId, { x: newX, y: newY });
        };
        const handlePointerUp = () => {
            dragInfo.current = null;
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerUp);
        };
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerUp);
    };

    const addElement = () => {
        const newId = `text_${Date.now()}`;
        setElements(prev => [
            ...prev,
            {
                id: newId,
                type: 'text',
                content: 'Teks Baru',
                x: 50,
                y: 100,
                width: 200,
                fontSize: 14,
                fontWeight: 'normal',
                textAlign: 'left',
                fontFamily: 'Tinos',
            },
        ]);
        setSelectedElementId(newId as any);
    };

    const deleteElement = () => {
        if (selectedElementId) {
            setElements(prev => prev.filter(el => el.id !== selectedElementId));
            setSelectedElementId(null);
        }
    };

    const handleResetDefault = () => {
        const defaultLayout = normalizePiagamLayoutElements(generateInitialPiagamLayout(settings));
        setElements(defaultLayout);
        setSelectedElementId(null);
    };

    const descriptionElement = elements.find(el => el.id === 'motivation_text_1');

    const handleDescriptionChange = (newValue: string) => {
        if (descriptionElement) {
            updateElement('motivation_text_1', {
                content: newValue,
                lineHeight: descriptionElement.lineHeight || getTextLineHeight(descriptionElement),
            });
            setSelectedElementId('motivation_text_1');
        } else {
            const fallbackDefault = generateInitialPiagamLayout(settings).find(
                (el: any) => el.id === 'motivation_text_1'
            );
            const restored = fallbackDefault
                ? { ...fallbackDefault, content: newValue }
                : {
                      id: 'motivation_text_1',
                      type: 'text',
                      content: newValue,
                      x: 57.5,
                      y: 511,
                      width: 1000,
                      fontSize: 16,
                      lineHeight: 25,
                      textAlign: 'center',
                      fontFamily: 'Tinos',
                      fill: '#1F2937',
                  };
            setElements(prev => [...prev, restored]);
            setSelectedElementId('motivation_text_1');
        }
    };

    if (!isOpen) return null;

    const selectedElement = elements.find(el => el.id === selectedElementId);
    const visibleCanvasElements = elements.filter((el: any) => {
        if (settings?.show_aksara_bali === false) {
            if (el.id?.includes('aksara_') || el.fontFamily === 'Noto Sans Balinese') return false;
        }
        return true;
    });

    const { frameWidth, frameHeight, frameViewBox } = computePiagamFrameDimensions(PAPER_SIZES.A4);
    const marginPcts = computePiagamMarginPercentages(PAPER_SIZES.A4);
    const hasCustomBackground = Boolean(
        settings?.piagam_background && !String(settings.piagam_background).includes('fakepath')
    );

    return (
        <AppModalShell
            isOpen={isOpen}
            onClose={onClose}
            zIndexClass="z-[60]"
            maxWidthClass="max-w-7xl"
            cardClassName="bg-slate-100 dark:bg-slate-900 h-full max-h-full"
            ariaLabelledBy="piagam-editor-title"
            onOverlayClickExtra={handleDeselect}
        >
            <div className="flex flex-wrap justify-between items-center gap-2 p-2.5 sm:p-3 lg:p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-t-xl shrink-0">
                <h2 id="piagam-editor-title" className="text-base sm:text-lg lg:text-xl font-bold text-slate-800 dark:text-slate-100">
                    Editor Visual Tata Letak Piagam
                </h2>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        id="btn-reset-piagam-layout"
                        onClick={handleResetDefault}
                        className="px-3 py-1 lg:py-1.5 h-8 lg:h-auto rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                        Reset Default
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3 py-1 lg:py-1.5 h-8 lg:h-auto rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        id="btn-save-piagam-layout"
                        onClick={() => {
                            onSaveLayout(elements);
                            onClose();
                        }}
                        className="px-3 py-1 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 whitespace-nowrap shrink-0"
                    >
                        Simpan Desain
                    </button>
                </div>
            </div>

            <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
                <main className="flex-1 p-4 overflow-auto bg-slate-200 dark:bg-slate-950 flex justify-start lg:justify-center items-start">
                    <div
                        className="shadow-lg relative shrink-0 overflow-hidden"
                        style={{
                            width: '29.7cm',
                            height: '21cm',
                            backgroundColor: '#ffffff',
                            color: '#000000',
                        }}
                        onClick={handleDeselect}
                    >
                        {hasCustomBackground && (
                            <img
                                src={settings.piagam_background}
                                alt="Latar Belakang Piagam"
                                className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
                            />
                        )}

                        <div
                            style={{
                                position: 'absolute',
                                top: marginPcts.top,
                                bottom: marginPcts.bottom,
                                left: marginPcts.left,
                                right: marginPcts.right,
                                backgroundImage: `linear-gradient(rgba(148,163,184,0.16) 1px, transparent 1px), linear-gradient(to right, rgba(148,163,184,0.16) 1px, transparent 1px)`,
                                backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
                            }}
                        >
                            {!hasCustomBackground && (
                                <svg
                                    width="100%"
                                    height="100%"
                                    viewBox={frameViewBox}
                                    preserveAspectRatio="xMidYMid meet"
                                    className="absolute inset-0 pointer-events-none opacity-65"
                                >
                                    <DefaultPiagamBackground
                                        PIAGAM_WIDTH={frameWidth}
                                        PIAGAM_HEIGHT={frameHeight}
                                    />
                                </svg>
                            )}

                            <svg
                                ref={svgRef}
                                width="100%"
                                height="100%"
                                viewBox={PIAGAM_VIEWBOX}
                                preserveAspectRatio="xMidYMid meet"
                                className="cursor-default relative z-10"
                            >
                                {visibleCanvasElements.map(el => {
                                    const isSelected = el.id === selectedElementId;
                                    const commonProps = {
                                        key: el.id,
                                        onClick: (e: any) => handleSelectElement(el.id, e),
                                        onPointerDown: (e: any) => handlePointerDown(e, el),
                                        style: { cursor: 'move', touchAction: 'none' },
                                    };

                                    let elementRender;
                                    let lineCount = 1;
                                    const lineHeight = getTextLineHeight(el);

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

                                        const resolvedFontFamily = resolvePiagamFontFamily(el.fontFamily, el.id);
                                        lineCount = Math.max(1, String(el.content ?? '').split('\n').length);

                                        if (el.id === 'piagam_title') {
                                            elementRender = (
                                                <g>
                                                    <text
                                                        x={xPos + 3}
                                                        y={el.y + 3}
                                                        fontSize={el.fontSize}
                                                        fontWeight={el.fontWeight}
                                                        textAnchor={textAnchor}
                                                        fontFamily={resolvedFontFamily}
                                                        fill="#F59E0B"
                                                        dominantBaseline={el.dominantBaseline || 'auto'}
                                                        style={{
                                                            userSelect: 'none',
                                                            textDecoration: el.textDecoration || 'none',
                                                            ...(el.style || {}),
                                                        }}
                                                    >
                                                        {renderSvgMultilineContent(el.content, xPos + 3, lineHeight)}
                                                    </text>
                                                    <text
                                                        x={xPos}
                                                        y={el.y}
                                                        fontSize={el.fontSize}
                                                        fontWeight={el.fontWeight}
                                                        textAnchor={textAnchor}
                                                        fontFamily={resolvedFontFamily}
                                                        fill={el.fill || 'black'}
                                                        dominantBaseline={el.dominantBaseline || 'auto'}
                                                        style={{
                                                            userSelect: 'none',
                                                            textDecoration: el.textDecoration || 'none',
                                                            ...(el.style || {}),
                                                        }}
                                                    >
                                                        {renderSvgMultilineContent(el.content, xPos, lineHeight)}
                                                    </text>
                                                </g>
                                            );
                                        } else {
                                            elementRender = (
                                                <text
                                                    x={xPos}
                                                    y={el.y}
                                                    fontSize={el.fontSize}
                                                    fontWeight={el.fontWeight}
                                                    textAnchor={textAnchor}
                                                    fontFamily={resolvedFontFamily}
                                                    fill={el.fill || 'black'}
                                                    dominantBaseline={el.dominantBaseline || 'auto'}
                                                    style={{
                                                        userSelect: 'none',
                                                        textDecoration: el.textDecoration || 'none',
                                                        ...(el.style || {}),
                                                    }}
                                                >
                                                    {renderSvgMultilineContent(el.content, xPos, lineHeight)}
                                                </text>
                                            );
                                        }
                                    } else if (el.type === 'image') {
                                        const imageUrl = String(settings?.[el.content] || '');
                                        elementRender = imageUrl ? (
                                            <image
                                                href={imageUrl}
                                                x={el.x}
                                                y={el.y}
                                                width={el.width}
                                                height={el.height}
                                            />
                                        ) : null;
                                    } else if (el.type === 'rect' || el.type === 'line') {
                                        elementRender = (
                                            <rect
                                                x={el.x}
                                                y={el.y}
                                                width={el.width}
                                                height={el.height}
                                                fill={el.fill || 'black'}
                                                rx={el.rx || 0}
                                                ry={el.ry || 0}
                                                stroke={el.stroke}
                                                strokeWidth={el.strokeWidth}
                                            />
                                        );
                                    } else {
                                        return null;
                                    }

                                    const singleLineHeight = (el.fontSize || 14) * 1.2;
                                    const selectionBoxHeight =
                                        el.type === 'text'
                                            ? singleLineHeight + Math.max(0, lineCount - 1) * lineHeight
                                            : el.height || 0;
                                    const selectionBoxY =
                                        el.type === 'text'
                                            ? el.dominantBaseline === 'middle'
                                                ? el.y - singleLineHeight / 2
                                                : el.y - (el.fontSize || 14)
                                            : el.y;

                                    return (
                                        <g {...commonProps}>
                                            {elementRender}
                                            {isSelected && (
                                                <rect
                                                    x={el.x}
                                                    y={selectionBoxY}
                                                    width={el.width}
                                                    height={selectionBoxHeight}
                                                    fill="none"
                                                    stroke="#4f46e5"
                                                    strokeWidth="2"
                                                    strokeDasharray="4 4"
                                                    style={{ pointerEvents: 'none' }}
                                                />
                                            )}
                                        </g>
                                    );
                                })}
                            </svg>
                        </div>
                    </div>
                </main>

                <div className="w-full md:w-80 bg-white dark:bg-slate-900 p-4 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 overflow-y-auto max-h-[42vh] md:max-h-none flex-shrink-0 shadow-sm text-left text-slate-800 dark:text-slate-100 space-y-4">
                    <div>
                        <label
                            htmlFor="piagam-description-textarea"
                            className="block font-semibold text-sm text-slate-800 dark:text-slate-100 mb-1"
                        >
                            Deskripsi Penghargaan
                        </label>
                        <textarea
                            id="piagam-description-textarea"
                            value={descriptionElement ? descriptionElement.content : DEFAULT_PIAGAM_MOTIVATION_TEXT}
                            onFocus={() => {
                                if (descriptionElement) {
                                    setSelectedElementId('motivation_text_1');
                                }
                            }}
                            onChange={e => handleDescriptionChange(e.target.value)}
                            rows={4}
                            placeholder="Tulis kalimat deskripsi penghargaan..."
                            className="w-full p-2 text-xs border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-indigo-500 focus:border-indigo-500"
                        />
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Tekan Enter untuk membuat baris baru secara manual.
                        </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                        <h3 className="font-semibold mb-2 text-sm text-slate-800 dark:text-slate-100">Alat</h3>
                        <button
                            type="button"
                            onClick={addElement}
                            className="w-full text-left px-2.5 py-1 lg:px-3 lg:py-2 h-8 lg:h-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs sm:text-sm font-medium"
                        >
                            Tambah Teks
                        </button>
                    </div>

                    {selectedElement ? (
                        <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">Properti Elemen</h3>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-xs font-semibold">Posisi X</label>
                                    <input
                                        type="number"
                                        step={GRID_SIZE}
                                        value={selectedElement.x}
                                        onChange={e =>
                                            updateElement(selectedElementId, { x: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold">Posisi Y</label>
                                    <input
                                        type="number"
                                        step={GRID_SIZE}
                                        value={selectedElement.y}
                                        onChange={e =>
                                            updateElement(selectedElementId, { y: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                                    />
                                </div>
                            </div>
                            {(selectedElement.type === 'text' ||
                                selectedElement.type === 'image' ||
                                selectedElement.type === 'rect' ||
                                selectedElement.type === 'line') && (
                                <>
                                    <div>
                                        <label className="text-xs font-semibold">Lebar (Width)</label>
                                        <input
                                            type="number"
                                            value={selectedElement.width}
                                            onChange={e =>
                                                updateElement(selectedElementId, {
                                                    width: parseInt(e.target.value, 10) || 0,
                                                })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                                        />
                                    </div>
                                    {Object.prototype.hasOwnProperty.call(selectedElement, 'height') && (
                                        <div>
                                            <label className="text-xs font-semibold">Tinggi (Height)</label>
                                            <input
                                                type="number"
                                                value={selectedElement.height}
                                                onChange={e =>
                                                    updateElement(selectedElementId, {
                                                        height: parseInt(e.target.value, 10) || 0,
                                                    })
                                                }
                                                className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                                            />
                                        </div>
                                    )}
                                </>
                            )}
                            {selectedElement.type === 'text' && (
                                <>
                                    <div>
                                        <label className="text-xs font-semibold">Teks</label>
                                        <textarea
                                            value={selectedElement.content}
                                            onChange={e =>
                                                updateElement(selectedElementId, { content: e.target.value })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                            rows={3}
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold">Ukuran Font</label>
                                        <input
                                            type="number"
                                            value={selectedElement.fontSize}
                                            onChange={e =>
                                                updateElement(selectedElementId, {
                                                    fontSize: parseInt(e.target.value, 10) || 12,
                                                })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold">Jenis Font</label>
                                        <select
                                            value={selectedElement.fontFamily || 'Tinos'}
                                            onChange={e =>
                                                updateElement(selectedElementId, { fontFamily: e.target.value })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                        >
                                            <option value="Tinos">Tinos (Formal)</option>
                                            <option value="Pinyon Script">Pinyon Script (Elegan)</option>
                                            <option value="Alex Brush">Alex Brush (Klasik)</option>
                                            <option value="Great Vibes">Great Vibes (Artistik)</option>
                                            <option value="Dancing Script">Dancing Script (Santai)</option>
                                            {selectedElement.fontFamily === 'Noto Sans Balinese' && (
                                                <option value="Noto Sans Balinese">Noto Sans Balinese (Aksara Bali)</option>
                                            )}
                                            <option value="system-ui">System UI (Modern)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold">Ketebalan</label>
                                        <select
                                            value={selectedElement.fontWeight}
                                            onChange={e =>
                                                updateElement(selectedElementId, { fontWeight: e.target.value })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                        >
                                            <option value="normal">Normal</option>
                                            <option value="bold">Tebal</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold">Perataan</label>
                                        <select
                                            value={selectedElement.textAlign}
                                            onChange={e =>
                                                updateElement(selectedElementId, { textAlign: e.target.value })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                        >
                                            <option value="left">Kiri</option>
                                            <option value="center">Tengah</option>
                                            <option value="right">Kanan</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold">Garis Bawah</label>
                                        <select
                                            value={selectedElement.textDecoration || 'none'}
                                            onChange={e =>
                                                updateElement(selectedElementId, { textDecoration: e.target.value })
                                            }
                                            className="w-full p-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                                        >
                                            <option value="none">Tidak</option>
                                            <option value="underline">Ya</option>
                                        </select>
                                    </div>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={deleteElement}
                                className="w-full text-left p-1.5 lg:p-2 h-8 lg:h-auto rounded-lg text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 text-xs sm:text-sm font-medium mt-2"
                            >
                                Hapus Elemen
                            </button>
                        </div>
                    ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-slate-700">
                            Klik atau seret elemen di kanvas untuk mengubah tata letak (dari PIAGAM PENGHARGAAN sampai tanda tangan).
                        </p>
                    )}
                </div>
            </div>
        </AppModalShell>
    );
};
