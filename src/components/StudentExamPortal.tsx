import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Coins,
  Download,
  FileText,
  Home,
  Lock,
  LogOut,
  MessageCircleQuestion,
  MessagesSquare,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  computeAnnualSummary,
  getGradeStatusLabel,
  getSubjectLabel,
  getSubjectMarkScheme,
  getSubjectShortLabel,
  getSubjectsForClass,
  normalizeClassLevel,
  useClassCurricula,
  useSubjectMarkSchemes,
} from '../data/educationCurriculum';
import { UI_COPY } from '../data/translations';
import { submitStudentExam } from '../services/firestoreService';
import {
  AbsenceRequest,
  AnnualSubjectKey,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  ClassLevelKey,
  Exam,
  ExamSubmission,
  MemberContribution,
  MonthlyDuesConfig,
  ResultVisibilityConfig,
  SpiritualQuestion,
  StudentAccount,
  StudentAlert,
  StudentAnnualResult,
  StudentCertificate,
  StudentChatRoom,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentPaymentSubmission,
  StudentSession,
} from '../types';
import {
  downloadCertificatePdf,
  downloadStudentReportCardPdf,
} from '../utils/pdfGenerator';
import {
  formatResultReleaseRemainingAm,
  isAnnualResultCompletedOutOf100,
  isResultVisibilityWindowOpen,
} from '../utils/validation';
import { StudentAuthGate } from './StudentAuthGate';
import { StudentAbsenceExcusePanel } from './StudentAbsenceExcusePanel';
import { StudentAttendanceHeatmap } from './StudentAttendanceHeatmap';
import { StudentDelegateWorkspace } from './StudentDelegateWorkspace';
import { StudentAssignmentsPanel } from './student/StudentAssignmentsPanel';
import { StudentChatPanel } from './student/StudentChatPanel';
import { StudentContributionsPanel } from './student/StudentContributionsPanel';
import { StudentProfilePanel } from './student/StudentProfilePanel';
import { StudentSpiritualQaPanel } from './student/StudentSpiritualQaPanel';

interface StudentExamPortalProps {
  user: User | null;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  studentSession: StudentSession | null;
  studentAccount?: StudentAccount | null;
  studentDelegate?: StudentDelegate | null;
  onStudentSignInSuccess: (
    session: StudentSession,
    options?: { rememberDevice?: boolean }
  ) => void;
  onStudentSignOut: () => void;
  exams: Exam[];
  submissions: ExamSubmission[];
  studentResults: StudentAnnualResult[];
  resultVisibility?: ResultVisibilityConfig | null;
  monthlyDuesConfig?: MonthlyDuesConfig | null;
  attendanceRecords?: AttendanceRecord[];
  absenceRequests?: AbsenceRequest[];
  certificates?: StudentCertificate[];
  assignments?: Assignment[];
  assignmentSubmissions?: AssignmentSubmission[];
  contributions?: MemberContribution[];
  paymentSubmissions?: StudentPaymentSubmission[];
  personalAlerts?: StudentAlert[];
  myQuestions?: SpiritualQuestion[];
  faqQuestions?: SpiritualQuestion[];
  studentDirectory?: StudentDirectoryEntry[];
  chatGroupRooms?: StudentChatRoom[];
  chatDirectRooms?: StudentChatRoom[];
  chatReadMap?: Record<string, number>;
  unreadChatCount?: number;
  onMarkChatRoomRead?: (roomId: string, atMs?: number) => void;
  hideExamsTab?: boolean;
  initialExamId?: string | null;
  onConsumeInitialExam?: () => void;
  initialTab?: StudentTab | null;
  onConsumeInitialTab?: () => void;
}

export type StudentTab =
  | 'home'
  | 'take_exam'
  | 'my_grades'
  | 'assignments'
  | 'my_attendance'
  | 'contributions'
  | 'spiritual_qa'
  | 'student_chat'
  | 'my_profile'
  | 'delegate';

const OPTION_PREFIXES = ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'];

import {
  formatDateTimeToEthiopianAm,
  formatIsoToEthiopianAm,
} from '../utils/ethiopianCalendar';

function formatCountdown(diffMs: number): string {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days} ቀን ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

function formatExamStartDateTime(iso: string): string {
  return formatDateTimeToEthiopianAm(iso, { includeTime: true, includeWeekday: true });
}

