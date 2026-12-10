import React, { useMemo, useState } from 'react';
import { Award, Download, Search, Trophy } from 'lucide-react';
import {
  ClassLevelKey,
  StudentAnnualResult,
  StudentDirectoryEntry,
  StudentStudyMode,
} from '../types';
import {
  ACADEMIC_YEARS,
  CLASS_LEVEL_KEYS,
  CLASS_LEVEL_LABELS,
  useClassCurricula,
} from '../data/educationCurriculum';
import { computeClassRankMarksheet } from '../utils/validation';
import { downloadClassMarksheetPdf } from '../utils/pdfGenerator';

interface ClassRankMarksheetProps {
  results: StudentAnnualResult[];
  students: StudentDirectoryEntry[];
  allowedClasses?: ClassLevelKey[];
  preparedBy?: string;
}

export const ClassRankMarksheet: React.FC<ClassRankMarksheetProps> = ({
  results,
  students,
  allowedClasses,
  preparedBy,
}) => {
  const classTabs = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? CLASS_LEVEL_KEYS.filter((c) => allowedClasses.includes(c))
        : CLASS_LEVEL_KEYS,
    [allowedClasses]
  );

  const [selectedClass, setSelectedClass] = useState<ClassLevelKey>(classTabs[0] || 'kedamay');
  const [academicYear, setAcademicYear] = useState<string>(ACADEMIC_YEARS[0]);
  const [studyModeFilter, setStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState<string | null>(null);

  const curricula = useClassCurricula();
  const activeClass = classTabs.includes(selectedClass) ? selectedClass : classTabs[0] || 'kedamay';
  const subjects = useMemo(
    () => curricula.find((c) => c.key === activeClass)?.subjects || [],
    [curricula, activeClass]
  );

  const rankedAll = useMemo(
    () =>
      computeClassRankMarksheet(results, students, {
        classLevel: activeClass,
        academicYear,
        studyModeFilter,
      }),
    [results, students, activeClass, academicYear, studyModeFilter]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedAll;
    return rankedAll.filter(
      (e) =>
        e.studentName.toLowerCase().includes(q) ||
        e.baptismalName.toLowerCase().includes(q) ||
        String(e.rank).includes(q)
    );
  }, [rankedAll, searchQuery]);

  const stats = useMemo(() => {
    if (rankedAll.length === 0) {
      return { count: 0, classAvg: 0, passCount: 0, topStudent: null as typeof rankedAll[0] | null };
    }
    const sum = rankedAll.reduce((acc, e) => acc + e.averageOutOf100, 0);
    const passCount = rankedAll.filter((e) => e.averageOutOf100 >= 50).length;
    return {
      count: rankedAll.length,
      classAvg: Math.round((sum / rankedAll.length) * 10) / 10,
      passCount,
      topStudent: rankedAll[0],
    };
  }, [rankedAll]);

  const handleExportPdf = async () => {
    setPdfErr(null);
    setPdfBusy(true);
    try {
      const modeLabel =
        studyModeFilter === 'distance'
          ? 'የርቀት ተማሪዎች ብቻ'
          : studyModeFilter === 'regular'
          ? 'መደበኛ ተማሪዎች ብቻ'
          : 'ሁሉም ተማሪዎች (መደበኛ እና የርቀት)';
      await downloadClassMarksheetPdf({
        classLevel: activeClass,
        academicYear,
        studyModeLabel: modeLabel,
        entries: rankedAll,
        preparedBy,
      });
    } catch (err) {
      setPdfErr(err instanceof Error ? err.message : 'PDF ማውጣት አልተቻለም።');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="bg-white border border-[#DFCFAF] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#143A6B] flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#8B1E1E]" />
            የክፍል ሙሉ የውጤት ሰንጠረዥ እና የደረጃ ዝርዝር (Class Rank &amp; Marksheet)
          </h3>
          <p className="text-xs text-[#6E5D48] mt-1">
            በአማካይ ውጤት መሠረት 1ኛ፣ 2ኛ፣ 3ኛ ደረጃዎች በራስ-ሰር ይሰላሉ፤ የክፍሉን ሙሉ ሰንጠረዥ በPDF ያውርዱ።
          </p>
        </div>

        <button
          type="button"
          disabled={pdfBusy || rankedAll.length === 0}
          onClick={handleExportPdf}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B1E1E] text-white text-xs sm:text-sm font-bold hover:bg-[#6E1616] disabled:opacity-50 transition cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          {pdfBusy ? 'PDF በማዘጋጀት ላይ...' : 'ሙሉ የውጤት ሰንጠረዥ (PDF)'}
        </button>
      </div>

      {pdfErr && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#8B1E1E]">
          {pdfErr}
        </div>
      )}

      {/* Single-Class Tabs + Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#EDE2CB]">
        <div className="flex flex-wrap items-center gap-1.5">
          {classTabs.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => setSelectedClass(cls)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeClass === cls
                  ? 'bg-[#143A6B] text-white shadow-sm'
                  : 'bg-[#FAF7F0] text-[#4A3E31] border border-[#DFCFAF] hover:bg-[#F3EAD8]'
              }`}
            >
              {CLASS_LEVEL_LABELS[cls]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
          >
            {ACADEMIC_YEARS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={studyModeFilter}
            onChange={(e) => setStudyModeFilter(e.target.value as 'all' | StudentStudyMode)}
            className="px-3 py-2 rounded-xl border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
          >
            <option value="all">ሁሉም (መደበኛ + የርቀት)</option>
            <option value="regular">መደበኛ ተማሪዎች</option>
            <option value="distance">የርቀት ተማሪዎች (Coming Soon)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6E5D48] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="በስም ወይም በደረጃ ፈልግ..."
              className="pl-8 pr-3 py-2 rounded-xl border border-[#DFCFAF] bg-white text-xs text-[#1F1915] w-44 sm:w-52"
            />
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">ውጤታቸው የገባ ተማሪዎች</div>
          <div className="text-xl font-bold text-[#143A6B] font-mono tabular-nums mt-0.5">
            {stats.count}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">የክፍሉ አማካይ ውጤት</div>
          <div className="text-xl font-bold text-[#143A6B] font-mono tabular-nums mt-0.5">
            {stats.count > 0 ? `${stats.classAvg}%` : '—'}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF]">
          <div className="text-[11px] font-semibold text-[#6E5D48]">ያለፉ ተማሪዎች (≥50%)</div>
          <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-0.5">
            {stats.count > 0 ? `${stats.passCount} / ${stats.count}` : '—'}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#FBF4E2] border border-[#C9973E]/60">
          <div className="text-[11px] font-semibold text-[#8B1E1E] flex items-center gap-1">
            <Award className="w-3.5 h-3.5" />
            1ኛ ደረጃ የወጣ ተማሪ
          </div>
          <div className="text-sm font-bold text-[#1F1915] truncate mt-1">
            {stats.topStudent
              ? `${stats.topStudent.studentName} (${stats.topStudent.averageOutOf100}%)`
              : '—'}
          </div>
        </div>
      </div>

      {/* Master Marksheet Table */}
      {filteredEntries.length === 0 ? (
        <div className="py-10 text-center text-sm text-[#6E5D48]">
          በ{CLASS_LEVEL_LABELS[activeClass]} ({academicYear}) የተመዘገበ ውጤት አልተገኘም።
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#DFCFAF] rounded-xl">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#143A6B] text-[#FFFDF7]">
                <th className="py-3 px-3 font-bold whitespace-nowrap">ደረጃ</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">የተማሪው ሙሉ ስም</th>
                {subjects.map((subj) => (
                  <th
                    key={subj.key}
                    className="py-3 px-2.5 font-semibold text-center whitespace-nowrap"
                    title={subj.labelAm}
                  >
                    {subj.labelAm.length > 14 ? `${subj.labelAm.slice(0, 13)}…` : subj.labelAm}
                  </th>
                ))}
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap">ጠቅላላ</th>
                <th className="py-3 px-3 font-bold text-center whitespace-nowrap">አማካይ (/100)</th>
                <th className="py-3 px-3 font-bold whitespace-nowrap">ደረጃ / ሁኔታ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE2CB]">
              {filteredEntries.map((entry) => {
                const statusText =
                  entry.averageOutOf100 >= 85
                    ? 'እጅግ በጣም ጥሩ'
                    : entry.averageOutOf100 >= 70
                    ? 'በጣም ጥሩ'
                    : entry.averageOutOf100 >= 50
                    ? 'አልፏል'
                    : 'ተጨማሪ ክትትል';
                const statusColor =
                  entry.averageOutOf100 >= 50 ? 'text-emerald-700' : 'text-[#8B1E1E]';

                return (
                  <tr
                    key={entry.resultId}
                    className="hover:bg-[#FAF7F0] transition-colors"
                  >
                    <td className="py-3 px-3 font-mono tabular-nums font-bold whitespace-nowrap">
                      <span
                        className={
                          entry.rank === 1
                            ? 'text-[#8B1E1E]'
                            : entry.rank <= 3
                            ? 'text-[#143A6B]'
                            : 'text-[#4A3E31]'
                        }
                      >
                        {entry.rank}ኛ
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#1F1915]">{entry.studentName}</div>
                      <div className="text-[11px] text-[#6E5D48]">
                        {entry.baptismalName ? `የክርስትና፡ ${entry.baptismalName} · ` : ''}
                        {entry.studyMode === 'distance' ? 'የርቀት' : 'መደበኛ'}
                      </div>
                    </td>
                    {subjects.map((subj) => {
                      const val = entry.scores[subj.key];
                      const hasVal = typeof val === 'number';
                      return (
                        <td
                          key={subj.key}
                          className={`py-3 px-2.5 text-center font-mono tabular-nums font-semibold ${
                            !hasVal
                              ? 'text-[#9A8B7A]'
                              : val >= 50
                              ? 'text-[#143A6B]'
                              : 'text-[#8B1E1E]'
                          }`}
                        >
                          {hasVal ? val : '—'}
                        </td>
                      );
                    })}
                    <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-[#1F1915]">
                      {entry.totalScore}
                    </td>
                    <td
                      className={`py-3 px-3 text-center font-mono tabular-nums font-bold ${statusColor}`}
                    >
                      {entry.averageOutOf100}%
                    </td>
                    <td className={`py-3 px-3 text-xs font-bold whitespace-nowrap ${statusColor}`}>
                      {statusText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
