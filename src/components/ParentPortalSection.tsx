import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  BellRing,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Layers,
  LogOut,
  MessageSquare,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  computeAnnualSummary,
  getGradeStatusLabel,
  getSubjectLabel,
  getSubjectMarkScheme,
  normalizeClassLevel,
  useClassCurricula,
  useSubjectMarkSchemes,
} from '../data/educationCurriculum';
import { UI_COPY } from '../data/translations';
import {
  fetchParentAccountByUid,
  fetchParentChildFullData,
  linkChildToParentAccount,
  loginParentWithCredentials,
  markParentCommentRead,
  markStudentAlertRead,
  registerParentAccount,
  subscribeParentCommentsForStudent,
  toParentSession,
  verifyRegistrationAccessCode,
} from '../services/firestoreService';
import {
  AnnualSubjectKey,
  AttendanceStatus,
  CertificateType,
  ClassLevelKey,
  MonthlyDuesConfig,
  PageRoute,
  ParentAccount,
  ParentChildFullData,
  ParentComment,
  ParentCommentCategory,
  ParentRelationship,
  ParentSession,
  ResultVisibilityConfig,
} from '../types';
import {
  computeMonthlyPaymentReminderStatus,
  formatEthiopianDateAm,
  getEthiopianDateFromJsDate,
} from '../utils/ethiopianCalendar';
import {
  downloadCertificatePdf,
  downloadContributionReceiptPdf,
  downloadStudentReportCardPdf,
} from '../utils/pdfGenerator';
import {
  formatResultReleaseRemainingAm,
  isAnnualResultCompletedOutOf100,
  isResultVisibilityWindowOpen,
  validateAndNormalizeUsername,
} from '../utils/validation';

const PARENT_SESSION_STORAGE_KEY = 'dtkm_parent_uid';

const RELATIONSHIP_LABELS: Record<ParentRelationship, string> = {
  father: 'አባት',
  mother: 'እናት',
  guardian: 'አሳዳጊ',
  other: 'ሌላ ቤተሰብ',
};

const COMMENT_CATEGORY_LABELS: Record<ParentCommentCategory, string> = {
  academic: 'የትምህርት ሁኔታ',
  behavior: 'ሥነ-ምግባር እና ተሳትፎ',
  attendance: 'ተገኝነት / መቅረት',
  spiritual: 'መንፈሳዊ ዕድገት',
  general: 'አጠቃላይ መልእክት',
};

const CERT_TYPE_LABELS: Record<CertificateType, string> = {
  promotion: 'የክፍል ማለፊያ የምስክር ወረቀት',
  completion: 'የትምህርት ማጠናቀቂያ የምስክር ወረቀት',
  excellence: 'የላቀ ውጤት ሽልማት',
  service: 'የአገልግሎት ምስጋና የምስክር ወረቀት',
};

const ATTENDANCE_STATUS_LABEL: Record<
  AttendanceStatus,
  { text: string; labelAm: string; colorClass: string }
> = {
  present: { text: '✓', labelAm: 'ተገኝቷል', colorClass: 'text-emerald-800 font-bold' },
  late: { text: '✓', labelAm: 'ዘግይቶ ተገኝቷል', colorClass: 'text-emerald-800 font-bold' },
  excused: { text: '✕', labelAm: 'በፈቃድ ቀርቷል', colorClass: 'text-amber-800 font-bold' },
  absent: { text: '✕', labelAm: 'ቀርቷል', colorClass: 'text-[#8B1E1E] font-bold' },
};

import {
  formatDateTimeToEthiopianAm,
  formatIsoToEthiopianAm,
} from '../utils/ethiopianCalendar';

const CLASS_STAGE_ORDER: ClassLevelKey[] = ['kedamay', 'kaelay', 'salsay', 'rabay'];

type ParentPortalTab = 'overview' | 'comments' | 'attendance' | 'academics' | 'payments';

function formatDateTimeAm(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return 'ገና አልገቡም';
  return formatDateTimeToEthiopianAm(ms, { emptyLabel: 'ገና አልገቡም' });
}

function formatDurationAm(totalSeconds?: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  if (sec === 0) return '0 ሰዓት 0 ደቂቃ';
  if (sec < 60) return `0 ሰዓት 0 ደቂቃ (${sec} ሰከንድ)`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  return `${hours} ሰዓት ${mins} ደቂቃ`;
}

function formatFirestoreTs(ts: unknown): string {
  return formatDateTimeToEthiopianAm(ts, { emptyLabel: 'አዲስ' });
}

interface ParentPortalSectionProps {
  onNavigate: (page: PageRoute) => void;
  resultVisibility?: ResultVisibilityConfig | null;
  monthlyDuesConfig?: MonthlyDuesConfig | null;
}

