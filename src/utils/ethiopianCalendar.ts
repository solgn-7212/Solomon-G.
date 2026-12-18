import {
  MemberContribution,
  MonthlyDuesConfig,
  StudentPaymentSubmission,
} from '../types';

export const ETHIOPIAN_MONTH_NAMES = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
] as const;

export interface EthiopianDateParts {
  year: number;
  month: number; // 1..13
  day: number; // 1..30 (1..6 in month 13)
  monthName: string;
}

export interface GregorianDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

const ETHIOPIC_EPOCH_JDN = 1724221; // Meskerem 1, Year 1

export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): GregorianDateParts {
  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l2 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l2 + 1)) / 1461001);
  const l3 = l2 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l3) / 2447);
  const day = l3 - Math.floor((2447 * j) / 80);
  const l4 = Math.floor(j / 11);
  const month = j + 2 - 12 * l4;
  const year = 100 * (n - 49) + i + l4;
  return { year, month, day };
}

export function ethiopianToJdn(year: number, month: number, day: number): number {
  const y = year - 1;
  const cycles = Math.floor(y / 4);
  const yearInCycle = y - cycles * 4;
  const yearDays =
    yearInCycle === 0
      ? 0
      : yearInCycle === 1
      ? 365
      : yearInCycle === 2
      ? 730
      : 1096;
  return ETHIOPIC_EPOCH_JDN + cycles * 1461 + yearDays + (month - 1) * 30 + (day - 1);
}

export function jdnToEthiopian(jdn: number): EthiopianDateParts {
  const n = jdn - ETHIOPIC_EPOCH_JDN;
  const cycles = Math.floor(n / 1461);
  const rem = n - cycles * 1461;
  let yearInCycle = 0;
  let dayOfYear = rem;
  if (rem >= 1096) {
    yearInCycle = 3;
    dayOfYear = rem - 1096;
  } else if (rem >= 730) {
    yearInCycle = 2;
    dayOfYear = rem - 730;
  } else if (rem >= 365) {
    yearInCycle = 1;
    dayOfYear = rem - 365;
  }
  const year = 1 + cycles * 4 + yearInCycle;
  const month = Math.floor(dayOfYear / 30) + 1;
  const day = (dayOfYear % 30) + 1;
  return {
    year,
    month,
    day,
    monthName: ETHIOPIAN_MONTH_NAMES[month - 1] || ETHIOPIAN_MONTH_NAMES[0],
  };
}

export const ETHIOPIAN_WEEKDAYS_AM = [
  'እሑድ',
  'ሰኞ',
  'ማክሰኞ',
  'ረቡዕ',
  'ሐሙስ',
  'ዓርብ',
  'ቅዳሜ',
] as const;

export function isEthiopianLeapYear(ethYear: number): boolean {
  return ((ethYear % 4) + 4) % 4 === 3;
}

export function getEthiopianDaysInMonth(ethYear: number, ethMonth: number): number {
  if (ethMonth === 13) return isEthiopianLeapYear(ethYear) ? 6 : 5;
  return 30;
}

export function getEthiopianWeekdayFromJdn(jdn: number): number {
  // JDN 0 = Monday; (jdn + 1) % 7 gives 0 = Sunday .. 6 = Saturday
  return (((jdn + 1) % 7) + 7) % 7;
}

export function getEthiopianWeekdayAmFromJdn(jdn: number): string {
  return ETHIOPIAN_WEEKDAYS_AM[getEthiopianWeekdayFromJdn(jdn)] || ETHIOPIAN_WEEKDAYS_AM[0];
}

export function getEthiopianDateFromJsDate(date = new Date()): EthiopianDateParts {
  const jdn = gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jdnToEthiopian(jdn);
}

export function formatEthiopianDateAm(parts: EthiopianDateParts, includeWeekday = false): string {
  const base = `${parts.monthName} ${parts.day}፣ ${parts.year} ዓ.ም.`;
  if (!includeWeekday) return base;
  const jdn = ethiopianToJdn(parts.year, parts.month, parts.day);
  return `${getEthiopianWeekdayAmFromJdn(jdn)}፣ ${base}`;
}

