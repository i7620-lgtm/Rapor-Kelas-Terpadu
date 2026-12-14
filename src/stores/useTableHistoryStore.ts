import { create } from "zustand";

export const MAX_TABLE_HISTORY = 50;
export const TABLE_COALESCE_WINDOW_MS = 900;

export type TableHistoryScope =
  | "siswa"
  | "kokurikuler"
  | "ekstrakurikuler"
  | "absensi"
  | "catatan"
  | "pengaturan";

export interface TableHistoryEntry<T = any> {
  id: string;
  label: string;
  timestamp: number;
  coalesceKey?: string;
  before: T;
  after: T;
}

interface ScopeHistoryStacks {
  past: TableHistoryEntry[];
  future: TableHistoryEntry[];
}

interface TableHistoryState {
  historyByScope: Partial<Record<TableHistoryScope, ScopeHistoryStacks>>;
  recordHistory: <T>(
    scope: TableHistoryScope,
    label: string,
    before: T,
    after: T,
    coalesceKey?: string
  ) => void;
  popUndo: (scope: TableHistoryScope) => TableHistoryEntry | null;
  popRedo: (scope: TableHistoryScope) => TableHistoryEntry | null;
  clearScopeHistory: (scope: TableHistoryScope) => void;
  clearAllHistory: () => void;
  pruneStudentFromDependentScopes: (studentId: string) => void;
}

export const cloneHistoryValue = <T>(val: T): T => {
  if (val === null || val === undefined || typeof val !== "object") {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => cloneHistoryValue(item)) as unknown as T;
  }
  const copy: Record<string, any> = {};
  for (const key of Object.keys(val as Record<string, any>)) {
    copy[key] = cloneHistoryValue((val as Record<string, any>)[key]);
  }
  return copy as T;
};

export const areHistoryValuesEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || a === undefined || b === undefined) {
    return a === b;
  }
  if (typeof a !== typeof b) return false;
  if (typeof a !== "object") return a === b;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!areHistoryValuesEqual(a[i], b[i])) return false;
    }
    return true;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);
  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(objB, key)) return false;
    if (!areHistoryValuesEqual(objA[key], objB[key])) return false;
  }
  return true;
};

const createEntryId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const stripStudentFromSnapshot = (scope: TableHistoryScope, snapshot: any, studentId: string): any => {
  if (!snapshot || typeof snapshot !== "object") return snapshot;

  if (scope === "kokurikuler" && !Array.isArray(snapshot)) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, studentId)) return snapshot;
    const copy = { ...snapshot };
    delete copy[studentId];
    return copy;
  }

  if (scope === "catatan" && !Array.isArray(snapshot)) {
    const genapKey = `${studentId}_Genap`;
    if (
      !Object.prototype.hasOwnProperty.call(snapshot, studentId) &&
      !Object.prototype.hasOwnProperty.call(snapshot, genapKey)
    ) {
      return snapshot;
    }
    const copy = { ...snapshot };
    delete copy[studentId];
    delete copy[genapKey];
    return copy;
  }

  if ((scope === "absensi" || scope === "ekstrakurikuler") && Array.isArray(snapshot)) {
    const filtered = snapshot.filter((item: any) => String(item?.studentId) !== studentId);
    return filtered.length === snapshot.length ? snapshot : filtered;
  }

  return snapshot;
};

