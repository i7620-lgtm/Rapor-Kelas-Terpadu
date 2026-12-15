import React, { useState } from 'react';
import { Upload, Trash2, Loader2, Wand2 } from 'lucide-react';
import { removeImageBackground } from '../../utils/TransliterationUtil';

interface FileInputFieldProps {
    label: string;
    id: string;
    onChange: (e: any) => void;
    onSave: () => void;
    imagePreview: string | null;
    onMakeTransparent: (id: string) => void;
    autoTransparent?: boolean;
    variant?: 'compact' | 'landscape-preview';
    helperText?: string;
    containerClassName?: string;
    renderPreview?: (ctx: {
        imagePreview: string | null;
        hasValidPreview: boolean;
        isProcessing: boolean;
    }) => React.ReactNode;
    extraActions?: React.ReactNode;
}

export const FileInputField: React.FC<FileInputFieldProps> = ({ 
    label, 
    id, 
    onChange, 
    onSave, 
    imagePreview, 
    onMakeTransparent, 
    autoTransparent = false,
    variant = 'compact',
    helperText,
    containerClassName,
    renderPreview,
    extraActions
}) => {
    const [isProcessing, setIsProcessing] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Reset value agar memilih file yang sama tetap memicu event
        e.target.value = '';

        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;

            if (autoTransparent) {
                setIsProcessing(true);
                try {
                    const transparentBase64 = await removeImageBackground(base64String);
                    onChange({ target: { name: id, value: transparentBase64, type: 'file_upload' } });
                    onSave();
                } catch (err) {
                    console.warn(`Gagal memproses transparansi otomatis untuk ${id}:`, err);
                    // Fallback ke gambar asli jika gagal
                    onChange({ target: { name: id, value: base64String, type: 'file_upload' } });
                    onSave();
                } finally {
                    setIsProcessing(false);
                }
            } else {
                onChange({ target: { name: id, value: base64String, type: 'file_upload' } });
                onSave();
            }
        };
        reader.readAsDataURL(file);
    };

    const handleRemove = () => {
        onChange({ target: { name: id, value: null, type: 'remove_image' } });
        onSave();
    };

    const handleManualMakeTransparent = async () => {
        setIsProcessing(true);
        try {
            await onMakeTransparent(id);
        } finally {
            setIsProcessing(false);
        }
    };

    const hasValidPreview = Boolean(imagePreview && !imagePreview.includes('fakepath'));

    if (variant === 'landscape-preview') {
        return (
            <div className={`w-full flex-1 flex flex-col text-left ${containerClassName || ''}`} id={`field-container-${id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 shrink-0">
                    <div>
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</h4>
                        {helperText && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                        {hasValidPreview ? (
                            <>
                                <button
                                    type="button"
                                    onClick={handleManualMakeTransparent}
                                    disabled={isProcessing}
                                    className="px-2.5 py-1 h-8 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 rounded-md hover:bg-indigo-200 dark:hover:bg-indigo-900/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                                    title="Hapus latar belakang gambar menjadi transparan"
                                >
                                    {isProcessing ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Wand2 className="w-3.5 h-3.5" />
                                    )}
                                    <span>Buat Transparan</span>
                                </button>
                                <label
                                    htmlFor={String(id)}
                                    className="cursor-pointer px-2.5 py-1 h-8 inline-flex items-center gap-1.5 text-xs font-medium bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-md border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap shrink-0"
                                    title="Ubah Gambar"
                                >
                                    <Upload size={14} />
                                    <span>Ubah</span>
                                    <input
                                        id={String(id)}
                                        name={String(id)}
                                        type="file"
                                        className="sr-only"
                                        onChange={handleFileChange}
                                        accept="image/*"
                                    />
                                </label>
                                <button
                                    type="button"
                                    onClick={handleRemove}
                                    disabled={isProcessing}
                                    className="p-1.5 h-8 w-8 inline-flex items-center justify-center bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-md border border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors disabled:opacity-50 shrink-0"
                                    title="Hapus Gambar"
                                    aria-label={`Hapus ${label}`}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </>
                        ) : (
                            <label
                                htmlFor={String(id)}
                                className="cursor-pointer bg-white dark:bg-slate-800 px-3 py-1 h-8 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0"
                            >
                                <Upload size={14} />
                                <span>Unggah file</span>
                                <input
                                    id={String(id)}
                                    name={String(id)}
                                    type="file"
                                    className="sr-only"
                                    onChange={handleFileChange}
                                    accept="image/*"
                                />
                            </label>
                        )}
                        {extraActions}
                    </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 sm:p-3 rounded-lg border border-slate-200 dark:border-slate-700 w-full flex-1 flex flex-col justify-center">
                    {isProcessing ? (
                        <div className="bg-white dark:bg-slate-900 shadow-inner relative w-full overflow-hidden rounded-sm flex items-center justify-center aspect-[297/210]">
                            <div className="flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-400 gap-1.5 text-xs">
                                <Loader2 className="w-6 h-6 animate-spin" />
                                <span>Memproses transparansi...</span>
                            </div>
                        </div>
                    ) : renderPreview ? (
                        renderPreview({ imagePreview, hasValidPreview, isProcessing })
                    ) : (
                        <div className="bg-white dark:bg-slate-900 shadow-inner relative w-full overflow-hidden rounded-sm flex items-center justify-center aspect-[297/210]">
                            {hasValidPreview ? (
                                <img
                                    src={imagePreview!}
                                    alt={`Pratinjau ${label}`}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="flex flex-col items-center justify-center text-center px-4 text-slate-400 dark:text-slate-500 text-xs gap-1 border border-dashed border-slate-200 dark:border-slate-700 rounded w-[calc(100%-1rem)] h-[calc(100%-1rem)]">
                                    <span className="font-medium text-slate-500 dark:text-slate-400">Pratinjau Background Piagam</span>
                                    <span>Unggah file PNG atau JPG melalui tombol di atas</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className={`w-full flex flex-col text-left ${containerClassName || ''}`}>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {label}
            </label>

            <div className="mt-1 flex flex-col gap-2 p-2.5 border-2 border-slate-300 dark:border-slate-600 border-dashed rounded-md flex-grow">
                <div className="flex items-center gap-4 flex-grow">
                    {isProcessing ? (
                        <div className={`${id.includes('ttd') ? 'w-32' : 'w-16'} h-16 bg-slate-100 dark:bg-slate-800 rounded-md flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-400 text-xs shrink-0 gap-1`}>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span className="text-[10px]">Memproses...</span>
                        </div>
                    ) : hasValidPreview ? (
                        <img 
                            src={imagePreview!} 
                            alt={`Pratinjau ${label}`} 
                            className={`${id.includes('ttd') ? 'w-32' : 'w-16'} h-16 object-contain rounded-md bg-transparent`} 
                        />
                    ) : (
                        <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-md flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs text-center shrink-0">
                            Pratinjau
                        </div>
                    )}

                    <div className="text-center flex-1 space-y-2">
                        {imagePreview ? (
                            <div className="flex justify-center items-center gap-3 sm:gap-4">
                                <label 
                                    htmlFor={String(id)} 
                                    className="cursor-pointer p-1.5 lg:p-2 h-8 w-8 lg:w-auto lg:h-auto flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900/60 hover:text-indigo-700 transition-colors tooltip" 
                                    title="Ubah Gambar"
                                >
                                    <Upload size={16} />
                                    <input 
                                        id={String(id)} 
                                        name={String(id)} 
                                        type="file" 
                                        className="sr-only" 
                                        onChange={handleFileChange} 
                                        accept="image/*" 
                                    />
                                </label>
                                <button 
                                    type="button"
                                    onClick={handleRemove} 
                                    disabled={isProcessing}
                                    className="p-1.5 lg:p-2 h-8 w-8 lg:w-auto lg:h-auto flex items-center justify-center bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-full hover:bg-red-100 dark:hover:bg-red-900/60 hover:text-red-700 transition-colors tooltip disabled:opacity-50" 
                                    title="Hapus Gambar"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        ) : (
                            <div className="flex text-xs sm:text-sm text-slate-600 dark:text-slate-400 justify-center">
                                <label 
                                    htmlFor={String(id)} 
                                    className="relative cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 lg:px-3 lg:py-1.5 h-8 lg:h-auto inline-flex items-center rounded-md font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 focus-within:outline-none border border-slate-200 dark:border-slate-700"
                                >
                                    <span>Unggah file</span>
                                    <input 
                                        id={String(id)} 
                                        name={String(id)} 
                                        type="file" 
                                        className="sr-only" 
                                        onChange={handleFileChange} 
                                        accept="image/*" 
                                    />
                                </label>
                            </div>
                        )}
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {autoTransparent ? "Format PNG/JPG (otomatis transparan)" : "Format PNG atau JPG"}
                        </p>
                    </div>
                </div>

                {imagePreview && (
                    <button
                        type="button"
                        onClick={handleManualMakeTransparent}
                        disabled={isProcessing}
                        className="w-full text-center py-1 lg:py-1.5 h-8 lg:h-auto text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 rounded-md hover:bg-indigo-200 dark:hover:bg-indigo-900/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                        title="Proses ulang penghapusan latar belakang gambar"
                    >
                        {isProcessing ? (
                            <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Memproses Transparansi...</span>
                            </>
                        ) : (
                            <>
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>Buat Transparan</span>
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
};
