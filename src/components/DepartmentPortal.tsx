import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  BookOpenCheck,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Copy,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FolderOpen,
  GraduationCap,
  KeyRound,
  LayoutList,
  ListChecks,
  Lock,
  LogOut,
  MessageCircleQuestion,
  Music,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { getTodayEthiopianAm } from '../utils/ethiopianCalendar';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import { DEPT_WORKSPACE_CONFIGS } from '../data/departmentWorkspaces';
import {
  DEPARTMENT_QUICK_ACTIONS,
  DeptDutyDetail,
  DeptTaskActionPreset,
  formatRecordAmountUnit,
  getDeptDutyDetails,
  getDeptFieldSpec,
  RESPONSIBILITY_STATUS_META,
  ResponsibilityStatus,
} from '../data/departmentToolConfigs';
import {
  OFFICIAL_DEPARTMENT_KEYS,
  pickLang,
  UI_COPY,
} from '../data/translations';
import {
  BranaBookFrame,
  EthiopianCrossMark,
  ManuscriptFiligreeDivider,
} from './ManuscriptOrnaments';
import {
  adminUpdateRegistration,
  checkDeptStaffAccess,
  createDeptRecord,
  createEvent,
  createMezmur,
  createTeaching,
  deleteDeptRecord,
  deleteEvent,
  deleteMezmur,
  deleteTeaching,
  loginDepartmentWithCredentials,
  registerDepartmentAccountWithCode,
  seedDepartmentStarterRecords,
  submitDeptAccessRequest,
  subscribeAllStudentNotifications,
  subscribeAssignmentsForStaff,
  subscribeAssignmentSubmissionsForStaff,
  subscribeCertificatesForStaff,
  subscribeContributionsForStaff,
  subscribeDepartmentAccountById,
  subscribeDepartmentLock,
  subscribeDeptRecords,
  subscribeDeptStudentNotifications,
  subscribeExamsForStaff,
  subscribeFinancePaymentSubmissions,
  subscribePropertyItems,
  subscribePropertyLoans,
  subscribeSpiritualQuestionsForStaff,
  subscribeStudentDirectory,
  subscribeStudentResultsForStaff,
  subscribeUserDeptAccessRequests,
  toDepartmentSession,
  updateDeptRecord,
  updateEvent,
  updateMezmur,
  updateTeaching,
  verifyDepartmentPasscode,
  verifyRegistrationAccessCode,
} from '../services/firestoreService';
import {
  clearDeptSession,
  loadDeptSession,
  saveDeptSession,
} from '../utils/deptSessionStorage';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  getSubjectsForClass,
  normalizeClassLevel,
  subjectToTeachingCategory,
  useClassCurricula,
} from '../data/educationCurriculum';
import {
  getMezmurCategoryLabel,
  getMezmurFilterToken,
  loadSavedCustomMezmurCategories,
  PRIMARY_MEZMUR_CATEGORIES,
  saveCustomMezmurCategory,
} from '../data/mezmurCategories';
import {
  AnnualSubjectKey,
  Assignment,
  AssignmentSubmission,
  ChurchEvent,
  ClassLevelKey,
  Department,
  DepartmentLock,
  DepartmentMember,
  DepartmentSession,
  DeptAccessRequest,
  DeptRecord,
  DeptRecordStatus,
  EventType,
  Exam,
  ExamClassLevel,
  Language,
  MemberContribution,
  MemberRegistration,
  Mezmur,
  MezmurCategory,
  OfficialDepartment,
  PageRoute,
  PropertyItem,
  PropertyLoan,
  RegistrationStatus,
  SpiritualQuestion,
  StudentAnnualResult,
  StudentCertificate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentPaymentSubmission,
  Teaching,
  TeachingCategory,
  TeachingStatus,
} from '../types';
import { EducationExamManager } from './EducationExamManager';
import { DepartmentAttendancePanel } from './DepartmentAttendancePanel';
import { StudentNotificationManager } from './StudentNotificationManager';
import { AdminAssignmentsSection } from './admin/AdminAssignmentsSection';
import { AdminPromotionCertSection } from './admin/AdminPromotionCertSection';
import { AdminContributionsSection } from './admin/AdminContributionsSection';
import { AdminSpiritualQaSection } from './admin/AdminSpiritualQaSection';

interface DepartmentPortalProps {
  dept: OfficialDepartment;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (page: PageRoute) => void;
  teachings: Teaching[];
  mezmurs: Mezmur[];
  events: ChurchEvent[];
  registrations: MemberRegistration[];
  studentDirectory?: StudentDirectoryEntry[];
  userDepartmentMemberships?: DepartmentMember[];
}

type WorkspaceTab =
  | 'operations'
  | 'responsibilities'
  | 'attendance'
  | 'module'
  | 'exams'
  | 'assignments'
  | 'promotion_certs'
  | 'qa_desk'
  | 'contributions'
  | 'notifications';
type TaskBoardMode = 'active' | 'archive';

const isActiveTaskStatus = (status: DeptRecordStatus) =>
  status === 'planned' || status === 'active';

const STATUS_LABELS: Record<DeptRecordStatus, { am: string; en: string; color: string }> = {
  planned: { am: 'የታቀደ', en: 'Planned', color: 'text-[#9A3412]' },
  active: { am: 'በሂደት ላይ', en: 'Active', color: 'text-[#0B53A6]' },
  completed: { am: 'የተጠናቀቀ', en: 'Completed', color: 'text-emerald-800' },
  archived: { am: 'በማህደር የተያዘ', en: 'Archived', color: 'text-[#7D6C57]' },
};

