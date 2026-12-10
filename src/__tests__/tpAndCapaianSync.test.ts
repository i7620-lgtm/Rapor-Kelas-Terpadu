import { describe, it, expect, beforeEach } from "vitest";
import {
  buildUpdatedSlmRegistry,
  flattenSlmsToObjectives,
  resolveSubjectObjectives,
  resolveSubjectSlms,
} from "../utils/slmResolver";
import {
  computeQualitativeGradingMap,
  generateSubjectDescription,
  syncDetailedSubjectDescriptions,
} from "../utils/nilaiHelpers";
import { generateDescription } from "../components/PrintRapor/raporUtils";
import { useNilaiStore } from "../stores/useNilaiStore";
import { useStudentsStore } from "../stores/useStudentsStore";
import { useCurriculumStore } from "../stores/useCurriculumStore";

const baseSettings = {
  nama_kelas: "Kelas 6A",
  semester: "Ganjil",
  predikats: { a: "90", b: "80", c: "70", d: "0" },
  qualitativeGradingMap: computeQualitativeGradingMap({ a: "90", b: "80", c: "70", d: "0" }),
  gradeCalculation: {
    SENI_RUPA: { method: "rata-rata" },
    PP: { method: "rata-rata" },
  },
  slmRegistry: {},
  slmVisibility: {},
};

const samplePredefinedCurriculum = {
  "Seni Budaya (Seni Rupa)": [
    {
      slm: "Unsur Rupa",
      tp: [
        "Mengidentifikasi unsur garis dan warna",
        "Menggambar ekspresif dengan teknik arsir",
        "Membuat karya kolase bahan alam",
      ],
    },
    {
      slm: "Prinsip Rupa",
      tp: ["Menyusun komposisi simetris pada bidang gambar"],
    },
  ],
  "Pendidikan Pancasila": [
    {
      slm: "Pancasila",
      tp: [
        "Memahami makna sila pertama",
        "Menerapkan nilai gotong royong",
      ],
    },
  ],
};

const seniSubject = {
  id: "SENI_RUPA",
  label: "Seni Rupa",
  fullName: "Seni Budaya (Seni Rupa)",
  curriculumKey: "Seni Budaya (Seni Rupa)",
  active: true,
};

const ppSubject = {
  id: "PP",
  label: "PP",
  fullName: "Pendidikan Pancasila",
  active: true,
};

const studentA = { id: "s1", namaLengkap: "Budi Santoso", namaPanggilan: "Budi", agama: "Islam" };

