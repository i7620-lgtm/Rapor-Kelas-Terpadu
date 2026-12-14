import { useMemo, useState, useEffect, useRef, useLayoutEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useStudentsStore } from '../../stores/useStudentsStore';
import { useNilaiStore } from '../../stores/useNilaiStore';
import { getFontEmbedCSS, waitForDocumentFontsReady } from '../../utils/pdfFonts';
import { usePrintPreviewScale } from '../../hooks/usePrintPreviewScale';
import { resolveKopLayout } from '../../utils/TransliterationUtil';
import {
  buildCanonicalDisplaySubjects,
  computeCompetitionRanksWithTies,
  resolveStudentDisplayGrades,
} from '../../utils/nilaiHelpers';
import { resolveImageForVectorPdf, runHybridPdfExportWithFallback } from '../../utils/pdfExportCoordinator';
import { computeKopVisualHeightCm } from './LegerReportHeader';
import type { VectorLegerPayload } from '../../types/pdfExport';

const PAPER_SIZES: Record<string, { width: string; height: string }> = {
  A4: { width: '21cm', height: '29.7cm' },
  F4: { width: '21.5cm', height: '33cm' },
  Letter: { width: '21.59cm', height: '27.94cm' },
  Legal: { width: '21.59cm', height: '35.56cm' },
};

export type LegerLayoutMode =
  | 'single_standard'
  | 'single_relaxed_margin'
  | 'single_compact'
  | 'single_dense'
  | 'two_pages';

export interface LegerTierConfig {
  mode: LegerLayoutMode;
  topMarginCm: number;
  bottomMarginCm: number;
  kopGapCm: number;
  compactLevel: 0 | 1 | 2;
}

export const PRINTER_MIN_MARGIN_CM = 0.5;
export const AESTHETIC_MARGIN_CM = 1.5;

export const LEGER_SINGLE_PAGE_TIERS: LegerTierConfig[] = [
  { mode: 'single_standard', topMarginCm: 1.5, bottomMarginCm: 1.5, kopGapCm: 0.25, compactLevel: 0 },
  { mode: 'single_relaxed_margin', topMarginCm: 0.5, bottomMarginCm: 0.5, kopGapCm: 0.12, compactLevel: 0 },
  { mode: 'single_compact', topMarginCm: 0.5, bottomMarginCm: 0.5, kopGapCm: 0.08, compactLevel: 1 },
  { mode: 'single_dense', topMarginCm: 0.5, bottomMarginCm: 0.5, kopGapCm: 0.04, compactLevel: 2 },
];

export const getLegerTierConfig = (mode: LegerLayoutMode): LegerTierConfig => {
  if (mode === 'two_pages') {
    return { mode: 'two_pages', topMarginCm: 1.5, bottomMarginCm: 1.5, kopGapCm: 0.25, compactLevel: 0 };
  }
  return LEGER_SINGLE_PAGE_TIERS.find((t) => t.mode === mode) || LEGER_SINGLE_PAGE_TIERS[0];
};

export const calculateLegerPagePartition = (totalStudents: number): { page1Count: number; page2Count: number } => {
  if (totalStudents <= 1) {
    return { page1Count: totalStudents, page2Count: 0 };
  }
  let page1Count = 20;
  if (totalStudents > 40) {
    page1Count = Math.ceil(totalStudents / 2);
  } else if (totalStudents <= 20) {
    page1Count = Math.ceil(totalStudents / 2);
  } else {
    // 21 .. 40
    page1Count = Math.min(20, Math.max(15, totalStudents - 10));
  }
  return {
    page1Count,
    page2Count: totalStudents - page1Count,
  };
};

