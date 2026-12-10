import { getGradeNumber } from "./nilaiHelpers";

export interface SlmTpItem {
  text: string;
  isEdited: boolean;
  semester?: string;
}

export interface SlmItem {
  id: string;
  name: string;
  tps: SlmTpItem[];
  semester?: string;
}

export interface SlmRegistryEntry {
  id: string;
  name: string;
}

export interface FlatObjectiveItem {
  slmId: string;
  name?: string;
  text: string;
  isEdited: boolean;
}

export interface ResolveSubjectSlmsParams {
  predefinedSlms: Array<{ slm: string; tp: string[] }>;
  subjectId: string;
  objectivesForSubject: Array<{
    slmId: string;
    name?: string;
    text: string;
    isEdited?: boolean;
  }>;
  registeredSlms?: SlmRegistryEntry[] | null;
  grades?: Array<{
    detailedGrades?: Record<
      string,
      {
        slm?: Array<{
          id: string;
          name?: string;
          scores?: any[];
          tps?: any[];
        }>;
      }
    >;
  }>;
}

export const getGradeClassMap = <T = any>(
  byGradeMap: Record<string, Record<string, T>> | undefined | null,
  gradeNumber: number | null
): Record<string, T> | null => {
  if (!byGradeMap || typeof byGradeMap !== "object" || gradeNumber === null) {
    return null;
  }
  const exactKey = `Kelas ${gradeNumber}`;
  if (byGradeMap[exactKey] && typeof byGradeMap[exactKey] === "object") {
    return byGradeMap[exactKey];
  }
  for (const key of Object.keys(byGradeMap)) {
    if (getGradeNumber(key) === gradeNumber && byGradeMap[key] && typeof byGradeMap[key] === "object") {
      return byGradeMap[key];
    }
  }
  return null;
};

export const getPredefinedSlmsForSubject = (
  predefinedCurriculum: Record<string, any> | null | undefined,
  subject: { curriculumKey?: string; fullName?: string } | null | undefined
): Array<{ slm: string; tp: string[] }> => {
  if (!predefinedCurriculum || !subject) return [];
  const curriculumKey = subject.curriculumKey || subject.fullName || "";
  if (curriculumKey && Array.isArray(predefinedCurriculum[curriculumKey])) {
    return predefinedCurriculum[curriculumKey];
  }
  if (subject.fullName && Array.isArray(predefinedCurriculum[subject.fullName])) {
    return predefinedCurriculum[subject.fullName];
  }
  return [];
};

export const getObjectivesForSubjectFromStore = (
  learningObjectives: Record<string, any> | null | undefined,
  gradeNumber: number | null,
  subject: { curriculumKey?: string; fullName?: string } | null | undefined
): Array<{ slmId: string; name?: string; text: string; isEdited?: boolean }> => {
  if (!learningObjectives || !subject) return [];
  const classMap = getGradeClassMap(learningObjectives, gradeNumber);
  if (!classMap) return [];
  const curriculumKey = subject.curriculumKey || subject.fullName || "";
  if (curriculumKey && Array.isArray(classMap[curriculumKey])) {
    return classMap[curriculumKey];
  }
  if (subject.fullName && Array.isArray(classMap[subject.fullName])) {
    return classMap[subject.fullName];
  }
  return [];
};

export const getRegisteredSlmsForSubject = (
  settings: any,
  gradeNumber: number | null,
  subjectId: string | undefined
): SlmRegistryEntry[] | undefined => {
  if (!settings?.slmRegistry || !subjectId) return undefined;
  const classRegistry = getGradeClassMap<SlmRegistryEntry[]>(
    settings.slmRegistry,
    gradeNumber
  );
  const entry = classRegistry?.[subjectId];
  return Array.isArray(entry) ? entry : undefined;
};

export const buildUpdatedSlmRegistry = (
  currentRegistry: Record<string, Record<string, SlmRegistryEntry[]>> | undefined,
  gradeNumber: number,
  subjectId: string,
  slms: Array<{ id: string; name?: string }>
): Record<string, Record<string, SlmRegistryEntry[]>> => {
  const gradeKey = `Kelas ${gradeNumber || 6}`;
  const cleanList: SlmRegistryEntry[] = (slms || [])
    .filter((s) => s && s.id)
    .map((s) => ({ id: s.id, name: s.name || "Lingkup Materi" }));

  return {
    ...(currentRegistry || {}),
    [gradeKey]: {
      ...((currentRegistry && currentRegistry[gradeKey]) || {}),
      [subjectId]: cleanList,
    },
  };
};

