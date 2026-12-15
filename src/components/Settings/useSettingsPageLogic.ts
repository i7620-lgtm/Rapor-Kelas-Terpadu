import React, { useState, useEffect, useCallback, useRef } from 'react';
import { removeImageBackground } from '../../utils/TransliterationUtil';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUiStore } from '../../stores/useUiStore';
import { useClassChangeCascade } from '../../hooks/useClassChangeCascade';
import { registerPendingFlush } from '../../utils/dataIntegrity';
import { getGradeNumber } from '../../utils/nilaiHelpers';
import { moveFocusByFormNavigation } from '../../utils/keyboardNavigation';
import {
    cloneHistoryValue,
    useTableHistoryStore,
} from '../../stores/useTableHistoryStore';
import { useTableUndoRedo } from '../../hooks/useTableUndoRedo';
import {
    IMAGE_KEYS,
    dataURLToBlob,
    deleteImageFromDB,
    getImageDimensions,
    processAndCompressImage,
    saveImageToDB,
} from '../../utils/imageDB';

export interface SettingsHistorySnapshot {
    settings: any;
    subjects: any[];
    extracurriculars: any[];
}

const getFieldReadableLabel = (name: string): string => {
    const labels: Record<string, string> = {
        nama_sekolah: 'Nama Sekolah',
        npsn: 'NPSN',
        nama_dinas_pendidikan: 'Nama Dinas Pendidikan',
        alamat_sekolah: 'Alamat Sekolah',
        desa_kelurahan: 'Desa/Kelurahan',
        kecamatan: 'Kecamatan',
        kota_kabupaten: 'Kota/Kabupaten',
        provinsi: 'Provinsi',
        kode_pos: 'Kode Pos',
        email_sekolah: 'Email Sekolah',
        telepon_sekolah: 'Telepon Sekolah',
        website_sekolah: 'Website Sekolah',
        faksimile: 'Faksimile',
        show_aksara_bali: 'Tampilan Aksara Bali',
        nama_kelas: 'Nama Kelas',
        tahun_ajaran: 'Tahun Ajaran',
        semester: 'Semester',
        tanggal_rapor: 'Tanggal Rapor',
        nama_kepala_sekolah: 'Nama Kepala Sekolah',
        nip_kepala_sekolah: 'NIP Kepala Sekolah',
        nip_label_kepala_sekolah: 'Label NIP Kepala Sekolah',
        nama_wali_kelas: 'Nama Wali Kelas',
        nip_wali_kelas: 'NIP Wali Kelas',
        nip_label_wali_kelas: 'Label NIP Wali Kelas',
        nilaiDisplayMode: 'Tampilan Input Nilai',
        gradeCalculation: 'Pengolahan Nilai',
        predikats: 'Rentang Predikat',
        logo_sekolah: 'Logo Sekolah',
        logo_dinas: 'Logo Dinas Pendidikan',
        logo_cover: 'Logo Cover Rapor',
        piagam_background: 'Background Piagam',
        ttd_kepala_sekolah: 'Tanda Tangan Kepala Sekolah',
        ttd_wali_kelas: 'Tanda Tangan Wali Kelas',
    };
    return labels[name] || name;
};

const getImageReadableLabel = (key: string): string => {
    const labels: Record<string, string> = {
        logo_sekolah: 'Logo Sekolah',
        logo_dinas: 'Logo Dinas Pendidikan',
        logo_cover: 'Logo Cover Rapor',
        piagam_background: 'Background Piagam',
        ttd_kepala_sekolah: 'Tanda Tangan Kepala Sekolah',
        ttd_wali_kelas: 'Tanda Tangan Wali Kelas',
    };
    return labels[key] || 'Gambar';
};