export function DepartmentPortal({
  dept,
  lang,
  user,
  isAdmin,
  authLoading,
  onGoogleSignIn,
  onSignOut,
  onNavigate,
  teachings,
  mezmurs,
  events,
  registrations,
  studentDirectory = [],
  userDepartmentMemberships = [],
}: DepartmentPortalProps) {
  const t = UI_COPY[lang];
  const cfg = DEPT_WORKSPACE_CONFIGS[dept];
  const isBootstrapped = Boolean(
    user?.emailVerified &&
      (user?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isSuperAdmin = isAdmin || isBootstrapped;

  // Standalone Isolated Department Username + Password Session
  const [deptSession, setDeptSession] = useState<DepartmentSession | null>(() =>
    loadDeptSession(dept)
  );
  const [localStudentDirectory, setLocalStudentDirectory] = useState<StudentDirectoryEntry[]>([]);

  // Isolated Auth Gate State (Login vs 2-step Admin Code Registration)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginSuccessBanner, setLoginSuccessBanner] = useState<string | null>(null);
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [verifiedCodeInfo, setVerifiedCodeInfo] = useState<{
    codeId: string;
    label: string;
  } | null>(null);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [regFullName, setRegFullName] = useState('');
  const [regRoleTitle, setRegRoleTitle] = useState('የክፍሉ አገልጋይ');
  const [regPhone, setRegPhone] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [regBusy, setRegBusy] = useState(false);
  const [showGoogleFallback, setShowGoogleFallback] = useState(false);

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);
  const [signInBusy, setSignInBusy] = useState(false);

  // Strict Single-Department Isolation + Access Requests + Department Passcode Vault
  const [userAccessRequests, setUserAccessRequests] = useState<DeptAccessRequest[]>([]);
  const [requestNote, setRequestNote] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [deptLock, setDeptLock] = useState<DepartmentLock | null>(null);
  const [deptLockLoaded, setDeptLockLoaded] = useState(false);
  const [unlockedPasscodeHash, setUnlockedPasscodeHash] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [verifyingPasscode, setVerifyingPasscode] = useState(false);

  // Student Broadcast Notifications from this Department
  const [deptNotifications, setDeptNotifications] = useState<StudentNotification[]>([]);

  // Module #2, #3, #4, #5 Department Subscriptions
  const [deptAssignments, setDeptAssignments] = useState<Assignment[]>([]);
  const [deptAssignmentSubs, setDeptAssignmentSubs] = useState<AssignmentSubmission[]>([]);
  const [deptCertificates, setDeptCertificates] = useState<StudentCertificate[]>([]);
  const [deptStudentResults, setDeptStudentResults] = useState<StudentAnnualResult[]>([]);
  const [deptSpiritualQuestions, setDeptSpiritualQuestions] = useState<SpiritualQuestion[]>([]);
  const [deptExams, setDeptExams] = useState<Exam[]>([]);
  const [deptContributions, setDeptContributions] = useState<MemberContribution[]>([]);
  const [deptPaymentSubmissions, setDeptPaymentSubmissions] = useState<StudentPaymentSubmission[]>(
    []
  );
  const [deptPropertyItems, setDeptPropertyItems] = useState<PropertyItem[]>([]);
  const [deptPropertyLoans, setDeptPropertyLoans] = useState<PropertyLoan[]>([]);

  const curricula = useClassCurricula();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('operations');
  const [records, setRecords] = useState<DeptRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Operations & Responsibilities Detail filter state
  const [taskBoardMode, setTaskBoardMode] = useState<TaskBoardMode>('active');
  const [selectedDutyNumber, setSelectedDutyNumber] = useState<number>(1);
  const [dutyStatusFilter, setDutyStatusFilter] = useState<'all' | ResponsibilityStatus>('all');
  const [dutyStatusOverrides, setDutyStatusOverrides] = useState<Record<number, ResponsibilityStatus>>(() => {
    try {
      const raw = window.localStorage.getItem(`dtkm_duty_status_${dept}`);
      return raw ? (JSON.parse(raw) as Record<number, ResponsibilityStatus>) : {};
    } catch {
      return {};
    }
  });
  const [showInlineDuties, setShowInlineDuties] = useState(false);
  const [detailRecordId, setDetailRecordId] = useState<string | null>(null);
  const [archivingRecordId, setArchivingRecordId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DeptRecordStatus>('all');

  // DeptRecord Editor state
  const [recordFormOpen, setRecordFormOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [rType, setRType] = useState<string>(cfg.recordTypes[0].value);
  const [rTitleAm, setRTitleAm] = useState('');
  const [rDetailsAm, setRDetailsAm] = useState('');
  const [rStatus, setRStatus] = useState<DeptRecordStatus>('active');
  const [rDateLabel, setRDateLabel] = useState('');
  const [rMetricLabel, setRMetricLabel] = useState('');
  const [rAmount, setRAmount] = useState<number>(0);
  const [rOwnerName, setROwnerName] = useState('');
  const [rSharedEmails, setRSharedEmails] = useState('');

  // Public Module Quick-Publish States (for education_training, mezmur_arts, program_gubae)
  const [moduleFormOpen, setModuleFormOpen] = useState(false);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [teachingFilterCat, setTeachingFilterCat] = useState<'all' | TeachingCategory>('all');
  const [teachingFilterClass, setTeachingFilterClass] = useState<'all' | ClassLevelKey>('all');
  const [deptTeachingSearch, setDeptTeachingSearch] = useState('');
  const [deptExpandedCourses, setDeptExpandedCourses] = useState<Record<string, boolean>>({});
  const [mezmurFilterCat, setMezmurFilterCat] = useState<string>('all');
  const [deptMezmurSearch, setDeptMezmurSearch] = useState('');
  const [deptMezmurViewMode, setDeptMezmurViewMode] = useState<'grouped' | 'table'>('grouped');
  const [deptExpandedMezmurGroups, setDeptExpandedMezmurGroups] = useState<Record<string, boolean>>({});
  const [deptMezmurPage, setDeptMezmurPage] = useState(1);
  const [savedCustomMezmurCats, setSavedCustomMezmurCats] = useState<string[]>(() =>
    loadSavedCustomMezmurCategories()
  );
  const [addingDeptCustomCat, setAddingDeptCustomCat] = useState(false);
  const [deptNewCustomCatInput, setDeptNewCustomCatInput] = useState('');
  const [previewDeptMezmur, setPreviewDeptMezmur] = useState<Mezmur | null>(null);

  // Education Teaching fields
  const [tTitleAm, setTTitleAm] = useState('');
  const [tSummaryAm, setTSummaryAm] = useState('');
  const [tBodyAm, setTBodyAm] = useState('');
  const [tCategory, setTCategory] = useState<TeachingCategory>('doctrine');
  const [tClassLevel, setTClassLevel] = useState<ExamClassLevel>('kedamay');
  const [tSubject, setTSubject] = useState<AnnualSubjectKey>('doctrine');
  const [tLessonOrder, setTLessonOrder] = useState<number>(1);
  const [tStatus, setTStatus] = useState<TeachingStatus>('published');
  const [tLinkedExamId, setTLinkedExamId] = useState<string>('');
  const [tAuthorName, setTAuthorName] = useState('');
  const [tMinutes, setTMinutes] = useState(5);
  const [tDate, setTDate] = useState('2019 ዓ.ም.');
  const [tFeatured, setTFeatured] = useState(false);

  // Mezmur fields
  const [mTitleAm, setMTitleAm] = useState('');
  const [mSeasonAm, setMSeasonAm] = useState('');
  const [mCategory, setMCategory] = useState<string>('amlak');
  const [mLyricsAm, setMLyricsAm] = useState('');
  const [mComposerAm, setMComposerAm] = useState('የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን');

  // Event fields
  const [eTitleAm, setETitleAm] = useState('');
  const [eDescAm, setEDescAm] = useState('');
  const [eDate, setEDate] = useState('');
  const [eTimeAm, setETimeAm] = useState('');
  const [eLocAm, setELocAm] = useState('ደብረ ታቦር ቅዱስ ሚካኤል አውደ ምሕረት');
  const [eType, setEType] = useState<EventType>('gubae');
  const [eHighlighted, setEHighlighted] = useState(false);

  // Reset UI states when switching between departments
  useEffect(() => {
    setDeptSession(loadDeptSession(dept));
    setAuthMode('login');
    setRegStep(1);
    setAccessCodeInput('');
    setVerifiedCodeInfo(null);
    setLoginPassword('');
    setLoginSuccessBanner(null);
    setAccessError(null);
    setActiveTab('operations');
    setTaskBoardMode('active');
    setSelectedDutyNumber(1);
    setDutyStatusFilter('all');
    try {
      const raw = window.localStorage.getItem(`dtkm_duty_status_${dept}`);
      setDutyStatusOverrides(
        raw ? (JSON.parse(raw) as Record<number, ResponsibilityStatus>) : {}
      );
    } catch {
      setDutyStatusOverrides({});
    }
    setShowInlineDuties(false);
    setDetailRecordId(null);
    setRecordFormOpen(false);
    setEditingRecordId(null);
    setModuleFormOpen(false);
    setEditingModuleId(null);
    setTypeFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setRType(DEPT_WORKSPACE_CONFIGS[dept].recordTypes[0].value);
    setPasscodeInput('');
    setPasscodeError(null);
    setActionError(null);
    setActionNotice(null);
    setConfirmDeleteKey(null);
  }, [dept]);

  // Live verify saved isolated DepartmentSession against Firestore
  useEffect(() => {
    const savedUid = deptSession?.uid;
    if (!savedUid || deptSession?.department !== dept) return;
    const unsub = subscribeDepartmentAccountById(
      savedUid,
      (acc) => {
        if (!acc || acc.department !== dept || acc.status !== 'approved') {
          clearDeptSession(dept);
          setDeptSession(null);
          if (acc && acc.status === 'suspended') {
            setAccessError('ይህ የክፍል መለያ በዋና አስተዳዳሪ በጊዜያዊነት ታግዷል።');
          }
          return;
        }
        const refreshed = toDepartmentSession(acc);
        saveDeptSession(dept, refreshed);
        setDeptSession(refreshed);
      },
      () => {
        // Ignore transient offline errors
      }
    );
    return () => unsub();
  }, [dept, deptSession?.uid, deptSession?.department]);

  const isCodeAuthActive = Boolean(
    deptSession && deptSession.department === dept && deptSession.status === 'approved'
  );

  const effectiveUser: User | null = useMemo(() => {
    if (deptSession && deptSession.department === dept && deptSession.status === 'approved') {
      return {
        uid: deptSession.uid,
        email: deptSession.virtualEmail,
        displayName: deptSession.fullName,
        emailVerified: true,
      } as unknown as User;
    }
    return user;
  }, [deptSession, dept, user]);

  const effectiveStudentDirectory =
    studentDirectory.length > 0 ? studentDirectory : localStudentDirectory;

  // Restore sessionStorage unlock token for this specific department + user
  useEffect(() => {
    if (!user) {
      setUnlockedPasscodeHash('');
      return;
    }
    try {
      const savedHash =
        window.sessionStorage.getItem(`dtkm_dept_unlock_${dept}_${user.uid}`) || '';
      setUnlockedPasscodeHash(savedHash);
    } catch {
      setUnlockedPasscodeHash('');
    }
  }, [dept, user]);

  // Verify user's department staff authorization
  useEffect(() => {
    let cancelled = false;
    if (authLoading) return;
    if (isCodeAuthActive) {
      setHasAccess(true);
      setCheckingAccess(false);
      setAccessError(null);
      return;
    }
    if (!user) {
      setHasAccess(false);
      setCheckingAccess(false);
      setAccessError(null);
      return;
    }

    setCheckingAccess(true);
    setAccessError(null);
    checkDeptStaffAccess(dept, user.uid, user.email, user.emailVerified)
      .then((allowed) => {
        if (!cancelled) {
          setHasAccess(allowed || isSuperAdmin);
          setCheckingAccess(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHasAccess(isSuperAdmin);
          setAccessError(err instanceof Error ? err.message : 'Unable to verify department role.');
          setCheckingAccess(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [dept, user, isSuperAdmin, isCodeAuthActive, authLoading]);

  // Subscribe to this user's own access requests when unauthorized
  useEffect(() => {
    if (authLoading || !user || hasAccess || isSuperAdmin || isCodeAuthActive) {
      setUserAccessRequests([]);
      return;
    }
    const unsub = subscribeUserDeptAccessRequests(
      user.uid,
      setUserAccessRequests,
      () => setUserAccessRequests([])
    );
    return () => unsub();
  }, [authLoading, user, hasAccess, isSuperAdmin, isCodeAuthActive]);

  // Subscribe to this department's optional secret passcode lock (Google staff only)
  useEffect(() => {
    if (authLoading || !user || !hasAccess || isSuperAdmin || isCodeAuthActive) {
      setDeptLock(null);
      setDeptLockLoaded(true);
      return;
    }
    setDeptLockLoaded(false);
    const unsub = subscribeDepartmentLock(
      dept,
      (lock) => {
        setDeptLock(lock);
        setDeptLockLoaded(true);
      },
      () => {
        setDeptLock(null);
        setDeptLockLoaded(true);
      }
    );
    return () => unsub();
  }, [authLoading, user, hasAccess, isSuperAdmin, isCodeAuthActive, dept]);

  const otherDeptMembership = useMemo(
    () =>
      user && !isSuperAdmin && !isCodeAuthActive
        ? userDepartmentMemberships.find(
            (m) => m.uid === user.uid && m.department !== dept
          ) || null
        : null,
    [user, isSuperAdmin, isCodeAuthActive, userDepartmentMemberships, dept]
  );

  const currentDeptRequest = useMemo(
    () => userAccessRequests.find((r) => r.department === dept) || null,
    [userAccessRequests, dept]
  );

  const needsPasscode = Boolean(
    !isSuperAdmin &&
      !isCodeAuthActive &&
      hasAccess &&
      deptLock &&
      unlockedPasscodeHash !== deptLock.passcodeHash
  );

  const canReadDeptData = Boolean(
    effectiveUser &&
      effectiveUser.email &&
      (isCodeAuthActive || (hasAccess && (isSuperAdmin || (deptLockLoaded && !needsPasscode))))
  );

  // Load non-PII approved studentDirectory when signed in via Department Code (no Google Auth)
  useEffect(() => {
    if (authLoading || !canReadDeptData || !isCodeAuthActive || user?.emailVerified) {
      setLocalStudentDirectory([]);
      return;
    }
    const unsub = subscribeStudentDirectory(
      false,
      setLocalStudentDirectory,
      () => setLocalStudentDirectory([])
    );
    return () => unsub();
  }, [authLoading, canReadDeptData, isCodeAuthActive, user?.emailVerified]);

  // Subscribe to department records ONLY after authorization + passcode vault unlock
  useEffect(() => {
    if (authLoading || !canReadDeptData || !effectiveUser?.email) {
      setRecords([]);
      setRecordsLoading(false);
      return;
    }

    setRecordsLoading(true);
    const unsub = subscribeDeptRecords(
      dept,
      effectiveUser.email,
      isSuperAdmin,
      (items) => {
        setRecords(items);
        setRecordsLoading(false);
      },
      (err) => {
        setActionError(err.message);
        setRecordsLoading(false);
      }
    );

    return () => unsub();
  }, [dept, effectiveUser, canReadDeptData, isSuperAdmin, authLoading]);

  // Subscribe to student notifications sent from this department
  useEffect(() => {
    if (authLoading || !canReadDeptData || !effectiveUser) {
      setDeptNotifications([]);
      return;
    }
    if (isSuperAdmin) {
      const unsub = subscribeAllStudentNotifications(
        (items) => setDeptNotifications(items.filter((n) => n.senderDepartment === dept)),
        () => setDeptNotifications([])
      );
      return () => unsub();
    }
    const unsub = subscribeDeptStudentNotifications(
      effectiveUser.uid,
      (items) => setDeptNotifications(items.filter((n) => n.senderDepartment === dept)),
      () => setDeptNotifications([])
    );
    return () => unsub();
  }, [authLoading, canReadDeptData, effectiveUser, isSuperAdmin, dept]);

  // Subscribe to Education Dept modules (#2 Certificates, #3 Assignments, #5 Spiritual Q&A)
  useEffect(() => {
    if (authLoading || !canReadDeptData || !effectiveUser?.email || dept !== 'education_training') {
      setDeptAssignments([]);
      setDeptAssignmentSubs([]);
      setDeptCertificates([]);
      setDeptStudentResults([]);
      setDeptSpiritualQuestions([]);
      setDeptExams([]);
      return;
    }
    const staffEmail = effectiveUser.email.trim().toLowerCase();
    const unsubAssign = subscribeAssignmentsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptAssignments,
      () => setDeptAssignments([])
    );
    const unsubSubs = subscribeAssignmentSubmissionsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptAssignmentSubs,
      () => setDeptAssignmentSubs([])
    );
    const unsubCerts = subscribeCertificatesForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptCertificates,
      () => setDeptCertificates([])
    );
    const unsubRes = subscribeStudentResultsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptStudentResults,
      () => setDeptStudentResults([])
    );
    const unsubQa = subscribeSpiritualQuestionsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptSpiritualQuestions,
      () => setDeptSpiritualQuestions([])
    );
    const unsubExams = subscribeExamsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptExams,
      () => setDeptExams([])
    );
    return () => {
      unsubAssign();
      unsubSubs();
      unsubCerts();
      unsubRes();
      unsubQa();
      unsubExams();
    };
  }, [authLoading, canReadDeptData, effectiveUser, isSuperAdmin, dept]);

  // Subscribe to Finance Dept module (#4 Member Contributions & Receipts + Property Lending)
  useEffect(() => {
    if (authLoading || !canReadDeptData || !effectiveUser?.email || dept !== 'finance_property') {
      setDeptContributions([]);
      setDeptPaymentSubmissions([]);
      setDeptPropertyItems([]);
      setDeptPropertyLoans([]);
      return;
    }
    const staffEmail = effectiveUser.email.trim().toLowerCase();
    const staffOpts = { staffEmail, isBootstrapped: isSuperAdmin };
    const unsubContrib = subscribeContributionsForStaff(
      staffEmail,
      isSuperAdmin,
      setDeptContributions,
      () => setDeptContributions([])
    );
    const unsubPaymentSubs = subscribeFinancePaymentSubmissions(
      setDeptPaymentSubmissions,
      () => setDeptPaymentSubmissions([]),
      200,
      staffOpts
    );
    const unsubPropItems = subscribePropertyItems(
      setDeptPropertyItems,
      () => setDeptPropertyItems([]),
      300,
      staffOpts
    );
    const unsubPropLoans = subscribePropertyLoans(
      setDeptPropertyLoans,
      () => setDeptPropertyLoans([]),
      200,
      staffOpts
    );
    return () => {
      unsubContrib();
      unsubPaymentSubs();
      unsubPropItems();
      unsubPropLoans();
    };
  }, [authLoading, canReadDeptData, effectiveUser, isSuperAdmin, dept]);

  const clearFeedback = () => {
    setActionError(null);
    setActionNotice(null);
  };

  const handlePortalSignOut = async () => {
    clearDeptSession(dept);
    setDeptSession(null);
    if (user) {
      await onSignOut();
    }
  };

  const handleVerifyDeptAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessError(null);
    setVerifyingCode(true);
    try {
      const info = await verifyRegistrationAccessCode(accessCodeInput, 'department', dept);
      setVerifiedCodeInfo({ codeId: info.codeId, label: info.label });
      setRegStep(2);
    } catch (err) {
      setAccessError(
        err instanceof Error ? err.message : 'የክፍሉን መግቢያ ኮድ ማረጋገጥ አልተቻለም።'
      );
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleRegisterDeptAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessError(null);
    if (regPassword.trim() !== regPasswordConfirm.trim()) {
      setAccessError('ሁለቱ የይለፍ ቃሎች (Password) አልተመሳሰሉም።');
      return;
    }
    setRegBusy(true);
    try {
      const created = await registerDepartmentAccountWithCode({
        accessCode: accessCodeInput,
        department: dept,
        username: regUsername,
        password: regPassword,
        fullName: regFullName,
        roleTitle: regRoleTitle,
        phone: regPhone,
      });
      setLoginUsername(created.username);
      setLoginPassword('');
      setAuthMode('login');
      setRegStep(1);
      setAccessCodeInput('');
      setVerifiedCodeInfo(null);
      setRegPassword('');
      setRegPasswordConfirm('');
      setLoginSuccessBanner(
        `ምዝገባዎ ለ«${cfg.nameAm}» በተሳካ ሁኔታ ተጠናቋል! አሁን በተጠቃሚ ስምዎ (${created.username}) እና በይለፍ ቃልዎ ይግቡ።`
      );
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : 'ምዝገባውን ማጠናቀቅ አልተቻለም።');
    } finally {
      setRegBusy(false);
    }
  };

  const handleDeptUsernameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccessError(null);
    setLoginSuccessBanner(null);
    setLoginBusy(true);
    try {
      const acc = await loginDepartmentWithCredentials(dept, loginUsername, loginPassword);
      const sess = toDepartmentSession(acc);
      saveDeptSession(dept, sess);
      setDeptSession(sess);
      setLoginPassword('');
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : 'መግባት አልተቻለም።');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLoginClick = async () => {
    setAccessError(null);
    setSignInBusy(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : 'Sign-in cancelled or failed.');
    } finally {
      setSignInBusy(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(`${user.email || ''} | UID: ${user.uid}`);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      setCopiedUid(false);
    }
  };

  const handleSubmitAccessRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAccessError(null);
    setSubmittingRequest(true);
    try {
      await submitDeptAccessRequest({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'Department Staff',
        department: dept,
        note: requestNote,
      });
      setRequestNote('');
    } catch (err) {
      setAccessError(
        err instanceof Error ? err.message : 'የመዳረሻ ጥያቄውን መላክ አልተቻለም።'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleUnlockDeptPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !deptLock) return;
    setPasscodeError(null);
    setVerifyingPasscode(true);
    try {
      const ok = await verifyDepartmentPasscode(deptLock, passcodeInput);
      if (!ok) {
        setPasscodeError('ያስገቡት የክፍሉ የምስጢር ኮድ ትክክል አይደለም። እባክዎ ደግመው ይሞክሩ።');
        return;
      }
      try {
        window.sessionStorage.setItem(
          `dtkm_dept_unlock_${dept}_${user.uid}`,
          deptLock.passcodeHash
        );
      } catch {
        // Ignore sessionStorage errors
      }
      setUnlockedPasscodeHash(deptLock.passcodeHash);
      setPasscodeInput('');
    } catch (err) {
      setPasscodeError(
        err instanceof Error ? err.message : 'የምስጢር ኮዱን ማረጋገጥ አልተቻለም።'
      );
    } finally {
      setVerifyingPasscode(false);
    }
  };

  const handleLockDeptVault = () => {
    if (!user) return;
    try {
      window.sessionStorage.removeItem(`dtkm_dept_unlock_${dept}_${user.uid}`);
    } catch {
      // Ignore
    }
    setUnlockedPasscodeHash('');
    setPasscodeInput('');
    setPasscodeError(null);
  };

  const buildAuthorizedEmails = (extraRaw: string): string[] => {
    const extras = extraRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const list = [effectiveUser?.email || '', BOOTSTRAPPED_ADMIN_EMAIL, ...extras].filter(Boolean);
    return Array.from(new Set(list)).slice(0, 10);
  };

  const activeRecords = useMemo(
    () => records.filter((rec) => isActiveTaskStatus(rec.status)),
    [records]
  );

  const archivedRecords = useMemo(
    () => records.filter((rec) => !isActiveTaskStatus(rec.status)),
    [records]
  );

  const boardScopedRecords = useMemo(
    () => (taskBoardMode === 'active' ? activeRecords : archivedRecords),
    [taskBoardMode, activeRecords, archivedRecords]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boardScopedRecords.filter((rec) => {
      if (typeFilter !== 'all' && rec.recordType !== typeFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.titleAm.toLowerCase().includes(q) ||
        rec.titleEn.toLowerCase().includes(q) ||
        rec.detailsAm.toLowerCase().includes(q) ||
        rec.detailsEn.toLowerCase().includes(q) ||
        rec.ownerName.toLowerCase().includes(q) ||
        rec.metricLabel.toLowerCase().includes(q)
      );
    });
  }, [boardScopedRecords, typeFilter, statusFilter, searchQuery]);

  const dutyDetails = useMemo(() => getDeptDutyDetails(dept), [dept]);

  const getDutyStatus = (duty: DeptDutyDetail): ResponsibilityStatus => {
    const manual = dutyStatusOverrides[duty.dutyNumber];
    if (manual) return manual;
    const linked = records.filter((r) => r.recordType === duty.linkedRecordType);
    if (linked.some((r) => r.status === 'active')) return 'in_progress';
    if (linked.some((r) => r.status === 'completed' || r.status === 'archived')) {
      return 'completed';
    }
    if (linked.some((r) => r.status === 'planned')) return 'pending';
    return duty.status;
  };

  const handleUpdateDutyStatus = (
    dutyNumber: number,
    nextStatus: ResponsibilityStatus | 'auto'
  ) => {
    setDutyStatusOverrides((prev) => {
      const next = { ...prev };
      if (nextStatus === 'auto') {
        delete next[dutyNumber];
      } else {
        next[dutyNumber] = nextStatus;
      }
      try {
        window.localStorage.setItem(`dtkm_duty_status_${dept}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const dutyStatusCounts = useMemo(() => {
    const counts: Record<ResponsibilityStatus, number> = {
      pending: 0,
      in_progress: 0,
      completed: 0,
    };
    for (const duty of dutyDetails) {
      const manual = dutyStatusOverrides[duty.dutyNumber];
      let st: ResponsibilityStatus = duty.status;
      if (manual) {
        st = manual;
      } else {
        const linked = records.filter((r) => r.recordType === duty.linkedRecordType);
        if (linked.some((r) => r.status === 'active')) st = 'in_progress';
        else if (linked.some((r) => r.status === 'completed' || r.status === 'archived')) {
          st = 'completed';
        } else if (linked.some((r) => r.status === 'planned')) st = 'pending';
      }
      counts[st] += 1;
    }
    return counts;
  }, [dutyDetails, dutyStatusOverrides, records]);

  const filteredDutyDetails = useMemo(() => {
    if (dutyStatusFilter === 'all') return dutyDetails;
    return dutyDetails.filter((duty) => getDutyStatus(duty) === dutyStatusFilter);
  }, [dutyDetails, dutyStatusFilter, dutyStatusOverrides, records]);

  const selectedDuty = useMemo(
    () =>
      dutyDetails.find((d) => d.dutyNumber === selectedDutyNumber) ||
      dutyDetails[0] ||
      null,
    [dutyDetails, selectedDutyNumber]
  );
  const detailRecord = useMemo(
    () => (detailRecordId ? records.find((r) => r.id === detailRecordId) || null : null),
    [records, detailRecordId]
  );

  const deptTeachingClassCounts = useMemo(() => {
    const counts: Record<ClassLevelKey, number> = {
      kedamay: 0,
      kaelay: 0,
      salsay: 0,
      rabay: 0,
    };
    for (const item of teachings) {
      const lvl = item.classLevel || 'all';
      if (lvl === 'all') continue;
      const normalized = normalizeClassLevel(lvl);
      counts[normalized] = (counts[normalized] || 0) + 1;
    }
    return counts;
  }, [teachings]);

  const filteredDeptTeachings = useMemo(() => {
    const q = deptTeachingSearch.trim().toLowerCase();
    return teachings
      .filter((item) => {
        if (teachingFilterCat !== 'all' && item.category !== teachingFilterCat) return false;
        if (teachingFilterClass !== 'all') {
          const lvl = item.classLevel || 'all';
          if (lvl !== 'all' && normalizeClassLevel(lvl) !== teachingFilterClass) return false;
        }
        if (!q) return true;
        return (
          item.titleAm.toLowerCase().includes(q) ||
          item.titleEn.toLowerCase().includes(q) ||
          item.summaryAm.toLowerCase().includes(q) ||
          item.bodyAm.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999));
  }, [teachings, teachingFilterCat, teachingFilterClass, deptTeachingSearch]);

  const deptCourseGroups = useMemo(() => {
    const classSortOrder: Record<string, number> = {
      kedamay: 1,
      kaelay: 2,
      salsay: 3,
      rabay: 4,
      all: 5,
    };
    const map = new Map<
      string,
      { key: string; classKey: string; classLabel: string; subjectLabel: string; items: Teaching[] }
    >();
    for (const item of filteredDeptTeachings) {
      const clsKey =
        item.classLevel && item.classLevel !== 'all'
          ? normalizeClassLevel(item.classLevel)
          : 'all';
      const subjSlug = item.subject || `cat_${item.category}`;
      const key = `${clsKey}::${subjSlug}`;
      const classLabel = CLASS_LEVEL_LABELS[clsKey];
      const subjectLabel = item.subject ? getSubjectLabel(item.subject) : t.teachings[item.category];
      let g = map.get(key);
      if (!g) {
        g = { key, classKey: clsKey, classLabel, subjectLabel, items: [] };
        map.set(key, g);
      }
      g.items.push(item);
    }
    const groups = Array.from(map.values());
    for (const g of groups) {
      g.items.sort((a, b) => (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999));
    }
    groups.sort((a, b) => {
      const clsDiff = (classSortOrder[a.classKey] ?? 99) - (classSortOrder[b.classKey] ?? 99);
      if (clsDiff !== 0) return clsDiff;
      return a.subjectLabel.localeCompare(b.subjectLabel, 'am');
    });
    return groups;
  }, [filteredDeptTeachings, t.teachings]);

  useEffect(() => {
    if (deptCourseGroups.length === 0) return;
    setDeptExpandedCourses((prev) => {
      const next: Record<string, boolean> = {};
      const autoExpandAll = deptTeachingSearch.trim().length > 0 || deptCourseGroups.length <= 2;
      deptCourseGroups.forEach((g, idx) => {
        if (autoExpandAll) {
          next[g.key] = true;
        } else if (g.key in prev) {
          next[g.key] = prev[g.key];
        } else {
          next[g.key] = idx === 0;
        }
      });
      return next;
    });
  }, [deptCourseGroups, deptTeachingSearch]);

  const deptCustomCategoryLabels = useMemo(() => {
    const set = new Set<string>(savedCustomMezmurCats);
    for (const item of mezmurs) {
      if (item.category === 'custom' && item.customCategoryAm?.trim()) {
        set.add(item.customCategoryAm.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'am'));
  }, [mezmurs, savedCustomMezmurCats]);

  const deptMezmurCategoryOptions = useMemo(() => {
    const base = PRIMARY_MEZMUR_CATEGORIES.map((c) => ({
      token: c.key as string,
      labelAm: c.labelAm,
    }));
    const custom = deptCustomCategoryLabels.map((label) => ({
      token: `custom::${label}`,
      labelAm: label,
    }));
    return [...base, ...custom];
  }, [deptCustomCategoryLabels]);

  const deptMezmurTokenCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of mezmurs) {
      const token = getMezmurFilterToken(item);
      map.set(token, (map.get(token) || 0) + 1);
    }
    return map;
  }, [mezmurs]);

  const populatedDeptMezmurCats = useMemo(() => {
    return deptMezmurCategoryOptions.filter(
      (opt) => (deptMezmurTokenCounts.get(opt.token) || 0) > 0
    );
  }, [deptMezmurCategoryOptions, deptMezmurTokenCounts]);

  const filteredDeptMezmurs = useMemo(() => {
    const q = deptMezmurSearch.trim().toLowerCase();
    return mezmurs.filter((item) => {
      if (mezmurFilterCat !== 'all' && getMezmurFilterToken(item) !== mezmurFilterCat) {
        return false;
      }
      if (!q) return true;
      const catLabel = getMezmurCategoryLabel(item, lang).toLowerCase();
      return (
        item.titleAm.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.lyricsAm.toLowerCase().includes(q) ||
        item.seasonAm.toLowerCase().includes(q) ||
        item.composerAm.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [mezmurs, mezmurFilterCat, deptMezmurSearch, lang]);

  const groupedDeptMezmurs = useMemo(() => {
    const orderIdx = new Map<string, number>();
    deptMezmurCategoryOptions.forEach((opt, i) => orderIdx.set(opt.token, i));
    const map = new Map<string, { token: string; label: string; items: Mezmur[] }>();
    for (const item of filteredDeptMezmurs) {
      const token = getMezmurFilterToken(item);
      const label = getMezmurCategoryLabel(item, lang);
      let grp = map.get(token);
      if (!grp) {
        grp = { token, label, items: [] };
        map.set(token, grp);
      }
      grp.items.push(item);
    }
    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const ia = orderIdx.get(a.token) ?? 999;
      const ib = orderIdx.get(b.token) ?? 999;
      if (ia !== ib) return ia - ib;
      return a.label.localeCompare(b.label, 'am');
    });
    return groups;
  }, [filteredDeptMezmurs, deptMezmurCategoryOptions, lang]);

  useEffect(() => {
    if (groupedDeptMezmurs.length === 0) return;
    setDeptExpandedMezmurGroups((prev) => {
      const next: Record<string, boolean> = {};
      const autoExpandAll = deptMezmurSearch.trim().length > 0 || groupedDeptMezmurs.length <= 2;
      groupedDeptMezmurs.forEach((g, idx) => {
        if (autoExpandAll) {
          next[g.token] = true;
        } else if (g.token in prev) {
          next[g.token] = prev[g.token];
        } else {
          next[g.token] = idx === 0;
        }
      });
      return next;
    });
  }, [groupedDeptMezmurs, deptMezmurSearch]);

  useEffect(() => {
    setDeptMezmurPage(1);
  }, [mezmurFilterCat, deptMezmurSearch, deptMezmurViewMode]);

  // Tailored Department KPIs for All 7 Departments
  const summaryStats = useMemo(() => {
    if (dept === 'hr_admin') {
      const registeredCount = records.filter((r) => r.recordType === 'servant_registry').length;
      const placedCount = records.filter(
        (r) => r.recordType === 'placement' || r.recordType === 'service_roles'
      ).length;
      const attendanceCount = records.filter(
        (r) => r.recordType === 'attendance_log' || r.recordType === 'orientation'
      ).length;
      const conflictCount = records.filter((r) => r.recordType === 'conflict_resolution').length;
      return [
        { label: 'የተመዘገቡ አገልጋዮች', value: `${registeredCount}`, tone: 'text-[#0B53A6]' },
        { label: 'ምደባና የሥራ ድርሻ', value: `${placedCount}`, tone: 'text-emerald-800' },
        { label: 'ተሳትፎና አቀባበል', value: `${attendanceCount}`, tone: 'text-[#0B53A6]' },
        { label: 'የችግርና ግጭት አፈታት', value: `${conflictCount}`, tone: 'text-[#8B1E1E]' },
      ];
    }

    if (dept === 'mezmur_arts') {
      const rehearsalCount = records.filter((r) => r.recordType === 'rehearsal').length;
      const liturgyCount = records.filter((r) => r.recordType === 'liturgy_prep').length;
      const talentCount = records.filter((r) => r.recordType === 'talent_scouting').length;
      const careArtsCount = records.filter(
        (r) => r.recordType === 'instrument_care' || r.recordType === 'arts_piece'
      ).length;
      return [
        { label: 'የመዘምራን ልምምድ', value: `${rehearsalCount}`, tone: 'text-[#0B53A6]' },
        { label: 'የበዓላት ዝማሬ', value: `${liturgyCount}`, tone: 'text-[#8B1E1E]' },
        { label: 'ችሎታ ያላቸው አባላት', value: `${talentCount}`, tone: 'text-emerald-800' },
        { label: 'መሣሪያዎችና ሥነ-ጥበብ', value: `${careArtsCount}`, tone: 'text-[#1F1915]' },
      ];
    }

    if (dept === 'program_gubae') {
      const planCount = records.filter((r) => r.recordType === 'gubae_program').length;
      const feastCount = records.filter(
        (r) => r.recordType === 'feast_prep' || r.recordType === 'pilgrimage_plan'
      ).length;
      const staffingCount = records.filter((r) => r.recordType === 'servant_allocation').length;
      const reviewCount = records.filter((r) => r.recordType === 'program_review').length;
      return [
        { label: 'የዓመት/ወር/ሳምንት ዕቅድ', value: `${planCount}`, tone: 'text-[#0B53A6]' },
        { label: 'በዓላትና ጉባኤያት', value: `${feastCount}`, tone: 'text-[#8B1E1E]' },
        { label: 'የአገልጋዮች ሥራ ክፍፍል', value: `${staffingCount}`, tone: 'text-[#0B53A6]' },
        { label: 'የፕሮግራም ግምገማ', value: `${reviewCount}`, tone: 'text-emerald-800' },
      ];
    }

    if (dept === 'info_relations') {
      const internalCount = records.filter((r) => r.recordType === 'circular').length;
      const dispatchCount = records.filter((r) => r.recordType === 'public_dispatch').length;
      const mediaCount = records.filter((r) => r.recordType === 'media_production').length;
      const archiveCount = records.filter(
        (r) => r.recordType === 'archive_log' || r.recordType === 'union_report'
      ).length;
      return [
        { label: 'የውስጥ መረጃ ልውውጥ', value: `${internalCount}`, tone: 'text-[#0B53A6]' },
        { label: 'ማስታወቂያና ዜና ዘገባ', value: `${dispatchCount}`, tone: 'text-emerald-800' },
        { label: 'ፎቶ/ቪዲዮ/ግራፊክስ', value: `${mediaCount}`, tone: 'text-[#8B1E1E]' },
        { label: 'ማህደርና መልካም ገጽታ', value: `${archiveCount}`, tone: 'text-[#1F1915]' },
      ];
    }

    if (dept === 'education_training') {
      const planCount = records.filter((r) => r.recordType === 'curriculum').length;
      const trainingCount = records.filter((r) => r.recordType === 'training_session').length;
      const qualityCount = records.filter((r) => r.recordType === 'quality_tracking').length;
      const materialsCount = records.filter(
        (r) => r.recordType === 'training_materials' || r.recordType === 'study_circle'
      ).length;
      return [
        { label: 'የስልጠና ዕቅድ', value: `${planCount}`, tone: 'text-[#0B53A6]' },
        { label: 'የክህሎት ስልጠናዎች', value: `${trainingCount}`, tone: 'text-emerald-800' },
        { label: 'የጥራት ክትትል', value: `${qualityCount}`, tone: 'text-[#8B1E1E]' },
        { label: 'መርጃ ሰነድና ቅንጅት', value: `${materialsCount}`, tone: 'text-[#1F1915]' },
      ];
    }

    if (dept === 'finance_property') {
      const income = records
        .filter((r) => r.recordType === 'income')
        .reduce((acc, r) => acc + (r.amount || 0), 0);
      const expense = records
        .filter((r) => r.recordType === 'expense')
        .reduce((acc, r) => acc + (r.amount || 0), 0);
      const assetEntries = records.filter(
        (r) => r.recordType === 'inventory' || r.recordType === 'property_io'
      ).length;
      return [
        {
          label: pickLang(lang, 'ጠቅላላ ገቢ (ETB)', 'Total Income (ETB)'),
          value: `${income.toLocaleString()}`,
          tone: 'text-emerald-800',
        },
        {
          label: pickLang(lang, 'ጠቅላላ ወጪ (ETB)', 'Total Expense (ETB)'),
          value: `${expense.toLocaleString()}`,
          tone: 'text-[#8B1E1E]',
        },
        {
          label: pickLang(lang, 'የተጣራ ቀሪ ሒሳብ (ETB)', 'Net Balance (ETB)'),
          value: `${(income - expense).toLocaleString()}`,
          tone: 'text-[#0B53A6]',
        },
        {
          label: 'የንብረትና መግቢያ/መውጫ ሰነድ',
          value: `${assetEntries}`,
          tone: 'text-[#1F1915]',
        },
      ];
    }

    // planning_dev
    const activeCount = records.filter((r) => r.status === 'active').length;
    const completedCount = records.filter((r) => r.status === 'completed').length;
    const avgProgress =
      records.length > 0
        ? Math.round(
            records.reduce((acc, r) => acc + Math.min(100, Math.max(0, r.amount || 0)), 0) /
              records.length
          )
        : 0;
    return [
      {
        label: pickLang(lang, 'ጠቅላላ ዕቅድና ፕሮጀክት', 'Total Initiatives'),
        value: `${records.length}`,
        tone: 'text-[#0B53A6]',
      },
      {
        label: pickLang(lang, 'በሂደት ላይ', 'In Progress'),
        value: `${activeCount}`,
        tone: 'text-[#0B53A6]',
      },
      {
        label: pickLang(lang, 'የተጠናቀቁ', 'Completed'),
        value: `${completedCount}`,
        tone: 'text-emerald-800',
      },
      {
        label: pickLang(lang, 'አማካይ አፈጻጸም', 'Avg Completion'),
        value: `${avgProgress}%`,
        tone: 'text-[#8B1E1E]',
      },
    ];
  }, [dept, records, lang]);

  const recordTypeLabel = (typeVal: string) => {
    const found = cfg.recordTypes.find((rt) => rt.value === typeVal);
    return found ? pickLang(lang, found.labelAm, found.labelEn) : typeVal;
  };

  const quickActions = DEPARTMENT_QUICK_ACTIONS[dept];
  const activeFieldSpec = useMemo(() => getDeptFieldSpec(dept, rType), [dept, rType]);

  // --- Record CRUD Handlers ---
  const openNewRecord = () => {
    clearFeedback();
    setEditingRecordId(null);
    const defaultType =
      typeFilter !== 'all' ? typeFilter : cfg.recordTypes[0].value;
    const spec = getDeptFieldSpec(dept, defaultType);
    setRType(defaultType);
    setRTitleAm('');
    setRDetailsAm('');
    setRStatus('active');
    setRDateLabel('ኅዳር 2019 ዓ.ም.');
    setRMetricLabel(spec.metricOptions?.[0] || '');
    setRAmount(0);
    setROwnerName(effectiveUser?.displayName || '');
    setRSharedEmails('');
    setRecordFormOpen(true);
  };

  const openQuickAction = (preset: DeptTaskActionPreset) => {
    clearFeedback();
    setEditingRecordId(null);
    const spec = getDeptFieldSpec(dept, preset.recordType);
    setTypeFilter(preset.recordType);
    setRType(preset.recordType);
    setRTitleAm('');
    setRDetailsAm('');
    setRStatus(preset.defaultStatus);
    setRDateLabel('ኅዳር 2019 ዓ.ም.');
    setRMetricLabel(spec.metricOptions?.[0] || '');
    setRAmount(0);
    setROwnerName(effectiveUser?.displayName || '');
    setRSharedEmails('');
    setRecordFormOpen(true);
  };

  const openEditRecord = (rec: DeptRecord) => {
    clearFeedback();
    setEditingRecordId(rec.id);
    setRType(rec.recordType);
    setRTitleAm(rec.titleAm);
    setRDetailsAm(rec.detailsAm);
    setRStatus(rec.status);
    setRDateLabel(rec.dateLabel);
    setRMetricLabel(rec.metricLabel);
    setRAmount(rec.amount);
    setROwnerName(rec.ownerName);
    const extras = (rec.authorizedEmails || []).filter(
      (em) =>
        em.toLowerCase() !== (effectiveUser?.email || '').toLowerCase() &&
        em.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    setRSharedEmails(extras.join(', '));
    setRecordFormOpen(true);
  };

  const openNewRecordForDuty = (duty: DeptDutyDetail) => {
    clearFeedback();
    setEditingRecordId(null);
    const spec = getDeptFieldSpec(dept, duty.linkedRecordType);
    const targetStatus: DeptRecordStatus =
      duty.defaultStatus === 'completed' ? 'active' : duty.defaultStatus;
    setActiveTab('operations');
    setTaskBoardMode('active');
    setStatusFilter('all');
    setTypeFilter(duty.linkedRecordType);
    setRType(duty.linkedRecordType);
    setRTitleAm('');
    setRDetailsAm('');
    setRStatus(targetStatus);
    setRDateLabel('ኅዳር 2019 ዓ.ም.');
    setRMetricLabel(spec.metricOptions?.[0] || '');
    setRAmount(0);
    setROwnerName(effectiveUser?.displayName || '');
    setRSharedEmails('');
    setRecordFormOpen(true);
  };

  const handleToggleArchiveStatus = async (rec: DeptRecord) => {
    if (!effectiveUser) return;
    clearFeedback();
    setArchivingRecordId(rec.id);
    const nextStatus: DeptRecordStatus = isActiveTaskStatus(rec.status)
      ? 'archived'
      : 'active';
    try {
      await updateDeptRecord(rec.id, {
        department: rec.department,
        recordType: rec.recordType,
        titleAm: rec.titleAm,
        titleEn: rec.titleEn,
        detailsAm: rec.detailsAm,
        detailsEn: rec.detailsEn,
        status: nextStatus,
        dateLabel: rec.dateLabel,
        metricLabel: rec.metricLabel,
        amount: rec.amount,
        ownerName: rec.ownerName,
        authorizedEmails:
          rec.authorizedEmails && rec.authorizedEmails.length > 0
            ? rec.authorizedEmails
            : buildAuthorizedEmails(''),
      });
      setActionNotice(
        nextStatus === 'archived'
          ? pickLang(lang, 'መዝገቡ ወደ ማህደር ተዛውሯል።', 'Record moved to Archive.')
          : pickLang(lang, 'መዝገቡ ወደ ንቁ ተግባራት ተመልሷል።', 'Record restored to Active Tasks.')
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'የመዝገቡን ሁኔታ መቀየር አልተቻለም።'
      );
    } finally {
      setArchivingRecordId(null);
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveUser) return;
    clearFeedback();
    setSaving(true);
    try {
      const payload = {
        department: dept,
        recordType: rType,
        titleAm: rTitleAm,
        titleEn: rTitleAm,
        detailsAm: rDetailsAm,
        detailsEn: rDetailsAm,
        status: rStatus,
        dateLabel: rDateLabel,
        metricLabel: rMetricLabel,
        amount: Number.isFinite(rAmount) ? rAmount : 0,
        ownerName: rOwnerName,
        authorizedEmails: buildAuthorizedEmails(rSharedEmails),
      };
      if (editingRecordId) {
        await updateDeptRecord(editingRecordId, payload);
      } else {
        await createDeptRecord(effectiveUser.uid, payload);
      }
      setRecordFormOpen(false);
      setTaskBoardMode(isActiveTaskStatus(rStatus) ? 'active' : 'archive');
      setStatusFilter('all');
      setActionNotice(pickLang(lang, 'የክፍሉ መዝገብ በትክክል ተቀምጧል።', 'Department record saved.'));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'የክፍሉን መዝገብ ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDeptRecords = async () => {
    if (!effectiveUser) return;
    clearFeedback();
    setSeeding(true);
    try {
      await seedDepartmentStarterRecords(dept, effectiveUser.uid, buildAuthorizedEmails(''));
      setActionNotice(
        pickLang(
          lang,
          'የዚህ ክፍል መነሻ የሥራ ናሙናዎች ወደ ዳታቤዝ ተጭነዋል።',
          'Starter operational records loaded for this department.'
        )
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load starter records.');
    } finally {
      setSeeding(false);
    }
  };

  // --- Integrated Public Module Handlers ---
  const hasPublicModule =
    dept === 'education_training' ||
    dept === 'mezmur_arts' ||
    dept === 'program_gubae' ||
    dept === 'hr_admin';

  const moduleTabLabel = useMemo(() => {
    if (dept === 'education_training') {
      return pickLang(lang, 'የታተሙ ትምህርቶች (ድረ-ገጽ)', 'Public Teachings');
    }
    if (dept === 'mezmur_arts') {
      return pickLang(lang, 'የመዝሙር ማህደር (ድረ-ገጽ)', 'Public Mezmurs');
    }
    if (dept === 'program_gubae') {
      return pickLang(lang, 'የጉባኤ መርሐግብር (ድረ-ገጽ)', 'Public Schedule');
    }
    if (dept === 'hr_admin') {
      return pickLang(lang, 'የአባላት ምዝገባ ጥያቄዎች', 'Member Applications');
    }
    return '';
  }, [dept, lang]);

  const openNewModuleItem = () => {
    clearFeedback();
    setEditingModuleId(null);
    if (dept === 'education_training') {
      setTTitleAm('');
      setTSummaryAm('');
      setTBodyAm('');
      const targetClass: ExamClassLevel =
        teachingFilterClass !== 'all' ? teachingFilterClass : 'kedamay';
      const firstSubj = getSubjectsForClass(targetClass)[0]?.key || 'doctrine';
      const maxOrder = teachings
        .filter((x) => (x.classLevel || 'all') === targetClass && (x.subject || '') === firstSubj)
        .reduce((max, x) => Math.max(max, x.lessonOrder || 0), 0);
      setTClassLevel(targetClass);
      setTSubject(firstSubj);
      setTCategory(
        teachingFilterCat !== 'all'
          ? teachingFilterCat
          : subjectToTeachingCategory(firstSubj)
      );
      setTLessonOrder(Math.min(999, maxOrder + 1));
      setTStatus('published');
      setTLinkedExamId('');
      setTAuthorName(effectiveUser?.displayName || 'የትምህርት እና ስልጠና ክፍል');
      setTMinutes(5);
      setTDate('2019 ዓ.ም.');
      setTFeatured(false);
    } else if (dept === 'mezmur_arts') {
      const initialToken = mezmurFilterCat !== 'all' ? mezmurFilterCat : 'amlak';
      const initialLabel = initialToken.startsWith('custom::')
        ? initialToken.slice('custom::'.length)
        : deptMezmurCategoryOptions.find((o) => o.token === initialToken)?.labelAm || initialToken;
      setMTitleAm('');
      setMSeasonAm(initialLabel);
      setMCategory(initialToken);
      setMLyricsAm('');
      setMComposerAm('የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን');
      setAddingDeptCustomCat(false);
      setDeptNewCustomCatInput('');
    } else if (dept === 'program_gubae') {
      setETitleAm('');
      setEDescAm('');
      setEDate('');
      setETimeAm('');
      setELocAm('ደብረ ታቦር ቅዱስ ሚካኤል አውደ ምሕረት');
      setEType('gubae');
      setEHighlighted(false);
    }
    setModuleFormOpen(true);
  };

  const openNewMezmurForToken = (token: string) => {
    clearFeedback();
    setEditingModuleId(null);
    const label = token.startsWith('custom::')
      ? token.slice('custom::'.length)
      : deptMezmurCategoryOptions.find((o) => o.token === token)?.labelAm || token;
    setMTitleAm('');
    setMSeasonAm(label);
    setMCategory(token);
    setMLyricsAm('');
    setMComposerAm('የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን');
    setAddingDeptCustomCat(false);
    setDeptNewCustomCatInput('');
    setModuleFormOpen(true);
  };

  const handleAddDeptCustomMezmurCategory = () => {
    const clean = deptNewCustomCatInput.trim();
    if (clean.length < 2) {
      setActionError('የምድቡ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
      return;
    }
    const updated = saveCustomMezmurCategory(clean);
    setSavedCustomMezmurCats(updated);
    const token = `custom::${clean}`;
    setMCategory(token);
    if (!editingModuleId) {
      setMSeasonAm(clean);
    }
    setDeptNewCustomCatInput('');
    setAddingDeptCustomCat(false);
    setActionError(null);
  };

  const handleSavePublicModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveUser) return;
    clearFeedback();
    setSaving(true);
    try {
      if (dept === 'education_training') {
        const cleanBody = tBodyAm.trim();
        const derivedSummary = tSummaryAm.trim() || cleanBody.slice(0, 160);
        const cleanAuthor = tAuthorName.trim() || effectiveUser.displayName || 'የትምህርት ክፍል';
        const cleanDate = tDate.trim() || '2019 ዓ.ም.';
        const payload = {
          titleAm: tTitleAm,
          titleEn: tTitleAm,
          summaryAm: derivedSummary,
          summaryEn: derivedSummary,
          bodyAm: cleanBody,
          bodyEn: cleanBody,
          category: tCategory,
          classLevel: tClassLevel,
          subject: tSubject,
          lessonOrder: tLessonOrder,
          status: tStatus,
          linkedDocumentId: '',
          linkedExamId: tLinkedExamId,
          authorName: cleanAuthor,
          readingMinutes: tMinutes,
          publishedDate: cleanDate,
          featured: tFeatured,
        };
        if (editingModuleId) {
          await updateTeaching(editingModuleId, payload);
        } else {
          await createTeaching(effectiveUser.uid, payload);
        }
        setModuleFormOpen(false);
        setActionNotice('በሞባይል አፑ እና በዋናው ድረ-ገጽ ላይ ተቀምጧል።');
        return;
      } else if (dept === 'mezmur_arts') {
        const isCustom = mCategory.startsWith('custom::');
        const resolvedCategory: MezmurCategory = isCustom
          ? 'custom'
          : (mCategory as MezmurCategory);
        const customCategoryAm = isCustom ? mCategory.slice('custom::'.length) : '';
        const defaultLabel = isCustom
          ? customCategoryAm
          : deptMezmurCategoryOptions.find((o) => o.token === mCategory)?.labelAm || mCategory;
        const cleanSeason = mSeasonAm.trim() || defaultLabel;
        const cleanComposer = mComposerAm.trim() || 'የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን';
        const payload = {
          titleAm: mTitleAm,
          titleEn: mTitleAm,
          seasonAm: cleanSeason,
          seasonEn: cleanSeason,
          category: resolvedCategory,
          customCategoryAm,
          lyricsAm: mLyricsAm,
          lyricsEn: mLyricsAm,
          composerAm: cleanComposer,
          composerEn: cleanComposer,
        };
        if (editingModuleId) await updateMezmur(editingModuleId, payload);
        else await createMezmur(effectiveUser.uid, payload);
      } else if (dept === 'program_gubae') {
        const payload = {
          titleAm: eTitleAm,
          titleEn: eTitleAm,
          descriptionAm: eDescAm,
          descriptionEn: eDescAm,
          eventDate: eDate,
          timeLabelAm: eTimeAm,
          timeLabelEn: eTimeAm,
          locationAm: eLocAm,
          locationEn: eLocAm,
          eventType: eType,
          isHighlighted: eHighlighted,
        };
        if (editingModuleId) await updateEvent(editingModuleId, payload);
        else await createEvent(effectiveUser.uid, payload);
      }
      setModuleFormOpen(false);
      setActionNotice('በዋናው ድረ-ገጽ ላይ ተቀምጧል።');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'መረጃውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (
    kind: 'record' | 'teaching' | 'mezmur' | 'event',
    id: string
  ) => {
    clearFeedback();
    try {
      if (kind === 'record') await deleteDeptRecord(id);
      if (kind === 'teaching') await deleteTeaching(id);
      if (kind === 'mezmur') await deleteMezmur(id);
      if (kind === 'event') await deleteEvent(id);
      setConfirmDeleteKey(null);
      setActionNotice(pickLang(lang, 'መረጃው ተሰርዟል።', 'Record deleted.'));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete record.');
    }
  };

  // =========================================================================
  // RENDER 1: LOADING STATE
  // =========================================================================
  if (
    !isCodeAuthActive &&
    (authLoading || (user && (checkingAccess || (hasAccess && !isSuperAdmin && !deptLockLoaded))))
  ) {
    return (
      <div className="min-h-screen brana-desk flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-5" tickCount={3}>
          <div className="flex-1 brana-page p-6 sm:p-8">
            <div className="border-2 border-[#8B1E1E]/25 rounded-lg p-6 text-center bg-[#FFFDF7]/90 space-y-2">
              <p className="text-xs font-bold text-[#8B1E1E]">
                ❖ {cfg.code} · {cfg.nameAm} ❖
              </p>
              <p className="text-sm text-[#4A3E31]">
                {pickLang(
                  lang,
                  `የ${cfg.nameAm} የመግቢያ ፍቃድ በመረጋገጥ ላይ ነው...`,
                  `Verifying ${cfg.nameEn} credentials...`
                )}
              </p>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  // =========================================================================
  // RENDER 2: ISOLATED SINGLE DEPARTMENT AUTH GATE (CODE -> REGISTER -> LOGIN)
  // =========================================================================
  if (!effectiveUser) {
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-3 sm:p-6 lg:p-8">
        <BranaBookFrame className="max-w-5xl w-full" spineClassName="w-4 sm:w-6" tickCount={5}>
          <div className="flex-1 brana-page p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Top Book Folio Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="text-xs font-medium text-[#5C4E3D] hover:text-[#0B53A6] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.admin.backToSite}</span>
              </button>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#8B1E1E] tabular-nums">
                  ❖ ክፍል {cfg.code}
                </span>
                <span className="text-[#D4C29E]">·</span>
                <span className="font-semibold text-[#0B53A6] truncate">{t.brandShort}</span>
              </div>
            </div>

            {/* Open Book Spread: Capabilities Folio + Isolated Dept Auth Folio */}
            <div className="border-2 border-[#8B1E1E]/25 rounded-lg bg-[#FFFDF7]/95 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* Left Folio: Department Scope & What Works Inside */}
              <div className="lg:col-span-6 p-6 sm:p-8 bg-[#FBF4E2]/70 border-b lg:border-b-0 lg:border-r border-[#DFCFAF] space-y-5">
                <div>
                  <p className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums mb-1.5">
                    ❖ ክፍል {cfg.code} · ራሱን የቻለ የሥራ መድረክ ❖
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#0B53A6] font-editorial leading-snug flex items-center gap-2.5">
                    <span>{cfg.nameAm}</span>
                    <EthiopianCrossMark className="w-6 h-6 shrink-0" />
                  </h1>
                  <ManuscriptFiligreeDivider compact className="mt-1.5 max-w-xs" />
                </div>

                <p className="text-sm text-[#4A3E31] leading-relaxed">{cfg.loginSubtitleAm}</p>

                <div className="pt-2">
                  <p className="text-xs font-bold text-[#8B1E1E] mb-3">
                    ❖ በክፍሉ ውስጥ የሚከናወኑ ኦፊሴላዊ ተግባራት ({cfg.dutiesAm.length})
                  </p>
                  <ul className="space-y-2">
                    {cfg.dutiesAm.map((duty, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-2.5 text-xs sm:text-sm text-[#1F1915]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#0B53A6] shrink-0 mt-0.5" />
                        <span>{duty}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right Folio: Code -> Username/Password Registration & Login */}
              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-5 bg-[#FFFDF7]">
                {/* Mode Tabs */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAccessError(null);
                    }}
                    className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      authMode === 'login'
                        ? 'bg-[#0B53A6] text-white shadow-xs'
                        : 'text-[#4A3E31] hover:text-[#1F1915]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>መግቢያ (Login)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAccessError(null);
                      setLoginSuccessBanner(null);
                    }}
                    className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                      authMode === 'register'
                        ? 'bg-[#8B1E1E] text-white shadow-xs'
                        : 'text-[#4A3E31] hover:text-[#1F1915]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>አዲስ ምዝገባ (በኮድ)</span>
                  </button>
                </div>

                {loginSuccessBanner && (
                  <div className="border border-emerald-700/35 bg-emerald-50 text-emerald-900 rounded-md p-3 text-xs leading-relaxed">
                    {loginSuccessBanner}
                  </div>
                )}

                {accessError && (
                  <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs leading-relaxed">
                    {accessError}
                  </div>
                )}

                {authMode === 'login' ? (
                  <form onSubmit={handleDeptUsernameLogin} className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#0B53A6] font-editorial">
                        ወደ {cfg.nameAm} ይግቡ
                      </h2>
                      <p className="text-xs text-[#5C4E3D] mt-0.5">
                        ከአስተዳዳሪ በተሰጠዎት ኮድ ከተመዘገቡ በኋላ በተጠቃሚ ስምዎ (Username) እና የይለፍ ቃልዎ ይግቡ።
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#4A3E31]">
                        የተጠቃሚ ስም (Username) *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={32}
                        autoComplete="username"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="ለምሳሌ፦ abebe_mezmur"
                        className="w-full h-10 px-3 text-sm font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#4A3E31]">
                        የይለፍ ቃል (Password) *
                      </label>
                      <div className="relative">
                        <input
                          type={showLoginPw ? 'text' : 'password'}
                          required
                          minLength={4}
                          maxLength={64}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="የይለፍ ቃልዎን ያስገቡ..."
                          className="w-full h-10 pl-3 pr-10 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPw((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
                          aria-label="Toggle password visibility"
                        >
                          {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loginBusy}
                      className="w-full px-5 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{loginBusy ? 'በማረጋገጥ ላይ...' : `ወደ ${cfg.nameAm} ግባ`}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : regStep === 1 ? (
                  <form onSubmit={handleVerifyDeptAccessCode} className="space-y-4">
                    <div>
                      <p className="text-[11px] font-bold text-[#8B1E1E]">
                        ደረጃ 1 ከ 2 · ከአስተዳዳሪ የተሰጠ የክፍል መግቢያ ኮድ
                      </p>
                      <h2 className="text-lg font-bold text-[#0B53A6] font-editorial mt-0.5">
                        የ{cfg.nameAm} ኮድ ያስገቡ
                      </h2>
                      <p className="text-xs text-[#5C4E3D] mt-0.5">
                        ከዋና አስተዳዳሪ የተሰጠዎትን የዚህ ክፍል መግቢያ ኮድ ሲያስገቡ የምዝገባ ቅጹ ይከፈትልዎታል።
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#4A3E31]">
                        የክፍል መግቢያ ኮድ (Department Access Code) *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={6}
                        maxLength={40}
                        value={accessCodeInput}
                        onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                        placeholder="ለምሳሌ፦ DTKM-EDU-1234-5678"
                        className="w-full h-11 px-3 text-sm font-mono tracking-wider bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={verifyingCode}
                      className="w-full px-5 py-2.5 text-sm font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#731818] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{verifyingCode ? 'በማረጋገጥ ላይ...' : 'ኮዱን አረጋግጥና ቀጥል'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterDeptAccount} className="space-y-3">
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-700/30 rounded-md px-3 py-2 text-xs text-emerald-900">
                      <span className="font-semibold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>ኮድ ተረጋግጧል ({verifiedCodeInfo?.label || cfg.nameAm})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRegStep(1);
                          setVerifiedCodeInfo(null);
                        }}
                        className="underline font-semibold cursor-pointer"
                      >
                        ኮድ ቀይር
                      </button>
                    </div>

                    <p className="text-[11px] font-bold text-[#8B1E1E]">
                      ደረጃ 2 ከ 2 · መለያ (Username &amp; Password) ይፍጠሩ
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">ሙሉ ስም *</label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={100}
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="ሙሉ ስም..."
                          className="w-full h-9 px-3 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">በክፍሉ ድርሻ *</label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={regRoleTitle}
                          onChange={(e) => setRegRoleTitle(e.target.value)}
                          placeholder="ለምሳሌ፦ የክፍሉ ሰብሳቢ / ጸሐፊ"
                          className="w-full h-9 px-3 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">ስልክ ቁጥር (አማራጭ)</label>
                        <input
                          type="tel"
                          maxLength={25}
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="09..."
                          className="w-full h-9 px-3 text-sm font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">
                          የተጠቃሚ ስም (Username — የእንግሊዝኛ ፊደል/ቁጥር) *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={32}
                          pattern="[A-Za-z0-9_-]{3,32}"
                          value={regUsername}
                          onChange={(e) => setRegUsername(e.target.value)}
                          placeholder="ለምሳሌ፦ abebe_edu1 (ቢያንስ 3 ፊደል)"
                          className="w-full h-9 px-3 text-sm font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">የይለፍ ቃል (Password) *</label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          maxLength={64}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="ቢያንስ 4 ፊደላት/ቁጥሮች"
                          className="w-full h-9 px-3 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#4A3E31]">የይለፍ ቃል ያረጋግጡ *</label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          maxLength={64}
                          value={regPasswordConfirm}
                          onChange={(e) => setRegPasswordConfirm(e.target.value)}
                          placeholder="ድጋሚ ያስገቡ"
                          className="w-full h-9 px-3 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={regBusy}
                      className="w-full px-5 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{regBusy ? 'በመመዝገብ ላይ...' : 'ምዝገባውን አጠናቅቅ'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {/* Secondary Google Staff Option & Strict Isolation Notice */}
                <div className="pt-4 border-t border-[#DFCFAF] text-xs text-[#5C4E3D] space-y-2.5">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[#8B1E1E]">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      ጥብቅ ክፍል-ተኮር መግቢያ፦ ይህ መድረክ ለ{cfg.nameAm} ብቻ የተለየ ነው፤ ሌሎች ክፍላትንም ሆነ አስተዳደርን አይከፍትም።
                    </span>
                  </p>

                  {!showGoogleFallback ? (
                    <button
                      type="button"
                      onClick={() => setShowGoogleFallback(true)}
                      className="text-[11px] font-semibold text-[#0B53A6] hover:underline cursor-pointer"
                    >
                      በGoogle የተመደቡ ቀዳሚ የክፍል አገልጋዮች / ዋና አስተዳዳሪ መግቢያ →
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={signInBusy}
                      onClick={handleLoginClick}
                      className="w-full px-4 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{signInBusy ? 'በመግባት ላይ...' : 'በGoogle ይግቡ'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  // =========================================================================
  // RENDER 3: SIGNED IN (GOOGLE) BUT NOT AUTHORIZED FOR THIS DEPARTMENT
  // =========================================================================
  if (!hasAccess && !isCodeAuthActive && user) {
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-lg w-full" spineClassName="w-4 sm:w-6" tickCount={4}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            {otherDeptMembership ? (
              <div className="border-2 border-[#8B1E1E]/40 rounded-lg p-6 sm:p-8 bg-[#FFFDF7]/95 space-y-5">
                <div className="border-b border-[#DFCFAF] pb-3">
                  <p className="text-xs font-bold text-[#8B1E1E] mb-1 inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    <span>❖ ጥብቅ የክፍላት መለያየት ሕግ (Strict Isolation) ❖</span>
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#8B1E1E] font-editorial">
                    ወደ ሌላ ክፍል መግባት አይፈቀድም
                  </h1>
                </div>

                <div className="bg-[#FDF2F2] border border-[#8B1E1E]/30 rounded-md p-4 text-sm text-[#3D3329] leading-relaxed space-y-2">
                  <p>
                    እርስዎ በ<strong>{DEPT_WORKSPACE_CONFIGS[otherDeptMembership.department].nameAm}</strong>{' '}
                    ({otherDeptMembership.roleTitle}) ብቻ የተመደቡ ነዎት።
                  </p>
                  <p className="text-xs text-[#5C4E3D]">
                    በሰንበት ት/ቤቱ ጥብቅ ሕግ መሠረት አንዱ ክፍል የሌላውን ክፍል (<strong>{cfg.nameAm}</strong>) መድረክ ወይም መረጃ Access ማድረግ አይችልም። ሁሉንም 7ቱን ክፍላት የሚያየው ዋና አስተዳዳሪ ብቻ ነው።
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate(`dept/${otherDeptMembership.department}`)}
                    className="px-4 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>ወደ የእኔ ክፍል ({DEPT_WORKSPACE_CONFIGS[otherDeptMembership.department].code}) ሂድ</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-4 py-2.5 text-sm font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                  >
                    {t.register.signOut}
                  </button>
                </div>
              </div>
            ) : (
              <div className="border-2 border-[#8B1E1E]/35 rounded-lg p-6 sm:p-8 bg-[#FFFDF7]/95 space-y-5">
                <div className="border-b border-[#DFCFAF] pb-3">
                  <p className="text-xs font-bold text-[#8B1E1E] mb-1">
                    ❖ {cfg.code} · {pickLang(lang, cfg.nameAm, cfg.nameEn)} ❖
                  </p>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#8B1E1E] font-editorial">
                    {pickLang(
                      lang,
                      'የዚህ ክፍል የመዳረሻ ፍቃድ ገና አልተሰጠዎትም',
                      'Department Staff Access Required'
                    )}
                  </h1>
                </div>

                {accessError && (
                  <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs">
                    {accessError}
                  </div>
                )}

                {currentDeptRequest && currentDeptRequest.status === 'pending' ? (
                  <div className="bg-amber-50 border border-amber-300 rounded-md p-4 text-xs sm:text-sm text-amber-900 space-y-1.5">
                    <p className="font-bold">❖ የመዳረሻ ጥያቄዎ ለዋናው አስተዳዳሪ ተልኳል ❖</p>
                    <p>
                      ለ<strong>{cfg.nameAm}</strong> የላኩት ጥያቄ በዋናው አስተዳዳሪ እየታየ ነው። ሲጸድቅ ወዲያውኑ መግባት ይችላሉ።
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitAccessRequest} className="space-y-3 bg-[#FBF4E2]/75 border border-[#DFCFAF] rounded-md p-4">
                    <p className="text-xs font-bold text-[#0B53A6]">
                      ❖ በ1 ጠቅታ ለዋና አስተዳዳሪ የመዳረሻ ጥያቄ ይላኩ
                    </p>
                    {currentDeptRequest?.status === 'rejected' && (
                      <p className="text-xs text-[#8B1E1E] font-medium">
                        ቀዳሚው ጥያቄዎ ውድቅ ተደርጎ ነበር፤ አስፈላጊ ከሆነ በአዲስ ማብራሪያ ድጋሚ መላክ ይችላሉ።
                      </p>
                    )}
                    <input
                      type="text"
                      maxLength={200}
                      value={requestNote}
                      onChange={(e) => setRequestNote(e.target.value)}
                      placeholder="የሥራ ድርሻ / አጭር ማብራሪያ (አማራጭ)..."
                      className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                    />
                    <button
                      type="submit"
                      disabled={submittingRequest}
                      className="w-full px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {submittingRequest
                          ? 'በመላክ ላይ...'
                          : `ለ${cfg.nameAm} የመግቢያ ፍቃድ ጠይቅ`}
                      </span>
                    </button>
                  </form>
                )}

                <div className="bg-[#FBF4E2] border border-[#D4C29E] rounded-md p-3.5 space-y-2">
                  <p className="text-xs font-mono text-[#1F1915] break-all">
                    {user.email}
                    <br />
                    UID: {user.uid}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="px-3 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-800" />
                        <span>{pickLang(lang, 'ተቀድቷል', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{pickLang(lang, 'መለያ (UID) ቅዳ', 'Copy Email & UID')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="px-4 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] cursor-pointer"
                  >
                    {t.admin.backToSite}
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-4 py-2 text-sm font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                  >
                    {t.register.signOut}
                  </button>
                </div>
              </div>
            )}
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  // =========================================================================
  // RENDER 3.5: DEPARTMENT SECRET PASSCODE VAULT LOCK GATE
  // =========================================================================
  if (needsPasscode && deptLock) {
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-6" tickCount={3}>
          <div className="flex-1 brana-page p-5 sm:p-7">
            <form
              onSubmit={handleUnlockDeptPasscode}
              className="border-2 border-[#8B1E1E]/35 rounded-lg p-5 sm:p-6 bg-[#FFFDF7]/95 space-y-5"
            >
              <div className="border-b border-[#DFCFAF] pb-3 space-y-1">
                <p className="font-mono text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>❖ ክፍል {cfg.code} · ጥብቅ የምስጢር ኮድ ❖</span>
                </p>
                <h1 className="text-xl font-bold text-[#0B53A6] font-editorial">
                  {cfg.nameAm}
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                የዚህ ክፍል መድረክ በዋናው አስተዳዳሪ በጥብቅ የምስጢር ኮድ ተቆልፏል። ወደ ክፍሉ ለመግባት የክፍሉን የምስጢር ኮድ ያስገቡ።
              </p>

              {passcodeError && (
                <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs">
                  {passcodeError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#4A3E31] mb-1.5">
                  የክፍሉ የምስጢር ኮድ (Secret Passcode) *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  maxLength={64}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="የክፍሉን የምስጢር ኮድ ያስገቡ..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] font-mono focus:border-[#0B53A6] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={verifyingPasscode}
                className="w-full px-5 py-2.5 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{verifyingPasscode ? 'በማረጋገጥ ላይ...' : 'ክፈትና ግባ'}</span>
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-[#DFCFAF] text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-[#5C4E3D] hover:text-[#0B53A6] cursor-pointer"
                >
                  ← {t.admin.backToSite}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-[#8B1E1E] hover:underline cursor-pointer"
                >
                  {t.register.signOut}
                </button>
              </div>
            </form>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  // =========================================================================
  // RENDER 4: AUTHORIZED DEPARTMENT WORKSPACE
  // =========================================================================
  return (
    <div className="min-h-screen brana-desk p-2 sm:p-4 lg:p-5 portal-shell text-[#1F1915]">
      <BranaBookFrame spineClassName="w-3.5 sm:w-5" tickCount={6} className="min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-2rem)]">
        <div className="brana-page flex-1 p-2 sm:p-3 lg:p-4 flex flex-col min-w-0">
          <div className="border-2 border-[#8B1E1E]/25 rounded-lg bg-[#FFFDF7]/60 overflow-hidden flex-1 flex flex-col lg:flex-row min-w-0">
            {/* Streamlined Brana Department Sidebar */}
            <aside className="w-full lg:w-64 shrink-0 bg-[#FBF4E2]/90 border-b lg:border-b-0 lg:border-r border-[#DFCFAF] flex flex-col">
              <div className="px-4 h-16 bg-[#0B53A6] text-white border-b border-[#073B7A] flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-[#FBF4E2] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
                  <EthiopianCrossMark className="w-full h-full border-0" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-amber-200/95 tabular-nums truncate">
                    ❖ {pickLang(lang, `ክፍል ${cfg.code}`, `Dept ${cfg.code}`)} ❖
                  </p>
                  <p className="text-sm font-bold font-editorial leading-tight mt-0.5 truncate">
                    {pickLang(lang, cfg.nameAm, cfg.nameEn)}
                  </p>
                </div>
              </div>

              {/* Workspace Tabs */}
              <nav className="p-2.5 lg:p-3 flex lg:flex-col gap-1 border-b border-[#DFCFAF] overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setActiveTab('operations');
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'operations'
                        ? 'bg-[#0B53A6] text-white shadow-sm'
                        : 'text-[#1F1915] hover:bg-[#EAD4A2]/55'
                    }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ClipboardList className="w-4 h-4" />
                  <span>{pickLang(lang, 'የክፍሉ የሥራ መዝገብ', 'Operations Ledger')}</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    activeTab === 'operations' ? 'text-amber-200' : 'text-[#7D6C57]'
                  }`}
                >
                  {records.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setActiveTab('responsibilities');
                }}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'responsibilities'
                    ? 'bg-[#0B53A6] text-white shadow-sm'
                    : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ListChecks className="w-4 h-4" />
                  <span>{pickLang(lang, 'የክፍሉ ዝርዝርና ኃላፊነቶች', 'Department Responsibilities')}</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    activeTab === 'responsibilities' ? 'text-amber-200' : 'text-[#7D6C57]'
                  }`}
                >
                  {dutyDetails.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setActiveTab('attendance');
                }}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'attendance'
                    ? 'bg-[#0B53A6] text-white shadow-sm'
                    : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{pickLang(lang, 'የሳምንታዊ ተገኝነት', 'Weekly Attendance')}</span>
                </span>
              </button>

              {hasPublicModule && (
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setActiveTab('module');
                  }}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'module'
                      ? 'bg-[#0B53A6] text-white shadow-sm'
                      : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {dept === 'education_training' && <BookOpen className="w-4 h-4" />}
                    {dept === 'mezmur_arts' && <Music className="w-4 h-4" />}
                    {dept === 'program_gubae' && <Calendar className="w-4 h-4" />}
                    {dept === 'hr_admin' && <Users className="w-4 h-4" />}
                    <span>{moduleTabLabel}</span>
                  </span>
                </button>
              )}

              {dept === 'education_training' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setActiveTab('exams');
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'exams'
                        ? 'bg-[#0B53A6] text-white shadow-sm'
                        : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <GraduationCap className="w-4 h-4" />
                      <span>ፈተና እና የ5 ትምህርቶች ውጤት</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setActiveTab('assignments');
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'assignments'
                        ? 'bg-[#0B53A6] text-white shadow-sm'
                        : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpenCheck className="w-4 h-4" />
                      <span>የቃል ፈተና እና የቤት ሥራ</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeTab === 'assignments' ? 'text-amber-200' : 'text-[#7D6C57]'
                      }`}
                    >
                      {deptAssignments.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setActiveTab('promotion_certs');
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'promotion_certs'
                        ? 'bg-[#0B53A6] text-white shadow-sm'
                        : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Award className="w-4 h-4" />
                      <span>ዝውውር እና ሰርተፊኬት</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeTab === 'promotion_certs' ? 'text-amber-200' : 'text-[#7D6C57]'
                      }`}
                    >
                      {deptCertificates.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setActiveTab('qa_desk');
                    }}
                    className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'qa_desk'
                        ? 'bg-[#0B53A6] text-white shadow-sm'
                        : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <MessageCircleQuestion className="w-4 h-4" />
                      <span>መንፈሳዊ ጥያቄና መልስ</span>
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        activeTab === 'qa_desk' ? 'text-amber-200' : 'text-[#7D6C57]'
                      }`}
                    >
                      {deptSpiritualQuestions.filter((q) => q.status === 'pending').length}
                    </span>
                  </button>
                </>
              )}

              {dept === 'finance_property' && (
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setActiveTab('contributions');
                  }}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'contributions'
                      ? 'bg-[#0B53A6] text-white shadow-sm'
                      : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Coins className="w-4 h-4" />
                    <span>መዋጮ እና ዲጂታል ደረሰኝ</span>
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      activeTab === 'contributions' ? 'text-amber-200' : 'text-[#7D6C57]'
                    }`}
                  >
                    {deptContributions.length +
                      deptPaymentSubmissions.filter((p) => p.status === 'pending').length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setActiveTab('notifications');
                }}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'notifications'
                    ? 'bg-[#0B53A6] text-white shadow-sm'
                    : 'text-[#1F1915] hover:bg-[#F3E7C9]/80'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  <span>ለተማሪዎች መልእክት</span>
                </span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    activeTab === 'notifications' ? 'text-amber-200' : 'text-[#7D6C57]'
                  }`}
                >
                  {deptNotifications.filter((n) => n.isActive).length}
                </span>
              </button>
            </nav>

            {/* Strict Single-Department Isolation Badge (NO 7-dept switcher, NO Admin link) */}
            <div className="p-4 hidden lg:flex flex-1 flex-col justify-between gap-3">
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3.5 space-y-2 text-xs">
                <p className="font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>በክፍል {cfg.code} ብቻ የተገደበ</span>
                </p>
                <p className="text-[#5C4E3D] leading-relaxed">
                  ጥብቅ መለያየት፦ ይህ መድረክ <strong>{cfg.nameAm}</strong>ን ብቻ እንዲያስተዳድር የተወሰነ ነው፤ ወደ ሌሎች ክፍላት ወይም አስተዳደር መግባት አይችልም።
                </p>
                {deptLock && !isSuperAdmin && !isCodeAuthActive && (
                  <button
                    type="button"
                    onClick={handleLockDeptVault}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>የክፍሉን መድረክ ቆልፍ</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bottom User Bar */}
            <div className="p-3.5 border-t border-[#DFCFAF] hidden lg:block space-y-2.5 bg-[#F4E5C2]/65">
              <div className="text-xs text-[#4A3E31] truncate px-1">
                {deptSession
                  ? `${deptSession.fullName} (@${deptSession.username})`
                  : effectiveUser.email}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="flex-1 px-3 py-2 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#1F1915] hover:bg-[#FDF1D6] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{pickLang(lang, 'ዋና ገጽ', 'Site')}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePortalSignOut}
                  title={t.register.signOut}
                  className="p-2 bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#4A3E31] hover:text-[#8B1E1E] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </aside>

          {/* Main Brana Workspace Canvas */}
          <div className="flex-1 flex flex-col min-w-0 bg-[#FAF2DE]/55">
            <header className="portal-topbar sticky top-0 z-30 h-14 sm:h-16 bg-[#FBF4E2]/95 backdrop-blur-sm border-b border-[#DFCFAF] px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="text-xs sm:text-sm text-[#4A3E31] truncate flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-[#8B1E1E] font-bold hover:underline cursor-pointer"
                >
                  ❖ {t.nav.home}
                </button>
                <span className="text-[#9E8A6A]">/</span>
                <span className="font-bold text-[#0B53A6] truncate">{cfg.nameAm}</span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#1F1915] hover:bg-[#FDF1D6] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  title="የክፍሉን ሪፖርት አትም"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0B53A6]" />
                  <span>አትም</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="lg:hidden px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#1F1915] cursor-pointer"
                >
                  {pickLang(lang, 'ዋና ገጽ', 'Home')}
                </button>
                <button
                  type="button"
                  onClick={handlePortalSignOut}
                  className="lg:hidden p-1.5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#4A3E31] cursor-pointer"
                  title={t.register.signOut}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </header>

            <main className="p-4 sm:p-6 flex-1">
              <div className="portal-report-view max-w-7xl mx-auto space-y-6">
                {/* Official Department Print Letterhead (shown only on print) */}
                <div className="print-doc-header text-center space-y-1">
                  <p className="text-[10pt] font-bold text-[#8B1E1E]">
                    ❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ ፩ አምላክ ❖
                  </p>
                  <h1 className="text-[14pt] font-bold text-[#173A67] font-editorial">
                    የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት
                  </h1>
                  <p className="text-[11pt] font-bold text-[#111827]">
                    ክፍል {cfg.code} · {cfg.nameAm} — ይፋዊ የሥራ እና የሪፖርት ሰነድ
                  </p>
                  <p className="text-[9pt] text-[#4B5563]">
                    የታተመበት ቀን፦ {getTodayEthiopianAm(true)}
                  </p>
                </div>

                {actionError && (
                  <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg text-sm px-4 py-3 print:hidden">
                    {actionError}
                  </div>
                )}
                {actionNotice && (
                  <div className="border border-emerald-700/30 bg-emerald-50 text-emerald-900 rounded-lg text-sm px-4 py-3 print:hidden">
                    {actionNotice}
                  </div>
                )}

                {/* Department KPI Summary Strip */}
                <div className="print-avoid-break grid grid-cols-2 lg:grid-cols-4 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF] overflow-hidden">
                  {summaryStats.map((stat, idx) => (
                    <div key={idx} className="p-5">
                      <p className="text-xs font-medium text-[#706252] mb-1">{stat.label}</p>
                      <p className={`text-2xl font-bold font-mono tabular-nums ${stat.tone}`}>
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* ===============================================================
                    TAB 1: DEPARTMENT OPERATIONS LEDGER (ALL 7 DEPTS)
                   =============================================================== */}
                {activeTab === 'operations' && (
                  <div className="space-y-6">
                    {/* Task-Oriented Action Bar + Explicit Responsibilities Summary for This Department */}
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-5 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-[#DFCFAF]">
                        <div>
                          <h1 className="text-lg sm:text-xl font-bold text-[#0B53A6]">
                            ❖ {pickLang(lang, cfg.nameAm, cfg.nameEn)}
                          </h1>
                          <p className="text-xs text-[#5C4E3D] mt-0.5">
                            {pickLang(lang, cfg.loginSubtitleAm, cfg.loginSubtitleEn)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 self-start md:self-center print:hidden">
                          <button
                            type="button"
                            onClick={() => setShowInlineDuties((prev) => !prev)}
                            className="px-3.5 py-2 text-xs sm:text-sm font-medium bg-[#FBF4E2] border border-[#D4C29E] text-[#8B1E1E] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ListChecks className="w-4 h-4" />
                            <span>
                              የክፍሉ ኃላፊነቶች ({dutyDetails.length})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={openNewRecord}
                            className="px-4 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>{pickLang(lang, 'አዲስ የሥራ መዝገብ', 'New Record')}</span>
                          </button>
                        </div>
                      </div>

                      {/* Expandable Explicit Responsibilities Overview */}
                      {showInlineDuties && (
                        <div className="bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-md p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#DFCFAF]">
                            <p className="text-xs font-bold text-[#8B1E1E]">
                              ❖ የ{cfg.nameAm} የተመደቡ ተግባርና ኃላፊነቶች ({dutyDetails.length})
                            </p>
                            <button
                              type="button"
                              onClick={() => setActiveTab('responsibilities')}
                              className="text-xs font-semibold text-[#0B53A6] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>ሙሉ የኃላፊነት ዝርዝር እይታ ክፈት</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {dutyDetails.map((duty) => {
                              const activeCnt = activeRecords.filter(
                                (r) => r.recordType === duty.linkedRecordType
                              ).length;
                              const archiveCnt = archivedRecords.filter(
                                (r) => r.recordType === duty.linkedRecordType
                              ).length;
                              const dutyStatus = getDutyStatus(duty);
                              const statusMeta = RESPONSIBILITY_STATUS_META[dutyStatus];
                              return (
                                <div
                                  key={duty.dutyNumber}
                                  className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3 flex items-start justify-between gap-3"
                                >
                                  <div className="space-y-1.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                                        <span>{pickLang(lang, statusMeta.labelAm, statusMeta.labelEn)}</span>
                                      </span>
                                      <span className="text-[11px] text-[#5C4E3D] font-mono tabular-nums">
                                        ንቁ፡ {activeCnt} · ማህደር፡ {archiveCnt}
                                      </span>
                                    </div>
                                    <p className="text-xs font-semibold text-[#1F1915] leading-relaxed">
                                      <span className="font-mono text-[#8B1E1E] mr-1.5">
                                        {String(duty.dutyNumber).padStart(2, '0')}.
                                      </span>
                                      {duty.dutyTextAm}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedDutyNumber(duty.dutyNumber);
                                      setActiveTab('responsibilities');
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-medium bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#0B53A6] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    ዝርዝር
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Quick Action Buttons per Departmental Duty */}
                      <div className="space-y-2 print:hidden">
                        <p className="text-xs font-bold text-[#8B1E1E]">
                          ❖ የክፍሉ ተግባር ማስፈጸሚያ መሣሪያዎች (በቀጥታ ለመመዝገብ ይንኩ)
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {quickActions.map((preset) => (
                            <button
                              key={preset.recordType}
                              type="button"
                              onClick={() => openQuickAction(preset)}
                              className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded-md hover:bg-[#0B53A6] hover:text-white hover:border-[#0B53A6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {preset.buttonLabelAm}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Starter Records Prompt When Empty */}
                    {!recordsLoading && records.length === 0 && (
                      <div className="bg-[#FBF4E2] border border-[#D4C29E] rounded-lg shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                        <div>
                          <h2 className="text-base font-bold text-[#8B1E1E] mb-1">
                            ❖{' '}
                            {pickLang(
                              lang,
                              'ለዚህ ክፍል መነሻ የሥራ ናሙናዎችን ይጫኑ',
                              'Load Starter Operational Records'
                            )}
                          </h2>
                          <p className="text-xs sm:text-sm text-[#4A3E31]">
                            {pickLang(
                              lang,
                              'የክፍሉን አሠራር በቀላሉ ለመጀመር የተዘጋጁትን የመጀመሪያ መዛግብት በአንድ ጠቅታ ወደ ዳታቤዝ ያስገቡ።',
                              'Populate ready-made department templates into Firestore so your team can edit or expand them right away.'
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={seeding}
                          onClick={handleSeedDeptRecords}
                          className="px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Database className="w-4 h-4" />
                          <span>
                            {seeding
                              ? pickLang(lang, 'በመጫን ላይ...', 'Loading...')
                              : pickLang(lang, 'መነሻ መዛግብት ጫን', 'Load Starter Records')}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Create / Edit DeptRecord Form */}
                    {recordFormOpen && (
                      <form
                        onSubmit={handleSaveRecord}
                        className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-6 space-y-4 print:hidden"
                      >
                        <h2 className="text-base font-bold pb-3 border-b border-[#DFCFAF] text-[#8B1E1E]">
                          {editingRecordId
                            ? pickLang(lang, 'መዝገብ አስተካክል', 'Edit Department Record')
                            : pickLang(lang, 'አዲስ የክፍል መዝገብ ፍጠር', 'Create Department Record')}
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {pickLang(lang, 'የሥራ ዓይነት', 'Record Category')} *
                            </label>
                            <select
                              value={rType}
                              onChange={(e) => {
                                const nextType = e.target.value;
                                const nextSpec = getDeptFieldSpec(dept, nextType);
                                setRType(nextType);
                                if (!editingRecordId) {
                                  setRMetricLabel(nextSpec.metricOptions?.[0] || '');
                                }
                              }}
                              className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                            >
                              {cfg.recordTypes.map((rt) => (
                                <option key={rt.value} value={rt.value}>
                                  {pickLang(lang, rt.labelAm, rt.labelEn)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {pickLang(lang, 'ሁኔታ', 'Status')} *
                            </label>
                            <select
                              value={rStatus}
                              onChange={(e) => setRStatus(e.target.value as DeptRecordStatus)}
                              className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                            >
                              <option value="planned">{pickLang(lang, 'የታቀደ', 'Planned')}</option>
                              <option value="active">{pickLang(lang, 'በሂደት ላይ', 'Active')}</option>
                              <option value="completed">{pickLang(lang, 'የተጠናቀቀ', 'Completed')}</option>
                              <option value="archived">{pickLang(lang, 'በማህደር', 'Archived')}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {pickLang(lang, 'ቀን / ወቅት', 'Date / Period Label')} *
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={40}
                              value={rDateLabel}
                              onChange={(e) => setRDateLabel(e.target.value)}
                              placeholder="ኅዳር 20 ቀን 2019 ዓ.ም."
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {activeFieldSpec.titleLabelAm}
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={160}
                              value={rTitleAm}
                              onChange={(e) => setRTitleAm(e.target.value)}
                              placeholder={activeFieldSpec.titlePlaceholderAm}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {activeFieldSpec.detailsLabelAm}
                            </label>
                            <textarea
                              rows={3}
                              required
                              minLength={2}
                              maxLength={4000}
                              value={rDetailsAm}
                              onChange={(e) => setRDetailsAm(e.target.value)}
                              placeholder={activeFieldSpec.detailsPlaceholderAm}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {activeFieldSpec.metricLabelAm}
                            </label>
                            {activeFieldSpec.metricOptions && activeFieldSpec.metricOptions.length > 0 ? (
                              <select
                                value={rMetricLabel}
                                onChange={(e) => setRMetricLabel(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                              >
                                <option value="">{activeFieldSpec.metricPlaceholderAm}</option>
                                {activeFieldSpec.metricOptions.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                {rMetricLabel &&
                                  !activeFieldSpec.metricOptions.includes(rMetricLabel) && (
                                    <option value={rMetricLabel}>{rMetricLabel}</option>
                                  )}
                              </select>
                            ) : (
                              <input
                                type="text"
                                maxLength={120}
                                value={rMetricLabel}
                                onChange={(e) => setRMetricLabel(e.target.value)}
                                placeholder={activeFieldSpec.metricPlaceholderAm}
                                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                              />
                            )}
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {activeFieldSpec.amountLabelAm}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={activeFieldSpec.maxAmount ?? 100000000}
                              value={rAmount}
                              onChange={(e) => setRAmount(Number(e.target.value))}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] tabular-nums font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                              {activeFieldSpec.ownerLabelAm}
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={100}
                              value={rOwnerName}
                              onChange={(e) => setROwnerName(e.target.value)}
                              placeholder={activeFieldSpec.ownerPlaceholderAm}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                            {pickLang(
                              lang,
                              'ለሌሎች የክፍል አገልጋዮች ማጋራት (ኢሜይሎችን በነጠላ ሰረዝ ይለዩ)',
                              'Share with Department Teammates (comma-separated emails)'
                            )}
                          </label>
                          <input
                            type="text"
                            value={rSharedEmails}
                            onChange={(e) => setRSharedEmails(e.target.value)}
                            placeholder="member1@gmail.com, member2@gmail.com"
                            className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 cursor-pointer"
                          >
                            {t.admin.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordFormOpen(false)}
                            className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                          >
                            {t.admin.cancel}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Active Tasks vs Archive Tabbed View */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-3 print:hidden">
                      <div
                        role="tablist"
                        aria-label="የሥራ ሁኔታ ክፍፍል"
                        className="inline-flex items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg self-start"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={taskBoardMode === 'active'}
                          onClick={() => {
                            setTaskBoardMode('active');
                            setStatusFilter('all');
                          }}
                          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                            taskBoardMode === 'active'
                              ? 'bg-[#0B53A6] text-white shadow-sm'
                              : 'text-[#4A3E31] hover:text-[#1F1915]'
                          }`}
                        >
                          <ClipboardList className="w-4 h-4" />
                          <span>{pickLang(lang, 'ንቁ ተግባራት', 'Active Tasks')}</span>
                          <span className="font-mono text-xs tabular-nums opacity-90">
                            ({activeRecords.length})
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={taskBoardMode === 'archive'}
                          onClick={() => {
                            setTaskBoardMode('archive');
                            setStatusFilter('all');
                          }}
                          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                            taskBoardMode === 'archive'
                              ? 'bg-[#8B1E1E] text-white shadow-sm'
                              : 'text-[#4A3E31] hover:text-[#1F1915]'
                          }`}
                        >
                          <Archive className="w-4 h-4" />
                          <span>{pickLang(lang, 'ማህደር', 'Archive')}</span>
                          <span className="font-mono text-xs tabular-nums opacity-90">
                            ({archivedRecords.length})
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value as 'all' | DeptRecordStatus)}
                          className="px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
                        >
                          {taskBoardMode === 'active' ? (
                            <>
                              <option value="all">{pickLang(lang, 'ሁሉም ንቁ ተግባራት', 'All Active')}</option>
                              <option value="active">{pickLang(lang, 'በሂደት ላይ', 'In Progress')}</option>
                              <option value="planned">{pickLang(lang, 'የታቀደ', 'Planned')}</option>
                            </>
                          ) : (
                            <>
                              <option value="all">{pickLang(lang, 'ሁሉም ማህደር', 'All Archived')}</option>
                              <option value="completed">{pickLang(lang, 'የተጠናቀቀ', 'Completed')}</option>
                              <option value="archived">{pickLang(lang, 'በማህደር የተያዘ', 'Archived')}</option>
                            </>
                          )}
                        </select>

                        <div className="relative">
                          <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={pickLang(lang, 'መዝገብ ይፈልጉ...', 'Search records...')}
                            className="pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md w-full sm:w-56 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Task Category Tabs (scoped to Active Tasks or Archive) */}
                    <div
                      role="group"
                      aria-label="የክፍሉ የሥራ ዘርፍ ማጣሪያ"
                      className="flex flex-wrap items-center gap-1.5 print:hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setTypeFilter('all')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                          typeFilter === 'all'
                            ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                            : 'bg-[#FFFDF7] text-[#3D3329] border-[#DFCFAF] hover:bg-[#FBF4E2]'
                        }`}
                      >
                        <span>ሁሉም ተግባራት</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-85">
                          ({boardScopedRecords.length})
                        </span>
                      </button>
                      {cfg.recordTypes.map((rt) => {
                        const count = boardScopedRecords.filter(
                          (r) => r.recordType === rt.value
                        ).length;
                        const active = typeFilter === rt.value;
                        return (
                          <button
                            key={rt.value}
                            type="button"
                            onClick={() => setTypeFilter(rt.value)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                              active
                                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                                : 'bg-[#FFFDF7] text-[#3D3329] border-[#DFCFAF] hover:bg-[#FBF4E2]'
                            }`}
                          >
                            <span>{rt.labelAm}</span>
                            <span className="font-mono text-[11px] tabular-nums opacity-85">
                              ({count})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Records List */}
                    {recordsLoading ? (
                      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-8 text-center text-sm text-[#5C4E3D]">
                        {pickLang(lang, 'መዛግብት በመጫን ላይ ናቸው...', 'Loading department records...')}
                      </div>
                    ) : filteredRecords.length === 0 ? (
                      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-10 text-center space-y-2">
                        <p className="text-sm text-[#5C4E3D]">
                          {taskBoardMode === 'active'
                            ? pickLang(
                                lang,
                                'በንቁ ተግባራት ውስጥ በዚህ ማጣሪያ የተገኘ መዝገብ የለም።',
                                'No active tasks match your current filters.'
                              )
                            : pickLang(
                                lang,
                                'በማህደር ውስጥ የተቀመጠ የተጠናቀቀ ወይም የተያዘ መዝገብ የለም።',
                                'No completed or archived records match your current filters.'
                              )}
                        </p>
                        {taskBoardMode === 'active' && archivedRecords.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setTaskBoardMode('archive');
                              setStatusFilter('all');
                            }}
                            className="text-xs font-semibold text-[#8B1E1E] hover:underline cursor-pointer"
                          >
                            በማህደር ውስጥ ያሉ {archivedRecords.length} መዛግብትን ይመልከቱ →
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm divide-y divide-[#DFCFAF]">
                        {filteredRecords.map((rec) => {
                          const delKey = `rec-${rec.id}`;
                          const statusMeta = STATUS_LABELS[rec.status];
                          const isActive = isActiveTaskStatus(rec.status);
                          const isArchiving = archivingRecordId === rec.id;
                          return (
                            <div key={rec.id} className="p-5 space-y-3 print-avoid-break">
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D]">
                                    <span className="font-semibold text-[#0B53A6]">
                                      {recordTypeLabel(rec.recordType)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className={`font-semibold ${statusMeta.color}`}>
                                      {pickLang(lang, statusMeta.am, statusMeta.en)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono tabular-nums">{rec.dateLabel}</span>
                                    {rec.metricLabel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{rec.metricLabel}</span>
                                      </>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => setDetailRecordId(rec.id)}
                                    className="text-left text-base font-bold text-[#1F1915] hover:text-[#0B53A6] transition-colors cursor-pointer"
                                  >
                                    {pickLang(lang, rec.titleAm, rec.titleEn)}
                                  </button>
                                  <p className="text-sm text-[#4A3E31] leading-relaxed">
                                    {pickLang(lang, rec.detailsAm, rec.detailsEn)}
                                  </p>

                                  {dept === 'planning_dev' && (
                                    <div className="pt-1.5 max-w-sm">
                                      <div className="flex items-center justify-between text-xs text-[#5C4E3D] mb-1">
                                        <span>{pickLang(lang, 'የአፈጻጸም ደረጃ', 'Milestone Progress')}</span>
                                        <span className="font-mono font-semibold text-[#0B53A6] tabular-nums">
                                          {Math.min(100, Math.max(0, rec.amount))}%
                                        </span>
                                      </div>
                                      <progress
                                        value={Math.min(100, Math.max(0, rec.amount))}
                                        max={100}
                                        className="brana-meter w-full h-2 block tone-blue"
                                      />
                                    </div>
                                  )}
                                </div>

                                <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                                  <div className="text-left sm:text-right">
                                    <div className="font-mono text-lg font-bold text-[#1F1915] tabular-nums">
                                      {rec.amount.toLocaleString()}{' '}
                                      <span className="text-xs font-normal text-[#5C4E3D]">
                                        {formatRecordAmountUnit(dept, rec.recordType, cfg.amountUnitAm)}
                                      </span>
                                    </div>
                                    <div className="text-xs text-[#5C4E3D]">{rec.ownerName}</div>
                                  </div>

                                  {confirmDeleteKey === delKey ? (
                                    <div className="flex items-center gap-1.5 print:hidden">
                                      <span className="text-xs text-[#8B1E1E]">{t.admin.confirmDelete}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleConfirmDelete('record', rec.id)}
                                        className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                      >
                                        {t.admin.confirmYes}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                      >
                                        {t.admin.cancel}
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex flex-wrap items-center justify-end gap-1.5 print:hidden">
                                      <button
                                        type="button"
                                        onClick={() => setDetailRecordId(rec.id)}
                                        className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#FBF4E2] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>ዝርዝር</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isArchiving}
                                        onClick={() => handleToggleArchiveStatus(rec)}
                                        className="px-2.5 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#4A3E31] rounded hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        {isActive ? (
                                          <>
                                            <Archive className="w-3.5 h-3.5" />
                                            <span>ወደ ማህደር</span>
                                          </>
                                        ) : (
                                          <>
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>ወደ ንቁ መልስ</span>
                                          </>
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditRecord(rec)}
                                        className="px-2.5 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                        <span>{t.admin.edit}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(delKey)}
                                        className="px-2.5 py-1.5 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>{t.admin.delete}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ===============================================================
                    TAB 1B: DEPARTMENT RESPONSIBILITIES DETAIL VIEW (ALL 7 DEPTS)
                   =============================================================== */}
                {activeTab === 'responsibilities' && (
                  <div className="space-y-6">
                    {/* Department Mandate Header + Active vs Archive Summary Toggle */}
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-5 sm:p-6 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#DFCFAF]">
                        <div className="space-y-1">
                          <p className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums">
                            ❖ ክፍል {cfg.code} · የተመደቡ ተግባርና ኃላፊነቶች ዝርዝር
                          </p>
                          <h1 className="text-xl font-bold text-[#0B53A6]">
                            {pickLang(lang, cfg.nameAm, cfg.nameEn)}
                          </h1>
                          <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed max-w-3xl">
                            {pickLang(lang, cfg.loginSubtitleAm, cfg.loginSubtitleEn)}
                          </p>
                        </div>

                        <div
                          role="tablist"
                          aria-label="የኃላፊነት ተግባራት እይታ"
                          className="inline-flex items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg self-start shrink-0 print:hidden"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={taskBoardMode === 'active'}
                            onClick={() => {
                              setTaskBoardMode('active');
                              setStatusFilter('all');
                            }}
                            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                              taskBoardMode === 'active'
                                ? 'bg-[#0B53A6] text-white shadow-sm'
                                : 'text-[#4A3E31] hover:text-[#1F1915]'
                            }`}
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>ንቁ ተግባራት ({activeRecords.length})</span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={taskBoardMode === 'archive'}
                            onClick={() => {
                              setTaskBoardMode('archive');
                              setStatusFilter('all');
                            }}
                            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                              taskBoardMode === 'archive'
                                ? 'bg-[#8B1E1E] text-white shadow-sm'
                                : 'text-[#4A3E31] hover:text-[#1F1915]'
                            }`}
                          >
                            <Archive className="w-3.5 h-3.5" />
                            <span>ማህደር ({archivedRecords.length})</span>
                          </button>
                        </div>
                      </div>

                      {/* Core Capabilities */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {cfg.capabilitiesAm.map((cap, idx) => (
                          <div
                            key={idx}
                            className="bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-md p-3 text-xs text-[#2C241E] leading-relaxed"
                          >
                            <span className="font-bold text-[#0B53A6] mr-1.5">❖</span>
                            {cap}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Two-Pane Explicit Responsibilities List + Selected Duty Detail */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left Pane: Full Numbered Responsibilities List with Status Filter & Badges */}
                      <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm overflow-hidden">
                        <div className="px-4 py-3 bg-[#FBF4E2] border-b border-[#DFCFAF] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h2 className="text-sm font-bold text-[#8B1E1E]">
                              ❖ የክፍሉ ኃላፊነቶች ({dutyDetails.length})
                            </h2>
                            <span className="text-[11px] text-[#5C4E3D]">
                              ዝርዝር ለማየት ይምረጡ
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDutyStatusFilter('all')}
                              className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                dutyStatusFilter === 'all'
                                  ? 'bg-[#1F1915] text-white border-[#1F1915]'
                                  : 'bg-[#FFFDF7] text-[#4A3E31] border-[#D4C29E] hover:bg-[#F3E7C9]'
                              }`}
                            >
                              ሁሉም ({dutyDetails.length})
                            </button>
                            {(['pending', 'in_progress', 'completed'] as ResponsibilityStatus[]).map(
                              (stKey) => {
                                const meta = RESPONSIBILITY_STATUS_META[stKey];
                                const active = dutyStatusFilter === stKey;
                                return (
                                  <button
                                    key={stKey}
                                    type="button"
                                    onClick={() => setDutyStatusFilter(stKey)}
                                    className={`px-2 py-1 text-[11px] font-semibold rounded border transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                                      active
                                        ? `${meta.badgeClass} ring-1 ring-current`
                                        : 'bg-[#FFFDF7] text-[#4A3E31] border-[#D4C29E] hover:bg-[#F3E7C9]'
                                    }`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                    <span>
                                      {pickLang(lang, meta.labelAm, meta.labelEn)} ({dutyStatusCounts[stKey]})
                                    </span>
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>
                        <div className="divide-y divide-[#DFCFAF]">
                          {filteredDutyDetails.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[#5C4E3D]">
                              በዚህ ሁኔታ የተመዘገበ ኃላፊነት የለም።
                            </div>
                          ) : (
                            filteredDutyDetails.map((duty) => {
                              const isSelected = selectedDuty?.dutyNumber === duty.dutyNumber;
                              const activeCnt = activeRecords.filter(
                                (r) => r.recordType === duty.linkedRecordType
                              ).length;
                              const archiveCnt = archivedRecords.filter(
                                (r) => r.recordType === duty.linkedRecordType
                              ).length;
                              const dutyStatus = getDutyStatus(duty);
                              const statusMeta = RESPONSIBILITY_STATUS_META[dutyStatus];
                              return (
                                <button
                                  key={duty.dutyNumber}
                                  type="button"
                                  onClick={() => setSelectedDutyNumber(duty.dutyNumber)}
                                  className={`w-full text-left p-4 transition-colors cursor-pointer space-y-2 ${
                                    isSelected
                                      ? 'bg-[#0B53A6]/8 border-l-4 border-l-[#0B53A6]'
                                      : 'hover:bg-[#FBF4E2]/60'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start gap-2 min-w-0">
                                      <span className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums pt-0.5 shrink-0">
                                        {String(duty.dutyNumber).padStart(2, '0')}.
                                      </span>
                                      <p
                                        className={`text-xs sm:text-sm leading-relaxed ${
                                          isSelected
                                            ? 'font-bold text-[#0B53A6]'
                                            : 'font-medium text-[#1F1915]'
                                        }`}
                                      >
                                        {duty.dutyTextAm}
                                      </p>
                                    </div>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                                      <span>{pickLang(lang, statusMeta.labelAm, statusMeta.labelEn)}</span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 pl-6 text-[11px] font-mono tabular-nums text-[#5C4E3D]">
                                    <span className="truncate">{recordTypeLabel(duty.linkedRecordType)}</span>
                                    <span className="shrink-0">
                                      ንቁ {activeCnt} · ማህደር {archiveCnt}
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Right Pane: Selected Responsibility Detail & Linked Active/Archive Tasks */}
                      {selectedDuty && (
                        <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-5 space-y-5">
                          {(() => {
                            const dutyActiveRecords = activeRecords.filter(
                              (r) => r.recordType === selectedDuty.linkedRecordType
                            );
                            const dutyArchivedRecords = archivedRecords.filter(
                              (r) => r.recordType === selectedDuty.linkedRecordType
                            );
                            const dutyVisibleRecords =
                              taskBoardMode === 'active'
                                ? dutyActiveRecords
                                : dutyArchivedRecords;
                            const selectedStatus = getDutyStatus(selectedDuty);
                            const selectedStatusMeta = RESPONSIBILITY_STATUS_META[selectedStatus];
                            const hasManualOverride = Boolean(
                              dutyStatusOverrides[selectedDuty.dutyNumber]
                            );
                            return (
                              <>
                                <div className="pb-4 border-b border-[#DFCFAF] space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums">
                                        ❖ ተግባር {String(selectedDuty.dutyNumber).padStart(2, '0')} /{' '}
                                        {String(dutyDetails.length).padStart(2, '0')}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 ${selectedStatusMeta.badgeClass}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${selectedStatusMeta.dotClass}`} />
                                        <span>
                                          {pickLang(
                                            lang,
                                            selectedStatusMeta.labelAm,
                                            selectedStatusMeta.labelEn
                                          )}
                                        </span>
                                      </span>
                                    </div>
                                    <span className="text-xs font-semibold text-[#0B53A6]">
                                      {recordTypeLabel(selectedDuty.linkedRecordType)}
                                    </span>
                                  </div>
                                  <h3 className="text-base sm:text-lg font-bold text-[#1F1915] leading-snug">
                                    {selectedDuty.dutyTextAm}
                                  </h3>
                                  <p className="text-xs sm:text-sm text-[#4A3E31] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-3 leading-relaxed">
                                    {selectedDuty.guidanceAm}
                                  </p>

                                  {/* Explicit Responsibility Status Field Control */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3">
                                    <div className="text-xs">
                                      <span className="font-bold text-[#4A3E31]">
                                        የኃላፊነቱ ሁኔታ (Status)
                                      </span>
                                      <span className="text-[#7D6C57] ml-2">
                                        {hasManualOverride
                                          ? 'በእጅ የተመረጠ'
                                          : 'ከመዛግብት የተገኘ'}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {(['pending', 'in_progress', 'completed'] as ResponsibilityStatus[]).map(
                                        (stKey) => {
                                          const stMeta = RESPONSIBILITY_STATUS_META[stKey];
                                          const isCurr = selectedStatus === stKey;
                                          return (
                                            <button
                                              key={stKey}
                                              type="button"
                                              onClick={() =>
                                                handleUpdateDutyStatus(
                                                  selectedDuty.dutyNumber,
                                                  stKey
                                                )
                                              }
                                              className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                                                isCurr
                                                  ? `${stMeta.badgeClass} ring-1 ring-current`
                                                  : 'bg-[#FBF4E2]/70 text-[#4A3E31] border-[#D4C29E] hover:bg-[#F3E7C9]'
                                              }`}
                                            >
                                              <span className={`w-1.5 h-1.5 rounded-full ${stMeta.dotClass}`} />
                                              <span>{pickLang(lang, stMeta.labelAm, stMeta.labelEn)}</span>
                                            </button>
                                          );
                                        }
                                      )}
                                      {hasManualOverride && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleUpdateDutyStatus(
                                              selectedDuty.dutyNumber,
                                              'auto'
                                            )
                                          }
                                          className="px-2 py-1 text-[11px] text-[#5C4E3D] hover:text-[#1F1915] underline cursor-pointer"
                                        >
                                          ራስ-ሰር
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => openNewRecordForDuty(selectedDuty)}
                                      className="px-3.5 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>ለዚህ ኃላፊነት ተግባር መዝግብ</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTypeFilter(selectedDuty.linkedRecordType);
                                        setStatusFilter('all');
                                        setActiveTab('operations');
                                      }}
                                      className="px-3.5 py-2 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <span>በሥራ መዝገብ ውስጥ ክፈት</span>
                                      <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Sub-Toggle for Active Tasks vs Archive under this Responsibility */}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="inline-flex items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-md">
                                    <button
                                      type="button"
                                      onClick={() => setTaskBoardMode('active')}
                                      className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                        taskBoardMode === 'active'
                                          ? 'bg-[#0B53A6] text-white'
                                          : 'text-[#4A3E31] hover:text-[#1F1915]'
                                      }`}
                                    >
                                      ንቁ ተግባራት ({dutyActiveRecords.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setTaskBoardMode('archive')}
                                      className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                        taskBoardMode === 'archive'
                                          ? 'bg-[#8B1E1E] text-white'
                                          : 'text-[#4A3E31] hover:text-[#1F1915]'
                                      }`}
                                    >
                                      ማህደር ({dutyArchivedRecords.length})
                                    </button>
                                  </div>
                                  <span className="text-xs text-[#5C4E3D] font-mono tabular-nums">
                                    ጠቅላላ: {dutyActiveRecords.length + dutyArchivedRecords.length}
                                  </span>
                                </div>

                                {/* Matching Tasks List */}
                                {dutyVisibleRecords.length === 0 ? (
                                  <div className="bg-[#FBF4E2]/60 border border-[#DFCFAF] rounded-md p-6 text-center text-xs sm:text-sm text-[#5C4E3D]">
                                    {taskBoardMode === 'active'
                                      ? 'ለዚህ ኃላፊነት የተመዘገበ ንቁ ተግባር የለም።'
                                      : 'ለዚህ ኃላፊነት በማህደር የተቀመጠ መዝገብ የለም።'}
                                  </div>
                                ) : (
                                  <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-md">
                                    {dutyVisibleRecords.map((rec) => {
                                      const statusMeta = STATUS_LABELS[rec.status];
                                      const isActive = isActiveTaskStatus(rec.status);
                                      return (
                                        <div key={rec.id} className="p-4 space-y-2">
                                          <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="space-y-0.5 min-w-0 flex-1">
                                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C4E3D]">
                                                <span className={`font-semibold ${statusMeta.color}`}>
                                                  {pickLang(lang, statusMeta.am, statusMeta.en)}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span className="font-mono tabular-nums">
                                                  {rec.dateLabel}
                                                </span>
                                                {rec.metricLabel && (
                                                  <>
                                                    <span aria-hidden="true">·</span>
                                                    <span>{rec.metricLabel}</span>
                                                  </>
                                                )}
                                              </div>
                                              <p className="text-sm font-bold text-[#1F1915]">
                                                {rec.titleAm}
                                              </p>
                                              <p className="text-xs text-[#4A3E31] leading-relaxed">
                                                {rec.detailsAm}
                                              </p>
                                            </div>
                                            <div className="text-right shrink-0">
                                              <p className="font-mono text-sm font-bold text-[#1F1915] tabular-nums">
                                                {rec.amount.toLocaleString()}{' '}
                                                <span className="text-[11px] font-normal text-[#5C4E3D]">
                                                  {formatRecordAmountUnit(
                                                    dept,
                                                    rec.recordType,
                                                    cfg.amountUnitAm
                                                  )}
                                                </span>
                                              </p>
                                              <p className="text-[11px] text-[#5C4E3D]">
                                                {rec.ownerName}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                                            <button
                                              type="button"
                                              onClick={() => setDetailRecordId(rec.id)}
                                              className="px-2.5 py-1 text-[11px] bg-[#FFFDF7] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#FBF4E2] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                            >
                                              <Eye className="w-3 h-3" />
                                              <span>ዝርዝር</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={archivingRecordId === rec.id}
                                              onClick={() => handleToggleArchiveStatus(rec)}
                                              className="px-2.5 py-1 text-[11px] bg-[#FBF4E2] border border-[#D4C29E] text-[#4A3E31] rounded hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                            >
                                              {isActive ? (
                                                <>
                                                  <Archive className="w-3 h-3" />
                                                  <span>ወደ ማህደር</span>
                                                </>
                                              ) : (
                                                <>
                                                  <RotateCcw className="w-3 h-3" />
                                                  <span>ወደ ንቁ መልስ</span>
                                                </>
                                              )}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                openEditRecord(rec);
                                                setActiveTab('operations');
                                              }}
                                              className="px-2.5 py-1 text-[11px] bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                            >
                                              <Edit3 className="w-3 h-3" />
                                              <span>{t.admin.edit}</span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Record Detail View Modal */}
                {detailRecord && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="የተግባር ዝርዝር እይታ"
                    className="fixed inset-0 z-50 bg-[#1F1915]/55 flex items-center justify-center p-4"
                  >
                    <div className="w-full max-w-2xl bg-[#FFFDF7] border-2 border-[#0B53A6] rounded-lg shadow-2xl overflow-hidden">
                      <div className="px-6 py-4 bg-[#0B53A6] text-white flex items-center justify-between gap-4">
                        <div>
                          <p className="font-mono text-[11px] text-amber-200">
                            ❖ {cfg.nameAm} · {recordTypeLabel(detailRecord.recordType)}
                          </p>
                          <h3 className="text-base sm:text-lg font-bold mt-0.5">
                            {pickLang(lang, detailRecord.titleAm, detailRecord.titleEn)}
                          </h3>
                        </div>
                        <button
                          type="button"
                          aria-label="ዝጋ"
                          onClick={() => setDetailRecordId(null)}
                          className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-3.5 text-xs">
                          <div>
                            <p className="text-[#5C4E3D] mb-0.5">ሁኔታ</p>
                            <p className={`font-bold ${STATUS_LABELS[detailRecord.status].color}`}>
                              {pickLang(
                                lang,
                                STATUS_LABELS[detailRecord.status].am,
                                STATUS_LABELS[detailRecord.status].en
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#5C4E3D] mb-0.5">ቀን / ወቅት</p>
                            <p className="font-mono font-semibold text-[#1F1915] tabular-nums">
                              {detailRecord.dateLabel}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#5C4E3D] mb-0.5">መጠን</p>
                            <p className="font-mono font-bold text-[#0B53A6] tabular-nums">
                              {detailRecord.amount.toLocaleString()}{' '}
                              {formatRecordAmountUnit(
                                dept,
                                detailRecord.recordType,
                                cfg.amountUnitAm
                              )}
                            </p>
                          </div>
                          <div>
                            <p className="text-[#5C4E3D] mb-0.5">ኃላፊ / አስተባባሪ</p>
                            <p className="font-semibold text-[#1F1915]">
                              {detailRecord.ownerName}
                            </p>
                          </div>
                        </div>

                        {detailRecord.metricLabel && (
                          <div className="text-xs sm:text-sm text-[#4A3E31]">
                            <span className="font-semibold text-[#8B1E1E]">መለኪያ / ምደባ፡ </span>
                            <span>{detailRecord.metricLabel}</span>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-[#8B1E1E]">❖ ዝርዝር መግለጫ</p>
                          <p className="text-sm text-[#2C241E] leading-relaxed bg-[#FBF4E2]/50 border border-[#DFCFAF] rounded-md p-4 whitespace-pre-line">
                            {pickLang(lang, detailRecord.detailsAm, detailRecord.detailsEn)}
                          </p>
                        </div>

                        {(() => {
                          const matchingDuties = dutyDetails.filter(
                            (d) => d.linkedRecordType === detailRecord.recordType
                          );
                          if (matchingDuties.length === 0) return null;
                          return (
                            <div className="space-y-1.5">
                              <p className="text-xs font-bold text-[#0B53A6]">
                                ❖ የተያያዘ የክፍሉ ኃላፊነት
                              </p>
                              <ul className="space-y-2 text-xs text-[#3D3329] bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3">
                                {matchingDuties.map((d) => {
                                  const dMeta = RESPONSIBILITY_STATUS_META[getDutyStatus(d)];
                                  return (
                                    <li
                                      key={d.dutyNumber}
                                      className="flex flex-wrap items-center justify-between gap-2"
                                    >
                                      <span>
                                        <span className="font-mono font-bold text-[#8B1E1E] mr-1.5">
                                          {String(d.dutyNumber).padStart(2, '0')}.
                                        </span>
                                        {d.dutyTextAm}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap shrink-0 ${dMeta.badgeClass}`}
                                      >
                                        <span className={`w-1.5 h-1.5 rounded-full ${dMeta.dotClass}`} />
                                        <span>{pickLang(lang, dMeta.labelAm, dMeta.labelEn)}</span>
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          );
                        })()}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#DFCFAF]">
                          <button
                            type="button"
                            disabled={archivingRecordId === detailRecord.id}
                            onClick={() => handleToggleArchiveStatus(detailRecord)}
                            className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#4A3E31] rounded-md hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isActiveTaskStatus(detailRecord.status) ? (
                              <>
                                <Archive className="w-3.5 h-3.5" />
                                <span>ወደ ማህደር አስገባ</span>
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>ወደ ንቁ ተግባራት መልስ</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const rec = detailRecord;
                              setDetailRecordId(null);
                              setActiveTab('operations');
                              openEditRecord(rec);
                            }}
                            className="px-3.5 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.admin.edit}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailRecordId(null)}
                            className="px-3.5 py-2 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md hover:bg-[#FBF4E2] cursor-pointer"
                          >
                            ዝጋ
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

          {/* ===============================================================
              TAB 2: INTEGRATED PUBLIC SITE MODULE
             =============================================================== */}
          {activeTab === 'module' && (
            <div className="space-y-6">
              {/* EDUCATION -> PUBLISH TEACHINGS */}
              {dept === 'education_training' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-[#0B53A6]">❖ {moduleTabLabel}</h2>
                      <p className="text-xs text-[#5C4E3D] mt-0.5">
                        በትምህርት እና ስልጠና ክፍል በየምድባቸው በጽሑፍ የሚገቡ ትምህርቶች በዋናው ድረ-ገጽ ላይ ይታያሉ።
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openNewModuleItem}
                      className="px-4 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>አዲስ ትምህርት በጽሑፍ አስገባ</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTeachingFilterClass('all')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                          teachingFilterClass === 'all'
                            ? 'bg-[#8B1E1E] text-white'
                            : 'bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                        }`}
                      >
                        ሁሉም ክፍሎች ({teachings.length})
                      </button>
                      {curricula.map((cls) => {
                        const count = deptTeachingClassCounts[cls.key] || 0;
                        const isActive = teachingFilterClass === cls.key;
                        const isEmpty = count === 0;
                        return (
                          <button
                            key={cls.key}
                            type="button"
                            onClick={() => setTeachingFilterClass(cls.key)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                              isActive
                                ? 'bg-[#8B1E1E] text-white'
                                : isEmpty
                                ? 'bg-[#FDF2F2] border border-[#8B1E1E]/40 text-[#8B1E1E] hover:bg-red-100/70'
                                : 'bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                            }`}
                          >
                            {cls.labelAm} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['all', 'doctrine', 'scripture', 'history', 'christian_life'] as const).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setTeachingFilterCat(cat)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              teachingFilterCat === cat
                                ? 'bg-[#0B53A6] text-white'
                                : 'bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                            }`}
                          >
                            {t.teachings[cat]} (
                            {cat === 'all'
                              ? teachings.length
                              : teachings.filter((x) => x.category === cat).length}
                            )
                          </button>
                        ))}
                      </div>

                      <div className="relative shrink-0">
                        <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={deptTeachingSearch}
                          onChange={(e) => setDeptTeachingSearch(e.target.value)}
                          placeholder="ትምህርት ወይም ርዕስ ይፈልጉ..."
                          className="pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] w-full sm:w-60"
                        />
                        {deptTeachingSearch && (
                          <button
                            type="button"
                            aria-label="ፍለጋውን አጽዳ"
                            onClick={() => setDeptTeachingSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {moduleFormOpen && (
                    <form
                      onSubmit={handleSavePublicModule}
                      className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-6 space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                            1. የተማሪዎች ክፍል *
                          </label>
                          <select
                            value={tClassLevel === 'all' ? 'all' : normalizeClassLevel(tClassLevel)}
                            onChange={(e) => {
                              const nextClass = e.target.value as ExamClassLevel;
                              setTClassLevel(nextClass);
                              const nextSubjects = getSubjectsForClass(nextClass);
                              if (!nextSubjects.some((s) => s.key === tSubject)) {
                                const fallbackSubj = nextSubjects[0]?.key || 'doctrine';
                                setTSubject(fallbackSubj);
                                setTCategory(subjectToTeachingCategory(fallbackSubj));
                              }
                            }}
                            className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                          >
                            <option value="kedamay">{CLASS_LEVEL_LABELS.kedamay}</option>
                            <option value="kaelay">{CLASS_LEVEL_LABELS.kaelay}</option>
                            <option value="salsay">{CLASS_LEVEL_LABELS.salsay}</option>
                            <option value="rabay">{CLASS_LEVEL_LABELS.rabay}</option>
                            <option value="all">{CLASS_LEVEL_LABELS.all}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                            2. የትምህርቱ ዓይነት *
                          </label>
                          <select
                            value={tSubject}
                            onChange={(e) => {
                              const nextSubj = e.target.value as AnnualSubjectKey;
                              setTSubject(nextSubj);
                              setTCategory(subjectToTeachingCategory(nextSubj));
                            }}
                            className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                          >
                            {getSubjectsForClass(tClassLevel).length === 0 ? (
                              <option value={tSubject}>
                                {getSubjectLabel(tSubject)} (ለዚህ ክፍል ገና ትምህርት አልተመደበም)
                              </option>
                            ) : (
                              <>
                                {getSubjectsForClass(tClassLevel).map((subj) => (
                                  <option key={subj.key} value={subj.key}>
                                    {subj.labelAm}
                                  </option>
                                ))}
                                {!getSubjectsForClass(tClassLevel).some((s) => s.key === tSubject) && (
                                  <option value={tSubject}>{getSubjectLabel(tSubject)}</option>
                                )}
                              </>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                            3. የትምህርቱ ርዕስ *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={160}
                            placeholder="ርዕስ *"
                            value={tTitleAm}
                            onChange={(e) => setTTitleAm(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                            ምዕራፍ / ቅደም ተከተል (Order)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={tLessonOrder}
                            onChange={(e) =>
                              setTLessonOrder(Math.max(1, Math.min(999, Number(e.target.value) || 1)))
                            }
                            className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                            ሁኔታ (Status)
                          </label>
                          <select
                            value={tStatus}
                            onChange={(e) => setTStatus(e.target.value as TeachingStatus)}
                            className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          >
                            <option value="published">የታተመ (ለተማሪ ይታያል)</option>
                            <option value="draft">ረቂቅ / Draft (ለተማሪ አይታይም)</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                          4. ሙሉ የትምህርት ጽሑፍ *
                        </label>
                        <textarea
                          rows={6}
                          required
                          minLength={10}
                          maxLength={12000}
                          placeholder="ሙሉውን ትምህርት በጽሑፍ እዚህ ያስገቡ..."
                          value={tBodyAm}
                          onChange={(e) => setTBodyAm(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                          ማጠቃለያ (አማራጭ — ባዶ ከተዉት ከጽሑፉ መጀመሪያ ይወሰዳል)
                        </label>
                        <textarea
                          rows={2}
                          maxLength={400}
                          value={tSummaryAm}
                          onChange={(e) => setTSummaryAm(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <input
                          type="text"
                          minLength={2}
                          maxLength={100}
                          placeholder="የጸሐፊ ስም"
                          value={tAuthorName}
                          onChange={(e) => setTAuthorName(e.target.value)}
                          className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                        <input
                          type="text"
                          minLength={4}
                          maxLength={32}
                          placeholder="ቀን"
                          value={tDate}
                          onChange={(e) => setTDate(e.target.value)}
                          className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                          ተያያዥ ፈተና (አማራጭ)
                        </label>
                        <select
                          value={tLinkedExamId}
                          onChange={(e) => setTLinkedExamId(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        >
                          <option value="">የተያያዘ ፈተና የለም</option>
                          {deptExams.map((examItem) => (
                            <option key={examItem.id} value={examItem.id}>
                              {examItem.title} ({CLASS_LEVEL_LABELS[examItem.classLevel || 'all']})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label className="inline-flex items-center gap-2 text-xs text-[#4A3E31] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tFeatured}
                            onChange={(e) => setTFeatured(e.target.checked)}
                            className="accent-[#0B53A6]"
                          />
                          <span>በዋናው ገጽ ላይ ቅድሚያ ይታይ</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md cursor-pointer"
                        >
                          {t.admin.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModuleFormOpen(false)}
                          className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                        >
                          {t.admin.cancel}
                        </button>
                      </div>
                    </form>
                  )}

                  {filteredDeptTeachings.length === 0 ? (
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
                      በዚህ ክፍል የገባ ትምህርት የለም።
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {deptCourseGroups.map((group) => {
                        const isExpanded = Boolean(deptExpandedCourses[group.key]);
                        return (
                          <div
                            key={group.key}
                            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setDeptExpandedCourses((prev) => ({
                                  ...prev,
                                  [group.key]: !prev[group.key],
                                }))
                              }
                              className="w-full px-4 py-2.5 bg-[#FBF4E2]/80 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#F3E7C9]/70 transition-colors"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-[#143A6B] shrink-0" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-[#5C4E3D] shrink-0" />
                                )}
                                <span className="text-xs font-bold text-[#8B1E1E] whitespace-nowrap">
                                  {group.classLabel}
                                </span>
                                <span aria-hidden="true" className="text-[#C4B28E]">·</span>
                                <span className="text-sm font-bold text-[#143A6B] truncate">
                                  {group.subjectLabel}
                                </span>
                              </span>
                              <span className="text-xs font-mono text-[#5C4E3D] tabular-nums shrink-0">
                                {group.items.length} ትምህርት
                              </span>
                            </button>

                            {isExpanded && (
                              <div className="border-t border-[#DFCFAF] divide-y divide-[#DFCFAF]/75">
                                {group.items.map((item) => {
                                  const delKey = `teaching-${item.id}`;
                                  return (
                                    <div
                                      key={item.id}
                                      className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FBF4E2]/35 transition-colors"
                                    >
                                      <div className="min-w-0 flex-1 flex items-center gap-3">
                                        <span className="font-mono text-xs font-bold text-[#0B53A6] tabular-nums w-16 shrink-0">
                                          {item.lessonOrder ? `ምዕራፍ ${item.lessonOrder}` : '—'}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-sm font-semibold text-[#1F1915] truncate">
                                            {item.titleAm}
                                          </p>
                                          <p className="text-[11px] text-[#5C4E3D] flex flex-wrap items-center gap-x-1.5 tabular-nums">
                                            <span>{item.publishedDate} · {item.authorName}</span>
                                            {item.status === 'draft' && (
                                              <span className="font-bold text-[#8B1E1E]">· ረቂቅ (Draft)</span>
                                            )}
                                            {item.linkedExamId && (
                                              <span className="inline-flex items-center gap-0.5 text-[#8B1E1E] font-medium">
                                                · <GraduationCap className="w-3 h-3" /> ፈተና
                                              </span>
                                            )}
                                          </p>
                                        </div>
                                      </div>

                                      {confirmDeleteKey === delKey ? (
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmDelete('teaching', item.id)}
                                            className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                          >
                                            {t.admin.confirmYes}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteKey(null)}
                                            className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                          >
                                            {t.admin.cancel}
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingModuleId(item.id);
                                              setTTitleAm(item.titleAm);
                                              setTSummaryAm(item.summaryAm);
                                              setTBodyAm(item.bodyAm);
                                              const targetClass = item.classLevel || 'all';
                                              const classSubjects = getSubjectsForClass(targetClass);
                                              const resolvedSubject =
                                                item.subject && classSubjects.some((s) => s.key === item.subject)
                                                  ? item.subject
                                                  : classSubjects[0]?.key || 'doctrine';
                                              setTCategory(item.category);
                                              setTClassLevel(targetClass);
                                              setTSubject(resolvedSubject);
                                              setTLessonOrder(item.lessonOrder && item.lessonOrder >= 1 ? item.lessonOrder : 1);
                                              setTStatus(item.status === 'draft' ? 'draft' : 'published');
                                              setTLinkedExamId(item.linkedExamId || '');
                                              setTAuthorName(item.authorName);
                                              setTMinutes(item.readingMinutes);
                                              setTDate(item.publishedDate);
                                              setTFeatured(item.featured);
                                              setModuleFormOpen(true);
                                            }}
                                            className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                            <span>{t.admin.edit}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteKey(delKey)}
                                            className="px-2 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* MEZMUR & ARTS -> PUBLISH MEZMURS */}
              {dept === 'mezmur_arts' && (() => {
                const pageSize = 15;
                const totalPages = Math.max(1, Math.ceil(filteredDeptMezmurs.length / pageSize));
                const safePage = Math.min(deptMezmurPage, totalPages);
                const startIdx = (safePage - 1) * pageSize;
                const pagedDeptMezmurs = filteredDeptMezmurs.slice(startIdx, startIdx + pageSize);
                const allDeptExpanded =
                  groupedDeptMezmurs.length > 0 &&
                  groupedDeptMezmurs.every((g) => Boolean(deptExpandedMezmurGroups[g.token]));
                const hasDeptFilter =
                  mezmurFilterCat !== 'all' || deptMezmurSearch.trim().length > 0;

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFCFAF] pb-3.5">
                      <div>
                        <h2 className="text-xl font-bold text-[#0B53A6]">❖ {moduleTabLabel}</h2>
                        <p className="text-xs text-[#5C4E3D] mt-0.5 tabular-nums">
                          ጠቅላላ {mezmurs.length} መዝሙራት · {populatedDeptMezmurCats.length} ምድቦች
                          {hasDeptFilter ? ` · የተገኙ ${filteredDeptMezmurs.length}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openNewModuleItem}
                        className="px-4 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>አዲስ መዝሙር በጽሑፍ አስገባ</span>
                      </button>
                    </div>

                    {/* Search, Category Filter & View Switcher */}
                    <div className="space-y-2.5 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                          <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={deptMezmurSearch}
                            onChange={(e) => setDeptMezmurSearch(e.target.value)}
                            placeholder="መዝሙር በርዕስ፣ በግጥም ወይም በምድብ ይፈልጉ..."
                            className="w-full h-9 pl-9 pr-8 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                          {deptMezmurSearch && (
                            <button
                              type="button"
                              aria-label="ፍለጋውን አጽዳ"
                              onClick={() => setDeptMezmurSearch('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <select
                          aria-label="በምድብ አጣራ"
                          value={mezmurFilterCat}
                          onChange={(e) => setMezmurFilterCat(e.target.value)}
                          className="h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md max-w-[240px]"
                        >
                          <option value="all">ሁሉም ምድቦች ({mezmurs.length})</option>
                          {deptMezmurCategoryOptions.map((opt) => (
                            <option key={opt.token} value={opt.token}>
                              {opt.labelAm} ({deptMezmurTokenCounts.get(opt.token) || 0})
                            </option>
                          ))}
                        </select>

                        <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4EFE4] border border-[#DFCFAF] rounded-md shrink-0">
                          <button
                            type="button"
                            onClick={() => setDeptMezmurViewMode('grouped')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                              deptMezmurViewMode === 'grouped'
                                ? 'bg-[#FFFDF7] text-[#143A6B] shadow-2xs'
                                : 'text-[#5C4E3D] hover:text-[#143A6B]'
                            }`}
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>በምድብ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeptMezmurViewMode('table')}
                            className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                              deptMezmurViewMode === 'table'
                                ? 'bg-[#FFFDF7] text-[#143A6B] shadow-2xs'
                                : 'text-[#5C4E3D] hover:text-[#143A6B]'
                            }`}
                          >
                            <LayoutList className="w-3.5 h-3.5" />
                            <span>ሰንጠረዥ</span>
                          </button>
                        </div>

                        {hasDeptFilter && (
                          <button
                            type="button"
                            onClick={() => {
                              setMezmurFilterCat('all');
                              setDeptMezmurSearch('');
                            }}
                            className="h-9 px-2.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] text-[#8B1E1E] hover:bg-[#FDF2F2] rounded-md inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>አጽዳ</span>
                          </button>
                        )}
                      </div>

                      {populatedDeptMezmurCats.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          <button
                            type="button"
                            onClick={() => setMezmurFilterCat('all')}
                            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              mezmurFilterCat === 'all'
                                ? 'bg-[#0B53A6] text-white'
                                : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                            }`}
                          >
                            ሁሉም ({mezmurs.length})
                          </button>
                          {populatedDeptMezmurCats.map((opt) => (
                            <button
                              key={opt.token}
                              type="button"
                              onClick={() => setMezmurFilterCat(opt.token)}
                              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                mezmurFilterCat === opt.token
                                  ? 'bg-[#0B53A6] text-white'
                                  : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                              }`}
                            >
                              {opt.labelAm} ({deptMezmurTokenCounts.get(opt.token) || 0})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {moduleFormOpen && (
                      <form
                        onSubmit={handleSavePublicModule}
                        className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                          <h3 className="text-base font-bold text-[#143A6B]">
                            {editingModuleId ? 'መዝሙር አስተካክል' : 'አዲስ መዝሙር በጽሑፍ አስገባ'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setModuleFormOpen(false)}
                            className="p-1 text-[#7D6C57] hover:text-[#1F1915] rounded cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                              1. የመዝሙሩ ክፍል / ምድብ *
                            </label>
                            <div className="flex items-center gap-2">
                              <select
                                value={mCategory}
                                onChange={(e) => {
                                  const nextToken = e.target.value;
                                  setMCategory(nextToken);
                                  if (!editingModuleId) {
                                    const nextLabel = nextToken.startsWith('custom::')
                                      ? nextToken.slice('custom::'.length)
                                      : deptMezmurCategoryOptions.find(
                                          (o) => o.token === nextToken
                                        )?.labelAm || nextToken;
                                    setMSeasonAm(nextLabel);
                                  }
                                }}
                                className="flex-1 min-w-0 px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                              >
                                {deptMezmurCategoryOptions.map((opt) => (
                                  <option key={opt.token} value={opt.token}>
                                    {opt.labelAm}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setAddingDeptCustomCat((v) => !v)}
                                title="አዲስ የመዝሙር ምድብ ጨምር"
                                className="px-3 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#0B53A6]/40 text-[#0B53A6] hover:bg-[#EEF4FC] rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                                <span>ሌላ</span>
                              </button>
                            </div>

                            {addingDeptCustomCat && (
                              <div className="mt-2 p-2.5 bg-[#FBF4E2] border border-[#D4C29E] rounded-md flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={deptNewCustomCatInput}
                                  onChange={(e) => setDeptNewCustomCatInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddDeptCustomMezmurCategory();
                                    }
                                  }}
                                  maxLength={80}
                                  placeholder="አዲስ የምድብ ስም (ለምሳሌ፡ የመስቀል መዝሙሮች)"
                                  className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                                />
                                <button
                                  type="button"
                                  onClick={handleAddDeptCustomMezmurCategory}
                                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] whitespace-nowrap cursor-pointer"
                                >
                                  ጨምር
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingDeptCustomCat(false);
                                    setDeptNewCustomCatInput('');
                                  }}
                                  className="px-2 py-1.5 text-xs text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
                                >
                                  ተው
                                </button>
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                              2. የመዝሙሩ ርዕስ *
                            </label>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={160}
                              placeholder="ርዕስ *"
                              value={mTitleAm}
                              onChange={(e) => setMTitleAm(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                              3. የመዝሙሩ ግጥም (በጽሑፍ) *
                            </label>
                            <textarea
                              rows={6}
                              required
                              minLength={10}
                              maxLength={8000}
                              placeholder="የመዝሙሩ ግጥም በጽሑፍ *"
                              value={mLyricsAm}
                              onChange={(e) => setMLyricsAm(e.target.value)}
                              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                          </div>

                          <input
                            type="text"
                            minLength={2}
                            maxLength={100}
                            placeholder="በዓል / ወቅት"
                            value={mSeasonAm}
                            onChange={(e) => setMSeasonAm(e.target.value)}
                            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                          <input
                            type="text"
                            minLength={2}
                            maxLength={120}
                            placeholder="ደራሲ / መዘምራን"
                            value={mComposerAm}
                            onChange={(e) => setMComposerAm(e.target.value)}
                            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md cursor-pointer"
                          >
                            {t.admin.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setModuleFormOpen(false)}
                            className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                          >
                            {t.admin.cancel}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Lightweight Results: Grouped Accordions or Paginated Table */}
                    {filteredDeptMezmurs.length === 0 ? (
                      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-10 text-center space-y-2">
                        <Music className="w-7 h-7 text-[#0B53A6]/50 mx-auto" />
                        <p className="text-sm font-medium text-[#1F1915]">
                          {hasDeptFilter
                            ? 'በዚህ ፍለጋ የተገኘ መዝሙር የለም።'
                            : 'በዚህ ክፍል የገባ መዝሙር የለም።'}
                        </p>
                      </div>
                    ) : deptMezmurViewMode === 'grouped' ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                          <span className="tabular-nums">
                            {groupedDeptMezmurs.length} ምድቦች · {filteredDeptMezmurs.length} መዝሙራት
                          </span>
                          {groupedDeptMezmurs.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const target = !allDeptExpanded;
                                const next: Record<string, boolean> = {};
                                for (const g of groupedDeptMezmurs) next[g.token] = target;
                                setDeptExpandedMezmurGroups(next);
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded whitespace-nowrap cursor-pointer"
                            >
                              {allDeptExpanded ? 'ሁሉንም ዝጋ' : 'ሁሉንም ክፈት'}
                            </button>
                          )}
                        </div>

                        {groupedDeptMezmurs.map((grp) => {
                          const isOpen = Boolean(deptExpandedMezmurGroups[grp.token]);
                          return (
                            <section
                              key={grp.token}
                              className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden"
                            >
                              <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#FBF4E2]/70">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeptExpandedMezmurGroups((prev) => ({
                                      ...prev,
                                      [grp.token]: !prev[grp.token],
                                    }))
                                  }
                                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                                >
                                  {isOpen ? (
                                    <ChevronDown className="w-4 h-4 text-[#0B53A6] shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-[#7D6C57] shrink-0" />
                                  )}
                                  <FolderOpen className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                                  <span className="text-sm font-bold text-[#143A6B] truncate">
                                    {grp.label}
                                  </span>
                                  <span className="font-mono text-xs tabular-nums text-[#5C4E3D] shrink-0">
                                    ({grp.items.length})
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openNewMezmurForToken(grp.token)}
                                  className="px-2.5 py-1 text-xs font-medium text-[#0B53A6] bg-[#FFFDF7] border border-[#D4C29E] hover:bg-[#EEF4FC] rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>ጨምር</span>
                                </button>
                              </div>

                              {isOpen && (
                                <div className="border-t border-[#DFCFAF] divide-y divide-[#DFCFAF]/75">
                                  {grp.items.map((item, idx) => {
                                    const delKey = `mezmur-${item.id}`;
                                    return (
                                      <div
                                        key={item.id}
                                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FBF4E2]/35 transition-colors"
                                      >
                                        <div className="min-w-0 flex-1 flex items-center gap-2.5">
                                          <span className="font-mono text-xs tabular-nums text-[#8B1E1E]/75 w-6 shrink-0">
                                            {String(idx + 1).padStart(2, '0')}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => setPreviewDeptMezmur(item)}
                                            className="min-w-0 flex-1 text-left group cursor-pointer"
                                          >
                                            <p className="text-sm font-semibold text-[#1F1915] group-hover:text-[#0B53A6] truncate">
                                              {item.titleAm}
                                            </p>
                                            <p className="text-xs text-[#5C4E3D] truncate">
                                              {item.seasonAm && item.seasonAm.trim() !== grp.label
                                                ? `${item.seasonAm} · `
                                                : ''}
                                              {item.composerAm}
                                            </p>
                                          </button>
                                        </div>

                                        {confirmDeleteKey === delKey ? (
                                          <div className="flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => handleConfirmDelete('mezmur', item.id)}
                                              className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                            >
                                              {t.admin.confirmYes}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteKey(null)}
                                              className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                            >
                                              {t.admin.cancel}
                                            </button>
                                          </div>
                                        ) : (
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => setPreviewDeptMezmur(item)}
                                              className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#143A6B] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              <span>አንብብ</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingModuleId(item.id);
                                                setMTitleAm(item.titleAm);
                                                setMSeasonAm(item.seasonAm);
                                                setMCategory(getMezmurFilterToken(item));
                                                setMLyricsAm(item.lyricsAm);
                                                setMComposerAm(item.composerAm);
                                                setAddingDeptCustomCat(false);
                                                setModuleFormOpen(true);
                                              }}
                                              className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                                            >
                                              <Edit3 className="w-3.5 h-3.5" />
                                              <span>{t.admin.edit}</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteKey(delKey)}
                                              aria-label={t.admin.delete}
                                              className="px-2 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center cursor-pointer"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </section>
                          );
                        })}
                      </div>
                    ) : (
                      /* Paginated Compact Table View */
                      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-semibold text-[#5C4E3D]">
                                <th className="py-2.5 px-3 w-10">#</th>
                                <th className="py-2.5 px-3">ርዕስ</th>
                                <th className="py-2.5 px-3 hidden sm:table-cell">ምድብ</th>
                                <th className="py-2.5 px-3 hidden md:table-cell">መዘምራን</th>
                                <th className="py-2.5 px-3 text-right">እርምጃ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#DFCFAF]/75">
                              {pagedDeptMezmurs.map((item, idx) => {
                                const delKey = `mezmur-${item.id}`;
                                const rowNum = startIdx + idx + 1;
                                return (
                                  <tr key={item.id} className="hover:bg-[#FBF4E2]/40">
                                    <td className="py-2.5 px-3 font-mono text-xs text-[#8B1E1E]/75 tabular-nums">
                                      {rowNum}
                                    </td>
                                    <td className="py-2.5 px-3">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewDeptMezmur(item)}
                                        className="text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] text-left cursor-pointer"
                                      >
                                        {item.titleAm}
                                      </button>
                                      <p className="text-xs text-[#5C4E3D] sm:hidden">
                                        {getMezmurCategoryLabel(item, lang)}
                                      </p>
                                    </td>
                                    <td className="py-2.5 px-3 text-xs font-medium text-[#0B53A6] hidden sm:table-cell">
                                      {getMezmurCategoryLabel(item, lang)}
                                    </td>
                                    <td className="py-2.5 px-3 text-xs text-[#5C4E3D] hidden md:table-cell truncate max-w-[180px]">
                                      {item.composerAm}
                                    </td>
                                    <td className="py-2.5 px-3 text-right">
                                      {confirmDeleteKey === delKey ? (
                                        <div className="inline-flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => handleConfirmDelete('mezmur', item.id)}
                                            className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                          >
                                            {t.admin.confirmYes}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteKey(null)}
                                            className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] rounded cursor-pointer"
                                          >
                                            {t.admin.cancel}
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="inline-flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => setPreviewDeptMezmur(item)}
                                            className="px-2 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#143A6B] rounded hover:bg-[#F3E7C9] cursor-pointer"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingModuleId(item.id);
                                              setMTitleAm(item.titleAm);
                                              setMSeasonAm(item.seasonAm);
                                              setMCategory(getMezmurFilterToken(item));
                                              setMLyricsAm(item.lyricsAm);
                                              setMComposerAm(item.composerAm);
                                              setAddingDeptCustomCat(false);
                                              setModuleFormOpen(true);
                                            }}
                                            className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] cursor-pointer"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmDeleteKey(delKey)}
                                            className="px-2 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 cursor-pointer"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {totalPages > 1 && (
                          <div className="px-4 py-2.5 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex items-center justify-between gap-3 text-xs text-[#5C4E3D]">
                            <span className="tabular-nums">
                              ገጽ {safePage} / {totalPages} ({filteredDeptMezmurs.length} መዝሙራት)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={safePage <= 1}
                                onClick={() => setDeptMezmurPage((p) => Math.max(1, p - 1))}
                                className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] rounded disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>ቀዳሚ</span>
                              </button>
                              <button
                                type="button"
                                disabled={safePage >= totalPages}
                                onClick={() => setDeptMezmurPage((p) => Math.min(totalPages, p + 1))}
                                className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] rounded disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                              >
                                <span>ቀጣይ</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick Lyrics Reader Modal */}
                    {previewDeptMezmur && (
                      <div
                        className="fixed inset-0 z-50 bg-[#143A6B]/55 backdrop-blur-xs flex items-center justify-center p-4"
                        onClick={() => setPreviewDeptMezmur(null)}
                      >
                        <div
                          className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="px-5 py-4 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#8B1E1E]">
                                {getMezmurCategoryLabel(previewDeptMezmur, lang)}
                                {previewDeptMezmur.seasonAm &&
                                previewDeptMezmur.seasonAm.trim() !==
                                  getMezmurCategoryLabel(previewDeptMezmur, lang)
                                  ? ` · ${previewDeptMezmur.seasonAm}`
                                  : ''}
                              </p>
                              <h3 className="text-lg font-bold text-[#143A6B] mt-0.5">
                                {previewDeptMezmur.titleAm}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewDeptMezmur(null)}
                              className="p-1.5 text-[#5C4E3D] hover:text-[#1F1915] rounded cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="p-5 overflow-y-auto space-y-4">
                            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#1F1915]">
                              {previewDeptMezmur.lyricsAm}
                            </pre>
                          </div>

                          <div className="px-5 py-3 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex items-center justify-between gap-2">
                            <span className="text-xs text-[#5C4E3D] truncate">
                              {previewDeptMezmur.composerAm}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const target = previewDeptMezmur;
                                setPreviewDeptMezmur(null);
                                setEditingModuleId(target.id);
                                setMTitleAm(target.titleAm);
                                setMSeasonAm(target.seasonAm);
                                setMCategory(getMezmurFilterToken(target));
                                setMLyricsAm(target.lyricsAm);
                                setMComposerAm(target.composerAm);
                                setAddingDeptCustomCat(false);
                                setModuleFormOpen(true);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>አስተካክል</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* PROGRAM & GUBAE -> PUBLISH SCHEDULE EVENTS */}
              {dept === 'program_gubae' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-[#0B53A6]">❖ {moduleTabLabel}</h2>
                      <p className="text-xs text-[#5C4E3D] mt-0.5">
                        {pickLang(
                          lang,
                          'የጉባኤና የበዓላት መርሐግብሮች በቀጥታ በዋናው ድረ-ገጽ የጊዜ ሰሌዳ ላይ ይታያሉ።',
                          'Events created here appear live on the public Sunday School schedule.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openNewModuleItem}
                      className="px-4 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{pickLang(lang, 'አዲስ መርሐግብር አትም', 'Publish Event')}</span>
                    </button>
                  </div>

                  {moduleFormOpen && (
                    <form
                      onSubmit={handleSavePublicModule}
                      className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-6 space-y-4"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={160}
                          placeholder="ርዕስ *"
                          value={eTitleAm}
                          onChange={(e) => setETitleAm(e.target.value)}
                          className="md:col-span-2 px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                        <textarea
                          rows={3}
                          required
                          minLength={5}
                          maxLength={2000}
                          placeholder="መግለጫ *"
                          value={eDescAm}
                          onChange={(e) => setEDescAm(e.target.value)}
                          className="md:col-span-2 px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          placeholder="ሰዓት *"
                          value={eTimeAm}
                          onChange={(e) => setETimeAm(e.target.value)}
                          className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={160}
                          placeholder="ቦታ *"
                          value={eLocAm}
                          onChange={(e) => setELocAm(e.target.value)}
                          className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <input
                          type="text"
                          required
                          minLength={4}
                          maxLength={40}
                          placeholder="ቀን *"
                          value={eDate}
                          onChange={(e) => setEDate(e.target.value)}
                          className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                        <select
                          value={eType}
                          onChange={(e) => setEType(e.target.value as EventType)}
                          className="px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                        >
                          <option value="gubae">{t.schedule.gubae}</option>
                          <option value="feast">{t.schedule.feast}</option>
                          <option value="pilgrimage">{t.schedule.pilgrimage}</option>
                          <option value="notice">{t.schedule.notice}</option>
                        </select>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-[#4A3E31] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={eHighlighted}
                          onChange={(e) => setEHighlighted(e.target.checked)}
                          className="accent-[#0B53A6]"
                        />
                        <span>ልዩ ማስታወቂያ አድርግ</span>
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md cursor-pointer"
                        >
                          {t.admin.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setModuleFormOpen(false)}
                          className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                        >
                          {t.admin.cancel}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm divide-y divide-[#DFCFAF]">
                    {events.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#5C4E3D]">
                        ገና የገባ መርሐግብር የለም። አዲስ መርሐግብር በመጨመር ይጀምሩ።
                      </div>
                    ) : (
                    events.map((item) => {
                      const isStarter = item.id.startsWith('starter-');
                      const delKey = `event-${item.id}`;
                      return (
                        <div
                          key={item.id}
                          className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-[#5C4E3D] mb-0.5 tabular-nums">
                              {t.schedule[item.eventType]} · {item.eventDate}
                            </p>
                            <p className="text-sm font-semibold text-[#1F1915] truncate">
                              {pickLang(lang, item.titleAm, item.titleEn)}
                            </p>
                          </div>
                          {isStarter ? (
                            <span className="text-xs text-[#7D6C57]">
                              {pickLang(lang, 'መነሻ ናሙና', 'Starter preview')}
                            </span>
                          ) : confirmDeleteKey === delKey ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete('event', item.id)}
                                className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                              >
                                {t.admin.confirmYes}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                              >
                                {t.admin.cancel}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingModuleId(item.id);
                                  setETitleAm(item.titleAm);
                                  setEDescAm(item.descriptionAm);
                                  setEDate(item.eventDate);
                                  setETimeAm(item.timeLabelAm);
                                  setELocAm(item.locationAm);
                                  setEType(item.eventType);
                                  setEHighlighted(item.isHighlighted);
                                  setModuleFormOpen(true);
                                }}
                                className="px-3 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{t.admin.edit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(delKey)}
                                className="px-3 py-1.5 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{t.admin.delete}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                    )}
                  </div>
                </>
              )}

              {/* HR ADMIN -> MEMBER APPLICATIONS REVIEW */}
              {dept === 'hr_admin' && (
                <>
                  <div>
                    <h2 className="text-xl font-bold text-[#0B53A6]">❖ {moduleTabLabel}</h2>
                    <p className="text-xs text-[#5C4E3D] mt-0.5">
                      {pickLang(
                        lang,
                        'የአባልነት ምዝገባዎችን ሁኔታ ማጽደቅ እና ለሰባቱ ክፍላት መመደብ።',
                        'Approve pending member applications and assign them into Parish departments.'
                      )}
                    </p>
                  </div>

                  {!isBootstrapped ? (
                    <div className="bg-[#FBF4E2] border border-[#D4C29E] rounded-lg p-6 text-sm text-[#4A3E31]">
                      {pickLang(
                        lang,
                        'የሁሉም አመልካቾች የግል መረጃ ዝርዝር በደህንነት ሕግ መሠረት በዋናው አስተዳዳሪ (Chief Admin) በኩል ይታያል። በየሰው ሀብት ክፍል የሥራ መዝገብ ውስጥ ግን የተገኝነት፣ የትውውቅ እና የምደባ ሪፖርቶችን መመዝገብ ይችላሉ።',
                        'Full parish applicant PII lists are restricted to the Bootstrapped Chief Admin account. HR staff can log attendance, orientation, and placement summaries directly in the Operations Ledger tab.'
                      )}
                    </div>
                  ) : registrations.length === 0 ? (
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm p-8 text-center text-sm text-[#5C4E3D]">
                      {pickLang(lang, 'ምንም የአባልነት ምዝገባ አልተገኘም።', 'No registrations submitted yet.')}
                    </div>
                  ) : (
                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg shadow-sm divide-y divide-[#DFCFAF]">
                      {registrations.map((reg) => (
                        <div
                          key={reg.id}
                          className="p-5 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div>
                            <h3 className="text-sm font-bold text-[#1F1915]">
                              {reg.fullName}
                              {reg.baptismalName && (
                                <span className="text-xs font-normal text-[#5C4E3D] ml-2">
                                  ({reg.baptismalName})
                                </span>
                              )}
                            </h3>
                            <p className="text-xs text-[#5C4E3D] mt-0.5">
                              <span className="font-mono tabular-nums">{reg.phone}</span> ·{' '}
                              {t.register.ageOptions[reg.ageGroup]}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={reg.department}
                              onChange={(e) =>
                                adminUpdateRegistration(reg.id, {
                                  status: reg.status,
                                  department: e.target.value as Department,
                                  notes: reg.notes,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs border border-[#D4C29E] rounded bg-[#FFFDF7] text-[#1F1915]"
                            >
                              {OFFICIAL_DEPARTMENT_KEYS.map((deptKey) => (
                                <option key={deptKey} value={deptKey}>
                                  {t.register.deptOptions[deptKey]}
                                </option>
                              ))}
                            </select>
                            <select
                              value={reg.status}
                              onChange={(e) =>
                                adminUpdateRegistration(reg.id, {
                                  status: e.target.value as RegistrationStatus,
                                  department: reg.department,
                                  notes: reg.notes,
                                })
                              }
                              className="px-2.5 py-1.5 text-xs font-semibold border border-[#D4C29E] rounded bg-[#FFFDF7] text-[#1F1915]"
                            >
                              <option value="pending">{t.register.statusLabels.pending}</option>
                              <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                              <option value="approved">{t.register.statusLabels.approved}</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ===============================================================
              TAB 2B: WEEKLY ATTENDANCE TRACKER (ALL 7 DEPARTMENTS)
             =============================================================== */}
          {activeTab === 'attendance' && (
            <DepartmentAttendancePanel
              dept={dept}
              user={effectiveUser}
              isSuperAdmin={isSuperAdmin}
              studentDirectory={effectiveStudentDirectory}
            />
          )}

          {/* ===============================================================
              TAB 3: EDUCATION EXAMS & 5-SUBJECT ANNUAL GRADEBOOK (/100)
             =============================================================== */}
          {activeTab === 'exams' && dept === 'education_training' && (
            <EducationExamManager
              user={effectiveUser}
              isBootstrapped={isSuperAdmin}
              registrations={registrations}
              studentDirectory={effectiveStudentDirectory}
            />
          )}

          {activeTab === 'assignments' && dept === 'education_training' && (
            <AdminAssignmentsSection
              user={effectiveUser}
              assignments={deptAssignments}
              submissions={deptAssignmentSubs}
              studentAccounts={[]}
              studentDirectory={effectiveStudentDirectory}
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

          {activeTab === 'promotion_certs' && dept === 'education_training' && (
            <AdminPromotionCertSection
              user={effectiveUser}
              isBootstrapped={isSuperAdmin}
              certificates={deptCertificates}
              studentAccounts={[]}
              studentDirectory={effectiveStudentDirectory}
              studentResults={deptStudentResults}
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

          {activeTab === 'qa_desk' && dept === 'education_training' && (
            <AdminSpiritualQaSection
              user={effectiveUser}
              questions={deptSpiritualQuestions}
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

          {activeTab === 'contributions' && dept === 'finance_property' && (
            <AdminContributionsSection
              user={effectiveUser}
              contributions={deptContributions}
              paymentSubmissions={deptPaymentSubmissions}
              propertyItems={deptPropertyItems}
              propertyLoans={deptPropertyLoans}
              studentAccounts={[]}
              studentDirectory={effectiveStudentDirectory}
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

          {/* ===============================================================
              TAB 4: STUDENT BROADCAST NOTIFICATIONS (ALL 7 DEPARTMENTS)
             =============================================================== */}
          {activeTab === 'notifications' && (
            <StudentNotificationManager
              senderUid={effectiveUser.uid}
              senderDepartment={dept}
              senderName={cfg.nameAm}
              notifications={deptNotifications}
              heading="ለተማሪዎች መልእክት እና ማሳወቂያ መላኪያ"
              subtitle={`ከ«${cfg.nameAm}» ለተማሪዎች በቀጥታ መልእክት ሲልኩ የተመረጡት ተማሪዎች ወዲያውኑ በገጻቸው ላይ የማሳወቂያ ደወልና መልእክት (Notification) ይደርሳቸዋል።`}
              onNotice={(msg) => setActionNotice(msg)}
              onError={(msg) => setActionError(msg || null)}
            />
          )}
                {/* Official Department Print Signature Footer */}
                <div className="print-doc-footer text-[9.5pt] text-[#374151]">
                  <div className="space-y-4">
                    <p className="font-bold">ያዘጋጀው (የክፍሉ ጸሐፊ / አስተባባሪ)፦</p>
                    <div className="border-b border-[#64748B] pt-3" />
                  </div>
                  <div className="space-y-4">
                    <p className="font-bold">ያረጋገጠው (የክፍሉ ኃላፊ / ዋና አስተዳደር)፦</p>
                    <div className="border-b border-[#64748B] pt-3" />
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </BranaBookFrame>
  </div>
  );
}
