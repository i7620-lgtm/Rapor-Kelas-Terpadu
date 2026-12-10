import { useMemo, useRef } from "react";
import {
  resolveSubjectSlms,
  type SlmItem,
  type SlmRegistryEntry,
} from "../../utils/slmResolver";

interface PredefinedSlm {
  slm: string;
  tp: string[];
}

interface UserObjective {
  slmId: string;
  name?: string;
  text: string;
  isEdited?: boolean;
  semester?: string;
}

interface GradeItem {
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
}

interface UseAllSlmsParams {
  predefinedSlms: PredefinedSlm[];
  subjectId: string;
  objectivesForSubject: UserObjective[];
  grades: GradeItem[];
  registeredSlms?: SlmRegistryEntry[] | null;
}

const areSlmListsStructurallyEqual = (a: SlmItem[], b: SlmItem[]): boolean => {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const slmA = a[i];
    const slmB = b[i];
    if (slmA.id !== slmB.id || slmA.name !== slmB.name) return false;
    if (slmA.tps.length !== slmB.tps.length) return false;
    for (let j = 0; j < slmA.tps.length; j++) {
      if (
        slmA.tps[j].text !== slmB.tps[j].text ||
        slmA.tps[j].isEdited !== slmB.tps[j].isEdited
      ) {
        return false;
      }
    }
  }
  return true;
};

export function useAllSlms({
  predefinedSlms,
  subjectId,
  objectivesForSubject,
  grades,
  registeredSlms,
}: UseAllSlmsParams): SlmItem[] {
  const prevSlmsRef = useRef<SlmItem[]>([]);

  return useMemo(() => {
    const nextList = resolveSubjectSlms({
      predefinedSlms,
      subjectId,
      objectivesForSubject,
      registeredSlms,
      grades,
    });

    if (areSlmListsStructurallyEqual(prevSlmsRef.current, nextList)) {
      return prevSlmsRef.current;
    }
    prevSlmsRef.current = nextList;
    return nextList;
  }, [objectivesForSubject, grades, subjectId, predefinedSlms, registeredSlms]);
}
