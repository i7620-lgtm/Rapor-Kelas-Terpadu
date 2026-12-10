import { useState, useEffect, useRef, useMemo } from "react";
import { useCurriculumStore } from "../../stores/useCurriculumStore";
import { useSettingsStore } from "../../stores/useSettingsStore";
import { useNilaiStore } from "../../stores/useNilaiStore";
import { areDetailedGradesEqual, cloneDetailedGrade } from "../../stores/useNilaiHistoryStore";
import { buildUpdatedSlmRegistry } from "../../utils/slmResolver";
import { syncDetailedSubjectDescriptions } from "../../utils/nilaiHelpers";

export const useManageSlmLogic = (props) => {
  const {
    isOpen,
    onClose,
    onSave,
    subject,
    students,
    grades,
    learningObjectives,
    onUpdateLearningObjectives,
    onBulkUpdateGrades,
    allSlms,
    initialActiveIds,
    showToast,
    gradeNumber,
    predefinedCurriculum,
  } = props;

  const [localSlms, setLocalSlms] = useState([]);
  const [slmToDelete, setSlmToDelete] = useState<any | null>(null);
  const [isTpSelectionModalOpen, setIsTpSelectionModalOpen] = useState(false);
  const [slmForTpSelection, setSlmForTpSelection] = useState(null);
  const [isProcessingOcr, setIsProcessingOcr] = useState(false);
  const fileInputRef = useRef(null);

  const [isOfflineOcrModalOpen, setIsOfflineOcrModalOpen] = useState(false);
  const [offlineOcrImageSrc, setOfflineOcrImageSrc] = useState(null);
  const [offlineOcrDetectedLines, setOfflineOcrDetectedLines] = useState([]);
  const [offlineIsRunningOcr, setOfflineIsRunningOcr] = useState(false);

  const wasOpenRef = useRef(false);

  const handleApplyOfflineOcr = (judul, tpTexts) => {
    const newSlm = {
      id: `slm_ocr_local_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      name: judul,
      tps: tpTexts.map((text) => ({ text, isEdited: true, originalIndex: null })),
    };
    setLocalSlms((prev) => [...prev, newSlm]);
    showToast(
      `Materi "${judul}" berhasil ditambahkan lewat asisten gambar!`,
      "success"
    );
  };

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setSlmToDelete(null);
      setLocalSlms(
        (allSlms || []).map((slm: any) => ({
          ...slm,
          tps: Array.isArray(slm?.tps)
            ? slm.tps.map((tp: any, idx: number) => ({ ...tp, originalIndex: idx }))
            : [],
        }))
      );
    }
    wasOpenRef.current = Boolean(isOpen);
  }, [isOpen, allSlms, initialActiveIds]);

  const availableTPsForSelection = useMemo(() => {
    if (!predefinedCurriculum) return [];
    const curriculumKey = subject.curriculumKey || subject.fullName;
    return predefinedCurriculum[curriculumKey] || [];
  }, [predefinedCurriculum, subject]);

  const handleSlmNameChange = (slmId, newName) => {
    setLocalSlms((prev) =>
      prev.map((slm) => (slm.id === slmId ? { ...slm, name: newName } : slm))
    );
  };

  const handleTpTextChange = (slmId, tpIndex, newText) => {
    setLocalSlms((prev) =>
      prev.map((slm) => {
        if (slm.id === slmId) {
          const newTps = [...slm.tps];
          newTps[tpIndex] = {
            ...newTps[tpIndex],
            text: newText,
            isEdited: true,
          };
          return { ...slm, tps: newTps };
        }
        return slm;
      })
    );
  };

  const handleAddCustomSlm = () => {
    const newSlm = {
      id: `slm_custom_${Date.now()}`,
      name: "Lingkup Materi Baru",
      tps: [],
    };
    setLocalSlms((prev) => [...prev, newSlm]);
  };

  const handleDeleteSlm = (slmId) => {
    const targetSlm = localSlms.find((slm) => slm.id === slmId);
    if (targetSlm) {
      setSlmToDelete(targetSlm);
    }
  };

  const confirmDeleteSlm = () => {
    if (!slmToDelete) return;
    setLocalSlms((prev) => prev.filter((slm) => slm.id !== slmToDelete.id));
    setSlmToDelete(null);
  };

  const cancelDeleteSlm = () => {
    setSlmToDelete(null);
  };

  const handleAddManualTp = (slmId) => {
    setLocalSlms((prev) =>
      prev.map((slm) =>
        slm.id === slmId
          ? { ...slm, tps: [...slm.tps, { text: "", isEdited: true, originalIndex: null }] }
          : slm
      )
    );
  };

  const handleDeleteTp = (slmId, tpIndex) => {
    setLocalSlms((prev) =>
      prev.map((slm) => {
        if (slm.id === slmId) {
          const newTps = [...slm.tps];
          newTps.splice(tpIndex, 1);
          return { ...slm, tps: newTps };
        }
        return slm;
      })
    );
  };

  const handleOpenTpSelection = (slmId) => {
    setSlmForTpSelection(slmId);
    setIsTpSelectionModalOpen(true);
    const targetGrade = gradeNumber && gradeNumber >= 1 && gradeNumber <= 12 ? gradeNumber : 6;
    useCurriculumStore.getState().loadPredefinedCurriculum(targetGrade).catch(() => {});
  };

  const handleApplyTpSelection = (selectedTexts) => {
    if (!slmForTpSelection) return;
    setLocalSlms((prev) =>
      prev.map((slm) => {
        if (slm.id === slmForTpSelection) {
          const newTps = selectedTexts.map((text) => ({
            text,
            isEdited: true,
            originalIndex: null,
          }));
          return { ...slm, tps: [...slm.tps, ...newTps] };
        }
        return slm;
      })
    );
  };

  const handleOcrUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setIsProcessingOcr(true);
      const isOnline = navigator.onLine;

      let geminiSuccess = false;

      if (isOnline) {
        showToast(
          "Online terdeteksi. Memproses menggunakan Gemini Flash Lite (AI)...",
          "info"
        );
        try {
          const base64Data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(String(reader.result || "").split(",")[1]);
            reader.onerror = (error) => reject(error);
          });

          const response = await fetch("/api/ocr", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              imageBase64: base64Data,
              mimeType: file.type,
            }),
          });

          if (response.ok) {
            const data = await response.json();
            if (
              data.result &&
              Array.isArray(data.result) &&
              data.result.length > 0
            ) {
              const newSlms = data.result
                .map((slm) => ({
                  id: `slm_ocr_ai_${Date.now()}_${Math.random()
                    .toString(36)
                    .substring(2, 9)}`,
                  name: slm.name || "Hasil AI",
                  tps: (slm.tps || []).map((t) => ({
                    text: t,
                    isEdited: true,
                    originalIndex: null,
                  })),
                }))
                .filter((slm) => slm.tps.length > 0);

              if (newSlms.length > 0) {
                setLocalSlms((prev) => [...prev, ...newSlms]);
                const totalTps = newSlms.reduce(
                  (acc, curr) => acc + curr.tps.length,
                  0
                );
                const friendlyModel = data.modelUsed
                  ? data.modelUsed.replace("gemini-3.1-", "").replace("-preview", "")
                  : "Gemini";
                showToast(
                  `AI (${friendlyModel}) berhasil menemukan ${newSlms.length} Lingkup Materi dan ${totalTps} TP.`,
                  "success"
                );
                geminiSuccess = true;
              }
            }
          } else {
            console.warn(
              "Gemini OCR failed or quota exceeded",
              await response.text()
            );
          }
        } catch (aiErr) {
          console.warn("Gemini OCR request failed:", aiErr);
        }
      }

      if (!geminiSuccess) {
        if (isOnline) {
          showToast(
            "Gemini AI gagal atau kuota habis. Membuka Asisten Input Gambar Offline...",
            "warning"
          );
        } else {
          showToast(
            "Offline terdeteksi. Membuka Asisten Input Gambar Offline...",
            "info"
          );
        }

        const fileUrl = URL.createObjectURL(file);
        setOfflineOcrImageSrc((prev: string | null) => {
          if (prev && prev.startsWith("blob:")) {
            URL.revokeObjectURL(prev);
          }
          return fileUrl;
        });
        setOfflineOcrDetectedLines([]);
        setOfflineIsRunningOcr(false);
        setIsOfflineOcrModalOpen(true);
      }
    } catch (err) {
      console.error(err);
      showToast("Gagal memproses gambar. Pastikan file valid.", "error");
    } finally {
      setIsProcessingOcr(false);
      e.target.value = "";
    }
  };

  const handleSaveChanges = () => {
    const resolvedGradeNumber = gradeNumber || 6;
    const gradeKey = `Kelas ${resolvedGradeNumber}`;
    const curriculumKey = subject.curriculumKey || subject.fullName;

    const allTpsForSubject = localSlms.flatMap((slm) =>
      slm.tps.map((tp) => ({
        slmId: slm.id,
        name: slm.name,
        text: tp.text,
        isEdited: Boolean(tp.isEdited),
      }))
    );
    const newLearningObjectives = {
      ...(learningObjectives || {}),
      [gradeKey]: {
        ...((learningObjectives && learningObjectives[gradeKey]) || {}),
        [curriculumKey]: allTpsForSubject,
      },
    };
    onUpdateLearningObjectives(newLearningObjectives);

    const nextActiveIds = localSlms.map((slm) => slm.id);
    const settingsStore = useSettingsStore.getState();
    const currentSettings = settingsStore.settings || onSave?.settings || {};
    const nextSlmRegistry = buildUpdatedSlmRegistry(
      currentSettings.slmRegistry,
      resolvedGradeNumber,
      subject.id,
      localSlms
    );

    // Remap TP weights according to surviving originalIndex values so deleted TPs/SLMs don't shift weights
    const currentCalc = currentSettings.gradeCalculation?.[subject.id];
    let nextGradeCalculation = currentSettings.gradeCalculation;
    if (currentCalc?.weights?.TP && typeof currentCalc.weights.TP === "object") {
      const prevTpWeights = currentCalc.weights.TP;
      const nextTpWeights: Record<string, Array<number | null>> = {};
      localSlms.forEach((localSlm) => {
        const oldW = prevTpWeights[localSlm.id];
        if (Array.isArray(oldW)) {
          nextTpWeights[localSlm.id] = localSlm.tps.map((tp: any) =>
            tp.originalIndex !== null && tp.originalIndex !== undefined
              ? (oldW[tp.originalIndex] ?? null)
              : null
          );
        }
      });
      nextGradeCalculation = {
        ...(currentSettings.gradeCalculation || {}),
        [subject.id]: {
          ...currentCalc,
          weights: {
            ...currentCalc.weights,
            TP: nextTpWeights,
          },
        },
      };
    }

    settingsStore.setSettings((prev: any) => ({
      ...(prev || {}),
      slmRegistry: buildUpdatedSlmRegistry(
        prev?.slmRegistry,
        resolvedGradeNumber,
        subject.id,
        localSlms
      ),
      slmVisibility: {
        ...(prev?.slmVisibility || {}),
        [subject.id]: nextActiveIds,
      },
      ...(nextGradeCalculation ? { gradeCalculation: nextGradeCalculation } : {}),
    }));

    const effectiveSettingsForSync = {
      ...currentSettings,
      slmRegistry: nextSlmRegistry,
      slmVisibility: {
        ...(currentSettings.slmVisibility || {}),
        [subject.id]: nextActiveIds,
      },
      ...(nextGradeCalculation ? { gradeCalculation: nextGradeCalculation } : {}),
    };

    const storeGrades = useNilaiStore.getState().grades;
    const allGradesSource = Array.isArray(storeGrades) && storeGrades.length > 0 ? storeGrades : (grades || []);
    const studentMap = new Map<string, any>();
    (students || []).forEach((s: any) => {
      if (s?.id) studentMap.set(String(s.id), s);
    });
    allGradesSource.forEach((g: any) => {
      if (g?.studentId && !studentMap.has(String(g.studentId))) {
        studentMap.set(String(g.studentId), { id: g.studentId, namaLengkap: "" });
      }
    });

    const updates: any[] = [];
    const localSlmIds = new Set(nextActiveIds);

    studentMap.forEach((student, studentId) => {
      const studentGrade =
        allGradesSource.find((g: any) => String(g.studentId) === String(studentId)) ||
        (grades || []).find((g: any) => String(g.studentId) === String(studentId));
      const beforeRaw = studentGrade?.detailedGrades?.[subject.id];
      if (!beforeRaw && localSlms.length === 0) return;

      const detailedGrade = cloneDetailedGrade(beforeRaw) || {
        slm: [],
        sts: null,
        sas: null,
      };
      if (!Array.isArray(detailedGrade.slm)) detailedGrade.slm = [];

      const existingSlmMap = new Map<string, any>();
      detailedGrade.slm.forEach((s: any) => {
        if (s?.id) existingSlmMap.set(s.id, s);
      });

      const nextSlmList = localSlms.map((localSlm) => {
        const gradeSlm = existingSlmMap.get(localSlm.id);
        const oldScores = Array.isArray(gradeSlm?.scores) ? gradeSlm.scores : [];
        const remappedScores = localSlm.tps.map((tp: any) =>
          tp.originalIndex !== null && tp.originalIndex !== undefined
            ? (oldScores[tp.originalIndex] ?? null)
            : null
        );
        return {
          id: localSlm.id,
          name: localSlm.name,
          scores: remappedScores,
        };
      });

      // Preserve order of surviving SLMs only; any deleted SLM is stripped
      detailedGrade.slm = nextSlmList.filter((s) => localSlmIds.has(s.id));

      syncDetailedSubjectDescriptions({
        student,
        detailedGrade,
        objectivesForSubject: allTpsForSubject,
        settings: effectiveSettingsForSync,
        activeSlmIds: nextActiveIds,
      });

      if (!areDetailedGradesEqual(beforeRaw, detailedGrade)) {
        updates.push({
          studentId,
          subjectId: subject.id,
          newDetailedGrade: detailedGrade,
        });
      }
    });

    if (updates.length > 0) {
      if (props.onBulkUpdateGrades) {
        onBulkUpdateGrades(updates);
      } else {
        useNilaiStore.getState().bulkUpdateGrades(
          updates,
          effectiveSettingsForSync,
          newLearningObjectives,
          predefinedCurriculum,
          settingsStore.subjects || [],
          students
        );
      }
    }

    onSave?.onSaveSlmSettings?.(nextActiveIds);
    showToast?.("Perubahan pada SLM & TP berhasil disimpan.", "success");
    onClose();
  };

  return {
    localSlms,
    isTpSelectionModalOpen,
    setIsTpSelectionModalOpen,
    isProcessingOcr,
    fileInputRef,
    isOfflineOcrModalOpen,
    setIsOfflineOcrModalOpen,
    offlineOcrImageSrc,
    setOfflineOcrImageSrc,
    offlineOcrDetectedLines,
    offlineIsRunningOcr,
    availableTPsForSelection,
    handleApplyOfflineOcr,
    handleSlmNameChange,
    handleTpTextChange,
    handleAddCustomSlm,
    handleDeleteSlm,
    slmToDelete,
    confirmDeleteSlm,
    cancelDeleteSlm,
    handleAddManualTp,
    handleDeleteTp,
    handleOpenTpSelection,
    handleApplyTpSelection,
    handleOcrUpload,
    handleSaveChanges,
    setIsProcessingOcr
  };
};
 
