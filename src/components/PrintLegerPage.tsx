import React, { useState } from 'react';
import { EmptyState } from './EmptyState';
import { ExportProgressModal } from './ExportProgressModal';
import { LegerReportHeader } from './PrintLeger/LegerReportHeader';
import { LegerHeader } from './PrintLeger/LegerHeader';
import { LegerFooter } from './PrintLeger/LegerFooter';
import { LegerTable } from './PrintLeger/LegerTable';
import { usePrintLegerPageLogic } from './PrintLeger/usePrintLegerPageLogic';
import { useDashboardLogic } from './Dashboard/useDashboardLogic';
import { IncompleteDataModal } from './IncompleteDataModal';
import { AlertTriangle } from 'lucide-react';

const PAPER_SIZES: Record<string, { width: string; height: string }> = {
  A4: { width: '21cm', height: '29.7cm' },
  F4: { width: '21.5cm', height: '33cm' },
  Letter: { width: '21.59cm', height: '27.94cm' },
  Legal: { width: '21.59cm', height: '35.56cm' },
};

const PAGE_LEFT_RIGHT_MARGIN_CM = 1.5;

interface PrintLegerPageProps {
  students?: any;
  settings?: any;
  grades?: any;
  subjects?: any;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  setActivePage?: (page: string) => void;
}

const NOOP = () => {};