export function ParentPortalSection({
  onNavigate,
  resultVisibility = null,
  monthlyDuesConfig = null,
}: ParentPortalSectionProps) {
  const curricula = useClassCurricula();
  void curricula;
  const markSchemes = useSubjectMarkSchemes();

  // Auth / Session state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [parentAccount, setParentAccount] = useState<ParentAccount | null>(null);
  const [parentSession, setParentSession] = useState<ParentSession | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);

  // Login inputs
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Signup inputs (2-Step: Admin Access Code -> Dossier + Username)
  const [signupStep, setSignupStep] = useState<1 | 2>(1);
  const [signupAccessCode, setSignupAccessCode] = useState('');
  const [verifyingSignupCode, setVerifyingSignupCode] = useState(false);
  const [verifiedSignupCodeInfo, setVerifiedSignupCodeInfo] = useState<{
    codeId: string;
    label: string;
  } | null>(null);
  const [signupUsername, setSignupUsername] = useState('');
  const [signupFullName, setSignupFullName] = useState('');
  const [signupRelationship, setSignupRelationship] = useState<ParentRelationship>('father');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [signupChildPhone, setSignupChildPhone] = useState('');
  const [signupChildPin, setSignupChildPin] = useState('');

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginSuccessBanner, setLoginSuccessBanner] = useState<string | null>(null);

  // Active child + loaded child data
  const [selectedChildUid, setSelectedChildUid] = useState<string>('');
  const [childSummaryMap, setChildSummaryMap] = useState<
    Record<string, { fullName: string; classLevel: ClassLevelKey }>
  >({});
  const [childData, setChildData] = useState<ParentChildFullData | null>(null);
  const [liveComments, setLiveComments] = useState<ParentComment[]>([]);
  const [loadingChild, setLoadingChild] = useState(false);
  const [childError, setChildError] = useState<string | null>(null);

  // Link additional child inline form
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkPhone, setLinkPhone] = useState('');
  const [linkPin, setLinkPin] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Navigation & actions
  const [activeTab, setActiveTab] = useState<ParentPortalTab>('overview');
  const [markingCommentId, setMarkingCommentId] = useState<string | null>(null);
  const [markingAlertId, setMarkingAlertId] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);

  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });
  const osNotifSentRef = useRef<string>('');

  const loadChildDetails = useCallback(async (studentUid: string) => {
    if (!studentUid) return;
    setLoadingChild(true);
    setChildError(null);
    try {
      const data = await fetchParentChildFullData(studentUid);
      setChildData(data);
      setLiveComments(data.parentComments);
      setChildSummaryMap((prev) => ({
        ...prev,
        [studentUid]: {
          fullName: data.studentAccount.fullName,
          classLevel: normalizeClassLevel(data.studentAccount.ageGroup),
        },
      }));
    } catch (err) {
      setChildError(
        err instanceof Error ? err.message : 'የልጅዎን መረጃ መጫን አልተቻለም።'
      );
    } finally {
      setLoadingChild(false);
    }
  }, []);

  // Hydrate persisted parent session
  useEffect(() => {
    let cancelled = false;
    const savedUid = window.localStorage.getItem(PARENT_SESSION_STORAGE_KEY);
    if (!savedUid) {
      setRestoringSession(false);
      return;
    }
    fetchParentAccountByUid(savedUid)
      .then((acc) => {
        if (cancelled) return;
        if (acc && acc.status === 'active') {
          const sess = toParentSession(acc);
          setParentAccount(acc);
          setParentSession(sess);
          const firstChild = sess.linkedStudentUids[0] || '';
          setSelectedChildUid(firstChild);
        } else {
          window.localStorage.removeItem(PARENT_SESSION_STORAGE_KEY);
        }
      })
      .catch(() => {
        // Keep silent if offline; user can still log in
      })
      .finally(() => {
        if (!cancelled) setRestoringSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load selected child data whenever selectedChildUid changes
  useEffect(() => {
    if (!parentSession || !selectedChildUid) {
      setChildData(null);
      setLiveComments([]);
      return;
    }
    void loadChildDetails(selectedChildUid);
  }, [parentSession, selectedChildUid, loadChildDetails]);

  // Real-time subscription to Admin & Teacher comments for the selected child
  useEffect(() => {
    if (!parentSession || !selectedChildUid) return;
    const unsub = subscribeParentCommentsForStudent(
      selectedChildUid,
      (items) => {
        setLiveComments(items);
      },
      () => {}
    );
    return () => unsub();
  }, [parentSession, selectedChildUid]);

  const handleParentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);
    setLoginSuccessBanner(null);
    setAuthBusy(true);
    try {
      const acc = await loginParentWithCredentials(loginPhone, loginPassword);
      const sess = toParentSession(acc);
      window.localStorage.setItem(PARENT_SESSION_STORAGE_KEY, acc.id);
      setParentAccount(acc);
      setParentSession(sess);
      setSelectedChildUid(sess.linkedStudentUids[0] || '');
      setLoginPassword('');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'መግባት አልተቻለም። የተጠቃሚ ስምዎን ወይም ስልክ ቁጥርዎንና የይለፍ ቃልዎን ያረጋግጡ።'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyParentCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingSignupCode) return;
    setAuthError(null);
    setVerifyingSignupCode(true);
    try {
      const info = await verifyRegistrationAccessCode(signupAccessCode, 'parent');
      setVerifiedSignupCodeInfo({
        codeId: info.codeId,
        label: info.label,
      });
      setSignupStep(2);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'ያስገቡት የወላጅ መመዝገቢያ ኮድ ትክክል አይደለም። ከዋና አስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።'
      );
    } finally {
      setVerifyingSignupCode(false);
    }
  };

  const handleParentSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthError(null);

    try {
      validateAndNormalizeUsername(signupUsername);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'እባክዎ ትክክለኛ የተጠቃሚ ስም (Username) ያስገቡ።'
      );
      return;
    }

    setAuthBusy(true);
    try {
      const { parent } = await registerParentAccount({
        accessCode: signupAccessCode,
        username: signupUsername,
        fullName: signupFullName,
        relationship: signupRelationship,
        phone: signupPhone,
        email: signupEmail,
        password: signupPassword,
        childPhone: signupChildPhone,
        childPin: signupChildPin,
      });
      setLoginPhone(parent.username || parent.phone);
      setLoginPassword('');
      setSignupStep(1);
      setSignupAccessCode('');
      setVerifiedSignupCodeInfo(null);
      setSignupUsername('');
      setSignupPassword('');
      setSignupChildPin('');
      setAuthMode('login');
      setLoginSuccessBanner(
        `የወላጅ ምዝገባዎ በተሳካ ሁኔታ ተጠናቅቋል! አሁን በተጠቃሚ ስምዎ (${
          parent.username || parent.phone
        }) እና በይለፍ ቃልዎ ይግቡ።`
      );
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'ምዝገባውን ማጠናቀቅ አልተቻለም። እባክዎ መረጃዎን አረጋግጠው ይሞክሩ።'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLinkAnotherChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentAccount || linkBusy) return;
    setLinkFeedback(null);
    setLinkBusy(true);
    try {
      const { parent, child } = await linkChildToParentAccount({
        parentUid: parentAccount.id,
        childPhone: linkPhone,
        childPin: linkPin,
      });
      const sess = toParentSession(parent);
      setParentAccount(parent);
      setParentSession(sess);
      setChildSummaryMap((prev) => ({
        ...prev,
        [child.id]: {
          fullName: child.fullName,
          classLevel: normalizeClassLevel(child.ageGroup),
        },
      }));
      setSelectedChildUid(child.id);
      setLinkPhone('');
      setLinkPin('');
      setLinkFeedback({
        type: 'ok',
        text: `${child.fullName} ከወላጅ መለያዎ ጋር በተሳካ ሁኔታ ተያይዟል።`,
      });
    } catch (err) {
      setLinkFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ተማሪውን ማያያዝ አልተቻለም።',
      });
    } finally {
      setLinkBusy(false);
    }
  };

  const handleSignOut = () => {
    window.localStorage.removeItem(PARENT_SESSION_STORAGE_KEY);
    setParentAccount(null);
    setParentSession(null);
    setSelectedChildUid('');
    setChildData(null);
    setLiveComments([]);
    setAuthError(null);
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserNotifPermission(perm);
    } catch {
      // Ignore permission dialog errors
    }
  };

  // Derived child computations
  const studentAcc = childData?.studentAccount || null;
  const studentClassLevel = studentAcc ? normalizeClassLevel(studentAcc.ageGroup) : 'kedamay';
  const studentStageIdx = CLASS_STAGE_ORDER.indexOf(studentClassLevel);

  const attendanceStats = useMemo(() => {
    if (!childData) return { total: 0, present: 0, late: 0, excused: 0, absent: 0, ratePercent: 0 };
    const total = childData.attendance.length;
    const present = childData.attendance.filter((a) => a.status === 'present').length;
    const late = childData.attendance.filter((a) => a.status === 'late').length;
    const excused = childData.attendance.filter((a) => a.status === 'excused').length;
    const absent = childData.attendance.filter((a) => a.status === 'absent').length;
    const ratePercent = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { total, present, late, excused, absent, ratePercent };
  }, [childData]);

  const nowMs = Date.now();
  const isResultWindowOpen = isResultVisibilityWindowOpen(resultVisibility, nowMs);
  const visibleAnnualResults = useMemo(() => {
    if (!childData || !isResultWindowOpen) return [];
    const require100 = resultVisibility?.requireCompleteOutOf100 !== false;
    if (!require100) return childData.annualResults;
    return childData.annualResults.filter((r) => isAnnualResultCompletedOutOf100(r, curricula));
  }, [childData, isResultWindowOpen, resultVisibility, curricula]);

  const paymentReminder = useMemo(() => {
    if (!childData) return null;
    return computeMonthlyPaymentReminderStatus({
      contributions: childData.contributions,
      paymentSubmissions: childData.paymentSubmissions,
      config: monthlyDuesConfig,
    });
  }, [childData, monthlyDuesConfig]);

  const unreadCommentsCount = useMemo(
    () => liveComments.filter((c) => !c.isReadByParent).length,
    [liveComments]
  );

  const unreadAlertsCount = useMemo(
    () => (childData?.studentAlerts || []).filter((a) => !a.isRead).length,
    [childData]
  );

  const totalContributedEtb = useMemo(
    () => (childData?.contributions || []).reduce((s, c) => s + (c.amountEtb || 0), 0),
    [childData]
  );

  // Trigger optional OS notification when permission is already granted & 5-day reminder / unread comment is active
  useEffect(() => {
    if (
      browserNotifPermission !== 'granted' ||
      !studentAcc ||
      !paymentReminder ||
      typeof window === 'undefined' ||
      !('Notification' in window)
    ) {
      return;
    }
    const key = `${studentAcc.id}_${paymentReminder.targetEthYear}_${paymentReminder.targetEthMonth}_${paymentReminder.urgency}_${unreadCommentsCount}`;
    if (osNotifSentRef.current === key) return;

    if (paymentReminder.shouldNotifyAdvance) {
      osNotifSentRef.current = key;
      try {
        new window.Notification(
          `የ${paymentReminder.targetMonthName} ወርሃዊ ክፍያ ማሳሰቢያ`,
          {
            body:
              paymentReminder.daysUntilDue > 0
                ? `ለ${studentAcc.fullName} ወርሃዊ መዋጮ (${paymentReminder.monthlyAmountEtb} ብር) ${paymentReminder.daysUntilDue} ቀን ቀርቶታል።`
                : `ለ${studentAcc.fullName} የ${paymentReminder.targetMonthLabelAm} ወርሃዊ ክፍያ ደርሷል።`,
          }
        );
      } catch {
        // Ignore OS notification failures
      }
    } else if (unreadCommentsCount > 0) {
      osNotifSentRef.current = key;
      try {
        new window.Notification(`ከመምህር/አስተዳዳሪ አዲስ አስተያየት (${unreadCommentsCount})`, {
          body: `ስለ ${studentAcc.fullName} የተላከ አዲስ አስተያየት በወላጅ መከታተያ ውስጥ አለ።`,
        });
      } catch {
        // Ignore OS notification failures
      }
    }
  }, [browserNotifPermission, studentAcc, paymentReminder, unreadCommentsCount]);

  if (restoringSession) {
    return (
      <div className="p-10 bg-[#FFFDF7] text-center space-y-2">
        <p className="text-sm font-bold text-[#143A6B]">የወላጅ መለያ በመክፈት ላይ...</p>
        <p className="text-xs text-[#5C4E3D]">እባክዎ ጥቂት ሰከንዶች ይጠብቁ።</p>
      </div>
    );
  }

  // =========================================================================
  // AUTH GATE: PARENT SIGNUP & LOGIN
  // =========================================================================
  if (!parentSession) {
    const todayEthAm = formatEthiopianDateAm(getEthiopianDateFromJsDate(new Date()));
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF]">
        {/* Left Informational Guide */}
        <div className="lg:col-span-5 bg-[#FBF4E2]/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ የወላጅ እና አሳዳጊ መከታተያ ፖርታል ❖
            </p>
            <h1 className="text-2xl font-bold text-[#143A6B] leading-snug">
              የልጅዎን የሰንበት ት/ቤት ዕድገት በቅርበት ይከታተሉ
            </h1>
            <p className="text-sm text-[#4A3E31] leading-relaxed">
              ወላጆች ወይም አሳዳጊዎች በራሳቸው ስልክ ቁጥርና የይለፍ ቃል በመመዝገብ የልጃቸውን ደረጃ፣ ሙሉ የትምህርት እና የተገኝነት መረጃ፣ የአስተዳዳሪ እና የመምህር አስተያየቶችን እንዲሁም የወርሃዊ ክፍያ የ5 ቀን ቅድመ-ማሳሰቢያ ማግኘት ይችላሉ።
            </p>

            <ul className="space-y-2.5 text-xs sm:text-sm text-[#2C241E] border-t border-[#DFCFAF] pt-4">
              <li className="flex items-start gap-2">
                <Layers className="w-4 h-4 text-[#143A6B] shrink-0 mt-0.5" />
                <span>ልጅዎ የትኛው የትምህርት ደረጃ (ቀዳማይ፣ ካዕላይ፣ ሳልሣይ፣ ራብዓይ) ላይ እንዳለ ይመልከቱ</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageSquare className="w-4 h-4 text-[#8B1E1E] shrink-0 mt-0.5" />
                <span>ከዋና አስተዳዳሪ እና ከክፍል መምህራን ስለ ልጅዎ የሚላኩ አስተያየቶችን በቀጥታ ያንብቡ</span>
              </li>
              <li className="flex items-start gap-2">
                <BellRing className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>ወርሃዊ ክፍያ ከመድረሱ ከ5 ቀን በፊት አስቀድሞ ማሳሰቢያ ይደርስዎታል</span>
              </li>
              <li className="flex items-start gap-2">
                <Activity className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>ተገኝነት፣ ፈተናዎች፣ የቤት ሥራ፣ ዓመታዊ ውጤት እና የድረ-ገጽ የጥናት ሰዓት</span>
              </li>
            </ul>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-2 text-xs text-[#52473A]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#143A6B]">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>ደህንነቱ የተጠበቀ መከታተያ</span>
              </span>
              <span className="font-mono text-[11px] text-[#8B1E1E]">{todayEthAm}</span>
            </div>
            <p className="leading-relaxed">
              በምዝገባ ወቅት የልጅዎን የተመዘገበ ስልክ ቁጥርና PIN አንድ ጊዜ ብቻ በማረጋገጥ አንድ ወይም ከዚያ በላይ ልጆችን ከመለያዎ ጋር ማያያዝ ይችላሉ።
            </p>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="text-[#143A6B] font-semibold hover:underline inline-flex items-center gap-1 pt-1 cursor-pointer"
            >
              <span>አዲስ ተማሪ ለማስመዝገብ እዚህ ይጫኑ</span>
            </button>
          </div>
        </div>

        {/* Right Form: Login / Signup Switcher */}
        <div className="lg:col-span-7 bg-[#FFFDF7] p-6 sm:p-8 flex items-center">
          <div className="w-full max-w-lg mx-auto space-y-5">
            {/* Segmented Tabs */}
            <div
              role="tablist"
              aria-label="የወላጅ መግቢያ እና ምዝገባ"
              className="grid grid-cols-2 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-[#143A6B] text-white shadow-xs'
                    : 'text-[#52473A] hover:text-[#1A1612]'
                }`}
              >
                የወላጅ መግቢያ (Login)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError(null);
                  setLoginSuccessBanner(null);
                }}
                className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                  authMode === 'signup'
                    ? 'bg-[#8B1E1E] text-white shadow-xs'
                    : 'text-[#52473A] hover:text-[#1A1612]'
                }`}
              >
                አዲስ የወላጅ ምዝገባ (Sign Up)
              </button>
            </div>

            {loginSuccessBanner && authMode === 'login' && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-md text-xs sm:text-sm text-emerald-900 font-medium flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{loginSuccessBanner}</span>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="p-3 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md text-xs sm:text-sm text-[#8B1E1E] font-medium"
              >
                {authError}
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleParentLogin} className="space-y-4">
                <div className="border-b border-[#DFCFAF] pb-3">
                  <h2 className="text-xl font-bold text-[#143A6B] inline-flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-[#8B1E1E]" />
                    <span>በወላጅ መለያ ይግቡ</span>
                  </h2>
                  <p className="text-xs text-[#5C4E3D] mt-0.5">
                    ቀደም ብለው የተመዘገቡበትን የተጠቃሚ ስምዎን (Username) ወይም የወላጅ ስልክ ቁጥር እና የይለፍ ቃል ያስገቡ።
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="parent-login-phone"
                    className="block text-xs font-semibold text-[#2C241E]"
                  >
                    የተጠቃሚ ስም (Username) ወይም የወላጅ ስልክ ቁጥር *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="parent-login-phone"
                      type="text"
                      required
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value)}
                      placeholder="abebe_parent ወይም 0911223344"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="parent-login-pw"
                    className="block text-xs font-semibold text-[#2C241E]"
                  >
                    የወላጅ የይለፍ ቃል *
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="parent-login-pw"
                      type={showLoginPw ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label={showLoginPw ? 'ደብቅ' : 'አሳይ'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C4E3D] cursor-pointer"
                    >
                      {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authBusy ? 'በማረጋገጥ ላይ...' : 'ወደ የወላጅ መከታተያ ግባ'}
                </button>

                <p className="text-center text-xs text-[#5C4E3D]">
                  ገና የወላጅ መለያ የለዎትም?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError(null);
                      setLoginSuccessBanner(null);
                    }}
                    className="text-[#8B1E1E] font-bold hover:underline cursor-pointer"
                  >
                    በአስተዳዳሪ ኮድ የወላጅ ምዝገባ ይጀምሩ
                  </button>
                </p>
              </form>
            ) : signupStep === 1 ? (
              <form onSubmit={handleVerifyParentCode} className="space-y-4">
                <div className="border-b border-[#DFCFAF] pb-3">
                  <h2 className="text-xl font-bold text-[#8B1E1E] inline-flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5" />
                    <span>ደረጃ 1 ከ 2 — የወላጅ መመዝገቢያ ኮድ</span>
                  </h2>
                  <p className="text-xs text-[#5C4E3D] mt-0.5 leading-relaxed">
                    ያለ SMS ወጪ በነጻ ለመመዝገብ ከዋና አስተዳዳሪ የተሰጠዎትን የወላጅ መመዝገቢያ ኮድ ያስገቡ።
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#2C241E]">
                    ከአስተዳዳሪ የተሰጠ የወላጅ መመዝገቢያ ኮድ *
                  </label>
                  <input
                    type="text"
                    required
                    value={signupAccessCode}
                    onChange={(e) => setSignupAccessCode(e.target.value.toUpperCase())}
                    placeholder="ለምሳሌ፡ PAR-2026-ABCD"
                    className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={verifyingSignupCode}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#701616] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {verifyingSignupCode
                    ? 'ኮዱን በማረጋገጥ ላይ...'
                    : 'ኮዱን አረጋግጥና ወደ ምዝገባ ቀጥል →'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleParentSignup} className="space-y-4">
                <div className="border-b border-[#DFCFAF] pb-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 text-xs">
                    <span className="font-bold text-emerald-800 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        ደረጃ 2 ከ 2 — ኮድ ({verifiedSignupCodeInfo?.label || 'ወላጅ'}) ተረጋግጧል
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSignupStep(1);
                        setAuthError(null);
                      }}
                      className="text-[#143A6B] font-bold hover:underline cursor-pointer"
                    >
                      ኮድ ቀይር
                    </button>
                  </div>
                  <h2 className="text-xl font-bold text-[#8B1E1E] inline-flex items-center gap-2">
                    <UserPlus className="w-5 h-5" />
                    <span>አዲስ የወላጅ / አሳዳጊ መለያ ይፍጠሩ</span>
                  </h2>
                  <p className="text-xs text-[#5C4E3D] mt-0.5">
                    መጀመሪያ የእርስዎን መረጃ እና የተጠቃሚ ስም (Username) ያስገቡ፤ ከዚያም ከልጅዎ የተማሪ መለያ ጋር ያያይዙ።
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      የወላጅ / አሳዳጊ ሙሉ ስም *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={signupFullName}
                      onChange={(e) => setSignupFullName(e.target.value)}
                      placeholder="ለምሳሌ፡ አቶ አበበ ተስፋዬ"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      የመግቢያ የተጠቃሚ ስም (Username) *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={32}
                      value={signupUsername}
                      onChange={(e) => setSignupUsername(e.target.value.replace(/\s+/g, ''))}
                      placeholder="abebe_parent"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      ዝምድና *
                    </label>
                    <select
                      value={signupRelationship}
                      onChange={(e) =>
                        setSignupRelationship(e.target.value as ParentRelationship)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                    >
                      <option value="father">አባት</option>
                      <option value="mother">እናት</option>
                      <option value="guardian">አሳዳጊ</option>
                      <option value="other">ሌላ ቤተሰብ</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      የወላጅ ስልክ ቁጥር *
                    </label>
                    <input
                      type="tel"
                      required
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value)}
                      placeholder="0911223344"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      ኢሜይል (አማራጭ)
                    </label>
                    <input
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="parent@example.com"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#2C241E] mb-1">
                      የይለፍ ቃል ይፍጠሩ (ቢያንስ 4) *
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPw ? 'text' : 'password'}
                        required
                        minLength={4}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="••••"
                        className="w-full px-3 pr-9 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPw((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C4E3D] cursor-pointer"
                      >
                        {showSignupPw ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Child Link Verification Block */}
                <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-3.5 space-y-3">
                  <p className="text-xs font-bold text-[#143A6B]">
                    ❖ የልጅዎን የተማሪ መለያ ማረጋገጫ (ለማያያዝ)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                        የልጅዎ የተጠቃሚ ስም (Username) ወይም ስልክ ቁጥር *
                      </label>
                      <input
                        type="text"
                        required
                        value={signupChildPhone}
                        onChange={(e) => setSignupChildPhone(e.target.value)}
                        placeholder="solomon_12 ወይም 09..."
                        className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                        የልጅዎ የይለፍ ቃል (PIN) *
                      </label>
                      <input
                        type="password"
                        required
                        value={signupChildPin}
                        onChange={(e) => setSignupChildPin(e.target.value)}
                        placeholder="••••"
                        className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 px-4 text-sm font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#701616] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authBusy ? 'በመመዝገብ ላይ...' : 'ምዝገባውን አጠናቅቅና ወደ መግቢያ ሂድ'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED PARENT DASHBOARD
  // =========================================================================
  const linkedUids = parentSession.linkedStudentUids;

  return (
    <div className="p-4 sm:p-7 bg-[#FFFDF7] space-y-6">
      {/* Top Parent Session Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#DFCFAF] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ የወላጅ / የአሳዳጊ መከታተያ · ንባብ ብቻ (Read-Only) ❖
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#143A6B]">
            ሰላም፣ {parentSession.fullName}{' '}
            <span className="text-sm font-semibold text-[#5C4E3D]">
              ({RELATIONSHIP_LABELS[parentSession.relationship]})
            </span>
          </h1>
          <p className="text-xs text-[#52473A] font-mono tabular-nums">
            የወላጅ ስልክ፡ {parentSession.phone} · የተያያዙ ልጆች፡ {linkedUids.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {browserNotifPermission !== 'unsupported' &&
            browserNotifPermission !== 'granted' && (
              <button
                type="button"
                onClick={() => void handleEnableBrowserNotifications()}
                className="px-3 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#C9973E] text-[#8B1E1E] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>የስልክ/ኮምፒውተር ማሳወቂያ ክፈት</span>
              </button>
            )}

          <button
            type="button"
            onClick={() => setLinkOpen((v) => !v)}
            className="px-3 py-2 text-xs font-semibold bg-[#FAF7F0] border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ሌላ ልጅ አያይዝ</span>
          </button>

          {selectedChildUid && (
            <button
              type="button"
              disabled={loadingChild}
              onClick={() => void loadChildDetails(selectedChildUid)}
              className="px-3 py-2 text-xs font-semibold bg-white border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#FAF7F0] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingChild ? 'animate-spin' : ''}`} />
              <span>አድስ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>አትም</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="px-3 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] text-[#8B1E1E] rounded-md hover:bg-[#FDF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ውጣ</span>
          </button>
        </div>
      </div>

      {/* Inline Link Additional Child Form */}
      {linkOpen && (
        <form
          onSubmit={handleLinkAnotherChild}
          className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#143A6B] inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#8B1E1E]" />
              <span>ተጨማሪ ልጅ ከወላጅ መለያዎ ጋር ያያይዙ</span>
            </h3>
            <button
              type="button"
              onClick={() => setLinkOpen(false)}
              className="text-xs text-[#5C4E3D] hover:underline cursor-pointer"
            >
              ዝጋ
            </button>
          </div>
          {linkFeedback && (
            <div
              className={`p-2.5 rounded text-xs font-medium border ${
                linkFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-[#FDF2F2] border-[#8B1E1E]/35 text-[#8B1E1E]'
              }`}
            >
              {linkFeedback.text}
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                የተማሪው የተጠቃሚ ስም (Username) ወይም ስልክ ቁጥር *
              </label>
              <input
                type="text"
                required
                value={linkPhone}
                onChange={(e) => setLinkPhone(e.target.value)}
                placeholder="solomon_12 ወይም 09..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-md font-mono"
              />
            </div>
            <div className="flex-1 min-w-[140px]">
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                የተማሪው PIN *
              </label>
              <input
                type="password"
                required
                value={linkPin}
                onChange={(e) => setLinkPin(e.target.value)}
                placeholder="••••"
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={linkBusy}
              className="px-4 py-2 text-xs font-bold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] disabled:opacity-60 cursor-pointer"
            >
              {linkBusy ? 'በማያያዝ ላይ...' : 'አያይዝ'}
            </button>
          </div>
        </form>
      )}

      {/* Multi-Child Selector Strip */}
      {linkedUids.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#DFCFAF] pb-4 print:hidden">
          <span className="text-xs font-semibold text-[#5C4E3D]">ልጅ ይምረጡ፦</span>
          {linkedUids.map((uid, idx) => {
            const meta = childSummaryMap[uid];
            const isSelected = selectedChildUid === uid;
            const phoneDisplay = uid.replace(/^stu_/, '+');
            return (
              <button
                key={uid}
                type="button"
                onClick={() => setSelectedChildUid(uid)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#143A6B] text-white border-[#143A6B]'
                    : 'bg-[#FAF7F0] text-[#1F1915] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                }`}
              >
                {meta
                  ? `${meta.fullName} (${CLASS_LEVEL_LABELS[meta.classLevel].split(' ')[0]})`
                  : `ተማሪ ${idx + 1} (${phoneDisplay})`}
              </button>
            );
          })}
        </div>
      )}

      {childError && (
        <div className="border border-[#8B1E1E]/40 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg p-4 text-xs sm:text-sm">
          {childError}
        </div>
      )}

      {loadingChild && !childData && (
        <div className="p-8 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg text-center text-sm text-[#5C4E3D]">
          የልጅዎን ሙሉ መረጃ በመጫን ላይ...
        </div>
      )}

      {childData && studentAcc && (
        <div className="space-y-6">
          {/* 5-DAY ADVANCE MONTHLY PAYMENT REMINDER BANNER */}
          {paymentReminder && (
            <div
              className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                paymentReminder.urgency === 'paid'
                  ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                  : paymentReminder.urgency === 'pending_review'
                  ? 'bg-amber-50/70 border-amber-300 text-amber-950'
                  : paymentReminder.shouldNotifyAdvance
                  ? 'bg-[#FDF2F2] border-[#8B1E1E]/50 text-[#5C1212]'
                  : 'bg-[#FAF7F0] border-[#DFCFAF] text-[#2C241E]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-bold">
                  {paymentReminder.urgency === 'paid' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : paymentReminder.shouldNotifyAdvance ? (
                    <BellRing className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-[#143A6B] shrink-0" />
                  )}
                  <span>
                    {paymentReminder.urgency === 'paid'
                      ? `የ${paymentReminder.targetMonthLabelAm} ወርሃዊ መዋጮ ተከፍሏል`
                      : paymentReminder.urgency === 'pending_review'
                      ? `የ${paymentReminder.targetMonthLabelAm} ክፍያ ማስረጃ በፋይናንስ ክፍል በመረጋገጥ ላይ ነው`
                      : paymentReminder.urgency === 'overdue'
                      ? `የ${paymentReminder.targetMonthLabelAm} ወርሃዊ ክፍያ ቀን (${paymentReminder.dueDateEthAm}) ከ${Math.abs(
                          paymentReminder.daysUntilDue
                        )} ቀን በፊት አልፏል`
                      : paymentReminder.urgency === 'due_today'
                      ? `ዛሬ (${paymentReminder.dueDateEthAm}) የ${paymentReminder.targetMonthLabelAm} ወርሃዊ ክፍያ መክፈያ ቀን ነው`
                      : paymentReminder.urgency === 'due_soon'
                      ? `የወርሃዊ ክፍያ ቅድመ-ማሳሰቢያ፡ መክፈያ ቀኑ ሊደርስ ${paymentReminder.daysUntilDue} ቀን ብቻ ቀርቶታል`
                      : `የ${paymentReminder.targetMonthLabelAm} ወርሃዊ ክፍያ ቀን፡ ${paymentReminder.dueDateEthAm} (ከ${paymentReminder.daysUntilDue} ቀን በኋላ)`}
                  </span>
                </div>
                <p className="text-xs opacity-90 font-mono tabular-nums">
                  ዛሬ፡ {paymentReminder.todayEthAm} · መክፈያ ቀን፡ {paymentReminder.dueDateEthAm} · ወርሃዊ መዋጮ፡{' '}
                  {paymentReminder.monthlyAmountEtb.toLocaleString()} ብር
                </p>
                {paymentReminder.note && (
                  <p className="text-xs opacity-85">{paymentReminder.note}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#FBF4E2] whitespace-nowrap shrink-0 cursor-pointer print:hidden"
              >
                የክፍያ ዝርዝር ይመልከቱ
              </button>
            </div>
          )}

          {/* Unread Admin / Teacher Comments Immediate Notice */}
          {unreadCommentsCount > 0 && (
            <div className="rounded-lg border border-[#143A6B]/40 bg-[#EFF5FC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-bold text-[#143A6B] inline-flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#8B1E1E]" />
                  <span>
                    ከአስተዳዳሪ ወይም ከመምህር ስለ {studentAcc.fullName} የተላከ {unreadCommentsCount} አዲስ አስተያየት አለ
                  </span>
                </p>
                <p className="text-xs text-[#3D3329]">
                  {liveComments.find((c) => !c.isReadByParent)?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('comments')}
                className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] whitespace-nowrap shrink-0 cursor-pointer"
              >
                አስተያየቶቹን አንብብ
              </button>
            </div>
          )}

          {/* Selected Child Summary Strip */}
          <div className="border border-[#DFCFAF] rounded-lg bg-[#FAF7F0] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-16 h-20 rounded border border-[#C9973E] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                {studentAcc.profile?.photoDataUrl ? (
                  <img
                    src={studentAcc.profile.photoDataUrl}
                    alt={studentAcc.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-7 h-7 text-[#7D6C57]" />
                )}
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-bold text-[#143A6B] truncate">
                    {studentAcc.fullName}
                  </h2>
                  <span
                    className={`text-[11px] font-bold ${
                      studentAcc.status === 'approved'
                        ? 'text-emerald-800'
                        : studentAcc.status === 'rejected'
                        ? 'text-[#8B1E1E]'
                        : 'text-amber-800'
                    }`}
                  >
                    ·{' '}
                    {(UI_COPY.am.register.statusLabels as Record<string, string>)[
                      studentAcc.status
                    ] || (studentAcc.status === 'rejected' ? 'ውድቅ የተደረገ' : studentAcc.status)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#4A3E31]">
                  {studentAcc.baptismalName ? `የክርስትና ስም፡ ${studentAcc.baptismalName} · ` : ''}
                  ደረጃ፡ <strong className="text-[#143A6B]">{CLASS_LEVEL_LABELS[studentClassLevel]}</strong> ·{' '}
                  {studentAcc.studyMode === 'distance'
                    ? 'የርቀት መርሐግብር (Coming Soon)'
                    : 'መደበኛ (ቅዳሜ እና እሑድ)'}
                </p>
                <p className="text-xs text-[#5C4E3D] font-mono tabular-nums">
                  ስልክ፡ {studentAcc.phone} · ክፍል ክፍያ፡{' '}
                  {UI_COPY.am.register.deptOptions[studentAcc.department] || studentAcc.department}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0 text-center">
              <div className="bg-white border border-[#DFCFAF] rounded-md px-3 py-2">
                <span className="block text-[10px] text-[#5C4E3D]">ተገኝነት</span>
                <span className="font-mono text-base font-bold text-[#143A6B] tabular-nums">
                  {attendanceStats.ratePercent}%
                </span>
              </div>
              <div className="bg-white border border-[#DFCFAF] rounded-md px-3 py-2">
                <span className="block text-[10px] text-[#5C4E3D]">አስተያየቶች</span>
                <span className="font-mono text-base font-bold text-[#8B1E1E] tabular-nums">
                  {liveComments.length}
                </span>
              </div>
              <div className="bg-white border border-[#DFCFAF] rounded-md px-3 py-2">
                <span className="block text-[10px] text-[#5C4E3D]">ጠቅላላ መዋጮ</span>
                <span className="font-mono text-base font-bold text-emerald-800 tabular-nums">
                  {totalContributedEtb.toLocaleString()} ብር
                </span>
              </div>
            </div>
          </div>

          {/* Parent Monitoring Section Tabs */}
          <div
            role="tablist"
            aria-label="የልጅ መከታተያ ክፍሎች"
            className="flex flex-wrap items-center gap-1.5 border-b border-[#DFCFAF] pb-3 print:hidden"
          >
            {(
              [
                {
                  id: 'overview',
                  label: 'ደረጃ፣ ሙሉ መረጃ እና እንቅስቃሴ',
                  icon: <Layers className="w-3.5 h-3.5" />,
                },
                {
                  id: 'comments',
                  label: 'የአስተዳዳሪ እና መምህር አስተያየቶች',
                  icon: <MessageSquare className="w-3.5 h-3.5" />,
                  badge: unreadCommentsCount + unreadAlertsCount,
                },
                {
                  id: 'attendance',
                  label: 'ተገኝነት እና ፈቃድ',
                  icon: <CalendarCheck className="w-3.5 h-3.5" />,
                },
                {
                  id: 'academics',
                  label: 'ፈተና፣ ሥራ፣ ውጤት (/100) እና ሰርተፊኬት',
                  icon: <GraduationCap className="w-3.5 h-3.5" />,
                },
                {
                  id: 'payments',
                  label: 'ወርሃዊ ክፍያ እና ደረሰኞች',
                  icon: <Coins className="w-3.5 h-3.5" />,
                },
              ] as {
                id: ParentPortalTab;
                label: string;
                icon: React.ReactNode;
                badge?: number;
              }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#143A6B] text-white border-[#143A6B]'
                      : 'bg-[#FAF7F0] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                        active ? 'bg-amber-400 text-[#1F1915]' : 'bg-[#8B1E1E] text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ===============================================================
              TAB 1: LEVEL PROGRESSION, FULL PROFILE & WEBSITE STUDY ACTIVITY
             =============================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 4-Stage Class Level Progression */}
              <section className="border border-[#DFCFAF] rounded-lg p-5 bg-[#FAF7F0]/70 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#8B1E1E]" />
                    <span>የልጅዎ የሰንበት ት/ቤት የትምህርት ደረጃ (ከ1ኛ እስከ 4ኛ)</span>
                  </h3>
                  <span className="text-xs font-bold text-[#8B1E1E]">
                    አሁን ያለበት ደረጃ፡ {CLASS_LEVEL_LABELS[studentClassLevel]}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {CLASS_STAGE_ORDER.map((lvl, idx) => {
                    const isCurrent = lvl === studentClassLevel;
                    const isPassed = studentStageIdx > idx;
                    return (
                      <div
                        key={lvl}
                        className={`rounded-lg border p-3.5 space-y-1 ${
                          isCurrent
                            ? 'bg-[#143A6B] text-white border-[#143A6B]'
                            : isPassed
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-white border-[#DFCFAF] text-[#5C4E3D]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span>ደረጃ {idx + 1}/4</span>
                          <span>
                            {isCurrent ? 'አሁን እዚህ' : isPassed ? '✓ ተጠናቋል' : 'ቀጣይ'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold">
                          {CLASS_LEVEL_LABELS[lvl]}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Website Login & Active Study Time */}
              <section className="border border-[#DFCFAF] rounded-lg p-5 bg-white space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3">
                  <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-700" />
                    <span>የድረ-ገጽ ተሳትፎ እና የጥናት ሰዓት</span>
                  </h3>
                  <span className="text-xs text-[#5C4E3D]">
                    ተማሪው ወደ ድረ-ገጹ ገብቶ ያጠናበት ዝርዝር
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-md p-3.5">
                    <p className="text-[11px] text-[#5C4E3D]">የመጀመሪያ መግቢያ</p>
                    <p className="text-xs font-mono font-bold text-[#143A6B] tabular-nums mt-1">
                      {formatDateTimeAm(studentAcc.firstLoginAtMs)}
                    </p>
                  </div>
                  <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-md p-3.5">
                    <p className="text-[11px] text-[#5C4E3D]">ለመጨረሻ ጊዜ የገባበት</p>
                    <p className="text-xs font-mono font-bold text-[#143A6B] tabular-nums mt-1">
                      {formatDateTimeAm(studentAcc.lastActiveAtMs || studentAcc.lastLoginAtMs)}
                    </p>
                  </div>
                  <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-md p-3.5">
                    <p className="text-[11px] text-[#5C4E3D]">ጠቅላላ የገባበት ብዛት</p>
                    <p className="text-lg font-mono font-bold text-[#8B1E1E] tabular-nums mt-1">
                      {studentAcc.loginCount || 0} ጊዜ
                    </p>
                  </div>
                  <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-md p-3.5">
                    <p className="text-[11px] text-[#5C4E3D]">በድረ-ገጹ ያሳለፈው ሰዓት</p>
                    <p className="text-sm font-mono font-bold text-emerald-800 tabular-nums mt-1">
                      {formatDurationAm(studentAcc.totalActiveSeconds)}
                    </p>
                  </div>
                </div>
              </section>

              {/* Full Student Registration & Contact Info */}
              <section className="border border-[#DFCFAF] rounded-lg p-5 bg-white space-y-4">
                <h3 className="text-base font-bold text-[#143A6B] border-b border-[#DFCFAF] pb-3 inline-flex items-center gap-2 w-full">
                  <UserCheck className="w-4 h-4 text-[#8B1E1E]" />
                  <span>የተማሪው ሙሉ የምዝገባ መረጃ</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">ሙሉ ስም</span>
                    <strong className="text-[#143A6B]">{studentAcc.fullName}</strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የክርስትና ስም</span>
                    <strong className="text-[#143A6B]">{studentAcc.baptismalName || '—'}</strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">ጾታ እና ዕድሜ</span>
                    <strong className="text-[#143A6B] tabular-nums">
                      {studentAcc.gender === 'male'
                        ? 'ወንድ'
                        : studentAcc.gender === 'female'
                        ? 'ሴት'
                        : '—'}
                      {typeof studentAcc.age === 'number' ? ` · ${studentAcc.age} ዓመት` : ''}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የመኖሪያ አድራሻ</span>
                    <strong className="text-[#143A6B]">
                      {[
                        studentAcc.profile?.subCity,
                        studentAcc.profile?.woreda ? `ወረዳ ${studentAcc.profile.woreda}` : '',
                        studentAcc.profile?.neighborhood,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የንስሐ አባት</span>
                    <strong className="text-[#143A6B]">
                      {studentAcc.profile?.confessorName || '—'}
                      {studentAcc.profile?.confessorPhone
                        ? ` (${studentAcc.profile.confessorPhone})`
                        : ''}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የዓለማዊ ትምህርት / ሥራ</span>
                    <strong className="text-[#143A6B]">
                      {[
                        studentAcc.profile?.educationLevel,
                        studentAcc.profile?.schoolName,
                        studentAcc.profile?.employmentStatus,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የአደጋ ጊዜ ተጠሪ</span>
                    <strong className="text-[#143A6B]">
                      {studentAcc.profile?.emergencyName || '—'}
                      {studentAcc.profile?.emergencyPhone
                        ? ` (${studentAcc.profile.emergencyPhone})`
                        : ''}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">መንፈሳዊ ማዕረግ እና አገልግሎት</span>
                    <strong className="text-[#143A6B]">
                      {studentAcc.profile?.spiritualRank || 'ምእመን'}
                      {studentAcc.profile?.talents ? ` · ${studentAcc.profile.talents}` : ''}
                    </strong>
                  </div>
                  <div className="p-3 bg-[#FAF7F0]/70 border border-[#DFCFAF] rounded">
                    <span className="text-[#5C4E3D] block">የመጨረሻ የአስተዳዳሪ ማስታወሻ</span>
                    <strong className="text-[#143A6B]">{studentAcc.notes || '—'}</strong>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ===============================================================
              TAB 2: ADMIN & TEACHER COMMENTS + PERSONAL ALERTS + ANNOUNCEMENTS
             =============================================================== */}
          {activeTab === 'comments' && (
            <div className="space-y-6">
              {/* Admin & Teacher Dedicated Parent Comments */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-[#143A6B] inline-flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#8B1E1E]" />
                    <span>ከዋና አስተዳዳሪ እና ከመምህራን ለወላጅ የተላኩ አስተያየቶች ({liveComments.length})</span>
                  </h3>
                </div>

                {liveComments.length === 0 ? (
                  <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
                    እስካሁን ከአስተዳዳሪ ወይም ከመምህር ስለ {studentAcc.fullName} የተላከ አስተያየት የለም።
                  </p>
                ) : (
                  <div className="space-y-3">
                    {liveComments.map((comment) => (
                      <div
                        key={comment.id}
                        className={`rounded-lg border p-4 space-y-2 ${
                          !comment.isReadByParent
                            ? 'bg-[#EFF5FC] border-[#143A6B]/45'
                            : comment.priority === 'urgent'
                            ? 'bg-[#FDF2F2]/60 border-[#8B1E1E]/35'
                            : 'bg-white border-[#DFCFAF]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-[#143A6B] inline-flex items-center gap-1">
                                {comment.senderRole === 'admin' ? (
                                  <ShieldCheck className="w-3.5 h-3.5 text-[#8B1E1E]" />
                                ) : (
                                  <GraduationCap className="w-3.5 h-3.5 text-[#143A6B]" />
                                )}
                                <span>
                                  {comment.senderRole === 'admin' ? 'ዋና አስተዳዳሪ' : 'መምህር'} —{' '}
                                  {comment.senderName}
                                </span>
                              </span>
                              <span className="text-[#7D6C57]">·</span>
                              <span className="font-semibold text-[#52473A]">
                                {COMMENT_CATEGORY_LABELS[comment.category]}
                              </span>
                              {comment.priority === 'urgent' && (
                                <>
                                  <span className="text-[#7D6C57]">·</span>
                                  <span className="font-bold text-[#8B1E1E]">አስቸኳይ</span>
                                </>
                              )}
                              {!comment.isReadByParent && (
                                <>
                                  <span className="text-[#7D6C57]">·</span>
                                  <span className="font-bold text-[#143A6B] underline">አዲስ</span>
                                </>
                              )}
                            </div>
                            <h4 className="text-base font-bold text-[#1F1915]">{comment.title}</h4>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 print:hidden">
                            {comment.isReadByParent ? (
                              <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>ተነቧል</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={markingCommentId === comment.id}
                                onClick={async () => {
                                  setMarkingCommentId(comment.id);
                                  try {
                                    await markParentCommentRead(comment.id);
                                  } finally {
                                    setMarkingCommentId(null);
                                  }
                                }}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] cursor-pointer disabled:opacity-60"
                              >
                                {markingCommentId === comment.id ? '...' : '✓ አንብቤዋለሁ'}
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm text-[#2C241E] leading-relaxed whitespace-pre-wrap">
                          {comment.message}
                        </p>

                        <p className="text-[11px] font-mono tabular-nums text-[#6B5A45]">
                          የተላከበት ጊዜ፡ {formatFirestoreTs(comment.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Personal Student Alerts */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-5">
                <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#8B1E1E]" />
                  <span>ለልጅዎ የተላኩ የግል ማሳሰቢያዎች ({childData.studentAlerts.length})</span>
                </h3>

                {childData.studentAlerts.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    የተላኩ የግል ማንቂያዎች የሉም።
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {childData.studentAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`rounded-lg border p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                          alert.alertType === 'monthly_due_reminder' || alert.priority === 'urgent'
                            ? 'bg-[#FDF2F2] border-[#8B1E1E]/40 text-[#5C1212]'
                            : 'bg-[#FAF7F0] border-[#DFCFAF] text-[#2C241E]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                            <span>{alert.title}</span>
                            {!alert.isRead && <span className="underline">አዲስ</span>}
                          </div>
                          <p className="text-xs leading-relaxed">{alert.message}</p>
                          <p className="text-[11px] opacity-75">
                            ከ፡ {alert.senderName} · {formatFirestoreTs(alert.createdAt)}
                          </p>
                        </div>
                        {!alert.isRead && (
                          <button
                            type="button"
                            disabled={markingAlertId === alert.id}
                            onClick={async () => {
                              setMarkingAlertId(alert.id);
                              try {
                                await markStudentAlertRead(alert.id);
                                setChildData((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        studentAlerts: prev.studentAlerts.map((a) =>
                                          a.id === alert.id ? { ...a, isRead: true } : a
                                        ),
                                      }
                                    : prev
                                );
                              } finally {
                                setMarkingAlertId(null);
                              }
                            }}
                            className="px-3 py-1.5 text-[11px] font-semibold bg-white border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#FBF4E2] shrink-0 cursor-pointer print:hidden"
                          >
                            {markingAlertId === alert.id ? '...' : '✓ አንብቤያለሁ'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Class / School Broadcast Announcements */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-5">
                <h3 className="text-base font-bold text-[#143A6B]">
                  የክፍሉ እና የሰንበት ት/ቤቱ ማስታወቂያዎች ({childData.studentNotifications.length})
                </h3>
                {childData.studentNotifications.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    ንቁ የክፍል ማስታወቂያ የለም።
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {childData.studentNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className="bg-white border border-[#DFCFAF] rounded-lg p-3.5 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#143A6B]">{notif.title}</span>
                          <span className="text-[11px] text-[#5C4E3D]">ከ፡ {notif.senderName}</span>
                        </div>
                        <p className="text-xs text-[#2C241E] leading-relaxed">{notif.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===============================================================
              TAB 3: ATTENDANCE & ABSENCE EXCUSES
             =============================================================== */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                  <p className="text-xs text-[#5C4E3D]">ጠቅላላ ክፍለ ጊዜያት</p>
                  <p className="text-2xl font-bold font-mono text-[#143A6B] tabular-nums mt-1">
                    {attendanceStats.total}
                  </p>
                </div>
                <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                  <p className="text-xs text-[#5C4E3D]">የተገኘበት (✓)</p>
                  <p className="text-2xl font-bold font-mono text-emerald-800 tabular-nums mt-1">
                    {attendanceStats.present + attendanceStats.late}
                  </p>
                </div>
                <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                  <p className="text-xs text-[#5C4E3D]">የቀረበት (✕)</p>
                  <p className="text-2xl font-bold font-mono text-[#8B1E1E] tabular-nums mt-1">
                    {attendanceStats.absent + attendanceStats.excused}
                  </p>
                </div>
                <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                  <p className="text-xs text-[#5C4E3D]">የተገኝነት መጠን</p>
                  <p className="text-2xl font-bold font-mono text-[#143A6B] tabular-nums mt-1">
                    {attendanceStats.ratePercent}%
                  </p>
                </div>
              </div>

              {childData.attendance.length === 0 ? (
                <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
                  እስካሁን የተመዘገበ የተገኝነት መረጃ የለም።
                </p>
              ) : (
                <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-white">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-xs text-[#52473A]">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">ቀን</th>
                        <th className="px-4 py-2.5 font-semibold">ርዕስ / ክፍለ ጊዜ</th>
                        <th className="px-4 py-2.5 font-semibold">ሁኔታ</th>
                        <th className="px-4 py-2.5 font-semibold">ማስታወሻ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFCFAF]">
                      {childData.attendance.slice(0, 40).map((rec) => {
                        const meta = ATTENDANCE_STATUS_LABEL[rec.status];
                        return (
                          <tr key={rec.id} className="hover:bg-[#FAF7F0]/60">
                            <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#1F1915]">
                              {formatIsoToEthiopianAm(rec.sessionDate, { includeWeekday: true })}
                            </td>
                            <td className="px-4 py-2.5 text-[#2C241E]">
                              {rec.sessionTitle || 'ሳምንታዊ ትምህርት'}
                            </td>
                            <td className={`px-4 py-2.5 text-xs ${meta.colorClass}`}>
                              {meta.text} {meta.labelAm}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-[#5C4E3D]">
                              {rec.notes || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Absence Excuse Requests */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-5">
                <h3 className="text-base font-bold text-[#143A6B]">
                  የመቅረት ፈቃድ ጥያቄዎች ({childData.absenceRequests.length})
                </h3>
                {childData.absenceRequests.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    የቀረበ የመቅረት ፈቃድ ጥያቄ የለም።
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {childData.absenceRequests.map((req) => (
                      <div
                        key={req.id}
                        className="bg-white border border-[#DFCFAF] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-bold text-[#143A6B] font-mono tabular-nums">
                            {formatIsoToEthiopianAm(req.absenceDate, { includeWeekday: true })}
                          </p>
                          <p className="text-[#2C241E]">{req.reasonText}</p>
                          {req.staffNote && (
                            <p className="text-[#5C4E3D]">
                              የመምህር / አስተዳዳሪ ምላሽ፡ {req.staffNote}
                            </p>
                          )}
                        </div>
                        <span
                          className={`font-bold shrink-0 ${
                            req.status === 'approved'
                              ? 'text-emerald-800'
                              : req.status === 'rejected'
                              ? 'text-[#8B1E1E]'
                              : 'text-amber-800'
                          }`}
                        >
                          {req.status === 'approved'
                            ? '✓ የጸደቀ'
                            : req.status === 'rejected'
                            ? '✕ ውድቅ የተደረገ'
                            : '◷ በመታየት ላይ'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===============================================================
              TAB 4: ACADEMICS (EXAMS, ASSIGNMENTS, RESULTS /100, CERTIFICATES)
             =============================================================== */}
          {activeTab === 'academics' && (
            <div className="space-y-6">
              {/* Annual Academic Results (/100) */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#143A6B]" />
                    <h3 className="text-lg font-bold text-[#143A6B]">
                      ዓመታዊ የትምህርት ውጤት (/100)
                    </h3>
                  </div>
                  {isResultWindowOpen && resultVisibility && (
                    <span className="text-xs font-semibold text-emerald-800">
                      {formatResultReleaseRemainingAm(resultVisibility.expiresAtMs, nowMs)}
                    </span>
                  )}
                </div>

                {!isResultWindowOpen ? (
                  <p className="text-sm text-[#5C4E3D] bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-5">
                    ዓመታዊ ውጤት የሚታየው ሁሉም ትምህርቶች ከመቶ (100%) ተሞልተው ሲጠናቀቁ እና አስተዳዳሪው «ውጤት እዩ» ብሎ ሲፈቅድ ለ3 ቀን ብቻ ነው።
                  </p>
                ) : visibleAnnualResults.length === 0 ? (
                  <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
                    {childData.annualResults.length > 0
                      ? 'ውጤቱ ገና ከመቶ (100%) አልተጠናቀቀም።'
                      : 'ገና የተመዘገበ ዓመታዊ ውጤት የለም።'}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {visibleAnnualResults.map((res) => {
                      const computed = computeAnnualSummary(res.scores || {}, res.classLevel);
                      const status = getGradeStatusLabel(computed.averageOutOf100);
                      return (
                        <div
                          key={res.id}
                          className="border border-[#DFCFAF] rounded-lg bg-[#FAF7F0]/65 p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                            <div>
                              <p className="text-xs font-bold text-[#8B1E1E]">
                                ዓመተ ምሕረት፡ {res.academicYear} ·{' '}
                                {CLASS_LEVEL_LABELS[normalizeClassLevel(res.classLevel)]}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-4 text-sm">
                              <span>
                                ድምር፡{' '}
                                <strong className="font-mono text-[#143A6B] tabular-nums">
                                  {computed.totalScore}/{computed.maxTotalScore}
                                </strong>
                              </span>
                              <span>
                                አማካይ፡{' '}
                                <strong className="font-mono text-[#8B1E1E] tabular-nums">
                                  {computed.averageOutOf100}/100
                                </strong>
                              </span>
                              <span className="font-bold text-emerald-800">{status.labelAm}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {(
                              Object.entries(res.scores || {}) as [
                                AnnualSubjectKey,
                                number | undefined,
                              ][]
                            )
                              .filter(([, score]) => typeof score === 'number')
                              .map(([subjKey, score]) => {
                                const scheme = getSubjectMarkScheme(
                                  res.classLevel,
                                  subjKey,
                                  markSchemes
                                );
                                void scheme;
                                return (
                                  <div
                                    key={subjKey}
                                    className="bg-white border border-[#DFCFAF] rounded-md px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                                  >
                                    <span className="text-[#2C241E]">
                                      {getSubjectLabel(subjKey)}
                                    </span>
                                    <span className="font-mono font-bold text-[#143A6B] tabular-nums">
                                      {score}/100
                                    </span>
                                  </div>
                                );
                              })}
                          </div>

                          {res.remarks && (
                            <p className="text-xs text-[#52473A] italic">
                              የመምህር አስተያየት፡ {res.remarks}
                            </p>
                          )}

                          <div className="flex justify-end print:hidden">
                            <button
                              type="button"
                              disabled={downloadingReportId === res.id}
                              onClick={async () => {
                                setDownloadingReportId(res.id);
                                try {
                                  await downloadStudentReportCardPdf({
                                    studentUid: studentAcc.id,
                                    studentName: studentAcc.fullName,
                                    baptismalName: studentAcc.baptismalName,
                                    phone: studentAcc.phone,
                                    classLevel: res.classLevel,
                                    studyMode: studentAcc.studyMode,
                                    academicYear: res.academicYear,
                                    result: res,
                                    attendanceRecords: childData.attendance,
                                  });
                                } finally {
                                  setDownloadingReportId(null);
                                }
                              }}
                              className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#701616] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>
                                {downloadingReportId === res.id
                                  ? 'በማዘጋጀት ላይ...'
                                  : 'የውጤት ካርድ (PDF)'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Completed Online Exams */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-6">
                <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#8B1E1E]" />
                  <span>የተወሰዱ የኦንላይን ፈተናዎች ({childData.examSubmissions.length})</span>
                </h3>
                {childData.examSubmissions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    እስካሁን የተሰራ የኦንላይን ፈተና የለም።
                  </p>
                ) : (
                  <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-white">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                        <tr>
                          <th className="py-2.5 px-4">ፈተና</th>
                          <th className="py-2.5 px-3">ትምህርት</th>
                          <th className="py-2.5 px-3">ዓመት</th>
                          <th className="py-2.5 px-3 text-right">ጥሬ ነጥብ</th>
                          <th className="py-2.5 px-4 text-right">ውጤት /100</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFCFAF]">
                        {childData.examSubmissions.map((sub) => (
                          <tr key={sub.id} className="hover:bg-[#FAF7F0]/60">
                            <td className="py-2.5 px-4 font-semibold text-[#1F1915]">
                              {sub.examTitle}
                              {sub.teacherNote && (
                                <span className="block text-xs font-normal text-[#5C4E3D]">
                                  {sub.teacherNote}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#143A6B]">
                              {getSubjectLabel(sub.subject)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-xs tabular-nums text-[#5C4E3D]">
                              {sub.academicYear}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5C4E3D]">
                              {sub.rawScore}/{sub.totalPoints}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#143A6B]">
                              {sub.scoreOutOf100}/100
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Assignments & Oral Homework */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-6">
                <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#8B1E1E]" />
                  <span>የቤት ሥራ እና የቃል ፈተናዎች ({childData.assignments.length})</span>
                </h3>
                {childData.assignments.length === 0 &&
                childData.assignmentSubmissions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    የተመዘገበ የቤት ሥራ ወይም የቃል ፈተና የለም።
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {childData.assignments.map((assign) => {
                      const sub = childData.assignmentSubmissions.find(
                        (s) => s.assignmentId === assign.id
                      );
                      return (
                        <div
                          key={assign.id}
                          className="bg-white border border-[#DFCFAF] rounded-lg p-4 space-y-1.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[#143A6B]">
                              {assign.titleAm}
                            </span>
                            <span
                              className={`font-bold ${
                                sub?.status === 'graded'
                                  ? 'text-emerald-800'
                                  : sub
                                  ? 'text-[#143A6B]'
                                  : 'text-amber-800'
                              }`}
                            >
                              {sub?.status === 'graded'
                                ? `✓ ታርሟል (${sub.score}/${sub.maxScore})`
                                : sub
                                ? '◷ ተልኳል (እርማት በመጠባበቅ ላይ)'
                                : 'ገና አልተላከም'}
                            </span>
                          </div>
                          <p className="text-[#5C4E3D]">
                            {assign.subjectLabel} · ማስረከቢያ ቀን፡{' '}
                            <span className="font-mono tabular-nums">
                              {formatIsoToEthiopianAm(assign.dueDate)}
                            </span>
                          </p>
                          {sub?.teacherFeedback && (
                            <p className="bg-[#FAF7F0] border border-[#DFCFAF] rounded p-2 text-[#2C241E]">
                              የመምህር አስተያየት፡ {sub.teacherFeedback}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Issued Certificates */}
              <section className="space-y-3 border-t border-[#DFCFAF] pt-6">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#143A6B]" />
                  <h3 className="text-base font-bold text-[#143A6B]">
                    የምስክር ወረቀቶች ({childData.certificates.length})
                  </h3>
                </div>

                {childData.certificates.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    እስካሁን የተሰጠ የምስክር ወረቀት የለም።
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {childData.certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="bg-[#FAF7F0] border border-[#C9973E]/60 rounded-lg p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs text-[#8B1E1E] font-bold">
                          <span>{cert.academicYear}</span>
                          <span className="font-mono tabular-nums">{cert.certificateCode}</span>
                        </div>
                        <h4 className="text-base font-bold text-[#143A6B]">
                          {CERT_TYPE_LABELS[cert.certType] || 'የምስክር ወረቀት'}
                        </h4>
                        <p className="text-xs text-[#52473A]">
                          የተሰጠበት ቀን፡{' '}
                          <span className="font-mono tabular-nums">
                            {formatIsoToEthiopianAm(cert.issuedDate)}
                          </span>
                          {cert.averageScore ? ` · አማካይ፡ ${cert.averageScore}/100` : ''}
                          {cert.rankLabel ? ` · ደረጃ፡ ${cert.rankLabel}` : ''}
                        </p>
                        <div className="pt-2 flex justify-end print:hidden">
                          <button
                            type="button"
                            disabled={downloadingCertId === cert.id}
                            onClick={async () => {
                              setDownloadingCertId(cert.id);
                              try {
                                await downloadCertificatePdf(cert);
                              } finally {
                                setDownloadingCertId(null);
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded hover:bg-[#0F2D54] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {downloadingCertId === cert.id ? 'በማውረድ...' : 'PDF አውርድ'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===============================================================
              TAB 5: MONTHLY DUES REMINDER, PAYMENT PROOFS & RECEIPTS
             =============================================================== */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              {paymentReminder && (
                <div className="border border-[#DFCFAF] rounded-lg bg-[#FAF7F0] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-2.5">
                    <h3 className="text-base font-bold text-[#143A6B] inline-flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#8B1E1E]" />
                      <span>የወርሃዊ ክፍያ የ5 ቀን ቅድመ-ማሳሰቢያ ሁኔታ</span>
                    </h3>
                    <span className="font-mono text-xs text-[#5C4E3D] tabular-nums">
                      ዛሬ፡ {paymentReminder.todayEthAm}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-white border border-[#DFCFAF] rounded p-3">
                      <span className="text-[#5C4E3D] block">የክፍያ ወር</span>
                      <strong className="text-[#143A6B]">{paymentReminder.targetMonthLabelAm}</strong>
                    </div>
                    <div className="bg-white border border-[#DFCFAF] rounded p-3">
                      <span className="text-[#5C4E3D] block">የመክፈያ ቀን</span>
                      <strong className="font-mono text-[#8B1E1E] tabular-nums">
                        {paymentReminder.dueDateEthAm}
                      </strong>
                    </div>
                    <div className="bg-white border border-[#DFCFAF] rounded p-3">
                      <span className="text-[#5C4E3D] block">ወርሃዊ መዋጮ</span>
                      <strong className="font-mono text-emerald-800 tabular-nums">
                        {paymentReminder.monthlyAmountEtb.toLocaleString()} ብር
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Submitted Payment Proofs */}
              {childData.paymentSubmissions.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-base font-bold text-[#143A6B]">
                    በባንክ / ቴሌብር የተላኩ ክፍያዎች ({childData.paymentSubmissions.length})
                  </h3>
                  <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-white">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-[11px] text-[#52473A]">
                        <tr>
                          <th className="px-4 py-2.5">ወር</th>
                          <th className="px-4 py-2.5">Transaction ID</th>
                          <th className="px-4 py-2.5 text-right">መጠን</th>
                          <th className="px-4 py-2.5">ሁኔታ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFCFAF]">
                        {childData.paymentSubmissions.map((sub) => (
                          <tr key={sub.id}>
                            <td className="px-4 py-2.5 font-semibold text-[#1F1915]">
                              {sub.monthLabelAm}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs text-[#143A6B]">
                              {sub.transactionId}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">
                              {sub.amountEtb.toLocaleString()} ብር
                            </td>
                            <td className="px-4 py-2.5 text-xs font-semibold">
                              {sub.status === 'approved'
                                ? '✓ ጸድቋል'
                                : sub.status === 'rejected'
                                ? `✕ ውድቅ (${sub.reviewerNote || 'ያልጸደቀ'})`
                                : '◷ በመረጋገጥ ላይ'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Confirmed Contribution Receipts */}
              <section className="space-y-3">
                <h3 className="text-base font-bold text-[#143A6B]">
                  የጸደቁ የመዋጮ ደረሰኞች ({childData.contributions.length})
                </h3>
                {childData.contributions.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
                    እስካሁን የተቆረጠ የመዋጮ ደረሰኝ የለም።
                  </p>
                ) : (
                  <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-white">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-[11px] text-[#52473A]">
                        <tr>
                          <th className="px-4 py-2.5">ደረሰኝ ቁጥር</th>
                          <th className="px-4 py-2.5">ወር / ዓላማ</th>
                          <th className="px-4 py-2.5">ቀን</th>
                          <th className="px-4 py-2.5 text-right">መጠን</th>
                          <th className="px-4 py-2.5 text-right print:hidden">PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DFCFAF]">
                        {childData.contributions.map((c) => (
                          <tr key={c.id}>
                            <td className="px-4 py-2.5 font-mono font-bold text-[#143A6B]">
                              {c.receiptNumber}
                            </td>
                            <td className="px-4 py-2.5">{c.monthLabel}</td>
                            <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#5C4E3D]">
                              {formatIsoToEthiopianAm(c.paidDate)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-800 tabular-nums">
                              {c.amountEtb.toLocaleString()} ብር
                            </td>
                            <td className="px-4 py-2.5 text-right print:hidden">
                              <button
                                type="button"
                                disabled={downloadingReceiptId === c.id}
                                onClick={async () => {
                                  setDownloadingReceiptId(c.id);
                                  try {
                                    await downloadContributionReceiptPdf(c);
                                  } finally {
                                    setDownloadingReceiptId(null);
                                  }
                                }}
                                className="px-2.5 py-1 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#143A6B] hover:bg-[#F3E7C9] cursor-pointer disabled:opacity-50"
                              >
                                {downloadingReceiptId === c.id ? '...' : 'PDF'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
