import React, { useEffect, useMemo, useState } from 'react';
import { DefaultPiagamBackground } from '../PrintPiagam/DefaultPiagamBackground';
import {
    generateInitialPiagamLayout,
    toRoman,
    getTextWidth,
    PIAGAM_WIDTH,
    PIAGAM_VIEWBOX,
    PAPER_SIZES,
    getTextLineHeight,
    normalizePiagamLayoutElements,
    computePiagamFrameDimensions,
    computePiagamMarginPercentages,
    computePiagamVerticalCenterOffset,
} from '../PrintPiagam/utils';
import { getTanggalRaporValue, getContextualValue } from '../../constants';
import { resolvePiagamFontFamily } from '../../utils/fontStacks';
import { useStudentsStore } from '../../stores/useStudentsStore';

const renderMultilineSvgContent = (text: string, xPos: number, lineHeight: number) => {
    const lines = String(text ?? '').split('\n');
    if (lines.length <= 1) {
        return lines[0] ?? '';
    }
    return lines.map((line, idx) => (
        <tspan key={idx} x={xPos} dy={idx === 0 ? 0 : lineHeight}>
            {line === '' ? '\u00A0' : line}
        </tspan>
    ));
};

interface PiagamPreviewProps {
    settings: any;
    backgroundUrl: string | null;
}