export function formatEthiopianDateShortAm(parts: EthiopianDateParts): string {
  return `${parts.monthName} ${parts.day}`;
}

export function formatGregorianDateIsoFromJdn(jdn: number): string {
  const g = jdnToGregorian(jdn);
  const mm = String(g.month).padStart(2, '0');
  const dd = String(g.day).padStart(2, '0');
  return `${g.year}-${mm}-${dd}`;
}

export function ethiopianToIsoDate(year: number, month: number, day: number): string {
  const clampedMonth = Math.max(1, Math.min(13, Math.trunc(month)));
  const maxDay = getEthiopianDaysInMonth(year, clampedMonth);
  const clampedDay = Math.max(1, Math.min(maxDay, Math.trunc(day)));
  return formatGregorianDateIsoFromJdn(ethiopianToJdn(year, clampedMonth, clampedDay));
}

export function getTodayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayEthiopianParts(now = new Date()): EthiopianDateParts {
  return getEthiopianDateFromJsDate(now);
}

export function getTodayEthiopianAm(includeWeekday = false, now = new Date()): string {
  return formatEthiopianDateAm(getTodayEthiopianParts(now), includeWeekday);
}

export function getCurrentEthiopianYear(now = new Date()): number {
  return getTodayEthiopianParts(now).year;
}

export function getCurrentEthiopianAcademicYearAm(now = new Date()): string {
  return `${getCurrentEthiopianYear(now)} ዓ.ም.`;
}

export function getCurrentEthiopianMonthLabelAm(now = new Date()): string {
  const parts = getTodayEthiopianParts(now);
  const mName = parts.month === 13 ? ETHIOPIAN_MONTH_NAMES[0] : parts.monthName;
  const y = parts.month === 13 ? parts.year + 1 : parts.year;
  return `${mName} ${y} ዓ.ም.`;
}

export function isoDateToEthiopian(dateStr: string | undefined | null): EthiopianDateParts | null {
  const trimmed = (dateStr || '').trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!dateOnly) return null;
  const gy = Number(dateOnly[1]);
  const gm = Number(dateOnly[2]);
  const gd = Number(dateOnly[3]);
  if (!Number.isFinite(gy) || !Number.isFinite(gm) || !Number.isFinite(gd) || gm < 1 || gm > 12 || gd < 1 || gd > 31) {
    return null;
  }
  return jdnToEthiopian(gregorianToJdn(gy, gm, gd));
}

export function getEthiopianAcademicYearFromIso(dateStr: string | undefined | null): number | null {
  const eth = isoDateToEthiopian(dateStr);
  return eth ? eth.year : null;
}

export function formatIsoToEthiopianAm(
  dateStr: string | undefined | null,
  options?: { includeWeekday?: boolean; short?: boolean; fallback?: string }
): string {
  const fallback = options?.fallback ?? '—';
  const trimmed = (dateStr || '').trim();
  if (!trimmed) return fallback;
  const parts = isoDateToEthiopian(trimmed);
  if (!parts) return trimmed;
  if (options?.short) {
    return `${parts.monthName} ${parts.day}`;
  }
  return formatEthiopianDateAm(parts, Boolean(options?.includeWeekday));
}