describe("Permanent TP & SLM Deletion Synchronization", () => {
  beforeEach(() => {
    useStudentsStore.getState().initStudents([studentA]);
    useCurriculumStore.getState().setPredefinedCurriculum(samplePredefinedCurriculum);
    useCurriculumStore.getState().initLearningObjectives({});
    useNilaiStore.getState().initGrades([]);
  });

  it("never resurrects deleted predefined TPs or deleted predefined SLMs after slmRegistry is persisted", () => {
    const initialSlms = resolveSubjectSlms({
      predefinedSlms: samplePredefinedCurriculum["Seni Budaya (Seni Rupa)"],
      subjectId: seniSubject.id,
      objectivesForSubject: [],
      registeredSlms: undefined,
      grades: [],
    });
    expect(initialSlms).toHaveLength(2);
    expect(initialSlms[0].tps).toHaveLength(3);

    // Delete TP index 1 ("Menggambar ekspresif...") and delete entire SLM 1 ("Prinsip Rupa")
    const survivingSlms = [
      {
        id: initialSlms[0].id,
        name: initialSlms[0].name,
        tps: [initialSlms[0].tps[0], initialSlms[0].tps[2]],
      },
    ];

    const nextRegistry = buildUpdatedSlmRegistry({}, 6, seniSubject.id, survivingSlms);
    const nextLearningObjectives = {
      "Kelas 6": {
        [seniSubject.curriculumKey]: flattenSlmsToObjectives(survivingSlms),
      },
    };
    const nextSettings = {
      ...baseSettings,
      slmRegistry: nextRegistry,
      slmVisibility: {
        [seniSubject.id]: survivingSlms.map((s) => s.id),
      },
    };

    // Simulate reload + stale slm inside student grade record
    const staleGrades = [
      {
        studentId: "s1",
        detailedGrades: {
          [seniSubject.id]: {
            slm: [
              { id: initialSlms[0].id, name: "Unsur Rupa", scores: [75, 92] },
              { id: initialSlms[1].id, name: "Prinsip Rupa", scores: [88] },
            ],
            sts: null,
            sas: null,
          },
        },
        finalGrades: {},
      },
    ];

    const resolvedAfterReload = resolveSubjectObjectives({
      settings: nextSettings,
      subject: seniSubject,
      learningObjectives: nextLearningObjectives,
      predefinedCurriculum: samplePredefinedCurriculum,
      grades: staleGrades,
    });

    expect(resolvedAfterReload.slms).toHaveLength(1);
    expect(resolvedAfterReload.slms[0].tps.map((t) => t.text)).toEqual([
      "Mengidentifikasi unsur garis dan warna",
      "Membuat karya kolase bahan alam",
    ]);

    // Emptying all TPs in the remaining predefined SLM must stay empty (not resurrect predefined TPs)
    const emptySlmRegistry = buildUpdatedSlmRegistry(nextRegistry, 6, seniSubject.id, [
      { id: initialSlms[0].id, name: initialSlms[0].name },
    ]);
    const resolvedWhenEmptied = resolveSubjectObjectives({
      settings: { ...nextSettings, slmRegistry: emptySlmRegistry },
      subject: seniSubject,
      learningObjectives: { "Kelas 6": { [seniSubject.curriculumKey]: [] } },
      predefinedCurriculum: samplePredefinedCurriculum,
      grades: staleGrades,
    });

    expect(resolvedWhenEmptied.slms).toHaveLength(1);
    expect(resolvedWhenEmptied.slms[0].tps).toEqual([]);
    expect(resolvedWhenEmptied.flatObjectives).toEqual([]);
  });

  it("excludes deleted TPs in Print Rapor even if subject uses curriculumKey and stale non-manual descriptions exist", () => {
    const slmId = "slm_predefined_SENI_RUPA_0";
    const settings = {
      ...baseSettings,
      slmRegistry: {
        "Kelas 6": {
          [seniSubject.id]: [{ id: slmId, name: "Unsur Rupa" }],
        },
      },
      slmVisibility: {
        [seniSubject.id]: [slmId],
      },
    };
    const learningObjectives = {
      "Kelas 6": {
        [seniSubject.curriculumKey]: [
          { slmId, name: "Unsur Rupa", text: "Mengidentifikasi unsur garis dan warna", isEdited: false },
          { slmId, name: "Unsur Rupa", text: "Membuat karya kolase bahan alam", isEdited: true },
        ],
      },
    };

    const gradeDataWithStaleAutoDesc = {
      studentId: "s1",
      detailedGrades: {
        [seniSubject.id]: {
          slm: [{ id: slmId, name: "Unsur Rupa", scores: [78, 94] }],
          sts: null,
          sas: null,
          descriptions: {
            highest: "Budi menunjukkan penguasaan dalam menggambar ekspresif dengan teknik arsir.",
            lowest: "Budi perlu bimbingan dalam TP yang sudah dihapus.",
            manualHighest: false,
            manualLowest: false,
          },
        },
      },
    };

    const raporDesc = generateDescription(
      studentA,
      seniSubject,
      gradeDataWithStaleAutoDesc,
      learningObjectives,
      settings,
      samplePredefinedCurriculum
    );

    expect(raporDesc.highest).toBe("Budi menunjukkan penguasaan dalam membuat karya kolase bahan alam.");
    expect(raporDesc.lowest).toBe("Budi perlu bimbingan dalam mengidentifikasi unsur garis dan warna.");
    expect(raporDesc.highest).not.toContain("arsir");
    expect(raporDesc.lowest).not.toContain("dihapus");
  });

  it("preserves manually edited field in Print Rapor while still auto-updating unedited field", () => {
    const slmId = "slm_predefined_SENI_RUPA_0";
    const settings = {
      ...baseSettings,
      slmRegistry: {
        "Kelas 6": {
          [seniSubject.id]: [{ id: slmId, name: "Unsur Rupa" }],
        },
      },
      slmVisibility: {
        [seniSubject.id]: [slmId],
      },
    };
    const learningObjectives = {
      "Kelas 6": {
        [seniSubject.curriculumKey]: [
          { slmId, name: "Unsur Rupa", text: "Mengidentifikasi unsur garis dan warna", isEdited: false },
          { slmId, name: "Unsur Rupa", text: "Membuat karya kolase bahan alam", isEdited: true },
        ],
      },
    };

    const gradeDataWithManualHighest = {
      studentId: "s1",
      detailedGrades: {
        [seniSubject.id]: {
          slm: [{ id: slmId, name: "Unsur Rupa", scores: [78, 94] }],
          sts: null,
          sas: null,
          descriptions: {
            highest: "Catatan khusus guru untuk kelebihan Budi.",
            lowest: "Teks lama sebelum nilai diubah.",
            manualHighest: true,
            manualLowest: false,
          },
        },
      },
    };

    const raporDesc = generateDescription(
      studentA,
      seniSubject,
      gradeDataWithManualHighest,
      learningObjectives,
      settings,
      samplePredefinedCurriculum
    );

    expect(raporDesc.highest).toBe("Catatan khusus guru untuk kelebihan Budi.");
    expect(raporDesc.lowest).toBe("Budi perlu bimbingan dalam mengidentifikasi unsur garis dan warna.");
  });
});

