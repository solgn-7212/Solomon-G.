import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FolderOpen,
  GraduationCap,
  Lock,
  Menu,
  MessagesSquare,
  Music,
  Search,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ASSETS,
  pickLang,
  UI_COPY,
} from '../data/translations';
import {
  getMezmurCategoryLabel,
  getMezmurFilterToken,
  PRIMARY_MEZMUR_CATEGORIES,
} from '../data/mezmurCategories';
import {
  CLASS_LEVEL_LABELS,
  doesTeachingBelongToSubject,
  getSubjectLabel,
  normalizeClassLevel,
  OFFICIAL_CLASS_CURRICULA,
  useClassCurricula,
} from '../data/educationCurriculum';
import {
  formatDateTimeToEthiopianAm,
  getCurrentEthiopianYear,
} from '../utils/ethiopianCalendar';
import {
  AbsenceRequest,
  AnnualSubjectKey,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  ChurchEvent,
  ClassLevelKey,
  ClassTimetableEntry,
  EventType,
  Exam,
  ExamClassLevel,
  ExamSubmission,
  GalleryPhoto,
  Language,
  MemberContribution,
  Mezmur,
  MonthlyDuesConfig,
  NotificationPriority,
  OfficialDepartment,
  PageRoute,
  RegistrationPaymentConfig,
  ResultVisibilityConfig,
  ServiceRosterEntry,
  SpiritualQuestion,
  StudentAccount,
  StudentAlert,
  StudentAlertType,
  StudentAnnualResult,
  StudentCertificate,
  StudentChatRoom,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentPaymentSubmission,
  StudentSession,
  Teaching,
  TeachingCategory,
} from '../types';
import { markStudentAlertRead } from '../services/firestoreService';
import { downloadTeachingPdf } from '../utils/pdfGenerator';
import { StudentExamPortal, StudentTab } from './StudentExamPortal';
import { StudentAuthGate } from './StudentAuthGate';
import { SpiritualCalendarSection } from './SpiritualCalendarSection';
import { ClassTimetableSection } from './ClassTimetableSection';
import { ServiceRosterSection } from './ServiceRosterSection';
import { MediaEmbedPlayer } from './MediaEmbedPlayer';
import {
  GalleryShowcaseSection,
  PublicLandingSections,
} from './PublicLandingSections';
import { ContactUsSection } from './ContactUsSection';
import { ParentPortalSection } from './ParentPortalSection';
import { GlobalSearchModal } from './GlobalSearchModal';
import {
  BranaBookFrame,
  EthiopianCrossMark,
  ManuscriptFiligreeDivider,
} from './ManuscriptOrnaments';
import {
  getActiveWeekendClassReminder,
  getBrowserNotificationPermission,
  getMsUntilNextWeekendReminderTransition,
  requestBrowserNotificationPermission,
  triggerWeekendOsNotificationIfPermitted,
} from '../utils/weekendReminder';

interface CombinedStudentNotificationItem {
  id: string;
  isPersonalAlert: boolean;
  alertType?: StudentAlertType;
  title: string;
  message: string;
  senderName: string;
  priority: NotificationPriority;
  targetClassLevel: ExamClassLevel;
  firestoreIsRead?: boolean;
  createdAt?: unknown;
}

const ALERT_TYPE_LABELS: Record<StudentAlertType, string> = {
  welcome: '❖ እንኳን ደህና መጡ',
  upcoming_exam: '❖ የፈተና ማሳሰቢያ',
  missing_attendance: '⚠ የተገኝነት ማንቂያ',
  payment_approved: '✓ የክፍያ ማረጋገጫ ጸድቋል',
  payment_rejected: '✕ የክፍያ ማረጋገጫ ውድቅ ሆኗል',
  monthly_due_reminder: '❖ የወርሃዊ ክፍያ ማሳሰቢያ',
  custom: '❖ የግል መልእክት',
};

interface PublicSiteProps {
  currentPage: Exclude<PageRoute, 'admin' | 'teacher' | `dept/${OfficialDepartment}`>;
  onNavigate: (page: PageRoute) => void;
  lang: Language;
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
  teachings: Teaching[];
  mezmurs: Mezmur[];
  events: ChurchEvent[];
  classTimetables?: ClassTimetableEntry[];
  serviceRosters?: ServiceRosterEntry[];
  galleryPhotos?: GalleryPhoto[];
  publishedExams: Exam[];
  studentSubmissions: ExamSubmission[];
  studentResults: StudentAnnualResult[];
  resultVisibility?: ResultVisibilityConfig | null;
  monthlyDuesConfig?: MonthlyDuesConfig | null;
  registrationPaymentConfig?: RegistrationPaymentConfig | null;
  studentAttendance?: AttendanceRecord[];
  studentAbsenceRequests?: AbsenceRequest[];
  studentNotifications?: StudentNotification[];
  studentPersonalAlerts?: StudentAlert[];
  studentCertificates?: StudentCertificate[];
  openAssignments?: Assignment[];
  studentAssignmentSubmissions?: AssignmentSubmission[];
  studentContributions?: MemberContribution[];
  studentPaymentSubmissions?: StudentPaymentSubmission[];
  studentMyQuestions?: SpiritualQuestion[];
  publicFaqQuestions?: SpiritualQuestion[];
  studentDirectory?: StudentDirectoryEntry[];
  chatGroupRooms?: StudentChatRoom[];
  chatDirectRooms?: StudentChatRoom[];
  chatReadMap?: Record<string, number>;
  unreadChatCount?: number;
  onMarkChatRoomRead?: (roomId: string, atMs?: number) => void;
  dataLoading: boolean;
  pendingStudentAccount?: StudentAccount | null;
  onPendingStudentAccount?: (acc: StudentAccount) => void;
  onClearPendingStudentAccount?: () => void;
}

