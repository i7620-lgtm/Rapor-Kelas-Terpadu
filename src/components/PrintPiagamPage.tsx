import React from 'react';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useNilaiStore } from '../stores/useNilaiStore';
import { EmptyState } from './EmptyState';
import { ExportProgressModal } from './ExportProgressModal';
import { IncompleteDataModal } from './IncompleteDataModal';

import { PAPER_SIZES } from './PrintPiagam/utils';
import { PiagamPage } from './PrintPiagam/PiagamPage';
import { PiagamEditorModal } from './PrintPiagam/PiagamEditorModal';
import { usePrintPiagamPageLogic } from './PrintPiagam/usePrintPiagamPageLogic';

interface PrintPiagamPageProps {
    students?: any[];
    settings?: any;
    grades?: any[];
    subjects?: any[];
    onUpdatePiagamLayout?: (newLayout: any[]) => void;
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
    setActivePage?: (page: string) => void;
}

const PrintPiagamPage: React.FC<PrintPiagamPageProps> = ({
    students: propStudents,
    settings: propSettings,
    grades: propGrades,
    subjects: propSubjects,
    onUpdatePiagamLayout,
    showToast,
    setActivePage,
}) => {
    const storeSettings = useSettingsStore((state) => state.settings);
    const storeSubjects = useSettingsStore((state) => state.subjects);
    const storeStudents = useStudentsStore((state) => state.students);
    const storeGrades = useNilaiStore((state) => state.grades);
    const setSettings = useSettingsStore((state) => state.setSettings);

    const settings = propSettings || storeSettings;
    const subjects = propSubjects || storeSubjects;
    const students = propStudents || storeStudents;
    const grades = propGrades || storeGrades;

    const defaultOnUpdateLayout = (newLayout: any[]) => {
        setSettings((s) => ({ ...s, piagam_layout: newLayout }));
    };

    const logic = usePrintPiagamPageLogic({
        students,
        grades,
        subjects,
        settings,
        onUpdatePiagamLayout: onUpdatePiagamLayout || defaultOnUpdateLayout,
        showToast,
        setActivePage,
    });

    const {
        handleUpdateLayout,
        showIncompleteModal,
        setShowIncompleteModal,
        handleContinuePrint,
        incompleteItems,
        paperSize,
        setPaperSize,
        selectedFilter,
        setSelectedFilter,
        isPrinting,
        isEditorOpen,
        setIsEditorOpen,
        printOptions,
        handlePrintOptionChange,
        printAreaRef,
        isMobileDevice,
        handleDownloadPDF,
        handlePrint,
        studentsToRender,
        frameStyle,
        pageStyle,
        studentRankings,
        exportProgress,
        onPrintRequest,
    } = logic;

    if (students.length === 0) {
        return (
            <div className="space-y-4">
                <div className="text-left">
                    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Piagam Penghargaan</h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Buat dan cetak piagam untuk siswa berprestasi.</p>
                </div>
                <EmptyState
                    title="Belum ada data siswa"
                    description="Piagam tidak dapat dicetak karena belum ada siswa di kelas ini. Silakan tambahkan siswa di halaman 'Data Siswa' terlebih dahulu."
                    primaryActionLabel="Isi Data Siswa"
                    onPrimaryAction={() => setActivePage && setActivePage('DATA_SISWA')}
                />
            </div>
        );
    }

    if (grades.length === 0) {
        return (
            <div className="space-y-4">
                <div className="text-left">
                    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Piagam Penghargaan</h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Buat dan cetak piagam untuk siswa berprestasi.</p>
                </div>
                <EmptyState
                    title="Menunggu Data Nilai"
                    description="Semua data nilai siswa saat ini kosong. Piagam prestasi bergantung pada peringkat nilai. Lanjutkan ke halaman Data Nilai terlebih dahulu untuk melengkapinya."
                    primaryActionLabel="Isi Data Nilai"
                    onPrimaryAction={() => setActivePage && setActivePage('DATA_NILAI')}
                />
            </div>
        );
    }

    return (
        <>
            <PiagamEditorModal
                isOpen={isEditorOpen}
                onClose={() => setIsEditorOpen(false)}
                settings={settings}
                onSaveLayout={handleUpdateLayout}
            />
            <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 lg:p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 mb-3 print-hidden">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div>
                        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Piagam Penghargaan</h2>
                        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Buat dan cetak piagam untuk siswa berprestasi.</p>
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2 w-full lg:w-auto">
                        <div className="sm:w-auto">
                            <label htmlFor="filterSelector" className="block text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
                                Tampilkan Peringkat
                            </label>
                            <select
                                id="filterSelector"
                                value={selectedFilter}
                                onChange={(e) => setSelectedFilter(e.target.value)}
                                className="w-full sm:w-44 h-8 lg:h-auto py-1 px-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                            >
                                <option value="all">Cetak Semua Peringkat</option>
                                <option value="top3">Cetak Peringkat 1-3</option>
                                <option value="top10">Cetak Peringkat 1-10</option>
                            </select>
                        </div>
                        <div className="sm:w-auto">
                            <label htmlFor="paperSizeSelector" className="block text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
                                Ukuran Kertas
                            </label>
                            <select
                                id="paperSizeSelector"
                                value={paperSize}
                                onChange={(e) => setPaperSize(e.target.value)}
                                className="w-full sm:w-40 h-8 lg:h-auto py-1 px-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 tabular-nums"
                            >
                                {(Object.keys(PAPER_SIZES) as Array<keyof typeof PAPER_SIZES>).map((key) => (
                                    <option key={key} value={key}>
                                        {`${key} (${PAPER_SIZES[key].width} x ${PAPER_SIZES[key].height})`}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            onClick={() => setIsEditorOpen(true)}
                            className="w-full sm:w-auto h-8 lg:h-auto px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-900/70 whitespace-nowrap shrink-0"
                        >
                            Desain Tata Letak Piagam
                        </button>
                        {isMobileDevice ? (
                            <button
                                onClick={() => onPrintRequest(handleDownloadPDF)}
                                disabled={isPrinting}
                                className="w-full sm:w-auto h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                                {isPrinting ? 'Mempersiapkan...' : 'Unduh PDF'}
                            </button>
                        ) : (
                            <button
                                onClick={() => onPrintRequest(handlePrint)}
                                disabled={isPrinting}
                                className="w-full sm:w-auto h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                                {isPrinting ? 'Mempersiapkan...' : 'Cetak Piagam'}
                            </button>
                        )}
                    </div>
                </div>
                <div className="border-t border-slate-200 dark:border-slate-700 pt-2 mt-2.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <p className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0">Opsi Tanda Tangan:</p>
                        <label className="flex items-center space-x-1.5 cursor-pointer h-7 lg:h-auto">
                            <input
                                type="checkbox"
                                checked={Boolean(printOptions.showPrincipalSignature)}
                                onChange={() => handlePrintOptionChange('showPrincipalSignature')}
                                className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600 rounded cursor-pointer"
                            />
                            <span className="text-xs text-slate-700 dark:text-slate-200">TTD Kepala Sekolah</span>
                        </label>
                        <label className="flex items-center space-x-1.5 cursor-pointer h-7 lg:h-auto">
                            <input
                                type="checkbox"
                                checked={Boolean(printOptions.showTeacherSignature)}
                                onChange={() => handlePrintOptionChange('showTeacherSignature')}
                                className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600 rounded cursor-pointer"
                            />
                            <span className="text-xs text-slate-700 dark:text-slate-200">TTD Wali Kelas</span>
                        </label>
                    </div>
                </div>
            </div>
            <IncompleteDataModal
                isOpen={showIncompleteModal}
                onClose={() => setShowIncompleteModal(false)}
                onContinue={handleContinuePrint}
                incompleteChecks={incompleteItems}
            />
            <div id="print-area" ref={printAreaRef} className="w-full overflow-x-hidden pb-4 flex flex-col items-center space-y-4 sm:space-y-6 md:space-y-8">
                {studentsToRender.length > 0 ? (
                    studentsToRender.map((student: any) => {
                        const studentData = studentRankings.get(student.id);
                        return (
                            <PiagamPage
                                key={student.id}
                                student={student}
                                settings={settings}
                                paperSize={paperSize}
                                frameStyle={frameStyle}
                                pageStyle={pageStyle}
                                rank={studentData?.rank}
                                average={studentData?.average}
                                printOptions={printOptions}
                            />
                        );
                    })
                ) : (
                    <p className="text-center text-slate-500 dark:text-slate-400 py-10 w-full">
                        Tidak ada siswa yang memiliki peringkat untuk dicetak sesuai filter yang dipilih.
                    </p>
                )}
            </div>
            <ExportProgressModal
                isOpen={exportProgress !== null}
                current={exportProgress?.current || 0}
                total={exportProgress?.total || 0}
                statusText={exportProgress?.statusText}
                title="Mengunduh Piagam Prestasi"
            />
        </>
    );
};

export default PrintPiagamPage;
