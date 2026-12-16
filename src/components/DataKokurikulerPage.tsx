import React, { useCallback } from "react";
import { COCURRICULAR_DIMENSIONS, COCURRICULAR_RATINGS } from "../constants";
import { EmptyState } from "./EmptyState";
import { UndoRedoButtons } from "./ui/TableHistoryToolbar";
import { useDataKokurikulerPageLogic } from "./DataKokurikuler/useDataKokurikulerPageLogic";
import {
  useTableNavigationHighlight,
  getNavRowHighlightClass,
  getNavCellHighlightClass,
} from "../hooks/useNavigationHighlight";

const DataKokurikulerPage = (props: any) => {
  const {
    students,
    settings,
    cocurricularData,
    dimensionField,
    isSelecting,
    setIsSelecting,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleRatingChange,
    handlePaste,
    handleSetAllRatings,
    onSettingsChange,
    showIncompleteHighlight,
    setShowIncompleteHighlight,
    showBelowKkmHighlight,
    setShowBelowKkmHighlight,
    stats,
    tableContainerRef,
    canUndo,
    canRedo,
    undoLabel,
    redoLabel,
    handleUndo,
    handleRedo,
    scrollContainerRef,
    startIndex,
    endIndex,
    topSpacerHeight,
    bottomSpacerHeight,
    measureRow,
    scrollToIndex,
  } = useDataKokurikulerPageLogic(props);

  const getRowId = useCallback((student: any) => String(student.id), []);
  const resolveTargetControl = useCallback(
    (student: any, rowIndex: number, target: any) => {
      const studentRatings = cocurricularData[student.id]?.[dimensionField] || {};
      let dimIndex = -1;
      if (target?.fieldKey) {
        dimIndex = COCURRICULAR_DIMENSIONS.findIndex((d) => d.id === target.fieldKey);
      }
      if (dimIndex === -1 && target?.intent === "below_kkm_co") {
        dimIndex = COCURRICULAR_DIMENSIONS.findIndex(
          (d) => studentRatings[d.id] === "BB"
        );
      }
      if (dimIndex === -1) {
        dimIndex = COCURRICULAR_DIMENSIONS.findIndex(
          (d) =>
            !studentRatings[d.id] ||
            studentRatings[d.id] === "-" ||
            studentRatings[d.id] === ""
        );
      }
      if (dimIndex === -1) dimIndex = 0;

      return {
        elementId: `cocurricular-cell-${rowIndex}-${dimIndex}`,
        fallbackElementId: `cocurricular-cell-${rowIndex}--1`,
        cellRow: rowIndex,
        cellCol: dimIndex,
        focusGridCell: true,
      };
    },
    [cocurricularData, dimensionField]
  );

  const onBeforeHighlight = useCallback(
    (target: any) => {
      if (target?.intent === "below_kkm_co") {
        setShowBelowKkmHighlight(true);
      } else {
        setShowIncompleteHighlight(true);
      }
    },
    [setShowBelowKkmHighlight, setShowIncompleteHighlight]
  );

  const { highlightedStudentId, highlightedCellId, highlightedIntent } =
    useTableNavigationHighlight({
      page: "DATA_KOKURIKULER",
      rows: students,
      getRowId,
      scrollToIndex,
      resolveTargetControl,
      onFocusCell: handleFocusCell,
      onBeforeHighlight,
    });

  return (
    <div className="flex flex-col gap-2 lg:gap-3">
      <div className="flex-shrink-0">
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Data Kokurikuler</h2>
        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          Isi tema kegiatan dan berikan penilaian capaian kokurikuler siswa yang berfokus pada perkembangan dimensi profil lulusan.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 lg:p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex-shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between lg:block gap-2">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">Tema Kegiatan</h3>
          <p className="mt-0.5 text-[11px] lg:text-xs text-slate-500 dark:text-slate-400 lg:mb-2">
            Masukkan nama tema kegiatan kokurikuler yang dilaksanakan pada semester ini.
          </p>
        </div>
        <input
          type="text"
          name="cocurricular_theme"
          value={settings.cocurricular_theme || ""}
          onChange={onSettingsChange}
          placeholder="Contoh: Kearifan Lokal"
          className="w-full sm:max-w-xs lg:max-w-lg px-2.5 py-1.5 text-xs sm:text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
        />
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Data Kokurikuler tidak dapat dikelola karena belum ada siswa di kelas ini. Silakan tambahkan siswa di halaman 'Data Siswa' terlebih dahulu."
          primaryActionLabel="Isi Data Siswa"
          onPrimaryAction={() => props.setActivePage && props.setActivePage('DATA_SISWA')}
        />
      ) : (
        <div
          ref={tableContainerRef}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm flex flex-col sticky top-0 z-20 max-h-[calc(100dvh-7.25rem)] sm:max-h-[calc(100dvh-7.5rem)] lg:max-h-[calc(100dvh-9.5rem)] overflow-hidden"
        >
          <div className="p-2.5 sm:p-3 lg:p-5 border-b border-slate-200 dark:border-slate-700 flex-shrink-0 flex flex-col gap-2 lg:gap-4">
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-2 lg:gap-4">
              <div>
                <h3 className="text-sm sm:text-base lg:text-xl font-bold text-slate-800 dark:text-slate-100">Penilaian Dimensi Profil</h3>
                <p className="text-[11px] sm:text-xs lg:text-sm text-slate-500 dark:text-slate-400">Masukkan kode penilaian pada kolom dimensi yang sesuai.</p>
              </div>
              {/* Legend Panel */}
              <div className="w-full xl:w-auto flex flex-nowrap overflow-x-auto lg:flex-wrap gap-x-2.5 sm:gap-x-3 lg:gap-x-4 gap-y-1.5 text-[11px] lg:text-xs bg-slate-50 dark:bg-slate-800/70 p-1.5 sm:p-2 lg:p-3 rounded-lg lg:rounded-xl border border-slate-200 dark:border-slate-700 scrollbar-hide">
                {Object.entries(COCURRICULAR_RATINGS).map(([code, desc]) => (
                  <div key={code} className="flex items-center gap-1 whitespace-nowrap shrink-0">
                    <span className="font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-600">{code}</span>
                    <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Highlight Controls & History */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold select-none flex-nowrap overflow-x-auto lg:flex-wrap scrollbar-hide pt-1.5 border-t border-slate-100 dark:border-slate-800">
              <UndoRedoButtons
                scopeId="kokurikuler"
                groupLabel="Riwayat perubahan data kokurikuler"
                canUndo={canUndo}
                canRedo={canRedo}
                undoLabel={undoLabel}
                redoLabel={redoLabel}
                onUndo={handleUndo}
                onRedo={handleRedo}
              />
              <div
                className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowIncompleteHighlight(!showIncompleteHighlight);
                }}
                className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
                  showIncompleteHighlight
                    ? "bg-red-100 dark:bg-red-900/40 border-red-300 dark:border-red-700 text-red-700 dark:text-red-200"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full inline-block shrink-0 ${
                    showIncompleteHighlight ? "bg-red-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                <span>Nilai Tidak Lengkap</span>
                {stats?.incompleteCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-100 rounded-full text-[10px] font-bold tabular-nums">
                    {stats.incompleteCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setShowBelowKkmHighlight(!showBelowKkmHighlight);
                }}
                className={`h-7 lg:h-auto whitespace-nowrap shrink-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-all cursor-pointer ${
                  showBelowKkmHighlight
                    ? "bg-rose-100 dark:bg-rose-900/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full inline-block shrink-0 ${
                    showBelowKkmHighlight ? "bg-rose-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                <span>Nilai di Bawah KKM (BB)</span>
                {stats?.belowKkmCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 bg-rose-200 dark:bg-rose-800 text-rose-800 dark:text-rose-100 rounded-full text-[10px] font-bold tabular-nums">
                    {stats.belowKkmCount}
                  </span>
                )}
              </button>
            </div>
          </div>
          
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-auto select-none cocurricular-table-container"
            onMouseLeave={() => {
              if (isSelecting) setIsSelecting(false);
            }}
          >
            <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400 border-separate border-spacing-0">
              <thead className="text-xs text-slate-700 dark:text-slate-200 uppercase bg-slate-100 dark:bg-slate-800 sticky top-0 z-30">
                <tr>
                  <th
                    scope="col"
                    className="w-[40px] min-w-[40px] max-w-[40px] sm:w-[50px] sm:min-w-[50px] sm:max-w-[50px] px-1.5 sm:px-2 py-3 sticky left-0 top-0 z-40 bg-slate-100 dark:bg-slate-800 text-center border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                    style={getSelectionStyle(-1, -2).selectionStyle}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      if (e.shiftKey) e.preventDefault();
                      handleMouseDownCell(e, -1, -2);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, -2)}
                  >
                    No
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 w-[135px] min-w-[135px] sm:w-auto sm:min-w-[200px] border-b border-slate-200 dark:border-slate-700 sticky top-0 lg:left-[50px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 lg:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] relative cursor-default select-none"
                    style={getSelectionStyle(-1, -1).selectionStyle}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      if (e.shiftKey) e.preventDefault();
                      handleMouseDownCell(e, -1, -1);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, -1)}
                  >
                    Nama Siswa
                  </th>
                  {COCURRICULAR_DIMENSIONS.map((dim, dimIndex) => (
                    <th
                      key={dim.id}
                      scope="col"
                      className="px-1.5 sm:px-2 lg:px-3 py-1.5 lg:py-2 w-[106px] sm:w-[112px] lg:w-[116px] min-w-[106px] sm:min-w-[112px] text-center border-b border-slate-200 dark:border-slate-700 align-bottom relative cursor-default select-none"
                      style={getSelectionStyle(-1, dimIndex).selectionStyle}
                      onMouseDown={(e) => {
                        if ((e.target as HTMLElement).tagName === "BUTTON") return;
                        if (e.button !== 0) return;
                        if (e.shiftKey) e.preventDefault();
                        handleMouseDownCell(e, -1, dimIndex);
                      }}
                      onMouseEnter={() => handleMouseEnterCell(-1, dimIndex)}
                    >
                      <div className="mb-1 text-[10px] leading-tight flex items-end justify-center min-h-[24px] pb-0.5">
                        {dim.label}
                      </div>
                      <div className="flex justify-center flex-nowrap gap-1 mt-1">
                        {["BB", "MB", "BSH", "SB"].map((rating) => (
                          <button
                            key={rating}
                            onClick={() => handleSetAllRatings(dim.id, rating)}
                            className="h-6 lg:h-auto px-1 py-0.5 text-[9px] lg:text-[8px] font-bold text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded hover:bg-slate-100 dark:hover:bg-slate-600 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                            title={`Set semua siswa menjadi ${rating}`}
                          >
                            {rating}
                          </button>
                        ))}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={2 + COCURRICULAR_DIMENSIONS.length} style={{ height: `${topSpacerHeight}px`, padding: 0, border: 0 }} />
                  </tr>
                )}
                {students.slice(startIndex, endIndex + 1).map((student: any, sliceIdx: number) => {
                  const index = startIndex + sliceIdx;
                  const studentRatings = cocurricularData[student.id]?.[dimensionField] || {};
                  const hasMissingRating = COCURRICULAR_DIMENSIONS.some(dim => !studentRatings[dim.id] || studentRatings[dim.id] === "-" || studentRatings[dim.id] === "");
                  const hasBbRating = COCURRICULAR_DIMENSIONS.some(dim => studentRatings[dim.id] === "BB");
                  const studentRowHighlight = (hasMissingRating && showIncompleteHighlight)
                    ? "bg-red-50 dark:bg-red-900/35 text-red-700 dark:text-red-200 font-bold"
                    : (hasBbRating && showBelowKkmHighlight)
                      ? "bg-rose-50 dark:bg-rose-900/35 text-red-600 dark:text-red-200 font-bold"
                      : "";

                  const isNavHighlighted = highlightedStudentId === String(student.id);
                  return (
                    <React.Fragment key={student.id}>
                      <tr
                        id={student.id}
                        ref={(el) => measureRow(index, el)}
                        data-nav-highlighted={isNavHighlighted ? "true" : undefined}
                        className={`bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 group ${getNavRowHighlightClass(
                          isNavHighlighted,
                          isNavHighlighted ? highlightedIntent : null
                        )}`}
                      >
                        <td
                          id={`cocurricular-cell-${index}--2`}
                          tabIndex={-1}
                          className={`w-[36px] min-w-[36px] max-w-[36px] sm:w-[46px] sm:min-w-[46px] sm:max-w-[46px] lg:w-[50px] lg:min-w-[50px] lg:max-w-[50px] px-1 sm:px-1.5 lg:px-2 py-1.5 lg:py-2 text-center tabular-nums border-b border-slate-200 dark:border-slate-700 sticky left-0 z-20 relative cursor-default select-none ${studentRowHighlight || "bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70"}`}
                          style={getSelectionStyle(index, -2).selectionStyle}
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            if (e.shiftKey) e.preventDefault();
                            handleMouseDownCell(e, index, -2);
                          }}
                          onMouseEnter={() => handleMouseEnterCell(index, -2)}
                        >
                          {index + 1}
                        </td>
                        <th
                          id={`cocurricular-cell-${index}--1`}
                          tabIndex={-1}
                          scope="row"
                          className={`px-2 sm:px-3 lg:px-6 py-2 lg:py-4 font-medium whitespace-normal sm:whitespace-nowrap break-words text-left border-b border-slate-200 dark:border-slate-700 lg:sticky lg:left-[50px] lg:z-20 lg:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] relative cursor-default select-none group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 ${studentRowHighlight ? studentRowHighlight : "text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900"}`}
                          style={getSelectionStyle(index, -1).selectionStyle}
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            if (e.shiftKey) e.preventDefault();
                            handleMouseDownCell(e, index, -1);
                          }}
                          onMouseEnter={() => handleMouseEnterCell(index, -1)}
                        >
                          {student.namaLengkap}
                        </th>
                        {COCURRICULAR_DIMENSIONS.map((dim, dimIndex) => {
                          const rating = cocurricularData[student.id]?.[dimensionField]?.[dim.id] || "";
                          const isRatingBB = rating === "BB";
                          const isRatingPassing = ["MB", "BSH", "SB"].includes(rating);
                          const isRatingInvalid = rating && !["BB", "MB", "BSH", "SB", "-"].includes(rating);

                          let inputHighlightClass = "bg-white shadow-sm border focus:ring-indigo-500 focus:border-indigo-500 relative z-10 ";
                          if (isRatingInvalid) {
                            inputHighlightClass += "border-red-500 ring-1 ring-red-500 bg-rose-100 text-rose-800 font-bold";
                          } else if (isRatingBB) {
                            if (showBelowKkmHighlight) {
                              inputHighlightClass += "border-red-500 ring-2 ring-red-500 bg-rose-50 text-red-700 font-extrabold shadow-sm";
                            } else {
                              inputHighlightClass += "border-red-400 text-red-600 bg-rose-50/50 font-bold";
                            }
                          } else if (isRatingPassing) {
                            inputHighlightClass += "border-green-500 ring-1 ring-green-500 text-emerald-700 bg-emerald-50/20 font-bold";
                          } else {
                            if (showIncompleteHighlight) {
                              inputHighlightClass += "border-red-500 ring-1 ring-red-500 bg-red-50/30 text-red-600 placeholder:text-red-400 font-semibold";
                            } else {
                              inputHighlightClass += "border-slate-300 dark:border-slate-600 text-slate-500";
                            }
                          }

                          const { selectionStyle, isRightmost, isBottommost, showTransparentInput } = getSelectionStyle(index, dimIndex);
                          const isCellHighlighted =
                            isNavHighlighted &&
                            highlightedCellId === `cocurricular-cell-${index}-${dimIndex}`;

                          return (
                            <td
                              key={dim.id}
                              tabIndex={-1}
                              className={`relative px-1.5 sm:px-2 lg:px-3 py-1.5 lg:py-2 border-b border-slate-200 dark:border-slate-700 text-center align-middle transition-colors ${getNavCellHighlightClass(
                                isCellHighlighted,
                                isCellHighlighted ? highlightedIntent : null
                              )}`}
                              style={selectionStyle}
                              onMouseDown={(e) => {
                                const target = e.target as HTMLElement;
                                if (target && target.tagName === "INPUT") return;
                                if (e.button !== 0) return;
                                if (e.shiftKey) e.preventDefault();
                                handleMouseDownCell(e, index, dimIndex);
                              }}
                              onMouseEnter={() => handleMouseEnterCell(index, dimIndex)}
                            >
                              <input
                                type="text"
                                id={`cocurricular-cell-${index}-${dimIndex}`}
                                value={rating}
                                onChange={(e) => handleRatingChange(student.id, dim.id, e.target.value)}
                                onPaste={(e) => handlePaste(e, student.id, dim.id)}
                                onFocus={() => handleFocusCell(index, dimIndex)}
                                onMouseDown={(e) => {
                                  if (e.button !== 0) return;
                                  handleMouseDownCell(e, index, dimIndex);
                                }}
                                className={`block w-14 sm:w-11 mx-auto px-1 py-1.5 sm:py-1 text-center text-sm uppercase rounded-md transition-all ${
                                  showTransparentInput
                                    ? "bg-transparent border-transparent shadow-[none_!important] outline-none focus:outline-none focus:ring-0 relative z-10 font-bold"
                                    : inputHighlightClass
                                }`}
                                placeholder="-"
                              />
                              {isBottommost && isRightmost && (
                                <div className="absolute bottom-[-3px] right-[-3px] w-2 h-2 bg-indigo-600 border border-white z-10"></div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </React.Fragment>
                  );
                })}
                {bottomSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={2 + COCURRICULAR_DIMENSIONS.length} style={{ height: `${bottomSpacerHeight}px`, padding: 0, border: 0 }} />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataKokurikulerPage;
