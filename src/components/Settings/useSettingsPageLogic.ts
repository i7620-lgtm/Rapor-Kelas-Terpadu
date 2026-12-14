import React, { useState, useEffect, useCallback, useRef } from 'react';
import { removeImageBackground } from '../../utils/TransliterationUtil';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUiStore } from '../../stores/useUiStore';
import { useClassChangeCascade } from '../../hooks/useClassChangeCascade';
import { registerPendingFlush } from '../../utils/dataIntegrity';
import { getGradeNumber } from '../../utils/nilaiHelpers';
import { moveFocusByFormNavigation } from '../../utils/keyboardNavigation';
import {
    IMAGE_KEYS,
    dataURLToBlob,
    deleteImageFromDB,
    getImageDimensions,
    processAndCompressImage,
    saveImageToDB,
} from '../../utils/imageDB';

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
    const setSettings = useSettingsStore((state) => state.setSettings);
    const subjects = useSettingsStore((state) => state.subjects);
    const setSubjects = useSettingsStore((state) => state.setSubjects);
    const extracurriculars = useSettingsStore((state) => state.extracurriculars);
    const setExtracurriculars = useSettingsStore((state) => state.setExtracurriculars);
    const pendingClassLevelChange = useUiStore((state) => state.pendingClassLevelChange);

    const { executeClassChangeCascade } = useClassChangeCascade();

    const onUpdateKopLayout = propOnUpdateKopLayout || ((l) => {
        setSettings((s) => ({ ...s, kop_layout: l }));
    });

    const handleImageSettingChange = useCallback(async (key: string, value: string | null) => {
        const prevUrl = useSettingsStore.getState().settings?.[key];

        if (value === null || value === '') {
            if (typeof prevUrl === 'string' && prevUrl.startsWith('blob:')) {
                URL.revokeObjectURL(prevUrl);
            }
            setSettings((prev) => ({ ...prev, [key]: null }));
            try {
                await deleteImageFromDB(key);
            } catch (err) {
                console.error(`Failed to delete image ${key} from DB`, err);
            }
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
                setSettings((prev) => ({ ...prev, [key]: objectUrl }));
            } catch (err) {
                console.error(`Failed to compress & persist image ${key}`, err);
                // Fallback so UI preview still works even if compression failed
                setSettings((prev) => ({ ...prev, [key]: value }));
            }
            return;
        }

        setSettings((prev) => ({ ...prev, [key]: value }));
    }, [setSettings]);

    const onSettingsChange = propOnSettingsChange || ((e) => {
        const { name, value, type, checked } = e.target;
        const targetValue = type === "checkbox" ? checked : value;

        if (typeof name === "string" && IMAGE_KEYS.includes(name)) {
            void handleImageSettingChange(name, targetValue);
        } else if (typeof name === "string" && name.includes(".")) {
            const parts = name.split(".");
            setSettings((prev) => {
                const next = { ...prev };
                let pointer: any = next;
                for (let i = 0; i < parts.length - 1; i++) {
                    pointer[parts[i]] = { ...(pointer[parts[i]] || {}) };
                    pointer = pointer[parts[i]];
                }
                pointer[parts[parts.length - 1]] = targetValue;
                return next;
            });
        } else {
            setSettings((prev) => ({ ...prev, [name]: targetValue }));
        }
    });

    const [isEditorOpen, setIsEditorOpen] = useState(false);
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
    }, [executeClassChangeCascade, onSave, showToast]);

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
            showToast('Latar belakang logo berhasil dihapus.', 'success');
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
        setSettings,
        subjects,
        setSubjects,
        extracurriculars,
        setExtracurriculars,
        onUpdateKopLayout,
        onSettingsChange,
        isEditorOpen,
        setIsEditorOpen,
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
    };
};
