import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { studentFieldDefinitions } from '../../constants';
import { processImageWithWorker } from '../../workers/workerManager';
import {
    computeCursorInsertResult,
    isEditableTextControlElement,
    resolvePasteIntent,
    restoreInputCaretPosition,
} from '../../utils/clipboard';
import { useGridSelection } from '../../hooks/useGridSelection';
import { useTableVirtualizer } from '../../hooks/useTableVirtualizer';
import { useStudentsStore } from '../../stores/useStudentsStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useNilaiStore } from '../../stores/useNilaiStore';
import { useAttendanceStore } from '../../stores/useAttendanceStore';
import { useNotesStore } from '../../stores/useNotesStore';
import { useExtracurricularStore } from '../../stores/useExtracurricularStore';
import { useCocurricularStore } from '../../stores/useCocurricularStore';
import { useFormativeStore } from '../../stores/useFormativeStore';
import { registerPendingFlush } from '../../utils/dataIntegrity';
import { dataURLToBlob, saveStudentPhotoBlob } from '../../utils/imageDB';
import { useTableUndoRedo } from '../../hooks/useTableUndoRedo';
import {
    cloneHistoryValue,
    useTableHistoryStore,
} from '../../stores/useTableHistoryStore';

const emptyStudent = studentFieldDefinitions.reduce((acc, field) => {
    acc[field.key] = '';
    return acc;
}, {});