const PrintLegerPage: React.FC<PrintLegerPageProps> = (props) => {
  const {
    students,
    settings,
    grades,
    paperSize,
    setPaperSize,
    isPrinting,
    exportProgress,
    layoutMode,
    topMarginCm,
    contentTopCm,
    compactLevel,
    page1Data,
    page2Data,
    isCompact,
    isMeasuring,
    nameFontSize,
    printOptions,
    nameCellRefs,
    pageRef,
    page2Ref,
    contentRef,
    cmRef,
    printAreaRef,
    displaySubjects,
    processedData,
    statistics,
    handlePrintOptionChange,
    isMobileDevice,
    handleDownloadPDF,
    handlePrint,
    frameStyle,
    pageStyle,
  } = usePrintLegerPageLogic(props);

  const { completenessChecks, academicAlerts } = useDashboardLogic({ setActivePage: props.setActivePage || NOOP } as any);
  const incompleteItems = completenessChecks.filter((check: any) => check.status === 'bad');

  const belowKkmItems = (academicAlerts || [])
    .filter((alert: any) => alert.status === 'attention')
    .map((alert: any) => ({
      title: alert.title,
      message: alert.description,
      actionText: alert.actionText || 'Lihat Nilai',
      onActionClick: alert.onActionClick
    }));

  const combinedIncompleteItems = [...incompleteItems, ...belowKkmItems];

  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [pendingPrintAction, setPendingPrintAction] = useState<(() => void) | null>(null);

  const onPrintRequest = (action: () => void) => {
    if (combinedIncompleteItems.length > 0) {
      setPendingPrintAction(() => action);
      setShowIncompleteModal(true);
    } else {
      action();
    }
  };

  const handleContinuePrint = () => {
    setShowIncompleteModal(false);
    if (pendingPrintAction) {
      pendingPrintAction();
      setPendingPrintAction(null);
    }
  };

  if (students.length === 0) {
    return (
      <div className="space-y-4">
        <div className="text-left">
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Leger</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pratinjau leger nilai akhir siswa.</p>
        </div>
        <EmptyState
          title="Belum ada data siswa"
          description="Leger tidak dapat dicetak karena belum ada siswa di kelas ini. Silakan tambahkan siswa di halaman 'Data Siswa' terlebih dahulu."
          primaryActionLabel="Isi Data Siswa"
          onPrimaryAction={() => props.setActivePage && props.setActivePage('DATA_SISWA')}
        />
      </div>
    );
  }

  if (grades.length === 0) {
    return (
      <div className="space-y-4">
        <div className="text-left">
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Leger</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Pratinjau leger nilai akhir siswa.</p>
        </div>
        <EmptyState
          title="Menunggu Data Nilai"
          description="Semua data nilai siswa saat ini kosong. Leger nilai belum dapat dikalkulasikan. Lanjutkan ke halaman Data Nilai terlebih dahulu untuk melengkapinya."
          primaryActionLabel="Isi Data Nilai"
          onPrimaryAction={() => props.setActivePage && props.setActivePage('DATA_NILAI')}
        />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col">
        <div ref={cmRef} style={{ height: '1cm', position: 'absolute', visibility: 'hidden', zIndex: -1 }} />

        {combinedIncompleteItems.length > 0 && (
          <div className="mb-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-amber-800 dark:text-amber-200 print-hidden shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="text-xs sm:text-sm">
                <span className="font-bold">Perhatian: </span>
                {incompleteItems.length > 0 && (
                  <span className="tabular-nums">{incompleteItems.length} data belum lengkap. </span>
                )}
                {belowKkmItems.length > 0 && (
                  <span className="tabular-nums">{belowKkmItems.length} siswa memiliki nilai di bawah KKM. </span>
                )}
                <span className="text-amber-700 dark:text-amber-300">Periksa rincian sebelum mencetak leger.</span>
              </div>
            </div>
            <button
              onClick={() => setShowIncompleteModal(true)}
              className="h-8 lg:h-auto px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm transition-colors"
            >
              Lihat Rincian
            </button>
          </div>
        )}
        
        <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 lg:p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 mb-3 print-hidden">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Cetak Leger</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Pratinjau leger nilai akhir siswa
                <span aria-hidden="true" className="mx-1.5">·</span>
                {layoutMode === 'two_pages'
                  ? `2 Halaman (${page1Data.length} + ${page2Data.length} Siswa)`
                  : layoutMode === 'single_dense'
                  ? '1 Halaman (Margin 0,5 cm, Padat)'
                  : layoutMode === 'single_compact'
                  ? '1 Halaman (Margin 0,5 cm, Ringkas)'
                  : layoutMode === 'single_relaxed_margin'
                  ? '1 Halaman (Margin 0,5 cm)'
                  : '1 Halaman (Standar)'}
              </p>
            </div>
            
            <div className="flex flex-nowrap sm:flex-wrap items-end gap-2 w-full md:w-auto">
              <div className="flex-1 sm:flex-none sm:w-auto">
                <label htmlFor="paperSizeSelector" className="block text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 mb-0.5">Ukuran Kertas</label>
                <select 
                  id="paperSizeSelector" 
                  value={paperSize} 
                  onChange={(e) => setPaperSize(e.target.value)} 
                  className="w-full sm:w-40 h-8 lg:h-auto py-1 px-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-md shadow-sm tabular-nums"
                >
                  {Object.keys(PAPER_SIZES).map(key => (
                    <option key={key} value={key}>{`${key} (${PAPER_SIZES[key].width} x ${PAPER_SIZES[key].height})`}</option>
                  ))}
                </select>
              </div>
              
              {isMobileDevice ? (
                <button 
                  onClick={() => onPrintRequest(handleDownloadPDF)} 
                  disabled={isPrinting} 
                  className="h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isPrinting ? 'Mempersiapkan...' : 'Unduh PDF'}
                </button>
              ) : (
                <button 
                  onClick={() => onPrintRequest(handlePrint)} 
                  disabled={isPrinting} 
                  className="h-8 lg:h-auto px-3 py-1 text-xs font-medium text-white bg-indigo-600 rounded-lg shadow-sm hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isPrinting ? 'Mempersiapkan...' : 'Cetak Leger (Print)'}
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
          incompleteChecks={combinedIncompleteItems}
        />

        <div id="print-area" ref={printAreaRef} className="w-full overflow-x-hidden pb-4 flex flex-col items-center space-y-4 sm:space-y-6 md:space-y-8">
          {students.length > 0 && layoutMode !== 'two_pages' && (
            <div className="print-page-frame" style={frameStyle}>
              <div 
                ref={pageRef}
                className="leger-page bg-white shadow-lg border relative"
                style={{ ...pageStyle, visibility: isMeasuring ? 'hidden' : 'visible' }}
              >
                <LegerReportHeader settings={settings} topMarginCm={topMarginCm} />
                
                <div 
                  ref={contentRef}
                  className="absolute flex flex-col"
                  style={{
                    top: `${contentTopCm}cm`,
                    left: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                    right: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                  }}
                >
                  <LegerHeader settings={settings} isCompact={isCompact} compactLevel={compactLevel} />
                  
                  <div> 
                    <LegerTable 
                      students={processedData} 
                      displaySubjects={displaySubjects} 
                      statistics={statistics} 
                      isCompact={isCompact}
                      compactLevel={compactLevel}
                      nameFontSize={nameFontSize != null ? String(nameFontSize) : undefined} 
                      nameCellRefs={nameCellRefs}
                      kkm={parseInt(settings?.predikats?.c || '70', 10)}
                    />
                  </div>
                  
                  <LegerFooter settings={settings} isCompact={isCompact} compactLevel={compactLevel} printOptions={printOptions} />
                </div>
              </div>
            </div>
          )}

          {students.length > 0 && layoutMode === 'two_pages' && (
            <>
              {/* Halaman 1 */}
              <div className="print-page-frame" style={frameStyle}>
                <div 
                  ref={pageRef}
                  className="leger-page bg-white shadow-lg border relative"
                  style={{ ...pageStyle, visibility: isMeasuring ? 'hidden' : 'visible' }}
                >
                  <LegerReportHeader settings={settings} topMarginCm={topMarginCm} />
                  
                  <div 
                    ref={contentRef}
                    className="absolute flex flex-col"
                    style={{
                      top: `${contentTopCm}cm`,
                      left: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                      right: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                    }}
                  >
                    <LegerHeader settings={settings} isCompact={false} compactLevel={0} />
                    
                    <div> 
                      <LegerTable 
                        students={page1Data} 
                        displaySubjects={displaySubjects} 
                        statistics={statistics} 
                        hideStatistics={true}
                        isCompact={false}
                        compactLevel={0}
                        nameFontSize={nameFontSize != null ? String(nameFontSize) : undefined} 
                        nameCellRefs={nameCellRefs}
                        kkm={parseInt(settings?.predikats?.c || '70', 10)}
                      />
                    </div>

                    <div className="text-right text-[8pt] text-slate-500 font-serif italic pt-2">
                      Bersambung ke Halaman 2...
                    </div>
                  </div>
                </div>
              </div>

              {/* Halaman 2 */}
              <div className="print-page-frame" style={frameStyle}>
                <div 
                  ref={page2Ref}
                  className="leger-page bg-white shadow-lg border relative"
                  style={{ ...pageStyle, visibility: isMeasuring ? 'hidden' : 'visible' }}
                >
                  <LegerReportHeader settings={settings} topMarginCm={topMarginCm} />
                  
                  <div 
                    className="absolute flex flex-col"
                    style={{
                      top: `${contentTopCm}cm`,
                      left: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                      right: `${PAGE_LEFT_RIGHT_MARGIN_CM}cm`,
                    }}
                  >
                    <LegerHeader settings={settings} isCompact={false} compactLevel={0} pageLabel=" (Lanjutan)" />
                    
                    <div> 
                      <LegerTable 
                        students={page2Data} 
                        displaySubjects={displaySubjects} 
                        statistics={statistics} 
                        hideStatistics={false}
                        isCompact={false}
                        compactLevel={0}
                        nameFontSize={nameFontSize != null ? String(nameFontSize) : undefined} 
                        nameCellRefs={nameCellRefs}
                        kkm={parseInt(settings?.predikats?.c || '70', 10)}
                      />
                    </div>
                    
                    <LegerFooter settings={settings} isCompact={false} compactLevel={0} printOptions={printOptions} />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <ExportProgressModal 
          isOpen={exportProgress !== null}
          current={exportProgress?.current || 0}
          total={exportProgress?.total || 0}
          statusText={exportProgress?.statusText || ''}
          title="Mengunduh Lembar Leger"
        />
      </div>
    </>
  );
};

export default PrintLegerPage;
