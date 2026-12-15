import React from 'react';

interface LegerHeaderProps {
    settings: any;
    isCompact: boolean;
    compactLevel?: 0 | 1 | 2;
    pageLabel?: string;
}

export const LegerHeader = React.forwardRef<HTMLDivElement, LegerHeaderProps>(
    ({ settings, isCompact, compactLevel, pageLabel }, ref) => {
        const level = compactLevel ?? (isCompact ? 1 : 0);
        const wrapperClass =
            level === 2 ? 'mb-0.5' : level === 1 ? 'mb-1' : 'mb-2';
        const lineClass =
            level === 2
                ? 'text-[10.5px] leading-tight mb-0'
                : level === 1
                ? 'text-xs mb-0.5'
                : 'text-sm mb-1';
        const lastLineClass =
            level === 2 ? 'text-[10.5px] leading-tight' : level === 1 ? 'text-xs' : 'text-sm';

        return (
            <div ref={ref} className={`font-times text-center ${wrapperClass}`}>
                <h2 className={`font-bold uppercase ${lineClass}`}>
                    {`LEGER NILAI RAPOR MURID TAHUN PELAJARAN ${settings.tahun_ajaran || '[Tahun Ajaran]'} SEMESTER ${settings.semester || '[Semester]'}${pageLabel || ''}`}
                </h2>
                <h2 className={`font-bold uppercase ${lineClass}`}>
                    {settings.nama_sekolah || '[Nama Sekolah]'}
                </h2>
                <h2 className={`font-bold uppercase ${lastLineClass}`}>
                    {`KELAS: ${settings.nama_kelas || '[Nama Kelas]'}`}
                </h2>
            </div>
        );
    }
);

LegerHeader.displayName = 'LegerHeader';