export function PublicSite(props: PublicSiteProps) {
  const {
    currentPage,
    onNavigate,
    lang,
    user,
    onGoogleSignIn,
    onSignOut,
    studentSession,
    studentAccount = null,
    studentDelegate = null,
    onStudentSignInSuccess,
    onStudentSignOut,
    teachings,
    mezmurs,
    events,
    classTimetables = [],
    serviceRosters = [],
    galleryPhotos = [],
    publishedExams,
    studentSubmissions,
    studentResults,
    resultVisibility = null,
    monthlyDuesConfig = null,
    registrationPaymentConfig = null,
    studentAttendance = [],
    studentAbsenceRequests = [],
    studentNotifications = [],
    studentPersonalAlerts = [],
    studentCertificates = [],
    openAssignments = [],
    studentAssignmentSubmissions = [],
    studentContributions = [],
    studentPaymentSubmissions = [],
    studentMyQuestions = [],
    publicFaqQuestions = [],
    studentDirectory = [],
    chatGroupRooms = [],
    chatDirectRooms = [],
    chatReadMap = {},
    unreadChatCount = 0,
    onMarkChatRoomRead,
    dataLoading,
    pendingStudentAccount = null,
    onPendingStudentAccount,
    onClearPendingStudentAccount,
  } = props;
  const t = UI_COPY[lang];
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const [studentGateOpen, setStudentGateOpen] = useState(false);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [readerFontScale, setReaderFontScale] = useState<'sm' | 'base' | 'lg'>('base');
  const [liveToastNotif, setLiveToastNotif] = useState<CombinedStudentNotificationItem | null>(null);
  const [downloadingTeachingId, setDownloadingTeachingId] = useState<string | null>(null);
  const [weekendNotifTick, setWeekendNotifTick] = useState(0);
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifsHydratedRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Teachings filters & dedicated separate reader
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<'all' | AnnualSubjectKey>('all');
  const [activeTeachingId, setActiveTeachingId] = useState<string | null>(null);
  const [pendingExamId, setPendingExamId] = useState<string | null>(null);
  const [initialPortalTab, setInitialPortalTab] = useState<StudentTab | null>(null);
  const teachingScrollRef = useRef<HTMLDivElement | null>(null);

  // Mezmur filters & inline reader
  const [mezmurCategory, setMezmurCategory] = useState<string>('all');
  const [mezmurSearch, setMezmurSearch] = useState('');
  const [expandedPublicMezmurGroups, setExpandedPublicMezmurGroups] = useState<
    Record<string, boolean>
  >({});
  const [activeMezmurId, setActiveMezmurId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Events filter
  const [eventFilter, setEventFilter] = useState<'all' | EventType>('all');

  const isApprovedStudent = Boolean(
    studentSession && studentSession.status === 'approved'
  );
  const canOpenBook = isApprovedStudent;

  const studentClassLevel: ClassLevelKey | null = useMemo(
    () =>
      studentSession && studentSession.status === 'approved'
        ? normalizeClassLevel(studentSession.ageGroup)
        : null,
    [studentSession]
  );

  const studentStudyMode = studentSession?.studyMode === 'distance' ? 'distance' : 'regular';

  useEffect(() => {
    if (!isApprovedStudent) return;
    const ms = getMsUntilNextWeekendReminderTransition(new Date(), studentStudyMode);
    const timer = window.setTimeout(() => {
      setWeekendNotifTick((n) => n + 1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [isApprovedStudent, weekendNotifTick, studentStudyMode]);

  const activeWeekendReminder = useMemo(() => {
    if (!isApprovedStudent || !studentSession) return null;
    void weekendNotifTick;
    return getActiveWeekendClassReminder(
      new Date(),
      studentSession.firstName || studentSession.fullName,
      studentStudyMode
    );
  }, [isApprovedStudent, studentSession, weekendNotifTick, studentStudyMode]);

  // Merge targeted personal alerts + class/department broadcasts + weekend class reminder
  const visibleNotifications = useMemo((): CombinedStudentNotificationItem[] => {
    if (!isApprovedStudent || !studentSession) return [];

    const broadcasts: CombinedStudentNotificationItem[] = studentNotifications
      .filter((n) => {
        if (!n.isActive) return false;
        const classMatch =
          n.targetClassLevel === 'all' ||
          (studentClassLevel !== null &&
            normalizeClassLevel(n.targetClassLevel) === studentClassLevel);
        const deptMatch =
          n.targetDepartment === 'all' ||
          n.targetDepartment === studentSession.department;
        return classMatch && deptMatch;
      })
      .map((n) => ({
        id: n.id,
        isPersonalAlert: false,
        title: n.title,
        message: n.message,
        senderName: n.senderName,
        priority: n.priority,
        targetClassLevel: n.targetClassLevel,
        createdAt: n.createdAt,
      }));

    const personals: CombinedStudentNotificationItem[] = studentPersonalAlerts.map((a) => ({
      id: a.id,
      isPersonalAlert: true,
      alertType: a.alertType,
      title: a.title,
      message: a.message,
      senderName: a.senderName,
      priority: a.priority,
      targetClassLevel: studentClassLevel || 'all',
      firestoreIsRead: a.isRead,
      createdAt: a.createdAt,
    }));

    const automatedReminders: CombinedStudentNotificationItem[] = activeWeekendReminder
      ? [activeWeekendReminder]
      : [];

    const getTimeMs = (ts: unknown): number => {
      if (
        ts &&
        typeof ts === 'object' &&
        'toMillis' in ts &&
        typeof (ts as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };

    return [...automatedReminders, ...personals, ...broadcasts].sort(
      (a, b) => getTimeMs(b.createdAt) - getTimeMs(a.createdAt)
    );
  }, [
    isApprovedStudent,
    studentSession,
    studentNotifications,
    studentPersonalAlerts,
    studentClassLevel,
    activeWeekendReminder,
  ]);

  const notifStorageKey = studentSession?.uid
    ? `dtkm_read_notifs_${studentSession.uid}`
    : '';

  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    if (!notifStorageKey) return [];
    try {
      const raw = window.localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    seenNotifIdsRef.current = new Set();
    notifsHydratedRef.current = false;
    setLiveToastNotif(null);
    if (!notifStorageKey) {
      setReadNotifIds([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setReadNotifIds(
        Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
      );
    } catch {
      setReadNotifIds([]);
    }
  }, [notifStorageKey]);

  const readNotifSet = useMemo(() => new Set(readNotifIds), [readNotifIds]);

  const isItemRead = (item: CombinedStudentNotificationItem) =>
    item.isPersonalAlert
      ? Boolean(item.firestoreIsRead) || readNotifSet.has(item.id)
      : readNotifSet.has(item.id);

  const unreadNotifications = useMemo(
    () => visibleNotifications.filter((n) => !isItemRead(n)),
    [visibleNotifications, readNotifSet]
  );

  const markNotificationRead = (notifId: string) => {
    const target = visibleNotifications.find((n) => n.id === notifId);
    if (target?.isPersonalAlert && !target.firestoreIsRead) {
      void markStudentAlertRead(notifId).catch(() => {});
    }
    if (!notifStorageKey) return;
    setReadNotifIds((prev) => {
      if (prev.includes(notifId)) return prev;
      const next = [...prev, notifId].slice(-100);
      try {
        window.localStorage.setItem(notifStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const markAllNotificationsRead = () => {
    for (const item of unreadNotifications) {
      if (item.isPersonalAlert && !item.firestoreIsRead) {
        void markStudentAlertRead(item.id).catch(() => {});
      }
    }
    if (!notifStorageKey) return;
    const allIds = Array.from(
      new Set([...readNotifIds, ...visibleNotifications.map((n) => n.id)])
    ).slice(-120);
    setReadNotifIds(allIds);
    try {
      window.localStorage.setItem(notifStorageKey, JSON.stringify(allIds));
    } catch {
      // Ignore storage errors
    }
  };

  // Trigger real-time incoming toast when a brand-new unread notification arrives during active session
  useEffect(() => {
    if (!isApprovedStudent) return;
    if (!notifsHydratedRef.current) {
      visibleNotifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
      if (visibleNotifications.length > 0 || !dataLoading) {
        notifsHydratedRef.current = true;
      }
      if (activeWeekendReminder && !isItemRead(activeWeekendReminder)) {
        setLiveToastNotif(activeWeekendReminder);
        void triggerWeekendOsNotificationIfPermitted(activeWeekendReminder);
      }
      return;
    }
    const brandNewUnread = visibleNotifications.find(
      (n) => !seenNotifIdsRef.current.has(n.id) && !isItemRead(n)
    );
    visibleNotifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
    if (brandNewUnread) {
      setLiveToastNotif(brandNewUnread);
    }
    if (activeWeekendReminder && !isItemRead(activeWeekendReminder)) {
      void triggerWeekendOsNotificationIfPermitted(activeWeekendReminder);
    }
  }, [isApprovedStudent, visibleNotifications, readNotifSet, dataLoading, activeWeekendReminder]);

  const formatNotifDate = (ts: unknown): string => {
    return formatDateTimeToEthiopianAm(ts, { includeTime: true, emptyLabel: 'አዲስ' });
  };

  const publishedTeachings = useMemo(
    () => teachings.filter((item) => item.status !== 'draft'),
    [teachings]
  );

  const classScopedTeachings = useMemo(() => {
    const filtered = !studentClassLevel
      ? publishedTeachings
      : publishedTeachings.filter((item) => {
          const lvl = item.classLevel || 'all';
          return lvl === 'all' || normalizeClassLevel(lvl) === studentClassLevel;
        });
    return [...filtered].sort((a, b) => (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999));
  }, [publishedTeachings, studentClassLevel]);

  const classPublishedExams = useMemo(() => {
    if (!studentClassLevel) return publishedExams;
    return publishedExams.filter(
      (ex) => ex.classLevel === 'all' || normalizeClassLevel(ex.classLevel) === studentClassLevel
    );
  }, [publishedExams, studentClassLevel]);

  const hasAnnouncedExams = classPublishedExams.length > 0;
  const hasGradesOrHistory =
    studentResults.length > 0 ||
    studentSubmissions.length > 0 ||
    studentAttendance.length > 0;
  const showExamSection = hasAnnouncedExams || hasGradesOrHistory || isApprovedStudent;
  const isShowingExams = currentPage === 'exams' && showExamSection;

  const curricula = useClassCurricula();

  const studentCurriculum = useMemo(
    () =>
      curricula.find(
        (c) => c.key === (studentClassLevel || 'kedamay')
      ) || curricula[0] || OFFICIAL_CLASS_CURRICULA[0],
    [curricula, studentClassLevel]
  );

  useEffect(() => {
    if (
      selectedSubjectKey !== 'all' &&
      !studentCurriculum.subjects.some((s) => s.key === selectedSubjectKey)
    ) {
      setSelectedSubjectKey('all');
    }
  }, [studentCurriculum.subjects, selectedSubjectKey]);

  const subjectTeachingCounts = useMemo(() => {
    const counts: Partial<Record<AnnualSubjectKey, number>> = {};
    for (const subj of studentCurriculum.subjects) {
      counts[subj.key] = classScopedTeachings.filter((item) =>
        doesTeachingBelongToSubject(item, subj.key)
      ).length;
    }
    return counts;
  }, [studentCurriculum, classScopedTeachings]);

  const activeSubjectDef = useMemo(
    () =>
      selectedSubjectKey === 'all'
        ? null
        : studentCurriculum.subjects.find((s) => s.key === selectedSubjectKey) || null,
    [studentCurriculum, selectedSubjectKey]
  );

  const subjectScopedTeachings = useMemo(() => {
    if (selectedSubjectKey === 'all') return classScopedTeachings;
    return classScopedTeachings.filter((item) =>
      doesTeachingBelongToSubject(item, selectedSubjectKey)
    );
  }, [classScopedTeachings, selectedSubjectKey]);

  const openedTeaching = useMemo(() => {
    if (!activeTeachingId) return null;
    return subjectScopedTeachings.find((item) => item.id === activeTeachingId) || null;
  }, [subjectScopedTeachings, activeTeachingId]);

  const openedTeachingLinkedExam = useMemo(() => {
    if (!openedTeaching?.linkedExamId) return null;
    return publishedExams.find((ex) => ex.id === openedTeaching.linkedExamId) || null;
  }, [openedTeaching, publishedExams]);

  const openedTeachingIndex = useMemo(() => {
    if (!openedTeaching) return -1;
    return subjectScopedTeachings.findIndex((item) => item.id === openedTeaching.id);
  }, [subjectScopedTeachings, openedTeaching]);

  const openedTeachingId = openedTeaching?.id || null;

  useEffect(() => {
    if (!openedTeachingId) return;
    if (teachingScrollRef.current) {
      teachingScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [openedTeachingId]);

  const mezmurCategoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    const customLabels = new Set<string>();
    for (const item of mezmurs) {
      const token = getMezmurFilterToken(item);
      counts.set(token, (counts.get(token) || 0) + 1);
      if (token.startsWith('custom::')) {
        customLabels.add(token.slice('custom::'.length));
      }
    }
    const ordered: { token: string; label: string; count: number }[] = [
      ...PRIMARY_MEZMUR_CATEGORIES.map((c) => ({
        token: c.key as string,
        label: lang === 'en' ? c.labelEn : c.labelAm,
        count: counts.get(c.key) || 0,
      })),
      ...Array.from(customLabels)
        .sort((a, b) => a.localeCompare(b, 'am'))
        .map((label) => ({
          token: `custom::${label}`,
          label,
          count: counts.get(`custom::${label}`) || 0,
        })),
    ];
    return ordered.filter((opt) => opt.count > 0);
  }, [mezmurs, lang]);

  const filteredMezmurs = useMemo(() => {
    const q = mezmurSearch.trim().toLowerCase();
    return mezmurs.filter((m) => {
      if (mezmurCategory !== 'all' && getMezmurFilterToken(m) !== mezmurCategory) return false;
      if (!q) return true;
      const catLabel = getMezmurCategoryLabel(m, lang).toLowerCase();
      return (
        m.titleAm.toLowerCase().includes(q) ||
        m.titleEn.toLowerCase().includes(q) ||
        m.lyricsAm.toLowerCase().includes(q) ||
        m.seasonAm.toLowerCase().includes(q) ||
        m.seasonEn.toLowerCase().includes(q) ||
        m.composerAm.toLowerCase().includes(q) ||
        m.composerEn.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [mezmurs, mezmurCategory, mezmurSearch, lang]);

  const groupedPublicMezmurs = useMemo(() => {
    const orderIdx = new Map<string, number>();
    mezmurCategoryOptions.forEach((opt, i) => orderIdx.set(opt.token, i));
    const map = new Map<string, { token: string; label: string; items: Mezmur[] }>();
    for (const m of filteredMezmurs) {
      const token = getMezmurFilterToken(m);
      const label = getMezmurCategoryLabel(m, lang);
      let grp = map.get(token);
      if (!grp) {
        grp = { token, label, items: [] };
        map.set(token, grp);
      }
      grp.items.push(m);
    }
    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const ia = orderIdx.get(a.token) ?? 999;
      const ib = orderIdx.get(b.token) ?? 999;
      if (ia !== ib) return ia - ib;
      return a.label.localeCompare(b.label, 'am');
    });
    return groups;
  }, [filteredMezmurs, mezmurCategoryOptions, lang]);

  useEffect(() => {
    if (groupedPublicMezmurs.length === 0) return;
    setExpandedPublicMezmurGroups((prev) => {
      const next: Record<string, boolean> = {};
      const autoAll = mezmurSearch.trim().length > 0 || groupedPublicMezmurs.length <= 2;
      groupedPublicMezmurs.forEach((g, idx) => {
        if (autoAll) {
          next[g.token] = true;
        } else if (g.token in prev) {
          next[g.token] = prev[g.token];
        } else {
          next[g.token] = idx === 0;
        }
      });
      return next;
    });
  }, [groupedPublicMezmurs, mezmurSearch]);

  const selectedMezmur = useMemo(() => {
    if (!activeMezmurId) return null;
    return filteredMezmurs.find((m) => m.id === activeMezmurId) || null;
  }, [filteredMezmurs, activeMezmurId]);

  const selectedMezmurIndex = useMemo(() => {
    if (!selectedMezmur) return -1;
    return filteredMezmurs.findIndex((m) => m.id === selectedMezmur.id);
  }, [filteredMezmurs, selectedMezmur]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => eventFilter === 'all' || e.eventType === eventFilter);
  }, [events, eventFilter]);

  const handleCopyLyrics = async (mezmur: Mezmur) => {
    const text = `${pickLang(lang, mezmur.titleAm, mezmur.titleEn)}\n\n${pickLang(
      lang,
      mezmur.lyricsAm,
      mezmur.lyricsEn
    )}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(mezmur.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleCopyTeaching = async (teaching: Teaching) => {
    const text = `${teaching.titleAm}\n\n${teaching.bodyAm}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(teaching.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const categoryLabel = (cat: TeachingCategory) => t.teachings[cat];
  const eventTypeLabel = (type: EventType) => t.schedule[type];

  const navLinks: {
    id: Exclude<PageRoute, 'admin' | 'teacher' | `dept/${OfficialDepartment}`>;
    label: string;
  }[] = [
    { id: 'home', label: 'ቀዳሚ ገጽ' },
    { id: 'teachings', label: t.nav.teachings },
    { id: 'mezmurs', label: t.nav.mezmurs },
    { id: 'schedule', label: t.nav.schedule },
    { id: 'calendar', label: t.nav.calendar },
  ];

  const visitorNavLinks: {
    id: Exclude<PageRoute, 'admin' | 'teacher' | `dept/${OfficialDepartment}`>;
    label: string;
  }[] = [
    { id: 'home', label: 'ቀዳሚ ገጽ' },
    { id: 'schedule', label: 'መርሐግብር' },
    { id: 'calendar', label: 'ቀን መቁጠሪያ' },
    { id: 'contact', label: 'ያግኙን' },
  ];

  const teachingBodyFontClass =
    readerFontScale === 'sm'
      ? 'text-sm sm:text-base leading-relaxed'
      : readerFontScale === 'lg'
      ? 'text-lg sm:text-xl leading-loose'
      : 'text-base sm:text-[17px] leading-loose';

  const mezmurBodyFontClass =
    readerFontScale === 'sm'
      ? 'text-sm leading-relaxed'
      : readerFontScale === 'lg'
      ? 'text-lg leading-[2.05]'
      : 'text-base leading-[1.95]';

  const go = (page: PageRoute) => {
    setMobileMenuOpen(false);
    setStudentGateOpen(false);
    if (page === 'home') {
      setBookOpened(false);
    }
    if (page === 'teachings') {
      setActiveTeachingId(null);
      setSelectedSubjectKey('all');
    }
    if (page === 'mezmurs') {
      setActiveMezmurId(null);
    }
    onNavigate(page);
  };

  const openStudentChat = () => {
    setInitialPortalTab('student_chat');
    go('exams');
  };

  // Unified Bound Brana Manuscript Book Frame for ALL open student views
  const renderBranaBookShell = (
    chapterLabel: string,
    children: React.ReactNode,
    options?: { isHomeIndex?: boolean }
  ) => (
    <section className="max-w-6xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-6 sm:py-9">
      <BranaBookFrame spineClassName="w-3.5 sm:w-5" tickCount={5}>
        {/* Top Book Folio Bar */}
        <div className="px-4 sm:px-6 py-3 bg-[#143A6B] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-amber-200 shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate">{chapterLabel}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {studentSession && studentSession.status === 'approved' && (
              <div className="inline-flex items-center gap-2 text-xs text-white/90">
                <span>
                  ተማሪ፡ <strong>{studentSession.fullName}</strong> (
                  <span className="font-mono tabular-nums">{studentSession.phone}</span>)
                </span>
                <span aria-hidden="true" className="text-white/40">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onStudentSignOut();
                    setBookOpened(false);
                  }}
                  className="underline hover:text-amber-200 cursor-pointer"
                >
                  ውጣ
                </button>
              </div>
            )}

            {options?.isHomeIndex && (
              <button
                type="button"
                onClick={() => setBookOpened(false)}
                className="px-3.5 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                መጽሐፉን ዝጋ
              </button>
            )}
          </div>
        </div>

        {/* Parchment Page Surface with Clean Editorial Frame */}
        <div className="brana-page p-3 sm:p-5 md:p-6 flex-1">
          <div className="border border-[#DFCFAF] rounded-lg bg-white overflow-hidden h-full shadow-xs">
            {children}
          </div>
        </div>
      </BranaBookFrame>
    </section>
  );

  return (
    <div className="min-h-screen brana-desk text-[#1F1915] flex flex-col">
      {/* Solid Royal Lapis Top Header Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 bg-[#143A6B] text-white shadow-sm border-b border-[#0E294D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[70px] flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Crest & Single-Line Title */}
          <button
            type="button"
            onClick={() => go('home')}
            className="inline-flex items-center gap-2.5 sm:gap-3 text-sm sm:text-base lg:text-lg font-semibold tracking-tight text-white whitespace-nowrap min-w-0 font-editorial cursor-pointer text-left"
          >
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#FBF4E2] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
              <EthiopianCrossMark className="w-full h-full border-0" />
            </span>
            <span className="truncate">{t.brandFull}</span>
          </button>

          {/* Zone 2 & 3: Approved Student Navigation */}
          {isApprovedStudent ? (
            <>
              <nav
                aria-label="Primary Navigation"
                className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium"
              >
                {navLinks.map((link) => {
                  const active = currentPage === link.id;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => go(link.id)}
                      className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white font-semibold border-amber-300'
                          : 'text-white/85 border-transparent hover:text-white hover:border-white/40'
                      }`}
                    >
                      {link.label}
                    </button>
                  );
                })}
              </nav>

              <div className="hidden md:flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  aria-label="የተማሪዎች ውይይት"
                  onClick={openStudentChat}
                  className="relative px-3.5 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessagesSquare className="w-4 h-4" />
                  <span>ውይይት</span>
                  {unreadChatCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums bg-emerald-400 text-[#1F1915] rounded-full leading-none">
                      {unreadChatCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="ፍለጋ"
                  title="ፍለጋ (Ctrl+K)"
                  onClick={() => setSearchOpen(true)}
                  className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="የተማሪዎች መልእክቶች"
                  onClick={() => setNotifPanelOpen(true)}
                  className="relative px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] hover:bg-white text-[#143A6B] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  <span>መልእክት</span>
                  {unreadNotifications.length > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums bg-[#8B1E1E] text-white rounded-full leading-none">
                      {unreadNotifications.length}
                    </span>
                  )}
                </button>
              </div>

              {/* Zone 3: Mobile notifications bell, search & menu button */}
              <div className="flex items-center gap-1.5 shrink-0 md:hidden">
                <button
                  type="button"
                  aria-label="ፍለጋ"
                  onClick={() => setSearchOpen(true)}
                  className="p-2 text-white border border-white/30 rounded-lg cursor-pointer"
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="የተማሪዎች መልእክቶች"
                  onClick={() => setNotifPanelOpen(true)}
                  className="relative p-2 text-white border border-white/30 rounded-lg cursor-pointer"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotifications.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums bg-amber-400 text-[#1F1915] rounded-full leading-none">
                      {unreadNotifications.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Toggle navigation menu"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  className="p-2 text-white border border-white/30 rounded-lg cursor-pointer"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </>
          ) : (
            <>
              <nav
                aria-label="Public Navigation"
                className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium"
              >
                {visitorNavLinks.map((link) => {
                  const active = currentPage === link.id;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => go(link.id)}
                      className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-white font-semibold border-amber-300'
                          : 'text-white/85 border-transparent hover:text-white hover:border-white/40'
                      }`}
                    >
                      {link.label}
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  aria-label="ፍለጋ"
                  title="ፍለጋ (Ctrl+K)"
                  onClick={() => setSearchOpen(true)}
                  className="p-2 text-white/90 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setBookOpened(false);
                    setStudentGateOpen(true);
                    if (currentPage !== 'home') {
                      onNavigate('home');
                    }
                  }}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#FBF4E2] hover:bg-white text-[#143A6B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  የተማሪ መግቢያ
                </button>
                <button
                  type="button"
                  aria-label="Toggle public navigation menu"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  className="p-2 text-white border border-white/30 rounded-lg cursor-pointer md:hidden"
                >
                  {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-white/15 bg-[#0F2D54] px-4 py-3 flex flex-col gap-1 text-sm font-medium"
          >
            {(isApprovedStudent
              ? [
                  ...navLinks,
                  { id: 'gallery' as const, label: 'የፎቶ ማህደር' },
                  { id: 'contact' as const, label: 'ያግኙን' },
                ]
              : [
                  ...visitorNavLinks,
                  { id: 'gallery' as const, label: 'የፎቶ ማህደር' },
                  { id: 'parent' as const, label: 'የወላጅ መከታተያ' },
                  { id: 'register' as const, label: 'አባልነት ምዝገባ' },
                ]
            ).map((item) => {
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.id)}
                  className={`py-2.5 text-left border-b border-white/10 last:border-b-0 cursor-pointer ${
                    active ? 'text-white font-semibold' : 'text-white/85'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {isApprovedStudent && (
              <button
                type="button"
                onClick={openStudentChat}
                className="py-2.5 text-left text-amber-300 font-semibold border-t border-white/10 inline-flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <MessagesSquare className="w-4 h-4" />
                  <span>የተማሪዎች ውይይት (ቡድን እና የግል)</span>
                </span>
                {unreadChatCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums bg-emerald-400 text-[#1F1915] rounded-full">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
          </nav>
        )}
        <div aria-hidden="true" className="hareg-band" />
      </header>

      {/* ===================================================================
          PAGE 1: SACRED BRANA BOOK HOME PAGE ("መጽሐፉን ክፈት") + LANDING SECTIONS
         =================================================================== */}
      {currentPage === 'home' && (
        <main className="flex-1 flex flex-col">
          {!bookOpened || !isApprovedStudent ? (
            studentGateOpen ? (
              <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B3266] via-[#2C2117] to-[#24170E] px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                <img
                  src={ASSETS.studentGateBackdrop}
                  alt="የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት እና ማኅበረ ካህናት ጉባኤ"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#071D3D]/55 via-[#14110E]/45 to-[#14110E]/85"
                />
                <div className="relative z-10 w-full flex items-center justify-center">
                  <StudentAuthGate
                    initialMode="login"
                    registrationPaymentConfig={registrationPaymentConfig}
                    externalPendingAccount={pendingStudentAccount}
                    onPendingAccountRegistered={onPendingStudentAccount}
                    onClearPendingAccount={onClearPendingStudentAccount}
                    onAuthenticated={(session, options) => {
                      onStudentSignInSuccess(session, options);
                      setStudentGateOpen(false);
                      setBookOpened(true);
                    }}
                    onClose={() => setStudentGateOpen(false)}
                    titleOverride="መጽሐፉን ለመክፈት ይግቡ ወይም ይመዝገቡ"
                  />
                </div>
              </div>
            ) : (
              /* Centered Architectural Exhibition Hero + Panoramic Sanctuary Visual + Utility Ribbon */
              <section className="bg-[#FBF9F5] border-b border-[#E5DEC9]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 sm:pt-14 sm:pb-12 space-y-10">
                  {/* Centered Editorial Value Proposition */}
                  <div className="max-w-3xl mx-auto text-center space-y-5">
                    <div className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-[#8B1E1E]">
                      <EthiopianCrossMark className="w-4 h-4 shrink-0" />
                      <span>በስመ አብ ወወልድ ወመንፈስ ቅዱስ አሐዱ አምላክ</span>
                    </div>

                    <h1 className="text-[clamp(2rem,4vw,3.4rem)] font-bold text-[#143A6B] leading-[1.18] tracking-tight text-balance">
                      {t.brandFull}
                    </h1>

                    <p className="text-base sm:text-lg text-[#3D3329] leading-relaxed max-w-2xl mx-auto">
                      በሃይማኖት፣ በምግባርና በቅዱስ ያሬድ ዜማ የታነጸ ትውልድ ማፍራት — የመንፈሳዊ ትምህርቶች፣ የፈተናና ውጤት፣ የመዝሙራት እና የጉባኤ መርሐግብር ዲጂታል ማዕከል።
                    </p>

                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (canOpenBook) {
                            setBookOpened(true);
                          } else {
                            setStudentGateOpen(true);
                          }
                        }}
                        className="px-7 py-3.5 text-sm sm:text-base font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] shadow-sm transition-colors inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BookOpen className="w-5 h-5" />
                        <span>መጽሐፉን ክፈት</span>
                      </button>

                      {!isApprovedStudent && (
                        <button
                          type="button"
                          onClick={() => go('register')}
                          className="px-6 py-3.5 text-sm font-semibold bg-white border border-[#D4C29E] text-[#143A6B] rounded-lg hover:border-[#143A6B] hover:bg-[#F3E7C9]/50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4 text-[#8B1E1E]" />
                          <span>አባልነት ምዝገባ</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => go('parent')}
                        className="px-4 py-3 text-sm font-semibold text-[#143A6B] hover:text-[#8B1E1E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>የወላጅ መከታተያ</span>
                      </button>
                    </div>

                    <div className="pt-1 text-xs sm:text-sm text-[#5C4E3D]">
                      {isApprovedStudent && studentSession ? (
                        <p className="font-semibold text-emerald-800">
                          ተማሪ፡ {studentSession.fullName} ·{' '}
                          <span className="font-mono tabular-nums">{studentSession.phone}</span>
                        </p>
                      ) : (
                        <p>
                          የመጽሐፉ ዲጂታል ትምህርቶችና ፈተናዎች ለተመዘገቡና ለጸደቁ ተማሪዎች ክፍት ናቸው
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Panoramic Sanctuary Focal Visual Frame */}
                  <div className="relative h-[260px] sm:h-[360px] lg:h-[420px] rounded-2xl overflow-hidden border border-[#E5DEC9] bg-[#143A6B] flex flex-col justify-end">
                    <img
                      src={ASSETS.heroSanctuary}
                      alt="በመሰራት ላይ ያለው የደብረ ታቦር ቅዱስ ሚካኤል ህንጻ ቤተክርስቲያን"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A1D38]/90 via-[#0A1D38]/25 to-transparent"
                    />
                    <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                      <div className="space-y-1">
                        <p className="text-lg sm:text-2xl font-bold leading-snug">
                          በመሰራት ላይ ያለው የደብረ ታቦር ቅዱስ ሚካኤል ህንጻ ቤተክርስቲያን
                        </p>
                      </div>
                      <span className="w-12 h-12 rounded-full bg-[#FAF7F0] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
                        <EthiopianCrossMark className="w-full h-full border-0" />
                      </span>
                    </div>
                  </div>
                </div>

                {/* Full-Width 4-Column Operational Utility Strip */}
                <div className="border-t border-[#E5DEC9] bg-white">
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DEC9]">
                    <div className="py-5 sm:px-6 first:sm:pl-0 flex items-center justify-between lg:block gap-2">
                      <p className="text-xs font-medium text-[#5C4E3D]">ሳምንታዊ ጉባኤ</p>
                      <p className="text-sm font-bold text-[#143A6B] tabular-nums mt-1">
                        ዘወትር እሑድ 2:00 – 5:30
                      </p>
                    </div>
                    <div className="py-5 sm:px-6 flex items-center justify-between lg:block gap-2">
                      <p className="text-xs font-medium text-[#5C4E3D]">መደበኛ እና የርቀት ትምህርት</p>
                      <p className="text-sm font-bold text-[#143A6B] mt-1">
                        መደበኛ፡ ቅዳሜና እሑድ · የርቀት፡ በቅርቡ
                      </p>
                    </div>
                    <div className="py-5 sm:px-6 flex items-center justify-between lg:block gap-2">
                      <p className="text-xs font-medium text-[#5C4E3D]">የትምህርት እርከኖች</p>
                      <p className="text-sm font-bold text-[#143A6B] tabular-nums mt-1">
                        4 ክፍላት (ቀዳማይ – ራብዓይ)
                      </p>
                    </div>
                    <div className="py-5 sm:px-6 last:sm:pr-0 flex items-center justify-between lg:block gap-2">
                      <p className="text-xs font-medium text-[#5C4E3D]">ተቋማዊ አደረጃጀት</p>
                      <p className="text-sm font-bold text-[#8B1E1E] tabular-nums mt-1">
                        7 የአገልግሎት ክፍላት
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )
          ) : (
            <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0B3266] via-[#2C2117] to-[#24170E] px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
              <img
                src={ASSETS.studentGateBackdrop}
                alt="የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት እና ማኅበረ ካህናት ጉባኤ"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-[#071D3D]/55 via-[#14110E]/45 to-[#14110E]/85"
              />
              <div className="relative z-10 w-full flex items-center justify-center">
                {renderBranaBookShell(
              `${studentCurriculum.labelAm} · የተማሪ ማውጫ መግቢያ`,
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#DFCFAF]">
                {/* Left Page: Student Class Summary & Primary CTA */}
                <div className="bg-[#FAF7F0] p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-[#8B1E1E] mb-1">
                        የጸደቀ የተማሪ መለያ · {studentCurriculum.labelAm}
                      </p>
                      <h2 className="text-2xl font-bold text-[#143A6B] flex items-center gap-2">
                        <span>{t.hero.title}</span>
                        <EthiopianCrossMark className="w-5 h-5 shrink-0" />
                      </h2>
                      <ManuscriptFiligreeDivider compact className="mt-1.5 max-w-xs" />
                    </div>

                    <div className="bg-white border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] text-sm">
                      <div className="px-4 py-3 flex items-center justify-between gap-2">
                        <span className="text-[#52473A]">የተማሪ ክፍል</span>
                        <span className="font-bold text-[#143A6B]">{studentCurriculum.labelAm}</span>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-2">
                        <span className="text-[#52473A]">የትምህርት መርሐ ግብር</span>
                        <span
                          className={`font-bold text-xs ${
                            studentStudyMode === 'distance' ? 'text-amber-800' : 'text-emerald-800'
                          }`}
                        >
                          {studentStudyMode === 'distance'
                            ? 'የርቀት (Coming Soon)'
                            : 'መደበኛ (ቅዳሜ እና እሑድ)'}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-2">
                        <span className="text-[#5C4E3D]">ጠቅላላ ትምህርቶች</span>
                        <span className="font-mono font-bold text-[#1F1915] tabular-nums">
                          {classScopedTeachings.length}
                        </span>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between gap-2">
                        <span className="text-[#5C4E3D]">ክፍት ፈተናዎች</span>
                        <span className="font-mono font-bold text-[#8B1E1E] tabular-nums">
                          {classPublishedExams.length}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => go('teachings')}
                      className="w-full px-5 py-3 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>የ{studentCurriculum.labelAm} ትምህርቶችን ጀምር</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInitialPortalTab(null);
                        go('exams');
                      }}
                      className="w-full px-5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-[#DFCFAF] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <GraduationCap className="w-4 h-4 text-[#8B1E1E]" />
                      <span>ፈተናዎች፣ ውጤት እና የተማሪ ፖርታል</span>
                    </button>
                    <button
                      type="button"
                      onClick={openStudentChat}
                      className="w-full px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#FBF4E2] border border-[#C9973E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MessagesSquare className="w-4 h-4 text-[#0B53A6]" />
                      <span>የተማሪዎች ውይይት (ቡድን እና የግል)</span>
                      {unreadChatCount > 0 && (
                        <span className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums">
                          · {unreadChatCount} አዲስ
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Right Page: Brana Parchment Reading Page */}
                <div className="bg-[#FFFDF7] p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <p className="text-xs sm:text-sm font-bold text-[#8B1E1E] text-center border-b border-[#DFCFAF] pb-3">
                      ❖ በሃይማኖትና በምግባር የታነጸ ትውልድ ❖
                    </p>
                    <h3 className="text-xl font-bold text-[#0B53A6]">
                      ስለ ደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት
                    </h3>
                    <p className="text-sm sm:text-base leading-loose text-[#2C241E]">
                      ሰንበት ትምህርት ቤታችን ሕጻናት፣ ወጣቶችና ጎልማሶች የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያንን
                      ትምህርተ ሃይማኖት፣ ቅዱሳት መጻሕፍትን፣ የቅዱስ ያሬድን መዝሙርና መልካም ሥነ ምግባርን በቀላሉ
                      የሚማሩበት መንፈሳዊ ቤት ነው።
                    </p>
                    <p className="text-sm leading-relaxed text-[#3D3329] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-4">
                      «ልጄ ሆይ ትምህርቴን አትርሳ፥ ልብህም ትእዛዜን ይጠብቅ» (ምሳሌ ፫፥፩)
                    </p>
                  </div>

                  <div className="border-t border-[#DFCFAF] pt-4 text-xs sm:text-sm text-[#5C4E3D]">
                    <p className="inline-flex items-center gap-2 font-medium text-[#0B53A6]">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>{t.utility.gubaeHours} · ደብረ ታቦር</span>
                    </p>
                  </div>
                </div>
              </div>,
              { isHomeIndex: true }
            )}
              </div>
            </div>
          )}

          {(!bookOpened || !isApprovedStudent) && !studentGateOpen && (
            <PublicLandingSections
              events={events}
              onNavigate={go}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenStudentGate={() => setStudentGateOpen(true)}
              isApprovedStudent={isApprovedStudent}
            />
          )}
        </main>
      )}

      {/* ===================================================================
          LOCKED ACCESS GATE FOR UNREGISTERED / UNAPPROVED VISITORS
         =================================================================== */}
      {!isApprovedStudent &&
        (currentPage === 'teachings' ||
          currentPage === 'exams' ||
          currentPage === 'mezmurs') && (
          <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
            <div className="w-full max-w-3xl space-y-4">
              <div className="bg-[#FDF1D6] border-2 border-[#8B1E1E]/35 rounded-lg p-4 text-center space-y-1">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ❖ የተዘጋ አገልግሎት · የጸደቀ የተማሪ መለያ ያስፈልጋል ❖
                </p>
                <p className="text-sm text-[#2C241E]">
                  ይህንን አገልግሎት ለማግኘት መጀመሪያ ተመዝግበው በአስተዳዳሪ የጸደቀ የተማሪ መለያ ሊኖርዎት ይገባል።
                </p>
              </div>
              <StudentAuthGate
                initialMode="login"
                registrationPaymentConfig={registrationPaymentConfig}
                onAuthenticated={(session, options) => {
                  onStudentSignInSuccess(session, options);
                  setBookOpened(true);
                }}
                onClose={() => go('home')}
                titleOverride="የተማሪ መለያ ማረጋገጫ — መግቢያ ወይም ምዝገባ"
              />
            </div>
          </main>
        )}

      {/* ===================================================================
          PAGE 2: EDUCATION SECTION (TEACHINGS + STUDENT EXAMS & RESULTS /100)
         =================================================================== */}
      {isApprovedStudent && (currentPage === 'teachings' || currentPage === 'exams') && (
        <main className="flex-1">
          {!isShowingExams && openedTeaching ? (
            renderBranaBookShell(
              `❖ ምዕራፍ ${openedTeaching.lessonOrder || '፩'} · ${openedTeaching.titleAm} ❖`,
              <article className="bg-[#FFFDF7] flex flex-col">
                {/* Top Reading Action Strip */}
                <div className="bg-[#FBF4E2]/80 px-5 sm:px-8 py-3.5 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTeachingId(null)}
                    className="px-3.5 py-1.5 text-xs sm:text-sm font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>ወደ ትምህርቶች ዝርዝር</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="የጽሑፍ መጠን"
                      className="inline-flex items-center border border-[#D4C29E] rounded-md overflow-hidden bg-[#FFFDF7]"
                    >
                      {(
                        [
                          { id: 'sm', label: 'A-' },
                          { id: 'base', label: 'A' },
                          { id: 'lg', label: 'A+' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setReaderFontScale(opt.id)}
                          className={`px-2 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                            readerFontScale === opt.id
                              ? 'bg-[#143A6B] text-white'
                              : 'text-[#3D3329] hover:bg-[#F3E7C9]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {subjectScopedTeachings.length > 1 && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={openedTeachingIndex <= 0}
                          onClick={() => {
                            if (openedTeachingIndex > 0) {
                              setActiveTeachingId(subjectScopedTeachings[openedTeachingIndex - 1].id);
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>ቀዳሚ</span>
                        </button>
                        <span className="text-xs font-mono text-[#5C4E3D] tabular-nums px-1">
                          {openedTeachingIndex + 1}/{subjectScopedTeachings.length}
                        </span>
                        <button
                          type="button"
                          disabled={openedTeachingIndex >= subjectScopedTeachings.length - 1}
                          onClick={() => {
                            if (openedTeachingIndex < subjectScopedTeachings.length - 1) {
                              setActiveTeachingId(subjectScopedTeachings[openedTeachingIndex + 1].id);
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>ቀጣይ</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={downloadingTeachingId === openedTeaching.id}
                      onClick={async () => {
                        setDownloadingTeachingId(openedTeaching.id);
                        try {
                          await downloadTeachingPdf(openedTeaching);
                        } finally {
                          setDownloadingTeachingId(null);
                        }
                      }}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingTeachingId === openedTeaching.id
                          ? 'PDF በመዘጋጀት ላይ...'
                          : 'PDF አውርድ'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyTeaching(openedTeaching)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === openedTeaching.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{t.mezmurs.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>ጽሑፉን ቅዳ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Scrollable Standalone Brana Reading Page */}
                <div
                  ref={teachingScrollRef}
                  className="p-6 sm:p-10 lg:px-14 lg:py-10 max-h-[64vh] sm:max-h-[68vh] overflow-y-auto brana-scroll space-y-6"
                >
                  <div className="border-b border-[#DFCFAF] pb-5 space-y-2.5 text-center sm:text-left">
                    <p className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                      ❖{' '}
                      {openedTeaching.subject
                        ? getSubjectLabel(openedTeaching.subject)
                        : categoryLabel(openedTeaching.category)}{' '}
                      · <span className="tabular-nums">{openedTeaching.publishedDate}</span> ❖
                    </p>
                    <h1 className="text-2xl sm:text-4xl font-bold text-[#0B53A6] leading-snug text-balance">
                      {openedTeaching.titleAm}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#5C4E3D] font-medium">
                      አዘጋጅ፡ {openedTeaching.authorName}
                    </p>
                  </div>

                  {openedTeaching.summaryAm && (
                    <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-4 sm:p-5 text-sm sm:text-base text-[#2C241E] leading-relaxed max-w-3xl">
                      <span className="font-bold text-[#8B1E1E] mr-1.5">ማጠቃለያ፡</span>
                      {openedTeaching.summaryAm}
                    </div>
                  )}

                  <div className={`whitespace-pre-wrap text-[#1F1915] max-w-3xl ${teachingBodyFontClass}`}>
                    {openedTeaching.bodyAm}
                  </div>

                  <MediaEmbedPlayer
                    audioUrl={openedTeaching.audioUrl}
                    videoUrl={openedTeaching.videoUrl}
                    title={openedTeaching.titleAm}
                  />

                  {openedTeachingLinkedExam && (
                    <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-4 space-y-2.5 max-w-3xl">
                      <p className="text-xs font-bold text-[#8B1E1E]">
                        ❖ ተያያዥ ፈተና ❖
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPendingExamId(openedTeachingLinkedExam.id);
                            go('exams');
                          }}
                          className="px-3.5 py-2 text-xs sm:text-sm font-semibold bg-[#8B1E1E] text-white hover:bg-[#6E1717] rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <GraduationCap className="w-4 h-4 shrink-0" />
                          <span>ተያያዥ ፈተና ውሰድ፡ {openedTeachingLinkedExam.title}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#DFCFAF] pt-5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#5C4E3D]">
                    <span className="inline-flex items-center gap-2 font-medium text-[#0B53A6]">
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>
                        {categoryLabel(openedTeaching.category)} · {openedTeaching.titleAm}
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            )
          ) : (
            isShowingExams ? (
              renderBranaBookShell(
                '❖ ምዕራፍ ፪ · የትምህርት ክፍል ❖',
                <div className="p-4 sm:p-6 md:p-7 bg-[#FFFDF7]">
                  <StudentExamPortal
                    user={user}
                    onGoogleSignIn={onGoogleSignIn}
                    onSignOut={onSignOut}
                    studentSession={studentSession}
                    studentAccount={studentAccount}
                    studentDelegate={studentDelegate}
                    onStudentSignInSuccess={onStudentSignInSuccess}
                    onStudentSignOut={onStudentSignOut}
                    exams={publishedExams}
                    submissions={studentSubmissions}
                    studentResults={studentResults}
                    resultVisibility={resultVisibility}
                    monthlyDuesConfig={monthlyDuesConfig}
                    attendanceRecords={studentAttendance}
                    absenceRequests={studentAbsenceRequests}
                    certificates={studentCertificates}
                    assignments={openAssignments}
                    assignmentSubmissions={studentAssignmentSubmissions}
                    contributions={studentContributions}
                    paymentSubmissions={studentPaymentSubmissions}
                    personalAlerts={studentPersonalAlerts}
                    myQuestions={studentMyQuestions}
                    faqQuestions={publicFaqQuestions}
                    studentDirectory={studentDirectory}
                    chatGroupRooms={chatGroupRooms}
                    chatDirectRooms={chatDirectRooms}
                    chatReadMap={chatReadMap}
                    unreadChatCount={unreadChatCount}
                    onMarkChatRoomRead={onMarkChatRoomRead}
                    hideExamsTab={!hasAnnouncedExams}
                    initialExamId={pendingExamId}
                    onConsumeInitialExam={() => setPendingExamId(null)}
                    initialTab={initialPortalTab}
                    onConsumeInitialTab={() => setInitialPortalTab(null)}
                  />
                </div>
              )
            ) : (
              renderBranaBookShell(
                '❖ ምዕራፍ ፩ · መንፈሳዊ ትምህርቶች ❖',
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#DFCFAF]">
                  {/* Left Page: Student Class Subjects in Exact Two-Page Brana Spread Style */}
                  <div className="bg-[#FBF4E2]/70 p-6 sm:p-8 space-y-5">
                    <div>
                      <p className="text-xs font-bold text-[#8B1E1E] mb-1">
                        ❖ {studentCurriculum.labelAm} · የትምህርት ዓይነቶች ❖
                      </p>
                      <h1 className="text-2xl font-bold text-[#0B53A6]">
                        {studentCurriculum.labelAm}
                      </h1>
                    </div>

                    {studentCurriculum.subjects.length === 0 ? (
                      <div className="border border-dashed border-[#D4C29E] rounded-lg bg-[#FFFDF7] p-6 text-center space-y-2">
                        <BookOpen className="w-7 h-7 text-[#8B1E1E]/70 mx-auto" />
                        <p className="text-sm font-bold text-[#1F1915]">
                          ለ{studentCurriculum.labelAm} የትምህርት ዓይነቶች ገና በአስተዳዳሪ አልተሞሉም።
                        </p>
                        <p className="text-xs text-[#5C4E3D] leading-relaxed">
                          አስተዳዳሪው የዚህን ክፍል ትምህርቶች (ለምሳሌ፡ ትምህርተ ሃይማኖት) ሲያስገባ በ{studentCurriculum.labelAm} የተመዘገቡ ተማሪዎች ሁሉ እዚህ በራሱ ያዩታል።
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden">
                        {studentCurriculum.subjects.map((subj, idx) => {
                          const ethNum = ['፩', '፪', '፫', '፬', '፭', '፮', '፯', '፰', '፱', '፲'][idx] || String(idx + 1);
                          const count = subjectTeachingCounts[subj.key] || 0;
                          const isActive = selectedSubjectKey === subj.key;
                          return (
                            <button
                              key={subj.key}
                              type="button"
                              onClick={() => {
                                setActiveTeachingId(null);
                                setSelectedSubjectKey((prev) =>
                                  prev === subj.key ? 'all' : subj.key
                                );
                              }}
                              className={`w-full p-4 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer group ${
                                isActive ? 'bg-[#0B53A6] text-white' : 'hover:bg-[#0B53A6]/5'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <BookOpen
                                  className={`w-5 h-5 shrink-0 ${
                                    isActive ? 'text-amber-200' : 'text-[#0B53A6]'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm sm:text-base font-bold ${
                                      isActive
                                        ? 'text-white'
                                        : 'text-[#1F1915] group-hover:text-[#0B53A6]'
                                    }`}
                                  >
                                    {ethNum}. {subj.labelAm}
                                  </p>
                                  <p
                                    className={`text-xs truncate ${
                                      isActive ? 'text-white/85' : 'text-[#5C4E3D]'
                                    }`}
                                  >
                                    {subj.descriptionAm} ·{' '}
                                    <span className="tabular-nums">{count} ትምህርት</span>
                                    {subj.teacherName ? (
                                      <span
                                        className={`font-semibold ${
                                          isActive ? 'text-amber-200' : 'text-[#0B53A6]'
                                        }`}
                                      >
                                        {' '}
                                        · መምህር፡ {subj.teacherName}
                                      </span>
                                    ) : null}
                                  </p>
                                </div>
                              </div>
                              <ArrowRight
                                className={`w-4 h-4 shrink-0 ${
                                  isActive ? 'text-white' : 'text-[#0B53A6]'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right Page: Filtered Teachings List for Selected Subject */}
                  <div className="bg-[#FFFDF7] p-6 sm:p-8 flex flex-col space-y-5">
                    <div className="border-b border-[#DFCFAF] pb-4">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#8B1E1E]">
                          ❖{' '}
                          {activeSubjectDef
                            ? activeSubjectDef.labelAm
                            : `ሁሉም የ${studentCurriculum.labelAm} ትምህርቶች`}{' '}
                          ❖
                        </p>
                        <h2 className="text-xl font-bold text-[#0B53A6] mt-0.5">
                          {activeSubjectDef
                            ? `${activeSubjectDef.labelAm} (${subjectScopedTeachings.length})`
                            : `የትምህርቶች ዝርዝር (${subjectScopedTeachings.length})`}
                        </h2>
                      </div>
                    </div>

                    {dataLoading && classScopedTeachings.length === 0 ? (
                      <div className="space-y-3 animate-pulse">
                        <div className="h-20 bg-[#F3E7C9]/70 rounded-md" />
                        <div className="h-20 bg-[#F3E7C9]/70 rounded-md" />
                      </div>
                    ) : subjectScopedTeachings.length === 0 ? (
                      <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-6 text-center space-y-2.5 my-auto">
                        <BookOpen className="w-7 h-7 text-[#0B53A6]/65 mx-auto" />
                        <p className="text-sm font-semibold text-[#1F1915]">
                          {activeSubjectDef
                            ? `በ«${activeSubjectDef.labelAm}» ገና የተጫነ ትምህርት የለም።`
                            : t.teachings.empty}
                        </p>
                        <p className="text-xs text-[#5C4E3D] leading-relaxed">
                          {activeSubjectDef
                            ? activeSubjectDef.descriptionAm
                            : 'የትምህርት ክፍሉ ትምህርቶችን ሲያስገባ እዚህ ዝርዝር ውስጥ ይታያሉ።'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="text-xs text-[#5C4E3D]">
                          ማንበብ የሚፈልጉትን ትምህርት ሲነኩ በራሱ ገጽ ለብቻው ይከፈታል።
                        </p>
                        <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] overflow-hidden bg-[#FFFDF7] max-h-[420px] overflow-y-auto brana-scroll">
                          {subjectScopedTeachings.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveTeachingId(item.id)}
                              className="w-full text-left p-4 hover:bg-[#0B53A6]/5 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="text-xs text-[#8B1E1E] flex flex-wrap items-center gap-1.5">
                                  {item.lessonOrder && (
                                    <>
                                      <span className="font-mono font-bold text-[#0B53A6] tabular-nums">
                                        ምዕራፍ {item.lessonOrder}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                    </>
                                  )}
                                  <span className="font-semibold">
                                    {item.subject
                                      ? getSubjectLabel(item.subject)
                                      : categoryLabel(item.category)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">{item.publishedDate}</span>
                                </div>
                                <h3 className="text-sm sm:text-base font-bold leading-snug text-[#1F1915] group-hover:text-[#0B53A6]">
                                  {item.titleAm}
                                </h3>
                                {item.summaryAm && (
                                  <p className="text-xs text-[#5C4E3D] line-clamp-2">
                                    {item.summaryAm}
                                  </p>
                                )}
                              </div>

                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B53A6] whitespace-nowrap shrink-0">
                                <span>አንብብ</span>
                                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )
          )}
        </main>
      )}

      {/* ===================================================================
          PAGE 3: MEZMURS PAGE (LIGHTWEIGHT BRANA HYMNAL CATALOG & READER)
         =================================================================== */}
      {isApprovedStudent && currentPage === 'mezmurs' && (
        <main className="flex-1">
          {renderBranaBookShell(
            '❖ ምዕራፍ ፫ · መዝሙራት ❖',
            <div className="p-5 sm:p-7 space-y-5">
              {/* Compact Header & Search Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-3 min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0B53A6] whitespace-nowrap">
                    {t.mezmurs.title}
                  </h1>
                  <span className="font-mono text-xs tabular-nums text-[#7D6C57] whitespace-nowrap">
                    {filteredMezmurs.length} መዝሙር
                  </span>
                </div>

                <div className="relative w-full sm:w-72 shrink-0">
                  <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={mezmurSearch}
                    onChange={(e) => setMezmurSearch(e.target.value)}
                    placeholder="መዝሙር ወይም ግጥም ይፈልጉ..."
                    className="w-full pl-9 pr-8 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none text-[#1F1915]"
                  />
                  {mezmurSearch && (
                    <button
                      type="button"
                      aria-label="ፍለጋውን አጽዳ"
                      onClick={() => setMezmurSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Clean Editorial Category Tabs */}
              <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF]">
                <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMezmurCategory('all');
                      setActiveMezmurId(null);
                    }}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      mezmurCategory === 'all'
                        ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                        : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
                    }`}
                  >
                    <span>{t.mezmurs.all}</span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        mezmurCategory === 'all' ? 'text-[#0B53A6]/80' : 'text-[#8C7A63]'
                      }`}
                    >
                      {mezmurs.length}
                    </span>
                  </button>

                  {mezmurCategoryOptions.map((cat) => {
                    const active = mezmurCategory === cat.token;
                    return (
                      <button
                        key={cat.token}
                        type="button"
                        onClick={() => {
                          setMezmurCategory(cat.token);
                          setActiveMezmurId(null);
                        }}
                        className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'border-[#0B53A6] text-[#0B53A6] font-semibold'
                            : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915] hover:border-[#D4C29E]'
                        }`}
                      >
                        <span>{cat.label}</span>
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            active ? 'text-[#0B53A6]/80' : 'text-[#8C7A63]'
                          }`}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {dataLoading && mezmurs.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="h-14 bg-[#F3E7C9]/70 rounded-md" />
                  ))}
                </div>
              ) : filteredMezmurs.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Music className="w-7 h-7 text-[#0B53A6]/55 mx-auto" />
                  <p className="text-sm font-medium text-[#3D3329]">{t.mezmurs.empty}</p>
                  <p className="text-xs text-[#6B5A45]">
                    {mezmurSearch
                      ? 'በዚህ ፍለጋ የተገኘ መዝሙር የለም፤ ሌላ ቃል ይሞክሩ ወይም ፍለጋውን ያጽዱ።'
                      : 'በዚህ ክፍል ውስጥ መዝሙራት ሲጨመሩ እዚህ ይታያሉ።'}
                  </p>
                </div>
              ) : !selectedMezmur ? (
                mezmurCategory === 'all' &&
                !mezmurSearch.trim() &&
                groupedPublicMezmurs.length > 1 ? (
                  /* VIEW A1: Collapsible Category Folders (Compact & Easy to Scan Across Many Categories) */
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                      <span className="tabular-nums">
                        {groupedPublicMezmurs.length} ምድቦች · በምድብ ክፍት/ዝግ ማድረግ ይችላሉ
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const allOpen = groupedPublicMezmurs.every((g) =>
                            Boolean(expandedPublicMezmurGroups[g.token])
                          );
                          const next: Record<string, boolean> = {};
                          for (const g of groupedPublicMezmurs) {
                            next[g.token] = !allOpen;
                          }
                          setExpandedPublicMezmurGroups(next);
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] whitespace-nowrap cursor-pointer"
                      >
                        {groupedPublicMezmurs.every((g) =>
                          Boolean(expandedPublicMezmurGroups[g.token])
                        )
                          ? 'ሁሉንም ዝጋ'
                          : 'ሁሉንም ክፈት'}
                      </button>
                    </div>

                    {groupedPublicMezmurs.map((grp) => {
                      const isOpen = Boolean(expandedPublicMezmurGroups[grp.token]);
                      return (
                        <section
                          key={grp.token}
                          className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPublicMezmurGroups((prev) => ({
                                ...prev,
                                [grp.token]: !prev[grp.token],
                              }))
                            }
                            className="w-full px-4 py-3 bg-[#FBF4E2]/70 hover:bg-[#F3E7C9]/60 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4 text-[#0B53A6] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-[#7D6C57] shrink-0" />
                              )}
                              <FolderOpen className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                              <span className="text-sm font-bold text-[#143A6B] truncate">
                                {grp.label}
                              </span>
                            </span>
                            <span className="font-mono text-xs tabular-nums text-[#5C4E3D] shrink-0">
                              {grp.items.length} መዝሙር
                            </span>
                          </button>

                          {isOpen && (
                            <div className="p-3 sm:p-4 border-t border-[#DFCFAF]/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-1">
                              {grp.items.map((mezmur, idx) => (
                                <button
                                  key={mezmur.id}
                                  type="button"
                                  onClick={() => setActiveMezmurId(mezmur.id)}
                                  className="group w-full text-left min-h-[46px] py-2 px-2.5 rounded-md border-b border-[#DFCFAF]/60 hover:bg-[#FBF4E2] transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
                                >
                                  <div className="flex items-baseline gap-2 min-w-0 flex-1">
                                    <span className="font-mono text-xs tabular-nums text-[#8B1E1E]/75 shrink-0">
                                      {String(idx + 1).padStart(2, '0')}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-semibold text-[#1F1915] group-hover:text-[#0B53A6] truncate">
                                        {pickLang(lang, mezmur.titleAm, mezmur.titleEn)}
                                      </p>
                                      {mezmur.seasonAm &&
                                        mezmur.seasonAm.trim() !== grp.label && (
                                          <p className="text-xs text-[#6B5A45] truncate">
                                            {pickLang(lang, mezmur.seasonAm, mezmur.seasonEn)}
                                          </p>
                                        )}
                                    </div>
                                  </div>
                                  <ArrowRight className="w-3.5 h-3.5 text-[#0B53A6]/45 group-hover:text-[#0B53A6] group-hover:translate-x-0.5 transition-all shrink-0" />
                                </button>
                              ))}
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  /* VIEW A2: Spacious 3-Column Scannable Catalog (Single Category or Search Results) */
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
                    {filteredMezmurs.map((mezmur, idx) => (
                      <button
                        key={mezmur.id}
                        type="button"
                        onClick={() => setActiveMezmurId(mezmur.id)}
                        className="group w-full text-left min-h-[52px] py-2.5 px-3 rounded-md border-b border-[#DFCFAF]/75 hover:bg-[#FBF4E2] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-baseline gap-2.5 min-w-0 flex-1">
                          <span className="font-mono text-xs tabular-nums text-[#8B1E1E]/75 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#1F1915] group-hover:text-[#0B53A6] truncate">
                              {pickLang(lang, mezmur.titleAm, mezmur.titleEn)}
                            </p>
                            <p className="text-xs text-[#6B5A45] truncate mt-0.5">
                              {getMezmurCategoryLabel(mezmur, lang)}
                              {mezmur.seasonAm &&
                              mezmur.seasonAm.trim() !== getMezmurCategoryLabel(mezmur, lang)
                                ? ` · ${pickLang(lang, mezmur.seasonAm, mezmur.seasonEn)}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#0B53A6]/45 group-hover:text-[#0B53A6] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )
              ) : (
                /* VIEW B: Focused Lyrics Folio + Compact Quick Switcher */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveMezmurId(null)}
                      className="px-3 py-1.5 text-xs sm:text-sm font-medium text-[#0B53A6] hover:bg-[#FBF4E2] rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>ሁሉም መዝሙራት ({filteredMezmurs.length})</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <div
                        role="group"
                        aria-label="የግጥም መጠን"
                        className="inline-flex items-center border border-[#D4C29E] rounded-md overflow-hidden bg-[#FFFDF7]"
                      >
                        {(
                          [
                            { id: 'sm', label: 'A-' },
                            { id: 'base', label: 'A' },
                            { id: 'lg', label: 'A+' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReaderFontScale(opt.id)}
                            className={`px-2 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                              readerFontScale === opt.id
                                ? 'bg-[#143A6B] text-white'
                                : 'text-[#3D3329] hover:bg-[#F3E7C9]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyLyrics(selectedMezmur)}
                        className="px-3.5 py-1.5 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedId === selectedMezmur.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{t.mezmurs.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>{t.mezmurs.copyLyrics}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Desktop Quick Hymnal Index Sidebar */}
                    <aside className="hidden lg:block lg:col-span-4 border border-[#DFCFAF] rounded-lg bg-[#FBF4E2]/45 overflow-hidden">
                      <div className="max-h-[500px] overflow-y-auto divide-y divide-[#DFCFAF]/60">
                        {filteredMezmurs.map((mezmur, idx) => {
                          const isSelected = selectedMezmur.id === mezmur.id;
                          return (
                            <button
                              key={mezmur.id}
                              type="button"
                              onClick={() => setActiveMezmurId(mezmur.id)}
                              className={`w-full text-left min-h-[42px] px-3.5 py-2.5 flex items-center gap-2.5 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#0B53A6] text-white'
                                  : 'text-[#1F1915] hover:bg-[#FBF4E2]'
                              }`}
                            >
                              <span
                                className={`font-mono text-xs tabular-nums shrink-0 ${
                                  isSelected ? 'text-amber-200' : 'text-[#8B1E1E]/75'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="text-sm font-medium truncate">
                                {pickLang(lang, mezmur.titleAm, mezmur.titleEn)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </aside>

                    {/* Serene Reading Folio */}
                    <article className="lg:col-span-8 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 sm:p-8 space-y-6">
                      <header className="pb-4 border-b border-[#DFCFAF] space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A45]">
                          <span className="font-semibold text-[#8B1E1E]">
                            {getMezmurCategoryLabel(selectedMezmur, lang)}
                          </span>
                          {selectedMezmur.seasonAm &&
                            selectedMezmur.seasonAm.trim() !==
                              getMezmurCategoryLabel(selectedMezmur, lang) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{pickLang(lang, selectedMezmur.seasonAm, selectedMezmur.seasonEn)}</span>
                            </>
                          )}
                          {selectedMezmur.composerAm && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{pickLang(lang, selectedMezmur.composerAm, selectedMezmur.composerEn)}</span>
                            </>
                          )}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-bold text-[#0B53A6] text-balance">
                          {pickLang(lang, selectedMezmur.titleAm, selectedMezmur.titleEn)}
                        </h2>
                      </header>

                      <pre className={`max-w-prose whitespace-pre-wrap font-sans text-[#1F1915] ${mezmurBodyFontClass}`}>
                        {selectedMezmur.lyricsAm}
                      </pre>

                      <MediaEmbedPlayer
                        audioUrl={selectedMezmur.audioUrl}
                        videoUrl={selectedMezmur.videoUrl}
                        title={selectedMezmur.titleAm}
                      />

                      {filteredMezmurs.length > 1 && (
                        <div className="pt-5 border-t border-[#DFCFAF] flex items-center justify-between gap-3">
                          <button
                            type="button"
                            disabled={selectedMezmurIndex <= 0}
                            onClick={() => {
                              if (selectedMezmurIndex > 0) {
                                setActiveMezmurId(filteredMezmurs[selectedMezmurIndex - 1].id);
                              }
                            }}
                            className="px-3.5 py-2 text-xs sm:text-sm font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>ቀዳሚ</span>
                          </button>

                          <span className="font-mono text-xs tabular-nums text-[#6B5A45]">
                            {selectedMezmurIndex + 1} / {filteredMezmurs.length}
                          </span>

                          <button
                            type="button"
                            disabled={selectedMezmurIndex < 0 || selectedMezmurIndex >= filteredMezmurs.length - 1}
                            onClick={() => {
                              if (selectedMezmurIndex >= 0 && selectedMezmurIndex < filteredMezmurs.length - 1) {
                                setActiveMezmurId(filteredMezmurs[selectedMezmurIndex + 1].id);
                              }
                            }}
                            className="px-3.5 py-2 text-xs sm:text-sm font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>ቀጣይ</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </article>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* ===================================================================
          PAGE 4: SCHEDULE & NOTICES PAGE (PUBLIC BRANA CHRONICLE FOLIO)
         =================================================================== */}
      {currentPage === 'schedule' && (
        <main className="relative flex-1 overflow-hidden bg-gradient-to-br from-[#0B3266] via-[#2C2117] to-[#24170E]">
          <img
            src={ASSETS.studentGateBackdrop}
            alt="የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት እና ማኅበረ ካህናት ጉባኤ"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#071D3D]/55 via-[#14110E]/45 to-[#14110E]/85"
          />
          <div className="relative z-10 w-full">
          {renderBranaBookShell(
            '❖ ምዕራፍ ፬ · መርሐ ግብርና ጉባኤያት ክፍል ❖',
            <div className="p-5 sm:p-7 md:p-8 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DFCFAF]">
                <div>
                  <p className="text-xs font-bold text-[#8B1E1E] mb-1">
                    ❖ {t.schedule.kicker} ❖
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#0B53A6]">
                    {t.schedule.title}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'gubae', 'feast', 'pilgrimage', 'notice'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEventFilter(type)}
                      className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        eventFilter === type
                          ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                          : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                      }`}
                    >
                      {t.schedule[type]}
                    </button>
                  ))}
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="border border-[#DFCFAF] rounded-md p-8 text-center text-sm text-[#5C4E3D] bg-[#FBF4E2]/60">
                  {t.schedule.empty}
                </div>
              ) : (
                <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FFFDF7]">
                  {filteredEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-start ${
                        ev.isHighlighted ? 'bg-[#FDF1D6]/70' : 'hover:bg-[#FBF4E2]/60'
                      }`}
                    >
                      <div className="md:col-span-3">
                        <p className="font-mono text-xs font-bold text-[#0B53A6] tabular-nums">
                          {ev.eventDate}
                        </p>
                        <p className="text-xs text-[#5C4E3D] mt-1">
                          {pickLang(lang, ev.timeLabelAm, ev.timeLabelEn)}
                        </p>
                      </div>
                      <div className="md:col-span-6">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D] mb-1">
                          <span className="font-semibold text-[#8B1E1E]">
                            {eventTypeLabel(ev.eventType)}
                          </span>
                          {ev.isHighlighted && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#8B1E1E]">
                                ❖ {t.schedule.highlighted} ❖
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="text-lg font-bold text-[#1F1915] mb-1">
                          {pickLang(lang, ev.titleAm, ev.titleEn)}
                        </h2>
                        <p className="text-sm text-[#4A3E31] leading-relaxed">
                          {pickLang(lang, ev.descriptionAm, ev.descriptionEn)}
                        </p>
                      </div>
                      <div className="md:col-span-3 md:text-right text-xs text-[#5C4E3D] font-medium">
                        {pickLang(lang, ev.locationAm, ev.locationEn)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-[#DFCFAF]">
                <ClassTimetableSection
                  entries={classTimetables}
                  canEdit={false}
                  defaultClassLevel={studentClassLevel || 'kedamay'}
                />
              </div>

              <div className="pt-4 border-t border-[#DFCFAF]">
                <ServiceRosterSection
                  rosters={serviceRosters}
                  canEdit={false}
                  studentClassLevel={studentClassLevel || undefined}
                />
              </div>
            </div>
          )}
          </div>
        </main>
      )}

      {/* ===================================================================
          DEDICATED SPIRITUAL CALENDAR PAGE (#/calendar)
         =================================================================== */}
      {currentPage === 'calendar' && (
        <main className="relative flex-1 overflow-hidden bg-gradient-to-br from-[#0B3266] via-[#2C2117] to-[#24170E]">
          <img
            src={ASSETS.studentGateBackdrop}
            alt="የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት እና ማኅበረ ካህናት ጉባኤ"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#071D3D]/55 via-[#14110E]/45 to-[#14110E]/85"
          />
          <div className="relative z-10 w-full">
            {renderBranaBookShell(
              '❖ ምዕራፍ ፭ · የኢ/ኦ/ተ/ቤ/ክ ባሕረ ሐሳብ ❖',
              <SpiritualCalendarSection compact />
            )}
          </div>
        </main>
      )}

      {/* ===================================================================
          PUBLIC PHOTO GALLERY (#/gallery)
         =================================================================== */}
      {currentPage === 'gallery' && (
        <main className="flex-1">
          {renderBranaBookShell(
            '❖ የፎቶ እና የመንፈሳዊ አገልግሎት ማህደር ❖',
            <div className="p-5 sm:p-7 md:p-8 bg-[#FFFDF7]">
              <GalleryShowcaseSection galleryPhotos={galleryPhotos} />
            </div>
          )}
        </main>
      )}

      {/* ===================================================================
          PUBLIC CONTACT US PAGE (#/contact)
         =================================================================== */}
      {currentPage === 'contact' && (
        <main className="relative flex-1 overflow-hidden bg-gradient-to-br from-[#0B3266] via-[#2C2117] to-[#24170E]">
          <img
            src={ASSETS.studentGateBackdrop}
            alt="የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት እና ማኅበረ ካህናት ጉባኤ"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#071D3D]/55 via-[#14110E]/45 to-[#14110E]/85"
          />
          <div className="relative z-10 w-full">
            {renderBranaBookShell(
              '❖ ያግኙን · የሰንበት ት/ቤቱ ጽ/ቤት ❖',
              <ContactUsSection />
            )}
          </div>
        </main>
      )}

      {/* ===================================================================
          READ-ONLY PARENT PORTAL (#/parent)
         =================================================================== */}
      {currentPage === 'parent' && (
        <main className="flex-1">
          {renderBranaBookShell(
            '❖ የወላጅ / የአሳዳጊ መከታተያ ❖',
            <ParentPortalSection
              onNavigate={go}
              resultVisibility={resultVisibility}
              monthlyDuesConfig={monthlyDuesConfig}
            />
          )}
        </main>
      )}

      {/* ===================================================================
          PAGE 5: STUDENT REGISTRATION FOLIO (STUDENT-ONLY FOCUSED)
         =================================================================== */}
      {currentPage === 'register' && (
        <main className="flex-1">
          {renderBranaBookShell(
            '❖ የተማሪ አባልነት ምዝገባ ❖',
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF]">
              <div className="lg:col-span-7 p-4 sm:p-6 bg-[#FFFDF7]">
                <StudentAuthGate
                  embedded
                  initialMode="register"
                  registrationPaymentConfig={registrationPaymentConfig}
                  onAuthenticated={(session, options) => {
                    onStudentSignInSuccess(session, options);
                    onNavigate('home');
                    setBookOpened(true);
                  }}
                  titleOverride={t.register.title}
                />
              </div>

              <div className="lg:col-span-5 bg-[#FBF4E2]/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <p className="text-xs font-bold text-[#8B1E1E]">
                    ❖ የተማሪ መመሪያ · መጽሐፉን ከከፈቱ በኋላ ❖
                  </p>
                  <h2 className="text-xl font-bold text-[#0B53A6]">
                    አንድ ተማሪ በዚህ መጽሐፍ ምን ምን ይማራል?
                  </h2>
                  <ol className="space-y-3 text-sm text-[#2C241E] border-t border-[#DFCFAF] pt-4">
                    <li className="flex items-start gap-2.5">
                      <span className="font-bold text-[#8B1E1E] shrink-0">፩.</span>
                      <span>መንፈሳዊ ትምህርቶችን በየክፍላቸው በቀላሉ ያነባል።</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-bold text-[#8B1E1E] shrink-0">፪.</span>
                      <span>በተመደቡበት ክፍል (ቀዳማይ–ራብዓይ) ትምህርቶች ፈተና ይወስዳል፤ ውጤቱንም ከ100 ይመለከታል።</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-bold text-[#8B1E1E] shrink-0">፫.</span>
                      <span>የሰንበት ት/ቤት መዝሙራትን ግጥም ያጠናል።</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-bold text-[#8B1E1E] shrink-0">፬.</span>
                      <span>ሳምንታዊ የጉባኤና የበዓላት መርሐግብርን ይከታተላል።</span>
                    </li>
                  </ol>
                </div>

                <div className="space-y-3">
                  <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-4 text-xs text-[#4A3E31] leading-relaxed space-y-1.5">
                    <p className="font-bold text-[#0B53A6]">የትምህርት አማራጮች</p>
                    <p>• መደበኛ፡ ዘወትር ቅዳሜ እና እሑድ (ከ1 ቀን በፊት 11 ሰዓት ማሳሰቢያ)</p>
                    <p className="font-semibold text-[#8B1E1E]">
                      • የርቀት ትምህርት፡ Coming Soon (በቅርቡ ይጀመራል)
                    </p>
                    <p className="font-semibold text-[#8B1E1E]">
                      • የኦንላይን ትምህርት ምዝገባ፡ Coming Soon (በቅርቡ ይጀመራል)
                    </p>
                  </div>

                  <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-4 text-xs text-[#4A3E31] leading-relaxed space-y-1">
                    <p className="font-bold text-[#0B53A6]">የምዝገባ ቅደም ተከተል</p>
                    <p>
                      ስልክ ቁጥር ➔ የይለፍ ቃል ➔ የተማሪ ቅጽ ➔ የአስተዳዳሪ ማጽደቂያ። ከጸደቀ በኋላ በስልክ
                      ቁጥርዎና በይለፍ ቃልዎ መጽሐፉን ወዲያውኑ መክፈት ይችላሉ።
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* Real-time Incoming Broadcast Notification Toast */}
      {isApprovedStudent && liveToastNotif && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] bg-[#FFFDF7] border-2 border-[#0B53A6] rounded-lg shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-2.5 bg-[#0B53A6] text-white flex items-center justify-between gap-2">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-300" />
              <span>አዲስ መልእክት ደርሷል!</span>
            </span>
            <button
              type="button"
              aria-label="ዝጋ"
              onClick={() => setLiveToastNotif(null)}
              className="text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 space-y-2">
            <p className="text-[11px] font-bold text-[#8B1E1E]">
              ከ {liveToastNotif.senderName}
              {liveToastNotif.priority === 'urgent' ? ' · አስቸኳይ' : ''}
            </p>
            <p className="text-sm font-bold text-[#1F1915]">{liveToastNotif.title}</p>
            <p className="text-xs text-[#4A3E31] line-clamp-2">{liveToastNotif.message}</p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  markNotificationRead(liveToastNotif.id);
                  setLiveToastNotif(null);
                  setNotifPanelOpen(true);
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] cursor-pointer"
              >
                ሙሉውን አንብብ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Notifications Drawer / Modal */}
      {isApprovedStudent && notifPanelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="የተማሪዎች መልእክቶች እና ማሳወቂያዎች"
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-6"
        >
          <div className="max-w-2xl w-full rounded-xl overflow-hidden border-2 border-[#0B53A6] bg-[#FFFDF7] shadow-2xl flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 bg-[#0B53A6] text-white flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-200" />
                <div>
                  <h2 className="text-base sm:text-lg font-bold">
                    የተማሪዎች መልእክቶች እና ማሳወቂያዎች
                  </h2>
                  <p className="text-[11px] text-white/80">
                    ያልተነበቡ፡ {unreadNotifications.length} / ጠቅላላ፡ {visibleNotifications.length}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {browserNotifPermission === 'default' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const perm = await requestBrowserNotificationPermission();
                      setBrowserNotifPermission(perm);
                      if (perm === 'granted' && activeWeekendReminder) {
                        void triggerWeekendOsNotificationIfPermitted(activeWeekendReminder);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>የ11:00 ሰዓት ማንቂያ አብራ</span>
                  </button>
                )}
                {unreadNotifications.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 text-white rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>ሁሉንም አንብቤያለሁ</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="ዝጋ"
                  onClick={() => setNotifPanelOpen(false)}
                  className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="brana-page p-4 sm:p-6 overflow-y-auto brana-scroll space-y-3 flex-1">
              {visibleNotifications.length === 0 ? (
                <div className="border border-[#DFCFAF] bg-[#FFFDF7] rounded-lg p-10 text-center space-y-2">
                  <Bell className="w-8 h-8 text-[#0B53A6]/50 mx-auto" />
                  <p className="text-sm font-semibold text-[#1F1915]">
                    እስካሁን የደረሰዎት መልእክት የለም።
                  </p>
                  <p className="text-xs text-[#5C4E3D]">
                    ዋናው አስተዳዳሪ ወይም የሰንበት ት/ቤቱ ክፍላት ለተማሪዎች መልእክት ሲያስተላልፉ እዚህ ይደርስዎታል።
                  </p>
                </div>
              ) : (
                visibleNotifications.map((notif) => {
                  const isRead = isItemRead(notif);
                  return (
                    <div
                      key={notif.id}
                      onClick={() => {
                        if (!isRead) markNotificationRead(notif.id);
                      }}
                      className={`border rounded-lg p-4 sm:p-5 transition-colors space-y-2 ${
                        isRead
                          ? 'bg-[#FFFDF7] border-[#DFCFAF]'
                          : 'bg-[#FBF4E2] border-[#0B53A6] shadow-xs cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {!isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#8B1E1E] inline-block" />
                          )}
                          <span className="px-2 py-0.5 font-bold bg-[#0B53A6]/10 text-[#0B53A6] rounded">
                            {notif.senderName}
                          </span>
                          {notif.isPersonalAlert && notif.alertType && (
                            <span className="px-2 py-0.5 font-bold bg-emerald-50 border border-emerald-300 text-emerald-800 rounded">
                              {ALERT_TYPE_LABELS[notif.alertType]}
                            </span>
                          )}
                          {notif.priority === 'urgent' && (
                            <span className="px-2 py-0.5 font-bold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded">
                              አስቸኳይ
                            </span>
                          )}
                          <span className="text-[#5C4E3D]">
                            {notif.isPersonalAlert
                              ? 'የግል ማሳወቂያ'
                              : notif.targetClassLevel === 'all'
                              ? 'ለሁሉም ክፍሎች'
                              : CLASS_LEVEL_LABELS[normalizeClassLevel(notif.targetClassLevel)]}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#7D6C57] tabular-nums">
                          {formatNotifDate(notif.createdAt)}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-[#1F1915]">{notif.title}</h3>
                      <p className="text-sm text-[#3D3329] leading-relaxed whitespace-pre-line">
                        {notif.message}
                      </p>

                      {!isRead && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              markNotificationRead(notif.id);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-[#0B53A6] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>አንብቤዋለሁ</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Structured Institutional Royal Lapis Footer */}
      <footer className="mt-auto bg-[#143A6B] text-white border-t border-[#0E294D]">
        <div aria-hidden="true" className="hareg-band" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-4 border-b border-white/15">
            <div className="text-center md:text-left space-y-0.5">
              <p className="text-sm font-bold text-white font-editorial">{t.brandShort}</p>
              <p className="text-xs text-white/80">{t.footer.tagline}</p>
            </div>

            <nav
              aria-label="የግርጌ አገናኞች"
              className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 text-xs sm:text-sm"
            >
              <button
                type="button"
                onClick={() => go('gallery')}
                className="px-2.5 py-1.5 rounded-md text-white/90 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>የፎቶ ማህደር</span>
              </button>
              <button
                type="button"
                onClick={() => go('parent')}
                className="px-2.5 py-1.5 rounded-md text-white/90 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>የወላጅ መከታተያ</span>
              </button>
              <button
                type="button"
                onClick={() => go('contact')}
                className="px-2.5 py-1.5 rounded-md text-white/90 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>ያግኙን</span>
              </button>
              <button
                type="button"
                onClick={() => go('register')}
                className="px-2.5 py-1.5 rounded-md text-white/95 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>አባልነት ምዝገባ</span>
              </button>
            </nav>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/75">
            <p className="text-center sm:text-left">© {getCurrentEthiopianYear()} ዓ.ም. {t.footer.rights}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => go('teacher')}
                aria-label="የመምህር መግቢያ"
                className="px-2.5 py-1 rounded-md text-white/80 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>የመምህር መግቢያ</span>
              </button>
              <button
                type="button"
                onClick={() => go('admin')}
                aria-label="የአስተዳደር መግቢያ"
                className="px-2.5 py-1 rounded-md text-white/80 hover:text-white hover:bg-white/15 inline-flex items-center gap-1.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>የአስተዳደር መግቢያ</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      <GlobalSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={(page) => {
          setMobileMenuOpen(false);
          setStudentGateOpen(false);
          onNavigate(page);
        }}
        onSelectTeaching={(teachingId) => {
          setSelectedSubjectKey('all');
          setActiveTeachingId(teachingId);
        }}
        onSelectMezmur={(mezmurId) => {
          setMezmurCategory('all');
          setMezmurSearch('');
          setActiveMezmurId(mezmurId);
        }}
        events={events}
        classTimetables={classTimetables}
        publicFaqQuestions={publicFaqQuestions}
        teachings={publishedTeachings}
        mezmurs={mezmurs}
        isApprovedStudent={isApprovedStudent}
      />
    </div>
  );
}
