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

export function getEthiopianDateFromJsDate(date = new Date()): EthiopianDateParts {
  const jdn = gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jdnToEthiopian(jdn);
}

export function formatEthiopianDateAm(parts: EthiopianDateParts): string {
  return `${parts.monthName} ${parts.day}, ${parts.year} ዓ.ም.`;
}

export function formatGregorianDateIsoFromJdn(jdn: number): string {
  const g = jdnToGregorian(jdn);
  const mm = String(g.month).padStart(2, '0');
  const dd = String(g.day).padStart(2, '0');
  return `${g.year}-${mm}-${dd}`;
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
