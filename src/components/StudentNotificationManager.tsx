import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  Mail,
  Megaphone,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../data/departmentWorkspaces';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  createStudentAlert,
  createStudentNotification,
  deleteEmailDispatch,
  deleteStudentNotification,
  recordEmailDispatch,
  updateStudentNotification,
} from '../services/firestoreService';
import {
  buildMailtoHref,
  buildMissingAttendanceAlertContent,
  buildUpcomingExamAlertContent,
  EmailServerStatus,
  fetchEmailServerStatus,
  resolveStudentEmail,
  sendEmailsViaBackend,
} from '../services/notificationEmailService';
import {
  AttendanceRecord,
  ClassLevelKey,
  EmailDeliveryStatus,
  EmailDispatchChannel,
  EmailDispatchLog,
  EmailDispatchTriggerType,
  Exam,
  ExamClassLevel,
  ExamSubmission,
  MemberRegistration,
  NotificationPriority,
  NotificationSender,
  OfficialDepartment,
  StudentAccount,
  StudentNotification,
} from '../types';

interface StudentNotificationManagerProps {
  senderUid: string;
  senderDepartment: NotificationSender;
  senderName: string;
  notifications: StudentNotification[];
  heading: string;
  subtitle: string;
  allowedClasses?: ClassLevelKey[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  // Optional Admin Automated Alert & Email Center props
  user?: User | null;
  exams?: Exam[];
  studentAccounts?: StudentAccount[];
  registrations?: MemberRegistration[];
  attendanceRecords?: AttendanceRecord[];
  examSubmissions?: ExamSubmission[];
  emailDispatches?: EmailDispatchLog[];
}

type ManagerSubTab = 'exams' | 'attendance' | 'outbox' | 'broadcast';

interface FlaggedAttendanceStudent {
  student: StudentAccount;
  email: string;
  absentCount: number;
  lateCount: number;
  presentCount: number;
  totalRecorded: number;
  missingDates: string[];
  reasonSummary: string;
}

function formatTs(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (ts as { toDate: () => Date }).toDate().toLocaleString('am-ET', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '—';
    }
  }
  return 'አሁን';
}