export const resolveSubjectSlms = ({
  predefinedSlms,
  subjectId,
  objectivesForSubject,
  registeredSlms,
  grades = [],
}: ResolveSubjectSlmsParams): SlmItem[] => {
  const userObjectivesBySlm = (objectivesForSubject || []).reduce<
    Record<string, { name?: string; tps: SlmTpItem[] }>
  >((acc, tp) => {
    if (!tp || !tp.slmId) return acc;
    if (!acc[tp.slmId]) {
      acc[tp.slmId] = { name: tp.name, tps: [] };
    }
    acc[tp.slmId].tps.push({
      text: tp.text,
      isEdited: tp.isEdited === true,
    });
    return acc;
  }, {});

  // Explicit teacher-customized SLM registry is strictly authoritative:
  // deleted predefined SLMs and deleted/emptied TPs will never resurrect.
  if (Array.isArray(registeredSlms)) {
    const result: SlmItem[] = [];
    const seenIds = new Set<string>();

    registeredSlms.forEach((reg) => {
      if (!reg?.id || seenIds.has(reg.id)) return;
      seenIds.add(reg.id);
      const userGroup = userObjectivesBySlm[reg.id];
      result.push({
        id: reg.id,
        name: reg.name || userGroup?.name || "Lingkup Materi",
        tps: userGroup ? userGroup.tps : [],
      });
    });

    return result;
  }

  // Legacy / untouched mode (no slmRegistry saved yet)
  const slmMap = new Map<string, SlmItem>();

  (predefinedSlms || []).forEach((pSlm, index) => {
    const slmId = `slm_predefined_${subjectId}_${index}`;
    slmMap.set(slmId, {
      id: slmId,
      name: pSlm.slm,
      tps: (pSlm.tp || []).map((tpText) => ({ text: tpText, isEdited: false })),
    });
  });

  Object.entries(userObjectivesBySlm).forEach(([slmId, group]) => {
    if (slmMap.has(slmId)) {
      const existingSlm = slmMap.get(slmId)!;
      slmMap.set(slmId, {
        ...existingSlm,
        name: group.name || existingSlm.name,
        tps: group.tps,
      });
    } else {
      let slmNameFromGrades: string | undefined;
      for (const grade of grades) {
        const found = (grade.detailedGrades?.[subjectId]?.slm || []).find(
          (s) => s?.id === slmId
        );
        if (found?.name) {
          slmNameFromGrades = found.name;
          break;
        }
      }
      slmMap.set(slmId, {
        id: slmId,
        name: group.name || slmNameFromGrades || "Lingkup Materi Kustom",
        tps: group.tps,
      });
    }
  });

  (grades || []).forEach((grade) => {
    (grade.detailedGrades?.[subjectId]?.slm || []).forEach((gradeSlm) => {
      if (gradeSlm && gradeSlm.id) {
        if (!slmMap.has(gradeSlm.id)) {
          const fallbackTps = Array.isArray(gradeSlm.tps) && gradeSlm.tps.length > 0
            ? gradeSlm.tps.map((t: any) => ({
                text: typeof t === "string" ? t : t?.text || "",
                isEdited: true,
              }))
            : (gradeSlm.scores || []).map(() => ({
                text: "TP dari data lama",
                isEdited: true,
              }));
          slmMap.set(gradeSlm.id, {
            id: gradeSlm.id,
            name: gradeSlm.name || "Lingkup Materi Lama",
            tps: fallbackTps,
          });
        } else {
          const existingSlm = slmMap.get(gradeSlm.id)!;
          if (gradeSlm.name && gradeSlm.name !== existingSlm.name) {
            slmMap.set(gradeSlm.id, { ...existingSlm, name: gradeSlm.name });
          }
        }
      }
    });
  });

  return Array.from(slmMap.values());
};

export const flattenSlmsToObjectives = (slms: SlmItem[]): FlatObjectiveItem[] => {
  return (slms || []).flatMap((slm) =>
    (slm.tps || []).map((tp) => ({
      slmId: slm.id,
      name: slm.name,
      text: tp.text,
      isEdited: Boolean(tp.isEdited),
    }))
  );
};

export const resolveSubjectObjectives = ({
  settings,
  subject,
  learningObjectives,
  predefinedCurriculum,
  grades = [],
}: {
  settings: any;
  subject: { id: string; curriculumKey?: string; fullName?: string } | null | undefined;
  learningObjectives: any;
  predefinedCurriculum: any;
  grades?: any[];
}) => {
  const gradeNumber = getGradeNumber(settings?.nama_kelas) ?? 6;
  const gradeKey = `Kelas ${gradeNumber}`;
  const curriculumKey = subject?.curriculumKey || subject?.fullName || "";

  if (!subject?.id) {
    return {
      gradeNumber,
      gradeKey,
      curriculumKey,
      slms: [] as SlmItem[],
      visibleSlms: [] as SlmItem[],
      flatObjectives: [] as FlatObjectiveItem[],
      activeSlmIds: undefined as string[] | undefined,
    };
  }

  const predefinedSlms = getPredefinedSlmsForSubject(predefinedCurriculum, subject);
  const objectivesForSubject = getObjectivesForSubjectFromStore(
    learningObjectives,
    gradeNumber,
    subject
  );
  const registeredSlms = getRegisteredSlmsForSubject(settings, gradeNumber, subject.id);

  const slms = resolveSubjectSlms({
    predefinedSlms,
    subjectId: subject.id,
    objectivesForSubject,
    registeredSlms,
    grades,
  });

  const savedVisibility = settings?.slmVisibility?.[subject.id];
  const allIds = slms.map((s) => s.id);
  const activeSlmIds = Array.isArray(savedVisibility)
    ? savedVisibility.filter((id: string) => allIds.includes(id))
    : undefined;

  const visibleSlms = activeSlmIds
    ? slms.filter((s) => activeSlmIds.includes(s.id))
    : slms;

  const flatObjectives = flattenSlmsToObjectives(slms);

  return {
    gradeNumber,
    gradeKey,
    curriculumKey,
    slms,
    visibleSlms,
    flatObjectives,
    activeSlmIds,
  };
};
