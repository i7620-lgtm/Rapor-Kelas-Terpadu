import { describe, it, expect, beforeEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_TABLE_HISTORY,
  TABLE_COALESCE_WINDOW_MS,
  TableHistoryScope,
  useTableHistoryStore,
} from "../stores/useTableHistoryStore";
import {
  createEmptyClearSelection,
  executeSelectiveDataClear,
  toggleClearCategory,
} from "../utils/dataReset";

const SRC_ROOT = path.resolve(process.cwd(), "src");

describe("Table Undo/Redo History Store & 5-Page Integration", () => {
  beforeEach(() => {
    vi.useRealTimers();
    useTableHistoryStore.getState().clearAllHistory();
  });

  it("maintains independent undo/redo stacks across all 5 scopes with deep-cloned snapshots", () => {
    const store = useTableHistoryStore.getState();

    const siswaBefore = [{ id: "s1", namaLengkap: "Budi" }];
    const siswaAfter = [{ id: "s1", namaLengkap: "Budi Santoso" }];
    store.recordHistory("siswa", "Ubah Nama Lengkap", siswaBefore, siswaAfter);

    // Mutate caller arrays after recording; stored snapshots must stay isolated
    siswaBefore[0].namaLengkap = "CORRUPTED";
    siswaAfter[0].namaLengkap = "CORRUPTED_AFTER";

    store.recordHistory(
      "kokurikuler",
      "Ubah nilai kokurikuler",
      { s1: { dimensionRatings: { d1: "MB" } } },
      { s1: { dimensionRatings: { d1: "BSH" } } },
    );
    store.recordHistory(
      "ekstrakurikuler",
      "Ubah ekstrakurikuler",
      [{ studentId: "s1", assignedActivities: [null], descriptions: {} }],
      [{ studentId: "s1", assignedActivities: ["PRAMUKA"], descriptions: { PRAMUKA: "Aktif" } }],
    );
    store.recordHistory(
      "absensi",
      "Ubah absensi sakit",
      [{ studentId: "s1", sakit: null, izin: null, alpa: null }],
      [{ studentId: "s1", sakit: 2, izin: null, alpa: null }],
    );
    store.recordHistory(
      "catatan",
      "Ubah catatan wali kelas",
      { s1: "" },
      { s1: "Semangat belajar terus." },
    );

    const scopes: TableHistoryScope[] = [
      "siswa",
      "kokurikuler",
      "ekstrakurikuler",
      "absensi",
      "catatan",
    ];
    for (const scope of scopes) {
      expect(useTableHistoryStore.getState().historyByScope[scope]?.past).toHaveLength(1);
    }

    // Undo in 'siswa' must not affect other scopes
    const undoneSiswa = useTableHistoryStore.getState().popUndo("siswa");
    expect(undoneSiswa?.before).toEqual([{ id: "s1", namaLengkap: "Budi" }]);
    expect(undoneSiswa?.after).toEqual([{ id: "s1", namaLengkap: "Budi Santoso" }]);
    expect(useTableHistoryStore.getState().historyByScope.siswa?.past).toHaveLength(0);
    expect(useTableHistoryStore.getState().historyByScope.siswa?.future).toHaveLength(1);
    expect(useTableHistoryStore.getState().historyByScope.absensi?.past).toHaveLength(1);

    // Redo in 'siswa' restores forward stack
    const redoneSiswa = useTableHistoryStore.getState().popRedo("siswa");
    expect(redoneSiswa?.after).toEqual([{ id: "s1", namaLengkap: "Budi Santoso" }]);
    expect(useTableHistoryStore.getState().historyByScope.siswa?.past).toHaveLength(1);
    expect(useTableHistoryStore.getState().historyByScope.siswa?.future).toHaveLength(0);
  });

  it("coalesces rapid edits with the same coalesceKey and drops noop reverts", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-01T10:00:00Z"));
    const store = useTableHistoryStore.getState();

    // First edit at t=0
    store.recordHistory("catatan", "Ubah catatan", { s1: "Awal" }, { s1: "Awal A" }, "catatan:s1");
    expect(useTableHistoryStore.getState().historyByScope.catatan?.past).toHaveLength(1);

    // Second edit within coalesce window -> merges into single entry
    vi.advanceTimersByTime(300);
    store.recordHistory("catatan", "Ubah catatan", { s1: "Awal A" }, { s1: "Awal AB" }, "catatan:s1");
    let past = useTableHistoryStore.getState().historyByScope.catatan?.past || [];
    expect(past).toHaveLength(1);
    expect(past[0].before).toEqual({ s1: "Awal" });
    expect(past[0].after).toEqual({ s1: "Awal AB" });

    // Reverting back to original value within window pops noop entry completely
    vi.advanceTimersByTime(300);
    store.recordHistory("catatan", "Ubah catatan", { s1: "Awal AB" }, { s1: "Awal" }, "catatan:s1");
    expect(useTableHistoryStore.getState().historyByScope.catatan?.past).toHaveLength(0);

    // Edits outside coalesce window or on different keys stay distinct
    store.recordHistory("catatan", "Ubah catatan", { s1: "Awal" }, { s1: "Baru 1" }, "catatan:s1");
    vi.advanceTimersByTime(TABLE_COALESCE_WINDOW_MS + 50);
    store.recordHistory("catatan", "Ubah catatan", { s1: "Baru 1" }, { s1: "Baru 2" }, "catatan:s1");
    store.recordHistory("catatan", "Ubah catatan", { s1: "Baru 2", s2: "" }, { s1: "Baru 2", s2: "OK" }, "catatan:s2");

    past = useTableHistoryStore.getState().historyByScope.catatan?.past || [];
    expect(past).toHaveLength(3);
  });

  it("enforces MAX_TABLE_HISTORY cap and clears redo stack on new edits", () => {
    const store = useTableHistoryStore.getState();
    for (let i = 0; i < MAX_TABLE_HISTORY + 12; i++) {
      store.recordHistory(
        "absensi",
        "Ubah absensi sakit",
        [{ studentId: "s1", sakit: i, izin: null, alpa: null }],
        [{ studentId: "s1", sakit: i + 1, izin: null, alpa: null }],
      );
    }

    const past = useTableHistoryStore.getState().historyByScope.absensi?.past || [];
    expect(past).toHaveLength(MAX_TABLE_HISTORY);
    expect(past[0].before[0].sakit).toBe(12);
    expect(past[MAX_TABLE_HISTORY - 1].after[0].sakit).toBe(MAX_TABLE_HISTORY + 12);

    // Pop twice to populate future, then record a new edit -> future must be cleared
    useTableHistoryStore.getState().popUndo("absensi");
    useTableHistoryStore.getState().popUndo("absensi");
    expect(useTableHistoryStore.getState().historyByScope.absensi?.future).toHaveLength(2);

    store.recordHistory(
      "absensi",
      "Ubah absensi izin",
      [{ studentId: "s1", sakit: MAX_TABLE_HISTORY + 10, izin: null, alpa: null }],
      [{ studentId: "s1", sakit: MAX_TABLE_HISTORY + 10, izin: 3, alpa: null }],
    );
    expect(useTableHistoryStore.getState().historyByScope.absensi?.future).toHaveLength(0);
  });

  it("prunes deleted student data from dependent scopes while preserving other students' history", () => {
    const store = useTableHistoryStore.getState();

    // Entry affecting only deleted student s1 -> becomes noop and gets dropped
    store.recordHistory(
      "kokurikuler",
      "Ubah nilai kokurikuler",
      { s1: { dimensionRatings: { d1: "" } } },
      { s1: { dimensionRatings: { d1: "SB" } } },
    );
    // Entry affecting both s1 and s2 -> s1 stripped, s2 preserved
    store.recordHistory(
      "kokurikuler",
      "Terapkan BSH ke semua siswa",
      { s1: { dimensionRatings: { d1: "SB" } }, s2: { dimensionRatings: { d1: "" } } },
      { s1: { dimensionRatings: { d1: "BSH" } }, s2: { dimensionRatings: { d1: "BSH" } } },
    );
    store.recordHistory(
      "catatan",
      "Tempel catatan",
      { s1: "A", s2: "B" },
      { s1: "A1", s2: "B1" },
    );
    store.recordHistory(
      "absensi",
      "Ubah absensi",
      [{ studentId: "s1", sakit: 1 }, { studentId: "s2", sakit: 0 }],
      [{ studentId: "s1", sakit: 2 }, { studentId: "s2", sakit: 3 }],
    );
    store.recordHistory(
      "ekstrakurikuler",
      "Ubah ekstra",
      [{ studentId: "s1", assignedActivities: ["A"] }, { studentId: "s2", assignedActivities: [null] }],
      [{ studentId: "s1", assignedActivities: ["B"] }, { studentId: "s2", assignedActivities: ["C"] }],
    );

    store.pruneStudentFromDependentScopes("s1");

    const kokuPast = useTableHistoryStore.getState().historyByScope.kokurikuler?.past || [];
    expect(kokuPast).toHaveLength(1);
    expect(kokuPast[0].before).toEqual({ s2: { dimensionRatings: { d1: "" } } });
    expect(kokuPast[0].after).toEqual({ s2: { dimensionRatings: { d1: "BSH" } } });

    const catatanPast = useTableHistoryStore.getState().historyByScope.catatan?.past || [];
    expect(catatanPast).toHaveLength(1);
    expect(catatanPast[0].before).toEqual({ s2: "B" });
    expect(catatanPast[0].after).toEqual({ s2: "B1" });

    const absensiPast = useTableHistoryStore.getState().historyByScope.absensi?.past || [];
    expect(absensiPast).toHaveLength(1);
    expect(absensiPast[0].before).toEqual([{ studentId: "s2", sakit: 0 }]);
    expect(absensiPast[0].after).toEqual([{ studentId: "s2", sakit: 3 }]);

    const ekstraPast = useTableHistoryStore.getState().historyByScope.ekstrakurikuler?.past || [];
    expect(ekstraPast).toHaveLength(1);
    expect(ekstraPast[0].before).toEqual([{ studentId: "s2", assignedActivities: [null] }]);
    expect(ekstraPast[0].after).toEqual([{ studentId: "s2", assignedActivities: ["C"] }]);
  });

  it("clears matching table history scopes during executeSelectiveDataClear", async () => {
    const store = useTableHistoryStore.getState();
    store.recordHistory("siswa", "Edit", [{ id: "1" }], [{ id: "1", namaLengkap: "Ani" }]);
    store.recordHistory("kokurikuler", "Edit", {}, { "1": { dimensionRatings: { d1: "SB" } } });
    store.recordHistory("ekstrakurikuler", "Edit", [], [{ studentId: "1", assignedActivities: ["X"] }]);
    store.recordHistory("absensi", "Edit", [], [{ studentId: "1", sakit: 1 }]);
    store.recordHistory("catatan", "Edit", {}, { "1": "Bagus" });

    // Clear only notes & attendance -> siswa, kokurikuler, ekstrakurikuler must remain
    let selection = createEmptyClearSelection();
    selection = toggleClearCategory(selection, "notes");
    selection = toggleClearCategory(selection, "attendance");
    await executeSelectiveDataClear(selection);

    const afterPartial = useTableHistoryStore.getState().historyByScope;
    expect(afterPartial.catatan).toBeUndefined();
    expect(afterPartial.absensi).toBeUndefined();
    expect(afterPartial.siswa?.past).toHaveLength(1);
    expect(afterPartial.kokurikuler?.past).toHaveLength(1);
    expect(afterPartial.ekstrakurikuler?.past).toHaveLength(1);

    // Clear students -> cascades and clears all remaining dependent scopes too
    let clearStudents = createEmptyClearSelection();
    clearStudents = toggleClearCategory(clearStudents, "students");
    await executeSelectiveDataClear(clearStudents);

    expect(useTableHistoryStore.getState().historyByScope).toEqual({});
  });

  it("wires Undo/Redo controls, scoped Ctrl+Z/Ctrl+Y handling, and Excel import history clear across all 5 pages", () => {
    const pageSpecs = [
      {
        file: "components/DataSiswaPage.tsx",
        scopeId: "siswa",
        usesToolbar: true,
      },
      {
        file: "components/DataKokurikulerPage.tsx",
        scopeId: "kokurikuler",
        usesToolbar: false,
      },
      {
        file: "components/DataEkstrakurikulerPage.tsx",
        scopeId: "ekstrakurikuler",
        usesToolbar: true,
      },
      {
        file: "components/DataAbsensiPage.tsx",
        scopeId: "absensi",
        usesToolbar: true,
      },
      {
        file: "components/CatatanWaliKelasPage.tsx",
        scopeId: "catatan",
        usesToolbar: true,
      },
    ];

    for (const spec of pageSpecs) {
      const content = fs.readFileSync(path.join(SRC_ROOT, spec.file), "utf-8");
      expect(content, `${spec.file} must attach tableContainerRef`).toContain("ref={tableContainerRef}");
      expect(content, `${spec.file} must bind scopeId="${spec.scopeId}"`).toContain(`scopeId="${spec.scopeId}"`);
      if (spec.usesToolbar) {
        expect(content, `${spec.file} must render TableHistoryToolbar`).toContain("<TableHistoryToolbar");
      } else {
        expect(content, `${spec.file} must render UndoRedoButtons`).toContain("<UndoRedoButtons");
      }
    }

    const hookContent = fs.readFileSync(path.join(SRC_ROOT, "hooks/useTableUndoRedo.ts"), "utf-8");
    expect(hookContent).toContain('e.key.toLowerCase()');
    expect(hookContent).toContain('tableContainerRef.current?.contains(activeEl)');
    expect(hookContent).toContain('[role="dialog"], [aria-modal="true"]');

    const toolbarContent = fs.readFileSync(path.join(SRC_ROOT, "components/ui/TableHistoryToolbar.tsx"), "utf-8");
    expect(toolbarContent).toContain("(Ctrl+Z)");
    expect(toolbarContent).toContain("(Ctrl+Y)");
    expect(toolbarContent).toContain("btn-undo-");
    expect(toolbarContent).toContain("btn-redo-");

    const excelManager = fs.readFileSync(path.join(SRC_ROOT, "hooks/useExcelManager.ts"), "utf-8");
    expect(excelManager).toContain("useTableHistoryStore.getState().clearAllHistory()");

    const dataSiswaLogic = fs.readFileSync(
      path.join(SRC_ROOT, "components/DataSiswa/useDataSiswaPageLogic.ts"),
      "utf-8",
    );
    expect(dataSiswaLogic).toContain("clearScopeHistory('siswa')");
    expect(dataSiswaLogic).toContain("pruneStudentFromDependentScopes");
  });
});
