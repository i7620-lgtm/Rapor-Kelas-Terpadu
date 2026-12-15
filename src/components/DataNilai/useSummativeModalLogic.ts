import { useSummativeModalActionsLogic } from "./useSummativeModalActionsLogic";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useGridSelection } from "../../hooks/useGridSelection";
import { isBlockedByTopmostOverlay } from "../../utils/keyboardNavigation";
import { cloneDetailedGrade } from "../../stores/useNilaiHistoryStore";
import { useSettingsStore } from "../../stores/useSettingsStore";
import {
  getNumericValue,
  getQualitativeCode,
  generateSubjectDescription,
  syncDetailedSubjectDescriptions,
} from "../../utils/nilaiHelpers";
import {
  buildUpdatedSlmRegistry,
  flattenSlmsToObjectives,
  getObjectivesForSubjectFromStore,
  getPredefinedSlmsForSubject,
  getRegisteredSlmsForSubject,
  resolveSubjectSlms,
} from "../../utils/slmResolver";

const cloneGradesMap = (gradesMap: Record<string, any>): Record<string, any> => {
  const copy: Record<string, any> = {};
  for (const studentId of Object.keys(gradesMap || {})) {
    copy[studentId] = cloneDetailedGrade(gradesMap[studentId]);
  }
  return copy;
};

const cloneWeightsConfig = (weights: any): any => {
  const nextTp: Record<string, (number | null)[]> = {};
  if (weights?.TP) {
    for (const key of Object.keys(weights.TP)) {
      const arr = weights.TP[key];
      nextTp[key] = Array.isArray(arr) ? [...arr] : [];
    }
  }
  return {
    ...(weights || {}),
    TP: nextTp,
  };
};

