import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Info,
  XCircle,
} from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS } from '../data/departmentWorkspaces';
import { AttendanceRecord, AttendanceStatus, OfficialDepartment } from '../types';

interface StudentAttendanceHeatmapProps {
  attendanceRecords: AttendanceRecord[];
  studentName?: string;
}

interface AcademicMonthSpec {
  year: number;
  month: number; // 1-12
  monthKey: string; // YYYY-MM
  nameAm: string;
  shortEn: string;
}

const ACADEMIC_MONTH_DEFS: Array<{
  month: number;
  yearOffset: 0 | 1;
  nameAm: string;
  shortEn: string;
}> = [
  { month: 9, yearOffset: 0, nameAm: 'መስከረም', shortEn: 'Sep' },
  { month: 10, yearOffset: 0, nameAm: 'ጥቅምት', shortEn: 'Oct' },
  { month: 11, yearOffset: 0, nameAm: 'ኅዳር', shortEn: 'Nov' },
  { month: 12, yearOffset: 0, nameAm: 'ታኅሣሥ', shortEn: 'Dec' },
  { month: 1, yearOffset: 1, nameAm: 'ጥር', shortEn: 'Jan' },
  { month: 2, yearOffset: 1, nameAm: 'የካቲት', shortEn: 'Feb' },
  { month: 3, yearOffset: 1, nameAm: 'መጋቢት', shortEn: 'Mar' },
  { month: 4, yearOffset: 1, nameAm: 'ሚያዝያ', shortEn: 'Apr' },
  { month: 5, yearOffset: 1, nameAm: 'ግንቦት', shortEn: 'May' },
  { month: 6, yearOffset: 1, nameAm: 'ሰኔ', shortEn: 'Jun' },
  { month: 7, yearOffset: 1, nameAm: 'ሐምሌ', shortEn: 'Jul' },
  { month: 8, yearOffset: 1, nameAm: 'ነሐሴ', shortEn: 'Aug' },
];

const WEEKDAY_HEADERS_AM = ['ሰ', 'ማ', 'ረ', 'ሐ', 'ዓ', 'ቅ', 'እ'];

const STATUS_PRIORITY: Record<AttendanceStatus, number> = {
  present: 4,
  late: 3,
  excused: 2,
  absent: 1,
};

const STATUS_META: Record<
  AttendanceStatus,
  {
    labelAm: string;
    glyph: string;
    cellCls: string;
    badgeCls: string;
  }