function toJsDateOrNull(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object') {
    const maybeToDate = (value as { toDate?: () => Date }).toDate;
    if (typeof maybeToDate === 'function') {
      try {
        const d = maybeToDate.call(value);
        return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
      } catch {
        return null;
      }
    }
    const maybeSeconds = (value as { seconds?: number }).seconds;
    if (typeof maybeSeconds === 'number' && Number.isFinite(maybeSeconds)) {
      const d = new Date(maybeSeconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export function formatDateTimeToEthiopianAm(
  value: unknown,
  options?: { includeTime?: boolean; includeWeekday?: boolean; emptyLabel?: string }
): string {
  const emptyLabel = options?.emptyLabel ?? '—';
  const includeTime = options?.includeTime ?? true;
  // Handle pure YYYY-MM-DD strings without UTC timezone off-by-one shifts
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return formatIsoToEthiopianAm(value, {
      includeWeekday: options?.includeWeekday,
      fallback: emptyLabel,
    });
  }
  const d = toJsDateOrNull(value);
  if (!d) return emptyLabel;
  const eth = getEthiopianDateFromJsDate(d);
  const dateText = formatEthiopianDateAm(eth, Boolean(options?.includeWeekday));
  if (!includeTime) return dateText;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dateText} · ${hh}:${mm}`;
}

export function formatTimeOnlyAm(value: unknown): string {
  const d = toJsDateOrNull(value);
  if (!d) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatEthiopianDayDividerLabel(ms: number): string {
  if (!ms) return 'ዛሬ';
  const d = new Date(ms);
  const now = new Date();
  const targetJdn = gregorianToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const todayJdn = gregorianToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (targetJdn === todayJdn) return 'ዛሬ';
  if (targetJdn === todayJdn - 1) return 'ትናንት';
  return formatEthiopianDateAm(jdnToEthiopian(targetJdn));
}

export function formatDateTimePreviewAm(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const targetJdn = gregorianToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const todayJdn = gregorianToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (targetJdn === todayJdn) {
    return formatTimeOnlyAm(d);
  }
  return formatEthiopianDateShortAm(jdnToEthiopian(targetJdn));
}

export const DEFAULT_MONTHLY_DUES_SETTINGS = {
  monthlyAmountEtb: 100,
  dueDayOfMonth: 10,
  reminderDaysBefore: 5,
  note: '',
};

export type MonthlyReminderUrgency =
  | 'paid'
  | 'pending_review'
  | 'upcoming'
  | 'due_soon'
  | 'due_today'
  | 'overdue';

export interface MonthlyPaymentReminderStatus {
  targetEthYear: number;
  targetEthMonth: number;
  targetMonthName: string;
  targetMonthLabelAm: string;
  dueDayOfMonth: number;
  dueDateEthAm: string;
  dueDateGregorianIso: string;
  monthlyAmountEtb: number;
  reminderDaysBefore: number;
  daysUntilDue: number;
  urgency: MonthlyReminderUrgency;
  shouldNotifyAdvance: boolean; // true when unpaid & daysUntilDue <= reminderDaysBefore (including due_today / overdue)
  paidContribution: MemberContribution | null;
  pendingSubmission: StudentPaymentSubmission | null;
  todayEthAm: string;
  note: string;
}

function matchesEthiopianMonth(
  rawLabel: string | undefined,
  monthName: string,
  ethYear: number,
  paidDateIso?: string,
  targetJdn?: number
): boolean {
  const text = (rawLabel || '').trim();
  if (!text) return false;
  if (!text.includes(monthName)) return false;
  if (text.includes(String(ethYear))) return true;
  // If user wrote month name without year, verify paidDate is within +/- 60 days of target due date
  if (paidDateIso && /^\d{4}-\d{2}-\d{2}$/.test(paidDateIso) && typeof targetJdn === 'number') {
    const [y, m, d] = paidDateIso.split('-').map(Number);
    const paidJdn = gregorianToJdn(y, m, d);
    return Math.abs(paidJdn - targetJdn) <= 60;
  }
  return !/\b20\d{2}\b/.test(text);
}

export function computeMonthlyPaymentReminderStatus(params: {
  contributions: MemberContribution[];
  paymentSubmissions: StudentPaymentSubmission[];
  config?: MonthlyDuesConfig | null;
  now?: Date;
}): MonthlyPaymentReminderStatus {
  const now = params.now ?? new Date();
  const monthlyAmountEtb =
    params.config && params.config.monthlyAmountEtb > 0
      ? params.config.monthlyAmountEtb
      : DEFAULT_MONTHLY_DUES_SETTINGS.monthlyAmountEtb;
  const dueDayOfMonth =
    params.config && params.config.dueDayOfMonth >= 1 && params.config.dueDayOfMonth <= 30
      ? Math.round(params.config.dueDayOfMonth)
      : DEFAULT_MONTHLY_DUES_SETTINGS.dueDayOfMonth;
  const reminderDaysBefore =
    params.config && params.config.reminderDaysBefore >= 1 && params.config.reminderDaysBefore <= 15
      ? Math.round(params.config.reminderDaysBefore)
      : DEFAULT_MONTHLY_DUES_SETTINGS.reminderDaysBefore;
  const note = params.config?.note || '';

  const todayJdn = gregorianToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const todayEth = jdnToEthiopian(todayJdn);
  const todayEthAm = formatEthiopianDateAm(todayEth);

  // Determine active billing month (Pagume 13 rolls to Meskerem 1 of next year)
  let activeYear = todayEth.month === 13 ? todayEth.year + 1 : todayEth.year;
  let activeMonth = todayEth.month === 13 ? 1 : todayEth.month;

  const findPaidFor = (y: number, m: number) => {
    const mName = ETHIOPIAN_MONTH_NAMES[m - 1];
    const targetJdn = ethiopianToJdn(y, m, dueDayOfMonth);
    return (
      params.contributions.find(
        (c) =>
          c.category === 'monthly_dues' &&
          matchesEthiopianMonth(c.monthLabel, mName, y, c.paidDate, targetJdn)
      ) || null
    );
  };

  const findPendingFor = (y: number, m: number) => {
    const mName = ETHIOPIAN_MONTH_NAMES[m - 1];
    const targetJdn = ethiopianToJdn(y, m, dueDayOfMonth);
    return (
      params.paymentSubmissions.find(
        (s) =>
          s.status === 'pending' &&
          matchesEthiopianMonth(s.monthLabelAm, mName, y, undefined, targetJdn)
      ) || null
    );
  };

  let paidContribution = findPaidFor(activeYear, activeMonth);
  let pendingSubmission = findPendingFor(activeYear, activeMonth);
  let dueJdn = ethiopianToJdn(activeYear, activeMonth, dueDayOfMonth);
  let daysUntilDue = dueJdn - todayJdn;

  // If this month is already paid and its due date has passed, look ahead to next month
  if (paidContribution && daysUntilDue < 0) {
    if (activeMonth === 12) {
      activeMonth = 1;
      activeYear += 1;
    } else {
      activeMonth += 1;
    }
    paidContribution = findPaidFor(activeYear, activeMonth);
    pendingSubmission = findPendingFor(activeYear, activeMonth);
    dueJdn = ethiopianToJdn(activeYear, activeMonth, dueDayOfMonth);
    daysUntilDue = dueJdn - todayJdn;
  }

  const targetMonthName = ETHIOPIAN_MONTH_NAMES[activeMonth - 1];
  const targetMonthLabelAm = `${targetMonthName} ${activeYear} ዓ.ም.`;
  const dueDateEthAm = `${targetMonthName} ${dueDayOfMonth}, ${activeYear} ዓ.ም.`;
  const dueDateGregorianIso = formatGregorianDateIsoFromJdn(dueJdn);

  let urgency: MonthlyReminderUrgency = 'upcoming';
  if (paidContribution) {
    urgency = 'paid';
  } else if (pendingSubmission) {
    urgency = 'pending_review';
  } else if (daysUntilDue < 0) {
    urgency = 'overdue';
  } else if (daysUntilDue === 0) {
    urgency = 'due_today';
  } else if (daysUntilDue <= reminderDaysBefore) {
    urgency = 'due_soon';
  } else {
    urgency = 'upcoming';
  }

  const shouldNotifyAdvance =
    !paidContribution &&
    !pendingSubmission &&
    (urgency === 'due_soon' || urgency === 'due_today' || urgency === 'overdue');

  return {
    targetEthYear: activeYear,
    targetEthMonth: activeMonth,
    targetMonthName,
    targetMonthLabelAm,
    dueDayOfMonth,
    dueDateEthAm,
    dueDateGregorianIso,
    monthlyAmountEtb,
    reminderDaysBefore,
    daysUntilDue,
    urgency,
    shouldNotifyAdvance,
    paidContribution,
    pendingSubmission,
    todayEthAm,
    note,
  };
}
