import React from 'react';
import { FormField } from './FormField';
import { FileInputField } from './FileInputField';
import { KopSuratPreview } from './KopSuratPreview';

interface SettingsProfilTabProps {
    settings: any;
    onSettingsChange: (e: any) => void;
    resolvedOnSave: () => void;
    handleKeyDown: (e: any) => void;
    getStatus: (value: any) => any;
    setIsEditorOpen: (val: boolean) => void;
    handleMakeTransparent: (id: string) => void;
}

export const SettingsProfilTab: React.FC<SettingsProfilTabProps> = ({
    settings,
    onSettingsChange,
    resolvedOnSave,
    handleKeyDown,
    getStatus,
    setIsEditorOpen,
    handleMakeTransparent
}) => {
    return (
        <section className="animate-fade-in space-y-5" id="section-profil">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Profil Sekolah</h3>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        id="btn-toggle-aksara-bali"
                        onClick={() => {
                            const newValue = settings.show_aksara_bali === false ? true : false;
                            onSettingsChange({ target: { name: 'show_aksara_bali', value: newValue } });
                            setTimeout(() => resolvedOnSave && resolvedOnSave(), 50);
                        }}
                        title="Klik untuk mengaktifkan atau menonaktifkan tampilan Aksara Bali pada kop surat"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 lg:px-3 lg:py-1.5 h-8 lg:h-auto rounded-lg text-xs font-semibold border transition-all shadow-sm whitespace-nowrap shrink-0 ${
                            settings.show_aksara_bali !== false
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                        }`}
                    >
                        <span>
                            Aksara Bali: {settings.show_aksara_bali !== false ? 'Aktif' : 'Nonaktif'}
                        </span>
                    </button>

                    <button
                        type="button"
                        id="btn-design-kop"
                        onClick={() => setIsEditorOpen(true)}
                        className="px-2.5 py-1 lg:px-3 lg:py-1.5 h-8 lg:h-auto text-xs font-medium text-white bg-indigo-600 border border-transparent rounded-lg shadow-sm hover:bg-indigo-700 transition whitespace-nowrap shrink-0"
                    >
                        Desain Kop Surat
                    </button>
                </div>
            </div>

            {/* Grid 50% / 50%: Kiri Data Profil Rapat, Kanan Pratinjau Kop Surat + Background Piagam */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start" id="profil-top-split">
                {/* Kolom Kiri (50% lebar, rapat horizontal & vertikal) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2.5" id="profil-form-fields">
                    <div className="sm:col-span-2">
                        <FormField 
                            label="Nama Dinas Pendidikan" 
                            id="nama_dinas_pendidikan" 
                            value={settings.nama_dinas_pendidikan} 
                            onChange={onSettingsChange} 
                            onBlur={resolvedOnSave} 
                            onKeyDown={handleKeyDown} 
                            compact={true}
                        />
                    </div>
                    <FormField 
                        label="Nama Sekolah" 
                        id="nama_sekolah" 
                        value={settings.nama_sekolah} 
                        status={getStatus(settings.nama_sekolah)} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="NPSN" 
                        id="npsn" 
                        value={settings.npsn} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <div className="sm:col-span-2">
                        <FormField 
                            label="Alamat Sekolah" 
                            id="alamat_sekolah" 
                            value={settings.alamat_sekolah} 
                            onChange={onSettingsChange} 
                            onBlur={resolvedOnSave} 
                            onKeyDown={handleKeyDown} 
                            compact={true}
                        />
                    </div>
                    <FormField 
                        label="Desa / Kelurahan" 
                        id="desa_kelurahan" 
                        value={settings.desa_kelurahan} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Kecamatan" 
                        id="kecamatan" 
                        value={settings.kecamatan} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Kota/Kabupaten" 
                        id="kota_kabupaten" 
                        value={settings.kota_kabupaten} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Provinsi" 
                        id="provinsi" 
                        value={settings.provinsi} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Kode Pos" 
                        id="kode_pos" 
                        value={settings.kode_pos} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Email Sekolah" 
                        id="email_sekolah" 
                        type="email" 
                        value={settings.email_sekolah} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Telepon Sekolah" 
                        id="telepon_sekolah" 
                        value={settings.telepon_sekolah} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <FormField 
                        label="Website Sekolah" 
                        id="website_sekolah" 
                        value={settings.website_sekolah} 
                        onChange={onSettingsChange} 
                        onBlur={resolvedOnSave} 
                        onKeyDown={handleKeyDown} 
                        compact={true}
                    />
                    <div className="sm:col-span-2">
                        <FormField 
                            label="Faksimile" 
                            id="faksimile" 
                            value={settings.faksimile} 
                            onChange={onSettingsChange} 
                            onBlur={resolvedOnSave} 
                            onKeyDown={handleKeyDown} 
                            compact={true}
                        />
                    </div>
                </div>

                {/* Kolom Kanan (50% lebar): Pratinjau Kop Surat di atas, Background Piagam di bawahnya */}
                <div className="flex flex-col gap-4" id="profil-right-previews">
                    <div id="profil-kop-preview-section">
                        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Pratinjau Kop Surat</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                            Tampilan ini digunakan saat mencetak rapor. Klik 'Desain Kop Surat' untuk mengubah.
                        </p>
                        <KopSuratPreview settings={settings} />
                    </div>

                    <div className="border-t border-slate-200 dark:border-slate-700 pt-3.5" id="profil-piagam-bg-section">
                        <FileInputField 
                            label="Background Piagam" 
                            id="piagam_background" 
                            onChange={onSettingsChange} 
                            onSave={resolvedOnSave} 
                            imagePreview={typeof settings.piagam_background === 'string' ? settings.piagam_background : null} 
                            onMakeTransparent={handleMakeTransparent} 
                            autoTransparent={false}
                            variant="landscape-preview"
                        />
                    </div>
                </div>
            </div>

            {/* Baris Paling Bawah: 3 Logo dalam 1 Baris yang Sama */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4" id="profil-bottom-logos">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                    <FileInputField 
                        label="Logo Sekolah" 
                        id="logo_sekolah" 
                        onChange={onSettingsChange} 
                        onSave={resolvedOnSave} 
                        imagePreview={typeof settings.logo_sekolah === 'string' ? settings.logo_sekolah : null} 
                        onMakeTransparent={handleMakeTransparent} 
                        autoTransparent={true}
                    />
                    <FileInputField 
                        label="Logo Dinas Pendidikan" 
                        id="logo_dinas" 
                        onChange={onSettingsChange} 
                        onSave={resolvedOnSave} 
                        imagePreview={typeof settings.logo_dinas === 'string' ? settings.logo_dinas : null} 
                        onMakeTransparent={handleMakeTransparent} 
                        autoTransparent={true}
                    />
                    <FileInputField 
                        label="Logo Cover Rapor" 
                        id="logo_cover" 
                        onChange={onSettingsChange} 
                        onSave={resolvedOnSave} 
                        imagePreview={typeof settings.logo_cover === 'string' ? settings.logo_cover : null} 
                        onMakeTransparent={handleMakeTransparent} 
                        autoTransparent={true}
                    />
                </div>
            </div>
        </section>
    );
};