describe("Automatic Capaian Kompetensi Synchronization", () => {
  beforeEach(() => {
    useStudentsStore.getState().initStudents([studentA]);
    useCurriculumStore.getState().setPredefinedCurriculum(samplePredefinedCurriculum);
    useCurriculumStore.getState().initLearningObjectives({
      "Kelas 6": {
        "Pendidikan Pancasila": [
          { slmId: "slm_predefined_PP_0", name: "Pancasila", text: "Memahami makna sila pertama", isEdited: false },
          { slmId: "slm_predefined_PP_0", name: "Pancasila", text: "Menerapkan nilai gotong royong", isEdited: false },
        ],
      },
    });
    useNilaiStore.getState().initGrades([
      {
        studentId: "s1",
        detailedGrades: {
          PP: {
            slm: [{ id: "slm_predefined_PP_0", name: "Pancasila", scores: [null, null] }],
            sts: null,
            sas: null,
          },
        },
        finalGrades: { PP: null },
      },
    ]);
  });

  it("fills merata+motivasi for 1 score or equal scores, highest/lowest for distinct scores, and updates on edit/qualitative/undo", () => {
    const calcContext = {
      settings: baseSettings,
      learningObjectives: useCurriculumStore.getState().learningObjectives,
      predefinedCurriculum: samplePredefinedCurriculum,
      subjects: [ppSubject],
      students: [studentA],
    };

    // 1. Enter single TP score -> merata + motivasi
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      85,
      "tp",
      "slm_predefined_PP_0",
      0,
      "Pancasila",
      calcContext
    );

    let ppGrade = useNilaiStore.getState().gradesByStudentId["s1"].detailedGrades?.PP;
    expect(ppGrade?.descriptions?.highest).toBe(
      "Budi menunjukkan penguasaan yang merata pada semua tujuan pembelajaran."
    );
    expect(ppGrade?.descriptions?.lowest).toBe(
      "Terus pertahankan prestasi dan semangat belajar."
    );

    // 2. Enter equal second TP score -> still merata + motivasi
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      85,
      "tp",
      "slm_predefined_PP_0",
      1,
      "Pancasila",
      calcContext
    );

    ppGrade = useNilaiStore.getState().gradesByStudentId["s1"].detailedGrades?.PP;
    expect(ppGrade?.descriptions?.highest).toBe(
      "Budi menunjukkan penguasaan yang merata pada semua tujuan pembelajaran."
    );
    expect(ppGrade?.descriptions?.lowest).toBe(
      "Terus pertahankan prestasi dan semangat belajar."
    );

    // 3. Change second TP score to higher value -> updates automatically to highest & lowest
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      96,
      "tp",
      "slm_predefined_PP_0",
      1,
      "Pancasila",
      calcContext
    );

    ppGrade = useNilaiStore.getState().gradesByStudentId["s1"].detailedGrades?.PP;
    expect(ppGrade?.descriptions?.highest).toBe(
      "Budi menunjukkan penguasaan dalam menerapkan nilai gotong royong."
    );
    expect(ppGrade?.descriptions?.lowest).toBe(
      "Budi perlu bimbingan dalam memahami makna sila pertama."
    );

    // 4. Support qualitative scores ("BB" < "SB") via qualitativeGradingMap
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      "SB",
      "tp",
      "slm_predefined_PP_0",
      0,
      "Pancasila",
      calcContext
    );
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      "BB",
      "tp",
      "slm_predefined_PP_0",
      1,
      "Pancasila",
      calcContext
    );

    ppGrade = useNilaiStore.getState().gradesByStudentId["s1"].detailedGrades?.PP;
    expect(ppGrade?.descriptions?.highest).toBe(
      "Budi menunjukkan penguasaan dalam memahami makna sila pertama."
    );
    expect(ppGrade?.descriptions?.lowest).toBe(
      "Budi perlu bimbingan dalam menerapkan nilai gotong royong."
    );

    // 5. Manual edit freezes only the edited side while allowing the unedited side to continue auto-updating
    useNilaiStore.getState().updateSingleDescription("s1", "PP", "highest", "Deskripsi manual guru.");
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      72,
      "tp",
      "slm_predefined_PP_0",
      0,
      "Pancasila",
      calcContext
    );
    useNilaiStore.getState().updateSingleGrade(
      "s1",
      "PP",
      95,
      "tp",
      "slm_predefined_PP_0",
      1,
      "Pancasila",
      calcContext
    );

    ppGrade = useNilaiStore.getState().gradesByStudentId["s1"].detailedGrades?.PP;
    expect(ppGrade?.descriptions?.highest).toBe("Deskripsi manual guru.");
    expect(ppGrade?.descriptions?.manualHighest).toBe(true);
    expect(ppGrade?.descriptions?.lowest).toBe(
      "Budi perlu bimbingan dalam memahami makna sila pertama."
    );
    expect(ppGrade?.descriptions?.manualLowest).toBe(false);

    // 6. forceAuto clears manual lock and regenerates both descriptions
    const editableGrade = JSON.parse(JSON.stringify(ppGrade));
    const changed = syncDetailedSubjectDescriptions({
      student: studentA,
      detailedGrade: editableGrade,
      objectivesForSubject: useCurriculumStore.getState().learningObjectives["Kelas 6"]["Pendidikan Pancasila"],
      settings: baseSettings,
      forceAuto: true,
    });
    expect(changed).toBe(true);
    expect(editableGrade?.descriptions?.manualHighest).toBe(false);
    expect(editableGrade?.descriptions?.highest).toBe(
      "Budi menunjukkan penguasaan dalam menerapkan nilai gotong royong."
    );
  });

  it("handles generateSubjectDescription cleanly when 0 TPs are graded", () => {
    const desc = generateSubjectDescription(
      studentA,
      { slm: [{ id: "slm_predefined_PP_0", scores: [null, null] }], sts: null, sas: null },
      useCurriculumStore.getState().learningObjectives["Kelas 6"]["Pendidikan Pancasila"],
      baseSettings
    );
    expect(desc).toEqual({ highest: "", lowest: "" });
  });
});