export const useSummativeModalLogic = (props: any) => {
  const {
    isOpen,
    onClose,
    modalData,
    students,
    grades,
    subject,
    objectives,
    onUpdateObjectives,
    onBulkUpdateGrades,
    gradeNumber,
    settings,
    onUpdateGradeCalculation,
    showToast,
    predefinedCurriculum,
  } = props;

  const { type = "", item = null } = modalData || {};
  const isSLM = type === "slm";

  const calculationConfig = useMemo(
    () => settings?.gradeCalculation?.[subject?.id] || { method: "rata-rata" },
    [settings?.gradeCalculation, subject?.id],
  );

  const isWeighting = calculationConfig.method === "pembobotan";
  const weights = useMemo(
    () => calculationConfig.weights || {},
    [calculationConfig],
  );
  const { qualitativeGradingMap = {} } = settings || {};

  const resolvedGradeNumber = gradeNumber || 6;

  const objectivesForSubject = useMemo(
    () => getObjectivesForSubjectFromStore(objectives, resolvedGradeNumber, subject),
    [objectives, resolvedGradeNumber, subject],
  );

  const predefinedSlms = useMemo(
    () => getPredefinedSlmsForSubject(predefinedCurriculum, subject),
    [predefinedCurriculum, subject],
  );

  const registeredSlms = useMemo(
    () => getRegisteredSlmsForSubject(settings, resolvedGradeNumber, subject?.id),
    [settings, resolvedGradeNumber, subject?.id],
  );

  const allSlms = useMemo(
    () =>
      resolveSubjectSlms({
        predefinedSlms,
        subjectId: subject?.id,
        objectivesForSubject,
        registeredSlms,
        grades,
      }),
    [predefinedSlms, subject?.id, objectivesForSubject, registeredSlms, grades],
  );

  const [slmName, setSlmName] = useState(isSLM ? item?.name || "" : "");
  const [localObjectives, setLocalObjectives] = useState<any[]>([]);
  const [isTpSelectionModalOpen, setIsTpSelectionModalOpen] = useState(false);
  const [localGrades, setLocalGrades] = useState<Record<string, any>>({});
  const [activeInput, setActiveInput] = useState<Record<string, any>>({});

  const buildMergedSlms = useCallback(
    (nextLocalObjectives = localObjectives, nextSlmName = slmName) => {
      if (!isSLM || !item?.id) return allSlms;
      const mappedTps = (nextLocalObjectives || []).map((tp) => ({
        text: tp.text,
        isEdited: Boolean(tp.isEdited),
      }));
      const existsInAll = allSlms.some((s) => s.id === item.id);
      if (existsInAll) {
        return allSlms.map((s) =>
          s.id === item.id
            ? { ...s, name: nextSlmName || s.name, tps: mappedTps }
            : s,
        );
      }
      return [
        ...allSlms,
        { id: item.id, name: nextSlmName || item.name || "Lingkup Materi", tps: mappedTps },
      ];
    },
    [isSLM, item, allSlms, localObjectives, slmName],
  );

  const currentObjectives = useMemo(
    () => flattenSlmsToObjectives(buildMergedSlms()),
    [buildMergedSlms],
  );

  const activeSlmIds = useMemo(() => {
    const savedVisibility = settings?.slmVisibility?.[subject?.id];
    const allIds = allSlms.map((s) => s.id);
    if (Array.isArray(savedVisibility)) {
      return savedVisibility.filter((id) => allIds.includes(id));
    }
    return allIds;
  }, [settings?.slmVisibility, subject?.id, allSlms]);

  const studentByIdMap = useMemo(() => {
    const map = new Map<string, any>();
    (students || []).forEach((s: any) => {
      if (s?.id) map.set(String(s.id), s);
    });
    return map;
  }, [students]);

  const relevantStudents = useMemo(() => {
    const curriculumKey = subject?.curriculumKey || subject?.fullName || "";
    if (
      subject?.id === "PAKTTMYME" ||
      curriculumKey.toLowerCase().includes("kepercayaan terhadap tuhan")
    ) {
      return (students || []).filter(
        (s: any) =>
          String(s.agama || "")
            .trim()
            .toLowerCase() === "kepercayaan",
      );
    }
    if (curriculumKey.toLowerCase().startsWith("pendidikan agama")) {
      const religionMatch = curriculumKey.match(/\(([^)]+)\)/);
      if (religionMatch) {
        const religion = religionMatch[1].trim().toLowerCase();
        return (students || []).filter(
          (s: any) => String(s.agama || "").toLowerCase() === religion,
        );
      }
    }
    return students || [];
  }, [students, subject]);

  const onGridPasteRef = useRef<((e: ClipboardEvent, anchor: { r: number; c: number }) => void) | null>(null);

  const {
    getSelectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell
  } = useGridSelection({
    rowsCount: relevantStudents.length,
    colsCount: isSLM ? localObjectives.length * 2 : 2,
    minColIndex: -2,
    containerClass: "nilai-table-container",
    onGridPaste: (e, anchor) => onGridPasteRef.current?.(e, anchor),
    onDeleteSelection: (bounds) => {
      let updatedCount = 0;
      const touchedStudentIds = new Set<string>();
      setLocalGrades((prevGrades) => {
        const newGrades = cloneGradesMap(prevGrades);
        for (let r = bounds.minR; r <= bounds.maxR; r++) {
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            if (r >= 0 && c >= 0) {
              const student = relevantStudents[r];
              if (student) {
                const studentGrade = newGrades[student.id];
                if (studentGrade) {
                  if (isSLM) {
                    const slm = studentGrade.slm?.find((s: any) => s.id === item.id);
                    const tpIndex = Math.floor(c / 2);
                    if (slm && slm.scores && tpIndex < slm.scores.length) {
                      if (slm.scores[tpIndex] !== null) {
                        slm.scores[tpIndex] = null;
                        updatedCount++;
                        touchedStudentIds.add(student.id);
                      }
                    }
                  } else {
                    if (studentGrade[type] !== null) {
                      studentGrade[type] = null;
                      updatedCount++;
                      touchedStudentIds.add(student.id);
                    }
                  }
                }
              }
            }
          }
        }
        touchedStudentIds.forEach((sid) => {
          const student = studentByIdMap.get(String(sid));
          if (student && newGrades[sid]) {
            syncDetailedSubjectDescriptions({
              student,
              detailedGrade: newGrades[sid],
              objectivesForSubject: currentObjectives,
              settings,
              activeSlmIds,
            });
          }
        });
        return newGrades;
      });

      setActiveInput((prev) => {
        const newState = { ...prev };
        for (let r = bounds.minR; r <= bounds.maxR; r++) {
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            if (r >= 0 && c >= 0) {
              const student = relevantStudents[r];
              if (student) {
                if (isSLM) {
                  const tpIndex = Math.floor(c / 2);
                  const key = `${student.id}_slm_${item.id}_tp_${tpIndex}`;
                  delete newState[key];
                } else {
                  const key = `${student.id}_${type}`;
                  delete newState[key];
                }
              }
            }
          }
        }
        return newState;
      });

      if (updatedCount > 0 && showToast) {
        showToast(`${updatedCount} nilai berhasil dihapus.`, "success");
      }
    }
  });

  useEffect(() => {
    const handleCopyGlobal = (e: ClipboardEvent) => {
      const bounds = getSelectionBounds();
      if (!bounds) return;

      if (bounds.minR === bounds.maxR && bounds.minC === bounds.maxC) {
        if (
          document.activeElement &&
          (document.activeElement.tagName === "INPUT" ||
            document.activeElement.tagName === "TEXTAREA" ||
            document.activeElement.tagName === "SELECT")
        ) {
          return;
        }
      }

      const activeContainers = Array.from(
        document.querySelectorAll(".nilai-table-container"),
      ).filter((el) => !isBlockedByTopmostOverlay(el));
      if (activeContainers.length === 0) return;

      const isGridActive =
        document.activeElement?.tagName === "BODY" ||
        activeContainers.some((el) => el.contains(document.activeElement));
      if (!isGridActive) return;

      let tsv = "";
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        if (r < 0 || r >= relevantStudents.length) continue;
        const rowData: Array<string | number> = [];
        const student = relevantStudents[r];
        if (student) {
          const studentGrade = localGrades[student.id] || {};
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            if (c < 0) continue;
            if (isSLM) {
              const tpIndex = Math.floor(c / 2);
              const isKualitatif = (c % 2 !== 0);
              const slmData = studentGrade?.slm?.find((s: any) => s.id === item.id);
              const scoreVal = slmData?.scores?.[tpIndex] ?? null;
              if (isKualitatif) {
                const qualCode = getQualitativeCode(scoreVal, settings.predikats);
                rowData.push(qualCode ?? "");
              } else {
                const numericVal = getNumericValue(scoreVal, qualitativeGradingMap) ?? "";
                rowData.push(numericVal);
              }
            } else {
              if (c === 1) {
                const qualCode = getQualitativeCode(studentGrade[type], settings.predikats);
                rowData.push(qualCode ?? "");
              } else if (c === 0) {
                const numericVal = getNumericValue(studentGrade[type], qualitativeGradingMap) ?? "";
                rowData.push(numericVal);
              }
            }
          }
        }
        tsv += rowData.join("\t") + "\n";
      }

      if (tsv) {
        e.preventDefault();
        e.clipboardData?.setData("text/plain", tsv.trimEnd());
        if (showToast) {
          showToast("Berhasil disalin ke clipboard", "success");
        }
      }
    };

    document.addEventListener("copy", handleCopyGlobal);
    return () => document.removeEventListener("copy", handleCopyGlobal);
  }, [getSelectionBounds, relevantStudents, localGrades, isSLM, item?.id, settings.predikats, qualitativeGradingMap, type, showToast]);

  useEffect(() => {
    if (isOpen && subject?.id) {
      const initialLocalGrades: Record<string, any> = {};
      (students || []).forEach((student: any) => {
        const studentGrade = (grades || []).find((g: any) => g.studentId === student.id);
        initialLocalGrades[student.id] = cloneDetailedGrade(
          studentGrade?.detailedGrades?.[subject.id],
        ) || { slm: [], sts: null, sas: null };
      });
      setLocalGrades(initialLocalGrades);
      setActiveInput({});
      setSlmName(isSLM ? item?.name || "" : "");

      if (isSLM && item) {
        const matchedSlm = allSlms.find((s) => s.id === item.id);
        const sourceTps = Array.isArray(item.tps)
          ? item.tps
          : Array.isArray(matchedSlm?.tps)
            ? matchedSlm.tps
            : objectivesForSubject.filter((obj: any) => obj.slmId === item.id);
        const initialTps = sourceTps.map((obj: any, index: number) => ({
          id: `tp_${index}_${item.id}`,
          text: obj.text || "",
          isEdited: Boolean(obj.isEdited),
        }));
        setLocalObjectives(initialTps);
      } else {
        setLocalObjectives([]);
      }
    }
  }, [isOpen, item, allSlms, objectivesForSubject, isSLM, students, grades, subject?.id]);

  const handleSave = () => {
    let finalObjectivesForSubject = currentObjectives;
    let effectiveSettings = settings;
    let finalActiveSlmIds = activeSlmIds;

    if (isSLM && item) {
      const gradeKey = `Kelas ${resolvedGradeNumber}`;
      const curriculumKey = subject.curriculumKey || subject.fullName;
      const mergedSlms = buildMergedSlms();
      finalObjectivesForSubject = flattenSlmsToObjectives(mergedSlms);

      const newObjectivesObject = {
        ...(objectives || {}),
        [gradeKey]: {
          ...((objectives && objectives[gradeKey]) || {}),
          [curriculumKey]: finalObjectivesForSubject,
        },
      };
      onUpdateObjectives?.(newObjectivesObject);

      const mergedIds = mergedSlms.map((s) => s.id);
      const settingsStore = useSettingsStore.getState();
      const currentSettings = settingsStore.settings || settings || {};
      const existingVis = Array.isArray(currentSettings.slmVisibility?.[subject.id])
        ? currentSettings.slmVisibility[subject.id].filter((id: string) => mergedIds.includes(id))
        : mergedIds;
      finalActiveSlmIds = existingVis.includes(item.id)
        ? existingVis
        : [...existingVis, item.id];

      const nextSlmRegistry = buildUpdatedSlmRegistry(
        currentSettings.slmRegistry,
        resolvedGradeNumber,
        subject.id,
        mergedSlms
      );

      settingsStore.setSettings((prev: any) => ({
        ...(prev || {}),
        slmRegistry: buildUpdatedSlmRegistry(
          prev?.slmRegistry,
          resolvedGradeNumber,
          subject.id,
          mergedSlms
        ),
        slmVisibility: {
          ...(prev?.slmVisibility || {}),
          [subject.id]: finalActiveSlmIds,
        },
      }));

      effectiveSettings = {
        ...currentSettings,
        slmRegistry: nextSlmRegistry,
        slmVisibility: {
          ...(currentSettings.slmVisibility || {}),
          [subject.id]: finalActiveSlmIds,
        },
      };
    }

    const gradesToUpdate = cloneGradesMap(localGrades);

    if (isSLM && item) {
      Object.entries(gradesToUpdate).forEach(([studentId, studentGrade]: [string, any]) => {
        if (!studentGrade) return;
        const slm = studentGrade.slm?.find((s: any) => s.id === item.id);
        if (slm) {
          slm.name = slmName;
        }
        const student = studentByIdMap.get(String(studentId)) || { id: studentId, namaLengkap: "" };
        syncDetailedSubjectDescriptions({
          student,
          detailedGrade: studentGrade,
          objectivesForSubject: finalObjectivesForSubject,
          settings: effectiveSettings,
          activeSlmIds: finalActiveSlmIds,
        });
      });
    }

    const updates = Object.entries(gradesToUpdate).map(
      ([studentId, newDetailedGrade]) => ({
        studentId,
        subjectId: subject.id,
        newDetailedGrade,
      }),
    );
    onBulkUpdateGrades?.(updates);

    onClose();
  };

  const handleLocalGradeChange = useCallback(
    (studentId: string, value: any, inputType: string, tpIndex: number | null = null) => {
      const key = `${studentId}_${isSLM ? `slm_${item.id}_tp_${tpIndex}` : type}`;

      setLocalGrades((prevGrades) => {
        const newGrades = { ...prevGrades };
        const studentGrade = cloneDetailedGrade(newGrades[studentId]) || {
          slm: [],
          sts: null,
          sas: null,
        };

        let finalValue: number | string | null = value;

        if (inputType === "qnt") {
          const parsed = value === "" ? null : parseInt(value, 10);
          if (
            value !== "" &&
            (parsed === null || isNaN(parsed) || parsed < 0 || parsed > 100)
          ) {
            return prevGrades;
          }
          finalValue = parsed;
        } else if (inputType === "ql") {
          finalValue = value === "" ? null : value;
        }

        if (isSLM && tpIndex !== null) {
          if (!Array.isArray(studentGrade.slm)) studentGrade.slm = [];
          let slm = studentGrade.slm?.find((s: any) => s.id === item.id);
          if (!slm) {
            slm = {
              id: item.id,
              name: slmName,
              scores: Array(localObjectives.length).fill(null),
            };
            studentGrade.slm.push(slm);
          }
          while (slm.scores.length < localObjectives.length) {
            slm.scores.push(null);
          }
          slm.scores[tpIndex] = finalValue;
        } else {
          studentGrade[type] = finalValue;
        }

        const student = studentByIdMap.get(String(studentId)) || { id: studentId, namaLengkap: "" };
        syncDetailedSubjectDescriptions({
          student,
          detailedGrade: studentGrade,
          objectivesForSubject: currentObjectives,
          settings,
          activeSlmIds,
        });

        newGrades[studentId] = studentGrade;
        return newGrades;
      });

      if (value !== "" && value !== null) {
        setActiveInput((prev) => ({ ...prev, [key]: inputType }));
      } else {
        setActiveInput((prev) => {
          const newState = { ...prev };
          delete newState[key];
          return newState;
        });
      }
    },
    [isSLM, item, slmName, localObjectives.length, type, studentByIdMap, currentObjectives, settings, activeSlmIds],
  );

  const handleLocalDescriptionChange = useCallback(
    (studentId: string, descType: "highest" | "lowest", value: string) => {
      setLocalGrades((prevGrades) => {
        const newGrades = { ...prevGrades };
        const studentGrade = cloneDetailedGrade(newGrades[studentId]) || {
          slm: [],
          sts: null,
          sas: null,
        };
        const student = studentByIdMap.get(String(studentId)) || { id: studentId, namaLengkap: "" };
        const generated = generateSubjectDescription(
          student,
          studentGrade,
          currentObjectives,
          settings,
          activeSlmIds,
        );

        const descField = "descriptions";
        if (!studentGrade[descField] || typeof studentGrade[descField] !== "object") {
          studentGrade[descField] = {
            highest: generated.highest,
            lowest: generated.lowest,
            manualHighest: false,
            manualLowest: false,
          };
        } else {
          if (
            descType !== "highest" &&
            !studentGrade[descField].manualHighest &&
            (!studentGrade[descField].highest || !studentGrade[descField].highest.trim())
          ) {
            studentGrade[descField].highest = generated.highest;
          }
          if (
            descType !== "lowest" &&
            !studentGrade[descField].manualLowest &&
            (!studentGrade[descField].lowest || !studentGrade[descField].lowest.trim())
          ) {
            studentGrade[descField].lowest = generated.lowest;
          }
        }

        studentGrade[descField][descType] = value;
        if (descType === "highest") {
          studentGrade[descField].manualHighest = true;
        } else {
          studentGrade[descField].manualLowest = true;
        }
        newGrades[studentId] = studentGrade;
        return newGrades;
      });
    },
    [studentByIdMap, currentObjectives, settings, activeSlmIds],
  );

  const { handleBulkGenerateDescriptions, handlePaste } = useSummativeModalActionsLogic({
    relevantStudents,
    subject,
    settings,
    localObjectives,
    currentObjectives,
    activeSlmIds,
    setLocalGrades,
    showToast,
    isSLM,
    item,
    slmName,
    type,
  });

  const getSelectionBoundsRef = useRef(getSelectionBounds);
  getSelectionBoundsRef.current = getSelectionBounds;

  const getHasMultiCellSelection = useCallback(() => {
    const b = getSelectionBoundsRef.current?.();
    return Boolean(b && (b.maxR > b.minR || b.maxC > b.minC));
  }, []);

  onGridPasteRef.current = (e, anchor) => {
    const student = relevantStudents[anchor.r];
    if (!student) return;
    const tpIdx = isSLM ? Math.floor(Math.max(0, anchor.c) / 2) : null;
    handlePaste(e, student.id, tpIdx);
  };

  const handleWeightChange = (
    weightType: string,
    value: string,
    slmId: string | null = null,
    tpIndex: number | null = null,
  ) => {
    const numValue = value === "" ? null : parseInt(value, 10);
    if (value !== "" && (numValue === null || isNaN(numValue) || numValue < 0 || numValue > 100))
      return;

    const newWeights = cloneWeightsConfig(weights);

    if (weightType === "TP" && slmId !== null && tpIndex !== null) {
      if (!newWeights.TP) newWeights.TP = {};
      if (!newWeights.TP[slmId]) newWeights.TP[slmId] = [];
      newWeights.TP[slmId][tpIndex] = numValue;
    } else if (weightType === "STS" || weightType === "SAS") {
      newWeights[weightType] = numValue;
    }

    onUpdateGradeCalculation(subject.id, {
      ...calculationConfig,
      weights: newWeights,
    });
  };

  const handleAddManualTp = () => {
    setLocalObjectives((prev) => [
      ...prev,
      { id: `manual_${Date.now()}`, text: "", isEdited: true },
    ]);
  };

  const handleUpdateTpText = (id: string, text: string) => {
    setLocalObjectives((prev) =>
      prev.map((tp) => (tp.id === id ? { ...tp, text, isEdited: true } : tp)),
    );
  };

  const handleDeleteTp = (id: string, index: number) => {
    const nextLocalObjectives = localObjectives.filter((tp) => tp.id !== id);
    const nextObjectivesForSubject = flattenSlmsToObjectives(
      buildMergedSlms(nextLocalObjectives, slmName)
    );
    setLocalObjectives(nextLocalObjectives);
    setLocalGrades((prev) => {
      const newGrades = cloneGradesMap(prev);
      for (const studentId in newGrades) {
        const slm = newGrades[studentId]?.slm?.find((s: any) => s.id === item.id);
        if (slm && slm.scores?.length > index) {
          slm.scores.splice(index, 1);
        }
        const student = studentByIdMap.get(String(studentId)) || { id: studentId, namaLengkap: "" };
        if (newGrades[studentId]) {
          syncDetailedSubjectDescriptions({
            student,
            detailedGrade: newGrades[studentId],
            objectivesForSubject: nextObjectivesForSubject,
            settings,
            activeSlmIds,
          });
        }
      }
      return newGrades;
    });

    if (isWeighting) {
      const newWeights = cloneWeightsConfig(weights);
      if (newWeights.TP && newWeights.TP[item.id]) {
        newWeights.TP[item.id].splice(index, 1);
        onUpdateGradeCalculation(subject.id, {
          ...calculationConfig,
          weights: newWeights,
        });
      }
    }
  };

  const headerRowSpan =
    isSLM && localObjectives.length > 0 && isWeighting ? 3 : 2;

  const handleTpSelectionModalClose = (selectedTps: any[]) => {
    setIsTpSelectionModalOpen(false);
    if (selectedTps && selectedTps.length > 0) {
      const timestamp = Date.now();
      setLocalObjectives((prev) => {
        const newTps = selectedTps
          .map((tp, idx) => {
            const text = typeof tp === "string" ? tp : tp?.text || "";
            return {
              id: `tp_selected_${timestamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
              text,
              isEdited: typeof tp === "string" ? true : Boolean(tp?.isEdited),
            };
          })
          .filter((tp) => tp.text.trim() !== "");
        return [...prev, ...newTps];
      });
    }
  };

  const availableTPsForSelection = useMemo(() => {
    if (!predefinedCurriculum) return [];
    const curriculumKey = subject?.curriculumKey || subject?.fullName || "";
    return predefinedCurriculum[curriculumKey] || [];
  }, [predefinedCurriculum, subject]);

  return {
    isSLM,
    type,
    item,
    calculationConfig,
    isWeighting,
    weights,
    qualitativeGradingMap,
    objectivesForSubject,
    currentObjectives,
    slmName,
    setSlmName,
    localObjectives,
    setLocalObjectives,
    isTpSelectionModalOpen,
    setIsTpSelectionModalOpen,
    localGrades,
    setLocalGrades,
    activeInput,
    setActiveInput,
    relevantStudents,
    getSelectionBounds,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleSave,
    handleLocalGradeChange,
    handleLocalDescriptionChange,
    handleBulkGenerateDescriptions,
    handlePaste,
    getHasMultiCellSelection,
    handleWeightChange,
    handleAddManualTp,
    handleUpdateTpText,
    handleDeleteTp,
    headerRowSpan,
    handleTpSelectionModalClose,
    predefinedCurriculum,
    availableTPsForSelection,
    gradeNumber
  };
};