> = {
  present: {
    labelAm: 'ተገኝቷል',
    glyph: '✓',
    cellCls: 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700',
    badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  late: {
    labelAm: 'ዘግይቷል',
    glyph: '◷',
    cellCls: 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600',
    badgeCls: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  excused: {
    labelAm: 'በፈቃድ',
    glyph: '◎',
    cellCls: 'bg-[#0B53A6] text-white border-[#083E7E] hover:bg-[#09458B]',
    badgeCls: 'bg-blue-50 text-[#0B53A6] border-blue-200',
  },
  absent: {
    labelAm: 'ቀርቷል',
    glyph: '✕',
    cellCls: 'bg-[#8B1E1E] text-white border-[#6E1616] hover:bg-[#721818]',
    badgeCls: 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/35',
  },
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getAcademicStartYearFromDate(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  return month >= 9 ? year : year - 1;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function getMondayFirstOffset(year: number, month: number): number {
  // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> convert to 0 = Mon ... 6 = Sun
  const jsDay = new Date(year, month - 1, 1).getDay();
  return (jsDay + 6) % 7;
}

function formatAcademicYearLabel(startYear: number): string {
  const ethYear = startYear - 7;
  return `${startYear}/${String(startYear + 1).slice(-2)} (${ethYear} ዓ.ም.)`;
}

function pickPrimaryStatus(records: AttendanceRecord[]): AttendanceStatus {
  let best: AttendanceStatus = records[0].status;
  for (let i = 1; i < records.length; i += 1) {
    const candidate = records[i].status;
    if (STATUS_PRIORITY[candidate] > STATUS_PRIORITY[best]) {
      best = candidate;
    }
  }
  return best;
}

export function StudentAttendanceHeatmap({
  attendanceRecords,
  studentName,
}: StudentAttendanceHeatmapProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const currentAcademicStartYear = useMemo(
    () => getAcademicStartYearFromDate(todayIso) ?? new Date().getFullYear(),
    [todayIso]
  );

  // Available academic years derived from records + current academic year
  const availableAcademicYears = useMemo(() => {
    const yearSet = new Set<number>([currentAcademicStartYear]);
    for (const rec of attendanceRecords) {
      const startYr = getAcademicStartYearFromDate(rec.sessionDate);
      if (startYr !== null) {
        yearSet.add(startYr);
      }
    }
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [attendanceRecords, currentAcademicStartYear]);

  // Default to the most recent academic year that actually has records (or current year)
  const initialAcademicYear = useMemo(() => {
    if (attendanceRecords.length > 0) {
      const yearsWithData = attendanceRecords
        .map((r) => getAcademicStartYearFromDate(r.sessionDate))
        .filter((y): y is number => y !== null)
        .sort((a, b) => b - a);
      if (yearsWithData.length > 0) {
        return yearsWithData[0];
      }
    }
    return currentAcademicStartYear;
  }, [attendanceRecords, currentAcademicStartYear]);

  const [selectedStartYear, setSelectedStartYear] = useState<number>(initialAcademicYear);
  const [departmentFilter, setDepartmentFilter] = useState<'all' | OfficialDepartment>('all');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [focusedMonthKey, setFocusedMonthKey] = useState<string | null>(null);
  const [showAllCalendarMonths, setShowAllCalendarMonths] = useState(false);

  // Keep selectedStartYear valid when records load asynchronously
  useEffect(() => {
    if (!availableAcademicYears.includes(selectedStartYear)) {
      setSelectedStartYear(initialAcademicYear);
    }
  }, [availableAcademicYears, selectedStartYear, initialAcademicYear]);

  // Once records arrive for the first time, snap to the latest year that has data if current year is empty
  const hasAutoSnappedRef = React.useRef(false);
  useEffect(() => {
    if (!hasAutoSnappedRef.current && attendanceRecords.length > 0) {
      hasAutoSnappedRef.current = true;
      setSelectedStartYear(initialAcademicYear);
    }
  }, [attendanceRecords.length, initialAcademicYear]);

  // Academic year bounds: Sep 01 of startYear -> Aug 31 of startYear + 1
  const yearStartIso = `${selectedStartYear}-09-01`;
  const yearEndIso = `${selectedStartYear + 1}-08-31`;

  const recordsInAcademicYear = useMemo(() => {
    return attendanceRecords.filter(
      (r) => r.sessionDate >= yearStartIso && r.sessionDate <= yearEndIso
    );
  }, [attendanceRecords, yearStartIso, yearEndIso]);

  const departmentsInYear = useMemo(() => {
    const set = new Set<OfficialDepartment>();
    for (const rec of recordsInAcademicYear) {
      set.add(rec.department);
    }
    return Array.from(set);
  }, [recordsInAcademicYear]);

  // Reset department filter if the selected department has no entries in this year
  useEffect(() => {
    if (departmentFilter !== 'all' && !departmentsInYear.includes(departmentFilter)) {
      setDepartmentFilter('all');
    }
  }, [departmentFilter, departmentsInYear]);

  const filteredRecords = useMemo(() => {
    if (departmentFilter === 'all') return recordsInAcademicYear;
    return recordsInAcademicYear.filter((r) => r.department === departmentFilter);
  }, [recordsInAcademicYear, departmentFilter]);

  // Group records by YYYY-MM-DD and YYYY-MM
  const { byDate, byMonth } = useMemo(() => {
    const dateMap = new Map<string, AttendanceRecord[]>();
    const monthMap = new Map<string, AttendanceRecord[]>();
    for (const rec of filteredRecords) {
      const dateList = dateMap.get(rec.sessionDate) ?? [];
      dateList.push(rec);
      dateMap.set(rec.sessionDate, dateList);

      const mKey = rec.sessionDate.slice(0, 7);
      const monthList = monthMap.get(mKey) ?? [];
      monthList.push(rec);
      monthMap.set(mKey, monthList);
    }
    return { byDate: dateMap, byMonth: monthMap };
  }, [filteredRecords]);

  // 12 academic month definitions
  const academicMonths: AcademicMonthSpec[] = useMemo(() => {
    return ACADEMIC_MONTH_DEFS.map((def) => {
      const year = selectedStartYear + def.yearOffset;
      const monthKey = `${year}-${String(def.month).padStart(2, '0')}`;
      return {
        year,
        month: def.month,
        monthKey,
        nameAm: def.nameAm,
        shortEn: def.shortEn,
      };
    });
  }, [selectedStartYear]);

  // Summary metrics + weekly consistency streaks
  const metrics = useMemo(() => {
    let present = 0;
    let late = 0;
    let excused = 0;
    let absent = 0;

    for (const rec of filteredRecords) {
      if (rec.status === 'present') present += 1;
      else if (rec.status === 'late') late += 1;
      else if (rec.status === 'excused') excused += 1;
      else absent += 1;
    }

    const total = filteredRecords.length;
    const attended = present + late;
    const rate = total > 0 ? Math.round((attended / total) * 100) : null;

    // Streak computed chronologically per recorded date (present or late keeps streak alive)
    const sortedDateKeys = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
    let bestStreak = 0;
    let runningStreak = 0;
    for (const dk of sortedDateKeys) {
      const dayRecords = byDate.get(dk) ?? [];
      const attendedDay = dayRecords.some(
        (r) => r.status === 'present' || r.status === 'late'
      );
      if (attendedDay) {
        runningStreak += 1;
        if (runningStreak > bestStreak) bestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }
    const currentStreak = runningStreak;

    return {
      total,
      present,
      late,
      excused,
      absent,
      attended,
      rate,
      currentStreak,
      bestStreak,
    };
  }, [filteredRecords, byDate]);

  // Auto-select latest recorded date when year/filter changes and current selection isn't valid
  useEffect(() => {
    if (selectedDateKey && byDate.has(selectedDateKey)) return;
    if (focusedMonthKey && byMonth.has(focusedMonthKey)) return;
    const sortedDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
    if (sortedDates.length > 0) {
      setSelectedDateKey(sortedDates[0]);
      setFocusedMonthKey(null);
    } else {
      setSelectedDateKey(null);
      setFocusedMonthKey(null);
    }
  }, [selectedStartYear, departmentFilter, byDate, byMonth, selectedDateKey, focusedMonthKey]);

  const activeYearIndex = availableAcademicYears.indexOf(selectedStartYear);
  const canGoOlderYear =
    activeYearIndex >= 0 && activeYearIndex < availableAcademicYears.length - 1;
  const canGoNewerYear = activeYearIndex > 0;

  // Records shown in the bottom inspector drawer
  const inspectedRecords = useMemo(() => {
    if (selectedDateKey && byDate.has(selectedDateKey)) {
      return byDate.get(selectedDateKey) ?? [];
    }
    if (focusedMonthKey && byMonth.has(focusedMonthKey)) {
      return [...(byMonth.get(focusedMonthKey) ?? [])].sort((a, b) =>
        b.sessionDate.localeCompare(a.sessionDate)
      );
    }
    return [];
  }, [selectedDateKey, focusedMonthKey, byDate, byMonth]);

  const focusedMonthSpec = useMemo(
    () => academicMonths.find((m) => m.monthKey === focusedMonthKey) || null,
    [academicMonths, focusedMonthKey]
  );

  const visibleCalendarMonths = useMemo(() => {
    if (metrics.total === 0) return [];
    if (showAllCalendarMonths) return academicMonths;
    return academicMonths.filter(
      (m) => (byMonth.get(m.monthKey)?.length ?? 0) > 0 || focusedMonthKey === m.monthKey
    );
  }, [academicMonths, byMonth, focusedMonthKey, metrics.total, showAllCalendarMonths]);

  return (
    <section
      aria-label="ዓመታዊ የተገኝነት መከታተያ ካርታ"
      className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden"
    >
      {/* Clean Header & Academic Year Controls */}
      <div className="bg-[#FAF7F0] px-4 sm:px-5 py-3.5 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-[#143A6B] flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#0B53A6] shrink-0" />
          <span>
            {studentName ? `${studentName} — ` : ''}የተገኝነት መከታተያ
          </span>
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          {/* Department Filter (if records span >1 department) */}
          {departmentsInYear.length > 1 && (
            <select
              aria-label="በክፍል አጣራ"
              value={departmentFilter}
              onChange={(e) =>
                setDepartmentFilter(e.target.value as 'all' | OfficialDepartment)
              }
              className="px-2.5 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
            >
              <option value="all">ሁሉም ክፍሎች ({recordsInAcademicYear.length})</option>
              {departmentsInYear.map((dept) => (
                <option key={dept} value={dept}>
                  {DEPT_WORKSPACE_CONFIGS[dept]?.nameAm || dept}
                </option>
              ))}
            </select>
          )}

          {/* Academic Year Switcher */}
          <div className="inline-flex items-center border border-[#D4C29E] rounded-md bg-[#FFFDF7] overflow-hidden">
            <button
              type="button"
              disabled={!canGoOlderYear}
              onClick={() => {
                if (canGoOlderYear) {
                  setSelectedStartYear(availableAcademicYears[activeYearIndex + 1]);
                  setSelectedDateKey(null);
                  setFocusedMonthKey(null);
                }
              }}
              className="p-1.5 text-[#3D3329] hover:bg-[#F3E7C9] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer border-r border-[#DFCFAF]"
              aria-label="ቀዳሚ የትምህርት ዘመን"
              title="ቀዳሚ የትምህርት ዘመን"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              aria-label="የትምህርት ዘመን ምረጥ"
              value={selectedStartYear}
              onChange={(e) => {
                setSelectedStartYear(Number(e.target.value));
                setSelectedDateKey(null);
                setFocusedMonthKey(null);
              }}
              className="px-3 py-1.5 text-xs font-bold font-mono tabular-nums text-[#0B53A6] bg-transparent focus:outline-none cursor-pointer"
            >
              {availableAcademicYears.map((yr) => (
                <option key={yr} value={yr}>
                  {formatAcademicYearLabel(yr)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!canGoNewerYear}
              onClick={() => {
                if (canGoNewerYear) {
                  setSelectedStartYear(availableAcademicYears[activeYearIndex - 1]);
                  setSelectedDateKey(null);
                  setFocusedMonthKey(null);
                }
              }}
              className="p-1.5 text-[#3D3329] hover:bg-[#F3E7C9] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer border-l border-[#DFCFAF]"
              aria-label="ቀጣይ የትምህርት ዘመን"
              title="ቀጣይ የትምህርት ዘመን"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Consistency Strip (Single-Elevation Hairline Grid) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DFCFAF] border-b border-[#DFCFAF] bg-[#FFFDF7]">
        <div className="p-3.5 sm:px-5 space-y-0.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ዓመታዊ የተገኝነት መጠን</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0B53A6]">
            {metrics.rate !== null ? `${metrics.rate}%` : '—'}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#5C4E3D]">
            {metrics.attended} / {metrics.total} መርሐግብር
          </p>
        </div>

        <div className="p-3.5 sm:px-5 space-y-0.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">በሰዓቱ እና ዘግይቶ</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {metrics.present}{' '}
            <span className="text-xs font-semibold text-amber-700">
              (+{metrics.late} ዘግይቶ)
            </span>
          </p>
          <p className="text-[11px] text-[#5C4E3D]">የተሳትፎ ቀናት ድምር</p>
        </div>

        <div className="p-3.5 sm:px-5 space-y-0.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ተከታታይ ተሳትፎ</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#C2410C]" />
            <span>{metrics.currentStreak}</span>
          </p>
          <p className="text-[11px] font-mono tabular-nums text-[#5C4E3D]">
            ከፍተኛ ተከታታይ፡ {metrics.bestStreak} ቀን
          </p>
        </div>

        <div className="p-3.5 sm:px-5 space-y-0.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">በፈቃድ እና ቀሪ</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#1F1915]">
            {metrics.excused}{' '}
            <span className="text-xs font-normal text-[#5C4E3D]">በፈቃድ</span>{' '}
            <span className="text-[#DFCFAF]">·</span>{' '}
            <span className="text-[#8B1E1E]">{metrics.absent}</span>{' '}
            <span className="text-xs font-normal text-[#5C4E3D]">ቀሪ</span>
          </p>
          <p className="text-[11px] text-[#5C4E3D]">የዓመቱ የተረጋገጠ ሪፖርት</p>
        </div>
      </div>

      {/* 12-Month Consistency Bar Strip + Explicit Legend */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#DFCFAF] bg-[#FBF4E2]/55 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#1F1915]">
            የ12ቱ ወራት የወር በወር ንጽጽር
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#3D3329]">
            {(Object.keys(STATUS_META) as AttendanceStatus[]).map((st) => {
              const meta = STATUS_META[st];
              return (
                <span key={st} className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className={`w-4 h-4 rounded-[3px] border inline-flex items-center justify-center text-[9px] font-bold ${meta.cellCls}`}
                    aria-hidden="true"
                  >
                    {meta.glyph}
                  </span>
                  <span>{meta.labelAm}</span>
                </span>
              );
            })}
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="w-4 h-4 rounded-[3px] border border-[#D4C29E] bg-[#FBF4E2] inline-flex items-center justify-center text-[9px] text-[#7A6B59]"
                aria-hidden="true"
              >
                —
              </span>
              <span>መርሐግብር የለም</span>
            </span>
          </div>
        </div>

        {/* 12-Month Trend Bars */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
          {academicMonths.map((mSpec) => {
            const recs = byMonth.get(mSpec.monthKey) ?? [];
            const total = recs.length;
            const attended = recs.filter(
              (r) => r.status === 'present' || r.status === 'late'
            ).length;
            const pct = total > 0 ? Math.round((attended / total) * 100) : null;
            const barTone =
              pct === null
                ? 'bg-[#E5D7BA]'
                : pct >= 80
                ? 'bg-emerald-600'
                : pct >= 50
                ? 'bg-amber-500'
                : 'bg-[#8B1E1E]';
            const isMonthFocused = focusedMonthKey === mSpec.monthKey;

            return (
              <button
                key={mSpec.monthKey}
                type="button"
                onClick={() => {
                  if (total > 0) {
                    setSelectedDateKey(null);
                    setFocusedMonthKey(isMonthFocused ? null : mSpec.monthKey);
                  }
                }}
                disabled={total === 0}
                title={
                  pct !== null
                    ? `${mSpec.nameAm} ${mSpec.year}: ${attended}/${total} (${pct}%)`
                    : `${mSpec.nameAm} ${mSpec.year}: መረጃ የለም`
                }
                className={`p-1.5 rounded border text-center transition-colors ${
                  isMonthFocused
                    ? 'border-[#0B53A6] bg-[#FFFDF7]'
                    : 'border-[#DFCFAF] bg-[#FFFDF7]/80 hover:bg-[#FFFDF7]'
                } ${total > 0 ? 'cursor-pointer' : 'cursor-default opacity-75'}`}
              >
                <div className="h-8 w-full bg-[#FBF4E2] rounded-[2px] flex items-end overflow-hidden border border-[#DFCFAF]/70">
                  <div
                    className={`w-full transition-all ${barTone}`}
                    style={{
                      height: pct !== null ? `${Math.max(12, pct)}%` : '10%',
                    }}
                  />
                </div>
                <span className="block text-[10px] font-bold text-[#1F1915] mt-1 truncate">
                  {mSpec.nameAm}
                </span>
                <span className="block text-[10px] font-mono tabular-nums text-[#5C4E3D]">
                  {pct !== null ? `${pct}%` : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Calendar Matrix (Shown cleanly only for active months unless expanded) */}
      <div className="p-4 sm:p-5 space-y-4">
        {metrics.total === 0 ? (
          <div className="py-5 px-4 text-center text-xs text-[#5C4E3D] flex items-center justify-center gap-2">
            <Info className="w-4 h-4 text-[#0B53A6] shrink-0" />
            <span>
              በ<strong>{formatAcademicYearLabel(selectedStartYear)}</strong> የትምህርት ዘመን ገና የተመዘገበ ተገኝነት የለም።
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs text-[#5C4E3D]">
            <span className="tabular-nums">
              የተመዘገቡ ወራት፡ {visibleCalendarMonths.length} / 12
            </span>
            <button
              type="button"
              onClick={() => setShowAllCalendarMonths((v) => !v)}
              className="text-xs font-semibold text-[#0B53A6] hover:underline cursor-pointer"
            >
              {showAllCalendarMonths ? 'የተመዘገቡትን ወራት ብቻ አሳይ' : 'ሁሉንም 12 ወራት አሳይ'}
            </button>
          </div>
        )}

        {visibleCalendarMonths.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {visibleCalendarMonths.map((mSpec) => {
            const daysInMonth = getDaysInMonth(mSpec.year, mSpec.month);
            const offset = getMondayFirstOffset(mSpec.year, mSpec.month);
            const monthRecs = byMonth.get(mSpec.monthKey) ?? [];
            const monthAttended = monthRecs.filter(
              (r) => r.status === 'present' || r.status === 'late'
            ).length;
            const monthRate =
              monthRecs.length > 0
                ? Math.round((monthAttended / monthRecs.length) * 100)
                : null;
            const isMonthFocused = focusedMonthKey === mSpec.monthKey;

            return (
              <div
                key={mSpec.monthKey}
                className={`border rounded-md bg-[#FFFDF7] overflow-hidden transition-colors ${
                  isMonthFocused ? 'border-[#0B53A6] ring-1 ring-[#0B53A6]' : 'border-[#DFCFAF]'
                }`}
              >
                {/* Month Card Header */}
                <button
                  type="button"
                  disabled={monthRecs.length === 0}
                  onClick={() => {
                    setSelectedDateKey(null);
                    setFocusedMonthKey(isMonthFocused ? null : mSpec.monthKey);
                  }}
                  className={`w-full px-3 py-2 bg-[#FBF4E2]/80 border-b border-[#DFCFAF] flex items-center justify-between gap-2 text-left ${
                    monthRecs.length > 0 ? 'hover:bg-[#F3E7C9]/70 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div>
                    <span className="text-xs font-bold text-[#0B53A6]">
                      {mSpec.nameAm}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#5C4E3D] ml-1.5">
                      {mSpec.shortEn} {mSpec.year}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-mono tabular-nums font-bold ${
                      monthRate === null
                        ? 'text-[#7A6B59]'
                        : monthRate >= 80
                        ? 'text-emerald-700'
                        : monthRate >= 50
                        ? 'text-amber-700'
                        : 'text-[#8B1E1E]'
                    }`}
                  >
                    {monthRate !== null
                      ? `${monthAttended}/${monthRecs.length} (${monthRate}%)`
                      : '0/0'}
                  </span>
                </button>

                {/* Thin Monthly Consistency Fill Bar */}
                <div className="h-1 w-full bg-[#FBF4E2]">
                  {monthRate !== null && (
                    <div
                      className={`h-full ${
                        monthRate >= 80
                          ? 'bg-emerald-600'
                          : monthRate >= 50
                          ? 'bg-amber-500'
                          : 'bg-[#8B1E1E]'
                      }`}
                      style={{ width: `${monthRate}%` }}
                    />
                  )}
                </div>

                {/* 7-Column Mon-Sun Heatmap Grid */}
                <div className="p-2.5 space-y-1">
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {WEEKDAY_HEADERS_AM.map((wd, idx) => (
                      <span
                        key={wd}
                        className={`text-[9px] font-bold ${
                          idx === 6 ? 'text-[#8B1E1E]' : 'text-[#6A5C4C]'
                        }`}
                      >
                        {wd}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: offset }).map((_, emptyIdx) => (
                      <div key={`empty-${emptyIdx}`} className="aspect-square" />
                    ))}

                    {Array.from({ length: daysInMonth }).map((_, dayIdx) => {
                      const dayNum = dayIdx + 1;
                      const dateIso = `${mSpec.monthKey}-${String(dayNum).padStart(2, '0')}`;
                      const dayRecords = byDate.get(dateIso);
                      const isToday = dateIso === todayIso;
                      const isSelected = selectedDateKey === dateIso;

                      if (!dayRecords || dayRecords.length === 0) {
                        return (
                          <div
                            key={dateIso}
                            title={`${dateIso} — መርሐግብር የለም`}
                            className={`aspect-square rounded-[3px] border flex items-center justify-center text-[9px] font-mono tabular-nums select-none ${
                              isToday
                                ? 'border-[#0B53A6] bg-[#EFF6FF] text-[#0B53A6] font-bold'
                                : 'border-[#DFCFAF]/75 bg-[#FBF4E2]/70 text-[#8A7B68]'
                            }`}
                          >
                            {dayNum}
                          </div>
                        );
                      }

                      const primaryStatus = pickPrimaryStatus(dayRecords);
                      const meta = STATUS_META[primaryStatus];
                      const tooltipSummary = dayRecords
                        .map(
                          (r) =>
                            `${r.sessionTitle} (${STATUS_META[r.status].labelAm})`
                        )
                        .join(' · ');

                      return (
                        <button
                          key={dateIso}
                          type="button"
                          onClick={() => {
                            setFocusedMonthKey(null);
                            setSelectedDateKey(isSelected ? null : dateIso);
                          }}
                          title={`${dateIso}: ${tooltipSummary}`}
                          aria-label={`${dateIso}: ${tooltipSummary}`}
                          className={`relative aspect-square rounded-[3px] border flex items-center justify-center text-[9px] font-mono tabular-nums font-bold cursor-pointer transition-transform ${
                            meta.cellCls
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#1F1915] ring-offset-1 scale-105 z-10'
                              : ''
                          }`}
                        >
                          <span>{dayNum}</span>
                          {dayRecords.length > 1 && (
                            <span
                              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-white border border-[#1F1915]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {/* Interactive Day / Month Session Detail Inspector */}
        {inspectedRecords.length > 0 && (
          <div className="border border-[#DFCFAF] rounded-md bg-[#FBF4E2]/65 overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0B53A6] font-mono tabular-nums">
                {selectedDateKey
                  ? `❖ የተመረጠው ቀን ዝርዝር · ${selectedDateKey} (${inspectedRecords.length} መርሐግብር)`
                  : focusedMonthSpec
                  ? `❖ የ${focusedMonthSpec.nameAm} (${focusedMonthSpec.year}) መርሐግብሮች (${inspectedRecords.length})`
                  : 'ዝርዝር'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  setFocusedMonthKey(null);
                }}
                className="text-[11px] font-semibold text-[#5C4E3D] hover:text-[#1F1915] underline cursor-pointer"
              >
                ዝርዝሩን ዝጋ
              </button>
            </div>
            <div className="divide-y divide-[#DFCFAF] bg-[#FFFDF7]">
              {inspectedRecords.map((rec) => {
                const meta = STATUS_META[rec.status];
                const StatusIcon =
                  rec.status === 'present'
                    ? CheckCircle2
                    : rec.status === 'late'
                    ? Clock
                    : rec.status === 'excused'
                    ? Info
                    : XCircle;
                const deptName =
                  DEPT_WORKSPACE_CONFIGS[rec.department]?.nameAm || rec.department;

                return (
                  <div
                    key={rec.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#1F1915]">
                        {rec.sessionTitle}
                      </p>
                      <p className="text-[11px] text-[#5C4E3D]">
                        <span className="font-mono tabular-nums">{rec.sessionDate}</span>
                        {' · '}
                        <span>{deptName}</span>
                        {rec.notes ? ` · ማስታወሻ፡ ${rec.notes}` : ''}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded border self-start sm:self-center shrink-0 ${meta.badgeCls}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span>{meta.labelAm}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
