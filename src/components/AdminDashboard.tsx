import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Coins,
  GraduationCap,
  Image,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircleQuestion,
  MessageSquare,
  Music,
  Plus,
  Receipt,
  Scale,
  Shield,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../data/educationCurriculum';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../data/departmentWorkspaces';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import { pickLang, UI_COPY } from '../data/translations';
import {
  AdminScaleCounts,
  fetchAdminScaleCounts,
  fetchStudentRegistryStats,
  StudentRegistryStats,
  subscribeAllParentCommentsForStaff,
} from '../services/firestoreService';
import {
  AbsenceRequest,
  AdminRecord,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  ChurchEvent,
  ClassLevelKey,
  ClassSessionLog,
  ClassTimetableEntry,
  ContactMessage,
  ContributionCategory,
  DepartmentAccount,
  DepartmentLock,
  DepartmentMember,
  DeptAccessRequest,
  EmailDispatchLog,
  Exam,
  ExamSubmission,
  GalleryPhoto,
  Language,
  MemberContribution,
  MemberRegistration,
  Mezmur,
  MonthlyDuesConfig,
  OfficialDepartment,
  ParentComment,
  PinResetRequest,
  PropertyItem,
  PropertyLoan,
  RegistrationAccessCode,
  RegistrationPaymentConfig,
  ResultVisibilityConfig,
  SchoolExpense,
  ServiceRosterEntry,
  SpiritualQuestion,
  StudentAccount,
  StudentAnnualResult,
  StudentCertificate,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentPaymentSubmission,
  TeacherAccessRequest,
  TeacherAccount,
  TeacherRecord,
  Teaching,
} from '../types';
import { formatIsoToEthiopianAm, isoDateToEthiopian } from '../utils/ethiopianCalendar';
import { AdminWeeklyAttendanceTrendsChart } from './AdminWeeklyAttendanceTrendsChart';
import { AdminAttendanceSection } from './admin/AdminAttendanceSection';
import { AdminContactInboxSection } from './admin/AdminContactInboxSection';
import {
  AdminContributionsSection,
  FinanceSubTab,
} from './admin/AdminContributionsSection';
import { AdminAccessCodesSection } from './admin/AdminAccessCodesSection';
import { AdminDepartmentsAccessSection } from './admin/AdminDepartmentsAccessSection';
import { AdminEventsSection } from './admin/AdminEventsSection';
import { AdminExamSection } from './admin/AdminExamSection';
import { AdminGallerySection } from './admin/AdminGallerySection';
import { AdminMezmursSection } from './admin/AdminMezmursSection';
import { AdminSpiritualQaSection } from './admin/AdminSpiritualQaSection';
import {
  AdminStudentRecordsSection,
  StudentRecordsSubTab,
} from './admin/AdminStudentRecordsSection';
import { AdminTeachingsSection } from './admin/AdminTeachingsSection';
import { AdminTeachersSection } from './admin/AdminTeachersSection';
import { StudentDossierModal } from './admin/StudentDossierModal';
import { ClassTimetableSection } from './ClassTimetableSection';
import { ServiceRosterSection } from './ServiceRosterSection';
import {
  BranaBookFrame,
  EthiopianCrossMark,
  ManuscriptFiligreeDivider,
} from './ManuscriptOrnaments';
import { StudentNotificationManager } from './StudentNotificationManager';
import { ParentCommentModal } from './ParentCommentModal';

export type AdminTab =
  | 'overview'
  | 'student_records'
  | 'teachers'
  | 'attendance'
  | 'exams'
  | 'contributions'
  | 'content'
  | 'comms'
  | 'access_codes'
  | 'admins';

type ContentSubTab =
  | 'teachings'
  | 'mezmurs'
  | 'events'
  | 'timetable'
  | 'rosters'
  | 'gallery';
type CommsSubTab = 'notifications' | 'parent_comments' | 'qa_desk' | 'contact_inbox';

type NavGroupKey = 'main' | 'academics' | 'finance' | 'content' | 'system';

interface NavItem {
  id: AdminTab;
  label: string;
  icon: React.ReactNode;
  count?: number;
  group: NavGroupKey;
}

const NAV_GROUP_LABELS: Record<NavGroupKey, string> = {
  main: 'ዋና',
  academics: 'ተማሪዎች እና አካዳሚክ',
  finance: 'ፋይናንስ እና ንብረት',
  content: 'ይዘት እና ግንኙነት',
  system: 'ሥርዓት',
};

const CONTRIB_CATEGORY_SHORT: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ መዋጮ',
  charity_offering: 'በጎ አድራጎት',
  feast_contribution: 'የበዓልና ጉባኤ',
  building_support: 'ልማት እና ህንጻ',
  other: 'ሌላ አስተዋጽኦ',
};

interface AdminDashboardProps {
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToSite: () => void;
  onOpenDeptPortal: (dept: OfficialDepartment) => void;
  teachings: Teaching[];
  mezmurs: Mezmur[];
  events: ChurchEvent[];
  registrations: MemberRegistration[];
  studentAccounts?: StudentAccount[];
  studentDirectory?: StudentDirectoryEntry[];
  attendanceRecords?: AttendanceRecord[];
  absenceRequests?: AbsenceRequest[];
  allStudentResults?: StudentAnnualResult[];
  allExamSubmissions?: ExamSubmission[];
  resultVisibility?: ResultVisibilityConfig | null;
  monthlyDuesConfig?: MonthlyDuesConfig | null;
  registrationPaymentConfig?: RegistrationPaymentConfig | null;
  admins: AdminRecord[];
  departmentMembers: DepartmentMember[];
  departmentAccounts?: DepartmentAccount[];
  accessCodes?: RegistrationAccessCode[];
  departmentLocks?: DepartmentLock[];
  deptAccessRequests?: DeptAccessRequest[];
  studentNotifications?: StudentNotification[];
  exams?: Exam[];
  emailDispatches?: EmailDispatchLog[];
  certificates?: StudentCertificate[];
  assignments?: Assignment[];
  assignmentSubmissions?: AssignmentSubmission[];
  contributions?: MemberContribution[];
  paymentSubmissions?: StudentPaymentSubmission[];
  expenses?: SchoolExpense[];
  propertyItems?: PropertyItem[];
  propertyLoans?: PropertyLoan[];
  spiritualQuestions?: SpiritualQuestion[];
  teachers?: TeacherRecord[];
  teacherAccounts?: TeacherAccount[];
  teacherAccessRequests?: TeacherAccessRequest[];
  classTimetables?: ClassTimetableEntry[];
  serviceRosters?: ServiceRosterEntry[];
  pinResetRequests?: PinResetRequest[];
  studentDelegates?: StudentDelegate[];
  classSessionLogs?: ClassSessionLog[];
  contactMessages?: ContactMessage[];
  galleryPhotos?: GalleryPhoto[];
  onOpenTeacherPortal?: () => void;
  initialTab?: AdminTab;
}

