import React, { useCallback } from "react";
import { EmptyState } from "./EmptyState";
import { TableHistoryToolbar } from "./ui/TableHistoryToolbar";
import { useDataAbsensiPageLogic } from "./DataAbsensi/useDataAbsensiPageLogic";
import {
  useTableNavigationHighlight,
  getNavRowHighlightClass,
  getNavCellHighlightClass,
} from "../hooks/useNavigationHighlight";

const DataAbsensiPage = (props: any) => {
  const {
    students,
    getAttendanceForStudent,
    isSelecting,
    setIsSelecting,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleAttendanceChange,
    handlePaste,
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
  } = useDataAbsensiPageLogic(props);

  const getRowId = useCallback((student: any) => String(student.id), []);
  const resolveTargetControl = useCallback(
    (student: any, rowIndex: number) => {
      const studentAtt = getAttendanceForStudent(student.id);
      const absensiFields = ["sakit", "izin", "alpa"] as const;
      let targetColIdx = absensiFields.findIndex((f) => {
        const val = studentAtt[f];
        return val === null || val === undefined || String(val).trim() === "";
      });
      if (targetColIdx === -1) targetColIdx = 0;

      return {
        elementId: `cell-${rowIndex}-${targetColIdx}`,
        fallbackElementId: `cell-${rowIndex}-0`,
        cellRow: rowIndex,
        cellCol: targetColIdx,
        focusGridCell: true,
      };
    },
    [getAttendanceForStudent]
  );

  const { highlightedStudentId, highlightedCellId, highlightedIntent } =
    useTableNavigationHighlight({
      page: "DATA_ABSENSI",
      rows: students,
      getRowId,
      scrollToIndex,
      resolveTargetControl,
      onFocusCell: handleFocusCell,
    });

  return (
    <div className="flex flex-col gap-2 lg:gap-3">
      <div className="flex-shrink-0">
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Data Absensi</h2>
        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          Catat jumlah ketidakhadiran siswa selama satu semester. Kosongkan kolom jika tidak ada ketidakhadiran.
        </p>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Data absensi tidak dapat dikelola karena belum ada siswa di kelas ini. Silakan tambahkan siswa di halaman 'Data Siswa' terlebih dahulu."
          primaryActionLabel="Isi Data Siswa"
          onPrimaryAction={() => props.setActivePage && props.setActivePage('DATA_SISWA')}
        />
      ) : (
        <div
          ref={tableContainerRef}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm flex flex-col sticky top-0 z-20 max-h-[calc(100dvh-7.25rem)] sm:max-h-[calc(100dvh-7.5rem)] lg:max-h-[calc(100dvh-9.5rem)] overflow-hidden"
          onMouseLeave={() => {
            if (isSelecting) setIsSelecting(false);
          }}
        >
          <TableHistoryToolbar
            scopeId="absensi"
            groupLabel="Riwayat perubahan data absensi"
            canUndo={canUndo}
            canRedo={canRedo}
            undoLabel={undoLabel}
            redoLabel={redoLabel}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
          <div ref={scrollContainerRef} className="flex-1 overflow-auto select-none absensi-table-container">
            <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400 border-separate border-spacing-0">
              <thead className="text-xs text-slate-700 dark:text-slate-200 uppercase bg-slate-100 dark:bg-slate-800 sticky top-0 z-30">
                <tr>
                  <th
                    scope="col"
                    className="w-[40px] min-w-[40px] max-w-[40px] sm:w-[50px] sm:min-w-[50px] sm:max-w-[50px] px-1.5 sm:px-2 py-3 text-center sticky left-0 top-0 z-40 bg-slate-100 dark:bg-slate-800 shadow-[4px_0_8px_-2px_rgba(0,0,0,0.1)] lg:shadow-none border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                    style={getSelectionStyle(-1, -2).selectionStyle}
                    onMouseDown={(e: any) => {
                      if (e.button !== 0) return;
                      handleMouseDownCell(e, -1, -2);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, -2)}
                  >
                    No
                  </th>
                  <th
                    scope="col"
                    className="px-3 sm:px-4 py-3 border-b border-slate-200 dark:border-slate-700 w-[135px] min-w-[135px] max-w-[165px] sm:w-auto sm:min-w-[200px] sm:max-w-[300px] sticky top-0 lg:left-[50px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 shadow-none lg:shadow-[4px_0_8px_-2px_rgba(0,0,0,0.08)] relative cursor-default select-none"
                    style={getSelectionStyle(-1, -1).selectionStyle}
                    onMouseDown={(e: any) => {
                      if (e.button !== 0) return;
                      handleMouseDownCell(e, -1, -1);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, -1)}
                  >
                    Nama Lengkap
                  </th>
                  {["Sakit (S)", "Izin (I)", "Alpa (A)"].map((colName, cIndex) => (
                    <th
                      key={colName}
                      scope="col"
                      className="px-2 sm:px-4 py-3 text-center border-b border-slate-200 dark:border-slate-700 whitespace-nowrap relative cursor-default select-none"
                      style={getSelectionStyle(-1, cIndex).selectionStyle}
                      onMouseDown={(e: any) => {
                        if (e.button !== 0) return;
                        handleMouseDownCell(e, -1, cIndex);
                      }}
                      onMouseEnter={() => handleMouseEnterCell(-1, cIndex)}
                    >
                      {colName}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="px-3 sm:px-6 py-3 text-center border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                    style={getSelectionStyle(-1, 3).selectionStyle}
                    onMouseDown={(e: any) => {
                      if (e.button !== 0) return;
                      handleMouseDownCell(e, -1, 3);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, 3)}
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {topSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={6} style={{ height: `${topSpacerHeight}px`, padding: 0, border: 0 }} />
                  </tr>
                )}
                {students.slice(startIndex, endIndex + 1).map((student: any, sliceIdx: number) => {
                  const index = startIndex + sliceIdx;
                  const studentAtt = getAttendanceForStudent(student.id);
                  const total = (studentAtt.sakit ?? 0) + (studentAtt.izin ?? 0) + (studentAtt.alpa ?? 0);
                  
                  const isNavHighlighted = highlightedStudentId === String(student.id);

                  return (
                    <tr
                      key={student.id}
                      id={student.id}
                      ref={(el) => measureRow(index, el)}
                      data-nav-highlighted={isNavHighlighted ? "true" : undefined}
                      className={`bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 focus-within:bg-slate-50 dark:focus-within:bg-slate-800/70 group ${getNavRowHighlightClass(
                        isNavHighlighted,
                        isNavHighlighted ? highlightedIntent : null
                      )}`}
                    >
                      <td
                        id={`cell-${index}--2`}
                        tabIndex={-1}
                        className="w-[36px] min-w-[36px] max-w-[36px] sm:w-[46px] sm:min-w-[46px] sm:max-w-[46px] lg:w-[50px] lg:min-w-[50px] lg:max-w-[50px] px-1 sm:px-1.5 lg:px-2 py-1.5 sm:py-2 lg:py-4 text-center tabular-nums sticky left-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-focus-within:bg-slate-50 dark:group-focus-within:bg-slate-800/70 shadow-[4px_0_8px_-2px_rgba(0,0,0,0.1)] lg:shadow-none border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                        style={getSelectionStyle(index, -2).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, index, -2);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(index, -2)}
                      >
                        {index + 1}
                      </td>
                      <th
                        id={`cell-${index}--1`}
                        tabIndex={-1}
                        scope="row"
                        className="px-2 sm:px-3 lg:px-4 py-1.5 sm:py-2 lg:py-4 font-medium text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 w-[130px] min-w-[125px] max-w-[160px] sm:w-auto sm:min-w-[190px] sm:max-w-[300px] break-words lg:sticky lg:left-[50px] z-10 lg:z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-focus-within:bg-slate-50 dark:group-focus-within:bg-slate-800/70 shadow-none lg:shadow-[4px_0_8px_-2px_rgba(0,0,0,0.08)] relative cursor-default select-none"
                        style={getSelectionStyle(index, -1).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, index, -1);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(index, -1)}
                      >
                        {student.namaLengkap}
                      </th>
                      {["sakit", "izin", "alpa"].map((field, cIndex) => {
                        const { selectionStyle, showTransparentInput } = getSelectionStyle(index, cIndex);
                        const isCellHighlighted =
                          isNavHighlighted && highlightedCellId === `cell-${index}-${cIndex}`;

                        return (
                          <td
                            key={field}
                            tabIndex={-1}
                            className={`px-1.5 sm:px-2 lg:px-4 py-1.5 lg:py-2 text-center border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-focus-within:bg-slate-50 dark:group-focus-within:bg-slate-800/70 ${getNavCellHighlightClass(
                              isCellHighlighted,
                              isCellHighlighted ? highlightedIntent : null
                            )}`}
                            style={selectionStyle}
                            onMouseDown={(e: any) => {
                              if (e.target.tagName === "INPUT") return;
                              if (e.button !== 0) return;
                              handleMouseDownCell(e, index, cIndex);
                            }}
                            onMouseEnter={() => handleMouseEnterCell(index, cIndex)}
                          >
                            <input
                              id={`cell-${index}-${cIndex}`}
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={studentAtt[field as keyof typeof studentAtt] ?? ""}
                              onChange={(e: any) => {
                                const val = e.target.value;
                                const hasSeparators = /[\n\r\t;]/.test(val) || (/\s+/.test(val.trim()) && val.trim().split(/\s+/).length > 1);
                                if (hasSeparators) {
                                  handlePaste({
                                    preventDefault: () => {},
                                    clipboardData: {
                                      getData: () => val
                                    }
                                  }, student.id, field);
                                  return;
                                }
                                if (val === "" || /^\d*$/.test(val)) {
                                  handleAttendanceChange(student.id, field, val);
                                }
                              }}
                              onFocus={() => handleFocusCell(index, cIndex)}
                              onPaste={(e) => handlePaste(e, student.id, field)}
                              className={`w-14 sm:w-16 lg:w-20 p-1 sm:p-1.5 lg:p-2 text-center tabular-nums rounded-lg transition-all relative z-10 ${
                                showTransparentInput
                                  ? "bg-white border-transparent shadow-none focus:outline-none focus:ring-0"
                                  : `bg-white border shadow-sm focus:ring-indigo-500 focus:border-indigo-500 ${
                                      studentAtt[field as keyof typeof studentAtt] !== null &&
                                      studentAtt[field as keyof typeof studentAtt] !== undefined &&
                                      studentAtt[field as keyof typeof studentAtt] !== ""
                                        ? "border-green-500 ring-1 ring-green-500"
                                        : "border-red-500 ring-1 ring-red-500"
                                    }`
                              }`}
                              aria-label={`Jumlah ${field} untuk ${student.namaLengkap}`}
                              onMouseDown={(e: any) => {
                                if (e.button !== 0) return;
                                handleMouseDownCell(e, index, cIndex);
                              }}
                            />
                          </td>
                        );
                      })}
                      <td
                        id={`cell-${index}-3`}
                        tabIndex={-1}
                        className="px-2 sm:px-3 lg:px-6 py-1.5 sm:py-2 lg:py-4 text-center font-semibold tabular-nums text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 group-focus-within:bg-slate-50 dark:group-focus-within:bg-slate-800/70"
                        style={getSelectionStyle(index, 3).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, index, 3);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(index, 3)}
                      >
                        {total}
                      </td>
                    </tr>
                  );
                })}
                {bottomSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={6} style={{ height: `${bottomSpacerHeight}px`, padding: 0, border: 0 }} />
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

export default DataAbsensiPage;
