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
    containerClassName?: string;
}

export const FileInputField: React.FC<FileInputFieldProps> = ({ 
    label, 
    id, 
    onChange, 
    onSave, 
    imagePreview, 
    onMakeTransparent, 
    autoTransparent = false,
    containerClassName 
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
                    ) : imagePreview && !imagePreview.includes('fakepath') ? (
                        <img 
                            src={imagePreview} 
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
                            {autoTransparent ? "Format PNG/JPG (latar otomatis transparan)" : "Format PNG atau JPG"}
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
