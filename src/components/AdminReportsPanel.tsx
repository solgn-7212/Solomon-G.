import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer, Search, Trash2 } from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
  OFFICIAL_CLASS_CURRICULA,
} from '../data/educationCurriculum';
import {
  AttendanceRecord,
  ClassLevelKey,
  ExamSubmission,
  StudentAccount,
  StudentAnnualResult,
  StudentDirectoryEntry,
} from '../types';

interface AdminReportsPanelProps {
  attendanceRecords: AttendanceRecord[];
  studentResults: StudentAnnualResult[];
  examSubmissions: ExamSubmission[];
  studentAccounts: StudentAccount[];
  studentDirectory?: StudentDirectoryEntry[];
  orphanedCount?: number;
  purgingOrphans?: boolean;
  onPurgeOrphanedAttendance?: () => Promise<void>;
}

export function AdminReportsPanel({
  attendanceRecords,
  studentAccounts,
  studentDirectory = [],
  orphanedCount = 0,
  purgingOrphans = false,
  onPurgeOrphanedAttendance,
}: AdminReportsPanelProps) {
  const REPORT_PAGE_SIZE = 50;
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<'all' | ClassLevelKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportPage, setReportPage] = useState(0);

  useEffect(() => {
    setReportPage(0);
  }, [selectedMonth, selectedClass, searchQuery]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    for (const rec of attendanceRecords) {
      if (rec.sessionMonth) set.add(rec.sessionMonth);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [attendanceRecords]);

  const filteredAttendance = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      if (selectedMonth !== 'all' && rec.sessionMonth !== selectedMonth) return false;
      if (selectedClass !== 'all' && normalizeClassLevel(rec.classLevel) !== selectedClass) {
        return false;
      }
      return true;
    });
  }, [attendanceRecords, selectedMonth, selectedClass]);

  const studentReportRows = useMemo(() => {
    const map = new Map<
      string,
      {
        studentUid: string;
        fullName: string;
        baptismalName: string;
        classLevel: ClassLevelKey;
        present: number;
        late: number;
        excused: number;
        absent: number;
      }
    >();

    const knownAccountStatus = new Map<string, StudentAccount['status']>();
    for (const acc of studentAccounts) {
      knownAccountStatus.set(acc.id, acc.status);
      if (acc.status !== 'approved') continue;
      map.set(acc.id, {
        studentUid: acc.id,
        fullName: acc.fullName,
        baptismalName: acc.baptismalName,
        classLevel: normalizeClassLevel(acc.ageGroup),
        present: 0,
        late: 0,
        excused: 0,
        absent: 0,
      });
    }

    for (const entry of studentDirectory) {
      if (entry.status !== 'approved') continue;
      const uid = entry.studentUid || entry.id;
      if (!uid) continue;
      const accountStatus = knownAccountStatus.get(uid);
      if (accountStatus !== undefined && accountStatus !== 'approved') continue;
      if (!map.has(uid)) {
        map.set(uid, {
          studentUid: uid,
          fullName: entry.fullName,
          baptismalName: entry.baptismalName,
          classLevel: normalizeClassLevel(entry.classLevel),
          present: 0,
          late: 0,
          excused: 0,
          absent: 0,
        });
      }
    }

    for (const rec of filteredAttendance) {
      const existing = map.get(rec.studentUid);
      if (!existing) continue;
      existing[rec.status] += 1;
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((row) => {
        if (selectedClass !== 'all' && row.classLevel !== selectedClass) return false;
        const hasActivity = row.present + row.late + row.excused + row.absent > 0;
        if (!hasActivity && selectedMonth !== 'all') return false;
        if (!q) return true;
        return (
          row.fullName.toLowerCase().includes(q) ||
          row.baptismalName.toLowerCase().includes(q) ||
          row.studentUid.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [studentAccounts, studentDirectory, filteredAttendance, selectedClass, selectedMonth, searchQuery]);

  const reportTotalPages = Math.max(1, Math.ceil(studentReportRows.length / REPORT_PAGE_SIZE));
  const pagedReportRows = useMemo(() => {
    const safePage = Math.min(reportPage, reportTotalPages - 1);
    const start = safePage * REPORT_PAGE_SIZE;
    return studentReportRows.slice(start, start + REPORT_PAGE_SIZE);
  }, [studentReportRows, reportPage, reportTotalPages]);

  const handleExportCsv = () => {
    const header = ['Student ID', 'Full Name', 'Class Level', 'Present', 'Absent', 'Attendance %'];
    const rows = studentReportRows.map((r) => {
      const attended = r.present + r.late;
      const total = attended + r.excused + r.absent;
      const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
      const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
      return [
        esc(r.studentUid),
        esc(r.fullName),
        esc(CLASS_LEVEL_LABELS[r.classLevel]),
        attended,
        r.absent,
        `${pct}%`,
      ].join(',');
    });
    const csvContent = `\uFEFF${[header.join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${selectedMonth === 'all' ? 'all' : selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-report-view space-y-4">
      <div className="print-doc-header text-center space-y-1">
        <p className="text-[10pt] font-bold text-[#8B1E1E]">
          ❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ ፩ አምላክ ❖
        </p>
        <h1 className="text-[14pt] font-bold text-[#173A67] font-editorial">
          የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት
        </h1>
        <p className="text-[11pt] font-bold text-[#111827]">የተማሪዎች የተገኝነት ዝርዝር</p>
      </div>

      {/* Simple Filter + Action Bar */}
      <div className="flex flex-wrap items-center gap-2.5 print:hidden">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[#7D6C57] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ተማሪ ፈልግ..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
          />
        </div>

        <select
          aria-label="የተማሪዎች ክፍል"
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value as 'all' | ClassLevelKey)}
          className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
        >
          <option value="all">ሁሉም ክፍሎች</option>
          {OFFICIAL_CLASS_CURRICULA.map((cls) => (
            <option key={cls.key} value={cls.key}>
              {cls.labelAm}
            </option>
          ))}
        </select>

        {monthOptions.length > 0 && (
          <select
            aria-label="ወር"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono text-[#1F1915]"
          >
            <option value="all">ሁሉም ወራት</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          {orphanedCount > 0 && onPurgeOrphanedAttendance && (
            <button
              type="button"
              disabled={purgingOrphans}
              onClick={() => void onPurgeOrphanedAttendance()}
              className="px-3 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md text-[#8B1E1E] hover:bg-red-100/70 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {purgingOrphans
                  ? 'በማጽዳት ላይ...'
                  : `የሌሉ ተማሪዎች መዝገብ አጽዳ (${orphanedCount})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>አትም</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={studentReportRows.length === 0}
            className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#0B53A6]" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Direct Clean Student Table */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
        {studentReportRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C4E3D]">
            የተገኘ የተማሪ መረጃ የለም።
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FBF4E2]/75 border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                  <th className="py-2.5 px-4">ተማሪ</th>
                  <th className="py-2.5 px-3">ክፍል</th>
                  <th className="py-2.5 px-3 text-right font-bold text-emerald-800" title="ተገኝቷል" aria-label="ተገኝቷል">✓</th>
                  <th className="py-2.5 px-3 text-right font-bold text-[#8B1E1E]" title="ቀርቷል" aria-label="ቀርቷል">✕</th>
                  <th className="py-2.5 px-4 text-right">መገኘት %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFCFAF]">
                {pagedReportRows.map((row) => {
                  const attended = row.present + row.late;
                  const totalSessions = attended + row.excused + row.absent;
                  const pct =
                    totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : null;
                  return (
                    <tr key={row.studentUid} className="hover:bg-[#FBF4E2]/45">
                      <td className="py-2.5 px-4 font-semibold text-[#1F1915]">
                        {row.fullName}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#4A3E31] whitespace-nowrap">
                        {CLASS_LEVEL_LABELS[row.classLevel]}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-800">
                        {attended}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#8B1E1E]">
                        {row.absent}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#1F1915]">
                        {pct !== null ? `${pct}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {reportTotalPages > 1 && (
              <div className="px-4 py-2.5 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex items-center justify-between gap-3 text-xs print:hidden">
                <span className="font-mono tabular-nums text-[#4A3E31]">
                  ገጽ {reportPage + 1} / {reportTotalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reportPage === 0}
                    onClick={() => setReportPage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>ቀዳሚ</span>
                  </button>
                  <button
                    type="button"
                    disabled={reportPage >= reportTotalPages - 1}
                    onClick={() =>
                      setReportPage((p) => Math.min(reportTotalPages - 1, p + 1))
                    }
                    className="px-2.5 py-1 font-semibold bg-[#0B53A6] text-white rounded disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>ቀጣይ</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="print-doc-footer text-[9.5pt] text-[#374151]">
        <div className="space-y-4">
          <p className="font-bold">ያዘጋጀው፦</p>
          <div className="border-b border-[#64748B] pt-3" />
        </div>
        <div className="space-y-4">
          <p className="font-bold">ያረጋገጠው፦</p>
          <div className="border-b border-[#64748B] pt-3" />
        </div>
      </div>
    </div>
  );
}