export function StudentExamPortal({
  user,
  onSignOut,
  studentSession,
  studentAccount = null,
  studentDelegate = null,
  onStudentSignInSuccess,
  onStudentSignOut,
  exams,
  submissions,
  studentResults,
  resultVisibility = null,
  monthlyDuesConfig = null,
  attendanceRecords = [],
  absenceRequests = [],
  certificates = [],
  assignments = [],
  assignmentSubmissions = [],
  contributions = [],
  paymentSubmissions = [],
  personalAlerts = [],
  myQuestions = [],
  faqQuestions = [],
  studentDirectory = [],
  chatGroupRooms = [],
  chatDirectRooms = [],
  chatReadMap = {},
  unreadChatCount = 0,
  onMarkChatRoomRead,
  hideExamsTab = false,
  initialExamId = null,
  onConsumeInitialExam,
  initialTab = null,
  onConsumeInitialTab,
}: StudentExamPortalProps) {
  const t = UI_COPY.am;
  const isActiveDelegate = Boolean(
    studentDelegate &&
      studentDelegate.status === 'active' &&
      (studentDelegate.canTakeAttendance ||
        studentDelegate.canReviewExcuses ||
        studentDelegate.canSendClassAlerts ||
        studentDelegate.canLogClassReport)
  );
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [subjectFilter, setSubjectFilter] = useState<'all' | AnnualSubjectKey>('all');

  const [activeExamId, setActiveExamId] = useState<string | null>(null);
  const [examEndsAtMs, setExamEndsAtMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const autoSubmittedRef = useRef(false);
  const [reviewSubmissionId, setReviewSubmissionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justSubmittedBanner, setJustSubmittedBanner] = useState<{
    examTitle: string;
    scoreOutOf100: number;
    rawScore: number;
    totalPoints: number;
  } | null>(null);

  const isApprovedStudent = Boolean(studentSession && studentSession.status === 'approved');
  const hasPortalAccess = isApprovedStudent;
  const activeStudentUid = studentSession?.uid || '';
  const activeStudentName = studentSession?.fullName || 'ተማሪ';
  const activeStudentIdentifier = studentSession?.phone || '';
  const studentClassLevel: ClassLevelKey | null = studentSession
    ? normalizeClassLevel(studentSession.ageGroup)
    : null;
  const curricula = useClassCurricula();
  const markSchemes = useSubjectMarkSchemes();
  const activeCurriculum = useMemo(
    () =>
      curricula.find((c) => c.key === (studentClassLevel || 'kedamay')) ||
      curricula[0],
    [curricula, studentClassLevel]
  );

  const classRelevantExams = useMemo(() => {
    if (!studentClassLevel) return exams;
    return exams.filter(
      (ex) =>
        ex.classLevel === 'all' ||
        normalizeClassLevel(ex.classLevel) === studentClassLevel
    );
  }, [exams, studentClassLevel]);

  const effectiveHideExamsTab = hideExamsTab || classRelevantExams.length === 0;

  useEffect(() => {
    if (effectiveHideExamsTab && activeTab === 'take_exam' && !activeExamId) {
      setActiveTab('home');
    }
  }, [effectiveHideExamsTab, activeTab, activeExamId]);

  const needsLiveTicker = useMemo(() => {
    if (activeExamId) return true;
    if (resultVisibility?.enabled && resultVisibility.expiresAtMs > nowMs) return true;
    return classRelevantExams.some((ex) => {
      if (!ex.scheduledStartAt) return false;
      const ms = Date.parse(ex.scheduledStartAt);
      return Number.isFinite(ms) && ms > nowMs;
    });
  }, [activeExamId, classRelevantExams, nowMs, resultVisibility]);

  useEffect(() => {
    if (!needsLiveTicker) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [needsLiveTicker]);

  const isResultWindowOpen = useMemo(
    () => isResultVisibilityWindowOpen(resultVisibility, nowMs),
    [resultVisibility, nowMs]
  );

  const hasExpiredResultWindow = Boolean(
    resultVisibility?.enabled &&
      resultVisibility.expiresAtMs > 0 &&
      nowMs >= resultVisibility.expiresAtMs
  );

  const visibleAnnualResults = useMemo(() => {
    if (!isResultWindowOpen) return [];
    const require100 = resultVisibility?.requireCompleteOutOf100 !== false;
    if (!require100) return studentResults;
    return studentResults.filter((res) => isAnnualResultCompletedOutOf100(res, curricula));
  }, [isResultWindowOpen, resultVisibility, studentResults, curricula]);

  const filteredExams = useMemo(() => {
    return classRelevantExams.filter(
      (ex) => subjectFilter === 'all' || ex.subject === subjectFilter
    );
  }, [classRelevantExams, subjectFilter]);

  const activeExam = useMemo(
    () => exams.find((ex) => ex.id === activeExamId) || null,
    [exams, activeExamId]
  );

  const reviewSubmission = useMemo(
    () => submissions.find((s) => s.id === reviewSubmissionId) || null,
    [submissions, reviewSubmissionId]
  );

  const reviewExam = useMemo(
    () =>
      reviewSubmission
        ? exams.find((ex) => ex.id === reviewSubmission.examId) || null
        : null,
    [exams, reviewSubmission]
  );

  const latestAnnualAvg = visibleAnnualResults[0]?.averageOutOf100 ?? null;

  const readyToTakeExamsCount = useMemo(() => {
    return classRelevantExams.filter((ex) => {
      if (submissions.some((s) => s.examId === ex.id)) return false;
      if (!ex.scheduledStartAt) return true;
      const startMs = Date.parse(ex.scheduledStartAt);
      return !Number.isFinite(startMs) || startMs <= nowMs;
    }).length;
  }, [classRelevantExams, submissions, nowMs]);

  const pendingAssignmentsCount = useMemo(() => {
    return assignments.filter(
      (a) => !assignmentSubmissions.some((s) => s.assignmentId === a.id)
    ).length;
  }, [assignments, assignmentSubmissions]);

  const presentAttendanceCount = useMemo(() => {
    return attendanceRecords.filter(
      (a) => a.status === 'present' || a.status === 'late'
    ).length;
  }, [attendanceRecords]);

  const pendingPaymentCount = useMemo(
    () => paymentSubmissions.filter((p) => p.status === 'pending').length,
    [paymentSubmissions]
  );

  const unreadAlertsCount = useMemo(
    () => personalAlerts.filter((a) => !a.isRead).length,
    [personalAlerts]
  );

  const answeredQuestionsCount = useMemo(
    () => myQuestions.filter((q) => Boolean(q.answerBody && q.answerBody.trim())).length,
    [myQuestions]
  );

  const profileNeedsCompletion = Boolean(
    studentAccount &&
      (!studentAccount.profile?.photoDataUrl || !studentAccount.baptismalName)
  );

  const performExamSubmit = useCallback(
    async (allowUnanswered: boolean) => {
      if (!hasPortalAccess || !activeStudentUid || !activeExam) return;
      setErrorMsg(null);

      const answerList = activeExam.questions.map((_, idx) =>
        typeof answers[idx] === 'number' ? answers[idx] : -1
      );

      if (!allowUnanswered) {
        const unanswered = answerList.filter((a) => a < 0).length;
        if (unanswered > 0) {
          setErrorMsg(
            `እባክዎ ሁሉንም ጥያቄዎች ይመልሱ (${unanswered} ጥያቄ ገና አልተመለሰም)።`
          );
          return;
        }
      }

      setSubmitting(true);
      try {
        const result = await submitStudentExam(
          activeStudentUid,
          activeStudentName,
          activeStudentIdentifier,
          activeExam,
          answerList
        );
        setJustSubmittedBanner({
          examTitle: activeExam.title,
          scoreOutOf100: result.scoreOutOf100,
          rawScore: result.rawScore,
          totalPoints: result.totalPoints,
        });
        setActiveExamId(null);
        setExamEndsAtMs(null);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'ፈተናውን ማስረከብ አልተቻለም።'
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      hasPortalAccess,
      activeStudentUid,
      activeStudentName,
      activeStudentIdentifier,
      activeExam,
      answers,
    ]
  );

  useEffect(() => {
    if (
      activeExam &&
      examEndsAtMs !== null &&
      nowMs >= examEndsAtMs &&
      !submitting &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      void performExamSubmit(true);
    }
  }, [activeExam, examEndsAtMs, nowMs, submitting, performExamSubmit]);

  const handleStartExam = (exam: Exam) => {
    if (exam.scheduledStartAt) {
      const startMs = Date.parse(exam.scheduledStartAt);
      if (Number.isFinite(startMs) && startMs > Date.now()) {
        setErrorMsg('የፈተናው መጀመሪያ ሰዓት ገና አልደረሰም፤ እባክዎ ቆጣሪው እስኪያልቅ ይጠብቁ።');
        return;
      }
    }
    setErrorMsg(null);
    setJustSubmittedBanner(null);
    setReviewSubmissionId(null);
    setAnswers({});
    autoSubmittedRef.current = false;
    setExamEndsAtMs(Date.now() + exam.durationMinutes * 60_000);
    setActiveExamId(exam.id);
  };

  useEffect(() => {
    if (!initialExamId || !hasPortalAccess) return;
    const targetExam = exams.find((ex) => ex.id === initialExamId);
    if (!targetExam) {
      onConsumeInitialExam?.();
      return;
    }
    setActiveTab('take_exam');
    setSubjectFilter('all');
    const alreadySubmitted = submissions.some((s) => s.examId === targetExam.id);
    const startMs = targetExam.scheduledStartAt ? Date.parse(targetExam.scheduledStartAt) : NaN;
    const isLockedBySchedule = Number.isFinite(startMs) && startMs > Date.now();
    if (!alreadySubmitted && !isLockedBySchedule) {
      setErrorMsg(null);
      setJustSubmittedBanner(null);
      setReviewSubmissionId(null);
      setAnswers({});
      autoSubmittedRef.current = false;
      setExamEndsAtMs(Date.now() + targetExam.durationMinutes * 60_000);
      setActiveExamId(targetExam.id);
    }
    onConsumeInitialExam?.();
  }, [initialExamId, hasPortalAccess, exams, submissions, onConsumeInitialExam]);

  useEffect(() => {
    if (!initialTab || !hasPortalAccess) return;
    if (initialTab === 'take_exam' && effectiveHideExamsTab) {
      setActiveTab('my_grades');
    } else if (initialTab === 'delegate' && !isActiveDelegate) {
      setActiveTab('my_grades');
    } else {
      setActiveTab(initialTab);
    }
    setActiveExamId(null);
    setExamEndsAtMs(null);
    setErrorMsg(null);
    onConsumeInitialTab?.();
  }, [
    initialTab,
    hasPortalAccess,
    effectiveHideExamsTab,
    isActiveDelegate,
    onConsumeInitialTab,
  ]);

  const handleSubmitExam = async (e: React.FormEvent) => {
    e.preventDefault();
    await performExamSubmit(false);
  };

  return (
    <div className="space-y-5">
      {/* Authentication Gate */}
      {!hasPortalAccess ? (
        <StudentAuthGate
          embedded
          initialMode="login"
          onAuthenticated={onStudentSignInSuccess}
          titleOverride="የተማሪ መግቢያ — ውጤት፣ ክፍያ እና አገልግሎቶች"
        />
      ) : (
        <div className="space-y-5">
          {/* Clean Single-Level Student Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DFCFAF]">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="text-lg sm:text-xl font-bold text-[#143A6B] truncate">
                  {activeStudentName}
                </h2>
                {studentSession?.baptismalName && (
                  <span className="text-xs text-[#5C4E3D]">
                    ({studentSession.baptismalName})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C4E3D]">
                {studentSession && (
                  <span className="font-semibold text-[#8B1E1E]">
                    {CLASS_LEVEL_LABELS[studentSession.ageGroup]}
                  </span>
                )}
                {activeStudentIdentifier && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeStudentIdentifier}</span>
                  </>
                )}
                {isActiveDelegate && studentDelegate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#143A6B]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0B53A6]" />
                      <span>{studentDelegate.titleAm}</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {latestAnnualAvg !== null && (
                <div className="text-right">
                  <span className="text-[11px] text-[#5C4E3D] block">የዓመቱ አማካይ</span>
                  <span className="font-mono font-bold text-base text-emerald-700 tabular-nums">
                    {latestAnnualAvg} /100
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (studentSession) onStudentSignOut();
                  if (user) void onSignOut();
                }}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#FAF7F0] border border-[#D4C29E] rounded-md text-[#3D3329] hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.register.signOut}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-sm p-3.5">
              {errorMsg}
            </div>
          )}

          {justSubmittedBanner && (
            <div className="border border-emerald-400/70 bg-emerald-50/90 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>ፈተናው በተሳካ ሁኔታ ገብቷል!</span>
                </div>
                <p className="text-base font-bold text-[#1F1915]">
                  {justSubmittedBanner.examTitle}
                </p>
                {isResultWindowOpen ? (
                  <p className="text-xs text-[#4A3E31] font-mono tabular-nums">
                    ጥሬ ነጥብ፡ {justSubmittedBanner.rawScore} / {justSubmittedBanner.totalPoints}
                  </p>
                ) : (
                  <p className="text-xs text-[#4A3E31]">
                    መልስዎ ተመዝግቧል። ውጤትዎ ከ100% ሲጠናቀቅ እና አስተዳዳሪው «ውጤት እዩ» ብሎ ሲፈቅድ ለ3 ቀን ብቻ ይታያል።
                  </p>
                )}
              </div>
              {isResultWindowOpen ? (
                <div className="bg-[#FFFDF7] border border-emerald-300 rounded-md px-5 py-2.5 text-center">
                  <p className="text-[11px] text-[#5C4E3D]">ውጤት (ከ100)</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                    {justSubmittedBanner.scoreOutOf100}{' '}
                    <span className="text-sm font-normal text-[#5C4E3D]">/100</span>
                  </p>
                </div>
              ) : (
                <div className="bg-[#FFFDF7] border border-[#D4C29E] rounded-md px-4 py-2.5 inline-flex items-center gap-2 text-xs font-semibold text-[#8B1E1E] shrink-0">
                  <Lock className="w-4 h-4" />
                  <span>ውጤቱ በአስተዳዳሪ እስኪለቀቅ ድረስ ተቆልፏል</span>
                </div>
              )}
            </div>
          )}

          {/* Clean Editorial Tabs */}
          <div className="flex items-center gap-1 sm:gap-2 border-b border-[#DFCFAF] overflow-x-auto md:overflow-visible md:flex-wrap">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`min-h-[44px] px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>ዋና ገጽ</span>
            </button>

            {!effectiveHideExamsTab && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('take_exam');
                  setErrorMsg(null);
                }}
                className={`min-h-[44px] px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'take_exam'
                    ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                    : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>ፈተናዎች</span>
                {classRelevantExams.length > 0 && (
                  <span className="font-mono text-xs tabular-nums opacity-80">
                    {classRelevantExams.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setActiveTab('my_grades');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'my_grades'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>ውጤቴ</span>
              {certificates.length > 0 && (
                <span className="font-mono text-xs tabular-nums opacity-80">
                  {certificates.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('assignments');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'assignments'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>የቤት ሥራ</span>
              {assignments.length > 0 && (
                <span className="font-mono text-xs tabular-nums opacity-80">
                  {assignments.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('my_attendance');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'my_attendance'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>ተገኝነት</span>
              {attendanceRecords.length > 0 && (
                <span className="font-mono text-xs tabular-nums opacity-80">
                  {attendanceRecords.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('contributions');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'contributions'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>መዋጮ እና ክፍያ</span>
              {paymentSubmissions.filter((p) => p.status === 'pending').length > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#8B1E1E] font-bold">
                  {paymentSubmissions.filter((p) => p.status === 'pending').length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('spiritual_qa');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'spiritual_qa'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <MessageCircleQuestion className="w-4 h-4" />
              <span>ጥያቄና መልስ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('student_chat');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'student_chat'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <MessagesSquare className="w-4 h-4" />
              <span>የተማሪዎች ውይይት</span>
              {unreadChatCount > 0 && (
                <span className="font-mono text-xs tabular-nums font-bold text-[#8B1E1E]">
                  {unreadChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('my_profile');
                setActiveExamId(null);
                setExamEndsAtMs(null);
                setErrorMsg(null);
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'my_profile'
                  ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                  : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>የግል መረጃ</span>
            </button>

            {isActiveDelegate && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('delegate');
                  setActiveExamId(null);
                  setExamEndsAtMs(null);
                  setErrorMsg(null);
                }}
                className={`px-3 py-2.5 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'delegate'
                    ? 'border-[#8B1E1E] text-[#8B1E1E]'
                    : 'border-transparent text-[#143A6B] hover:border-[#C9973E]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>የክፍል ተጠሪ</span>
              </button>
            )}
          </div>

          {activeTab !== 'home' && !activeExam && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('home');
                  setErrorMsg(null);
                }}
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#0B53A6] bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>ወደ ዋና ገጽ (ካርዶች) ተመለስ</span>
              </button>
            </div>
          )}

          {/* =================================================================
              TAB 0: MOBILE-FRIENDLY STUDENT HOME CARD DASHBOARD
             ================================================================= */}
          {activeTab === 'home' && (
            <div className="space-y-5">
              {/* Today's Priorities / Action Strip */}
              <div className="border border-[#DFCFAF] rounded-2xl bg-[#FBF4E2]/80 overflow-hidden">
                <div className="px-4 sm:px-5 py-3 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#8B1E1E]" />
                    <h3 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                      ❖ የዛሬ ተግባራት እና ማሳሰቢያዎች ❖
                    </h3>
                  </div>
                  {monthlyDuesConfig && (
                    <span className="text-[11px] font-mono tabular-nums text-[#5C4E3D]">
                      ወርሃዊ መዋጮ {monthlyDuesConfig.monthlyAmountEtb} ብር · በወሩ እስከ ቀን {monthlyDuesConfig.dueDayOfMonth}
                    </span>
                  )}
                </div>

                {readyToTakeExamsCount === 0 &&
                pendingAssignmentsCount === 0 &&
                !(isResultWindowOpen && visibleAnnualResults.length > 0) &&
                unreadAlertsCount === 0 &&
                unreadChatCount === 0 ? (
                  <p className="px-4 sm:px-5 py-4 text-xs sm:text-sm text-[#4A3E31]">
                    ለዛሬ የሚጠብቅዎ አስቸኳይ ተግባር የለም — ከታች ካሉት ካርዶች የሚፈልጉትን አገልግሎት ይምረጡ።
                  </p>
                ) : (
                  <div className="divide-y divide-[#DFCFAF]">
                    {!effectiveHideExamsTab && readyToTakeExamsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('take_exam')}
                        className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-[#0B53A6] shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-[#1F1915] truncate">
                            ክፍት የኦንላይን ፈተናዎች ({readyToTakeExamsCount}) — አሁን ይውሰዱ
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#7D6C57] shrink-0" />
                      </button>
                    )}

                    {pendingAssignmentsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('assignments')}
                        className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <BookOpenCheck className="w-4 h-4 text-[#0B53A6] shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-[#1F1915] truncate">
                            ያልተላከ የቤት ሥራ እና የቃል ጥናት ({pendingAssignmentsCount})
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#7D6C57] shrink-0" />
                      </button>
                    )}

                    {isResultWindowOpen && visibleAnnualResults.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('my_grades')}
                        className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Award className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-emerald-900 truncate">
                            የውጤት መመልከቻ ክፍት ነው — አማካይ {latestAnnualAvg ?? '—'}/100
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-emerald-700 shrink-0" />
                      </button>
                    )}

                    {unreadAlertsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('contributions')}
                        className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Coins className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-[#8B1E1E] truncate">
                            ያልተነበበ የክፍያ እና የግል ማሳሰቢያ ({unreadAlertsCount})
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                      </button>
                    )}

                    {unreadChatCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('student_chat')}
                        className="w-full min-h-[52px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MessagesSquare className="w-4 h-4 text-[#0B53A6] shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold text-[#1F1915] truncate">
                            አዲስ የተማሪዎች የውይይት መልእክት ({unreadChatCount})
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#7D6C57] shrink-0" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Large Touch-Friendly Student Card Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {!effectiveHideExamsTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('take_exam');
                      setErrorMsg(null);
                    }}
                    className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-9 h-9 rounded-xl bg-[#0B53A6]/10 text-[#0B53A6] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#0B53A6]">
                        {readyToTakeExamsCount > 0
                          ? `${readyToTakeExamsCount} ክፍት`
                          : `${classRelevantExams.length}`}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                        ፈተናዎች
                      </p>
                      <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                        {submissions.length} ተፈትነዋል · {classRelevantExams.length} ጠቅላላ
                      </p>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('my_grades');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-emerald-800">
                      {latestAnnualAvg !== null
                        ? `${latestAnnualAvg}/100`
                        : certificates.length > 0
                        ? `${certificates.length} ሰርተፊኬት`
                        : 'ተቆልፏል'}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      ውጤቴ እና ሰርተፊኬት
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      {isResultWindowOpen ? 'ለ3 ቀን ክፍት ነው' : 'ውጤት ሲፈቀድ ይታያል'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('assignments');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#0B53A6]/10 text-[#0B53A6] flex items-center justify-center shrink-0">
                      <BookOpenCheck className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#0B53A6]">
                      {pendingAssignmentsCount > 0
                        ? `${pendingAssignmentsCount} አዲስ`
                        : `${assignments.length}`}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      የቤት ሥራ
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      {assignmentSubmissions.length} ተልኳል · {assignments.length} ጠቅላላ
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('my_attendance');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#FBF4E2] text-[#8B1E1E] border border-[#DFCFAF] flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#1F1915]">
                      {attendanceRecords.length > 0
                        ? `${presentAttendanceCount}/${attendanceRecords.length}`
                        : '0'}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      ተገኝነት እና ፈቃድ
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      {absenceRequests.length > 0
                        ? `${absenceRequests.length} የፈቃድ ጥያቄ`
                        : 'ሳምንታዊ ሪፖርት እና ፈቃድ'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('contributions');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#FDF1D6] text-[#8B1E1E] border border-[#D4C29E] flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#8B1E1E]">
                      {pendingPaymentCount > 0
                        ? `${pendingPaymentCount} በመጠበቅ`
                        : `${contributions.length} ደረሰኝ`}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      መዋጮ እና ክፍያ
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      ደረሰኝ ማውረድ እና ፎቶ መላክ
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('spiritual_qa');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#0B53A6]/10 text-[#0B53A6] flex items-center justify-center shrink-0">
                      <MessageCircleQuestion className="w-5 h-5" />
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-[#5C4E3D]">
                      {answeredQuestionsCount > 0
                        ? `${answeredQuestionsCount} መልስ`
                        : `${faqQuestions.length} FAQ`}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      መንፈሳዊ ጥያቄ
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      {myQuestions.length} የእኔ ጥያቄ · {faqQuestions.length} የጋራ
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('student_chat');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#0B53A6]/10 text-[#0B53A6] flex items-center justify-center shrink-0">
                      <MessagesSquare className="w-5 h-5" />
                    </span>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        unreadChatCount > 0 ? 'text-[#8B1E1E]' : 'text-[#5C4E3D]'
                      }`}
                    >
                      {unreadChatCount > 0
                        ? `${unreadChatCount} አዲስ`
                        : `${chatGroupRooms.length + chatDirectRooms.length}`}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      የውይይት ክፍል
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      ከክፍል ጓደኞች እና መምህራን ጋር
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('my_profile');
                    setErrorMsg(null);
                  }}
                  className="min-h-[112px] p-4 rounded-2xl border border-[#DFCFAF] bg-[#FFFDF7] hover:border-[#0B53A6] hover:bg-[#FBF4E2]/70 active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#FBF4E2] text-[#0B53A6] border border-[#DFCFAF] flex items-center justify-center shrink-0">
                      <UserCheck className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#5C4E3D]">
                      {profileNeedsCompletion ? 'መረጃ ያሟሉ' : 'ማኅደር'}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                      መገለጫዬ
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                      3×4 ፎቶ · PDF ደረሰኝ · PIN መቀየር
                    </p>
                  </div>
                </button>

                {isActiveDelegate && studentDelegate && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('delegate');
                      setErrorMsg(null);
                    }}
                    className="min-h-[112px] p-4 rounded-2xl border border-[#C9973E] bg-[#FBF4E2] hover:border-[#8B1E1E] active:scale-[0.99] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-9 h-9 rounded-xl bg-[#8B1E1E]/10 text-[#8B1E1E] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-bold text-[#8B1E1E]">ንቁ</span>
                    </div>
                    <div>
                      <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                        የተወካይ ሥራ
                      </p>
                      <p className="text-[11px] sm:text-xs text-[#5C4E3D] mt-0.5 truncate">
                        {studentDelegate.titleAm}
                      </p>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              TAB 1: ACTIVE ONLINE EXAMS & EXAM-TAKING RUNNER
             ================================================================= */}
          {!effectiveHideExamsTab && activeTab === 'take_exam' && (
            <>
              {activeExam ? (
                /* Interactive Exam Taking Runner */
                <form onSubmit={handleSubmitExam} className="space-y-6">
                  <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveExamId(null);
                          setExamEndsAtMs(null);
                          setErrorMsg(null);
                        }}
                        className="text-xs font-semibold text-[#0B53A6] hover:underline inline-flex items-center gap-1 mb-2 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>ወደ ፈተናዎች ዝርዝር ተመለስ</span>
                      </button>
                      <p className="text-xs font-bold text-[#8B1E1E]">
                        ❖ {getSubjectLabel(activeExam.subject)} · {activeExam.academicYear} ·{' '}
                        {CLASS_LEVEL_LABELS[activeExam.classLevel]} ❖
                      </p>
                      <h2 className="text-xl font-bold text-[#0B53A6] mt-0.5">
                        {activeExam.title}
                      </h2>
                      {activeExam.instructions && (
                        <p className="text-xs text-[#4A3E31] mt-1">
                          {activeExam.instructions}
                        </p>
                      )}
                    </div>
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md px-4 py-2.5 text-right font-mono tabular-nums space-y-1">
                      <p className="text-xs text-[#5C4E3D]">
                        የተመለሱ ጥያቄዎች፡{' '}
                        <strong className="text-[#0B53A6]">
                          {Object.keys(answers).length} / {activeExam.questions.length}
                        </strong>
                      </p>
                      {examEndsAtMs !== null && (
                        <p
                          className={`text-sm font-bold inline-flex items-center gap-1.5 ${
                            examEndsAtMs - nowMs <= 60_000
                              ? 'text-[#8B1E1E]'
                              : 'text-[#0B53A6]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            ቀሪ ጊዜ፡ {formatCountdown(Math.max(0, examEndsAtMs - nowMs))}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {activeExam.questions.map((q, qIdx) => {
                      const chosen = answers[qIdx];
                      return (
                        <div
                          key={q.id}
                          className="border border-[#DFCFAF] rounded-lg p-5 bg-[#FFFDF7] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm sm:text-base font-bold text-[#1F1915] leading-snug">
                              <span className="font-mono text-[#8B1E1E] mr-2 tabular-nums">
                                {qIdx + 1}.
                              </span>
                              {q.prompt}
                            </p>
                            <span className="text-xs font-mono text-[#7D6C57] tabular-nums shrink-0">
                              ({q.points} ነጥብ)
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-2 pt-1">
                            {q.options.map((opt, optIdx) => {
                              const isPicked = chosen === optIdx;
                              return (
                                <label
                                  key={optIdx}
                                  className={`flex items-center gap-3 px-4 py-2.5 rounded-md border text-sm cursor-pointer transition-colors ${
                                    isPicked
                                      ? 'bg-[#0B53A6] text-white border-[#0B53A6] font-medium'
                                      : 'bg-[#FBF4E2]/70 border-[#DFCFAF] text-[#1F1915] hover:bg-[#F3E7C9]'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`student-q-${qIdx}`}
                                    checked={isPicked}
                                    onChange={() =>
                                      setAnswers((prev) => ({
                                        ...prev,
                                        [qIdx]: optIdx,
                                      }))
                                    }
                                    className="accent-white cursor-pointer"
                                  />
                                  <span className="font-bold text-xs">
                                    {OPTION_PREFIXES[optIdx] || optIdx + 1}.
                                  </span>
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-[#FDF1D6] border border-[#D4C29E] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs sm:text-sm text-[#3D3329]">
                      መልስዎን ካስገቡ በኋላ ውጤትዎ ከመቶ (100%) ሲጠናቀቅ እና አስተዳዳሪው «ውጤት እዩ» ብሎ ሲፈቅድ ለ3 ቀን ብቻ ይታይዎታል።
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? 'በማስገባት ላይ...' : 'ፈተናውን አስረክብ'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-5">
                  {/* Subject Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSubjectFilter('all')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                        subjectFilter === 'all'
                          ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                          : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                      }`}
                    >
                      ሁሉም ትምህርቶች ({classRelevantExams.length})
                    </button>
                    {activeCurriculum.subjects.map((subj) => {
                      const count = classRelevantExams.filter((ex) => ex.subject === subj.key).length;
                      return (
                        <button
                          key={subj.key}
                          type="button"
                          onClick={() => setSubjectFilter(subj.key)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                            subjectFilter === subj.key
                              ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                              : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                          }`}
                        >
                          {subj.labelAm} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {/* Submitted Exam Answer Review Panel */}
                  {isResultWindowOpen && reviewSubmission && (
                    <div className="border-2 border-[#8B1E1E]/25 rounded-lg bg-[#FBF4E2]/80 p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DFCFAF]">
                        <div>
                          <p className="text-xs font-bold text-[#8B1E1E]">
                            ❖ የመልስ ማረጋገጫ · {getSubjectLabel(reviewSubmission.subject)} ❖
                          </p>
                          <h3 className="text-lg font-bold text-[#0B53A6]">
                            {reviewSubmission.examTitle}
                          </h3>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-lg font-bold text-[#0B53A6] tabular-nums">
                            ውጤት፡ {reviewSubmission.scoreOutOf100} /100
                          </span>
                          <button
                            type="button"
                            onClick={() => setReviewSubmissionId(null)}
                            className="px-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded cursor-pointer hover:bg-[#F3E7C9]"
                          >
                            ዝጋ
                          </button>
                        </div>
                      </div>

                      {reviewExam ? (
                        <div className="space-y-3">
                          {reviewExam.questions.map((q, idx) => {
                            const picked = reviewSubmission.answers[idx];
                            const isCorrect = picked === q.correctIndex;
                            return (
                              <div
                                key={q.id}
                                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-4 space-y-1.5 text-sm"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-bold text-[#1F1915]">
                                    {idx + 1}. {q.prompt}
                                  </p>
                                  {isCorrect ? (
                                    <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 shrink-0">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      ትክክል
                                    </span>
                                  ) : (
                                    <span className="text-xs font-semibold text-[#8B1E1E] inline-flex items-center gap-1 shrink-0">
                                      <XCircle className="w-3.5 h-3.5" />
                                      ስህተት
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#4A3E31]">
                                  የእርስዎ መልስ፡{' '}
                                  <strong>
                                    {picked >= 0 ? q.options[picked] : 'አልተመለሰም'}
                                  </strong>
                                </p>
                                {!isCorrect && (
                                  <p className="text-xs text-emerald-700">
                                    ትክክለኛው መልስ፡{' '}
                                    <strong>{q.options[q.correctIndex]}</strong>
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-[#4A3E31]">
                          የዚህ ፈተና ጥያቄዎች በመምህሩ ተዘግተዋል ወይም ተነስተዋል። ውጤትዎ ግን{' '}
                          <strong className="font-mono tabular-nums">
                            {reviewSubmission.scoreOutOf100}/100
                          </strong>{' '}
                          ተይዟል።
                        </p>
                      )}
                    </div>
                  )}

                  {/* Published Exam List */}
                  {filteredExams.length === 0 ? (
                    <div className="border border-[#DFCFAF] rounded-lg p-10 text-center space-y-2 bg-[#FBF4E2]/60">
                      <ClipboardCheck className="w-8 h-8 text-[#0B53A6]/60 mx-auto" />
                      <p className="text-sm font-medium text-[#3D3329]">
                        ለጊዜው ክፍት የሆነ ፈተና የለም።
                      </p>
                      <p className="text-xs text-[#5C4E3D]">
                        የትምህርት እና ስልጠና ክፍል ፈተናዎችን ሲያትም እዚህ ይታያሉ።
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredExams.map((ex) => {
                        const existingSub = submissions.find((s) => s.examId === ex.id);
                        const scheduledMs = ex.scheduledStartAt
                          ? Date.parse(ex.scheduledStartAt)
                          : NaN;
                        const hasValidSchedule = Number.isFinite(scheduledMs);
                        const isUpcoming = hasValidSchedule && scheduledMs > nowMs;

                        return (
                          <div
                            key={ex.id}
                            className="border border-[#DFCFAF] rounded-lg p-5 bg-[#FFFDF7] flex flex-col justify-between gap-4 hover:border-[#0B53A6]/60 transition-colors"
                          >
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-[#8B1E1E]">
                                  ❖ {getSubjectLabel(ex.subject)}
                                </span>
                                <span className="font-mono tabular-nums text-[#5C4E3D]">
                                  {ex.academicYear}
                                </span>
                              </div>
                              <h3 className="text-base font-bold text-[#0B53A6]">
                                {ex.title}
                              </h3>
                              <p className="text-xs text-[#5C4E3D]">
                                {CLASS_LEVEL_LABELS[ex.classLevel]} ·{' '}
                                <span className="font-mono tabular-nums">
                                  {ex.questions.length} ጥያቄዎች
                                </span>{' '}
                                ·{' '}
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="w-3 h-3" />
                                  {ex.durationMinutes} ደቂቃ
                                </span>
                              </p>

                              {hasValidSchedule && !existingSub && (
                                <div
                                  className={`rounded-md border p-3 space-y-1 ${
                                    isUpcoming
                                      ? 'bg-[#FDF1D6]/85 border-[#D4C29E]'
                                      : 'bg-emerald-50/70 border-emerald-300'
                                  }`}
                                >
                                  <p className="text-xs text-[#3D3329] inline-flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-[#0B53A6] shrink-0" />
                                    <span>
                                      {isUpcoming ? 'ፈተና የሚጀምርበት ሰዓት፡ ' : 'ፈተናው የተጀመረበት ሰዓት፡ '}
                                      <strong>{formatExamStartDateTime(ex.scheduledStartAt!)}</strong>
                                    </span>
                                  </p>
                                  {isUpcoming ? (
                                    <p className="text-xs font-semibold text-[#8B1E1E] flex items-center justify-between gap-2 pt-0.5">
                                      <span>እስኪጀምር የቀረው ጊዜ (Countdown)፦</span>
                                      <span className="font-mono text-sm font-bold tabular-nums">
                                        {formatCountdown(scheduledMs - nowMs)}
                                      </span>
                                    </p>
                                  ) : (
                                    <p className="text-xs font-semibold text-emerald-800">
                                      ሰዓቱ ደርሷል — አሁኑኑ ፈተናውን መውሰድ ይችላሉ።
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {existingSub ? (
                              <div className="pt-3 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3">
                                {isResultWindowOpen ? (
                                  <>
                                    <div>
                                      <span className="text-[11px] text-emerald-700 font-semibold block">
                                        ተፈትነዋል
                                      </span>
                                      <span className="font-mono text-lg font-bold text-[#0B53A6] tabular-nums">
                                        {existingSub.scoreOutOf100}{' '}
                                        <span className="text-xs font-normal text-[#5C4E3D]">
                                          /100
                                        </span>
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReviewSubmissionId(
                                          reviewSubmissionId === existingSub.id
                                            ? null
                                            : existingSub.id
                                        )
                                      }
                                      className="px-3.5 py-2 text-xs font-semibold border border-[#D4C29E] bg-[#FBF4E2] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                                    >
                                      {reviewSubmissionId === existingSub.id
                                        ? 'ዝጋ'
                                        : 'መልሶቼን ይመልከቱ'}
                                    </button>
                                  </>
                                ) : (
                                  <div className="w-full flex items-center justify-between gap-2 text-xs">
                                    <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>ተፈትነዋል (መልስዎ ገብቷል)</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[#8B1E1E] font-medium">
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>ውጤት እስኪፈቀድ ተቆልፏል</span>
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="pt-3 border-t border-[#DFCFAF] flex items-center justify-between gap-3">
                                <span className="text-xs text-[#5C4E3D] font-mono">
                                  ውጤት ከ100
                                </span>
                                <button
                                  type="button"
                                  disabled={isUpcoming}
                                  onClick={() => handleStartExam(ex)}
                                  className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors ${
                                    isUpcoming
                                      ? 'bg-[#E6DEC8] text-[#5C4E3D] border border-[#D4C29E] cursor-not-allowed'
                                      : 'bg-[#0B53A6] text-white hover:bg-[#09458B] cursor-pointer'
                                  }`}
                                >
                                  {isUpcoming && <Lock className="w-3.5 h-3.5" />}
                                  <span>
                                    {isUpcoming ? 'ፈተናው እስኪጀምር ይጠብቁ' : 'ፈተናውን ጀምር'}
                                  </span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* =================================================================
              TAB 2: MY CLASS ANNUAL RESULT CARD (/100 EACH)
             ================================================================= */}
          {activeTab === 'my_grades' && (
            <div className="space-y-6">
              {!isResultWindowOpen ? (
                <div className="py-10 px-5 text-center space-y-3 border-2 border-dashed border-[#C9973E]/60 rounded-lg bg-[#FBF4E2]/70">
                  <div className="w-11 h-11 rounded-full bg-[#8B1E1E]/10 border border-[#8B1E1E]/30 flex items-center justify-center mx-auto text-[#8B1E1E]">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-[#143A6B]">
                    {hasExpiredResultWindow
                      ? 'የ3 ቀን የውጤት መመልከቻ ጊዜ አልቋል'
                      : 'የውጤት መመልከቻ ገና አልተከፈተም'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A3E31] max-w-lg mx-auto leading-relaxed">
                    ውጤትዎ የሚታየው ሁሉም ትምህርቶች ከመቶ (100%) ተሞልተው ሲጠናቀቁ እና አስተዳዳሪው «ውጤት እዩ» ብሎ ሲፈቅድ <strong>ለ3 ቀን ብቻ</strong> ነው።
                  </p>
                  {submissions.length > 0 && (
                    <p className="text-xs text-[#0B53A6] font-medium">
                      ✓ ያስረከቧቸው {submissions.length} የኦንላይን ፈተናዎች ተመዝግበዋል፤ ውጤቱ በአስተዳዳሪው ሲለቀቅ እዚህ ይታያል።
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {resultVisibility && (
                    <div className="bg-emerald-50/85 border border-emerald-300 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
                      <div className="flex items-center gap-2 font-semibold">
                        <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          የውጤት መመልከቻ ክፍት ነው (ለ3 ቀን) · የቀረው ጊዜ፦{' '}
                          <strong className="font-mono tabular-nums">
                            {formatResultReleaseRemainingAm(resultVisibility.expiresAtMs, nowMs)}
                          </strong>
                        </span>
                      </div>
                      {resultVisibility.note && (
                        <span className="text-emerald-800">{resultVisibility.note}</span>
                      )}
                    </div>
                  )}

                  {visibleAnnualResults.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-2 border border-dashed border-[#DFCFAF] rounded-lg bg-[#FAF7F0]">
                      <Award className="w-7 h-7 text-[#0B53A6]/60 mx-auto" />
                      <p className="text-sm font-bold text-[#1F1915]">
                        {studentResults.length > 0
                          ? 'ውጤትዎ ገና ከመቶ (100%) አልተጠናቀቀም'
                          : 'የዓመቱ ይፋዊ ውጤትዎ ገና አልተመዘገበም'}
                      </p>
                      <p className="text-xs text-[#5C4E3D] max-w-md mx-auto">
                        {studentResults.length > 0
                          ? 'ሁሉም የክፍልዎ ትምህርቶች ከመቶ (100%) ተሞልተው ሲጠናቀቁ ውጤትዎ እዚህ ይታያል።'
                          : 'መምህራን የክፍልዎን ውጤት (ከ100) ሲመዘግቡ እዚህ በራሱ ይታያል።'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {visibleAnnualResults.map((res) => {
                    const configuredResSubjects = getSubjectsForClass(res.classLevel);
                    const resSubjects =
                      configuredResSubjects.length > 0
                        ? configuredResSubjects
                        : Object.keys(res.scores || {}).map((key, idx) => ({
                            key,
                            code: String(idx + 1).padStart(2, '0'),
                            labelAm: getSubjectLabel(key),
                            shortLabelAm: getSubjectShortLabel(key),
                            descriptionAm: '',
                            maxScore: 100 as const,
                          }));
                    const computed = computeAnnualSummary(res.scores, res.classLevel);
                    const status = getGradeStatusLabel(computed.averageOutOf100);
                    const statusTextColor =
                      status.tone === 'emerald'
                        ? 'text-emerald-700'
                        : status.tone === 'blue'
                        ? 'text-[#0B53A6]'
                        : status.tone === 'amber'
                        ? 'text-[#C2410C]'
                        : 'text-[#8B1E1E]';

                    return (
                      <div
                        key={res.id}
                        className="border-2 border-[#8B1E1E]/30 rounded-lg overflow-hidden bg-[#FFFDF7]"
                      >
                        <div className="bg-[#0B53A6] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <p className="text-xs text-amber-200 font-mono tabular-nums">
                              ❖ የትምህርት ዘመን {res.academicYear} · {CLASS_LEVEL_LABELS[res.classLevel]} ❖
                            </p>
                            <h3 className="text-lg font-bold mt-0.5">
                              {res.studentName}
                              {res.baptismalName && (
                                <span className="text-sm font-normal text-white/85 ml-2">
                                  ({res.baptismalName})
                                </span>
                              )}
                            </h3>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-[11px] text-white/80">አማካይ ውጤት</p>
                            <p className="text-2xl font-bold">
                              {computed.averageOutOf100}{' '}
                              <span className="text-sm font-normal text-white/80">/100</span>
                            </p>
                          </div>
                        </div>

                        <div className="p-6 space-y-5">
                          <div
                            className={`grid grid-cols-1 sm:grid-cols-2 ${
                              resSubjects.length >= 5
                                ? 'lg:grid-cols-5'
                                : resSubjects.length === 4
                                ? 'lg:grid-cols-4'
                                : 'lg:grid-cols-2'
                            } gap-3`}
                          >
                            {resSubjects.map((subj) => {
                              const val = Math.min(100, Math.max(0, res.scores[subj.key] ?? 0));
                              const compScores = res.componentScores?.[subj.key];
                              const scheme = getSubjectMarkScheme(
                                res.classLevel,
                                subj.key,
                                markSchemes
                              );
                              const hasCompBreakdown =
                                Boolean(compScores && Object.keys(compScores).length > 0);
                              const toneClass =
                                val >= 80
                                  ? 'tone-emerald'
                                  : val >= 50
                                  ? 'tone-blue'
                                  : 'tone-red';
                              return (
                                <div
                                  key={subj.key}
                                  className="border border-[#DFCFAF] rounded-md p-3.5 bg-[#FBF4E2]/70 space-y-2"
                                >
                                  <p className="text-[11px] font-mono text-[#8B1E1E]">
                                    ትምህርት {subj.code}
                                  </p>
                                  <p className="text-xs font-bold text-[#1F1915] min-h-[2rem]">
                                    {subj.labelAm}
                                  </p>
                                  <progress
                                    value={val}
                                    max={100}
                                    className={`brana-meter w-full h-2 block ${toneClass}`}
                                    aria-label={`${subj.labelAm}: ${val} / 100`}
                                  />
                                  <p className="font-mono text-base font-bold tabular-nums text-[#1F1915]">
                                    {val}{' '}
                                    <span className="text-xs font-normal text-[#5C4E3D]">
                                      /100
                                    </span>
                                  </p>
                                  {hasCompBreakdown && compScores && (
                                    <div className="pt-2 border-t border-[#DFCFAF] space-y-1 text-[11px] text-[#4A3E31]">
                                      {scheme && scheme.items.length > 0
                                        ? scheme.items.map((comp) => (
                                            <div
                                              key={comp.id}
                                              className="flex items-center justify-between gap-2"
                                            >
                                              <span className="truncate">{comp.labelAm}</span>
                                              <span className="font-mono tabular-nums font-semibold shrink-0">
                                                {compScores[comp.id] ?? 0}/{comp.maxPoints}
                                              </span>
                                            </div>
                                          ))
                                        : Object.entries(compScores).map(([cId, cVal]) => (
                                            <div
                                              key={cId}
                                              className="flex items-center justify-between gap-2"
                                            >
                                              <span className="truncate">{cId}</span>
                                              <span className="font-mono tabular-nums font-semibold shrink-0">
                                                {cVal}
                                              </span>
                                            </div>
                                          ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#DFCFAF] text-sm">
                            <div>
                              <p className="text-xs text-[#5C4E3D]">
                                ጠቅላላ የ{resSubjects.length}ቱ ትምህርቶች ድምር
                              </p>
                              <p className="font-mono text-lg font-bold tabular-nums text-[#1F1915]">
                                {computed.totalScore}{' '}
                                <span className="text-xs font-normal text-[#5C4E3D]">
                                  /{computed.maxTotalScore}
                                </span>
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-[#5C4E3D]">ዓመታዊ አማካይ ውጤት</p>
                              <p className="font-mono text-lg font-bold tabular-nums text-[#0B53A6]">
                                {computed.averageOutOf100}{' '}
                                <span className="text-xs font-normal text-[#5C4E3D]">/100</span>
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-[#5C4E3D]">ውሳኔ</p>
                              <p className={`text-sm font-bold ${statusTextColor}`}>
                                {status.labelAm}
                              </p>
                            </div>
                          </div>

                          {res.remarks && (
                            <p className="text-xs text-[#3D3329] bg-[#FDF1D6] border border-[#DFCFAF] rounded p-3">
                              <strong>የመምህር ማስታወሻ፡</strong> {res.remarks}
                            </p>
                          )}

                          <div className="pt-2 flex justify-end">
                            <button
                              type="button"
                              disabled={downloadingReportId === res.id}
                              onClick={async () => {
                                setDownloadingReportId(res.id);
                                try {
                                  await downloadStudentReportCardPdf({
                                    studentUid: activeStudentUid || res.studentUid,
                                    studentName: res.studentName || activeStudentName,
                                    baptismalName:
                                      res.baptismalName || studentSession?.baptismalName,
                                    phone: studentSession?.phone,
                                    classLevel: res.classLevel,
                                    studyMode: studentSession?.studyMode,
                                    academicYear: res.academicYear,
                                    result: res,
                                    attendanceRecords,
                                  });
                                } catch (err) {
                                  setErrorMsg(
                                    err instanceof Error
                                      ? err.message
                                      : 'የውጤት ካርድ (PDF) ማውረድ አልተቻለም።'
                                  );
                                } finally {
                                  setDownloadingReportId(null);
                                }
                              }}
                              className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#731818] disabled:opacity-55 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>
                                {downloadingReportId === res.id
                                  ? 'በማዘጋጀት ላይ...'
                                  : 'የውጤት እና የተገኝነት ካርድ (PDF)'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* History of Completed Online Exams */}
              {submissions.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#0B53A6]">
                    {t.exams.mySubmissionsTitle}
                  </h3>
                  <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-[#FFFDF7]">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                          <th className="py-3 px-4">ፈተና</th>
                          <th className="py-3 px-3">ትምህርት</th>
                          <th className="py-3 px-3">ዓመት</th>
                          <th className="py-3 px-3 text-right">ጥሬ ነጥብ</th>
                          <th className="py-3 px-4 text-right">ውጤት /100</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFCFAF]">
                        {submissions.map((sub) => (
                          <tr key={sub.id} className="hover:bg-[#FBF4E2]/60">
                            <td className="py-3 px-4 font-semibold text-[#1F1915]">
                              {sub.examTitle}
                              {sub.teacherNote && (
                                <span className="block text-xs font-normal text-[#5C4E3D]">
                                  {sub.teacherNote}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-xs text-[#0B53A6] font-medium">
                              {getSubjectLabel(sub.subject)}
                            </td>
                            <td className="py-3 px-3 font-mono text-xs tabular-nums text-[#5C4E3D]">
                              {sub.academicYear}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-[#5C4E3D]">
                              {sub.rawScore}/{sub.totalPoints}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0B53A6]">
                              {sub.scoreOutOf100} /100
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
                </>
              )}
              {/* Official Certificates & Promotion Awards */}
              {certificates.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-[#8B1E1E]">
                    ❖ ይፋዊ የክፍል ዝውውር እና የምስጋና ሰርተፊኬቶች ({certificates.length}) ❖
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="bg-[#FFFDF7] border-2 border-[#C9973E]/60 rounded-lg p-5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-bold text-[#8B1E1E] tabular-nums">
                              {cert.certificateCode}
                            </span>
                            <span className="font-mono text-[#5C4E3D] tabular-nums">
                              {cert.academicYear}
                            </span>
                          </div>
                          <h4 className="text-base font-bold text-[#0B53A6]">
                            {cert.rankLabel || 'የክፍል ዝውውር ምስክር ወረቀት'}
                          </h4>
                          <p className="text-xs text-[#3D3329]">
                            ከ<strong>{CLASS_LEVEL_LABELS[cert.fromClassLevel]}</strong> → ወደ{' '}
                            <strong>
                              {cert.toClassLevel === 'graduated'
                                ? 'የራብዓይ ክፍል ተመራቂ (ምረቃ)'
                                : CLASS_LEVEL_LABELS[cert.toClassLevel]}
                            </strong>
                          </p>
                          <p className="text-xs text-[#5C4E3D]">
                            አማካይ ውጤት፡ <span className="font-mono tabular-nums">{cert.averageScore}/100</span> · የተሰጠበት ቀን፡{' '}
                            {formatIsoToEthiopianAm(cert.issuedDate)}
                          </p>
                          {cert.remarks && (
                            <p className="text-xs text-[#4A3E31] bg-[#FBF4E2] border border-[#DFCFAF] rounded p-2.5">
                              {cert.remarks}
                            </p>
                          )}
                        </div>
                        <div className="pt-2 border-t border-[#DFCFAF] flex justify-end">
                          <button
                            type="button"
                            disabled={downloadingCertId === cert.id}
                            onClick={() => {
                              setDownloadingCertId(cert.id);
                              void downloadCertificatePdf(cert)
                                .catch((err) =>
                                  setErrorMsg(
                                    err instanceof Error
                                      ? err.message
                                      : 'ሰርተፊኬቱን ማውረድ አልተቻለም።'
                                  )
                                )
                                .finally(() => setDownloadingCertId(null));
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {downloadingCertId === cert.id
                                ? 'በመዘጋጀት ላይ...'
                                : 'ሰርተፊኬት አውርድ (PDF)'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* =================================================================
              TAB 2B: ORAL EXAMS, MEMORIZATION & HOMEWORK ASSIGNMENTS
             ================================================================= */}
          {activeTab === 'assignments' && studentSession && (
            <StudentAssignmentsPanel
              studentSession={studentSession}
              assignments={assignments}
              submissions={assignmentSubmissions}
            />
          )}

          {/* =================================================================
              TAB 4: MEMBER MONTHLY DUES & DIGITAL RECEIPTS
             ================================================================= */}
          {activeTab === 'contributions' && (
            <StudentContributionsPanel
              studentSession={studentSession}
              contributions={contributions}
              paymentSubmissions={paymentSubmissions}
              monthlyDuesConfig={monthlyDuesConfig}
              paymentAlerts={personalAlerts.filter(
                (a) =>
                  a.alertType === 'payment_approved' ||
                  a.alertType === 'payment_rejected' ||
                  a.alertType === 'monthly_due_reminder'
              )}
            />
          )}

          {/* =================================================================
              TAB 5: SPIRITUAL Q&A DESK & KNOWLEDGE BASE
             ================================================================= */}
          {activeTab === 'spiritual_qa' && studentSession && (
            <StudentSpiritualQaPanel
              studentSession={studentSession}
              myQuestions={myQuestions}
              faqQuestions={faqQuestions}
            />
          )}

          {activeTab === 'student_chat' && studentSession && (
            <StudentChatPanel
              studentSession={studentSession}
              studentDirectory={studentDirectory}
              groupRoomsProp={chatGroupRooms}
              directRoomsProp={chatDirectRooms}
              chatReadMap={chatReadMap}
              onMarkRoomRead={onMarkChatRoomRead}
            />
          )}

          {/* =================================================================
              TAB 6: STUDENT SELF-SERVICE PROFILE, SLIP PDF & PASSWORD CHANGE
             ================================================================= */}
          {activeTab === 'my_profile' && studentSession && (
            <StudentProfilePanel
              studentAccount={studentAccount}
              studentSession={studentSession}
            />
          )}

          {activeTab === 'delegate' && isActiveDelegate && studentSession && studentDelegate && (
            <StudentDelegateWorkspace
              studentSession={studentSession}
              delegate={studentDelegate}
            />
          )}

          {/* =================================================================
              TAB 3: DEDICATED ATTENDANCE HEATMAP & SESSION LOG
             ================================================================= */}
          {activeTab === 'my_attendance' && (
            <div className="space-y-6">
              <StudentAttendanceHeatmap
                attendanceRecords={attendanceRecords}
                studentName={activeStudentName}
              />

              {studentSession && (
                <StudentAbsenceExcusePanel
                  studentSession={studentSession}
                  requests={absenceRequests}
                />
              )}

              {attendanceRecords.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0B53A6]">
                      ሳምንታዊ የመርሐግብር ተገኝነት ዝርዝር ({attendanceRecords.length})
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-[#5C4E3D]">
                      <span title="ተገኝቷል" aria-label="ተገኝቷል" className="font-bold text-emerald-700">✓</span>:{' '}
                      <strong className="text-emerald-700">
                        {
                          attendanceRecords.filter(
                            (a) => a.status === 'present' || a.status === 'late'
                          ).length
                        }
                      </strong>
                      /{attendanceRecords.length}
                    </span>
                  </div>
                  <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-[#FFFDF7]">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                          <th className="py-2.5 px-4">ቀን</th>
                          <th className="py-2.5 px-3">መርሐግብር</th>
                          <th className="py-2.5 px-3">ሁኔታ</th>
                          <th className="py-2.5 px-4">ማስታወሻ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFCFAF]">
                        {attendanceRecords.slice(0, 50).map((att) => {
                          const isPresent = att.status === 'present' || att.status === 'late';
                          const statusLabel = isPresent ? '✓' : '✕';
                          const badgeCls = isPresent
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/35';
                          return (
                            <tr key={att.id} className="hover:bg-[#FBF4E2]/45">
                              <td className="py-2.5 px-4 text-xs text-[#5C4E3D] whitespace-nowrap">
                                {formatIsoToEthiopianAm(att.sessionDate, { includeWeekday: true })}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-[#1F1915]">
                                {att.sessionTitle}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${badgeCls}`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-[#4A3E31]">
                                {att.notes || '—'}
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
        </div>
      )}
    </div>
  );
}
