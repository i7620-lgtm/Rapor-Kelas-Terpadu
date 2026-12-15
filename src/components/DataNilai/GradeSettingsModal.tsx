import React, { useState, useMemo, useEffect } from "react";
import { QualitativeGradingTable } from "./QualitativeGradingTable";
import { computeQualitativeGradingMap } from "../../utils/nilaiHelpers";
import { AppModalShell } from "../ui/AppModalShell";

export interface GradeSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: any;
  settings: any;
  onUpdatePredikats: (predikats: any) => void;
  onUpdateGradeCalculation: (subjectId: string, config: any) => void;
  onUpdateDisplayMode?: (mode: string) => void;
}

const DISPLAY_MODE_LABELS: Record<string, string> = {
  "kuantitatif saja": "1. Tampilan Tabel Kuantitatif (Default)",
  "kualitatif saja": "2. Tampilan Tabel Kualitatif",
  "kuantitatif & kualitatif": "3. Tampilan Kartu (Nilai Kuantitatif dan Kualitatif)",
};

export const GradeSettingsModal: React.FC<GradeSettingsModalProps> = ({
  isOpen,
  onClose,
  subject,
  settings,
  onUpdatePredikats,
  onUpdateGradeCalculation,
  onUpdateDisplayMode,
}) => {
  const defaultPredikats = settings?.predikats || { a: "90", b: "80", c: "70", d: "0" };
  const [localPredikats, setLocalPredikats] = useState(defaultPredikats);
  const calculationConfig = useMemo(
    () => settings?.gradeCalculation?.[subject?.id] || { method: "rata-rata" },
    [settings?.gradeCalculation, subject?.id],
  );
  const [localMethod, setLocalMethod] = useState(calculationConfig.method);
  const [localDisplayMode, setLocalDisplayMode] = useState(
    settings?.nilaiDisplayMode || "kuantitatif saja",
  );

  useEffect(() => {
    if (isOpen) {
      setLocalPredikats(settings?.predikats || { a: "90", b: "80", c: "70", d: "0" });
      setLocalMethod(calculationConfig.method || "rata-rata");
      setLocalDisplayMode(settings?.nilaiDisplayMode || "kuantitatif saja");
    }
  }, [
    isOpen,
    subject?.id,
    settings?.predikats,
    calculationConfig.method,
    settings?.nilaiDisplayMode,
  ]);

  const handleSave = () => {
    onUpdatePredikats(localPredikats);
    onUpdateGradeCalculation(subject.id, {
      ...calculationConfig,
      method: localMethod,
    });
    if (onUpdateDisplayMode) onUpdateDisplayMode(localDisplayMode);
    onClose();
  };

  return (
    <AppModalShell
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[90]"
      maxWidthClass="max-w-2xl"
      contextLabel="Data Nilai / Pengaturan"
      title="Pengaturan Nilai & Perhitungan Rapor"
      subtitle={`Pengaturan untuk mata pelajaran: ${subject?.fullName || subject?.label || "-"}`}
      bodyClassName="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-full sm:w-auto px-3.5 py-1.5 lg:px-4 lg:py-2 h-8 lg:h-auto text-xs sm:text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            Simpan Pengaturan
          </button>
        </>
      }
    >
      <section>
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-2 border-b border-slate-200 dark:border-slate-700 pb-1">
          Tampilan Input Nilai
        </h4>
        <div className="space-y-2">
          {["kuantitatif saja", "kualitatif saja", "kuantitatif & kualitatif"].map((mode) => (
            <label
              key={mode}
              className="flex items-center p-2 lg:p-2.5 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
            >
              <input
                type="radio"
                name="display-mode"
                value={mode}
                checked={localDisplayMode === mode}
                onChange={() => setLocalDisplayMode(mode)}
                className="h-4 w-4 text-indigo-600 shrink-0"
              />
              <span className="ml-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                {DISPLAY_MODE_LABELS[mode]}
              </span>
            </label>
          ))}
        </div>
      </section>

      <div className="mt-4 w-full">
        <h4 className="text-md font-semibold text-slate-700 dark:text-slate-200 mb-2">
          Rentang Nilai (Predikat)
        </h4>
        <div className="space-y-1.5 w-full max-w-[340px]">
          {(["a", "b", "c", "d"] as const).map((p) => (
            <div key={p} className="flex items-center justify-between gap-2">
              <label className="font-medium text-xs text-slate-600 dark:text-slate-300">
                {`Predikat ${p.toUpperCase()} (mulai dari)`}
              </label>
              <input
                type="number"
                value={localPredikats[p]}
                onChange={(e) =>
                  setLocalPredikats((prev: any) => ({
                    ...prev,
                    [p]: e.target.value,
                  }))
                }
                className={`w-16 p-1.5 border border-slate-300 dark:border-slate-700 rounded text-center text-xs tabular-nums ${
                  p === "d"
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    : "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                }`}
                readOnly={p === "d"}
              />
            </div>
          ))}
          <p className="text-left text-xs text-slate-400 dark:text-slate-500 pt-1">
            Berlaku untuk semua mapel.
          </p>
        </div>
      </div>

      <QualitativeGradingTable
        settings={{
          ...settings,
          predikats: localPredikats,
          qualitativeGradingMap: computeQualitativeGradingMap(localPredikats),
        }}
      />

      <section>
        <h4 className="text-md font-semibold text-slate-700 dark:text-slate-200 mb-2">
          Cara Pengolahan Nilai Akhir Mapel
        </h4>
        <div className="space-y-2">
          {["rata-rata", "pembobotan", "persentase"].map((method) => (
            <label
              key={method}
              className="flex items-center p-2 lg:p-2.5 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
            >
              <input
                type="radio"
                name="calc-method"
                value={method}
                checked={localMethod === method}
                onChange={() => setLocalMethod(method)}
                className="h-4 w-4 text-indigo-600 shrink-0"
              />
              <span className="ml-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                {method === "rata-rata"
                  ? "Opsi Rata-Rata"
                  : method === "pembobotan"
                    ? "Opsi Pembobotan"
                    : "Opsi Persentase Ketuntasan"}
              </span>
            </label>
          ))}
        </div>
      </section>
    </AppModalShell>
  );
};
