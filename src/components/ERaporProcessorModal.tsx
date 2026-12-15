import React from 'react';
import { ConfirmationModal } from './ERapor/ConfirmationModal';
import { useERaporProcessor } from './ERapor/useERaporProcessor';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useCurriculumStore } from '../stores/useCurriculumStore';
import { AppModalShell } from './ui/AppModalShell';

interface ERaporProcessorModalProps {
  onClose: () => void;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  students?: any[];
  grades?: any[];
  subjects?: any[];
  settings?: any;
  learningObjectives?: any;
}

const ERaporProcessorModal: React.FC<ERaporProcessorModalProps> = ({
  onClose,
  students: propStudents,
  grades: propGrades,
  subjects: propSubjects,
  settings: propSettings,
  showToast,
  learningObjectives: propLearningObjectives,
}) => {
  const storeStudents = useStudentsStore((s) => s.students);
  const storeGrades = useNilaiStore((s) => s.grades);
  const storeSubjects = useSettingsStore((s) => s.subjects);
  const storeSettings = useSettingsStore((s) => s.settings);
  const storeLearningObjectives = useCurriculumStore((s) => s.learningObjectives);

  const students = propStudents ?? storeStudents;
  const grades = propGrades ?? storeGrades;
  const subjects = propSubjects ?? storeSubjects;
  const settings = propSettings ?? storeSettings;
  const learningObjectives = propLearningObjectives ?? storeLearningObjectives;

  const {
    file,
    fileName,
    isLoading,
    confirmationData,
    fileInputRef,
    handleFileChange,
    handleAreaClick,
    handleProcessFile,
    handleConfirmAndFill,
    handleClose,
    setConfirmationData,
  } = useERaporProcessor({
    students,
    grades,
    subjects,
    settings,
    learningObjectives,
    showToast,
    onClose,
  });

  return (
    <>
      {confirmationData && (
        <ConfirmationModal
          isOpen={!!confirmationData}
          onClose={() => setConfirmationData(null)}
          onConfirm={handleConfirmAndFill}
          confirmationData={confirmationData}
          allSubjects={subjects.filter((s) => s.active)}
        />
      )}

      <AppModalShell
        isOpen={true}
        onClose={handleClose}
        zIndexClass="z-[60]"
        maxWidthClass="max-w-lg"
        closeOnEscape={!isLoading}
        closeOnBackdrop={!isLoading}
        disabled={isLoading}
        contextLabel="Ekspor & Integrasi"
        title="Isi Format E-Rapor"
        subtitle="Unggah format Excel e-Rapor kosong untuk diisi secara otomatis."
        bodyClassName="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0"
        footer={
          <>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleClose}
              className="w-full sm:w-auto bg-white dark:bg-slate-800 py-1.5 px-3.5 lg:py-2 lg:px-4 h-9 lg:h-auto border border-slate-300 dark:border-slate-700 rounded-lg text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleProcessFile}
              disabled={!file || isLoading}
              className="w-full sm:w-auto py-1.5 px-3.5 lg:py-2 lg:px-4 h-9 lg:h-auto border border-transparent rounded-lg shadow-sm text-xs sm:text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 dark:disabled:bg-indigo-900 cursor-pointer disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mx-auto" />
              ) : (
                'Analisis & Lanjutkan'
              )}
            </button>
          </>
        }
      >
        <div
          className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 dark:border-slate-700 border-dashed rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          onClick={handleAreaClick}
        >
          <div className="space-y-1 text-center">
            <svg
              className="mx-auto h-12 w-12 text-slate-400"
              stroke="currentColor"
              fill="none"
              viewBox="0 0 48 48"
              aria-hidden="true"
            >
              <path
                d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex flex-wrap justify-center text-sm text-slate-600 dark:text-slate-300">
              <label
                htmlFor="file-upload"
                className="relative cursor-pointer bg-transparent rounded-lg font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 focus-within:outline-none"
              >
                <span>Unggah file</span>
                <input
                  ref={fileInputRef}
                  id="file-upload"
                  name="file-upload"
                  type="file"
                  className="sr-only"
                  accept=".xlsx, .xls"
                  onChange={handleFileChange}
                />
              </label>
              <p className="pl-1">atau seret dan lepas file di sini</p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">XLSX, XLS</p>
          </div>
        </div>
        {fileName && (
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200 text-center">
            File terpilih: {fileName}
          </p>
        )}
      </AppModalShell>
    </>
  );
};

export default ERaporProcessorModal;
