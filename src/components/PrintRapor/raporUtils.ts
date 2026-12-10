import { generateSubjectDescription, getGradeNumber } from '../../utils/nilaiHelpers';
import { resolveSubjectObjectives } from '../../utils/slmResolver';
import { useCurriculumStore } from '../../stores/useCurriculumStore';

export const HEADER_HEIGHT_CM = 6.0;
export const PAGE_TOP_MARGIN_CM = 1.5;
export const PAGE_LEFT_RIGHT_MARGIN_CM = 1.5;
export const PAGE_BOTTOM_MARGIN_CM = 1.5;
export const PAGE_NUMBER_FOOTER_HEIGHT_CM = 1.0;
export const REPORT_CONTENT_BOTTOM_OFFSET_CM = PAGE_BOTTOM_MARGIN_CM + PAGE_NUMBER_FOOTER_HEIGHT_CM;

export const PAPER_SIZES: Record<string, { width: string; height: string }> = {
    A4: { width: '21cm', height: '29.7cm' },
    F4: { width: '21.5cm', height: '33cm' },
    Letter: { width: '21.59cm', height: '27.94cm' },
    Legal: { width: '21.59cm', height: '35.56cm' },
};

export const getPhase = (gradeNumber: number | null): string => {
    if (gradeNumber === null) return '';
    if (gradeNumber >= 5) return 'C'; // Kelas 5 & 6
    if (gradeNumber >= 3) return 'B'; // Kelas 3 & 4
    if (gradeNumber >= 1) return 'A'; // Kelas 1 & 2
    return '';
};

export const capitalize = (s: string): string => {
    if (typeof s !== 'string' || !s) return '';
    const trimmed = s.trim().replace(/[.,;]$/, '');
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

export const getDynamicStyle = (text: string, baseSize = 11, smallSize = 9, thresholds = [35, 45]) => {
    const len = (text || '').length;
    let fontSize = baseSize;
    if (len > thresholds[1]) {
        fontSize = smallSize;
    } else if (len > thresholds[0]) {
        fontSize = baseSize - 1;
    }
    return { fontSize: `${fontSize}pt` };
};

export const generateDescription = (
    student: any,
    subject: any,
    gradeData: any,
    learningObjectives: any,
    settings: any,
    predefinedCurriculum?: any
) => {
    const detailedGrade = gradeData?.detailedGrades?.[subject.id];
    const manualDescriptions = detailedGrade?.descriptions || detailedGrade?.descriptions_Genap || {};
    const isManualHighest = Boolean(manualDescriptions?.manualHighest);
    const isManualLowest = Boolean(manualDescriptions?.manualLowest);

    const studentNameRaw = student?.namaPanggilan || (student?.namaLengkap || '').split(' ')[0] || 'Ananda';
    const studentName = capitalize(studentNameRaw);
    const currentGradeNumber = getGradeNumber(settings?.nama_kelas);

    if (currentGradeNumber === null) {
        return {
            highest: isManualHighest ? (manualDescriptions.highest ?? '') : `${studentName} menunjukkan perkembangan yang baik.`,
            lowest: isManualLowest ? (manualDescriptions.lowest ?? '') : '',
        };
    }

    const effectivePredefined =
        predefinedCurriculum !== undefined
            ? predefinedCurriculum
            : useCurriculumStore.getState().predefinedCurriculum;

    const resolved = resolveSubjectObjectives({
        settings,
        subject,
        learningObjectives,
        predefinedCurriculum: effectivePredefined,
        grades: gradeData ? [gradeData] : [],
    });

    if (!resolved.flatObjectives || resolved.flatObjectives.length === 0) {
        return {
            highest: isManualHighest
                ? (manualDescriptions.highest ?? '')
                : `${studentName} menunjukkan penguasaan pada tujuan pembelajaran yang belum diisi.`,
            lowest: isManualLowest ? (manualDescriptions.lowest ?? '') : '',
        };
    }

    const generated = generateSubjectDescription(
        student,
        detailedGrade || { slm: [] },
        resolved.flatObjectives,
        settings,
        resolved.activeSlmIds
    );

    const autoHighest =
        generated.highest && generated.highest.trim()
            ? generated.highest
            : `${studentName} menunjukkan penguasaan yang belum terukur.`;

    return {
        highest: isManualHighest ? (manualDescriptions.highest ?? '') : autoHighest,
        lowest: isManualLowest ? (manualDescriptions.lowest ?? '') : generated.lowest,
    };
};