export const useTableHistoryStore = create<TableHistoryState>((set, get) => ({
  historyByScope: {},

  recordHistory: (scope, label, rawBefore, rawAfter, coalesceKey) => {
    const before = cloneHistoryValue(rawBefore);
    const after = cloneHistoryValue(rawAfter);

    if (areHistoryValuesEqual(before, after)) {
      return;
    }

    const now = Date.now();

    set((state) => {
      const current = state.historyByScope[scope] || { past: [], future: [] };
      const nextPast = [...current.past];

      if (coalesceKey && nextPast.length > 0) {
        const top = nextPast[nextPast.length - 1];
        if (
          top.coalesceKey === coalesceKey &&
          now - top.timestamp <= TABLE_COALESCE_WINDOW_MS
        ) {
          if (areHistoryValuesEqual(top.before, after)) {
            nextPast.pop();
          } else {
            nextPast[nextPast.length - 1] = {
              ...top,
              label,
              timestamp: now,
              after,
            };
          }

          return {
            historyByScope: {
              ...state.historyByScope,
              [scope]: {
                past: nextPast,
                future: [],
              },
            },
          };
        }
      }

      nextPast.push({
        id: createEntryId(),
        label,
        timestamp: now,
        coalesceKey,
        before,
        after,
      });

      if (nextPast.length > MAX_TABLE_HISTORY) {
        nextPast.splice(0, nextPast.length - MAX_TABLE_HISTORY);
      }

      return {
        historyByScope: {
          ...state.historyByScope,
          [scope]: {
            past: nextPast,
            future: [],
          },
        },
      };
    });
  },

  popUndo: (scope) => {
    const current = get().historyByScope[scope];
    if (!current || current.past.length === 0) return null;

    const entry = current.past[current.past.length - 1];
    set((state) => {
      const latest = state.historyByScope[scope];
      if (!latest || latest.past.length === 0) return state;

      const popped = latest.past[latest.past.length - 1];
      const nextPast = latest.past.slice(0, -1);
      const nextFuture = [...latest.future, popped];
      if (nextFuture.length > MAX_TABLE_HISTORY) {
        nextFuture.splice(0, nextFuture.length - MAX_TABLE_HISTORY);
      }

      return {
        historyByScope: {
          ...state.historyByScope,
          [scope]: {
            past: nextPast,
            future: nextFuture,
          },
        },
      };
    });

    return entry;
  },

  popRedo: (scope) => {
    const current = get().historyByScope[scope];
    if (!current || current.future.length === 0) return null;

    const entry = current.future[current.future.length - 1];
    set((state) => {
      const latest = state.historyByScope[scope];
      if (!latest || latest.future.length === 0) return state;

      const popped = latest.future[latest.future.length - 1];
      const nextFuture = latest.future.slice(0, -1);
      const nextPast = [...latest.past, popped];
      if (nextPast.length > MAX_TABLE_HISTORY) {
        nextPast.splice(0, nextPast.length - MAX_TABLE_HISTORY);
      }

      return {
        historyByScope: {
          ...state.historyByScope,
          [scope]: {
            past: nextPast,
            future: nextFuture,
          },
        },
      };
    });

    return entry;
  },

  clearScopeHistory: (scope) => {
    set((state) => {
      if (!state.historyByScope[scope]) return state;
      const next = { ...state.historyByScope };
      delete next[scope];
      return { historyByScope: next };
    });
  },

  clearAllHistory: () => {
    set((state) => {
      if (Object.keys(state.historyByScope).length === 0) return state;
      return { historyByScope: {} };
    });
  },

  pruneStudentFromDependentScopes: (rawStudentId) => {
    const studentId = String(rawStudentId || "");
    if (!studentId) return;

    const dependentScopes: TableHistoryScope[] = [
      "kokurikuler",
      "ekstrakurikuler",
      "absensi",
      "catatan",
    ];

    set((state) => {
      let changed = false;
      const nextHistoryByScope: Partial<Record<TableHistoryScope, ScopeHistoryStacks>> = {
        ...state.historyByScope,
      };

      const pruneEntries = (scope: TableHistoryScope, entries: TableHistoryEntry[]) => {
        const result: TableHistoryEntry[] = [];
        for (const entry of entries) {
          const nextBefore = stripStudentFromSnapshot(scope, entry.before, studentId);
          const nextAfter = stripStudentFromSnapshot(scope, entry.after, studentId);
          if (nextBefore !== entry.before || nextAfter !== entry.after) {
            changed = true;
          }
          if (!areHistoryValuesEqual(nextBefore, nextAfter)) {
            result.push(
              nextBefore === entry.before && nextAfter === entry.after
                ? entry
                : { ...entry, before: nextBefore, after: nextAfter }
            );
          }
        }
        return result;
      };

      for (const scope of dependentScopes) {
        const stacks = state.historyByScope[scope];
        if (!stacks) continue;
        const nextPast = pruneEntries(scope, stacks.past);
        const nextFuture = pruneEntries(scope, stacks.future);
        if (nextPast.length > 0 || nextFuture.length > 0) {
          nextHistoryByScope[scope] = { past: nextPast, future: nextFuture };
        } else {
          delete nextHistoryByScope[scope];
        }
      }

      if (!changed) return state;
      return { historyByScope: nextHistoryByScope };
    });
  },
}));