export const usePrintLegerPageLogic = (props: any) => {
  const { storeSettings, storeSubjects } = useSettingsStore(
    useShallow((state) => ({
      storeSettings: state.settings,
      storeSubjects: state.subjects,
    }))
  );
  const storeStudents = useStudentsStore(useShallow((state) => state.students));
  const storeGrades = useNilaiStore(useShallow((state) => state.grades));

  const settings = props.settings || storeSettings;
  const subjects = props.subjects || storeSubjects;
  const students = props.students || storeStudents;
  const grades = props.grades || storeGrades;
  const showToast = props.showToast;

  const [paperSize, setPaperSize] = useState('A4');
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPrintingState, setIsPrintingState] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number; statusText: string } | null>(null);
  const [layoutMode, setLayoutMode] = useState<LegerLayoutMode>('single_standard');
  const [isMeasuring, setIsMeasuring] = useState(true);
  const [calibrationNonce, setCalibrationNonce] = useState(0);
  const [nameFontSize, setNameFontSize] = useState<number | null>(null);
  const [printOptions, setPrintOptions] = useState({
    showPrincipalSignature: true,
    showTeacherSignature: true
  });
  const [cmToPx, setCmToPx] = useState(0);

  const nameCellRefs = useRef<any[]>([]);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const page2Ref = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const cmRef = useRef<HTMLDivElement | null>(null);
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const isMountedRef = useRef(true);

  const activeTierConfig = useMemo(() => getLegerTierConfig(layoutMode), [layoutMode]);
  const topMarginCm = activeTierConfig.topMarginCm;
  const bottomMarginCm = activeTierConfig.bottomMarginCm;
  const compactLevel = activeTierConfig.compactLevel;
  const isCompact = compactLevel > 0;

  useEffect(() => {
    isMountedRef.current = true;
    const beforePrint = () => setIsPrintingState(true);
    const afterPrint = () => {
      setIsPrintingState(false);
      setIsPrinting(false);
      document.getElementById('print-leger-style')?.remove();
    };
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      document.getElementById('print-leger-style')?.remove();
    };
  }, []);

  useLayoutEffect(() => {
    if (cmRef.current && cmRef.current.offsetHeight > 0) {
      setCmToPx(cmRef.current.offsetHeight);
    }
  }, [students.length, grades.length]);

  const { scale, frameStyle, pageStyle } = usePrintPreviewScale({
    containerRef: printAreaRef,
    paper: PAPER_SIZES[paperSize],
    isPrintingNative: isPrintingState,
    reobserveKey: `${students.length}-${grades.length}-${paperSize}`,
  });

  const activeSubjects = useMemo(() => (subjects || []).filter((s: any) => s.active), [subjects]);

  const displaySubjects = useMemo(() => {
    const labelMap: Record<string, string> = { BIndo: 'B. INDO', BIng: 'B. ING', Mulok: 'B. BALI' };

    return buildCanonicalDisplaySubjects(activeSubjects).map(s => ({
      ...s,
      label: labelMap[s.id] || s.label.toUpperCase().replace(/\./g, '')
    }));
  }, [activeSubjects]);

  const kopLayout = useMemo(
    () => resolveKopLayout(settings, settings?.semester || 'Ganjil'),
    [settings]
  );

  const paperWidthCm = parseFloat(PAPER_SIZES[paperSize].width);
  const paperHeightCm = parseFloat(PAPER_SIZES[paperSize].height);
  const contentWidthCm = Math.max(10, paperWidthCm - 3.0);
  const kopVisualHeightCm = useMemo(
    () => computeKopVisualHeightCm(kopLayout, contentWidthCm),
    [kopLayout, contentWidthCm]
  );
  const contentTopCm = Number(
    (topMarginCm + kopVisualHeightCm + activeTierConfig.kopGapCm).toFixed(3)
  );

  const processedData = useMemo(() => {
    if (!students || !grades) return [];
    const gradeMap = new Map<string, any>();
    grades.forEach((g: any) => {
      if (g?.studentId) gradeMap.set(String(g.studentId), g);
    });

    const dataWithScores = students.map((student: any, index: number) => {
      const finalGrades = gradeMap.get(String(student.id))?.finalGrades || {};
      const resolved = resolveStudentDisplayGrades(
        student,
        finalGrades,
        activeSubjects,
        displaySubjects
      );
      return {
        id: student.id,
        no: index + 1,
        namaLengkap: student.namaLengkap,
        nisn: student.nisn,
        nis: student.nis,
        grades: resolved.grades,
        total: resolved.total,
        average: resolved.average,
      };
    });

    return computeCompetitionRanksWithTies(dataWithScores, {
      tieBreakerMode: settings?.tieBreakerMode || 'none',
      subjectIds: displaySubjects.map((s) => s.id),
    });
  }, [students, grades, activeSubjects, displaySubjects, settings?.tieBreakerMode]);

  const statistics = useMemo(() => {
    if (!processedData.length) return null;

    const subjectStats: Record<string, any> = {};
    displaySubjects.forEach(s => {
      const values = processedData.map(d => d.grades[s.id]).filter(v => typeof v === 'number');
      subjectStats[s.id] = {
        max: values.length ? Math.max(...values) : 0,
        min: values.length ? Math.min(...values) : 0,
        sum: values.reduce((a, b) => a + b, 0),
        avg: values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2) : "0.00"
      };
    });

    const totalValues = processedData.map(d => d.total);
    const avgValues = processedData.map(d => parseFloat(d.average));

    return {
      subjects: subjectStats,
      total: {
        max: totalValues.length ? Math.max(...totalValues) : 0,
        min: totalValues.length ? Math.min(...totalValues) : 0,
        sum: totalValues.reduce((a, b) => a + b, 0),
        avg: totalValues.length ? (totalValues.reduce((a, b) => a + b, 0) / totalValues.length).toFixed(2) : "0.00"
      },
      average: {
        max: avgValues.length ? Math.max(...avgValues).toFixed(2) : 0,
        min: avgValues.length ? Math.min(...avgValues).toFixed(2) : 0,
        sum: avgValues.reduce((a, b) => a + b, 0).toFixed(2),
        avg: avgValues.length ? (avgValues.reduce((a, b) => a + b, 0) / avgValues.length).toFixed(2) : "0.00"
      }
    };
  }, [processedData, displaySubjects]);

  const { page1Data, page2Data } = useMemo(() => {
    if (layoutMode !== 'two_pages') {
      return { page1Data: processedData, page2Data: [] };
    }
    const { page1Count } = calculateLegerPagePartition(processedData.length);
    return {
      page1Data: processedData.slice(0, page1Count),
      page2Data: processedData.slice(page1Count),
    };
  }, [processedData, layoutMode]);

  useEffect(() => {
    setNameFontSize(null);
  }, [processedData, layoutMode, paperSize]);

  // Reset to Tier 0 (standard aesthetic) whenever inputs change so we always find the loosest fit
  useLayoutEffect(() => {
    if (!processedData.length || !cmToPx) {
      setLayoutMode('single_standard');
      setIsMeasuring(false);
      return;
    }
    setLayoutMode('single_standard');
    setIsMeasuring(true);
    setCalibrationNonce((n) => n + 1);
  }, [
    processedData,
    paperSize,
    cmToPx,
    kopVisualHeightCm,
    printOptions.showPrincipalSignature,
    printOptions.showTeacherSignature,
  ]);

  // Progressive real-height calibration across single-page tiers down to 0.5cm minimum margin
  useEffect(() => {
    if (!isMeasuring || layoutMode === 'two_pages' || !processedData.length || !cmToPx) {
      return;
    }

    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        if (!contentRef.current || cmToPx <= 0) {
          setIsMeasuring(false);
          return;
        }

        const availableHeightCm = paperHeightCm - contentTopCm - bottomMarginCm;
        const availableHeightPx = availableHeightCm * cmToPx;
        const measuredHeight = contentRef.current.scrollHeight;

        if (measuredHeight <= availableHeightPx + 1) {
          setIsMeasuring(false);
          return;
        }

        const currentIdx = LEGER_SINGLE_PAGE_TIERS.findIndex((t) => t.mode === layoutMode);
        if (currentIdx >= 0 && currentIdx < LEGER_SINGLE_PAGE_TIERS.length - 1) {
          setLayoutMode(LEGER_SINGLE_PAGE_TIERS[currentIdx + 1].mode);
        } else {
          // Even at maximum single-page density and 0.5cm min margins, content still overflows -> revert to spacious 2-page layout
          setLayoutMode('two_pages');
          setIsMeasuring(false);
        }
      }, 35);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
    };
  }, [
    isMeasuring,
    layoutMode,
    calibrationNonce,
    processedData.length,
    cmToPx,
    paperHeightCm,
    contentTopCm,
    bottomMarginCm,
  ]);

  useLayoutEffect(() => {
    if (isMeasuring || !processedData.length || !cmToPx) return;

    nameCellRefs.current = nameCellRefs.current.slice(0, processedData.length);

    const initialSize = compactLevel === 2 ? 6.8 : compactLevel === 1 ? 7.5 : 8;
    const currentSize = nameFontSize ?? initialSize;

    if (nameFontSize === null) {
      setNameFontSize(initialSize);
      return;
    }

    let needsResize = false;
    for (const cell of nameCellRefs.current) {
      if (cell && cell.scrollWidth > cell.clientWidth + 1) {
        needsResize = true;
        break;
      }
    }
    
    if (needsResize && currentSize > 5) { 
      setNameFontSize(size => Math.max(5, (size || 8) - 0.2));
    }
  }, [isMeasuring, processedData, compactLevel, nameFontSize, cmToPx]);

  const handlePrintOptionChange = (key: 'showPrincipalSignature' | 'showTeacherSignature') => {
    setPrintOptions(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  const prepareLegerVectorPayload = async (
    formatWidth: number,
    formatHeight: number
  ): Promise<VectorLegerPayload> => {
    const [logoDinas, logoSekolah, ttdKepalaSekolah, ttdWaliKelas] = await Promise.all([
      resolveImageForVectorPdf(settings?.logo_dinas),
      resolveImageForVectorPdf(settings?.logo_sekolah),
      resolveImageForVectorPdf(settings?.ttd_kepala_sekolah),
      resolveImageForVectorPdf(settings?.ttd_wali_kelas),
    ]);

    const kopElements = resolveKopLayout(settings, settings?.semester || 'Ganjil');
    const kkm = parseInt(settings?.predikats?.c || '70', 10);
    const mapRow = (row: any) => ({
      no: row.no,
      namaLengkap: row.namaLengkap,
      nisn: row.nisn,
      nis: row.nis,
      grades: row.grades,
      total: row.total,
      average: row.average,
      rank: row.rank,
      isTiedRank: row.isTiedRank,
    });

    return {
      kind: 'leger',
      formatWidth,
      formatHeight,
      orientation: 'portrait',
      settings,
      layoutMode,
      topMarginCm,
      bottomMarginCm,
      contentTopCm,
      page1Data: page1Data.map(mapRow),
      page2Data: page2Data.map(mapRow),
      displaySubjects: displaySubjects.map((s: any) => ({
        id: s.id,
        label: s.label,
        fullName: s.fullName,
      })),
      processedData: processedData.map(mapRow),
      statistics: statistics
        ? {
            subjects: statistics.subjects,
            total: statistics.total,
          }
        : null,
      kkm: Number.isNaN(kkm) ? 70 : kkm,
      printOptions,
      kopElements,
      images: {
        logoDinas,
        logoSekolah,
        ttdKepalaSekolah,
        ttdWaliKelas,
      },
    };
  };

  const handleDownloadPDF = async () => {
    setIsPrinting(true);
    showToast('Mempersiapkan PDF (Ini mungkin memakan waktu)...', 'info');

    try {
      const pages = Array.from(
        printAreaRef.current?.querySelectorAll('.leger-page') || []
      ) as HTMLElement[];

      if (pages.length === 0 && pageRef.current) {
        pages.push(pageRef.current);
      }

      if (pages.length > 0) {
        const pxPerCm = 37.7952755906;
        const formatWidth = parseFloat(PAPER_SIZES[paperSize].width);
        const formatHeight = parseFloat(PAPER_SIZES[paperSize].height);
        const widthPx = formatWidth * pxPerCm;
        const heightPx = formatHeight * pxPerCm;
        const fileName = `Leger_${settings.nama_kelas || 'Kelas'}_${settings.semester || 'Semester'}.pdf`;

        const result = await runHybridPdfExportWithFallback({
          pages,
          widthPx,
          heightPx,
          formatWidth,
          formatHeight,
          orientation: 'portrait',
          fileName,
          loadFontEmbedCSS: getFontEmbedCSS,
          pageLabelSingular: 'lembar leger',
          onProgress: (prog) => {
            if (isMountedRef.current) {
              setExportProgress(prog);
            }
          },
          isMounted: () => isMountedRef.current,
          prepareVectorPayload: () => prepareLegerVectorPayload(formatWidth, formatHeight),
        });

        if (result.aborted || !isMountedRef.current) {
          return;
        }

        if (result.usedVectorFallback) {
          showToast('PDF berhasil dibuat (mode vektor latar belakang).', 'success');
        } else {
          showToast('PDF berhasil diunduh.', 'success');
        }
      }
    } catch (error) {
      console.error('PDF generation error:', error);
      if (isMountedRef.current) {
        showToast('Gagal menghasilkan PDF. Silahkan coba lagi.', 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setIsPrinting(false);
        setExportProgress(null);
      }
    }
  };

  const handlePrint = () => {
    setIsPrinting(true);
    setIsPrintingState(true);
    showToast('Mempersiapkan pratinjau cetak...', 'success');

    document.getElementById('print-leger-style')?.remove();

    const paperSizeCss = {
      A4: 'size: A4 portrait;',
      F4: 'size: 21.5cm 33cm;',
      Letter: 'size: letter portrait;',
      Legal: 'size: legal portrait;',
    }[paperSize] || 'size: portrait;';

    const style = document.createElement('style');
    style.id = 'print-leger-style';
    style.innerHTML = `
      @page { 
        ${paperSizeCss} 
        margin: 0 !important; 
      }
      @media print {
        .leger-page {
          transform: none !important;
          margin-top: 0 !important;
          margin-bottom: 0 !important;
          page-break-after: always !important;
          break-after: page !important;
        }
        .leger-page:last-child {
          page-break-after: avoid !important;
          break-after: avoid !important;
        }
      }
    `;
    document.head.appendChild(style);

    waitForDocumentFontsReady().finally(() => {
      setTimeout(() => {
        window.print();
        setIsPrintingState(false);
        setIsPrinting(false);
        setTimeout(() => document.getElementById('print-leger-style')?.remove(), 1000);
      }, 300);
    });
  };

  return {
    students,
    settings,
    grades,
    subjects,
    paperSize,
    setPaperSize,
    isPrinting,
    isPrintingState,
    exportProgress,
    layoutMode,
    topMarginCm,
    bottomMarginCm,
    contentTopCm,
    compactLevel,
    page1Data,
    page2Data,
    isCompact,
    isMeasuring,
    nameFontSize,
    printOptions,
    scale,
    cmToPx,
    nameCellRefs,
    pageRef,
    page2Ref,
    contentRef,
    cmRef,
    printAreaRef,
    displaySubjects,
    processedData,
    statistics,
    handlePrintOptionChange,
    isMobileDevice,
    handleDownloadPDF,
    handlePrint,
    frameStyle,
    pageStyle,
  };
};