export function AdminDashboard({
  lang,
  user,
  isAdmin,
  authLoading,
  onGoogleSignIn,
  onSignOut,
  onBackToSite,
  onOpenDeptPortal,
  teachings,
  mezmurs,
  events,
  registrations,
  studentAccounts = [],
  studentDirectory = [],
  attendanceRecords = [],
  absenceRequests = [],
  allStudentResults = [],
  allExamSubmissions = [],
  resultVisibility = null,
  monthlyDuesConfig = null,
  registrationPaymentConfig = null,
  admins,
  departmentMembers,
  departmentAccounts = [],
  accessCodes = [],
  departmentLocks = [],
  deptAccessRequests = [],
  studentNotifications = [],
  exams = [],
  emailDispatches = [],
  certificates = [],
  assignments = [],
  assignmentSubmissions = [],
  contributions = [],
  paymentSubmissions = [],
  expenses = [],
  propertyItems = [],
  propertyLoans = [],
  spiritualQuestions = [],
  teachers = [],
  teacherAccounts = [],
  teacherAccessRequests = [],
  classTimetables = [],
  serviceRosters = [],
  pinResetRequests = [],
  studentDelegates = [],
  classSessionLogs = [],
  contactMessages = [],
  galleryPhotos = [],
  onOpenTeacherPortal,
  initialTab = 'overview',
}: AdminDashboardProps) {
  const t = UI_COPY[lang];
  const isBootstrapped =
    (user?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [accessCodeDefaultDept, setAccessCodeDefaultDept] =
    useState<OfficialDepartment>('education_training');
  const [studentRecordsSubTab, setStudentRecordsSubTab] =
    useState<StudentRecordsSubTab>('directory');
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('contributions');
  const [openContribFormTick, setOpenContribFormTick] = useState(0);
  const [preselectedContribUid, setPreselectedContribUid] = useState<string | null>(null);
  const [openWalkInTick, setOpenWalkInTick] = useState(0);
  const [contentSubTab, setContentSubTab] = useState<ContentSubTab>('teachings');
  const [commsSubTab, setCommsSubTab] = useState<CommsSubTab>('notifications');
  const [selectedStudentDossier, setSelectedStudentDossier] = useState<StudentAccount | null>(null);
  const [dossierEditOnOpen, setDossierEditOnOpen] = useState(false);
  const [dossierRefreshKey, setDossierRefreshKey] = useState(0);
  const [idCardFocusStudent, setIdCardFocusStudent] = useState<StudentAccount | null>(null);
  const [allParentComments, setAllParentComments] = useState<ParentComment[]>([]);
  const [parentCommentTarget, setParentCommentTarget] = useState<{
    studentUid: string;
    studentName: string;
    classLevel: ClassLevelKey;
  } | null>(null);
  const [parentCommentPickerUid, setParentCommentPickerUid] = useState('');

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [authBusy, setAuthBusy] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  const [serverRegistryStats, setServerRegistryStats] = useState<StudentRegistryStats | null>(null);
  const [serverScaleCounts, setServerScaleCounts] = useState<AdminScaleCounts | null>(null);

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setActionNotice(null);
  }, []);

  const refreshServerCounts = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const [regStats, scaleCounts] = await Promise.all([
        fetchStudentRegistryStats(),
        fetchAdminScaleCounts(),
      ]);
      setServerRegistryStats(regStats);
      setServerScaleCounts(scaleCounts);
    } catch {
      // Fall back silently to bounded snapshot counts if aggregate call fails
    }
  }, [user, isAdmin]);

  useEffect(() => {
    refreshServerCounts();
  }, [refreshServerCounts]);

  useEffect(() => {
    if (!user || !isAdmin || activeTab !== 'comms' || commsSubTab !== 'parent_comments') {
      return;
    }
    const unsub = subscribeAllParentCommentsForStaff(
      setAllParentComments,
      () => setAllParentComments([])
    );
    return () => unsub();
  }, [user, isAdmin, activeTab, commsSubTab]);

  const pendingDeptRequestsCount = useMemo(
    () => deptAccessRequests.filter((r) => r.status === 'pending').length,
    [deptAccessRequests]
  );

  const pendingTeacherRequestsCount = useMemo(
    () =>
      teacherAccessRequests.filter((r) => r.status === 'pending').length +
      teacherAccounts.filter((t) => t.status === 'pending').length,
    [teacherAccessRequests, teacherAccounts]
  );

  const approvedPhoneTeachersCount = useMemo(
    () => teacherAccounts.filter((t) => t.status === 'approved').length,
    [teacherAccounts]
  );

  const pendingQaCount = useMemo(
    () => spiritualQuestions.filter((q) => q.status === 'pending').length,
    [spiritualQuestions]
  );

  const activeNotifsCount = useMemo(
    () => studentNotifications.filter((n) => n.isActive).length,
    [studentNotifications]
  );

  const newContactCount = useMemo(
    () => contactMessages.filter((m) => m.status === 'new').length,
    [contactMessages]
  );

  const pendingStudentPinResetsCount = useMemo(
    () => pinResetRequests.filter((r) => r.status === 'pending' && r.accountRole === 'student').length,
    [pinResetRequests]
  );

  const pendingTeacherPinResetsCount = useMemo(
    () => pinResetRequests.filter((r) => r.status === 'pending' && r.accountRole === 'teacher').length,
    [pinResetRequests]
  );

  const pendingPinResetCount = pendingStudentPinResetsCount + pendingTeacherPinResetsCount;

  const pendingCount = useMemo(() => {
    if (serverRegistryStats && serverScaleCounts) {
      return serverRegistryStats.pending + serverScaleCounts.pendingRegistrations;
    }
    return (
      registrations.filter((r) => r.status === 'pending').length +
      studentAccounts.filter((s) => s.status === 'pending').length
    );
  }, [serverRegistryStats, serverScaleCounts, registrations, studentAccounts]);

  const studentRegistryStats = useMemo<StudentRegistryStats>(() => {
    if (serverRegistryStats) return serverRegistryStats;
    const byClass: Record<ClassLevelKey, number> = {
      kedamay: 0,
      kaelay: 0,
      salsay: 0,
      rabay: 0,
    };
    let approved = 0;
    let pending = 0;
    let archived = 0;
    let male = 0;
    let female = 0;
    for (const s of studentAccounts) {
      if (s.status === 'approved') approved++;
      if (s.status === 'pending') pending++;
      if (s.status === 'archived') archived++;
      if (s.gender === 'male') male++;
      if (s.gender === 'female') female++;
      const cls = normalizeClassLevel(s.ageGroup);
      byClass[cls] = (byClass[cls] || 0) + 1;
    }
    return {
      total: studentAccounts.length,
      approved,
      pending,
      archived,
      male,
      female,
      byClass,
    };
  }, [serverRegistryStats, studentAccounts]);

  const overviewMetrics = useMemo(() => {
    const totalIncomeEtb = contributions.reduce((s, c) => s + (c.amountEtb || 0), 0);
    const totalExpenseEtb = expenses.reduce((s, ex) => s + (ex.amountEtb || 0), 0);
    const netBalanceEtb = totalIncomeEtb - totalExpenseEtb;
    const archivedCount =
      studentRegistryStats.archived ??
      studentAccounts.filter((s) => s.status === 'archived').length;

    const monthMap = new Map<string, { monthKey: string; month: string; income: number; expense: number }>();
    for (const c of contributions) {
      const eth = isoDateToEthiopian(c.paidDate);
      if (!eth) continue;
      const key = `${eth.year}-${String(eth.month).padStart(2, '0')}`;
      const label = `${eth.monthName} ${eth.year}`;
      const cur = monthMap.get(key) ?? { monthKey: key, month: label, income: 0, expense: 0 };
      cur.income += c.amountEtb || 0;
      monthMap.set(key, cur);
    }
    for (const ex of expenses) {
      const eth = isoDateToEthiopian(ex.expenseDate);
      if (!eth) continue;
      const key = `${eth.year}-${String(eth.month).padStart(2, '0')}`;
      const label = `${eth.monthName} ${eth.year}`;
      const cur = monthMap.get(key) ?? { monthKey: key, month: label, income: 0, expense: 0 };
      cur.expense += ex.amountEtb || 0;
      monthMap.set(key, cur);
    }
    const monthlyFinance = Array.from(monthMap.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6);
    const maxFinanceVal = Math.max(
      1,
      ...monthlyFinance.map((m) => Math.max(m.income, m.expense))
    );

    const classKeys: ClassLevelKey[] = ['kedamay', 'kaelay', 'salsay', 'rabay'];
    const totalClassStudents = Math.max(
      1,
      classKeys.reduce((sum, k) => sum + (studentRegistryStats.byClass[k] || 0), 0)
    );
    const classBreakdown = classKeys.map((key) => {
      const count = studentRegistryStats.byClass[key] || 0;
      return {
        key,
        label: CLASS_LEVEL_LABELS[key],
        count,
        pct: Math.round((count / totalClassStudents) * 100),
      };
    });

    const recentContributions = contributions.slice(0, 5);
    const latestNotice =
      studentNotifications.find((n) => n.isActive) || studentNotifications[0] || null;

    return {
      totalIncomeEtb,
      totalExpenseEtb,
      netBalanceEtb,
      archivedCount,
      monthlyFinance,
      maxFinanceVal,
      classBreakdown,
      recentContributions,
      latestNotice,
    };
  }, [
    contributions,
    expenses,
    studentRegistryStats,
    studentAccounts,
    studentNotifications,
  ]);

  const activeDossier = useMemo(() => {
    if (!selectedStudentDossier) return null;
    return (
      studentAccounts.find((s) => s.id === selectedStudentDossier.id) ?? selectedStudentDossier
    );
  }, [selectedStudentDossier, studentAccounts]);

  if (authLoading) {
    return (
      <div className="min-h-screen brana-desk flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-5" tickCount={3}>
          <div className="flex-1 brana-page p-6 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 text-center bg-white space-y-2">
              <p className="text-xs font-bold text-[#8B1E1E]">የአስተዳደር ማዕከል</p>
              <p className="text-sm text-[#4A3E31]">የአስተዳደር መድረክ በመጫን ላይ ነው...</p>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-6" tickCount={4}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 bg-white space-y-5 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                <button
                  type="button"
                  onClick={onBackToSite}
                  className="text-xs font-medium text-[#5C4E3D] hover:text-[#0B53A6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.admin.backToSite}</span>
                </button>
                <span className="text-xs font-semibold text-[#8B1E1E] truncate">
                  {t.brandShort}
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#8B1E1E]">{t.admin.title}</p>
                <h1 className="text-2xl font-bold text-[#0B53A6] font-editorial flex items-center gap-2">
                  <span>{t.admin.signInTitle}</span>
                  <EthiopianCrossMark className="w-5 h-5 shrink-0" />
                </h1>
                <ManuscriptFiligreeDivider compact className="max-w-xs" />
                <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                  {t.admin.signInDesc}
                </p>
              </div>

              {authFormError && (
                <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg text-xs px-3.5 py-2.5 leading-relaxed">
                  {authFormError}
                </div>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  setAuthFormError(null);
                  setAuthBusy(true);
                  try {
                    await onGoogleSignIn();
                  } catch (err) {
                    setAuthFormError(
                      err instanceof Error ? err.message : 'በGoogle መግባት አልተቻለም።'
                    );
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="w-full px-5 py-3 text-sm font-semibold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-60 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
              >
                {authBusy ? 'በመግባት ላይ...' : t.admin.signInBtn}
              </button>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  if (!isAdmin) {
    const myMemberships = departmentMembers.filter((dm) => dm.uid === user.uid);
    const primaryDept = myMemberships[0] || null;
    const primaryDeptCfg = primaryDept ? DEPT_WORKSPACE_CONFIGS[primaryDept.department] : null;

    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-lg w-full" spineClassName="w-4 sm:w-6" tickCount={4}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 sm:p-8 bg-white space-y-5 shadow-sm">
              <div className="border-b border-[#DFCFAF] pb-3 flex items-center justify-between">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  {primaryDept ? 'የክፍል አስተዳዳሪ መዳረሻ' : 'የመዳረሻ ፍቃድ ማረጋገጫ'}
                </p>
                <span className="text-xs text-[#5C4E3D]">{t.brandShort}</span>
              </div>

              {primaryDept && primaryDeptCfg ? (
                <>
                  <div className="space-y-2">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0B53A6] font-editorial">
                      እርስዎ የ«{primaryDeptCfg.nameAm}» አስተዳዳሪ ነዎት
                    </h1>
                    <p className="text-sm text-[#4A3E31] leading-relaxed">
                      በጥብቅ የክፍላት መለያየት መሠረት የ1 ዋና አስተዳዳሪውን ማዕከል ወይም የሌሎች ክፍላትን መረጃ
                      ማየት አይችሉም። ወደ ተመደቡበት ክፍል ({primaryDeptCfg.code} · {primaryDeptCfg.nameAm})
                      ብቻ መግባት ይችላሉ።
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDeptPortal(primaryDept.department)}
                    className="w-full px-5 py-3 text-sm font-semibold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>ወደ {primaryDeptCfg.nameAm} መድረክ ግባ</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <h1 className="text-2xl font-bold text-[#8B1E1E] font-editorial">
                      {t.admin.unauthorizedTitle}
                    </h1>
                    <p className="text-sm text-[#4A3E31] leading-relaxed">
                      ይህ ገጽ ለ1 ዋና አስተዳዳሪ ብቻ የተወሰነ ነው። የአንዱ ክፍል አገልጋይ ከሆኑ ከታች ያለውን
                      መለያ ለዋና አስተዳዳሪው በመላክ ወደ ክፍልዎ ፍቃድ ይውሰዱ።
                    </p>
                  </div>

                  <p className="text-xs font-mono bg-[#FBF4E2] border border-[#D4C29E] rounded-lg p-3 text-[#1F1915] break-all">
                    {user.email} (UID: {user.uid})
                  </p>
                </>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onBackToSite}
                  className="px-4 py-2 text-sm font-medium bg-white border border-[#D4C29E] rounded-lg text-[#1F1915] hover:bg-[#F6F1E6] cursor-pointer"
                >
                  {t.admin.backToSite}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 text-sm font-medium bg-[#F6F1E6] border border-[#D4C29E] rounded-lg text-[#1F1915] hover:bg-[#EFE7D6] cursor-pointer"
                >
                  {t.register.signOut}
                </button>
              </div>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  const totalStudentsCount = studentRegistryStats.total + registrations.length;
  const totalAttendanceCount = serverScaleCounts?.attendanceTotal ?? attendanceRecords.length;
  const totalResultsCount = serverScaleCounts?.studentResultsTotal ?? allStudentResults.length;
  const totalContentCount =
    teachings.length +
    mezmurs.length +
    events.length +
    classTimetables.length +
    serviceRosters.length +
    galleryPhotos.length;

  const navItems: NavItem[] = [
    {
      id: 'overview',
      label: t.admin.tabs.overview,
      icon: <LayoutDashboard className="w-4 h-4" />,
      group: 'main',
    },
    {
      id: 'student_records',
      label: 'ተማሪዎች እና ማህደር',
      icon: <Users className="w-4 h-4" />,
      count: totalStudentsCount,
      group: 'academics',
    },
    {
      id: 'teachers',
      label: 'መምህራን',
      icon: <BookOpen className="w-4 h-4" />,
      count: teachers.length + approvedPhoneTeachersCount + pendingTeacherRequestsCount,
      group: 'academics',
    },
    {
      id: 'attendance',
      label: 'ተገኝነት',
      icon: <ClipboardCheck className="w-4 h-4" />,
      count: totalAttendanceCount,
      group: 'academics',
    },
    {
      id: 'exams',
      label: 'ፈተና እና ውጤት',
      icon: <GraduationCap className="w-4 h-4" />,
      count: exams.length + assignments.length,
      group: 'academics',
    },
    {
      id: 'contributions',
      label: 'መዋጮ እና ወጪ',
      icon: <Coins className="w-4 h-4" />,
      count:
        contributions.length +
        expenses.length +
        paymentSubmissions.filter((p) => p.status === 'pending').length,
      group: 'finance',
    },
    {
      id: 'content',
      label: 'ይዘት እና መርሐግብር',
      icon: <BookOpen className="w-4 h-4" />,
      count: totalContentCount,
      group: 'content',
    },
    {
      id: 'comms',
      label: 'መልእክት እና ጥያቄ',
      icon: <Bell className="w-4 h-4" />,
      count: pendingQaCount + activeNotifsCount + newContactCount,
      group: 'content',
    },
    {
      id: 'access_codes',
      label: 'የመግቢያ ኮዶች',
      icon: <KeyRound className="w-4 h-4" />,
      count: accessCodes.filter((c) => c.status === 'active' && c.usedCount < c.maxUses).length,
      group: 'system',
    },
    {
      id: 'admins',
      label: 'ክፍላት እና መዳረሻ',
      icon: <Shield className="w-4 h-4" />,
      count: pendingDeptRequestsCount,
      group: 'system',
    },
  ];

  const navGroups: NavGroupKey[] = ['main', 'academics', 'finance', 'content', 'system'];
  const effectiveActiveTab: AdminTab = activeTab;
  const activeNavItem = navItems.find((item) => item.id === effectiveActiveTab);

  const selectTab = (tab: AdminTab) => {
    clearFeedback();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F5F1E8] admin-shell text-[#1A1612] flex flex-col">
      <div aria-hidden="true" className="hareg-band shrink-0 print:hidden" />

      <div
        className={`flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 ${
          activeDossier ? 'print:hidden' : ''
        }`}
      >
        {/* Streamlined Pro Left Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 bg-[#FAF7F0] border-b lg:border-b-0 lg:border-r border-[#DFCFAF] flex flex-col">
          <div className="px-4 py-3 bg-[#143A6B] text-white flex items-center gap-3 border-b border-[#0E2B52] shrink-0">
            <span className="w-10 h-10 rounded-full bg-[#FAF7F0] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
              <EthiopianCrossMark className="w-full h-full border-0" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold font-editorial truncate leading-tight">
                {t.brandShort}
              </p>
              <p className="text-[11px] font-bold text-amber-200 truncate mt-0.5">
                {t.admin.title}
              </p>
            </div>
          </div>

          <nav
            aria-label="Admin Dashboard Sections"
            className="p-2.5 lg:p-3 flex lg:flex-col gap-1 lg:gap-2 overflow-x-auto lg:overflow-y-auto flex-1"
          >
            {navGroups.map((groupKey, gIdx) => {
              const items = navItems.filter((item) => item.group === groupKey);
              return (
                <div
                  key={groupKey}
                  className={`flex lg:flex-col gap-1 shrink-0 ${
                    gIdx > 0 ? 'lg:pt-2 lg:border-t lg:border-[#DFCFAF]' : ''
                  }`}
                >
                  <p className="hidden lg:block px-3 pb-0.5 text-[10px] font-bold tracking-wider text-[#8B1E1E]/85">
                    {NAV_GROUP_LABELS[groupKey]}
                  </p>
                  {items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        onClick={() => selectTab(item.id)}
                        className={`flex items-center justify-between px-3 gap-2.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#1A1612] hover:bg-[#EDE6D6]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className={isActive ? 'text-amber-200' : 'text-[#52473A]'}>
                            {item.icon}
                          </span>
                          <span>{item.label}</span>
                        </span>
                        {typeof item.count === 'number' && (
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              isActive ? 'text-amber-200' : 'text-[#706252]'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="mt-auto p-3.5 border-t border-[#DFCFAF] hidden lg:block space-y-2.5 bg-[#F4EFE4]/70 shrink-0">
            <div className="px-1 space-y-0.5">
              <p className="text-[11px] font-bold text-[#8B1E1E] truncate">የሰንበት ት/ቤት አስተዳዳሪ</p>
              <div className="text-xs text-[#52473A] truncate">{user.email}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackToSite}
                className="flex-1 px-3 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.admin.backToSite}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title={t.register.signOut}
                className="p-2 bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] hover:text-[#8B1E1E] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="admin-topbar sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur-sm border-b border-[#DFCFAF] px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
            <div className="text-sm text-[#52473A] truncate flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectTab('overview')}
                className="text-[#706252] hover:text-[#143A6B] font-medium cursor-pointer"
              >
                {t.admin.title}
              </button>
              <span className="text-[#B8A27A]">/</span>
              <span className="font-bold text-[#143A6B] truncate">
                {activeNavItem?.label ?? ''}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onBackToSite}
                className="lg:hidden px-3 py-1.5 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] cursor-pointer"
              >
                {t.admin.backToSite}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title={t.register.signOut}
                className="lg:hidden p-1.5 bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          <main className="p-4 sm:p-6 lg:p-8 flex-1">
            <div className="max-w-7xl mx-auto space-y-6">
              {actionError && (
                <div className="print:hidden border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg text-sm px-4 py-3">
                  {actionError}
                </div>
              )}
              {actionNotice && (
                <div className="print:hidden border border-emerald-700/30 bg-emerald-50 text-emerald-900 rounded-lg text-sm px-4 py-3">
                  {actionNotice}
                </div>
              )}

              {/* 1. EXECUTIVE OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* 4 Sunday-School KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setStudentRecordsSubTab('directory');
                        selectTab('student_records');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#143A6B] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">
                          ጠቅላላ እና የጸደቁ ተማሪዎች
                        </p>
                        <Users className="w-4 h-4 text-[#143A6B]" />
                      </div>
                      <p className="text-2xl font-bold tabular-nums font-mono text-[#143A6B] mt-1.5">
                        {totalStudentsCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 tabular-nums">
                        {studentRegistryStats.approved} የጸደቁ · {overviewMetrics.archivedCount} በማህደር
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFinanceSubTab('contributions');
                        selectTab('contributions');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-emerald-700 rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">ጠቅላላ መዋጮ (ገቢ)</p>
                        <TrendingUp className="w-4 h-4 text-emerald-700" />
                      </div>
                      <p className="text-2xl font-bold tabular-nums font-mono text-emerald-700 mt-1.5">
                        {overviewMetrics.totalIncomeEtb.toLocaleString()}{' '}
                        <span className="text-xs font-normal">ብር</span>
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 font-mono tabular-nums">
                        {contributions.length} የተቆረጡ ደረሰኞች
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (pendingCount > 0) {
                          setStudentRecordsSubTab('directory');
                          selectTab('student_records');
                        } else {
                          setCommsSubTab('qa_desk');
                          selectTab('comms');
                        }
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#C9973E] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">ማጽደቂያ እና ጥያቄዎች</p>
                        <Bell className="w-4 h-4 text-[#9A3412]" />
                      </div>
                      <p
                        className={`text-2xl font-bold tabular-nums font-mono mt-1.5 ${
                          pendingCount > 0 ? 'text-[#8B1E1E]' : 'text-emerald-700'
                        }`}
                      >
                        {pendingCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 tabular-nums">
                        +{pendingQaCount} ያልተመለሱ መንፈሳዊ ጥያቄዎች
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFinanceSubTab('summary');
                        selectTab('contributions');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#8B1E1E] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">
                          የት/ቤት ወጪ እና ቀሪ ሂሳብ
                        </p>
                        <TrendingDown className="w-4 h-4 text-[#8B1E1E]" />
                      </div>
                      <p className="text-2xl font-bold tabular-nums font-mono text-[#8B1E1E] mt-1.5">
                        {overviewMetrics.totalExpenseEtb.toLocaleString()}{' '}
                        <span className="text-xs font-normal">ብር</span>
                      </p>
                      <p className="text-[11px] text-[#52473A] mt-1 font-mono tabular-nums">
                        ቀሪ ሂሳብ፦{' '}
                        <strong
                          className={
                            overviewMetrics.netBalanceEtb >= 0
                              ? 'text-[#143A6B]'
                              : 'text-[#8B1E1E]'
                          }
                        >
                          {overviewMetrics.netBalanceEtb.toLocaleString()} ብር
                        </strong>
                      </p>
                    </button>
                  </div>

                  {/* Quick Action Strip for Pending Approvals or Unanswered Questions */}
                  {(pendingCount > 0 ||
                    pendingQaCount > 0 ||
                    pendingTeacherRequestsCount > 0 ||
                    pendingPinResetCount > 0) && (
                    <div className="bg-white border border-[#DFCFAF] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        {pendingCount > 0 && (
                          <span className="font-semibold text-[#8B1E1E] tabular-nums">
                            {pendingCount} አዲስ የተማሪ ምዝገባዎች ማጽደቂያ ይጠብቃሉ
                          </span>
                        )}
                        {pendingCount > 0 &&
                          (pendingQaCount > 0 ||
                            pendingTeacherRequestsCount > 0 ||
                            pendingPinResetCount > 0) && (
                          <span className="text-[#B8A27A]">·</span>
                        )}
                        {pendingTeacherRequestsCount > 0 && (
                          <span className="font-semibold text-[#8B1E1E] tabular-nums">
                            {pendingTeacherRequestsCount} የመምህርነት መዳረሻ ጥያቄዎች
                          </span>
                        )}
                        {pendingTeacherRequestsCount > 0 &&
                          (pendingQaCount > 0 || pendingPinResetCount > 0) && (
                          <span className="text-[#B8A27A]">·</span>
                        )}
                        {pendingPinResetCount > 0 && (
                          <span className="font-semibold text-[#9A3412] tabular-nums">
                            {pendingPinResetCount} የPIN ዳግም ማስጀመሪያ ጥያቄዎች
                          </span>
                        )}
                        {pendingPinResetCount > 0 && pendingQaCount > 0 && (
                          <span className="text-[#B8A27A]">·</span>
                        )}
                        {pendingQaCount > 0 && (
                          <span className="font-semibold text-[#143A6B] tabular-nums">
                            {pendingQaCount} ያልተመለሱ መንፈሳዊ ጥያቄዎች
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {pendingCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setStudentRecordsSubTab('directory');
                              selectTab('student_records');
                            }}
                            className="px-3.5 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            ምዝገባዎችን ይመልከቱ →
                          </button>
                        )}
                        {pendingStudentPinResetsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setStudentRecordsSubTab('directory');
                              selectTab('student_records');
                            }}
                            className="px-3.5 py-1.5 text-xs font-semibold bg-[#9A3412] text-white rounded-lg hover:bg-[#7C2D12] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            የተማሪ PIN ጥያቄ ({pendingStudentPinResetsCount}) →
                          </button>
                        )}
                        {(pendingTeacherRequestsCount > 0 || pendingTeacherPinResetsCount > 0) && (
                          <button
                            type="button"
                            onClick={() => selectTab('teachers')}
                            className="px-3.5 py-1.5 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#701616] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            መምህራንን ይመልከቱ →
                          </button>
                        )}
                        {pendingQaCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCommsSubTab('qa_desk');
                              selectTab('comms');
                            }}
                            className="px-3.5 py-1.5 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] text-[#1A1612] rounded-lg hover:bg-[#EDE6D6] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            ጥያቄዎችን መልስ →
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Side-by-Side Analytics Grid: Monthly Finance vs Students by Class */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Left 7 Cols: Monthly Contributions vs Expenses + Weekly Attendance */}
                    <div className="lg:col-span-7 flex flex-col gap-6">
                      <div className="bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col justify-between">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3 mb-4">
                          <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                            <BarChart3 className="w-4 h-4 text-[#143A6B]" />
                            <span>ወርሃዊ መዋጮ እና ወጪ</span>
                          </h2>
                          <div className="flex items-center gap-3 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                              ገቢ (መዋጮ)
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#8B1E1E] font-semibold">
                              <span className="w-2.5 h-2.5 rounded-xs bg-[#8B1E1E] inline-block" />
                              ወጪ
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFinanceSubTab('summary');
                                selectTab('contributions');
                              }}
                              className="text-xs font-semibold text-[#143A6B] hover:underline cursor-pointer"
                            >
                              ሙሉ ሪፖርት →
                            </button>
                          </div>
                        </div>

                        {overviewMetrics.monthlyFinance.length === 0 ? (
                          <div className="py-8 text-center space-y-3">
                            <p className="text-xs text-[#706252]">
                              እስካሁን ወርሃዊ የመዋጮ ወይም የወጪ መረጃ አልተመዘገበም።
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setPreselectedContribUid(null);
                                  setFinanceSubTab('contributions');
                                  setOpenContribFormTick((c) => c + 1);
                                  selectTab('contributions');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] cursor-pointer"
                              >
                                + መዋጮ መዝግብ
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFinanceSubTab('expenses');
                                  selectTab('contributions');
                                }}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#DFCFAF] text-[#8B1E1E] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
                              >
                                + ወጪ መዝግብ
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 items-end pt-2">
                            {overviewMetrics.monthlyFinance.map((m) => {
                              const incH = Math.max(
                                m.income > 0 ? 10 : 0,
                                Math.round((m.income / overviewMetrics.maxFinanceVal) * 100)
                              );
                              const expH = Math.max(
                                m.expense > 0 ? 10 : 0,
                                Math.round((m.expense / overviewMetrics.maxFinanceVal) * 100)
                              );
                              return (
                                  <div
                                    key={m.monthKey}
                                    className="bg-[#FAF7F0] border border-[#DFCFAF]/70 rounded-lg p-2.5 flex flex-col items-center gap-1.5"
                                  >
                                    <div className="h-24 w-full flex items-end justify-center gap-1.5">
                                      <div
                                        title={`ገቢ: ${m.income.toLocaleString()} ብር`}
                                        className="w-4 bg-emerald-600 rounded-t transition-all"
                                        style={{ height: `${incH}%` }}
                                      />
                                      <div
                                        title={`ወጪ: ${m.expense.toLocaleString()} ብር`}
                                        className="w-4 bg-[#8B1E1E] rounded-t transition-all"
                                        style={{ height: `${expH}%` }}
                                      />
                                    </div>
                                    <p className="text-[11px] font-bold text-[#143A6B] text-center">
                                      {m.month}
                                    </p>
                                  <p className="text-[10px] font-mono tabular-nums text-[#52473A] text-center leading-tight">
                                    <span className="text-emerald-700">
                                      +{m.income.toLocaleString()}
                                    </span>
                                    <br />
                                    <span className="text-[#8B1E1E]">
                                      -{m.expense.toLocaleString()}
                                    </span>
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <AdminWeeklyAttendanceTrendsChart
                        attendanceRecords={attendanceRecords}
                        onOpenReports={() => selectTab('attendance')}
                        compact
                      />
                    </div>

                    {/* Right 5 Cols: Students by Class Level */}
                    <div className="lg:col-span-5 bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3 mb-4">
                          <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-[#143A6B]" />
                            <span>ተማሪዎች በየክፍሉ</span>
                          </h2>
                          <button
                            type="button"
                            onClick={() => {
                              setStudentRecordsSubTab('promotion');
                              selectTab('student_records');
                            }}
                            className="text-xs font-semibold text-[#143A6B] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            ክፍል ማሳደግ →
                          </button>
                        </div>

                        <div className="space-y-4">
                          {overviewMetrics.classBreakdown.map((row) => (
                            <div key={row.key} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#1A1612]">
                                  {row.label}
                                </span>
                                <span className="font-mono tabular-nums font-bold text-[#143A6B]">
                                  {row.count} ({row.pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 bg-[#F4EFE4] border border-[#DFCFAF]/60 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#143A6B] rounded-full transition-all"
                                  style={{ width: `${row.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 pt-4 border-t border-[#DFCFAF] grid grid-cols-3 gap-2 text-center">
                        <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-2.5">
                          <p className="text-[10px] font-semibold text-[#706252]">ወንድ</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-[#143A6B] mt-0.5">
                            {studentRegistryStats.male}
                          </p>
                        </div>
                        <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-2.5">
                          <p className="text-[10px] font-semibold text-[#706252]">ሴት</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-[#8B1E1E] mt-0.5">
                            {studentRegistryStats.female}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setStudentRecordsSubTab('archive');
                            selectTab('student_records');
                          }}
                          className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-2.5 hover:border-[#143A6B] transition-colors cursor-pointer"
                        >
                          <p className="text-[10px] font-semibold text-[#706252]">ማህደር</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-[#9A3412] mt-0.5">
                            {overviewMetrics.archivedCount}
                          </p>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 8-Tile Quick Actions Grid */}
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                      <EthiopianCrossMark className="w-4 h-4" />
                      <span>ፈጣን የአስተዳደር ተግባራት (Quick Actions)</span>
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setStudentRecordsSubTab('directory');
                          setOpenWalkInTick((c) => c + 1);
                          selectTab('student_records');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">
                          አዲስ ተማሪ መዝግብ
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPreselectedContribUid(null);
                          setFinanceSubTab('contributions');
                          setOpenContribFormTick((c) => c + 1);
                          selectTab('contributions');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-emerald-700 hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <Coins className="w-5 h-5 text-emerald-700" />
                        <span className="text-xs font-bold text-[#1A1612]">ፈጣን መዋጮ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('attendance')}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <ClipboardCheck className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">ተገኝነት መዝግብ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFinanceSubTab('expenses');
                          selectTab('contributions');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#8B1E1E] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <Receipt className="w-5 h-5 text-[#8B1E1E]" />
                        <span className="text-xs font-bold text-[#1A1612]">ወጪ መዝግብ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStudentRecordsSubTab('promotion');
                          selectTab('student_records');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <ArrowUpRight className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">ክፍል ማሳደግ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('exams')}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <GraduationCap className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">ፈተና እና ውጤት</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCommsSubTab('notifications');
                          selectTab('comms');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#8B1E1E] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <Bell className="w-5 h-5 text-[#8B1E1E]" />
                        <span className="text-xs font-bold text-[#1A1612]">ማሳሰቢያ ላክ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFinanceSubTab('summary');
                          selectTab('contributions');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <Scale className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">
                          የገቢ እና ወጪ ሪፖርት
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Bottom 2-Column Strip: Recent Contributions + Recent Students */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Recent Contributions */}
                    <div className="lg:col-span-6 bg-white border border-[#DFCFAF] rounded-xl flex flex-col overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#DFCFAF] flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                          <Coins className="w-4 h-4 text-emerald-700" />
                          <span>የቅርብ ጊዜ መዋጮዎች (Recent Contributions)</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setFinanceSubTab('contributions');
                            selectTab('contributions');
                          }}
                          className="text-xs font-semibold text-[#143A6B] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          ሁሉንም ይመልከቱ →
                        </button>
                      </div>

                      {overviewMetrics.recentContributions.length === 0 ? (
                        <div className="p-6 text-sm text-[#52473A] my-auto text-center">
                          ገና የተመዘገበ የአባላት መዋጮ የለም።
                        </div>
                      ) : (
                        <div className="divide-y divide-[#DFCFAF] flex-1">
                          {overviewMetrics.recentContributions.map((c) => (
                            <div
                              key={c.id}
                              className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF7F0] transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#1A1612] truncate">
                                  {c.studentName}
                                </p>
                                <p className="text-xs text-[#706252] truncate mt-0.5 tabular-nums">
                                  <span className="font-mono text-[#8B1E1E]">
                                    {c.receiptNumber}
                                  </span>
                                  <span className="mx-1.5">·</span>
                                  <span>{CONTRIB_CATEGORY_SHORT[c.category]}</span>
                                  <span className="mx-1.5">·</span>
                                  <span>{formatIsoToEthiopianAm(c.paidDate)}</span>
                                </p>
                              </div>
                              <span className="text-sm font-bold font-mono tabular-nums text-emerald-700 whitespace-nowrap shrink-0">
                                {c.amountEtb.toLocaleString()} ብር
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Recent Students */}
                    <div className="lg:col-span-6 bg-white border border-[#DFCFAF] rounded-xl flex flex-col overflow-hidden">
                      <div className="px-5 py-4 border-b border-[#DFCFAF] flex items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-[#1A1612]">
                          {pickLang(lang, 'የቅርብ ጊዜ ተማሪዎች', 'Recent Students')}
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setStudentRecordsSubTab('directory');
                            selectTab('student_records');
                          }}
                          className="text-xs font-semibold text-[#143A6B] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {pickLang(lang, 'ሁሉንም ይመልከቱ', 'View all')} →
                        </button>
                      </div>

                      {studentAccounts.length === 0 && registrations.length === 0 ? (
                        <div className="p-6 text-sm text-[#52473A] my-auto text-center">
                          {pickLang(
                            lang,
                            'ገና የተመዘገበ ተማሪ የለም።',
                            'No member registrations submitted yet.'
                          )}
                        </div>
                      ) : (
                        <div className="divide-y divide-[#DFCFAF] flex-1">
                          {studentAccounts.slice(0, 6).map((acc) => (
                            <div
                              key={acc.id}
                              className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF7F0] transition-colors"
                            >
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDossierEditOnOpen(false);
                                    setSelectedStudentDossier(acc);
                                  }}
                                  className="text-sm font-semibold text-[#1A1612] hover:text-[#143A6B] truncate block text-left cursor-pointer"
                                >
                                  {acc.fullName}
                                </button>
                                <p className="text-xs text-[#706252] truncate mt-0.5 tabular-nums">
                                  <span className="font-mono">{acc.phone}</span>
                                  <span className="mx-1.5">·</span>
                                  <span>{t.register.ageOptions[acc.ageGroup]}</span>
                                  {typeof acc.age === 'number' && (
                                    <>
                                      <span className="mx-1.5">·</span>
                                      <span>{acc.age} ዓመት</span>
                                    </>
                                  )}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`text-xs font-semibold whitespace-nowrap ${
                                    acc.status === 'approved'
                                      ? 'text-emerald-700'
                                      : acc.status === 'rejected'
                                      ? 'text-[#8B1E1E]'
                                      : acc.status === 'archived'
                                      ? 'text-[#143A6B]'
                                      : 'text-[#9A3412]'
                                  }`}
                                >
                                  {acc.status === 'rejected'
                                    ? 'ውድቅ'
                                    : t.register.statusLabels[acc.status]}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDossierEditOnOpen(true);
                                    setSelectedStudentDossier(acc);
                                  }}
                                  className="px-2 py-1 text-[11px] font-semibold text-[#143A6B] bg-[#F6F1E6] hover:bg-[#EDE6D6] rounded border border-[#DFCFAF] cursor-pointer"
                                >
                                  አስተካክል
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Latest Notices Banner */}
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#8B1E1E]">
                        <Bell className="w-4 h-4 shrink-0" />
                        <span>የቅርብ ጊዜ ማሳሰቢያዎች (Latest Notices)</span>
                      </div>
                      {overviewMetrics.latestNotice ? (
                        <>
                          <p className="text-sm font-bold text-[#143A6B] truncate">
                            {overviewMetrics.latestNotice.title}
                          </p>
                          <p className="text-xs text-[#52473A] line-clamp-2">
                            {overviewMetrics.latestNotice.message}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-[#52473A]">
                          እስካሁን ለተማሪዎች የተላከ ማሳሰቢያ የለም። አዲስ ማሳሰቢያ ለመላክ «አስተዳድር» የሚለውን ይጫኑ።
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCommsSubTab('notifications');
                        selectTab('comms');
                      }}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#DFCFAF] text-[#143A6B] rounded-lg hover:bg-[#F3E7C9] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      አስተዳድር →
                    </button>
                  </div>

                  {/* Quick Content Setup Prompt if Empty */}
                  {(teachings.length === 0 || mezmurs.length === 0) && (
                    <div className="bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="text-sm font-bold text-[#1A1612]">
                          ትምህርቶችንና መዝሙራትን በየክፍላቸው ያስገቡ
                        </h2>
                        <p className="text-xs text-[#52473A] mt-0.5">
                          አስተዳዳሪው የሚያስገባቸው ትምህርቶችና መዝሙራት ብቻ በዋናው ድረ-ገጽ ላይ ተደራጅተው ይታያሉ።
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setContentSubTab('teachings');
                            selectTab('content');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ትምህርት ጨምር</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setContentSubTab('mezmurs');
                            selectTab('content');
                          }}
                          className="px-3.5 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] text-[#8B1E1E] rounded-lg hover:bg-[#EDE6D6] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>መዝሙር ጨምር</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Compact 7 Department Portals */}
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-5">
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#DFCFAF] mb-4">
                      <h2 className="text-sm font-bold text-[#1A1612]">
                        {pickLang(
                          lang,
                          'የሰባቱ ክፍላት የሥራ መድረኮች',
                          '7 Department Workspaces'
                        )}
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectTab('admins')}
                        className="text-xs font-semibold text-[#143A6B] hover:underline cursor-pointer"
                      >
                        {pickLang(lang, 'አገልጋዮችን መድብ', 'Assign Dept Staff')} →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {SEVEN_DEPARTMENT_KEYS.map((deptKey) => {
                        const ws = DEPT_WORKSPACE_CONFIGS[deptKey];
                        return (
                          <button
                            key={deptKey}
                            type="button"
                            onClick={() => onOpenDeptPortal(deptKey)}
                            className="text-left p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-white transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#706252]">
                              <span className="font-mono font-bold text-[#8B1E1E] tabular-nums">
                                ክፍል {ws.code}
                              </span>
                              <span className="tabular-nums">{ws.dutiesAm.length} ተግባራት</span>
                            </div>
                            <div className="text-xs font-bold text-[#1A1612] leading-snug">
                              {pickLang(lang, ws.nameAm, ws.nameEn)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. STUDENT RECORDS (Directory + Promotion + Archive + ID Card Studio + QR Scanner) */}
              {activeTab === 'student_records' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminStudentRecordsSection
                    lang={lang}
                    isAuthorized={Boolean(user && isAdmin)}
                    adminUid={user?.uid}
                    adminDisplayName={user?.displayName || 'ዋና አስተዳዳሪ'}
                    registrations={registrations}
                    studentAccounts={studentAccounts}
                    studentDirectory={studentDirectory}
                    studentDelegates={studentDelegates}
                    pinResetRequests={pinResetRequests}
                    registryStats={studentRegistryStats}
                    registrationPaymentConfig={registrationPaymentConfig}
                    subTab={studentRecordsSubTab}
                    onSubTabChange={(nextSubTab) => {
                      clearFeedback();
                      setStudentRecordsSubTab(nextSubTab);
                    }}
                    idCardFocusStudent={idCardFocusStudent}
                    onSetIdCardFocusStudent={setIdCardFocusStudent}
                    onOpenDossier={(acc, startInEdit = false) => {
                      clearFeedback();
                      setDossierEditOnOpen(startInEdit);
                      setSelectedStudentDossier(acc);
                    }}
                    externalRefreshTick={dossierRefreshKey}
                    externalOpenWalkInTick={openWalkInTick}
                    onRefreshCounts={refreshServerCounts}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}

              {/* 3. ATTENDANCE TRACKING */}
              {activeTab === 'attendance' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminAttendanceSection
                    user={user}
                    isBootstrapped={isBootstrapped}
                    attendanceRecords={attendanceRecords}
                    absenceRequests={absenceRequests}
                    classSessionLogs={classSessionLogs}
                    allStudentResults={allStudentResults}
                    allExamSubmissions={allExamSubmissions}
                    studentAccounts={studentAccounts}
                    studentDirectory={studentDirectory}
                  />
                </div>
              )}

              {/* 4. EXAM, ASSIGNMENTS & PROMOTION CERTIFICATES */}
              {activeTab === 'exams' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminExamSection
                    user={user}
                    isBootstrapped={isBootstrapped}
                    registrations={registrations}
                    studentAccounts={studentAccounts}
                    studentDirectory={studentDirectory}
                    studentResults={allStudentResults}
                    resultVisibility={resultVisibility}
                    certificates={certificates}
                    assignments={assignments}
                    assignmentSubmissions={assignmentSubmissions}
                    teachers={teachers}
                    teacherAccounts={teacherAccounts}
                    totalResultsCount={totalResultsCount}
                    totalExamsCount={exams.length}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}

              {/* 5. MEMBER DUES, EXPENSES & INCOME VS EXPENSE REPORT */}
              {activeTab === 'contributions' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-4">
                  <div className="border-b border-[#DFCFAF] pb-3">
                    <h2 className="text-lg font-bold text-[#143A6B]">
                      የአባላት መዋጮ፣ የት/ቤት ወጪ እና የሂሳብ ሪፖርት
                    </h2>
                    <p className="text-xs text-[#52473A] mt-0.5">
                      የአባላትን መዋጮና PDF ደረሰኝ፣ የሰንበት ት/ቤቱን ወጪዎች እንዲሁም የገቢና ወጪ ንጽጽር በአንድ ቦታ ያስተዳድሩ።
                    </p>
                  </div>
                  <AdminContributionsSection
                    user={user}
                    contributions={contributions}
                    paymentSubmissions={paymentSubmissions}
                    expenses={expenses}
                    propertyItems={propertyItems}
                    propertyLoans={propertyLoans}
                    studentAccounts={studentAccounts}
                    studentDirectory={studentDirectory}
                    monthlyDuesConfig={monthlyDuesConfig}
                    subTab={financeSubTab}
                    onSubTabChange={(next) => {
                      clearFeedback();
                      setFinanceSubTab(next);
                    }}
                    preselectedStudentUid={preselectedContribUid}
                    openContributionFormTick={openContribFormTick}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}

              {/* 6. CONSOLIDATED CONTENT & SCHEDULE HUB */}
              {activeTab === 'content' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        ይዘት እና መርሐግብር
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        ትምህርቶችን፣ መዝሙራትን እና ሳምንታዊ መርሐግብራትን በአንድ ቦታ ያስተዳድሩ።
                      </p>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Content Sections"
                      className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg self-start"
                    >
                      {(
                        [
                          { id: 'teachings', label: 'ትምህርቶች', count: teachings.length, icon: <BookOpen className="w-3.5 h-3.5" /> },
                          { id: 'mezmurs', label: 'መዝሙራት', count: mezmurs.length, icon: <Music className="w-3.5 h-3.5" /> },
                          { id: 'events', label: 'መርሐግብር', count: events.length, icon: <Calendar className="w-3.5 h-3.5" /> },
                          { id: 'timetable', label: 'ሳምንታዊ ሰዓት', count: classTimetables.length, icon: <Clock className="w-3.5 h-3.5" /> },
                          { id: 'rosters', label: 'የአገልግሎት ተረኛ መደብ', count: serviceRosters.length, icon: <CalendarDays className="w-3.5 h-3.5" /> },
                          { id: 'gallery', label: 'የፎቶ ማህደር', count: galleryPhotos.length, icon: <Image className="w-3.5 h-3.5" /> },
                        ] as { id: ContentSubTab; label: string; count: number; icon: React.ReactNode }[]
                      ).map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          role="tab"
                          aria-selected={contentSubTab === sub.id}
                          onClick={() => {
                            clearFeedback();
                            setContentSubTab(sub.id);
                          }}
                          className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                            contentSubTab === sub.id
                              ? 'bg-[#143A6B] text-white shadow-xs'
                              : 'text-[#52473A] hover:text-[#1A1612]'
                          }`}
                        >
                          {sub.icon}
                          <span>{sub.label}</span>
                          <span className="font-mono text-[11px] tabular-nums opacity-80">
                            {sub.count}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {contentSubTab === 'teachings' && (
                    <AdminTeachingsSection
                      lang={lang}
                      user={user}
                      teachings={teachings}
                      exams={exams}
                      teachers={teachers}
                      teacherAccounts={teacherAccounts}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                  {contentSubTab === 'mezmurs' && (
                    <AdminMezmursSection
                      lang={lang}
                      user={user}
                      mezmurs={mezmurs}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                  {contentSubTab === 'events' && (
                    <AdminEventsSection
                      lang={lang}
                      user={user}
                      events={events}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                  {contentSubTab === 'timetable' && (
                    <ClassTimetableSection
                      entries={classTimetables}
                      canEdit
                      authorUid={user.uid}
                      authorName={user.displayName || 'ዋና አስተዳዳሪ'}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                  {contentSubTab === 'rosters' && (
                    <ServiceRosterSection
                      rosters={serviceRosters}
                      canEdit
                      authorId={user.uid}
                      authorName={user.displayName || 'ዋና አስተዳዳሪ'}
                    />
                  )}

                  {contentSubTab === 'gallery' && (
                    <AdminGallerySection
                      user={user}
                      photos={galleryPhotos}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}
                </div>
              )}

              {/* 7. CONSOLIDATED COMMUNICATIONS & SPIRITUAL Q&A */}
              {activeTab === 'comms' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        የተማሪ መልእክቶች እና ጥያቄና መልስ
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        ለተማሪዎች የፖርታል ማሳወቂያ ይላኩ እና ከተማሪዎች የቀረቡ መንፈሳዊ ጥያቄዎችን ይመልሱ።
                      </p>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Communication Sections"
                      className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg self-start"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={commsSubTab === 'notifications'}
                        onClick={() => {
                          clearFeedback();
                          setCommsSubTab('notifications');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          commsSubTab === 'notifications'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>የተማሪ መልእክቶች</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {activeNotifsCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={commsSubTab === 'parent_comments'}
                        onClick={() => {
                          clearFeedback();
                          setCommsSubTab('parent_comments');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          commsSubTab === 'parent_comments'
                            ? 'bg-[#8B1E1E] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>የወላጅ አስተያየቶች</span>
                        {allParentComments.length > 0 && (
                          <span className="font-mono text-[11px] tabular-nums opacity-85">
                            {allParentComments.length}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={commsSubTab === 'qa_desk'}
                        onClick={() => {
                          clearFeedback();
                          setCommsSubTab('qa_desk');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          commsSubTab === 'qa_desk'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <MessageCircleQuestion className="w-3.5 h-3.5" />
                        <span>ጥያቄና መልስ (Q&amp;A)</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {pendingQaCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={commsSubTab === 'contact_inbox'}
                        onClick={() => {
                          clearFeedback();
                          setCommsSubTab('contact_inbox');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          commsSubTab === 'contact_inbox'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <Inbox className="w-3.5 h-3.5" />
                        <span>የጎብኚ መልእክቶች (Inbox)</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {newContactCount}
                        </span>
                      </button>
                    </div>
                  </div>

                  {commsSubTab === 'notifications' && (
                    <StudentNotificationManager
                      senderUid={user.uid}
                      senderDepartment="admin"
                      senderName="ዋና አስተዳዳሪ"
                      notifications={studentNotifications}
                      heading="ለተማሪዎች የፖርታል መልእክት እና ራስ-ሰር ማንቂያ"
                      subtitle="ተማሪዎች ሲመዘገቡና ሲጸድቁ በፖርታላቸው ውስጥ ወዲያውኑ የእንኳን ደህና መጡ ማንቂያ ይደርሳቸዋል፤ ለፈተናዎችና ለተገኝነት መዛግብትም ቀጥታ የፖርታል ማሳሰቢያ መላክ ይችላሉ።"
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg || null);
                      }}
                      user={user}
                      exams={exams}
                      studentAccounts={studentAccounts}
                      registrations={registrations}
                      attendanceRecords={attendanceRecords}
                      examSubmissions={allExamSubmissions}
                      emailDispatches={emailDispatches}
                    />
                  )}

                  {commsSubTab === 'parent_comments' && (
                    <div className="space-y-4">
                      <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="flex-1 space-y-1.5">
                          <label className="block text-xs font-bold text-[#143A6B]">
                            ለወላጅ አዲስ አስተያየት ለመላክ ተማሪ ይምረጡ
                          </label>
                          <select
                            value={parentCommentPickerUid}
                            onChange={(e) => setParentCommentPickerUid(e.target.value)}
                            className="w-full h-9 px-3 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1A1612]"
                          >
                            <option value="">-- ተማሪ ይምረጡ --</option>
                            {studentAccounts
                              .filter((s) => s.status === 'approved')
                              .sort((a, b) => a.fullName.localeCompare(b.fullName))
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.fullName} ({CLASS_LEVEL_LABELS[normalizeClassLevel(s.ageGroup)].split(' ')[0]})
                                </option>
                              ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          disabled={!parentCommentPickerUid}
                          onClick={() => {
                            const found = studentAccounts.find((s) => s.id === parentCommentPickerUid);
                            if (!found) return;
                            setParentCommentTarget({
                              studentUid: found.id,
                              studentName: found.fullName,
                              classLevel: normalizeClassLevel(found.ageGroup),
                            });
                          }}
                          className="h-9 px-4 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#731818] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>አስተያየት ላክ / ታሪክ ክፈት</span>
                        </button>
                      </div>

                      {allParentComments.length === 0 ? (
                        <div className="py-10 text-center border border-dashed border-[#DFCFAF] rounded-lg bg-[#FAF7F0] text-xs text-[#52473A]">
                          እስካሁን ከአስተዳዳሪ ወይም ከመምህር ለወላጆች የተላከ አስተያየት የለም።
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {allParentComments.map((c) => (
                            <div
                              key={c.id}
                              className="border border-[#DFCFAF] rounded-lg p-3.5 bg-[#FFFDF7] flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-bold text-[#143A6B]">
                                    {c.studentName}
                                  </span>
                                  <span className="text-[#706252]">·</span>
                                  <span className="font-semibold text-[#8B1E1E]">
                                    {c.senderRole === 'admin' ? 'አስተዳዳሪ' : 'መምህር'} ({c.senderName})
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold ${
                                      c.isReadByParent ? 'text-emerald-700' : 'text-amber-700'
                                    }`}
                                  >
                                    {c.isReadByParent ? '✓ ወላጅ አንብቦታል' : '◷ ገና አልተነበበም'}
                                  </span>
                                </div>
                                <p className="text-xs font-bold text-[#1A1612]">{c.title}</p>
                                <p className="text-xs text-[#3D352B] leading-relaxed">{c.message}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setParentCommentTarget({
                                    studentUid: c.studentUid,
                                    studentName: c.studentName,
                                    classLevel: c.classLevel,
                                  })
                                }
                                className="px-3 py-1.5 text-[11px] font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B] rounded hover:bg-[#F3E7C9] shrink-0 cursor-pointer"
                              >
                                ክፈት
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {commsSubTab === 'qa_desk' && (
                    <AdminSpiritualQaSection
                      user={user}
                      questions={spiritualQuestions}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                  {commsSubTab === 'contact_inbox' && (
                    <AdminContactInboxSection
                      user={user}
                      messages={contactMessages}
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg);
                      }}
                    />
                  )}

                </div>
              )}

              {/* 7b. TEACHERS MANAGEMENT & APPROVALS */}
              {activeTab === 'teachers' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminTeachersSection
                    user={user}
                    teachers={teachers}
                    teacherAccounts={teacherAccounts}
                    teacherAccessRequests={teacherAccessRequests}
                    pinResetRequests={pinResetRequests}
                    onOpenTeacherPortal={() => {
                      if (onOpenTeacherPortal) {
                        onOpenTeacherPortal();
                      } else if (typeof window !== 'undefined') {
                        window.location.hash = '#/teacher';
                      }
                    }}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}

              {/* 8. SYSTEM: FREE ACCESS CODE GENERATOR */}
              {effectiveActiveTab === 'access_codes' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminAccessCodesSection
                    user={user}
                    accessCodes={accessCodes}
                    defaultDepartment={accessCodeDefaultDept}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}

              {/* 9. SYSTEM: 7-DEPARTMENT ISOLATION & ACCESS */}
              {effectiveActiveTab === 'admins' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                  <AdminDepartmentsAccessSection
                    lang={lang}
                    user={user}
                    admins={admins}
                    departmentMembers={departmentMembers}
                    departmentAccounts={departmentAccounts}
                    accessCodes={accessCodes}
                    departmentLocks={departmentLocks}
                    deptAccessRequests={deptAccessRequests}
                    onOpenDeptPortal={onOpenDeptPortal}
                    onGoToAccessCodes={(dept) => {
                      if (dept) setAccessCodeDefaultDept(dept);
                      selectTab('access_codes');
                    }}
                    onNotice={(msg) => {
                      setActionError(null);
                      setActionNotice(msg);
                    }}
                    onError={(msg) => {
                      setActionNotice(null);
                      setActionError(msg);
                    }}
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Printable Brana Student Registration Dossier Modal */}
      {activeDossier && (
        <StudentDossierModal
          lang={lang}
          student={activeDossier}
          initialEditMode={dossierEditOnOpen}
          contributions={contributions}
          attendanceRecords={attendanceRecords}
          studentResults={allStudentResults}
          adminUid={user.uid}
          adminName={user.displayName || 'ዋና አስተዳዳሪ'}
          adminEmail={user.email || BOOTSTRAPPED_ADMIN_EMAIL}
          onClose={() => {
            setSelectedStudentDossier(null);
            setDossierEditOnOpen(false);
          }}
          onOpenIdCard={(student) => {
            setIdCardFocusStudent(student);
            setSelectedStudentDossier(null);
            setDossierEditOnOpen(false);
            setStudentRecordsSubTab('id_cards');
            setActiveTab('student_records');
          }}
          onQuickContribution={(student) => {
            setSelectedStudentDossier(null);
            setDossierEditOnOpen(false);
            setPreselectedContribUid(student.id);
            setFinanceSubTab('contributions');
            setOpenContribFormTick((t) => t + 1);
            setActiveTab('contributions');
          }}
          onNotice={(msg) => {
            setActionError(null);
            setActionNotice(msg);
          }}
          onError={(msg) => {
            setActionNotice(null);
            setActionError(msg);
          }}
          onStudentUpdated={(updated) => {
            if (updated) {
              setSelectedStudentDossier(updated);
              setDossierEditOnOpen(false);
            }
            setDossierRefreshKey((k) => k + 1);
            refreshServerCounts();
          }}
        />
      )}

      {parentCommentTarget && (
        <ParentCommentModal
          studentUid={parentCommentTarget.studentUid}
          studentName={parentCommentTarget.studentName}
          classLevel={parentCommentTarget.classLevel}
          senderRole="admin"
          senderUid={user.uid}
          senderName={user.displayName || 'ዋና አስተዳዳሪ'}
          staffEmails={user.email ? [user.email] : [BOOTSTRAPPED_ADMIN_EMAIL]}
          onClose={() => setParentCommentTarget(null)}
          onNotice={(msg) => {
            setActionError(null);
            setActionNotice(msg);
          }}
          onError={(msg) => {
            setActionNotice(null);
            setActionError(msg);
          }}
        />
      )}

    </div>
  );
}
