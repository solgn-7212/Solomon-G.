import { CLASS_LEVEL_LABELS, getSubjectLabel, normalizeClassLevel } from '../data/educationCurriculum';
import {
  AnnualSubjectKey,
  Exam,
  MemberRegistration,
  StudentAccount,
} from '../types';
import { normalizePhoneToKey } from '../utils/validation';

export interface BackendEmailMessage {
  to: string;
  studentName?: string;
  subject: string;
  text: string;
}

export interface BackendEmailDispatchItemResult {
  to: string;
  status: 'sent' | 'logged_no_smtp' | 'failed';
  detail: string;
}

export interface BackendEmailResponse {
  ok: boolean;
  mode: 'smtp' | 'logged_no_smtp';
  results: BackendEmailDispatchItemResult[];
}

export interface EmailServerStatus {
  configured: boolean;
  fromAddress: string;
  host: string;
}

export function resolveStudentEmail(
  student: Pick<StudentAccount, 'phoneKey' | 'profile'>,
  registrations: MemberRegistration[] = []
): string {
  const direct = (student.profile?.email || '').trim().toLowerCase();
  if (direct && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(direct)) {
    return direct;
  }
  for (const reg of registrations) {
    const regEmail = (reg.email || '').trim().toLowerCase();
    if (!regEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(regEmail)) continue;
    try {
      if (normalizePhoneToKey(reg.phone) === student.phoneKey) {
        return regEmail;
      }
    } catch {
      // Ignore unparseable legacy phone entries
    }
  }
  return '';
}

export async function fetchEmailServerStatus(idToken: string): Promise<EmailServerStatus | null> {
  if (!idToken) return null;
  try {
    const resp = await fetch('/api/notifications/email-status', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!resp.ok) return null;
    return (await resp.json()) as EmailServerStatus;
  } catch {
    return null;
  }
}

export async function sendEmailsViaBackend(
  idToken: string,
  messages: BackendEmailMessage[]
): Promise<BackendEmailResponse> {
  if (!idToken) {
    throw new Error('የአስተዳዳሪ የደህንነት ማረጋገጫ (ID Token) አልተገኘም።');
  }
  if (messages.length === 0) {
    return { ok: true, mode: 'logged_no_smtp', results: [] };
  }

  const resp = await fetch('/api/notifications/send-email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ messages }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<BackendEmailResponse> & {
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || `የኢሜይል መላኪያ አገልግሎት ስህተት (${resp.status})።`);
  }
  return {
    ok: Boolean(data.ok),
    mode: data.mode || 'logged_no_smtp',
    results: Array.isArray(data.results) ? data.results : [],
  };
}

export function buildWelcomeApprovalContent(params: {
  fullName: string;
  baptismalName?: string;
  phone: string;
  ageGroup: StudentAccount['ageGroup'];
}) {
  const classLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(params.ageGroup)];
  const title = 'እንኳን ደህና መጡ — የሰንበት ትምህርት ቤት ምዝገባዎ ጸድቋል!';
  const subject = 'እንኳን ደህና መጡ | ደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት — ምዝገባዎ ጸድቋል';
  const greetingName = params.baptismalName
    ? `${params.fullName} (የክርስትና ስም፦ ${params.baptismalName})`
    : params.fullName;

  const message = [
    `ውድ ${greetingName}፣`,
    `በደብረ ታቦር ቅዱስ ሚካኤል ካቴድራል ሰንበት ትምህርት ቤት ያቀረቡት የአባልነት ምዝገባ በአስተዳደር ሙሉ በሙሉ ጸድቋል!`,
    `• የተመደቡበት ክፍል፦ ${classLabel}`,
    `• የመግቢያ ስልክ ቁጥር፦ ${params.phone}`,
    `አሁን ወደ ሰንበት ትምህርት ቤቱ ድረ-ገጽ በመግባት «ተማሪ ነኝ — ግባ» በሚለው መግቢያ ትምህርቶችን፣ የመዝሙር ግጥሞችን፣ መርሐግብሮችን፣ ፈተናዎችን እና የተገኝነት/የውጤት ማኅደርዎን መከታተል ይችላሉ።`,
  ].join('\n\n');

  return { title, subject, message };
}