export const useDataSiswaPageLogic = (props) => {
    const {
        students: propStudents,
        namaKelas: propNamaKelas,
        onBulkSaveStudents: propOnBulkSaveStudents,
        onDeleteStudent: propOnDeleteStudent,
        showToast
    } = props;

    const { storeStudents, setStoreStudents, studentPhotoUrls } = useStudentsStore(
        useShallow((state) => ({
            storeStudents: state.students,
            setStoreStudents: state.setStudents,
            studentPhotoUrls: state.studentPhotoUrls,
        }))
    );
    const storeSettings = useSettingsStore(useShallow((state) => state.settings));

    const students = propStudents || storeStudents;
    const settings = storeSettings;
    const namaKelas = propNamaKelas || settings?.nama_kelas || '';
    const onBulkSaveStudents = propOnBulkSaveStudents || setStoreStudents;

    const onDeleteStudent = propOnDeleteStudent || ((studentId) => {
        useStudentsStore.getState().deleteStudent(studentId);
        useNilaiStore.getState().setGrades((prev) => prev.filter((g) => g.studentId !== studentId));
        useAttendanceStore.getState().setAttendance((prev) => prev.filter((a) => a.studentId !== studentId));
        useNotesStore.getState().setNotes((prev) => {
            const newNotes = { ...prev };
            delete newNotes[studentId];
            delete newNotes[`${studentId}_Genap`];
            return newNotes;
        });
        useExtracurricularStore.getState().setStudentExtracurriculars((prev) =>
            prev.filter((e) => e.studentId !== studentId)
        );
        useCocurricularStore.getState().setCocurricularData((prev) => {
            const next = { ...prev };
            delete next[studentId];
            return next;
        });
        useFormativeStore.getState().setFormativeJournal((prev) => {
            const next = { ...prev };
            delete next[studentId];
            return next;
        });
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [studentToDelete, setStudentToDelete] = useState<any | null>(null);
    const [localStudents, setLocalStudents] = useState(students || []);
    const localStudentsRef = useRef(localStudents);
    const syncTimerRef = useRef<any>(null);
    const isDirtyRef = useRef(false);
    const isMountedRef = useRef(true);
    const tableContainerRef = useRef<HTMLDivElement | null>(null);
    const pendingHistoryBaselineRef = useRef<{
        before: any[];
        label: string;
        coalesceKey: string;
    } | null>(null);

    const flushPendingStudents = useCallback(() => {
        if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
            syncTimerRef.current = null;
        }
        if (isDirtyRef.current) {
            isDirtyRef.current = false;
            const latest = localStudentsRef.current;
            if (pendingHistoryBaselineRef.current) {
                const { before, label, coalesceKey } = pendingHistoryBaselineRef.current;
                pendingHistoryBaselineRef.current = null;
                useTableHistoryStore
                    .getState()
                    .recordHistory('siswa', label, before, latest, coalesceKey);
            }
            onBulkSaveStudents(latest);
        } else {
            pendingHistoryBaselineRef.current = null;
        }
    }, [onBulkSaveStudents]);

    useEffect(() => {
        isMountedRef.current = true;
        const unregister = registerPendingFlush('dataSiswa', flushPendingStudents);
        return () => {
            isMountedRef.current = false;
            unregister();
            flushPendingStudents();
        };
    }, [flushPendingStudents]);

    useEffect(() => {
        if (!isDirtyRef.current) {
            localStudentsRef.current = students || [];
            setLocalStudents(students || []);
        }
    }, [students]);

    const commitStudentsImmediate = useCallback(
        (
            nextStudents: any[],
            historyMeta?: { label: string; coalesceKey?: string }
        ) => {
            if (syncTimerRef.current) {
                clearTimeout(syncTimerRef.current);
                syncTimerRef.current = null;
            }
            isDirtyRef.current = false;
            pendingHistoryBaselineRef.current = null;
            const prevStudents = localStudentsRef.current;
            localStudentsRef.current = nextStudents;
            setLocalStudents(nextStudents);
            if (historyMeta) {
                useTableHistoryStore
                    .getState()
                    .recordHistory(
                        'siswa',
                        historyMeta.label,
                        prevStudents,
                        nextStudents,
                        historyMeta.coalesceKey
                    );
            }
            onBulkSaveStudents(nextStudents);
        },
        [onBulkSaveStudents]
    );

    const applyStudentsSnapshot = useCallback(
        (snapshot: any[]) => {
            if (syncTimerRef.current) {
                clearTimeout(syncTimerRef.current);
                syncTimerRef.current = null;
            }
            isDirtyRef.current = false;
            pendingHistoryBaselineRef.current = null;
            localStudentsRef.current = snapshot;
            setLocalStudents(snapshot);
            onBulkSaveStudents(snapshot);
        },
        [onBulkSaveStudents]
    );

    const {
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        handleUndo,
        handleRedo,
    } = useTableUndoRedo<any[]>({
        scope: 'siswa',
        tableContainerRef,
        onBeforeApply: flushPendingStudents,
        onApplySnapshot: applyStudentsSnapshot,
        showToast,
    });

    const nameField = useMemo(() => studentFieldDefinitions.find(f => f.key === 'namaLengkap'), []);
    const otherFields = useMemo(() => studentFieldDefinitions.filter(f => f.key !== 'namaLengkap'), []);
    
    const allEditableFields = useMemo(() => [nameField, ...otherFields], [nameField, otherFields]);

    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const getStudentRowKey = useCallback(
        (idx: number) => localStudents[idx]?.id ?? idx,
        [localStudents]
    );

    const {
        startIndex,
        endIndex,
        topSpacerHeight,
        bottomSpacerHeight,
        measureRow,
        scrollToIndex,
    } = useTableVirtualizer({
        count: localStudents.length,
        scrollContainerRef,
        estimateRowHeight: 88,
        overscan: 8,
        getItemKey: getStudentRowKey,
    });

    const onGridPasteRef = useRef<((e: ClipboardEvent, anchor: { r: number; c: number }) => void) | null>(null);

    const {
        selectionBounds,
        isSelecting,
        setIsSelecting,
        getSelectionBounds,
        getSelectionStyle,
        handleMouseDownCell,
        handleMouseEnterCell,
        handleFocusCell
    } = useGridSelection({
        rowsCount: localStudents.length,
        colsCount: allEditableFields.length,
        minColIndex: -1,
        containerClass: 'siswa-table-container',
        onEnsureRowVisible: scrollToIndex,
        onGridPaste: (e, anchor) => onGridPasteRef.current?.(e, anchor),
        onDeleteSelection: (bounds) => {
            flushPendingStudents();
            let updatedCount = 0;
            const newStudents = localStudentsRef.current.map((s) => ({ ...s }));
            for (let r = bounds.minR; r <= bounds.maxR; r++) {
                for (let c = bounds.minC; c <= bounds.maxC; c++) {
                    if (r >= 0 && c >= 0) {
                        const fieldDef = allEditableFields[c];
                        if (fieldDef && fieldDef.type !== 'photo') {
                            const student = newStudents[r];
                            if (student && student[fieldDef.key] !== "") {
                                student[fieldDef.key] = "";
                                updatedCount++;
                            }
                        }
                    }
                }
            }
            if (updatedCount > 0) {
                commitStudentsImmediate(newStudents, {
                    label: `Hapus ${updatedCount} data siswa`,
                });
                if (showToast) showToast(`${updatedCount} data berhasil dihapus.`, "success");
            }
        }
    });

    useEffect(() => {
        const handleCopyGlobal = (e) => {
            const bounds = getSelectionBounds();
            if (!bounds) return;

            if (bounds.minR === bounds.maxR && bounds.minC === bounds.maxC) {
                if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "SELECT")) {
                    return;
                }
            }

            let tsv = "";
            for (let r = bounds.minR; r <= bounds.maxR; r++) {
                let rowData = [];
                for (let c = bounds.minC; c <= bounds.maxC; c++) {
                    if (r === -1) {
                        if (c === -1) rowData.push("No");
                        else {
                            const field = allEditableFields[c];
                            rowData.push(field ? field.label : "");
                        }
                    } else {
                        const student = localStudents[r];
                        if (student) {
                            if (c === -1) {
                                rowData.push(r + 1);
                            } else {
                                const field = allEditableFields[c];
                                if (field && field.type !== 'photo') {
                                    rowData.push(student[field.key] || "");
                                } else {
                                    rowData.push(""); 
                                }
                            }
                        }
                    }
                }
                tsv += rowData.join("\t") + "\n";
            }

            if (tsv) {
                e.preventDefault();
                e.clipboardData.setData("text/plain", tsv.trimEnd());
                if (showToast) {
                    showToast("Berhasil disalin ke clipboard", "success");
                }
            }
        };

        document.addEventListener("copy", handleCopyGlobal);
        return () => document.removeEventListener("copy", handleCopyGlobal);
    }, [getSelectionBounds, localStudents, allEditableFields, showToast]);

    const handleBulkPhotoUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        
        showToast(`Memproses ${files.length} foto di latar belakang...`, "info");

        const handleBeforeUnload = (evt: BeforeUnloadEvent) => {
            evt.preventDefault();
            evt.returnValue = 'Proses pengolahan foto sedang berjalan. Yakin ingin meninggalkan halaman?';
            return evt.returnValue;
        };

        if (files.length > 2 && typeof window !== 'undefined') {
            window.addEventListener('beforeunload', handleBeforeUnload);
        }
        
        const baseStudents = localStudentsRef.current || [];
        let hasInlinePhotoStrip = false;
        const strippedStudentIds = new Set<string>();
        let processedCount = 0;
        
        try {
            for (const file of files) {
                if (!isMountedRef.current) break;
                if (!(file as File).type.startsWith('image/')) continue;
                
                const match = (file as File).name.match(/\d+/);
                if (match) {
                    const number = parseInt(match[0], 10);
                    if (number > 0 && number <= baseStudents.length) {
                        const targetStudent = baseStudents[number - 1];
                        if (!targetStudent?.id) continue;
                        try {
                            const base64Data = await processImageWithWorker(file as File, 354, 472, 0.9);
                            if (!isMountedRef.current) break;
                            const blob = dataURLToBlob(base64Data);
                            const blobUrl = await saveStudentPhotoBlob(String(targetStudent.id), blob);
                            useStudentsStore.getState().setStudentPhotoUrl(String(targetStudent.id), blobUrl);
                            if (targetStudent.foto) {
                                hasInlinePhotoStrip = true;
                                strippedStudentIds.add(String(targetStudent.id));
                            }
                            processedCount++;
                        } catch (error) {
                            console.error(`Failed to process photo ${(file as File).name}`, error);
                        }
                    }
                }
            }
            
            if (isMountedRef.current) {
                if (hasInlinePhotoStrip) {
                    const cleanedStudents = (localStudentsRef.current || []).map((st: any) => {
                        if (!st?.id || !strippedStudentIds.has(String(st.id))) return st;
                        const copy = { ...st };
                        delete copy.foto;
                        return copy;
                    });
                    commitStudentsImmediate(cleanedStudents);
                }
                
                if (processedCount > 0) {
                    showToast(`Berhasil memproses ${processedCount} foto siswa.`, "success");
                } else {
                    showToast("Tidak ada foto yang terpeta ke nomor absen. Pastikan nama file mengandung nomor absen.", "error");
                }
            }
        } finally {
            if (typeof window !== 'undefined') {
                window.removeEventListener('beforeunload', handleBeforeUnload);
            }
            if (e.target) e.target.value = '';
        }
    };

    const handleAddNew = () => {
        flushPendingStudents();
        setIsModalOpen(true);
    };
    
    const handleBulkAdd = (count) => {
        flushPendingStudents();
        const newStudents = [];
        const timestamp = Date.now();
        for (let i = 0; i < count; i++) {
            newStudents.push({
                ...emptyStudent,
                id: `student_${timestamp}_${i}`
            });
        }
        
        const updatedStudents = [...localStudentsRef.current, ...newStudents];
        commitStudentsImmediate(updatedStudents, {
            label: `Tambah ${count} baris siswa`,
        });
        showToast(`${count} baris siswa baru berhasil ditambahkan.`, 'success');
    };

    const handleMoveStudent = (index, direction) => {
        flushPendingStudents();
        const base = localStudentsRef.current;
        if ((direction === -1 && index === 0) || (direction === 1 && index === base.length - 1)) return;
        
        const newStudents = [...base];
        const temp = newStudents[index];
        newStudents[index] = newStudents[index + direction];
        newStudents[index + direction] = temp;
        
        commitStudentsImmediate(newStudents, {
            label: 'Pindah urutan siswa',
        });
    };

    const handleDelete = (studentId) => {
        flushPendingStudents();
        const student =
            localStudentsRef.current.find((s) => s.id === studentId) ||
            students.find((s) => s.id === studentId);
        if (student) {
            setStudentToDelete(student);
        }
    };

    const confirmDeleteStudent = () => {
        if (!studentToDelete) return;
        flushPendingStudents();
        isDirtyRef.current = false;
        pendingHistoryBaselineRef.current = null;
        const deletedId = String(studentToDelete.id);
        onDeleteStudent(studentToDelete.id);
        useTableHistoryStore.getState().clearScopeHistory('siswa');
        useTableHistoryStore.getState().pruneStudentFromDependentScopes(deletedId);
        setStudentToDelete(null);
        if (showToast) showToast('Siswa berhasil dihapus.', 'success');
    };

    const cancelDeleteStudent = () => {
        setStudentToDelete(null);
    };

    const handleInputChange = (studentId, fieldKey, value) => {
        const nextCoalesceKey = `siswa:${studentId}:${fieldKey}`;
        if (
            isDirtyRef.current &&
            pendingHistoryBaselineRef.current &&
            pendingHistoryBaselineRef.current.coalesceKey !== nextCoalesceKey
        ) {
            flushPendingStudents();
        }
        if (!pendingHistoryBaselineRef.current) {
            const fieldLabel =
                allEditableFields.find((f) => f?.key === fieldKey)?.label || fieldKey;
            pendingHistoryBaselineRef.current = {
                before: cloneHistoryValue(localStudentsRef.current),
                label: `Ubah ${fieldLabel}`,
                coalesceKey: nextCoalesceKey,
            };
        }

        const nextStudents = localStudentsRef.current.map((s) =>
            s.id === studentId ? { ...s, [fieldKey]: value } : s
        );
        localStudentsRef.current = nextStudents;
        isDirtyRef.current = true;
        setLocalStudents(nextStudents);

        if (syncTimerRef.current) {
            clearTimeout(syncTimerRef.current);
        }
        syncTimerRef.current = setTimeout(() => {
            flushPendingStudents();
        }, 500);
    };

    const handleInputBlur = () => {
        flushPendingStudents();
    };

    const handlePaste = async (e: any, startStudentId: string, startFieldKey: string) => {
        const rawTarget = (e?.currentTarget || e?.target) as HTMLElement | null;
        const targetEl = isEditableTextControlElement(rawTarget) ? rawTarget : null;
        const selStart = targetEl ? targetEl.selectionStart : null;
        const selEnd = targetEl ? targetEl.selectionEnd : null;
        const currentVal = targetEl ? targetEl.value : '';

        if (e?.preventDefault) {
            e.preventDefault();
        }

        const bounds = getSelectionBounds();
        const hasMultiCellSelection = Boolean(bounds && (bounds.maxR > bounds.minR || bounds.maxC > bounds.minC));
        const intent = await resolvePasteIntent(e, {
            hasMultiCellSelection,
            allowSemicolonGridSplit: false,
            allowWhitespaceNumericGridSplit: false,
            activeElement: targetEl,
        });

        if (intent.mode === 'cursor' && targetEl) {
            const { nextValue, nextCaret } = computeCursorInsertResult(
                currentVal,
                selStart,
                selEnd,
                intent.text,
            );
            handleInputChange(startStudentId, startFieldKey, nextValue);
            restoreInputCaretPosition(targetEl, nextCaret);
            return;
        }

        const pasteData = intent.text;
        if (!pasteData) return;

        let rows = pasteData.split(/\r\n|\n|\r/);
        if (rows.length > 0 && rows[rows.length - 1] === '') {
            rows.pop();
        }

        if (rows.length === 0) return;

        flushPendingStudents();
        const baseStudents = localStudentsRef.current;
        const startStudentIndex = baseStudents.findIndex(s => s.id === startStudentId);
        const startFieldIndex = allEditableFields.findIndex(f => f.key === startFieldKey);

        if (startStudentIndex === -1 || startFieldIndex === -1) return;

        const newStudents = [...baseStudents];
        let updatedCount = 0;

        rows.forEach((row, rIndex) => {
            const currentStudentIndex = startStudentIndex + rIndex;
            if (currentStudentIndex >= newStudents.length) return;

            const columns = row.split('\t');

            columns.forEach((value, cIndex) => {
                const currentFieldIndex = startFieldIndex + cIndex;
                if (currentFieldIndex >= allEditableFields.length) return;

                const targetField = allEditableFields[currentFieldIndex];
                if (!targetField || targetField.type === 'photo') return;
                const rawValue = value.trim();

                newStudents[currentStudentIndex] = {
                    ...newStudents[currentStudentIndex],
                    [targetField.key]: rawValue
                };
                updatedCount++;
            });
        });

        if (updatedCount > 0) {
            commitStudentsImmediate(newStudents, {
                label: `Tempel ${updatedCount} data siswa`,
            });
            showToast(`${updatedCount} data berhasil ditempel (paste).`, 'success');
        }
    };

    onGridPasteRef.current = (e, anchor) => {
        const student = localStudentsRef.current[anchor.r];
        const field = allEditableFields[anchor.c];
        if (!student || !field || field.type === 'photo') return;
        handlePaste(e, student.id, field.key);
    };

    return {
        students: localStudents,
        studentPhotoUrls,
        namaKelas,
        isModalOpen,
        setIsModalOpen,
        handleAddNew,
        handleBulkAdd,
        handleMoveStudent,
        handleDelete,
        studentToDelete,
        confirmDeleteStudent,
        cancelDeleteStudent,
        handleInputChange,
        handleInputBlur,
        handlePaste,
        handleBulkPhotoUpload,
        selectionBounds,
        isSelecting,
        setIsSelecting,
        getSelectionStyle,
        handleMouseDownCell,
        handleMouseEnterCell,
        handleFocusCell,
        nameField,
        otherFields,
        allEditableFields,
        setLocalStudents,
        onBulkSaveStudents,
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
    };
};