export const PiagamPreview: React.FC<PiagamPreviewProps> = ({ settings, backgroundUrl }) => {
    const students = useStudentsStore((state) => state.students);

    let rawLayout = settings?.piagam_layout ?? settings?.piagam_layout_Genap;
    if (typeof rawLayout === 'string') {
        try {
            rawLayout = JSON.parse(rawLayout);
        } catch {
            rawLayout = null;
        }
    }

    const layout = Array.isArray(rawLayout) && rawLayout.length > 0
        ? normalizePiagamLayoutElements(rawLayout)
        : generateInitialPiagamLayout(settings);

    const visibleElements = useMemo(() => {
        return layout.filter((el: any) => {
            if (settings?.show_aksara_bali === false) {
                if (el.id?.includes('aksara_') || el.fontFamily === 'Noto Sans Balinese') return false;
            }
            return true;
        });
    }, [layout, settings?.show_aksara_bali]);

    const verticalDeltaY = useMemo(() => {
        return computePiagamVerticalCenterOffset(visibleElements, {
            showPrincipalSignature: Boolean(settings?.ttd_kepala_sekolah),
            hasPrincipalSignature: Boolean(settings?.ttd_kepala_sekolah),
            showTeacherSignature: Boolean(settings?.ttd_wali_kelas),
            hasTeacherSignature: Boolean(settings?.ttd_wali_kelas),
        });
    }, [visibleElements, settings?.ttd_kepala_sekolah, settings?.ttd_wali_kelas]);

    const { frameWidth, frameHeight, frameViewBox } = computePiagamFrameDimensions(PAPER_SIZES.A4);
    const marginPcts = computePiagamMarginPercentages(PAPER_SIZES.A4);

    const sampleStudentName = students?.[0]?.namaLengkap?.trim() || 'I Made Hermawan Surya Putra';
    const rank = 1;
    const rankString = `PERINGKAT ${toRoman(rank)}`;
    const sampleAverage = '92,50';

    const [fontVersion, setFontVersion] = useState(0);

    useEffect(() => {
        if (typeof document === 'undefined' || !document.fonts) return;
        let cancelled = false;
        const bumpFontVersion = () => {
            if (!cancelled) {
                setFontVersion((v) => v + 1);
            }
        };
        document.fonts.ready.then(bumpFontVersion).catch(() => {});
        document.fonts.addEventListener?.('loadingdone', bumpFontVersion);
        return () => {
            cancelled = true;
            document.fonts.removeEventListener?.('loadingdone', bumpFontVersion);
        };
    }, []);

    const { dynamicBoxWidth, dynamicBoxX } = useMemo(() => {
        const rankTextDef = layout.find((el: any) => el.id === 'rank_text');
        if (rankTextDef && rankString) {
            const fontSize = rankTextDef.fontSize || 24;
            const fontFamily = resolvePiagamFontFamily(rankTextDef.fontFamily, rankTextDef.id);
            const fontWeight = rankTextDef.fontWeight || 'bold';
            const fontSpec = `${fontWeight} ${fontSize}px ${fontFamily}`;
            const textWidth = getTextWidth(rankString, fontSpec);
            const fourSpacesWidth = getTextWidth('    ', fontSpec);
            const padding = fourSpacesWidth * 2;
            const width = textWidth + padding;
            const textCenterX = (rankTextDef.x || 0) + ((rankTextDef.width || 0) / 2);
            const x = textCenterX - (width / 2);
            return { dynamicBoxWidth: width, dynamicBoxX: x };
        }
        return { dynamicBoxWidth: 300, dynamicBoxX: (PIAGAM_WIDTH - 300) / 2 };
    }, [layout, rankString, fontVersion]);

    const replacePlaceholders = (text: string) => {
        if (!text) return '';
        const rawClass = settings?.nama_kelas || 'VI A';
        const parsedClassNum = parseInt(rawClass, 10);
        const classRoman = (!isNaN(parsedClassNum) && toRoman(parsedClassNum)) ? toRoman(parsedClassNum) : rawClass;

        const cityFallback = settings?.kota_kabupaten ? `${settings.kota_kabupaten}, 20 Desember 2025` : 'Denpasar, 20 Desember 2025';
        const tanggalRaporValue = getTanggalRaporValue(settings) || cityFallback;

        const kepsekName = getContextualValue(settings, 'nama_kepala_sekolah') || 'Drs. I Wayan Sudarma, M.Pd.';
        const kepsekNip = getContextualValue(settings, 'nip_kepala_sekolah') || '196805121993031008';
        const waliName = getContextualValue(settings, 'nama_wali_kelas') || 'Ni Luh Putu Sari, S.Pd.';
        const waliNip = getContextualValue(settings, 'nip_wali_kelas') || '198504102010012015';

        let result = text
            .replace(/\[NAMA SISWA\]/gi, sampleStudentName)
            .replace(/\[RANK\]/gi, toRoman(rank))
            .replace(/\[RANK TEXT\]/gi, rankString)
            .replace(/PERINGKAT \[RANK\]/gi, rankString)
            .replace(/\[nama kelas\]/gi, classRoman)
            .replace(/\[semester\]/gi, settings?.semester || 'Ganjil')
            .replace(/\[tahun pelajaran\]/gi, settings?.tahun_ajaran || '2025/2026')
            .replace(/\[nilai rata-rata\]/gi, sampleAverage)
            .replace(/\[nama kepala sekolah\]/gi, kepsekName)
            .replace(/\[nip kepala sekolah\]/gi, kepsekNip)
            .replace(/\[nama wali kelas\]/gi, waliName)
            .replace(/\[nip wali kelas\]/gi, waliNip)
            .replace(/Tempat, Tanggal Rapor/gi, tanggalRaporValue);

        const nipKepsekLabel = getContextualValue(settings, 'nip_label_kepala_sekolah') || 'NIP';
        const nipWaliLabel = getContextualValue(settings, 'nip_label_wali_kelas') || 'NIP';

        if (text.toLowerCase().includes('[nip kepala sekolah]')) {
            result = result.replace(/NIP\./gi, `${nipKepsekLabel}.`);
        } else if (text.toLowerCase().includes('[nip wali kelas]')) {
            result = result.replace(/NIP\./gi, `${nipWaliLabel}.`);
        } else {
            if (kepsekNip && result.includes(`NIP. ${kepsekNip}`)) {
                result = result.replace(`NIP. ${kepsekNip}`, `${nipKepsekLabel}. ${kepsekNip}`);
            }
            if (waliNip && result.includes(`NIP. ${waliNip}`)) {
                result = result.replace(`NIP. ${waliNip}`, `${nipWaliLabel}. ${waliNip}`);
            }
        }

        return result;
    };

    const hasBackground = Boolean(backgroundUrl && !backgroundUrl.includes('fakepath'));

    return (
        <div
            className="bg-white shadow-inner relative w-full mx-auto overflow-hidden rounded-sm font-times select-none"
            style={{ aspectRatio: '297 / 210' }}
            id="piagam-background-live-preview"
        >
            {hasBackground && (
                <img
                    src={backgroundUrl!}
                    alt="Pratinjau Background Piagam"
                    className="absolute inset-0 w-full h-full object-cover"
                />
            )}

            {/* Margin minimum cetak 0,5 cm proporsional terhadap kertas A4 lanskap (29,7 cm x 21 cm) */}
            <div
                style={{
                    position: 'absolute',
                    top: marginPcts.top,
                    bottom: marginPcts.bottom,
                    left: marginPcts.left,
                    right: marginPcts.right,
                }}
            >
                {!hasBackground && (
                    <svg
                        width="100%"
                        height="100%"
                        viewBox={frameViewBox}
                        preserveAspectRatio="xMidYMid meet"
                        className="absolute inset-0 pointer-events-none"
                    >
                        <DefaultPiagamBackground PIAGAM_WIDTH={frameWidth} PIAGAM_HEIGHT={frameHeight} />
                    </svg>
                )}

                <svg
                    width="100%"
                    height="100%"
                    viewBox={PIAGAM_VIEWBOX}
                    preserveAspectRatio="xMidYMid meet"
                    className="relative z-10"
                >
                    {visibleElements.map((el: any) => {
                            const baseY = (typeof el.y === 'number' ? el.y : 0) + verticalDeltaY;
                            const currentEl = { ...el, y: baseY };

                            if (el.id === 'rank_box') {
                                currentEl.width = dynamicBoxWidth;
                                currentEl.x = dynamicBoxX;
                                currentEl.y = baseY + 1;
                            }

                            if (el.id === 'rank_text') {
                                currentEl.y = baseY + 3;
                            }

                            const elementsToRender: React.ReactNode[] = [];

                            if (currentEl.type === 'text') {
                                let textAnchor: 'start' | 'middle' | 'end' = 'start';
                                let xPos = currentEl.x;
                                if (currentEl.textAlign === 'center') {
                                    textAnchor = 'middle';
                                    xPos = currentEl.x + (currentEl.width ?? 0) / 2;
                                } else if (currentEl.textAlign === 'right') {
                                    textAnchor = 'end';
                                    xPos = currentEl.x + (currentEl.width ?? 0);
                                }

                                const resolvedFontFamily = resolvePiagamFontFamily(currentEl.fontFamily, currentEl.id);
                                const lineHeight = getTextLineHeight(currentEl);
                                const resolvedText = replacePlaceholders(currentEl.content);

                                if (currentEl.id === 'piagam_title') {
                                    elementsToRender.push(
                                        <text
                                            key={`shadow_${currentEl.id}`}
                                            x={xPos + 3}
                                            y={currentEl.y + 3}
                                            fontSize={currentEl.fontSize}
                                            fontWeight={currentEl.fontWeight}
                                            textAnchor={textAnchor}
                                            fontFamily={resolvedFontFamily}
                                            fill="#F59E0B"
                                            dominantBaseline={currentEl.dominantBaseline || 'auto'}
                                            style={{ userSelect: 'none', letterSpacing: '0.15em' }}
                                        >
                                            {renderMultilineSvgContent(resolvedText, xPos + 3, lineHeight)}
                                        </text>
                                    );
                                    elementsToRender.push(
                                        <text
                                            key={`main_${currentEl.id}`}
                                            x={xPos}
                                            y={currentEl.y}
                                            fontSize={currentEl.fontSize}
                                            fontWeight={currentEl.fontWeight}
                                            textAnchor={textAnchor}
                                            fontFamily={resolvedFontFamily}
                                            fill={currentEl.fill || '#800000'}
                                            dominantBaseline={currentEl.dominantBaseline || 'auto'}
                                            style={{ userSelect: 'none', letterSpacing: '0.15em' }}
                                        >
                                            {renderMultilineSvgContent(resolvedText, xPos, lineHeight)}
                                        </text>
                                    );
                                } else {
                                    elementsToRender.push(
                                        <text
                                            key={`text_${currentEl.id}`}
                                            x={xPos}
                                            y={currentEl.y}
                                            fontSize={currentEl.fontSize}
                                            fontWeight={currentEl.fontWeight}
                                            textAnchor={textAnchor}
                                            fontFamily={resolvedFontFamily}
                                            fill={currentEl.fill || 'black'}
                                            dominantBaseline={currentEl.dominantBaseline || 'auto'}
                                            style={{ textDecoration: currentEl.textDecoration || 'none', ...(currentEl.style || {}) }}
                                        >
                                            {renderMultilineSvgContent(resolvedText, xPos, lineHeight)}
                                        </text>
                                    );
                                }

                                if (currentEl.id === 'headmaster_name' && settings?.ttd_kepala_sekolah) {
                                    const sigWidth = 100;
                                    const sigHeight = 70;
                                    const sigX = xPos - sigWidth / 2;
                                    const sigY = currentEl.y - 78;
                                    elementsToRender.push(
                                        <image
                                            key="sig_head"
                                            href={settings.ttd_kepala_sekolah}
                                            x={sigX}
                                            y={sigY}
                                            width={sigWidth}
                                            height={sigHeight}
                                            preserveAspectRatio="xMidYMid meet"
                                        />
                                    );
                                } else if (currentEl.id === 'teacher_name' && settings?.ttd_wali_kelas) {
                                    const sigWidth = 100;
                                    const sigHeight = 60;
                                    const sigX = xPos - sigWidth / 2;
                                    const sigY = currentEl.y - 75;
                                    elementsToRender.push(
                                        <image
                                            key="sig_teacher"
                                            href={settings.ttd_wali_kelas}
                                            x={sigX}
                                            y={sigY}
                                            width={sigWidth}
                                            height={sigHeight}
                                            preserveAspectRatio="xMidYMid meet"
                                        />
                                    );
                                }
                            } else if (currentEl.type === 'image') {
                                const imageUrl = String(settings?.[currentEl.content] || '');
                                if (imageUrl) {
                                    elementsToRender.push(
                                        <image
                                            key={`img_${currentEl.id}`}
                                            href={imageUrl}
                                            x={currentEl.x}
                                            y={currentEl.y}
                                            width={currentEl.width}
                                            height={currentEl.height}
                                        />
                                    );
                                }
                            } else if (currentEl.type === 'rect' || currentEl.type === 'line') {
                                elementsToRender.push(
                                    <rect
                                        key={`rect_${currentEl.id}`}
                                        x={currentEl.x}
                                        y={currentEl.y}
                                        width={currentEl.width}
                                        height={currentEl.height}
                                        fill={currentEl.fill || 'black'}
                                        rx={currentEl.rx || 0}
                                        ry={currentEl.ry || 0}
                                        stroke={currentEl.stroke}
                                        strokeWidth={currentEl.strokeWidth}
                                    />
                                );
                            }

                            return <g key={currentEl.id}>{elementsToRender}</g>;
                        })}
                </svg>
            </div>
        </div>
    );
};