export function buildUpcomingExamAlertContent(params: {
  studentName: string;
  exam: Exam;
}) {
  const subjectLabel = getSubjectLabel(params.exam.subject as AnnualSubjectKey);
  const classLabel =
    params.exam.classLevel === 'all'
      ? 'ሁሉም ክፍሎች'
      : CLASS_LEVEL_LABELS[normalizeClassLevel(params.exam.classLevel)];

  let scheduleText = 'አሁን ክፍት ነው (በፖርታሉ መውሰድ ይችላሉ)';
  if (params.exam.scheduledStartAt) {
    const dt = new Date(params.exam.scheduledStartAt);
    if (!Number.isNaN(dt.getTime())) {
      try {
        scheduleText = new Intl.DateTimeFormat('am-ET', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(dt);
      } catch {
        scheduleText = params.exam.scheduledStartAt;
      }
    }
  }

  const title = `የመጪ ፈተና ማሳሰቢያ፦ ${params.exam.title}`;
  const subject = `የፈተና ማሳሰቢያ፦ ${params.exam.title} (${subjectLabel})`;
  const message = [
    `ውድ ${params.studentName}፣`,
    `የ«${params.exam.title}» ፈተና (${subjectLabel} · ${classLabel}) በተማሪ ፖርታል ላይ እየጠበቀዎት ነው።`,
    `• የፈተና ሰዓት / መርሐግብር፦ ${scheduleText}`,
    `• የተፈቀደ ጊዜ፦ ${params.exam.durationMinutes} ደቂቃ`,
    `እባክዎ ወደ «ፈተናዎች እና ውጤት» ክፍል በመግባት በሰዓቱ ፈተናውን ያጠናቅቁ።`,
  ].join('\n\n');

  return { title, subject, message };
}

export function buildMissingAttendanceAlertContent(params: {
  studentName: string;
  ageGroup: StudentAccount['ageGroup'];
  absentCount: number;
  missingDates: string[];
  totalRecorded: number;
}) {
  const classLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(params.ageGroup)];
  const title = 'የተገኝነት (Attendance) ማሳሰቢያ';
  const subject = `የተገኝነት ማሳሰቢያ | ${params.studentName} (${classLabel})`;

  const detailLines: string[] = [];
  if (params.absentCount > 0) {
    detailLines.push(`• ያለፉ / «ቀርቷል» የተመዘገቡ ክፍለ ጊዜያት፦ ${params.absentCount} ጊዜ`);
  }
  if (params.missingDates.length > 0) {
    detailLines.push(
      `• ተገኝነት ያልተመዘገበባቸው የቅርብ ቀናት፦ ${params.missingDates.slice(0, 5).join('፣ ')}`
    );
  }
  if (params.totalRecorded === 0) {
    detailLines.push(`• እስካሁን በመዝገብ ላይ የተመዘገበ የሳምንታዊ መርሐግብር ተገኝነት አልተገኘም።`);
  }

  const message = [
    `ውድ ${params.studentName} (${classLabel})፣`,
    `በሳምንታዊ የሰንበት ትምህርት ቤት ጉባኤ እና ክፍለ ጊዜ ተገኝነትዎ ላይ የጎደለ መዝገብ ተስተውሏል፦`,
    ...detailLines,
    `በቋሚነት በመገኘት መንፈሳዊ ትምህርትዎን እንዲከታተሉ ወይም ችግር ካለ ለክፍል አስተባባሪው እንዲያሳውቁ በአክብሮት እንጠይቃለን።`,
  ].join('\n\n');

  return { title, subject, message };
}

export function buildMailtoHref(params: { to: string; subject: string; body: string }): string {
  const cleanTo = params.to.trim();
  const query = new URLSearchParams({
    subject: params.subject,
    body: params.body,
  }).toString();
  return `mailto:${encodeURIComponent(cleanTo)}?${query}`;
}
