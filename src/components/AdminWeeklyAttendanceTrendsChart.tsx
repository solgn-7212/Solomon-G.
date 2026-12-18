import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays } from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../data/departmentWorkspaces';
import {
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
  OFFICIAL_CLASS_CURRICULA,
} from '../data/educationCurriculum';
import { AttendanceRecord, ClassLevelKey, OfficialDepartment } from '../types';
import { gregorianToJdn, jdnToEthiopian } from '../utils/ethiopianCalendar';

export interface AdminWeeklyAttendanceTrendsChartProps {
  attendanceRecords: AttendanceRecord[];
  controlledDept?: 'all' | OfficialDepartment;
  controlledClass?: 'all' | ClassLevelKey;
  onOpenReports?: () => void;
  compact?: boolean;
}

type MetricMode = 'rate' | 'count';
type WeekRangeOption = '8' | '12' | '26' | 'all';

const DEPT_COLORS: Record<OfficialDepartment, string> = {
  education_training: '#0B53A6',
  mezmur_arts: '#8B1E1E',
  hr_admin: '#059669',
  program_gubae: '#D97706',
  finance_property: '#0D9488',
  info_relations: '#4338CA',
  planning_dev: '#7C2D12',
};

const SHORT_DEPT_LABELS: Record<OfficialDepartment, string> = {
  education_training: 'ትምህርትና ስልጠና',
  mezmur_arts: 'መዝሙርና ሥነ ጥበባት',
  hr_admin: 'ሰው ሀብት',
  program_gubae: 'መርሐ ግብርና ጉባኤ',
  finance_property: 'ሒሳብና ንብረት',
  info_relations: 'መረጃና ግንኙነት',
  planning_dev: 'ዕቅድና ልማት',
};

