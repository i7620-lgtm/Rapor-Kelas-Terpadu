import React, { useCallback } from 'react';
import { usePrintStore } from '../../stores/usePrintStore';
import { PAPER_SIZES } from './raporUtils';

interface PrintControlPanelProps {
  students: any[];
  isMobileDevice: boolean;
  isFaseA: boolean;
  handleDownloadPDF: () => void;
  handlePrint: () => void;
}

export const PrintControlPanel: React.FC<PrintControlPanelProps> = ({
  students,
  isMobileDevice,
  isFaseA,
  handleDownloadPDF,
  handlePrint,
}) => {
  const {
    paperSize,
    setPaperSize,
    selectedStudentId,
    setSelectedStudentId,
    rankingOption,
    setRankingOption,
    selectedPages,
    setSelectedPages,
    hideGradesForFaseA,
    setHideGradesForFaseA,
    printOptions,
    setPrintOptions,
    isPrinting,
  } = usePrintStore();

  const handlePageSelectionChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    if (name === 'all') {
      setSelectedPages({
        cover: checked,
        schoolIdentity: checked,
        studentIdentity: checked,
        academic: checked,
      });
    } else {
      setSelectedPages({ [name]: checked });
    }
  }, [setSelectedPages]);

  const handlePrintOptionChange = (key: 'showPrincipalSignature' | 'showTeacherSignature') => {
    setPrintOptions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const pageCheckboxes = [
    { key: 'cover', label: 'Sampul' },
    { key: 'schoolIdentity', label: 'Identitas Sekolah' },
    { key: 'studentIdentity', label: 'Identitas Murid' },
    { key: 'academic', label: 'Laporan Hasil Belajar' },
  ];

  const allSelected = Object.values(selectedPages).every(Boolean);

  return (
    <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 lg:p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 mb-3 print-hidden space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Rapor</h2>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            Pilih murid, halaman, dan ukuran kertas, lalu klik tombol untuk mencetak.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2 w-full lg:w-auto">
          <div className="sm:w-auto">
            <label htmlFor="rankingSelector" className="block text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
              Tampilkan Peringkat
            </label>
            <select
              id="rankingSelector"
              value={rankingOption}
              onChange={(e) => setRankingOption(e.target.value)}
              className="w-full sm:w-40 h-8 lg:h-auto py-1 px-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="none">Tidak Tampilkan</option>
              <option value="top3">Peringkat 1-3</option>
              <option value="top10">Peringkat 1-10</option>
            </select>
          </div>
          <div className="sm:w-auto">
            <label htmlFor="studentSelector" className="block text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">
              Pilih Murid
            </label>
            <select
              id="studentSelector"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full sm:w-40 h-8 lg:h-auto py-1 px-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="all">Cetak Semua Murid</option>
              {students.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.namaLengkap}
                </option>
              ))}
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
              {Object.keys(PAPER_SIZES).map((key) => (
                <option key={key} value={key}>
                  {`${key} (${PAPER_SIZES[key].width} x ${PAPER_SIZES[key].height})`}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:w-auto flex items-end">
            {isMobileDevice ? (
              <button
                onClick={handleDownloadPDF}
                disabled={isPrinting}
                className="w-full sm:w-auto h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPrinting ? 'Mempersiapkan...' : 'Unduh PDF'}
              </button>
            ) : (
              <button
                onClick={handlePrint}
                disabled={isPrinting}
                className="w-full sm:w-auto h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPrinting ? 'Mempersiapkan...' : 'Cetak Rapor (Print)'}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="border-t border-slate-200 dark:border-slate-700 pt-2">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
          <div>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Pilih Halaman:</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <label className="flex items-center space-x-1.5 cursor-pointer h-7 lg:h-auto">
                <input
                  type="checkbox"
                  name="all"
                  checked={Boolean(allSelected)}
                  onChange={handlePageSelectionChange}
                  className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600 rounded cursor-pointer"
                />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">Pilih Semua</span>
              </label>
              {pageCheckboxes.map((page) => (
                <label key={page.key} className="flex items-center space-x-1.5 cursor-pointer h-7 lg:h-auto">
                  <input
                    type="checkbox"
                    name={page.key}
                    checked={(selectedPages as any)[page.key] === true || (selectedPages as any)[page.key] === 'true'}
                    onChange={handlePageSelectionChange}
                    className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600 rounded cursor-pointer"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-200">{page.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="pl-0 sm:pl-5 border-l-0 sm:border-l border-slate-200 dark:border-slate-700">
            <p className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Opsi Tanda Tangan:</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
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
          {isFaseA && (
            <div className="pl-0 sm:pl-5 border-l-0 sm:border-l border-slate-200 dark:border-slate-700">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Opsi Fase A:</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <label className="flex items-center space-x-1.5 cursor-pointer h-7 lg:h-auto">
                  <input
                    type="checkbox"
                    name="hideGrades"
                    checked={Boolean(hideGradesForFaseA)}
                    onChange={(e) => setHideGradesForFaseA(e.target.checked)}
                    className="h-3.5 w-3.5 text-indigo-600 border-slate-300 dark:border-slate-600 rounded cursor-pointer"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-200">Sembunyikan Nilai Angka</span>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
