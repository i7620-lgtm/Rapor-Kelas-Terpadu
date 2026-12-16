import React, { useCallback } from "react";
import { EmptyState } from "./EmptyState";
import { TableHistoryToolbar } from "./ui/TableHistoryToolbar";
import { useDataEkstrakurikulerPageLogic, MAX_EXTRA_FIELDS } from "./DataEkstrakurikuler/useDataEkstrakurikulerPageLogic";
import {
  useTableNavigationHighlight,
  getNavRowHighlightClass,
  getNavCellHighlightClass,
} from "../hooks/useNavigationHighlight";

const DataEkstrakurikulerPage = (props: any) => {
  const {
    students,
    activeExtracurriculars,
    studentExtracurriculars,
    isSelecting,
    setIsSelecting,
    getSelectionStyle,
    handleMouseDownCell,
    handleMouseEnterCell,
    handleFocusCell,
    handleAssignmentChange,
    handleDescriptionChange,
    handlePasteActivity,
    handlePasteDescription,
    studentExtraByIdMap,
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
  } = useDataEkstrakurikulerPageLogic(props);

  const getRowId = useCallback((student: any) => String(student.id), []);
  const resolveTargetControl = useCallback(
    (student: any, rowIndex: number) => {
      const studentExtra =
        studentExtraByIdMap.get(student.id) ||
        studentExtracurriculars.find((se: any) => se.studentId === student.id);
      const assigned = studentExtra?.assignedActivities || [];
      let targetColIdx = -1;

      for (let i = 0; i < MAX_EXTRA_FIELDS; i++) {
        const actId = assigned[i];
        if (actId && (!studentExtra?.descriptions?.[actId] || !String(studentExtra.descriptions[actId]).trim())) {
          targetColIdx = i * 2 + 1;
          break;
        }
      }
      if (targetColIdx === -1) {
        for (let i = 0; i < MAX_EXTRA_FIELDS; i++) {
          if (!assigned[i]) {
            targetColIdx = i * 2;
            break;
          }
        }
      }
      if (targetColIdx === -1) targetColIdx = 0;

      return {
        elementId: `cell-${rowIndex}-${targetColIdx}`,
        fallbackElementId: `cell-${rowIndex}-0`,
        cellRow: rowIndex,
        cellCol: targetColIdx,
        focusGridCell: true,
      };
    },
    [studentExtraByIdMap, studentExtracurriculars]
  );

  const { highlightedStudentId, highlightedCellId, highlightedIntent } =
    useTableNavigationHighlight({
      page: "DATA_EKSTRAKURIKULER",
      rows: students,
      getRowId,
      scrollToIndex,
      resolveTargetControl,
      onFocusCell: handleFocusCell,
    });

  return (
    <div className="flex flex-col gap-2 lg:gap-3">
      <div className="flex-shrink-0">
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Data Ekstrakurikuler</h2>
        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Kelola kegiatan ekstrakurikuler yang diikuti oleh siswa.</p>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada data siswa"
          description="Data Ekstrakurikuler tidak dapat dikelola karena belum ada siswa di kelas ini. Silakan tambahkan siswa di halaman 'Data Siswa' terlebih dahulu."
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
            scopeId="ekstrakurikuler"
            groupLabel="Riwayat perubahan data ekstrakurikuler"
            canUndo={canUndo}
            canRedo={canRedo}
            undoLabel={undoLabel}
            redoLabel={redoLabel}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
          <div ref={scrollContainerRef} className="flex-1 overflow-auto select-none ekstra-table-container">
            <table className="w-full text-sm text-left text-slate-500 dark:text-slate-400 border-separate border-spacing-0">
              <thead className="text-xs text-slate-700 dark:text-slate-200 uppercase bg-slate-100 dark:bg-slate-800 sticky top-0 z-30">
                <tr>
                  <th
                    scope="col"
                    className="w-[40px] min-w-[40px] max-w-[40px] sm:w-[50px] sm:min-w-[50px] sm:max-w-[50px] px-1.5 sm:px-2 py-3 sticky left-0 top-0 bg-slate-100 dark:bg-slate-800 z-40 text-center border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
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
                    className="px-3 sm:px-6 py-3 w-[135px] min-w-[135px] sm:w-auto sm:min-w-[200px] border-b border-slate-200 dark:border-slate-700 sticky top-0 lg:left-[50px] z-30 lg:z-40 bg-slate-100 dark:bg-slate-800 lg:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] relative cursor-default select-none"
                    style={getSelectionStyle(-1, -1).selectionStyle}
                    onMouseDown={(e: any) => {
                      if (e.button !== 0) return;
                      handleMouseDownCell(e, -1, -1);
                    }}
                    onMouseEnter={() => handleMouseEnterCell(-1, -1)}
                  >
                    Nama Siswa
                  </th>
                  {Array.from({ length: MAX_EXTRA_FIELDS }).map((_, i) => (
                    <React.Fragment key={i}>
                      <th
                        scope="col"
                        className="px-3 sm:px-4 py-3 min-w-[165px] sm:min-w-[200px] border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                        style={getSelectionStyle(-1, i * 2).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, -1, i * 2);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(-1, i * 2)}
                      >
                        {`Ekstrakurikuler ${i + 1}`}
                      </th>
                      <th
                        scope="col"
                        className="px-3 sm:px-4 py-3 min-w-[230px] sm:min-w-[300px] border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none"
                        style={getSelectionStyle(-1, i * 2 + 1).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, -1, i * 2 + 1);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(-1, i * 2 + 1)}
                      >
                        {`Deskripsi ${i + 1}`}
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={2 + MAX_EXTRA_FIELDS * 2} style={{ height: `${topSpacerHeight}px`, padding: 0, border: 0 }} />
                  </tr>
                )}
                {students.slice(startIndex, endIndex + 1).map((student: any, sliceIdx: number) => {
                  const index = startIndex + sliceIdx;
                  const studentExtra =
                    studentExtraByIdMap.get(student.id) ||
                    studentExtracurriculars.find((se: any) => se.studentId === student.id);
                  const allAssignedIdsForStudent = (studentExtra?.assignedActivities || []).filter(Boolean);

                  const isNavHighlighted = highlightedStudentId === String(student.id);

                  return (
                    <tr
                      key={student.id}
                      id={student.id}
                      ref={(el) => measureRow(index, el)}
                      data-nav-highlighted={isNavHighlighted ? "true" : undefined}
                      className={`bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 group ${getNavRowHighlightClass(
                        isNavHighlighted,
                        isNavHighlighted ? highlightedIntent : null
                      )}`}
                    >
                      <td
                        id={`cell-${index}--2`}
                        tabIndex={-1}
                        className="w-[36px] min-w-[36px] max-w-[36px] sm:w-[46px] sm:min-w-[46px] sm:max-w-[46px] lg:w-[50px] lg:min-w-[50px] lg:max-w-[50px] px-1 sm:px-1.5 lg:px-2 py-1.5 lg:py-2 text-center tabular-nums border-b border-slate-200 dark:border-slate-700 sticky left-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70 relative cursor-default select-none"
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
                        className="px-2 sm:px-3 lg:px-6 py-1.5 sm:py-2 lg:py-4 font-medium text-slate-900 dark:text-slate-100 whitespace-normal sm:whitespace-nowrap break-words text-left border-b border-slate-200 dark:border-slate-700 lg:sticky lg:left-[50px] lg:z-20 bg-white dark:bg-slate-900 lg:shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] relative cursor-default select-none group-hover:bg-slate-50 dark:group-hover:bg-slate-800/70"
                        style={getSelectionStyle(index, -1).selectionStyle}
                        onMouseDown={(e: any) => {
                          if (e.button !== 0) return;
                          handleMouseDownCell(e, index, -1);
                        }}
                        onMouseEnter={() => handleMouseEnterCell(index, -1)}
                      >
                        {student.namaLengkap}
                      </th>
                      {Array.from({ length: MAX_EXTRA_FIELDS }).map((_, i) => {
                        const currentAssignedId = studentExtra?.assignedActivities?.[i] || null;

                        const optionsForThisDropdown = activeExtracurriculars.filter(
                          (ex: any) => ex.id === currentAssignedId || !allAssignedIdsForStudent.includes(ex.id),
                        );

                        const colSelectIdx = i * 2;
                        const colDescIdx = i * 2 + 1;
                        const { selectionStyle: styleSelect, showTransparentInput: showTransSelect } = getSelectionStyle(index, colSelectIdx);
                        const { selectionStyle: styleDesc, showTransparentInput: showTransDesc } = getSelectionStyle(index, colDescIdx);
                        const isSelectHighlighted =
                          isNavHighlighted && highlightedCellId === `cell-${index}-${colSelectIdx}`;
                        const isDescHighlighted =
                          isNavHighlighted && highlightedCellId === `cell-${index}-${colDescIdx}`;

                        return (
                          <React.Fragment key={i}>
                            <td
                              tabIndex={-1}
                              className={`px-2 sm:px-3 lg:px-4 py-1.5 lg:py-2 border-b border-slate-200 dark:border-slate-700 relative cursor-default select-none ${getNavCellHighlightClass(
                                isSelectHighlighted,
                                isSelectHighlighted ? highlightedIntent : null
                              )}`}
                              style={styleSelect}
                              onMouseDown={(e: any) => {
                                if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
                                if (e.button !== 0) return;
                                handleMouseDownCell(e, index, colSelectIdx);
                              }}
                              onMouseEnter={() => handleMouseEnterCell(index, colSelectIdx)}
                            >
                              <select
                                id={`cell-${index}-${colSelectIdx}`}
                                value={currentAssignedId || "---"}
                                onChange={(e: any) => handleAssignmentChange(student.id, i, e.target.value)}
                                onFocus={() => handleFocusCell(index, colSelectIdx)}
                                onPaste={(e: any) => handlePasteActivity(e, student.id, i)}
                                className={`w-full p-1.5 lg:p-2 text-xs sm:text-sm rounded-md transition-all relative z-10 ${
                                  showTransSelect
                                    ? "bg-transparent border-transparent shadow-none outline-none focus:outline-none focus:ring-0"
                                    : `bg-white border shadow-sm focus:ring-indigo-500 focus:border-indigo-500 ${
                                        currentAssignedId
                                          ? "border-green-500 ring-1 ring-green-500"
                                          : "border-red-500 ring-1 ring-red-500"
                                      }`
                                }`}
                                onMouseDown={(e: any) => {
                                  if (e.button !== 0) return;
                                  if (e.shiftKey) e.preventDefault();
                                  handleMouseDownCell(e, index, colSelectIdx);
                                }}
                              >
                                <option value="---">--- Pilih ---</option>
                                {optionsForThisDropdown.map((ex: any) => (
                                  <option key={ex.id} value={ex.id}>
                                    {ex.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td
                              id={!currentAssignedId ? `cell-${index}-${colDescIdx}` : undefined}
                              tabIndex={-1}
                              className={`px-2 sm:px-3 lg:px-4 py-1.5 lg:py-2 border-b border-slate-200 relative cursor-default select-none ${getNavCellHighlightClass(
                                isDescHighlighted,
                                isDescHighlighted ? highlightedIntent : null
                              )}`}
                              style={styleDesc}
                              onMouseDown={(e: any) => {
                                if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
                                if (e.button !== 0) return;
                                handleMouseDownCell(e, index, colDescIdx);
                              }}
                              onMouseEnter={() => handleMouseEnterCell(index, colDescIdx)}
                            >
                              {currentAssignedId && (
                                <textarea
                                  id={`cell-${index}-${colDescIdx}`}
                                  value={studentExtra?.descriptions?.[currentAssignedId] || ""}
                                  onChange={(e: any) => handleDescriptionChange(student.id, currentAssignedId, e.target.value)}
                                  onFocus={() => handleFocusCell(index, colDescIdx)}
                                  onPaste={(e: any) => handlePasteDescription(e, student.id, i)}
                                  rows={2}
                                  className={`w-full p-1.5 lg:p-2 text-xs sm:text-sm rounded-md transition-all relative z-10 ${
                                    showTransDesc
                                      ? "bg-transparent border-transparent shadow-none outline-none focus:outline-none focus:ring-0"
                                      : `bg-white border shadow-sm focus:ring-indigo-500 focus:border-indigo-500 ${
                                          studentExtra?.descriptions?.[currentAssignedId] &&
                                          studentExtra.descriptions[currentAssignedId].trim() !== ""
                                            ? "border-green-500 ring-1 ring-green-500"
                                            : "border-red-500 ring-1 ring-red-500"
                                        }`
                                  }`}
                                  onMouseDown={(e: any) => {
                                    if (e.button !== 0) return;
                                    handleMouseDownCell(e, index, colDescIdx);
                                  }}
                                />
                              )}
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  );
                })}
                {bottomSpacerHeight > 0 && (
                  <tr aria-hidden="true" className="pointer-events-none">
                    <td colSpan={2 + MAX_EXTRA_FIELDS * 2} style={{ height: `${bottomSpacerHeight}px`, padding: 0, border: 0 }} />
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

export default DataEkstrakurikulerPage;