function parseIsoDateUtc(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

function formatUtcIso(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(dt: Date): string {
  const jdn = gregorianToJdn(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  const eth = jdnToEthiopian(jdn);
  return `${eth.monthName} ${eth.day}`;
}

function getMondayWeekBucket(isoDate: string): {
  weekStartIso: string;
  axisLabel: string;
  rangeLabel: string;
} | null {
  const dt = parseIsoDateUtc(isoDate);
  if (!dt) return null;
  const dayOfWeek = (dt.getUTCDay() + 6) % 7;
  const monday = new Date(dt.getTime());
  monday.setUTCDate(monday.getUTCDate() - dayOfWeek);
  const sunday = new Date(monday.getTime());
  sunday.setUTCDate(sunday.getUTCDate() + 6);

  return {
    weekStartIso: formatUtcIso(monday),
    axisLabel: formatShortDate(monday),
    rangeLabel: `${formatShortDate(monday)} – ${formatShortDate(sunday)}`,
  };
}

interface DeptWeekCell {
  attended: number;
  total: number;
  rate: number;
}

interface WeeklyTrendRow {
  weekStartIso: string;
  axisLabel: string;
  rangeLabel: string;
  overallRate: number;
  totalAttended: number;
  totalRecords: number;
  byDept: Partial<Record<OfficialDepartment, DeptWeekCell>>;
  [key: string]:
    | string
    | number
    | Partial<Record<OfficialDepartment, DeptWeekCell>>
    | undefined;
}

interface TooltipPayloadEntry {
  payload?: WeeklyTrendRow;
}

function WeeklyTrendsTooltip({
  active,
  payload,
  metricMode,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  metricMode: MetricMode;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const deptEntries = SEVEN_DEPARTMENT_KEYS.map((dept) => {
    const cell = row.byDept[dept];
    if (!cell || cell.total === 0) return null;
    return {
      dept,
      label: SHORT_DEPT_LABELS[dept],
      color: DEPT_COLORS[dept],
      cell,
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="bg-[#FFFDF7] border border-[#D4C29E] rounded-md shadow-md px-3 py-2 text-xs text-[#1F1915] min-w-[200px]">
      <div className="border-b border-[#DFCFAF] pb-1 mb-1.5 flex items-center justify-between gap-3">
        <span className="font-bold text-[#0B53A6] font-mono tabular-nums">{row.rangeLabel}</span>
        <span className="font-mono tabular-nums text-[#5C4E3D]">{row.overallRate}%</span>
      </div>
      <div className="space-y-1">
        {deptEntries.map((entry) => (
          <div
            key={entry.dept}
            className="flex items-center justify-between gap-3 text-[11px]"
          >
            <span className="inline-flex items-center gap-1.5 text-[#1F1915] truncate">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span className="truncate">{entry.label}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-[#173A67] shrink-0">
              {metricMode === 'rate'
                ? `${entry.cell.rate}%`
                : `${entry.cell.attended}/${entry.cell.total}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminWeeklyAttendanceTrendsChart({
  attendanceRecords,
  controlledDept,
  controlledClass,
  onOpenReports,
  compact = false,
}: AdminWeeklyAttendanceTrendsChartProps) {
  const [metricMode, setMetricMode] = useState<MetricMode>('rate');
  const [weekRange, setWeekRange] = useState<WeekRangeOption>('12');
  const [internalDept, setInternalDept] = useState<'all' | OfficialDepartment>('all');
  const [internalClass, setInternalClass] = useState<'all' | ClassLevelKey>('all');

  const activeDeptFilter = controlledDept !== undefined ? controlledDept : internalDept;
  const activeClassFilter = controlledClass !== undefined ? controlledClass : internalClass;

  const activeDepts: OfficialDepartment[] = useMemo(() => {
    if (activeDeptFilter !== 'all') return [activeDeptFilter];
    return SEVEN_DEPARTMENT_KEYS;
  }, [activeDeptFilter]);

  const classFilteredRecords = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      if (activeClassFilter !== 'all' && normalizeClassLevel(rec.classLevel) !== activeClassFilter) {
        return false;
      }
      return true;
    });
  }, [attendanceRecords, activeClassFilter]);

  const departmentsWithData = useMemo(() => {
    const counts = new Map<OfficialDepartment, number>();
    for (const rec of classFilteredRecords) {
      counts.set(rec.department, (counts.get(rec.department) || 0) + 1);
    }
    return SEVEN_DEPARTMENT_KEYS.filter((dept) => (counts.get(dept) || 0) > 0);
  }, [classFilteredRecords]);

  const chartDepts = useMemo(() => {
    const set = new Set(activeDepts);
    const matching = departmentsWithData.filter((d) => set.has(d));
    return matching.length > 0 ? matching : activeDepts;
  }, [activeDepts, departmentsWithData]);

  const allWeeklyRows = useMemo<WeeklyTrendRow[]>(() => {
    const weekMap = new Map<
      string,
      {
        weekStartIso: string;
        axisLabel: string;
        rangeLabel: string;
        depts: Map<OfficialDepartment, { attended: number; total: number }>;
      }
    >();

    const activeDeptSet = new Set(activeDepts);

    for (const rec of classFilteredRecords) {
      if (!activeDeptSet.has(rec.department)) continue;
      const bucket = getMondayWeekBucket(rec.sessionDate);
      if (!bucket) continue;

      let weekEntry = weekMap.get(bucket.weekStartIso);
      if (!weekEntry) {
        weekEntry = {
          weekStartIso: bucket.weekStartIso,
          axisLabel: bucket.axisLabel,
          rangeLabel: bucket.rangeLabel,
          depts: new Map(),
        };
        weekMap.set(bucket.weekStartIso, weekEntry);
      }

      const deptBucket = weekEntry.depts.get(rec.department) || { attended: 0, total: 0 };
      if (rec.status === 'present' || rec.status === 'late') {
        deptBucket.attended += 1;
      }
      deptBucket.total += 1;
      weekEntry.depts.set(rec.department, deptBucket);
    }

    return Array.from(weekMap.values())
      .sort((a, b) => a.weekStartIso.localeCompare(b.weekStartIso))
      .map((week) => {
        const byDept: Partial<Record<OfficialDepartment, DeptWeekCell>> = {};
        let totalAttended = 0;
        let totalRecords = 0;

        const row: WeeklyTrendRow = {
          weekStartIso: week.weekStartIso,
          axisLabel: week.axisLabel,
          rangeLabel: week.rangeLabel,
          overallRate: 0,
          totalAttended: 0,
          totalRecords: 0,
          byDept,
        };

        for (const dept of SEVEN_DEPARTMENT_KEYS) {
          const stats = week.depts.get(dept);
          if (stats && stats.total > 0) {
            const rate = Math.round((stats.attended / stats.total) * 100);
            byDept[dept] = {
              attended: stats.attended,
              total: stats.total,
              rate,
            };
            row[`${dept}_rate`] = rate;
            row[`${dept}_count`] = stats.attended;
            totalAttended += stats.attended;
            totalRecords += stats.total;
          } else if (metricMode === 'count') {
            row[`${dept}_count`] = 0;
          }
        }

        row.totalAttended = totalAttended;
        row.totalRecords = totalRecords;
        row.overallRate =
          totalRecords > 0 ? Math.round((totalAttended / totalRecords) * 100) : 0;
        return row;
      });
  }, [classFilteredRecords, activeDepts, metricMode]);

  const displayedWeeks = useMemo(() => {
    if (weekRange === 'all') return allWeeklyRows;
    const n = Number(weekRange);
    if (allWeeklyRows.length <= n) return allWeeklyRows;
    return allWeeklyRows.slice(allWeeklyRows.length - n);
  }, [allWeeklyRows, weekRange]);

  const summary = useMemo(() => {
    let att = 0;
    let total = 0;
    for (const w of displayedWeeks) {
      att += w.totalAttended;
      total += w.totalRecords;
    }
    return {
      weeks: displayedWeeks.length,
      avgRate: total > 0 ? Math.round((att / total) * 100) : 0,
    };
  }, [displayedWeeks]);

  return (
    <div className="print-avoid-break bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
      <div className="px-4 py-3 bg-[#FBF4E2]/70 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CalendarDays className="w-4 h-4 text-[#0B53A6] shrink-0" />
          <h3 className="text-sm font-bold text-[#0B53A6] truncate">
            ሳምንታዊ የተገኝነት ግራፍ
          </h3>
          {summary.weeks > 0 && (
            <span className="text-xs font-mono tabular-nums text-[#5C4E3D]">
              · {summary.avgRate}% ({summary.weeks} ሳምንታት)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {controlledDept === undefined && (
            <select
              aria-label="የአገልግሎት ክፍል"
              value={internalDept}
              onChange={(e) => setInternalDept(e.target.value as 'all' | OfficialDepartment)}
              className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
            >
              <option value="all">ሁሉም ክፍላት</option>
              {SEVEN_DEPARTMENT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {DEPT_WORKSPACE_CONFIGS[key].code}. {SHORT_DEPT_LABELS[key]}
                </option>
              ))}
            </select>
          )}

          {controlledClass === undefined && (
            <select
              aria-label="የተማሪዎች ክፍል"
              value={internalClass}
              onChange={(e) => setInternalClass(e.target.value as 'all' | ClassLevelKey)}
              className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
            >
              <option value="all">ሁሉም ደረጃዎች</option>
              {OFFICIAL_CLASS_CURRICULA.map((cls) => (
                <option key={cls.key} value={cls.key}>
                  {cls.labelAm}
                </option>
              ))}
            </select>
          )}

          <div
            className="inline-flex items-center p-0.5 bg-[#EFE5CD] border border-[#D4C29E] rounded"
            role="group"
            aria-label="Chart Metric Mode"
          >
            <button
              type="button"
              onClick={() => setMetricMode('rate')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                metricMode === 'rate'
                  ? 'bg-[#0B53A6] text-white'
                  : 'text-[#4A3E31] hover:text-[#1F1915]'
              }`}
            >
              %
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('count')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                metricMode === 'count'
                  ? 'bg-[#0B53A6] text-white'
                  : 'text-[#4A3E31] hover:text-[#1F1915]'
              }`}
            >
              ብዛት
            </button>
          </div>

          <select
            aria-label="የሳምንታት ብዛት"
            value={weekRange}
            onChange={(e) => setWeekRange(e.target.value as WeekRangeOption)}
            className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
          >
            <option value="8">8 ሳምንት</option>
            <option value="12">12 ሳምንት</option>
            <option value="26">26 ሳምንት</option>
            <option value="all">ሁሉም</option>
          </select>

          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              className="px-2.5 py-1 text-xs font-semibold text-[#8B1E1E] bg-[#FFFDF7] border border-[#D4C29E] rounded hover:bg-[#F3E7C9] cursor-pointer"
            >
              ዝርዝር →
            </button>
          )}
        </div>
      </div>

      <div className="p-4">
        {displayedWeeks.length === 0 ? (
          <div className="h-52 flex flex-col items-center justify-center text-center px-4 bg-[#FBF4E2]/40 rounded border border-dashed border-[#DFCFAF] text-xs text-[#5C4E3D]">
            {attendanceRecords.length === 0
              ? 'ሳምንታዊ የተገኝነት መዝገብ ሲገባ ግራፉ እዚህ ይታያል።'
              : `ከተመረጠው ማጣሪያ (${
                  activeClassFilter === 'all' ? 'ሁሉም' : CLASS_LEVEL_LABELS[activeClassFilter]
                }) ጋር የሚዛመድ መረጃ የለም።`}
          </div>
        ) : (
          <div className={`${compact ? 'h-56' : 'h-64'} w-full min-w-0`}>
            <ResponsiveContainer width="100%" height="100%">
              {metricMode === 'rate' ? (
                <LineChart
                  data={displayedWeeks}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8DEC6" />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fontSize: 11, fill: '#4A3E31' }}
                    stroke="#D4C29E"
                  />
                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: '#4A3E31' }}
                    stroke="#D4C29E"
                  />
                  <Tooltip content={<WeeklyTrendsTooltip metricMode="rate" />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  {chartDepts.map((dept) => (
                    <Line
                      key={dept}
                      type="monotone"
                      dataKey={`${dept}_rate`}
                      name={SHORT_DEPT_LABELS[dept]}
                      stroke={DEPT_COLORS[dept]}
                      strokeWidth={2}
                      dot={{ r: 3, strokeWidth: 1.5, fill: '#FFFDF7' }}
                      activeDot={{ r: 5 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              ) : (
                <BarChart
                  data={displayedWeeks}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8DEC6" />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fontSize: 11, fill: '#4A3E31' }}
                    stroke="#D4C29E"
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#4A3E31' }}
                    stroke="#D4C29E"
                  />
                  <Tooltip content={<WeeklyTrendsTooltip metricMode="count" />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                  {chartDepts.map((dept, index) => (
                    <Bar
                      key={dept}
                      dataKey={`${dept}_count`}
                      name={SHORT_DEPT_LABELS[dept]}
                      stackId="deptWeekly"
                      fill={DEPT_COLORS[dept]}
                      radius={
                        index === chartDepts.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]
                      }
                    />
                  ))}
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