function formatExamSchedule(iso?: string): string {
  if (!iso) return 'ክፍት መርሐግብር (ቀን አልተገደበም)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('am-ET', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

const TRIGGER_LABELS: Record<EmailDispatchTriggerType, string> = {
  welcome_approval: '✓ የምዝገባ እንኳን ደህና መጡ',
  upcoming_exam: '❖ የመጪ ፈተና ማሳሰቢያ',
  missing_attendance: '⚠ የተገኝነት ማንቂያ',
  manual_broadcast: '❖ ብጁ መልእክት',
};

const DELIVERY_STATUS_META: Record<
  EmailDeliveryStatus,
  { label: string; cls: string }
> = {
  sent: {
    label: '✓ በኢሜይል ተልኳል',
    cls: 'text-emerald-800 bg-emerald-50 border-emerald-300',
  },
  logged_no_smtp: {
    label: '◎ በመዝገብ ተይዟል (SMTP ይጠብቃል)',
    cls: 'text-[#0B53A6] bg-blue-50 border-blue-200',
  },
  no_email_on_file: {
    label: '◷ ኢሜይል የለም (በፖርታል ብቻ)',
    cls: 'text-amber-900 bg-amber-50 border-amber-300',
  },
  failed: {
    label: '✕ መላክ አልተሳካም',
    cls: 'text-[#8B1E1E] bg-[#FDF2F2] border-[#8B1E1E]/35',
  },
};

export function StudentNotificationManager({
  senderUid,
  senderDepartment,
  senderName,
  notifications,
  heading,
  subtitle,
  allowedClasses,
  onNotice,
  onError,
  user = null,
  exams = [],
  studentAccounts = [],
  registrations = [],
  attendanceRecords = [],
  examSubmissions = [],
  emailDispatches = [],
}: StudentNotificationManagerProps) {
  const isAdminMode = senderDepartment === 'admin';
  const isTeacherMode = senderDepartment === 'teacher';
  const isClassRestricted = Boolean(allowedClasses && allowedClasses.length > 0);
  const scopedDept: OfficialDepartment =
    senderDepartment === 'admin' || senderDepartment === 'teacher'
      ? 'education_training'
      : senderDepartment;
  const deptNameAm =
    senderDepartment === 'admin'
      ? ''
      : isTeacherMode
      ? 'ትምህርትና ሥልጠና ክፍል'
      : DEPT_WORKSPACE_CONFIGS[senderDepartment].nameAm;

  const [subTab, setSubTab] = useState<ManagerSubTab>(isAdminMode ? 'exams' : 'broadcast');
  const [smtpStatus, setSmtpStatus] = useState<EmailServerStatus | null>(null);

  // Manual Broadcast state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetClassLevel, setTargetClassLevel] = useState<ExamClassLevel>(
    allowedClasses && allowedClasses.length > 0 ? allowedClasses[0] : 'all'
  );
  const [targetDepartment, setTargetDepartment] = useState<'all' | OfficialDepartment>('all');
  const [priority, setPriority] = useState<NotificationPriority>('normal');
  const [alsoEmailBroadcast, setAlsoEmailBroadcast] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!allowedClasses || allowedClasses.length === 0) return;
    if (targetClassLevel === 'all' || !allowedClasses.includes(targetClassLevel as ClassLevelKey)) {
      setTargetClassLevel(allowedClasses[0]);
    }
  }, [allowedClasses, targetClassLevel]);

  const scopedNotifications = useMemo(() => {
    if (!allowedClasses || allowedClasses.length === 0) return notifications;
    const allowedSet = new Set(allowedClasses);
    return notifications.filter(
      (n) => n.targetClassLevel !== 'all' && allowedSet.has(normalizeClassLevel(n.targetClassLevel))
    );
  }, [notifications, allowedClasses]);

  // Automated Exam Alerts state
  const [examChannel, setExamChannel] = useState<EmailDispatchChannel>('in_portal');
  const [dispatchingExamId, setDispatchingExamId] = useState<string | null>(null);

  // Automated Attendance Alerts state
  const [minAbsentThreshold, setMinAbsentThreshold] = useState<number>(1);
  const [attendanceChannel, setAttendanceChannel] = useState<EmailDispatchChannel>('in_portal');
  const [selectedAttendanceUids, setSelectedAttendanceUids] = useState<Record<string, boolean>>({});
  const [emailOverrides, setEmailOverrides] = useState<Record<string, string>>({});
  const [dispatchingAttendance, setDispatchingAttendance] = useState(false);

  // Outbox filter
  const [outboxFilter, setOutboxFilter] = useState<'all' | EmailDispatchTriggerType>('all');
  const [confirmDeleteDispatchId, setConfirmDeleteDispatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdminMode || !user) return;
    let active = true;
    user
      .getIdToken()
      .then((token) => fetchEmailServerStatus(token))
      .then((status) => {
        if (active) setSmtpStatus(status);
      })
      .catch(() => {
        if (active) setSmtpStatus(null);
      });
    return () => {
      active = false;
    };
  }, [isAdminMode, user]);

  const approvedStudents = useMemo(
    () => studentAccounts.filter((acc) => acc.status === 'approved'),
    [studentAccounts]
  );

  // Compute Upcoming / Open Exams with pending (not yet submitted) students
  const upcomingExamAlerts = useMemo(() => {
    const activeExams = exams.filter((ex) => ex.status === 'published');
    return activeExams.map((exam) => {
      const submittedSet = new Set(
        examSubmissions.filter((s) => s.examId === exam.id).map((s) => s.studentUid)
      );
      const pendingStudents = approvedStudents.filter((stu) => {
        const classMatch =
          exam.classLevel === 'all' ||
          normalizeClassLevel(stu.ageGroup) === normalizeClassLevel(exam.classLevel);
        return classMatch && !submittedSet.has(stu.id);
      });
      const withEmailCount = pendingStudents.filter((stu) =>
        Boolean(resolveStudentEmail(stu, registrations))
      ).length;
      return {
        exam,
        pendingStudents,
        submittedCount: submittedSet.size,
        withEmailCount,
      };
    });
  }, [exams, examSubmissions, approvedStudents, registrations]);

  // Compute Flagged Students with Absent or Missing Attendance Records
  const flaggedAttendanceStudents = useMemo((): FlaggedAttendanceStudent[] => {
    if (!isAdminMode) return [];
    const sessionsByClass = new Map<string, Set<string>>();
    const recordsByStudent = new Map<string, AttendanceRecord[]>();

    for (const rec of attendanceRecords) {
      const cls = normalizeClassLevel(rec.classLevel);
      if (!sessionsByClass.has(cls)) sessionsByClass.set(cls, new Set());
      sessionsByClass.get(cls)!.add(rec.sessionDate);

      if (!recordsByStudent.has(rec.studentUid)) recordsByStudent.set(rec.studentUid, []);
      recordsByStudent.get(rec.studentUid)!.push(rec);
    }

    const flagged: FlaggedAttendanceStudent[] = [];

    for (const stu of approvedStudents) {
      const stuRecords = recordsByStudent.get(stu.id) || [];
      const stuClass = normalizeClassLevel(stu.ageGroup);
      const classDates = Array.from(sessionsByClass.get(stuClass) || []).sort().reverse();
      const recordedDates = new Set(stuRecords.map((r) => r.sessionDate));

      const absentCount = stuRecords.filter((r) => r.status === 'absent').length;
      const lateCount = stuRecords.filter((r) => r.status === 'late').length;
      const presentCount = stuRecords.filter((r) => r.status === 'present').length;
      const missingDates = classDates.filter((d) => !recordedDates.has(d));

      const shouldFlag =
        absentCount >= minAbsentThreshold ||
        missingDates.length > 0 ||
        (classDates.length > 0 && stuRecords.length === 0);

      if (!shouldFlag) continue;

      const reasons: string[] = [];
      if (absentCount > 0) reasons.push(`${absentCount} ጊዜ ቀርቷል`);
      if (missingDates.length > 0) reasons.push(`${missingDates.length} መርሐግብር መዝገብ የለውም`);
      if (stuRecords.length === 0) reasons.push('ምንም ተገኝነት አልተመዘገበም');

      const resolved =
        (emailOverrides[stu.id] ?? '').trim().toLowerCase() ||
        resolveStudentEmail(stu, registrations);

      flagged.push({
        student: stu,
        email: resolved,
        absentCount,
        lateCount,
        presentCount,
        totalRecorded: stuRecords.length,
        missingDates,
        reasonSummary: reasons.join(' · '),
      });
    }

    return flagged.sort(
      (a, b) =>
        b.absentCount - a.absentCount || b.missingDates.length - a.missingDates.length
    );
  }, [
    isAdminMode,
    attendanceRecords,
    approvedStudents,
    minAbsentThreshold,
    emailOverrides,
    registrations,
  ]);

  const filteredOutbox = useMemo(() => {
    if (outboxFilter === 'all') return emailDispatches;
    return emailDispatches.filter((d) => d.triggerType === outboxFilter);
  }, [emailDispatches, outboxFilter]);

  const welcomeDispatchCount = useMemo(
    () => emailDispatches.filter((d) => d.triggerType === 'welcome_approval').length,
    [emailDispatches]
  );

  // Send Manual Broadcast (plus optional Email batch in Admin mode)
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    setSending(true);
    try {
      const cleanDept: 'all' | OfficialDepartment = isAdminMode
        ? targetDepartment
        : targetDepartment === 'all'
        ? 'all'
        : scopedDept;

      await createStudentNotification(senderUid, {
        title,
        message,
        senderDepartment,
        senderName,
        targetClassLevel,
        targetDepartment: cleanDept,
        priority,
        isActive: true,
      });

      let emailSummary = '';
      if (isAdminMode && alsoEmailBroadcast && user) {
        const recipients = approvedStudents.filter((stu) => {
          const classOk =
            targetClassLevel === 'all' ||
            normalizeClassLevel(stu.ageGroup) === normalizeClassLevel(targetClassLevel);
          const deptOk = cleanDept === 'all' || stu.department === cleanDept;
          return classOk && deptOk;
        });

        const withEmails = recipients
          .map((stu) => ({ stu, email: resolveStudentEmail(stu, registrations) }))
          .filter((x) => Boolean(x.email));

        if (withEmails.length > 0) {
          const token = await user.getIdToken();
          const batches = withEmails.slice(0, 50);
          const resp = await sendEmailsViaBackend(
            token,
            batches.map(({ stu, email }) => ({
              to: email,
              studentName: stu.fullName,
              subject: title,
              text: message,
            }))
          );
          for (let i = 0; i < batches.length; i += 1) {
            const { stu, email } = batches[i];
            const itemRes = resp.results[i];
            await recordEmailDispatch(senderUid, {
              triggerType: 'manual_broadcast',
              recipientUid: stu.id,
              recipientName: stu.fullName,
              recipientEmail: email,
              subject: title,
              body: message,
              channel: 'both',
              deliveryStatus:
                itemRes?.status === 'sent'
                  ? 'sent'
                  : itemRes?.status === 'failed'
                  ? 'failed'
                  : 'logged_no_smtp',
              providerMessage: itemRes?.detail || 'Broadcast email processed',
            });
          }
          emailSummary = ` (${batches.length} ተማሪዎች ኢሜይል ተካቷል)`;
        }
      }

      setTitle('');
      setMessage('');
      setPriority('normal');
      onNotice(`መልእክቱ (Notification) ለተማሪዎች ወዲያውኑ ተልኳል።${emailSummary}`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መልእክቱን መላክ አልተቻለም።');
    } finally {
      setSending(false);
    }
  };

  // Dispatch Automated Upcoming Exam Reminders for a specific Exam
  const handleDispatchExamReminders = async (
    exam: Exam,
    pendingStudents: StudentAccount[]
  ) => {
    if (!user || pendingStudents.length === 0) return;
    onError('');
    setDispatchingExamId(exam.id);
    try {
      const shouldPortal = examChannel === 'in_portal' || examChannel === 'both';
      const shouldEmail = examChannel === 'email' || examChannel === 'both';

      const idToken = shouldEmail ? await user.getIdToken() : '';
      const cappedStudents = pendingStudents.slice(0, 50);

      // 1. Send personalized in-portal alerts
      if (shouldPortal) {
        for (const stu of cappedStudents) {
          const content = buildUpcomingExamAlertContent({
            studentName: stu.fullName,
            exam,
          });
          await createStudentAlert(senderUid, {
            studentUid: stu.id,
            alertType: 'upcoming_exam',
            title: content.title,
            message: content.message,
            priority: 'urgent',
            senderDepartment: 'admin',
            senderName: 'የትምህርት እና ፈተና ክፍል',
            relatedId: exam.id,
            isRead: false,
          });
        }
      }

      // 2. Send emails to students with email on file & record audit logs
      let sentEmailCount = 0;
      let loggedCount = 0;
      let noEmailCount = 0;

      if (shouldEmail) {
        const emailPayloads: Array<{
          stu: StudentAccount;
          email: string;
          subject: string;
          text: string;
        }> = [];

        for (const stu of cappedStudents) {
          const content = buildUpcomingExamAlertContent({
            studentName: stu.fullName,
            exam,
          });
          const email = resolveStudentEmail(stu, registrations);
          if (email) {
            emailPayloads.push({
              stu,
              email,
              subject: content.subject,
              text: content.message,
            });
          } else {
            noEmailCount += 1;
            await recordEmailDispatch(senderUid, {
              triggerType: 'upcoming_exam',
              recipientUid: stu.id,
              recipientName: stu.fullName,
              recipientEmail: '',
              subject: content.subject,
              body: content.message,
              channel: examChannel,
              deliveryStatus: 'no_email_on_file',
              providerMessage: 'ተማሪው ኢሜይል ስላልመዘገበ በፖርታል ውስጥ ማንቂያ ብቻ ተልኳል።',
            });
          }
        }

        if (emailPayloads.length > 0) {
          const resp = await sendEmailsViaBackend(
            idToken,
            emailPayloads.map((p) => ({
              to: p.email,
              studentName: p.stu.fullName,
              subject: p.subject,
              text: p.text,
            }))
          );
          for (let i = 0; i < emailPayloads.length; i += 1) {
            const p = emailPayloads[i];
            const resItem = resp.results[i];
            const status: EmailDeliveryStatus =
              resItem?.status === 'sent'
                ? 'sent'
                : resItem?.status === 'failed'
                ? 'failed'
                : 'logged_no_smtp';
            if (status === 'sent') sentEmailCount += 1;
            if (status === 'logged_no_smtp') loggedCount += 1;

            await recordEmailDispatch(senderUid, {
              triggerType: 'upcoming_exam',
              recipientUid: p.stu.id,
              recipientName: p.stu.fullName,
              recipientEmail: p.email,
              subject: p.subject,
              body: p.text,
              channel: examChannel,
              deliveryStatus: status,
              providerMessage: resItem?.detail || 'Exam reminder processed',
            });
          }
        }
      } else {
        // Pure in-portal audit summary
        for (const stu of cappedStudents.slice(0, 15)) {
          const content = buildUpcomingExamAlertContent({
            studentName: stu.fullName,
            exam,
          });
          await recordEmailDispatch(senderUid, {
            triggerType: 'upcoming_exam',
            recipientUid: stu.id,
            recipientName: stu.fullName,
            recipientEmail: resolveStudentEmail(stu, registrations),
            subject: content.subject,
            body: content.message,
            channel: 'in_portal',
            deliveryStatus: 'sent',
            providerMessage: 'በተማሪው ፖርታል የማሳወቂያ ደወል ውስጥ በቀጥታ ተልኳል።',
          });
        }
      }

      onNotice(
        `ለ«${exam.title}» ${cappedStudents.length} ተማሪዎች ማሳሰቢያ ተልኳል` +
          (shouldEmail
            ? ` (በSMTP የተላከ: ${sentEmailCount}፣ በመዝገብ የተያዘ: ${loggedCount}፣ ኢሜይል የሌላቸው: ${noEmailCount})።`
            : '።')
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የፈተና ማሳሰቢያውን መላክ አልተቻለም።');
    } finally {
      setDispatchingExamId(null);
    }
  };

  // Dispatch Automated Missing Attendance Alerts
  const handleDispatchAttendanceAlerts = async (targets: FlaggedAttendanceStudent[]) => {
    if (!user || targets.length === 0) return;
    onError('');
    setDispatchingAttendance(true);
    try {
      const shouldPortal = attendanceChannel === 'in_portal' || attendanceChannel === 'both';
      const shouldEmail = attendanceChannel === 'email' || attendanceChannel === 'both';
      const idToken = shouldEmail ? await user.getIdToken() : '';
      const batch = targets.slice(0, 50);

      const emailQueue: Array<{
        row: FlaggedAttendanceStudent;
        subject: string;
        text: string;
      }> = [];

      for (const row of batch) {
        const content = buildMissingAttendanceAlertContent({
          studentName: row.student.fullName,
          ageGroup: row.student.ageGroup,
          absentCount: row.absentCount,
          missingDates: row.missingDates,
          totalRecorded: row.totalRecorded,
        });

        if (shouldPortal) {
          await createStudentAlert(senderUid, {
            studentUid: row.student.id,
            alertType: 'missing_attendance',
            title: content.title,
            message: content.message,
            priority: row.absentCount >= 2 ? 'urgent' : 'normal',
            senderDepartment: 'admin',
            senderName: 'የአባላትና የተገኝነት ክትትል',
            relatedId: row.missingDates[0] || 'attendance',
            isRead: false,
          });
        }

        if (shouldEmail) {
          if (row.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(row.email)) {
            emailQueue.push({ row, subject: content.subject, text: content.message });
          } else {
            await recordEmailDispatch(senderUid, {
              triggerType: 'missing_attendance',
              recipientUid: row.student.id,
              recipientName: row.student.fullName,
              recipientEmail: '',
              subject: content.subject,
              body: content.message,
              channel: attendanceChannel,
              deliveryStatus: 'no_email_on_file',
              providerMessage: 'ኢሜይል ስላልተሞላ በፖርታል ውስጥ ብቻ ማሳሰቢያ ተልኳል።',
            });
          }
        } else {
          await recordEmailDispatch(senderUid, {
            triggerType: 'missing_attendance',
            recipientUid: row.student.id,
            recipientName: row.student.fullName,
            recipientEmail: row.email,
            subject: content.subject,
            body: content.message,
            channel: 'in_portal',
            deliveryStatus: 'sent',
            providerMessage: 'በተማሪው ፖርታል ውስጥ የተገኝነት ማንቂያ ተልኳል።',
          });
        }
      }

      let sentCount = 0;
      let loggedCount = 0;
      if (shouldEmail && emailQueue.length > 0) {
        const resp = await sendEmailsViaBackend(
          idToken,
          emailQueue.map((item) => ({
            to: item.row.email,
            studentName: item.row.student.fullName,
            subject: item.subject,
            text: item.text,
          }))
        );
        for (let i = 0; i < emailQueue.length; i += 1) {
          const qItem = emailQueue[i];
          const resItem = resp.results[i];
          const status: EmailDeliveryStatus =
            resItem?.status === 'sent'
              ? 'sent'
              : resItem?.status === 'failed'
              ? 'failed'
              : 'logged_no_smtp';
          if (status === 'sent') sentCount += 1;
          if (status === 'logged_no_smtp') loggedCount += 1;

          await recordEmailDispatch(senderUid, {
            triggerType: 'missing_attendance',
            recipientUid: qItem.row.student.id,
            recipientName: qItem.row.student.fullName,
            recipientEmail: qItem.row.email,
            subject: qItem.subject,
            body: qItem.text,
            channel: attendanceChannel,
            deliveryStatus: status,
            providerMessage: resItem?.detail || 'Attendance warning processed',
          });
        }
      }

      setSelectedAttendanceUids({});
      onNotice(
        `ለ${batch.length} ተማሪዎች የተገኝነት ማሳሰቢያ ተልኳል` +
          (shouldEmail ? ` (በኢሜይል: ${sentCount}፣ በመዝገብ: ${loggedCount})።` : '።')
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የተገኝነት ማሳሰቢያውን መላክ አልተቻለም።');
    } finally {
      setDispatchingAttendance(false);
    }
  };

  const handleToggleActive = async (item: StudentNotification) => {
    try {
      await updateStudentNotification(item.id, {
        title: item.title,
        message: item.message,
        senderDepartment: item.senderDepartment,
        senderName: item.senderName,
        targetClassLevel: item.targetClassLevel,
        targetDepartment: item.targetDepartment,
        priority: item.priority,
        isActive: !item.isActive,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ሁኔታውን መቀየር አልተቻለም።');
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await deleteStudentNotification(id);
      setConfirmDeleteId(null);
      onNotice('ማሳወቂያው ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ማጥፋት አልተቻለም።');
    }
  };

  const handleDeleteDispatch = async (id: string) => {
    try {
      await deleteEmailDispatch(id);
      setConfirmDeleteDispatchId(null);
      onNotice('የኢሜይል መዝገቡ ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መዝገቡን ማጥፋት አልተቻለም።');
    }
  };

  const selectedFlaggedList = useMemo(
    () => flaggedAttendanceStudents.filter((f) => selectedAttendanceUids[f.student.id]),
    [flaggedAttendanceStudents, selectedAttendanceUids]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B53A6]">❖ {heading}</h2>
          <p className="text-xs text-[#5C4E3D] mt-0.5">{subtitle}</p>
        </div>

        {isAdminMode && (
          <div className="px-3.5 py-2 rounded-md border border-[#DFCFAF] bg-[#FBF4E2] text-xs space-y-0.5">
            <div className="flex items-center gap-2 font-bold text-[#1F1915]">
              <Mail className="w-3.5 h-3.5 text-[#0B53A6]" />
              <span>
                {smtpStatus?.configured
                  ? `✓ የSMTP ኢሜይል አገልግሎት ዝግጁ ነው (${smtpStatus.fromAddress})`
                  : '◎ SMTP አልተገናኘም — መልእክቶች በፖርታል እና በመዝገብ ይላካሉ'}
              </span>
            </div>
            <p className="text-[11px] text-[#5C4E3D]">
              ተማሪ ሲጸድቅ በራስ-ሰር የእንኳን ደህና መጡ ማንቂያና ኢሜይል ይቀሰቀሳል።
            </p>
          </div>
        )}
      </div>

      {/* Admin Sub-Navigation + Metrics Strip */}
      {isAdminMode && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF]">
            <div className="p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ክፍት ፈተናዎች (ማሳሰቢያ)</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#0B53A6] mt-0.5">
                {upcomingExamAlerts.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የተገኝነት ክትትል ተማሪዎች</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-0.5">
                {flaggedAttendanceStudents.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የምዝገባ እንኳን ደህና መጡ</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
                {welcomeDispatchCount}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ንቁ የፖርታል ማሳወቂያዎች</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#1F1915] mt-0.5">
                {notifications.filter((n) => n.isActive).length}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#DFCFAF] pb-3">
            {[
              {
                id: 'exams' as ManagerSubTab,
                label: 'መጪ ፈተናዎች',
                count: upcomingExamAlerts.length,
                icon: <GraduationCap className="w-4 h-4" />,
              },
              {
                id: 'attendance' as ManagerSubTab,
                label: 'የተገኝነት ማንቂያ',
                count: flaggedAttendanceStudents.length,
                icon: <CalendarClock className="w-4 h-4" />,
              },
              {
                id: 'outbox' as ManagerSubTab,
                label: 'እንኳን ደህና መጡ እና ኢሜይል መዝገብ',
                count: emailDispatches.length,
                icon: <Mail className="w-4 h-4" />,
              },
              {
                id: 'broadcast' as ManagerSubTab,
                label: 'ብጁ ማሳወቂያ',
                count: notifications.length,
                icon: <Megaphone className="w-4 h-4" />,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-[#0B53A6] text-white'
                    : 'bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    subTab === tab.id ? 'text-amber-200' : 'text-[#6B5A45]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* =================================================================
          SUB-TAB 1: AUTOMATED UPCOMING EXAMS ALERTS
         ================================================================= */}
      {isAdminMode && subTab === 'exams' && (
        <div className="space-y-4">
          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>ራስ-ሰር የመጪ ፈተና ማሳሰቢያ መላኪያ</span>
              </h3>
              <p className="text-xs text-[#5C4E3D]">
                ክፍት የሆኑ ፈተናዎችን በራስ-ሰር በመፈተሽ ገና ያልወሰዱ ተማሪዎችን ይለያል፤ በፖርታል እና በኢሜይል ማሳሰቢያ ይልካል።
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-[#3D3329]">የመላኪያ ዘዴ፦</label>
              <select
                value={examChannel}
                onChange={(e) => setExamChannel(e.target.value as EmailDispatchChannel)}
                className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              >
                <option value="both">ሁለቱም (ፖርታል + ኢሜይል)</option>
                <option value="in_portal">በተማሪ ፖርታል ብቻ</option>
                <option value="email">በኢሜይል ብቻ</option>
              </select>
            </div>
          </div>

          {upcomingExamAlerts.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center space-y-2">
              <GraduationCap className="w-8 h-8 text-[#0B53A6]/50 mx-auto" />
              <p className="text-sm font-bold text-[#1F1915]">
                በአሁኑ ጊዜ ለተማሪዎች ክፍት የሆነ (Published) መጪ ፈተና የለም።
              </p>
              <p className="text-xs text-[#5C4E3D]">
                በ«ትምህርቶች እና ፈተና» ክፍል ፈተና ሲያሳትሙ እዚህ በራስ-ሰር ታይቶ ማሳሰቢያ መላክ ይችላሉ።
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingExamAlerts.map(({ exam, pendingStudents, submittedCount, withEmailCount }) => (
                <div
                  key={exam.id}
                  className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D]">
                      <span className="font-bold text-[#0B53A6]">
                        {exam.classLevel === 'all'
                          ? 'ሁሉም ክፍሎች'
                          : CLASS_LEVEL_LABELS[normalizeClassLevel(exam.classLevel)]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getSubjectLabel(exam.subject)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{exam.durationMinutes} ደቂቃ</span>
                    </div>
                    <h4 className="text-base font-bold text-[#1F1915]">{exam.title}</h4>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A3E31] tabular-nums">
                      <span>መርሐግብር፦ {formatExamSchedule(exam.scheduledStartAt)}</span>
                      <span className="text-emerald-800 font-semibold">
                        የወሰዱ፦ {submittedCount}
                      </span>
                      <span className="text-[#8B1E1E] font-bold">
                        ገና ያልወሰዱ፦ {pendingStudents.length} (ኢሜይል ያላቸው፦ {withEmailCount})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={pendingStudents.length === 0 || dispatchingExamId === exam.id}
                      onClick={() => handleDispatchExamReminders(exam, pendingStudents)}
                      className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Bell className="w-4 h-4" />
                      <span>
                        {dispatchingExamId === exam.id
                          ? 'በመላክ ላይ...'
                          : pendingStudents.length === 0
                          ? 'ሁሉም ወስደዋል'
                          : `ለ${Math.min(50, pendingStudents.length)} ያልወሰዱ ተማሪዎች ላክ`}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          SUB-TAB 2: AUTOMATED MISSING ATTENDANCE ALERTS
         ================================================================= */}
      {isAdminMode && subTab === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>የተገኝነት መቅረትና ያልተመዘገበ ክፍለ ጊዜ ማንቂያ</span>
                </h3>
                <p className="text-xs text-[#5C4E3D]">
                  «ቀርቷል» የተመዘገበባቸውን ወይም በክፍላቸው ሳምንታዊ መርሐግብር ተገኝነት ያልተመዘገበላቸውን ተማሪዎች በራስ-ሰር ያሳያል።
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-[#3D3329]">ዝቅተኛ መቅረት፦</label>
                  <select
                    value={minAbsentThreshold}
                    onChange={(e) => setMinAbsentThreshold(Number(e.target.value))}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                  >
                    <option value={1}>≥ 1 ቀን የቀረ / የጎደለ</option>
                    <option value={2}>≥ 2 ቀናት የቀረ / የጎደለ</option>
                    <option value={3}>≥ 3 ቀናት የቀረ / የጎደለ</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-[#3D3329]">ዘዴ፦</label>
                  <select
                    value={attendanceChannel}
                    onChange={(e) =>
                      setAttendanceChannel(e.target.value as EmailDispatchChannel)
                    }
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                  >
                    <option value="both">ሁለቱም (ፖርታል + ኢሜይል)</option>
                    <option value="in_portal">ፖርታል ብቻ</option>
                    <option value="email">ኢሜይል ብቻ</option>
                  </select>
                </div>
              </div>
            </div>

            {flaggedAttendanceStudents.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DFCFAF]">
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      for (const row of flaggedAttendanceStudents.slice(0, 50)) {
                        next[row.student.id] = true;
                      }
                      setSelectedAttendanceUids(next);
                    }}
                    className="px-3 py-1.5 font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                  >
                    ሁሉንም ምረጥ (እስከ 50)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAttendanceUids({})}
                    className="px-3 py-1.5 font-semibold bg-[#FFFDF7] border border-[#DFCFAF] rounded text-[#5C4E3D] hover:bg-[#FBF4E2] cursor-pointer"
                  >
                    ምርጫ አጽዳ
                  </button>
                  <span className="font-mono tabular-nums text-[#4A3E31]">
                    የተመረጡ፦ {selectedFlaggedList.length}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={selectedFlaggedList.length === 0 || dispatchingAttendance}
                  onClick={() => handleDispatchAttendanceAlerts(selectedFlaggedList)}
                  className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#8B1E1E] text-white rounded-md hover:bg-[#6E1717] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {dispatchingAttendance
                      ? 'በመላክ ላይ...'
                      : `ለ${selectedFlaggedList.length} የተመረጡ ተማሪዎች ማንቂያ ላክ`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {flaggedAttendanceStudents.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
              <p className="text-sm font-bold text-[#1F1915]">
                በአሁኑ ጊዜ የተገኝነት መቅረት ወይም የጎደለ መዝገብ ያለበት ተማሪ አልተገኘም።
              </p>
              <p className="text-xs text-[#5C4E3D]">
                በየክፍሉ የተገኝነት መዝገቦች ሲመዘገቡ ማንኛውም መቅረት ወይም የጎደለ መዝገብ እዚህ በራስ-ሰር ይታያል።
              </p>
            </div>
          ) : (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#4A3E31]">
                      <th className="py-3 px-3 w-10 text-center">ምረጥ</th>
                      <th className="py-3 px-3">ተማሪ እና ክፍል</th>
                      <th className="py-3 px-3">የተገኝነት ሁኔታ</th>
                      <th className="py-3 px-3">ኢሜይል አድራሻ (ካስፈለገ ይሙሉ)</th>
                      <th className="py-3 px-3 text-right">እርምጃ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFCFAF]">
                    {flaggedAttendanceStudents.slice(0, 60).map((row) => {
                      const checked = Boolean(selectedAttendanceUids[row.student.id]);
                      return (
                        <tr key={row.student.id} className="hover:bg-[#FBF4E2]/45 align-middle">
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedAttendanceUids((prev) => ({
                                  ...prev,
                                  [row.student.id]: e.target.checked,
                                }))
                              }
                              aria-label={row.student.fullName}
                              className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-3 min-w-[190px]">
                            <p className="font-bold text-[#1F1915]">{row.student.fullName}</p>
                            <p className="text-xs text-[#5C4E3D]">
                              {CLASS_LEVEL_LABELS[normalizeClassLevel(row.student.ageGroup)]} ·{' '}
                              <span className="font-mono tabular-nums">{row.student.phone}</span>
                            </p>
                          </td>
                          <td className="py-3 px-3 min-w-[200px]">
                            <p className="text-xs font-bold text-[#8B1E1E]">{row.reasonSummary}</p>
                            <p className="text-[11px] text-[#5C4E3D] tabular-nums mt-0.5">
                              ተገኝቷል: {row.presentCount} · ዘግይቷል: {row.lateCount} · ቀርቷል:{' '}
                              {row.absentCount}
                            </p>
                          </td>
                          <td className="py-3 px-3 min-w-[210px]">
                            <input
                              type="email"
                              value={emailOverrides[row.student.id] ?? row.email}
                              onChange={(e) =>
                                setEmailOverrides((prev) => ({
                                  ...prev,
                                  [row.student.id]: e.target.value,
                                }))
                              }
                              placeholder="email@example.com"
                              className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded focus:border-[#0B53A6] focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={dispatchingAttendance}
                              onClick={() => handleDispatchAttendanceAlerts([row])}
                              className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>ላክ</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          SUB-TAB 3: WELCOME EMAIL AUTOMATION & DISPATCH OUTBOX
         ================================================================= */}
      {isAdminMode && subTab === 'outbox' && (
        <div className="space-y-4">
          <div className="bg-[#FBF4E2] border border-[#D4C29E] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <UserCheck className="w-4 h-4" />
                <span>ራስ-ሰር የ«እንኳን ደህና መጡ» ኢሜይል ንቁ ነው (ምዝገባ ሲጸድቅ)</span>
              </div>
              <p className="text-xs text-[#4A3E31] leading-relaxed">
                በ«የአባላት ምዝገባ» ወይም በ«QR ስካነር» የማንኛውም ተማሪ ሁኔታ ወደ <strong>«ጸድቋል» (approved)</strong>{' '}
                ሲቀየር ወዲያውኑ የእንኳን ደህና መጡ ማንቂያ በተማሪው ፖርታል ውስጥ እና በተመዘገበው ኢሜይል አድራሻ በራስ-ሰር ይላካል።
              </p>
            </div>
            <div className="shrink-0">
              <select
                value={outboxFilter}
                onChange={(e) =>
                  setOutboxFilter(e.target.value as 'all' | EmailDispatchTriggerType)
                }
                className="px-3 py-2 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              >
                <option value="all">ሁሉም መዝገቦች ({emailDispatches.length})</option>
                <option value="welcome_approval">የምዝገባ እንኳን ደህና መጡ</option>
                <option value="upcoming_exam">የመጪ ፈተና ማሳሰቢያ</option>
                <option value="missing_attendance">የተገኝነት ማንቂያ</option>
                <option value="manual_broadcast">ብጁ መልእክት</option>
              </select>
            </div>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF]">
            {filteredOutbox.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5C4E3D] space-y-1">
                <Mail className="w-7 h-7 text-[#0B53A6]/40 mx-auto" />
                <p className="font-semibold text-[#1F1915]">ገና የተመዘገበ የኢሜይል/ማንቂያ መዝገብ የለም።</p>
                <p>ተማሪ ሲያጸድቁ ወይም የፈተና/ተገኝነት ማሳሰቢያ ሲልኩ ዝርዝር መዝገቡ እዚህ ይታያል።</p>
              </div>
            ) : (
              filteredOutbox.map((item) => {
                const statusMeta = DELIVERY_STATUS_META[item.deliveryStatus];
                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#0B53A6]">
                          {TRIGGER_LABELS[item.triggerType]}
                        </span>
                        <span aria-hidden="true" className="text-[#B8A27A]">·</span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold border rounded ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-[11px] font-mono text-[#7D6C57] tabular-nums">
                          {formatTs(item.createdAt)}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-[#1F1915]">
                        {item.recipientName}{' '}
                        {item.recipientEmail ? (
                          <span className="font-mono text-xs font-normal text-[#0B53A6]">
                            &lt;{item.recipientEmail}&gt;
                          </span>
                        ) : (
                          <span className="text-xs font-normal text-[#7D6C57]">
                            (ኢሜይል አልተሞላም)
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-semibold text-[#3D3329]">{item.subject}</p>
                      <p className="text-xs text-[#5C4E3D] line-clamp-2 whitespace-pre-line">
                        {item.body}
                      </p>
                      {item.providerMessage && (
                        <p className="text-[11px] text-[#6B5A45] italic">{item.providerMessage}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.recipientEmail && item.deliveryStatus !== 'sent' && (
                        <a
                          href={buildMailtoHref({
                            to: item.recipientEmail,
                            subject: item.subject,
                            body: item.body,
                          })}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#C9973E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>በኢሜይል ክፈት</span>
                        </a>
                      )}

                      {confirmDeleteDispatchId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteDispatch(item.id)}
                            className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                          >
                            አዎ፣ አጥፋ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDispatchId(null)}
                            className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDispatchId(item.id)}
                          aria-label="አጥፋ"
                          className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* =================================================================
          SUB-TAB 4: BROADCAST COMPOSER & ACTIVE NOTIFICATIONS LIST
         ================================================================= */}
      {(!isAdminMode || subTab === 'broadcast') && (
        <div className="space-y-6">
          <form
            onSubmit={handleSendBroadcast}
            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#8B1E1E]">
              <Megaphone className="w-4 h-4" />
              <span>አዲስ የማሳወቂያ መልእክት ለተማሪዎች ላክ</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ተቀባይ የትምህርት ክፍል
                </label>
                <select
                  value={targetClassLevel}
                  onChange={(e) => setTargetClassLevel(e.target.value as ExamClassLevel)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                >
                  {!isClassRestricted ? (
                    <>
                      <option value="all">ሁሉም ተማሪዎች (ሁሉም ክፍሎች)</option>
                      <option value="kedamay">{CLASS_LEVEL_LABELS.kedamay}</option>
                      <option value="kaelay">{CLASS_LEVEL_LABELS.kaelay}</option>
                      <option value="salsay">{CLASS_LEVEL_LABELS.salsay}</option>
                      <option value="rabay">{CLASS_LEVEL_LABELS.rabay}</option>
                    </>
                  ) : (
                    allowedClasses!.map((cls) => (
                      <option key={cls} value={cls}>
                        {CLASS_LEVEL_LABELS[cls]}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  {isAdminMode ? 'ተቀባይ የአገልግሎት ክፍል' : 'የተቀባዮች ወሰን'}
                </label>
                {isAdminMode ? (
                  <select
                    value={targetDepartment}
                    onChange={(e) =>
                      setTargetDepartment(e.target.value as 'all' | OfficialDepartment)
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  >
                    <option value="all">ሁሉም የአገልግሎት ክፍላት</option>
                    {SEVEN_DEPARTMENT_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {DEPT_WORKSPACE_CONFIGS[k].code} · {DEPT_WORKSPACE_CONFIGS[k].nameAm}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={targetDepartment === 'all' ? 'all' : scopedDept}
                    onChange={(e) =>
                      setTargetDepartment(
                        e.target.value === 'all' ? 'all' : scopedDept
                      )
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  >
                    <option value="all">ለሁሉም የሰንበት ት/ቤቱ ተማሪዎች</option>
                    <option value={scopedDept}>በ{deptNameAm} ውስጥ ላሉ ተማሪዎች ብቻ</option>
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የመልእክቱ ቅድሚያ (Priority)
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as NotificationPriority)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                >
                  <option value="normal">መደበኛ ማሳወቂያ (Normal)</option>
                  <option value="urgent">አስቸኳይ ማሳወቂያ (Urgent)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">
                የመልእክቱ ርዕስ *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="ለምሳሌ፡ የእሑድ ልዩ ጉባኤ ሰዓት ለውጥ / የፈተና ጥሪ"
                className="w-full px-3.5 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">
                ዝርዝር መልእክት ለተማሪዎች *
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="ለተማሪዎች የሚደርሰውን መልእክት እዚህ ይጻፉ..."
                className="w-full px-3.5 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>

            {isAdminMode && (
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#2C241E] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoEmailBroadcast}
                  onChange={(e) => setAlsoEmailBroadcast(e.target.checked)}
                  className="w-4 h-4 accent-[#0B53A6]"
                />
                <span>ኢሜይል ላስገቡ ተመራጭ ተማሪዎች ይህን መልእክት በኢሜይልም (Email) ላክ</span>
              </label>
            )}

            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'በመላክ ላይ...' : 'ለተማሪዎች መልእክት ላክ'}</span>
            </button>
          </form>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm divide-y divide-[#DFCFAF]">
            <div className="px-5 py-3 bg-[#FBF4E2]/70 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#8B1E1E]">
                ❖ የተላኩ ማሳወቂያዎች ({scopedNotifications.length})
              </h3>
            </div>
            {scopedNotifications.length === 0 ? (
              <div className="p-6 text-xs text-[#5C4E3D] text-center">
                ገና የተላከ የተማሪ ማሳወቂያ የለም።
              </div>
            ) : (
              scopedNotifications.map((item) => (
                <div key={item.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D]">
                      {item.priority === 'urgent' && (
                        <span className="font-bold text-[#8B1E1E]">❖ አስቸኳይ</span>
                      )}
                      <span>ላኪ፡ <strong>{item.senderName}</strong></span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.targetClassLevel === 'all'
                          ? 'ሁሉም ክፍሎች'
                          : CLASS_LEVEL_LABELS[normalizeClassLevel(item.targetClassLevel)]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={item.isActive ? 'text-emerald-800 font-semibold' : 'text-[#7D6C57]'}>
                        {item.isActive ? 'ለተማሪዎች ይታያል' : 'ተደብቋል'}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[#1F1915]">{item.title}</h4>
                    <p className="text-sm text-[#4A3E31] whitespace-pre-line">{item.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="px-3 py-1.5 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      {item.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>ደብቅ</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>አሳይ</span>
                        </>
                      )}
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteNotification(item.id)}
                          className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                        >
                          አዎ፣ አጥፋ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                        >
                          ተው
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="አጥፋ"
                        className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
