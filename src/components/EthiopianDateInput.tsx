import React, { useMemo } from 'react';
import {
  ETHIOPIAN_MONTH_NAMES,
  ethiopianToIsoDate,
  ethiopianToJdn,
  getCurrentEthiopianYear,
  getEthiopianDaysInMonth,
  getEthiopianWeekdayAmFromJdn,
  getTodayEthiopianParts,
  isoDateToEthiopian,
} from '../utils/ethiopianCalendar';

interface EthiopianDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  required?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  compact?: boolean;
  showWeekday?: boolean;
  minEthYear?: number;
  maxEthYear?: number;
  'aria-label'?: string;
}

export const EthiopianDateInput: React.FC<EthiopianDateInputProps> = ({
  value,
  onChange,
  disabled = false,
  id,
  className = '',
  compact = false,
  showWeekday = true,
  minEthYear,
  maxEthYear,
  'aria-label': ariaLabel = 'የኢትዮጵያ ቀን መቁጠሪያ',
}) => {
  const parts = useMemo(() => {
    return isoDateToEthiopian(value) ?? getTodayEthiopianParts();
  }, [value]);

  const currentYear = getCurrentEthiopianYear();
  const minY = Math.min(minEthYear ?? currentYear - 5, parts.year);
  const maxY = Math.max(maxEthYear ?? currentYear + 5, parts.year);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = maxY; y >= minY; y -= 1) {
      list.push(y);
    }
    return list;
  }, [minY, maxY]);

  const maxDays = getEthiopianDaysInMonth(parts.year, parts.month);
  const days = useMemo(() => {
    const list: number[] = [];
    for (let d = 1; d <= maxDays; d += 1) {
      list.push(d);
    }
    return list;
  }, [maxDays]);

  const weekdayAm = useMemo(() => {
    const jdn = ethiopianToJdn(parts.year, parts.month, parts.day);
    return getEthiopianWeekdayAmFromJdn(jdn);
  }, [parts.year, parts.month, parts.day]);

  const handleUpdate = (nextYear: number, nextMonth: number, nextDay: number) => {
    const iso = ethiopianToIsoDate(nextYear, nextMonth, nextDay);
    onChange(iso);
  };

  const selectCls = compact
    ? 'h-8 px-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none disabled:opacity-60'
    : 'h-9 px-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915] focus:border-[#0B53A6] focus:outline-none disabled:opacity-60';

  return (
    <div id={id} aria-label={ariaLabel} className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      <select
        aria-label="ወር (ኢ.ዘ.)"
        disabled={disabled}
        value={parts.month}
        onChange={(e) => handleUpdate(parts.year, Number(e.target.value), parts.day)}
        className={`${selectCls} flex-1 min-w-[92px] font-semibold`}
      >
        {ETHIOPIAN_MONTH_NAMES.map((mName, idx) => (
          <option key={mName} value={idx + 1}>
            {mName}
          </option>
        ))}
      </select>

      <select
        aria-label="ቀን (ኢ.ዘ.)"
        disabled={disabled}
        value={Math.min(parts.day, maxDays)}
        onChange={(e) => handleUpdate(parts.year, parts.month, Number(e.target.value))}
        className={`${selectCls} w-[62px] font-mono tabular-nums text-center`}
      >
        {days.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>

      <select
        aria-label="ዓመተ ምሕረት"
        disabled={disabled}
        value={parts.year}
        onChange={(e) => handleUpdate(Number(e.target.value), parts.month, parts.day)}
        className={`${selectCls} w-[88px] font-mono tabular-nums`}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y} ዓ.ም.
          </option>
        ))}
      </select>

      {showWeekday && (
        <span className="text-[11px] font-semibold text-[#0B53A6] bg-[#FBF4E2] border border-[#DFCFAF] rounded px-2 py-1 whitespace-nowrap">
          {weekdayAm}
        </span>
      )}
    </div>
  );
};

interface EthiopianDateTimeInputProps {
  value: string; // ISO string e.g. 2026-12-18T10:00:00.000Z or empty
  onChange: (isoDateTime: string) => void;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
}

export const EthiopianDateTimeInput: React.FC<EthiopianDateTimeInputProps> = ({
  value,
  onChange,
  disabled = false,
  className = '',
  allowClear = true,
}) => {
  const parsed = useMemo(() => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [value]);

  const dateIso = useMemo(() => {
    if (!parsed) return '';
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, [parsed]);

  const timeValue = useMemo(() => {
    if (!parsed) return '09:00';
    const hh = String(parsed.getHours()).padStart(2, '0');
    const mm = String(parsed.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [parsed]);

  const buildIsoFromLocal = (isoYmd: string, hhmm: string): string => {
    const [y, m, d] = isoYmd.split('-').map(Number);
    const [hh, mm] = (hhmm || '09:00').split(':').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1, Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0, 0);
    return Number.isNaN(dt.getTime()) ? '' : dt.toISOString();
  };

  if (!parsed) {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
            onChange(d.toISOString());
          }}
          className="h-9 px-3 text-xs font-semibold bg-[#FBF4E2] hover:bg-[#F3E5C2] text-[#0B53A6] border border-[#C9973E] rounded-lg cursor-pointer"
        >
          ቀን እና ሰዓት (በኢ.ዘ.) ይምረጡ
        </button>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <EthiopianDateInput
        value={dateIso}
        disabled={disabled}
        compact
        onChange={(nextIso) => onChange(buildIsoFromLocal(nextIso, timeValue))}
      />
      <input
        type="time"
        disabled={disabled}
        value={timeValue}
        onChange={(e) => onChange(buildIsoFromLocal(dateIso, e.target.value))}
        className="h-8 px-2 text-xs font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
      />
      {allowClear && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange('')}
          className="h-8 px-2.5 text-xs text-[#8B1E1E] bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md cursor-pointer"
        >
          አጽዳ
        </button>
      )}
    </div>
  );
};
