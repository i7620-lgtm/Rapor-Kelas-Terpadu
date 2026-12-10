import { QUALITATIVE_DESCRIPTORS } from "../constants";

export const getGradeNumber = (str: any): number | null => {
  if (!str) return null;
  const trimmedStr = String(str).trim();

  // Priority 1: Check for any Arabic numeral within the string.
  const arabicMatch = trimmedStr.match(/\d+/);
  if (arabicMatch) {
    const num = parseInt(arabicMatch[0], 10);
    if (num >= 1 && num <= 12) return num;
  }

  // Priority 2: Check for Roman numerals (from longest to shortest to prevent prefix collision)
  const upperStr = trimmedStr.toUpperCase();
  const cleanStr = upperStr.replace(/^KELAS\s*/i, "").trim();

  if (cleanStr.startsWith("XII") || upperStr.includes("XII")) return 12;
  if (cleanStr.startsWith("XI") || upperStr.includes("XI")) return 11;
  if (cleanStr.startsWith("X") || upperStr.includes(" X") || upperStr.endsWith(" X") || upperStr === "X") return 10;
  if (cleanStr.startsWith("IX") || upperStr.includes("IX")) return 9;
  if (cleanStr.startsWith("VIII") || upperStr.includes("VIII")) return 8;
  if (cleanStr.startsWith("VII") || upperStr.includes("VII")) return 7;
  if (cleanStr.startsWith("VI") || upperStr.includes("VI")) return 6;
  if (cleanStr.startsWith("V") || upperStr.includes(" V") || upperStr.endsWith(" V") || upperStr === "V") return 5;
  if (cleanStr.startsWith("IV") || upperStr.includes("IV")) return 4;
  if (cleanStr.startsWith("III") || upperStr.includes("III")) return 3;
  if (cleanStr.startsWith("II") || upperStr.includes("II")) return 2;
  if (cleanStr.startsWith("I") || upperStr.includes(" I") || upperStr.endsWith(" I") || upperStr === "I") return 1;

  return null;
};

export const computeQualitativeGradingMap = (predikats?: {
  a?: any;
  b?: any;
  c?: any;
  d?: any;
}) => {
  const parsedA = parseInt(predikats?.a ?? "90", 10);
  const parsedB = parseInt(predikats?.b ?? "80", 10);
  const parsedC = parseInt(predikats?.c ?? "70", 10);

  const valA = isNaN(parsedA) ? 90 : parsedA;
  const valB = isNaN(parsedB) ? 80 : parsedB;
  const valC = isNaN(parsedC) ? 70 : parsedC;

  return {
    SB: Math.round((valA + 100) / 2),
    BSH: Math.round((valB + valA - 1) / 2),
    MB: Math.round((valC + valB - 1) / 2),
    BB: Math.round((0 + valC - 1) / 2),
  };
};

export const isValidQualitativeGradingMap = (map: any): boolean => {
  if (!map || typeof map !== "object") return false;
  return (["SB", "BSH", "MB", "BB"] as const).every(
    (key) => typeof map[key] === "number" && Number.isFinite(map[key])
  );
};

export const getNumericValue = (score, qualitativeGradingMap) => {
  if (typeof score === "number") return score;
  if (
    typeof score === "string" &&
    qualitativeGradingMap &&
    typeof qualitativeGradingMap[score] === "number" &&
    Number.isFinite(qualitativeGradingMap[score])
  ) {
    return qualitativeGradingMap[score];
  }
  return null;
};

export const getQualitativeCode = (score, predikats) => {
  if (typeof score !== "number") return score || ""; // It's already a code or null/undefined
  const valA = parseInt(predikats.a, 10);
  const valB = parseInt(predikats.b, 10);
  const valC = parseInt(predikats.c, 10);

  if (isNaN(valA) || isNaN(valB) || isNaN(valC)) return ""; // Not configured

  if (score >= valA) return "SB";
  if (score >= valB) return "BSH";
  if (score >= valC) return "MB";
  if (score < valC) return "BB";
  return "";
};

// --- Helper: split row into columns supporting tabs, semicolons, and spaces (especially for Android/mobile compatibility) ---
export const splitRowIntoColumns = (row) => {
  if (typeof row !== "string") return [row];
  const trimmed = row.trim();
  if (trimmed.includes("\t")) {
    return trimmed.split("\t");
  }
  if (trimmed.includes(";")) {
    return trimmed.split(";");
  }
  const spaceParts = trimmed.split(/\s+/);
  if (spaceParts.length > 1) {
    const isProbablySpaceSeparated = spaceParts.every((part) => {
      const clean = part.toUpperCase().trim();
      return (
        clean === "" ||
        clean === "-" ||
        !isNaN(parseFloat(clean.replace(",", "."))) ||
        QUALITATIVE_DESCRIPTORS[clean]
      );
    });
    if (isProbablySpaceSeparated) {
      return spaceParts;
    }
  }
  return [row];
};

