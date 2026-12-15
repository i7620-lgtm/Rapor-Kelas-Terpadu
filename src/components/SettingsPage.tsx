import React from 'react';
import { useSettingsPageLogic } from './Settings/useSettingsPageLogic';
import { UndoRedoButtons } from './ui/TableHistoryToolbar';

// Modular Sub-components
import { KopSuratEditorModal } from './Settings/KopSuratEditorModal';
import { PiagamEditorModal } from './PrintPiagam/PiagamEditorModal';

import { SettingsProfilTab } from './Settings/SettingsProfilTab';
import { SettingsAkademikTab } from './Settings/SettingsAkademikTab';
import { SettingsMapelTab } from './Settings/SettingsMapelTab';
import { SettingsPenilaianTab } from './Settings/SettingsPenilaianTab';
import { SettingsSistemTab } from './Settings/SettingsSistemTab';

interface SettingsPageProps {
    settings?: any;
    onSettingsChange?: (e: any) => void;
    onSave?: () => void;
    onUpdateKopLayout?: (elements: any[]) => void;
    subjects?: any[];
    onUpdateSubjects?: (subjects: any[]) => void;
    extracurriculars?: any[];
    onUpdateExtracurriculars?: (extracurriculars: any[]) => void;
    onExportAll?: () => Promise<boolean>;
    showToast: (msg: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({ 
    onSettingsChange: propOnSettingsChange, 
    onSave, 
    onUpdateKopLayout: propOnUpdateKopLayout,
    onExportAll,
    showToast 
}) => {
    const {
        settings,
        subjects,
        extracurriculars,
        setSubjects,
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
        getStatus,
        handleLocalClassNameChange,
        commitClassNameChange,
        handleClassNameKeyDown,
        handleKeyDown,
        handleMakeTransparent,
        handleGradeMethodChange,
        tabs,
        onSave: resolvedOnSave,
        canUndo,
        canRedo,
        undoLabel,
        redoLabel,
        handleUndo,
        handleRedo,
        pageContainerRef,
    } = useSettingsPageLogic({
        onSettingsChange: propOnSettingsChange,
        onSave,
        onUpdateKopLayout: propOnUpdateKopLayout,
        showToast,
    });

    const displayMode = settings.nilaiDisplayMode || 'kuantitatif saja';

    return (
        <>
            <KopSuratEditorModal 
                isOpen={isEditorOpen}
                onClose={() => setIsEditorOpen(false)}
                settings={settings}
                onSaveLayout={onUpdateKopLayout}
            />

            <PiagamEditorModal
                isOpen={isPiagamEditorOpen}
                onClose={() => setIsPiagamEditorOpen(false)}
                settings={settings}
                onSaveLayout={onUpdatePiagamLayout}
            />

            <div ref={pageContainerRef} className="space-y-4" id="settings-page-root">
                <div className="text-left" id="settings-header">
                    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight" id="settings-title">Pengaturan</h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400" id="settings-desc">
                        Kelola informasi sekolah, periode akademik, dan data penting lainnya. Perubahan disimpan secara otomatis.
                    </p>
                </div>

                <div className="border-b border-slate-200 dark:border-slate-700 flex items-center gap-1 sm:gap-2" id="settings-tab-nav">
                    <div className="flex items-center pb-1.5 sm:pb-2 lg:pb-2.5 shrink-0" id="settings-undo-redo-container">
                        <UndoRedoButtons
                            scopeId="pengaturan"
                            groupLabel="Riwayat Pengaturan"
                            canUndo={canUndo}
                            canRedo={canRedo}
                            undoLabel={undoLabel}
                            redoLabel={redoLabel}
                            onUndo={handleUndo}
                            onRedo={handleRedo}
                        />
                        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1.5 sm:mx-2 shrink-0" aria-hidden="true" />
                    </div>

                    <nav className="-mb-px flex space-x-3 sm:space-x-5 overflow-x-auto scrollbar-hide flex-1">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                id={`tab-${tab.id}`}
                                onClick={() => setActiveTab(tab.id)}
                                className={`whitespace-nowrap shrink-0 py-1.5 lg:py-2.5 px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors h-9 lg:h-auto flex items-center ${
                                    activeTab === tab.id 
                                        ? 'border-indigo-500 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 lg:p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 text-left" id="settings-content-card">
                    <div className="space-y-8 lg:space-y-12">
                        {activeTab === 'profil' && (
                            <SettingsProfilTab
                                settings={settings}
                                onSettingsChange={onSettingsChange}
                                resolvedOnSave={resolvedOnSave}
                                handleKeyDown={handleKeyDown}
                                getStatus={getStatus}
                                setIsEditorOpen={setIsEditorOpen}
                                setIsPiagamEditorOpen={setIsPiagamEditorOpen}
                                handleMakeTransparent={handleMakeTransparent}
                            />
                        )}
                        {activeTab === 'akademik' && (
                            <SettingsAkademikTab
                                settings={settings}
                                onSettingsChange={onSettingsChange}
                                resolvedOnSave={resolvedOnSave}
                                handleKeyDown={handleKeyDown}
                                getStatus={getStatus}
                                handleMakeTransparent={handleMakeTransparent}
                                localClassName={localClassName}
                                handleLocalClassNameChange={handleLocalClassNameChange}
                                commitClassNameChange={commitClassNameChange}
                                handleClassNameKeyDown={handleClassNameKeyDown}
                            />
                        )}
                        {activeTab === 'mapel' && (
                            <SettingsMapelTab
                                settings={settings}
                                subjects={subjects}
                                setSubjects={setSubjects}
                                extracurriculars={extracurriculars}
                                setExtracurriculars={setExtracurriculars}
                                showToast={showToast}
                            />
                        )}
                        {activeTab === 'penilaian' && (
                            <SettingsPenilaianTab
                                settings={settings}
                                onSettingsChange={onSettingsChange}
                                handleGradeMethodChange={handleGradeMethodChange}
                                displayMode={displayMode}
                                localClassName={localClassName}
                                handleLocalClassNameChange={handleLocalClassNameChange}
                                commitClassNameChange={commitClassNameChange}
                                handleClassNameKeyDown={handleClassNameKeyDown}
                                resolvedOnSave={resolvedOnSave}
                                handleKeyDown={handleKeyDown}
                                subjects={subjects}
                                showToast={showToast}
                            />
                        )}
                        {activeTab === 'sistem' && (
                            <SettingsSistemTab
                                settings={settings}
                                onSettingsChange={onSettingsChange}
                                onExportAll={onExportAll}
                                showToast={showToast}
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};

export default SettingsPage;