interface UseSettingsPageLogicProps {
    onSettingsChange?: (e: any) => void;
    onSave?: () => void;
    onUpdateKopLayout?: (elements: any[]) => void;
    showToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

export const useSettingsPageLogic = ({
    onSettingsChange: propOnSettingsChange,
    onSave,
    onUpdateKopLayout: propOnUpdateKopLayout,
    showToast,
}: UseSettingsPageLogicProps) => {
    const settings = useSettingsStore((state) => state.settings);
    const setSettingsStore = useSettingsStore((state) => state.setSettings);
    const subjects = useSettingsStore((state) => state.subjects);
    const setSubjectsStore = useSettingsStore((state) => state.setSubjects);
    const extracurriculars = useSettingsStore((state) => state.extracurriculars);
    const setExtracurricularsStore = useSettingsStore((state) => state.setExtracurriculars);
    const pendingClassLevelChange = useUiStore((state) => state.pendingClassLevelChange);

    const { executeClassChangeCascade } = useClassChangeCascade();

    const isApplyingHistoryRef = useRef(false);
    const pageContainerRef = useRef<HTMLDivElement | null>(null);

    const captureSnapshot = useCallback((): SettingsHistorySnapshot => {
        const state = useSettingsStore.getState();
        return {
            settings: cloneHistoryValue(state.settings),
            subjects: cloneHistoryValue(state.subjects),
            extracurriculars: cloneHistoryValue(state.extracurriculars),
        };
    }, []);

    const recordSettingsChange = useCallback((
        label: string,
        before: SettingsHistorySnapshot,
        after: SettingsHistorySnapshot,
        coalesceKey?: string
    ) => {
        if (isApplyingHistoryRef.current) return;
        useTableHistoryStore.getState().recordHistory(
            'pengaturan',
            label,
            before,
            after,
            coalesceKey
        );
    }, []);

    const onApplySnapshot = useCallback((snapshot: SettingsHistorySnapshot, _direction: 'undo' | 'redo') => {
        isApplyingHistoryRef.current = true;
        try {
            if (snapshot.settings) {
                setSettingsStore(snapshot.settings);
                if (snapshot.settings.nama_kelas !== undefined) {
                    localClassNameRef.current = snapshot.settings.nama_kelas || '';
                    setLocalClassName(snapshot.settings.nama_kelas || '');
                }
            }
            if (snapshot.subjects) {
                setSubjectsStore(snapshot.subjects);
            }
            if (snapshot.extracurriculars) {
                setExtracurricularsStore(snapshot.extracurriculars);
            }
            if (onSave) {
                onSave();
            }
        } finally {
            setTimeout(() => {
                isApplyingHistoryRef.current = false;
            }, 60);
        }
    }, [onSave, setExtracurricularsStore, setSettingsStore, setSubjectsStore]);

    const {
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        handleUndo,
        handleRedo,
    } = useTableUndoRedo<SettingsHistorySnapshot>({
        scope: 'pengaturan',
        tableContainerRef: pageContainerRef,
        onApplySnapshot,
        showToast,
    });

    const setSubjects = useCallback((subjectsAction: any[] | ((prev: any[]) => any[])) => {
        if (isApplyingHistoryRef.current) {
            setSubjectsStore(subjectsAction);
            return;
        }
        const beforeSnapshot = captureSnapshot();
        const nextSubjects = typeof subjectsAction === 'function' ? subjectsAction(beforeSnapshot.subjects) : subjectsAction;
        setSubjectsStore(nextSubjects);

        const afterSnapshot: SettingsHistorySnapshot = {
            settings: beforeSnapshot.settings,
            subjects: nextSubjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange('Ubah Daftar Mata Pelajaran', beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, recordSettingsChange, setSubjectsStore]);

    const setExtracurriculars = useCallback((extraAction: any[] | ((prev: any[]) => any[])) => {
        if (isApplyingHistoryRef.current) {
            setExtracurricularsStore(extraAction);
            return;
        }
        const beforeSnapshot = captureSnapshot();
        const nextExtra = typeof extraAction === 'function' ? extraAction(beforeSnapshot.extracurriculars) : extraAction;
        setExtracurricularsStore(nextExtra);

        const afterSnapshot: SettingsHistorySnapshot = {
            settings: beforeSnapshot.settings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: nextExtra,
        };
        recordSettingsChange('Ubah Daftar Ekstrakurikuler', beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, recordSettingsChange, setExtracurricularsStore]);

    const onUpdateKopLayout = useCallback((layout: any[]) => {
        const beforeSnapshot = captureSnapshot();
        const nextSettings = { ...beforeSnapshot.settings, kop_layout: layout };
        setSettingsStore(nextSettings);
        if (propOnUpdateKopLayout) {
            propOnUpdateKopLayout(layout);
        }
        const afterSnapshot: SettingsHistorySnapshot = {
            settings: nextSettings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange('Ubah Desain Kop Surat', beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, propOnUpdateKopLayout, recordSettingsChange, setSettingsStore]);

    const onUpdatePiagamLayout = useCallback((layout: any[]) => {
        const beforeSnapshot = captureSnapshot();
        const nextSettings = { ...beforeSnapshot.settings, piagam_layout: layout };
        setSettingsStore(nextSettings);
        if (onSave) {
            onSave();
        }
        const afterSnapshot: SettingsHistorySnapshot = {
            settings: nextSettings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange('Ubah Desain Piagam', beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, onSave, recordSettingsChange, setSettingsStore]);

    const handleImageSettingChange = useCallback(async (key: string, value: string | null) => {
        const beforeSnapshot = captureSnapshot();
        const prevUrl = beforeSnapshot.settings?.[key];
        const labelName = getImageReadableLabel(key);

        if (value === null || value === '') {
            if (typeof prevUrl === 'string' && prevUrl.startsWith('blob:')) {
                URL.revokeObjectURL(prevUrl);
            }
            const nextSettings = { ...beforeSnapshot.settings, [key]: null };
            setSettingsStore(nextSettings);
            try {
                await deleteImageFromDB(key);
            } catch (err) {
                console.error(`Failed to delete image ${key} from DB`, err);
            }
            const afterSnapshot: SettingsHistorySnapshot = {
                settings: nextSettings,
                subjects: beforeSnapshot.subjects,
                extracurriculars: beforeSnapshot.extracurriculars,
            };
            recordSettingsChange(`Hapus ${labelName}`, beforeSnapshot, afterSnapshot);
            return;
        }

        if (typeof value === 'string' && value.startsWith('data:image')) {
            try {
                const rawBlob = dataURLToBlob(value);
                const dims = getImageDimensions(key);
                const compressedBlob = await processAndCompressImage(rawBlob, dims.width, dims.height);
                await saveImageToDB(key, compressedBlob);
                const objectUrl = URL.createObjectURL(compressedBlob);

                if (typeof prevUrl === 'string' && prevUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(prevUrl);
                }
                const nextSettings = { ...beforeSnapshot.settings, [key]: objectUrl };
                setSettingsStore(nextSettings);

                const afterSnapshot: SettingsHistorySnapshot = {
                    settings: nextSettings,
                    subjects: beforeSnapshot.subjects,
                    extracurriculars: beforeSnapshot.extracurriculars,
                };
                recordSettingsChange(`Unggah ${labelName}`, beforeSnapshot, afterSnapshot);
            } catch (err) {
                console.error(`Failed to compress & persist image ${key}`, err);
                const nextSettings = { ...beforeSnapshot.settings, [key]: value };
                setSettingsStore(nextSettings);

                const afterSnapshot: SettingsHistorySnapshot = {
                    settings: nextSettings,
                    subjects: beforeSnapshot.subjects,
                    extracurriculars: beforeSnapshot.extracurriculars,
                };
                recordSettingsChange(`Unggah ${labelName}`, beforeSnapshot, afterSnapshot);
            }
            return;
        }

        const nextSettings = { ...beforeSnapshot.settings, [key]: value };
        setSettingsStore(nextSettings);
        const afterSnapshot: SettingsHistorySnapshot = {
            settings: nextSettings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange(`Ubah ${labelName}`, beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, recordSettingsChange, setSettingsStore]);

    const onSettingsChange = useCallback((e: any) => {
        if (propOnSettingsChange) {
            propOnSettingsChange(e);
            return;
        }

        if (isApplyingHistoryRef.current) return;

        const { name, value, type, checked } = e.target;
        const targetValue = type === "checkbox" ? checked : value;

        if (typeof name === "string" && IMAGE_KEYS.includes(name)) {
            void handleImageSettingChange(name, targetValue);
            return;
        }

        const beforeSnapshot = captureSnapshot();
        let newSettings: any;

        if (typeof name === "string" && name.includes(".")) {
            const parts = name.split(".");
            newSettings = { ...beforeSnapshot.settings };
            let pointer: any = newSettings;
            for (let i = 0; i < parts.length - 1; i++) {
                pointer[parts[i]] = { ...(pointer[parts[i]] || {}) };
                pointer = pointer[parts[i]];
            }
            pointer[parts[parts.length - 1]] = targetValue;
        } else {
            newSettings = { ...beforeSnapshot.settings, [name]: targetValue };
        }

        setSettingsStore(newSettings);

        const fieldLabel = getFieldReadableLabel(name);
        const afterSnapshot: SettingsHistorySnapshot = {
            settings: newSettings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange(`Ubah ${fieldLabel}`, beforeSnapshot, afterSnapshot, `setting_${name}`);
    }, [captureSnapshot, handleImageSettingChange, propOnSettingsChange, recordSettingsChange, setSettingsStore]);

    const [isEditorOpen, setIsEditorOpen] = useState(false);
    const [isPiagamEditorOpen, setIsPiagamEditorOpen] = useState(false);
    const [activeTab, setActiveTabState] = useState('profil');
    const [localClassName, setLocalClassName] = useState(settings.nama_kelas || '');
    const localClassNameRef = useRef(settings.nama_kelas || '');

    const getStatus = (value: any) => value && String(value).trim() !== '' ? 'good' : 'bad';

    useEffect(() => {
        if (!pendingClassLevelChange) {
            const stored = settings.nama_kelas || '';
            localClassNameRef.current = stored;
            setLocalClassName(stored);
        }
    }, [settings.nama_kelas, pendingClassLevelChange]);

    const handleLocalClassNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const nextValue = e.target.value;
        localClassNameRef.current = nextValue;
        setLocalClassName(nextValue);
    };

    const flushPendingClassName = useCallback(() => {
        const pendingName = localClassNameRef.current;
        const savedName = useSettingsStore.getState().settings?.nama_kelas || '';
        if (pendingName === savedName) {
            return;
        }

        const beforeSnapshot = captureSnapshot();

        const oldGradeNumber = getGradeNumber(savedName);
        const newGradeNumber = getGradeNumber(pendingName);

        if (oldGradeNumber !== null && newGradeNumber !== null && oldGradeNumber !== newGradeNumber) {
            const currentPending = useUiStore.getState().pendingClassLevelChange;
            if (
                currentPending &&
                currentPending.newClassName === pendingName &&
                currentPending.oldClassName === savedName
            ) {
                return;
            }

            useUiStore.getState().setPendingClassLevelChange({
                newClassName: pendingName,
                oldClassName: savedName,
                oldGradeNumber,
                newGradeNumber,
            });
            return;
        }

        void executeClassChangeCascade(pendingName, savedName, showToast);
        if (onSave) onSave();

        const nextSettings = { ...beforeSnapshot.settings, nama_kelas: pendingName };
        const afterSnapshot: SettingsHistorySnapshot = {
            settings: nextSettings,
            subjects: beforeSnapshot.subjects,
            extracurriculars: beforeSnapshot.extracurriculars,
        };
        recordSettingsChange('Ubah Nama Kelas', beforeSnapshot, afterSnapshot);
    }, [captureSnapshot, executeClassChangeCascade, onSave, recordSettingsChange, showToast]);

    const flushPendingClassNameRef = useRef(flushPendingClassName);
    flushPendingClassNameRef.current = flushPendingClassName;

    useEffect(() => {
        const unregister = registerPendingFlush('settings:nama_kelas', () => {
            flushPendingClassNameRef.current();
        });
        return () => {
            unregister();
            flushPendingClassNameRef.current();
        };
    }, []);

    const setActiveTab = useCallback((nextTab: string) => {
        flushPendingClassNameRef.current();
        setActiveTabState(nextTab);
    }, []);

    const commitClassNameChange = useCallback(() => {
        flushPendingClassName();
    }, [flushPendingClassName]);

    const handleClassNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const moved = moveFocusByFormNavigation(e.currentTarget, e.shiftKey ? 'prev' : 'next');
            if (!moved) {
                e.currentTarget.blur();
            }
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const moved = moveFocusByFormNavigation(e.currentTarget, e.shiftKey ? 'prev' : 'next');
            if (!moved) {
                e.currentTarget.blur();
            }
            showToast('Perubahan disimpan.', 'success');
        }
    };

    const handleMakeTransparent = useCallback(async (logoKey: string) => {
        const currentImage = settings[logoKey];
        if (!currentImage) {
            showToast('Tidak ada gambar untuk diproses.', 'error');
            return;
        }

        showToast('Memproses gambar...', 'info');
        try {
            const transparentBase64 = await removeImageBackground(currentImage);
            await handleImageSettingChange(logoKey, transparentBase64);
            showToast('Latar belakang gambar berhasil dihapus.', 'success');
        } catch (error: any) {
            console.error('Gagal membuat latar belakang transparan:', error);
            showToast(`Gagal memproses gambar: ${error.message}`, 'error');
        }
    }, [settings, handleImageSettingChange, showToast]);

    const handleGradeMethodChange = (subjectId: string, newMethod: string) => {
        const currentCalc = settings.gradeCalculation || {};
        const subjectConfig = currentCalc[subjectId] || {};
        
        const updatedCalc = {
            ...currentCalc,
            [subjectId]: {
                ...subjectConfig,
                method: newMethod,
                weights: subjectConfig.weights || {} 
            }
        };

        onSettingsChange({
            target: {
                name: 'gradeCalculation',
                value: updatedCalc
            }
        });
    };

    const tabs = [
        { id: 'profil', label: 'Profil & Kop Surat' },
        { id: 'akademik', label: 'Akademik & Kelas' },
        { id: 'mapel', label: 'Mata Pelajaran & Ekstra' },
        { id: 'penilaian', label: 'Pengaturan Nilai' },
        { id: 'sistem', label: 'Pengaturan Sistem' }
    ];

    return {
        settings,
        setSettings: setSettingsStore,
        subjects,
        setSubjects,
        extracurriculars,
        setExtracurriculars,
        onUpdateKopLayout,
        onUpdatePiagamLayout,
        onSettingsChange,
        isEditorOpen,
        setIsEditorOpen,
        isPiagamEditorOpen,
        setIsPiagamEditorOpen,
        activeTab,
        setActiveTab,
        localClassName,
        setLocalClassName,
        getStatus,
        handleLocalClassNameChange,
        commitClassNameChange,
        handleClassNameKeyDown,
        handleKeyDown,
        handleMakeTransparent,
        handleGradeMethodChange,
        tabs,
        onSave,
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        handleUndo,
        handleRedo,
        pageContainerRef,
    };
};