// --- Helper: Generate Description Logic (Moved from Print Rapor) ---
export const capitalize = (s) => {
  if (typeof s !== "string" || !s) return "";
  const trimmed = s.trim().replace(/[.,;]$/, "");
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

export const lowercaseFirst = (s) => {
  if (typeof s !== "string" || !s) return "";
  const trimmed = s.trim().replace(/[.,;]$/, "");
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
};

export const generateSubjectDescription = (
  student: any,
  detailedGrade: any,
  objectivesForSubject: any[],
  settings: any,
  activeSlmIds?: any,
) => {
  const studentNameRaw =
    student?.namaPanggilan || (student?.namaLengkap || "").split(" ")[0] || "Ananda";
  const studentName = capitalize(studentNameRaw);

  const escapeRegExp = (str: string) =>
    str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const cleanTpText = (text) => {
    if (!text) return "";
    let cleanedText = String(text).trim();
    const safeStudentName = escapeRegExp(studentNameRaw);
    cleanedText = cleanedText.replace(
      new RegExp(`^ananda\\s+${safeStudentName}\\s`, "i"),
      "",
    );
    cleanedText = cleanedText.replace(/^ananda\s+/i, "");
    cleanedText = cleanedText.replace(/^peserta didik mampu\s+/i, "");
    cleanedText = cleanedText.replace(/^siswa mampu\s+/i, "");
    return cleanedText.trim();
  };

  if (!objectivesForSubject || objectivesForSubject.length === 0) {
    return { highest: "", lowest: "" };
  }

  const gradedTps: Array<{ text: string; score: number }> = [];

  if (detailedGrade && Array.isArray(detailedGrade.slm)) {
    const tpTextMap = new Map<string, string[]>();

    objectivesForSubject.forEach((obj) => {
      if (!obj?.slmId) return;
      if (!tpTextMap.has(obj.slmId)) {
        tpTextMap.set(obj.slmId, []);
      }
      tpTextMap.get(obj.slmId)!.push(cleanTpText(obj.text));
    });

    // Filter SLMs based on visibility settings
    const visibleSlms = Array.isArray(activeSlmIds)
      ? detailedGrade.slm.filter((slm) => activeSlmIds.includes(slm.id))
      : detailedGrade.slm;

    const fallbackQualMap: Record<string, number> = {
      SB: 95,
      BSH: 85,
      MB: 75,
      BB: 35,
    };

    visibleSlms.forEach((slm) => {
      const tpTextsForThisSlm = tpTextMap.get(slm.id);
      if (tpTextsForThisSlm && Array.isArray(slm.scores)) {
        slm.scores.forEach((score, index) => {
          let numericScore = getNumericValue(score, settings?.qualitativeGradingMap);
          if (numericScore === null && typeof score === "string") {
            const upper = score.trim().toUpperCase();
            if (upper in fallbackQualMap) {
              numericScore = fallbackQualMap[upper];
            }
          }

          if (
            typeof numericScore === "number" &&
            !Number.isNaN(numericScore) &&
            index < tpTextsForThisSlm.length
          ) {
            const tpText = tpTextsForThisSlm[index];
            if (tpText && tpText.trim() !== "") {
              gradedTps.push({
                text: tpText,
                score: numericScore,
              });
            }
          }
        });
      }
    });
  }

  if (gradedTps.length === 0) {
    return { highest: "", lowest: "" };
  }

  const scores = gradedTps.map((tp) => tp.score);
  const allScoresEqual = gradedTps.length === 1 || scores.every((s) => s === scores[0]);

  if (allScoresEqual) {
    return {
      highest: `${studentName} menunjukkan penguasaan yang merata pada semua tujuan pembelajaran.`,
      lowest: `Terus pertahankan prestasi dan semangat belajar.`,
    };
  }

  let highestTp = gradedTps[0];
  let lowestTp = gradedTps[0];

  for (let i = 1; i < gradedTps.length; i++) {
    if (gradedTps[i].score > highestTp.score) {
      highestTp = gradedTps[i];
    }
    if (gradedTps[i].score < lowestTp.score) {
      lowestTp = gradedTps[i];
    }
  }

  return {
    highest: `${studentName} menunjukkan penguasaan dalam ${lowercaseFirst(highestTp.text)}.`,
    lowest: `${studentName} perlu bimbingan dalam ${lowercaseFirst(lowestTp.text)}.`,
  };
};

export const syncDetailedSubjectDescriptions = ({
  student,
  detailedGrade,
  objectivesForSubject,
  settings,
  activeSlmIds,
  forceAuto = false,
}: {
  student: any;
  detailedGrade: any;
  objectivesForSubject: any[];
  settings: any;
  activeSlmIds?: string[] | null;
  forceAuto?: boolean;
}): boolean => {
  if (!detailedGrade || typeof detailedGrade !== "object") return false;

  const generated = generateSubjectDescription(
    student,
    detailedGrade,
    objectivesForSubject,
    settings,
    activeSlmIds,
  );

  const prevDesc =
    detailedGrade.descriptions && typeof detailedGrade.descriptions === "object"
      ? detailedGrade.descriptions
      : null;

  const isManualHighest = !forceAuto && Boolean(prevDesc?.manualHighest);
  const isManualLowest = !forceAuto && Boolean(prevDesc?.manualLowest);

  const nextHighest = isManualHighest ? (prevDesc?.highest ?? "") : generated.highest;
  const nextLowest = isManualLowest ? (prevDesc?.lowest ?? "") : generated.lowest;

  if (!prevDesc && !nextHighest && !nextLowest) {
    return false;
  }

  const changed =
    !prevDesc ||
    (prevDesc.highest ?? "") !== nextHighest ||
    (prevDesc.lowest ?? "") !== nextLowest ||
    Boolean(prevDesc.manualHighest) !== isManualHighest ||
    Boolean(prevDesc.manualLowest) !== isManualLowest;

  if (changed) {
    detailedGrade.descriptions = {
      ...(prevDesc || {}),
      highest: nextHighest,
      lowest: nextLowest,
      manualHighest: isManualHighest,
      manualLowest: isManualLowest,
    };
  }

  return changed;
};
