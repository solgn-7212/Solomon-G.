import {
  formatEthiopicDateAm,
  getNextBiweeklyDistanceSundayInfo,
  gregorianDateToEthiopic,
  gregorianToJdn,
  isBiweeklyDistanceSundayJdn,
} from '../data/spiritualCalendar';
import { NotificationPriority, StudentAlertType, StudentStudyMode } from '../types';

export interface WeekendClassReminderItem {
  id: string;
  isPersonalAlert: true;
  isWeekendReminder: true;
  alertType: StudentAlertType;
  title: string;
  message: string;
  senderName: string;
  priority: NotificationPriority;
  targetClassLevel: 'all';
  firestoreIsRead: boolean;
  targetDay: 'saturday' | 'sunday';
  classDateKey: string;
  createdAt: {
    toDate: () => Date;
    toMillis: () => number;
  };
}

function toIsoLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isBiweeklyDistanceSunday(date: Date): boolean {
  const jdn = gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return isBiweeklyDistanceSundayJdn(jdn);
}

/**
 * - Regular ('regular'): Learns Saturday & Sunday (ቅዳሜ እና እሑድ).
 *   Reminder triggers 1 day before at Ethiopian 11:00 evening (17:00 local time) through 13:00 on class day.
 * - Distance ('distance'): Learns biweekly on Sunday (በ15 ቀን 1 ቀን እሑድ).
 *   Reminder triggers daily starting 3 days before Distance Sunday (Thu, Fri, Sat, and Sun < 13:00).
 */
export function getActiveWeekendClassReminder(
  now: Date = new Date(),
  studentName?: string,
  studyMode: StudentStudyMode = 'regular'
): WeekendClassReminderItem | null {
  const greeting = studentName ? `ሰላም ${studentName}፣ ` : '';

  if (studyMode === 'distance') {
    const info = getNextBiweeklyDistanceSundayInfo(now);
    const hour = now.getHours();
    if (info.daysUntil > 3 || (info.daysUntil === 0 && hour >= 13)) {
      return null;
    }

    const todayIso = toIsoLocalDateKey(now);
    const ethDateAm = formatEthiopicDateAm(info.targetEth);
    const triggerDate = new Date(now);
    triggerDate.setHours(0, 0, 0, 0);

    let title = '';
    let message = '';
    if (info.daysUntil === 0) {
      title = '❖ ዛሬ እሑድ የርቀት ትምህርት ቀን ነው (በ15 ቀን 1 ቀን)';
      message = `${greeting}ዛሬ እሑድ (${ethDateAm}) በ15 ቀን አንድ ቀን የሚሰጠው የርቀት ትምህርት ቀን በመሆኑ በሰዓቱ ይገኙ።`;
    } else if (info.daysUntil === 1) {
      title = '❖ ነገ እሑድ የርቀት ትምህርት አለ (1 ቀን ቀረው)';
      message = `${greeting}ነገ እሑድ (${ethDateAm}) በ15 ቀን አንድ ቀን የሚሰጠው የርቀት ትምህርት ቀን መሆኑን እናሳውቅዎታለን። እባክዎ የመማሪያ ቁሳቁስዎን አዘጋጅተው ይገኙ።`;
    } else {
      title = `❖ ከ${info.daysUntil} ቀን በኋላ እሑድ የርቀት ትምህርት አለ`;
      message = `${greeting}ከ${info.daysUntil} ቀን በኋላ እሑድ (${ethDateAm}) በ15 ቀን አንድ ቀን የሚሰጠው የርቀት ትምህርት ቀን መሆኑን ከ3 ቀን በፊት በየቀኑ እናሳውቅዎታለን።`;
    }

    return {
      id: `distance_class_${info.targetIsoDate}_${todayIso}`,
      isPersonalAlert: true,
      isWeekendReminder: true,
      alertType: 'custom',
      title,
      message,
      senderName: 'የርቀት ትምህርት ራስ-ሰር ማንቂያ (ከ3 ቀን በፊት)',
      priority: 'urgent',
      targetClassLevel: 'all',
      firestoreIsRead: false,
      targetDay: 'sunday',
      classDateKey: info.targetIsoDate,
      createdAt: {
        toDate: () => triggerDate,
        toMillis: () => triggerDate.getTime(),
      },
    };
  }

  const day = now.getDay(); // 0=Sun, 5=Fri, 6=Sat
  const hour = now.getHours();

  let targetDay: 'saturday' | 'sunday' | null = null;
  let isSameDayMorning = false;
  const classDate = new Date(now);
  const triggerDate = new Date(now);

  if (day === 5 && hour >= 17) {
    // Friday 17:00–23:59 -> 1 day before Saturday class
    targetDay = 'saturday';
    isSameDayMorning = false;
    classDate.setDate(now.getDate() + 1);
    triggerDate.setHours(17, 0, 0, 0);
  } else if (day === 6 && hour < 13) {
    // Saturday 00:00–12:59 -> Morning of Saturday class (triggered Fri 17:00)
    targetDay = 'saturday';
    isSameDayMorning = true;
    triggerDate.setDate(now.getDate() - 1);
    triggerDate.setHours(17, 0, 0, 0);
  } else if (day === 6 && hour >= 17) {
    // Saturday 17:00–23:59 -> 1 day before Sunday class
    targetDay = 'sunday';
    isSameDayMorning = false;
    classDate.setDate(now.getDate() + 1);
    triggerDate.setHours(17, 0, 0, 0);
  } else if (day === 0 && hour < 13) {
    // Sunday 00:00–12:59 -> Morning of Sunday class (triggered Sat 17:00)
    targetDay = 'sunday';
    isSameDayMorning = true;
    triggerDate.setDate(now.getDate() - 1);
    triggerDate.setHours(17, 0, 0, 0);
  }

  if (!targetDay) return null;

  const classDateKey = toIsoLocalDateKey(classDate);
  const ethDate = gregorianDateToEthiopic(classDate);
  const ethDateAm = formatEthiopicDateAm(ethDate);
  const classDayAm = targetDay === 'saturday' ? 'ቅዳሜ' : 'እሑድ';

  const title = isSameDayMorning
    ? `❖ ዛሬ ${classDayAm} የሰንበት ት/ቤት የትምህርት ቀን ነው`
    : `❖ ነገ ${classDayAm} የሰንበት ት/ቤት የትምህርት ቀን ነው (11:00 ሰዓት ማሳሰቢያ)`;

  const message = isSameDayMorning
    ? `${greeting}ዛሬ ${classDayAm} (${ethDateAm}) የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት የትምህርት ቀን በመሆኑ በሰዓቱ ወደ ሰንበት ት/ቤት ይገኙ።`
    : `${greeting}ነገ ${classDayAm} (${ethDateAm}) የሰንበት ት/ቤት ትምህርት የሚማሩበት ቀን መሆኑን ከ1 ቀን በፊት በ11:00 ሰዓት (5:00 PM) እናሳውቅዎታለን። እባክዎ ደብተርዎንና የመማሪያ ቁሳቁስዎን አዘጋጅተው በሰዓቱ ይገኙ።`;

  return {
    id: `weekend_class_${classDateKey}`,
    isPersonalAlert: true,
    isWeekendReminder: true,
    alertType: 'custom',
    title,
    message,
    senderName: 'የሰንበት ት/ቤት ራስ-ሰር ማንቂያ (11:00 ሰዓት)',
    priority: 'urgent',
    targetClassLevel: 'all',
    firestoreIsRead: false,
    targetDay,
    classDateKey,
    createdAt: {
      toDate: () => triggerDate,
      toMillis: () => triggerDate.getTime(),
    },
  };
}

