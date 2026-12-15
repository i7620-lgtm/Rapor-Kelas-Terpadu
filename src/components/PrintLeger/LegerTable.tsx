import React, { useMemo } from 'react';

interface LegerTableProps {
  students: any[];
  displaySubjects: any[];
  statistics: any;
  isCompact: boolean;
  compactLevel?: 0 | 1 | 2;
  nameFontSize?: string;
  nameCellRefs: React.MutableRefObject<(HTMLTableCellElement | null)[]>;
  kkm?: number;
  hideStatistics?: boolean;
}

export const LegerTable: React.FC<LegerTableProps> = ({
  students,
  displaySubjects,
  statistics,
  isCompact,
  compactLevel,
  nameFontSize,
  nameCellRefs,
  kkm,
  hideStatistics = false,
}) => {
  const level = compactLevel ?? (isCompact ? 1 : 0);

  const getRankColor = (rank: number, isTiedRank?: boolean) => {
    if (isTiedRank) return 'bg-purple-100';
    if (rank === 1) return 'bg-yellow-200';
    if (rank === 2) return 'bg-orange-200';
    if (rank === 3) return 'bg-orange-300';
    if (rank >= 4 && rank <= 10) return 'bg-indigo-100';
    return '';
  };

  const theadTextClass = level === 2 ? 'text-[5.5pt]' : level === 1 ? 'text-[6pt]' : 'text-[6.5pt]';
  const subjectHeaderHeight = level === 2 ? '23px' : level === 1 ? '28px' : '39px';
  const subjectHeaderFont = level === 2 ? '6pt' : level === 1 ? '6.5pt' : '7pt';
  const tableTextClass = level === 2 ? 'text-[6.8pt]' : level === 1 ? 'text-[7.5pt]' : 'text-[8pt]';
  const tbodyLeadingClass = level === 2 ? 'leading-[1.1]' : level === 1 ? 'leading-tight' : 'leading-snug';
  const cellPadClass = level === 2 ? 'py-0' : level === 1 ? 'py-[0.5px]' : 'py-[1px]';

  const tableHeader = useMemo(() => (
    <thead className={theadTextClass}>
      <tr className="text-center font-bold">
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>NO</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>NAMA MURID</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>NISN</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>NIS</td>
        <td colSpan={displaySubjects.length} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0.5'}`}>NILAI MATA PELAJARAN</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>JML</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>RATA-RATA</td>
        <td rowSpan={2} className={`border border-black align-middle ${level > 0 ? 'px-0.5 py-0' : 'px-1 py-0'}`}>RANK</td>
      </tr>
      <tr className="text-center font-bold">
        {displaySubjects.map((subject: any) => (
          <td key={subject.id} className="border border-black" style={{ height: subjectHeaderHeight }}>
            <div className="h-full flex items-center justify-center">
              <div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', whiteSpace: 'nowrap', fontSize: subjectHeaderFont }}>
                {subject.label}
              </div>
            </div>
          </td>
        ))}
      </tr>
    </thead>
  ), [displaySubjects, level, theadTextClass, subjectHeaderHeight, subjectHeaderFont]);

  return (
    <table className={`w-full border-collapse border border-black font-times ${tableTextClass}`} style={{ tableLayout: 'fixed' }}>
      <colgroup>
        <col style={{ width: '3%' }} />
        <col style={{ width: '25%' }} />
        <col style={{ width: '9%' }} />
        <col style={{ width: '4.5%' }} />
        {displaySubjects.map((_: any, i: number) => <col key={i} style={{ width: `${(100 - 3 - 25 - 9 - 4.5 - 4.5 - 5.5 - 6.5) / displaySubjects.length}%` }} />)}
        <col style={{ width: '4.5%' }} />
        <col style={{ width: '5.5%' }} />
        <col style={{ width: '6.5%' }} />
      </colgroup>
      {tableHeader}
      <tbody className={tbodyLeadingClass}>
        {students.map((student, index) => {
          const rowColor = getRankColor(student.rank, student.isTiedRank);
          
          return (
            <tr key={student.no} className={rowColor ? `${rowColor} border-black` : ''}>
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{student.no}</td>
              <td 
                ref={el => { nameCellRefs.current[index] = el; }}
                className={`border border-black px-2 whitespace-nowrap overflow-hidden ${cellPadClass}`}
                style={nameFontSize ? { fontSize: `${nameFontSize}pt`, lineHeight: level === 2 ? 1.08 : 1.18 } : {}}
              >
                {student.namaLengkap}
              </td>
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{student.nisn}</td>
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{student.nis}</td>
              {displaySubjects.map((subject: any) => {
                const grade = student.grades[subject.id];
                const isMissing = grade === undefined || grade === null || grade === '';
                const numGrade = typeof grade === 'number' ? grade : parseFloat(grade);
                const isBelowKkm = !isMissing && !isNaN(numGrade) && kkm != null && !isNaN(kkm) && numGrade < kkm;

                return (
                  <td 
                    key={subject.id} 
                    className={`border border-black px-1 text-center ${cellPadClass} ${
                      isMissing 
                        ? 'text-amber-900 font-bold bg-amber-100' 
                        : isBelowKkm 
                          ? 'text-red-700 font-bold bg-rose-100' 
                          : ''
                    }`}
                  >
                    {isMissing ? '-' : grade}
                  </td>
                );
              })}
              <td className={`border border-black px-1 text-center font-bold ${cellPadClass}`}>{student.total}</td>
              <td className={`border border-black px-1 text-center font-bold ${cellPadClass}`}>{student.average}</td>
              <td className={`border border-black px-1 text-center font-bold ${cellPadClass}`}>{student.rank}</td>
            </tr>
          );
        })}
        {statistics && !hideStatistics && (
          <>
            <tr className="bg-slate-50 font-bold">
              <td colSpan={4} className={`border border-black px-2 text-right ${cellPadClass}`}>Nilai Tertinggi</td>
              {displaySubjects.map((subject: any) => (
                <td key={subject.id} className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.subjects[subject.id].max}</td>
              ))}
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.total.max}</td>
              <td className={`border border-black px-1 bg-slate-100 ${cellPadClass}`} />
              <td className={`border border-black px-1 bg-white ${cellPadClass}`} />
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td colSpan={4} className={`border border-black px-2 text-right ${cellPadClass}`}>Nilai Terendah</td>
              {displaySubjects.map((subject: any) => (
                <td key={subject.id} className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.subjects[subject.id].min}</td>
              ))}
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.total.min}</td>
              <td className={`border border-black px-1 bg-slate-100 ${cellPadClass}`} />
              <td className={`border border-black px-1 bg-white ${cellPadClass}`} />
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td colSpan={4} className={`border border-black px-2 text-right ${cellPadClass}`}>Total Nilai</td>
              {displaySubjects.map((subject: any) => (
                <td key={subject.id} className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.subjects[subject.id].sum}</td>
              ))}
              <td className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.total.sum}</td>
              <td className={`border border-black px-1 bg-slate-100 ${cellPadClass}`} />
              <td className={`border border-black px-1 bg-white ${cellPadClass}`} />
            </tr>
            <tr className="bg-slate-50 font-bold">
              <td colSpan={4} className={`border border-black px-2 text-right ${cellPadClass}`}>Rata-rata Nilai</td>
              {displaySubjects.map((subject: any) => (
                <td key={subject.id} className={`border border-black px-1 text-center ${cellPadClass}`}>{statistics.subjects[subject.id].avg}</td>
              ))}
              <td className={`border border-black px-1 bg-slate-100 ${cellPadClass}`} />
              <td className={`border border-black px-1 bg-slate-100 ${cellPadClass}`} />
              <td className={`border border-black px-1 bg-white ${cellPadClass}`} />
            </tr>
          </>
        )}
      </tbody>
    </table>
  );
};