/**
 * Returns milliseconds until the next reminder state transition so open apps update automatically.
 */
export function getMsUntilNextWeekendReminderTransition(
  now: Date = new Date(),
  studyMode: StudentStudyMode = 'regular'
): number {
  const candidates: number[] = [];

  if (studyMode === 'distance') {
    for (let offsetDays = 0; offsetDays <= 2; offsetDays += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offsetDays);
      const midnight = new Date(candidate);
      midnight.setHours(0, 0, 5, 0);
      if (midnight.getTime() > now.getTime()) {
        candidates.push(midnight.getTime() - now.getTime());
      }
      if (candidate.getDay() === 0) {
        const afternoon = new Date(candidate);
        afternoon.setHours(13, 0, 0, 0);
        if (afternoon.getTime() > now.getTime()) {
          candidates.push(afternoon.getTime() - now.getTime());
        }
      }
    }
    const nextMs = candidates.length > 0 ? Math.min(...candidates) : 60 * 60 * 1000;
    return Math.max(1000, Math.min(nextMs + 250, 12 * 60 * 60 * 1000));
  }

  for (let offsetDays = 0; offsetDays <= 7; offsetDays += 1) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offsetDays);
    const wd = candidate.getDay();

    if (wd === 5 || wd === 6) {
      const evening = new Date(candidate);
      evening.setHours(17, 0, 0, 0);
      if (evening.getTime() > now.getTime()) {
        candidates.push(evening.getTime() - now.getTime());
      }
    }
    if (wd === 6 || wd === 0) {
      const midnight = new Date(candidate);
      midnight.setHours(0, 0, 5, 0);
      if (midnight.getTime() > now.getTime()) {
        candidates.push(midnight.getTime() - now.getTime());
      }
      const afternoon = new Date(candidate);
      afternoon.setHours(13, 0, 0, 0);
      if (afternoon.getTime() > now.getTime()) {
        candidates.push(afternoon.getTime() - now.getTime());
      }
    }
  }

  const nextMs = candidates.length > 0 ? Math.min(...candidates) : 60 * 60 * 1000;
  // Clamp to <= 12 hours to avoid long timer drift
  return Math.max(1000, Math.min(nextMs + 250, 12 * 60 * 60 * 1000));
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function triggerWeekendOsNotificationIfPermitted(
  reminder: WeekendClassReminderItem
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const sentStorageKey = `dtkm_weekend_os_notif_${reminder.id}`;
  try {
    if (window.localStorage.getItem(sentStorageKey) === '1') return;
    window.localStorage.setItem(sentStorageKey, '1');
  } catch {
    // Proceed even if storage unavailable
  }

  const options: NotificationOptions = {
    body: reminder.message,
    tag: reminder.id,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(reminder.title, options);
        return;
      }
    }
    new Notification(reminder.title, options);
  } catch {
    // Ignore OS notification failures inside restricted frames
  }
}
