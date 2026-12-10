import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  BookOpenCheck,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageCircleQuestion,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  normalizeClassLevel,
  OFFICIAL_CLASS_CURRICULA,
  SUBJECT_SUGGESTIONS,
  useClassCurricula,
} from '../data/educationCurriculum';
import { UI_COPY } from '../data/translations';
import {
  loginTeacherWithPhone,
  registerTeacherAccount,
  resubmitRejectedTeacherAccount,
  submitTeacherAccessRequest,
  toTeacherSession,
  updateTeacherOwnProfile,
} from '../services/firestoreService';
import {
  AbsenceRequest,
  AnnualSubjectKey,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  ChurchEvent,
  ClassLevelKey,
  ClassSessionLog,
  ClassTimetableEntry,
  DepartmentMember,
  Exam,
  ExamSubmission,
  Language,
  PageRoute,
  ServiceRosterEntry,
  SpiritualQuestion,
  StudentAnnualResult,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentStudyMode,
  TeacherAccessRequest,
  TeacherAccount,
  TeacherGender,
  TeacherRecord,
  TeacherSession,
  Teaching,
} from '../types';
import { downloadStudentReportCardPdf } from '../utils/pdfGenerator';
import { computeConsecutiveAbsences } from '../utils/validation';
import { ClassRankMarksheet } from './ClassRankMarksheet';
import { ClassSessionLogsPanel } from './ClassSessionLogsPanel';
import { ClassTimetableSection } from './ClassTimetableSection';
import { ConsecutiveAbsenceAlertCard } from './ConsecutiveAbsenceAlertCard';
import { DepartmentAttendancePanel } from './DepartmentAttendancePanel';
import { EducationExamManager } from './EducationExamManager';
import {
  BranaBookFrame,
  EthiopianCrossMark,
  ManuscriptFiligreeDivider,
} from './ManuscriptOrnaments';
import { PinResetRequestBox } from './PinResetRequestBox';
import { ServiceRosterSection } from './ServiceRosterSection';
import { StaffAbsenceRequestsPanel } from './StaffAbsenceRequestsPanel';
import { StudentDelegatesManager } from './StudentDelegatesManager';
import { StudentNotificationManager } from './StudentNotificationManager';
import { AdminAssignmentsSection } from './admin/AdminAssignmentsSection';
import { AdminSpiritualQaSection } from './admin/AdminSpiritualQaSection';
import { AdminTeachingsSection } from './admin/AdminTeachingsSection';

type TeacherTab =
  | 'overview'
  | 'students'
  | 'attendance'
  | 'timetable'
  | 'lessons'
  | 'exams'
  | 'qa_comms'
  | 'profile';

type ExamsSubTab = 'online_exams' | 'assignments' | 'rank_marksheet';
type QaCommsSubTab = 'qa' | 'notify';

interface TeacherPortalProps {
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (page: PageRoute) => void;
  teacherProfile: TeacherRecord | null;
  teacherAccessRequest: TeacherAccessRequest | null;
  teacherSession: TeacherSession | null;
  teacherAccount: TeacherAccount | null;
  pendingTeacherAccount: TeacherAccount | null;
  onTeacherPhoneAuthSuccess: (session: TeacherSession) => void;
  onPendingTeacherAccount: (account: TeacherAccount) => void;
  onClearPendingTeacherAccount: () => void;
  onTeacherPhoneSignOut: () => void;
  userDepartmentMemberships: DepartmentMember[];
  teachings: Teaching[];
  events: ChurchEvent[];
  studentDirectory: StudentDirectoryEntry[];
  exams: Exam[];
  examSubmissions: ExamSubmission[];
  studentResults: StudentAnnualResult[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  spiritualQuestions: SpiritualQuestion[];
  teacherAttendance: AttendanceRecord[];
  teacherNotifications: StudentNotification[];
  classTimetables?: ClassTimetableEntry[];
  absenceRequests?: AbsenceRequest[];
  serviceRosters?: ServiceRosterEntry[];
  studentDelegates?: StudentDelegate[];
  classSessionLogs?: ClassSessionLog[];
}

const OFFICIAL_SUBJECT_KEYS: AnnualSubjectKey[] = [
  'doctrine',
  'bible_study',
  'church_history',
  'geez',
  'matthew_andemta',
  'ethiopian_church_history',
  'world_church_history',
  'mysteries',
  'john_andemta_1',
  'john_andemta_2',
];

const ALL_CLASS_KEYS: ClassLevelKey[] = ['kedamay', 'kaelay', 'salsay', 'rabay'];

export function TeacherPortal({
  lang,
  user,
  isAdmin,
  authLoading,
  onGoogleSignIn,
  onSignOut,
  onNavigate,
  teacherProfile,
  teacherAccessRequest,
  teacherSession,
  teacherAccount,
  pendingTeacherAccount,
  onTeacherPhoneAuthSuccess,
  onPendingTeacherAccount,
  onClearPendingTeacherAccount,
  onTeacherPhoneSignOut,
  userDepartmentMemberships,
  teachings,
  events,
  studentDirectory,
  exams,
  examSubmissions,
  studentResults,
  assignments,
  assignmentSubmissions,
  spiritualQuestions,
  teacherAttendance,
  teacherNotifications,
  classTimetables = [],
  absenceRequests = [],
  serviceRosters = [],
  studentDelegates = [],
  classSessionLogs = [],
}: TeacherPortalProps) {
  const curricula = useClassCurricula();
  const selectableSubjectKeys = useMemo(() => {
    const fromCurricula = Array.from(
      new Set(curricula.flatMap((c) => c.subjects.map((s) => s.key)))
    );
    return fromCurricula.length > 0
      ? fromCurricula
      : SUBJECT_SUGGESTIONS.map((s) => s.key);
  }, [curricula]);
  const t = UI_COPY[lang];
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [examsSubTab, setExamsSubTab] = useState<ExamsSubTab>('online_exams');
  const [qaCommsSubTab, setQaCommsSubTab] = useState<QaCommsSubTab>('qa');

  const [classScopeFilter, setClassScopeFilter] = useState<ClassLevelKey>('kedamay');
  const [studyModeFilter, setStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [downloadingReportUid, setDownloadingReportUid] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [uidCopied, setUidCopied] = useState(false);

  // Phone-number Teacher Auth & Registration Form State
  const [phoneAuthTab, setPhoneAuthTab] = useState<'login' | 'register'>('login');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [phoneAuthBusy, setPhoneAuthBusy] = useState(false);
  const [phoneAuthError, setPhoneAuthError] = useState<string | null>(null);
  const [checkedStatusAccount, setCheckedStatusAccount] = useState<TeacherAccount | null>(null);
  const [resubmitMode, setResubmitMode] = useState(false);

  const [regFirstName, setRegFirstName] = useState('');
  const [regFatherName, setRegFatherName] = useState('');
  const [regGrandfatherName, setRegGrandfatherName] = useState('');
  const [regBaptismalName, setRegBaptismalName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regGender, setRegGender] = useState<TeacherGender>('male');
  const [regAge, setRegAge] = useState('24');
  const [regEducationLevel, setRegEducationLevel] = useState('');
  const [regSpecialization, setRegSpecialization] = useState('');
  const [regExperienceYears, setRegExperienceYears] = useState('1');
  const [regPreviousChurch, setRegPreviousChurch] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regClasses, setRegClasses] = useState<ClassLevelKey[]>(['kedamay']);
  const [regSubjects, setRegSubjects] = useState<AnnualSubjectKey[]>(['doctrine']);
  const [regNotes, setRegNotes] = useState('');

  // Own profile editor state for phone-registered teachers
  const [profBaptismal, setProfBaptismal] = useState('');
  const [profEducation, setProfEducation] = useState('');
  const [profSpecialization, setProfSpecialization] = useState('');
  const [profExperience, setProfExperience] = useState('0');
  const [profChurch, setProfChurch] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profNotes, setProfNotes] = useState('');
  const [profCurrPassword, setProfCurrPassword] = useState('');
  const [profNewPassword, setProfNewPassword] = useState('');
  const [profSaving, setProfSaving] = useState(false);

  // Self-service Teacher Access Request Form State (Google users)
  const [reqDisplayName, setReqDisplayName] = useState(user?.displayName || '');
  const [reqBaptismalName, setReqBaptismalName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqSpecialization, setReqSpecialization] = useState('');
  const [reqClasses, setReqClasses] = useState<ClassLevelKey[]>(['kedamay']);
  const [reqSubjects, setReqSubjects] = useState<AnnualSubjectKey[]>(['doctrine']);
  const [reqNote, setReqNote] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState(false);

  useEffect(() => {
    if (user?.displayName) {
      setReqDisplayName((prev) => prev || user.displayName || '');
    }
  }, [user?.displayName]);

  useEffect(() => {
    const src = teacherAccount || teacherSession;
    if (!src) return;
    setProfBaptismal(src.baptismalName || '');
    setProfEducation(src.educationLevel || '');
    setProfSpecialization(src.specialization || '');
    setProfExperience(String(src.experienceYears ?? 0));
    setProfChurch(src.previousServiceChurch || '');
    setProfEmail(src.email || '');
    setProfAddress(src.address || '');
    setProfNotes(src.notes || '');
  }, [teacherAccount, teacherSession]);

  const clearFeedback = useCallback(() => {
    setActionError(null);
    setActionNotice(null);
  }, []);

  const isBootstrapped = Boolean(
    user &&
      user.emailVerified &&
      (isAdmin || (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase())
  );

  const isEducationStaff = useMemo(
    () => userDepartmentMemberships.some((dm) => dm.department === 'education_training'),
    [userDepartmentMemberships]
  );

  const isActiveTeacher = teacherProfile?.status === 'active';
  const isSuspendedTeacher = teacherProfile?.status === 'inactive';

  const hasGoogleTeacherAccess = Boolean(
    user && user.emailVerified && (isBootstrapped || isEducationStaff || isActiveTeacher)
  );
  const isApprovedPhoneTeacher = Boolean(teacherSession?.status === 'approved');
  const hasTeacherAccess = hasGoogleTeacherAccess || isApprovedPhoneTeacher;

  const effectiveUser: User | null = useMemo(() => {
    if (hasGoogleTeacherAccess && user) return user;
    if (isApprovedPhoneTeacher && teacherSession) {
      return {
        uid: teacherSession.uid,
        email: `${teacherSession.uid}@dtkm.local`,
        displayName: teacherSession.fullName || 'የሰንበት ት/ቤት መምህር',
        emailVerified: true,
      } as unknown as User;
    }
    return user;
  }, [hasGoogleTeacherAccess, user, isApprovedPhoneTeacher, teacherSession]);

  const assignedClassList: ClassLevelKey[] = useMemo(() => {
    if (isBootstrapped) return ALL_CLASS_KEYS;
    if (teacherProfile && teacherProfile.assignedClasses.length > 0) {
      return teacherProfile.assignedClasses;
    }
    if (teacherSession && teacherSession.assignedClasses.length > 0) {
      return teacherSession.assignedClasses;
    }
    return ALL_CLASS_KEYS;
  }, [isBootstrapped, teacherProfile, teacherSession]);

  const assignedSubjectList: AnnualSubjectKey[] = useMemo(() => {
    if (teacherProfile && teacherProfile.assignedSubjects.length > 0) {
      return teacherProfile.assignedSubjects;
    }
    if (teacherSession && teacherSession.assignedSubjects.length > 0) {
      return teacherSession.assignedSubjects;
    }
    return [];
  }, [teacherProfile, teacherSession]);

  useEffect(() => {
    if (assignedClassList.length > 0 && !assignedClassList.includes(classScopeFilter)) {
      setClassScopeFilter(assignedClassList[0]);
    }
  }, [assignedClassList, classScopeFilter]);

  const approvedStudentsInRoster = useMemo(() => {
    return studentDirectory.filter((s) => s.status === 'approved');
  }, [studentDirectory]);

  const scopedStudents = useMemo(() => {
    return approvedStudentsInRoster.filter((s) => {
      return normalizeClassLevel(s.classLevel) === classScopeFilter;
    });
  }, [approvedStudentsInRoster, classScopeFilter]);

  const filteredRosterStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (studyModeFilter !== 'all') {
        const mode: StudentStudyMode = s.studyMode === 'distance' ? 'distance' : 'regular';
        if (mode !== studyModeFilter) return false;
      }
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.baptismalName || '').toLowerCase().includes(q) ||
        s.studentUid.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, studentSearch, studyModeFilter]);

  const consecutiveAbsenceAlerts = useMemo(() => {
    const assignedStudents = approvedStudentsInRoster.filter((s) =>
      assignedClassList.includes(normalizeClassLevel(s.classLevel))
    );
    return computeConsecutiveAbsences(teacherAttendance, assignedStudents, {
      minStreak: 2,
    });
  }, [teacherAttendance, approvedStudentsInRoster, assignedClassList]);

  const attendanceByStudentUid = useMemo(() => {
    const map = new Map<string, { present: number; late: number; absent: number; total: number }>();
    for (const rec of teacherAttendance) {
      const prev = map.get(rec.studentUid) || { present: 0, late: 0, absent: 0, total: 0 };
      prev.total += 1;
      if (rec.status === 'present') prev.present += 1;
      else if (rec.status === 'late') prev.late += 1;
      else if (rec.status === 'absent') prev.absent += 1;
      map.set(rec.studentUid, prev);
    }
    return map;
  }, [teacherAttendance]);

  const latestResultByStudentUid = useMemo(() => {
    const map = new Map<string, StudentAnnualResult>();
    for (const res of studentResults) {
      const existing = map.get(res.studentUid);
      if (!existing || res.academicYear > existing.academicYear) {
        map.set(res.studentUid, res);
      }
    }
    return map;
  }, [studentResults]);

  const pendingExamGradingCount = useMemo(
    () => examSubmissions.filter((sub) => sub.status === 'submitted').length,
    [examSubmissions]
  );

  const ungradedAssignmentCount = useMemo(
    () => assignmentSubmissions.filter((sub) => sub.status === 'submitted').length,
    [assignmentSubmissions]
  );

  const pendingGradingTotal = pendingExamGradingCount + ungradedAssignmentCount;

  const pendingQaCount = useMemo(
    () => spiritualQuestions.filter((q) => q.status === 'pending').length,
    [spiritualQuestions]
  );

  const openAssessmentsCount = useMemo(
    () =>
      exams.filter((e) => e.status === 'published').length +
      assignments.filter((a) => a.status === 'open').length,
    [exams, assignments]
  );

  const classBreakdown = useMemo(() => {
    const total = Math.max(1, approvedStudentsInRoster.length);
    return ALL_CLASS_KEYS.map((key) => {
      const count = approvedStudentsInRoster.filter(
        (s) => normalizeClassLevel(s.classLevel) === key
      ).length;
      const pct = Math.round((count / total) * 100);
      return {
        key,
        label: CLASS_LEVEL_LABELS[key],
        count,
        pct,
        isAssigned: assignedClassList.includes(key),
      };
    });
  }, [approvedStudentsInRoster, assignedClassList]);

  const teacherDisplayName =
    teacherProfile?.displayName ||
    teacherSession?.fullName ||
    user?.displayName ||
    (isBootstrapped ? 'ዋና አስተዳዳሪ (መምህር)' : 'የሰንበት ት/ቤት መምህር');

  const teacherBaptismalName =
    teacherProfile?.baptismalName || teacherSession?.baptismalName || '';

  const teacherSpecialization =
    teacherProfile?.specialization || teacherSession?.specialization || '';

  const handleCombinedSignOut = async () => {
    onTeacherPhoneSignOut();
    if (user) {
      await onSignOut();
    }
  };

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setUidCopied(true);
      setTimeout(() => setUidCopied(false), 2000);
    } catch {
      setUidCopied(false);
    }
  };

  const toggleReqClass = (cls: ClassLevelKey) => {
    setReqClasses((prev) =>
      prev.includes(cls)
        ? prev.length > 1
          ? prev.filter((c) => c !== cls)
          : prev
        : [...prev, cls]
    );
  };

  const toggleReqSubject = (subj: AnnualSubjectKey) => {
    setReqSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const toggleRegClass = (cls: ClassLevelKey) => {
    setRegClasses((prev) =>
      prev.includes(cls)
        ? prev.length > 1
          ? prev.filter((c) => c !== cls)
          : prev
        : [...prev, cls]
    );
  };

  const toggleRegSubject = (subj: AnnualSubjectKey) => {
    setRegSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneAuthError(null);
    setPhoneAuthBusy(true);
    try {
      const account = await loginTeacherWithPhone(loginPhone, loginPassword);
      if (account.status === 'approved') {
        setCheckedStatusAccount(null);
        onTeacherPhoneAuthSuccess(toTeacherSession(account));
      } else if (account.status === 'pending') {
        setCheckedStatusAccount(account);
        onPendingTeacherAccount(account);
      } else {
        setCheckedStatusAccount(account);
        if (account.status === 'rejected') {
          setRegFirstName(account.firstName);
          setRegFatherName(account.fatherName);
          setRegGrandfatherName(account.grandfatherName);
          setRegBaptismalName(account.baptismalName);
          setRegPhone(account.phone);
          setRegGender(account.gender);
          setRegAge(String(account.age));
          setRegEducationLevel(account.educationLevel);
          setRegSpecialization(account.specialization);
          setRegExperienceYears(String(account.experienceYears));
          setRegPreviousChurch(account.previousServiceChurch);
          setRegEmail(account.email);
          setRegAddress(account.address);
          setRegClasses(account.assignedClasses);
          setRegSubjects(account.assignedSubjects);
          setRegNotes(account.notes);
        }
      }
    } catch (err) {
      setPhoneAuthError(err instanceof Error ? err.message : 'መግባት አልተቻለም።');
    } finally {
      setPhoneAuthBusy(false);
    }
  };

  const handlePhoneRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneAuthError(null);

    if (regPassword.trim().length < 4) {
      setPhoneAuthError('የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setPhoneAuthError('የይለፍ ቃል እና ማረጋገጫው አልተመሳሰሉም።');
      return;
    }

    setPhoneAuthBusy(true);
    try {
      const created = await registerTeacherAccount({
        phone: regPhone,
        password: regPassword,
        firstName: regFirstName,
        fatherName: regFatherName,
        grandfatherName: regGrandfatherName,
        baptismalName: regBaptismalName,
        gender: regGender,
        age: Number(regAge),
        educationLevel: regEducationLevel,
        specialization: regSpecialization,
        experienceYears: Number(regExperienceYears || 0),
        previousServiceChurch: regPreviousChurch,
        email: regEmail,
        address: regAddress,
        assignedClasses: regClasses,
        assignedSubjects: regSubjects,
        notes: regNotes,
      });
      setCheckedStatusAccount(created);
      setLoginPhone(regPhone);
      setLoginPassword(regPassword);
      onPendingTeacherAccount(created);
    } catch (err) {
      setPhoneAuthError(err instanceof Error ? err.message : 'ምዝገባው አልተሳካም።');
    } finally {
      setPhoneAuthBusy(false);
    }
  };

  const handleResubmitRejected = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneAuthError(null);
    setPhoneAuthBusy(true);
    try {
      const updated = await resubmitRejectedTeacherAccount(loginPhone, loginPassword, {
        firstName: regFirstName,
        fatherName: regFatherName,
        grandfatherName: regGrandfatherName,
        baptismalName: regBaptismalName,
        gender: regGender,
        age: Number(regAge),
        educationLevel: regEducationLevel,
        specialization: regSpecialization,
        experienceYears: Number(regExperienceYears || 0),
        previousServiceChurch: regPreviousChurch,
        email: regEmail,
        address: regAddress,
        assignedClasses: regClasses,
        assignedSubjects: regSubjects,
        notes: regNotes,
      });
      setResubmitMode(false);
      setCheckedStatusAccount(updated);
      onPendingTeacherAccount(updated);
    } catch (err) {
      setPhoneAuthError(err instanceof Error ? err.message : 'መረጃውን በድጋሚ መላክ አልተቻለም።');
    } finally {
      setPhoneAuthBusy(false);
    }
  };

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherSession) return;
    clearFeedback();
    setProfSaving(true);
    try {
      const updated = await updateTeacherOwnProfile(teacherSession.uid, {
        baptismalName: profBaptismal,
        educationLevel: profEducation,
        specialization: profSpecialization,
        experienceYears: Number(profExperience || 0),
        previousServiceChurch: profChurch,
        email: profEmail,
        address: profAddress,
        notes: profNotes,
        currentPassword: profCurrPassword || undefined,
        newPassword: profNewPassword || undefined,
      });
      onTeacherPhoneAuthSuccess(toTeacherSession(updated));
      setProfCurrPassword('');
      setProfNewPassword('');
      setActionNotice('የመምህር መረጃዎ በተሳካ ሁኔታ ተሻሽሏል።');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'መረጃውን ማሻሻል አልተቻለም።');
    } finally {
      setProfSaving(false);
    }
  };

  const handleSubmitAccessRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;
    setReqError(null);
    setReqSubmitting(true);
    try {
      await submitTeacherAccessRequest({
        uid: user.uid,
        email: user.email,
        displayName: reqDisplayName || user.displayName || user.email.split('@')[0],
        baptismalName: reqBaptismalName,
        phone: reqPhone,
        specialization: reqSpecialization,
        assignedClasses: reqClasses,
        assignedSubjects: reqSubjects,
        note: reqNote,
      });
      setReqSuccess(true);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'ጥያቄውን መላክ አልተቻለም።');
    } finally {
      setReqSubmitting(false);
    }
  };

  if (authLoading && !isApprovedPhoneTeacher) {
    return (
      <div className="min-h-screen brana-desk flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-5" tickCount={3}>
          <div className="flex-1 brana-page p-6 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 text-center bg-white space-y-2">
              <p className="text-xs font-bold text-[#8B1E1E]">የመምህራን መድረክ</p>
              <p className="text-sm text-[#4A3E31]">የመምህራን መድረክ በመጫን ላይ ነው...</p>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  if (!user && !isApprovedPhoneTeacher) {
    const displayedStatusAccount = checkedStatusAccount || pendingTeacherAccount;
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-2xl w-full" spineClassName="w-4 sm:w-6" tickCount={5}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-5 sm:p-7 bg-white space-y-5 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs font-medium text-[#5C4E3D] hover:text-[#143A6B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.admin.backToSite}</span>
                </button>
                <span className="text-xs font-semibold text-[#8B1E1E] truncate">
                  {t.brandShort}
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  የሰንበት ት/ቤት የመምህራን አገልግሎት
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#143A6B] font-editorial flex items-center gap-2">
                  <span>የመምህራን መድረክ መግቢያ እና ምዝገባ</span>
                  <EthiopianCrossMark className="w-5 h-5 shrink-0" />
                </h1>
                <ManuscriptFiligreeDivider compact className="max-w-xs" />
                <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                  መምህራን በራሳቸው ስልክ ቁጥር እና የይለፍ ቃል በመመዝገብ (ወይም በGoogle መለያ) ወደ መድረኩ በመግባት
                  ተማሪዎችን መከታተል፣ ተገኝነት መመዝገብ፣ ትምህርቶችንና ፈተናዎችን ማዘጋጀት ይችላሉ።
                </p>
              </div>

              {displayedStatusAccount && !resubmitMode ? (
                <div className="space-y-4">
                  {displayedStatusAccount.status === 'pending' && (
                    <div className="border border-amber-300 bg-amber-50/80 rounded-lg p-5 space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
                        <Clock className="w-5 h-5 shrink-0" />
                        <span>የመምህርነት ምዝገባዎ ተልኳል — የዋና አስተዳዳሪ ማጽደቂያ በመጠበቅ ላይ ነው</span>
                      </div>
                      <p className="text-xs text-[#4A3E31] leading-relaxed">
                        ዋናው አስተዳዳሪ መረጃዎን ተመልክቶ ሲያጸድቀው ይህ ገጽ በራሱ የመምህራን መድረኩን ይከፍትልዎታል።
                      </p>
                      <div className="bg-white border border-amber-200 rounded-md p-3.5 text-xs space-y-1 text-[#4A3E31]">
                        <p>
                          <strong>ሙሉ ስም፦</strong> {displayedStatusAccount.fullName}{' '}
                          {displayedStatusAccount.baptismalName
                            ? `(${displayedStatusAccount.baptismalName})`
                            : ''}
                        </p>
                        <p>
                          <strong>ስልክ ቁጥር፦</strong>{' '}
                          <span className="font-mono">{displayedStatusAccount.phone}</span>
                        </p>
                        <p>
                          <strong>የአገልግሎት መስክ፦</strong> {displayedStatusAccount.specialization}
                        </p>
                        <p>
                          <strong>የተጠየቁ ክፍሎች፦</strong>{' '}
                          {displayedStatusAccount.assignedClasses
                            .map((c) => CLASS_LEVEL_LABELS[c])
                            .join('፣ ')}
                        </p>
                      </div>
                    </div>
                  )}

                  {displayedStatusAccount.status === 'rejected' && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] rounded-lg p-5 space-y-3">
                      <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-sm">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>የመምህርነት ምዝገባዎ ተመላሽ ተደርጓል</span>
                      </div>
                      {displayedStatusAccount.rejectionReason && (
                        <p className="text-xs text-[#4A3E31] bg-white border border-[#8B1E1E]/20 rounded p-2.5">
                          <strong>ምክንያት፦</strong> {displayedStatusAccount.rejectionReason}
                        </p>
                      )}
                      {loginPassword && (
                        <button
                          type="button"
                          onClick={() => setResubmitMode(true)}
                          className="px-4 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] cursor-pointer"
                        >
                          መረጃዬን አስተካክዬ በድጋሚ ላክ
                        </button>
                      )}
                    </div>
                  )}

                  {displayedStatusAccount.status === 'inactive' && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] rounded-lg p-5 space-y-2">
                      <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-sm">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>የመምህርነት መለያዎ በጊዜያዊነት ታግዷል</span>
                      </div>
                      <p className="text-xs text-[#4A3E31]">
                        መዳረሻዎን እንደገና ለማስከፈት እባክዎ የሰንበት ት/ቤቱን ዋና አስተዳዳሪ ያነጋግሩ።
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setCheckedStatusAccount(null);
                      setResubmitMode(false);
                      onClearPendingTeacherAccount();
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] cursor-pointer"
                  >
                    ወደ መግቢያ / ሌላ ስልክ ቁጥር ተመለስ
                  </button>
                </div>
              ) : (
                <>
                  {!resubmitMode && (
                    <div className="grid grid-cols-2 gap-2 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneAuthError(null);
                          setPhoneAuthTab('login');
                        }}
                        className={`py-2 px-3 text-xs sm:text-sm font-bold rounded-md transition-colors cursor-pointer ${
                          phoneAuthTab === 'login'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        በስልክ ቁጥር ግባ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneAuthError(null);
                          setPhoneAuthTab('register');
                        }}
                        className={`py-2 px-3 text-xs sm:text-sm font-bold rounded-md transition-colors cursor-pointer ${
                          phoneAuthTab === 'register'
                            ? 'bg-[#8B1E1E] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        አዲስ መምህር ምዝገባ
                      </button>
                    </div>
                  )}

                  {phoneAuthError && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg px-3.5 py-2.5 text-xs">
                      {phoneAuthError}
                    </div>
                  )}

                  {phoneAuthTab === 'login' && !resubmitMode && (
                    <div className="space-y-3.5">
                      <form onSubmit={handlePhoneLogin} className="space-y-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የስልክ ቁጥር *
                          </label>
                          <input
                            type="tel"
                            required
                            value={loginPhone}
                            onChange={(e) => setLoginPhone(e.target.value)}
                            placeholder="0911223344"
                            className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የይለፍ ቃል *
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type={showLoginPassword ? 'text' : 'password'}
                              required
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="••••••••"
                              className="flex-1 px-3 py-2.5 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowLoginPassword((prev) => !prev)}
                              className="px-3 py-2.5 text-xs font-semibold bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer"
                            >
                              {showLoginPassword ? 'ደብቅ' : 'አሳይ'}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={phoneAuthBusy}
                          className="w-full px-5 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {phoneAuthBusy ? 'በማረጋገጥ ላይ...' : 'ወደ መምህራን መድረክ ግባ'}
                        </button>
                      </form>

                      <PinResetRequestBox accountRole="teacher" defaultPhone={loginPhone} />
                    </div>
                  )}

                  {(phoneAuthTab === 'register' || resubmitMode) && (
                    <form
                      onSubmit={resubmitMode ? handleResubmitRejected : handlePhoneRegister}
                      className="space-y-4"
                    >
                      {resubmitMode && (
                        <div className="flex items-center justify-between bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg px-3 py-2 text-xs">
                          <span className="font-semibold text-[#143A6B]">
                            የተመላሽ መምህር መረጃ ማስተካከያ
                          </span>
                          <button
                            type="button"
                            onClick={() => setResubmitMode(false)}
                            className="text-[#8B1E1E] font-semibold hover:underline cursor-pointer"
                          >
                            ተመለስ
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ስም *
                          </label>
                          <input
                            type="text"
                            required
                            value={regFirstName}
                            onChange={(e) => setRegFirstName(e.target.value)}
                            placeholder="ዮሐንስ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የአባት ስም *
                          </label>
                          <input
                            type="text"
                            required
                            value={regFatherName}
                            onChange={(e) => setRegFatherName(e.target.value)}
                            placeholder="ተስፋዬ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የአያት ስም
                          </label>
                          <input
                            type="text"
                            value={regGrandfatherName}
                            onChange={(e) => setRegGrandfatherName(e.target.value)}
                            placeholder="በላይ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የክርስትና ስም
                          </label>
                          <input
                            type="text"
                            value={regBaptismalName}
                            onChange={(e) => setRegBaptismalName(e.target.value)}
                            placeholder="ገብረ ሚካኤል"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        {!resubmitMode && (
                          <div>
                            <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                              ስልክ ቁጥር *
                            </label>
                            <input
                              type="tel"
                              required
                              value={regPhone}
                              onChange={(e) => setRegPhone(e.target.value)}
                              placeholder="0911223344"
                              className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                            />
                          </div>
                        )}
                      </div>

                      {!resubmitMode && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                              የይለፍ ቃል (ቢያንስ 4 ፊደል/ቁጥር) *
                            </label>
                            <input
                              type="password"
                              required
                              minLength={4}
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="••••••"
                              className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                              የይለፍ ቃል ማረጋገጫ *
                            </label>
                            <input
                              type="password"
                              required
                              minLength={4}
                              value={regConfirmPassword}
                              onChange={(e) => setRegConfirmPassword(e.target.value)}
                              placeholder="••••••"
                              className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ጾታ *
                          </label>
                          <select
                            value={regGender}
                            onChange={(e) => setRegGender(e.target.value as TeacherGender)}
                            className="w-full px-2.5 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          >
                            <option value="male">ወንድ</option>
                            <option value="female">ሴት</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ዕድሜ *
                          </label>
                          <input
                            type="number"
                            min={15}
                            max={100}
                            required
                            value={regAge}
                            onChange={(e) => setRegAge(e.target.value)}
                            className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የትምህርት ደረጃ
                          </label>
                          <input
                            type="text"
                            value={regEducationLevel}
                            onChange={(e) => setRegEducationLevel(e.target.value)}
                            placeholder="ዲግሪ / ዲፕሎማ / መሪጌታ"
                            className="w-full px-2.5 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የማስተማር ልምድ (ዓመት)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={80}
                            value={regExperienceYears}
                            onChange={(e) => setRegExperienceYears(e.target.value)}
                            className="w-full px-2.5 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የትምህርት / የአገልግሎት መስክ *
                          </label>
                          <input
                            type="text"
                            required
                            value={regSpecialization}
                            onChange={(e) => setRegSpecialization(e.target.value)}
                            placeholder="ለምሳሌ፡ ነገረ ሃይማኖት እና ግእዝ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ቀድመው ያገለገሉበት ሰንበት ት/ቤት (ካለ)
                          </label>
                          <input
                            type="text"
                            value={regPreviousChurch}
                            onChange={(e) => setRegPreviousChurch(e.target.value)}
                            placeholder="የቤተ ክርስቲያን / ሰንበት ት/ቤት ስም"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ኢሜይል (አማራጭ)
                          </label>
                          <input
                            type="email"
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="teacher@example.com"
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            መኖሪያ አድራሻ / ሰፈር (አማራጭ)
                          </label>
                          <input
                            type="text"
                            value={regAddress}
                            onChange={(e) => setRegAddress(e.target.value)}
                            placeholder="ደብረ ታቦር / ቀበሌ..."
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1.5">
                          የሚያስተምሯቸው ክፍሎች (ቢያንስ 1 ይምረጡ) *
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {OFFICIAL_CLASS_CURRICULA.map((c) => {
                            const checked = regClasses.includes(c.key);
                            return (
                              <label
                                key={c.key}
                                className={`flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg border cursor-pointer ${
                                  checked
                                    ? 'bg-[#143A6B]/10 border-[#143A6B] text-[#143A6B] font-semibold'
                                    : 'bg-[#FAF7F0] border-[#DFCFAF] text-[#52473A]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRegClass(c.key)}
                                  className="accent-[#143A6B]"
                                />
                                <span className="truncate">{c.labelAm}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1.5">
                          የሚያስተምሯቸው የትምህርት ዓይነቶች
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {Array.from(new Set([...selectableSubjectKeys, ...regSubjects])).map((subj) => {
                            const checked = regSubjects.includes(subj);
                            return (
                              <label
                                key={subj}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-md border cursor-pointer ${
                                  checked
                                    ? 'bg-[#FBF4E2] border-[#C9973E] text-[#1A1612] font-semibold'
                                    : 'bg-white border-[#DFCFAF] text-[#52473A]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRegSubject(subj)}
                                  className="accent-[#143A6B]"
                                />
                                <span className="truncate">{getSubjectLabel(subj)}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ስለ አገልግሎትዎ ተጨማሪ መረጃ (አማራጭ)
                        </label>
                        <textarea
                          rows={2}
                          value={regNotes}
                          onChange={(e) => setRegNotes(e.target.value)}
                          placeholder="ተጨማሪ ማብራሪያ ወይም አገልግሎት ታሪክ..."
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={phoneAuthBusy}
                        className="w-full px-5 py-2.5 text-sm font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#731818] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {phoneAuthBusy
                            ? 'በመመዝገብ ላይ...'
                            : resubmitMode
                            ? 'መረጃዬን በድጋሚ ላክ'
                            : 'የመምህርነት ምዝገባ ላክ'}
                        </span>
                      </button>
                    </form>
                  )}

                  <div className="pt-3 border-t border-[#DFCFAF] space-y-2.5">
                    <p className="text-[11px] text-center text-[#706252]">
                      ወይም በGoogle መለያ ለተመደቡ መምህራን እና አስተዳዳሪዎች
                    </p>
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="w-full px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#FAF7F0] border border-[#DFCFAF] text-[#143A6B] rounded-lg hover:bg-[#F3E7C9] transition-colors cursor-pointer"
                    >
                      በGoogle መለያ (Teacher Sign-In) ግባ
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  if (user && !user.emailVerified && !isApprovedPhoneTeacher) {
    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-lg w-full" spineClassName="w-4 sm:w-6" tickCount={4}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 bg-white space-y-4 shadow-sm">
              <h1 className="text-xl font-bold text-[#8B1E1E]">የኢሜይል ማረጋገጫ ያስፈልጋል</h1>
              <p className="text-sm text-[#4A3E31]">
                ወደ የመምህራን መድረክ ለመግባት የGoogle ኢሜይል አድራሻዎ ({user.email}) የተረጋገጠ መሆን አለበት።
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg cursor-pointer"
                >
                  ወደ ዋና ገጽ ተመለስ
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg cursor-pointer"
                >
                  ውጣ
                </button>
              </div>
            </div>
          </div>
        </BranaBookFrame>
      </div>
    );
  }

  if (user && !hasTeacherAccess) {
    const isPending = teacherAccessRequest?.status === 'pending' || reqSuccess;
    const isRejected = teacherAccessRequest?.status === 'rejected' && !reqSuccess;

    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-2xl w-full" spineClassName="w-4 sm:w-6" tickCount={5}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-5 sm:p-7 bg-white space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs font-medium text-[#5C4E3D] hover:text-[#143A6B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.admin.backToSite}</span>
                </button>
                <span className="text-xs font-bold text-[#8B1E1E]">የመምህራን መድረክ ፍቃድ</span>
              </div>

              {/* Account Identity Card */}
              <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold text-[#1A1612] truncate">{user.email}</p>
                  <p className="font-mono text-[#52473A] break-all">UID: {user.uid}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="px-3 py-1.5 bg-white border border-[#DFCFAF] rounded-md text-[#143A6B] font-semibold inline-flex items-center gap-1.5 hover:bg-[#F3E7C9] cursor-pointer"
                >
                  {uidCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>UID ተቀድቷል</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>UID ቅዳ</span>
                    </>
                  )}
                </button>
              </div>

              {isSuspendedTeacher ? (
                <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] rounded-lg p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-sm">
                    <ShieldAlert className="w-4 h-4" />
                    <span>የመምህርነት መዳረሻዎ በጊዜያዊነት ታግዷል</span>
                  </div>
                  <p className="text-xs text-[#4A3E31] leading-relaxed">
                    የመምህር መለያዎ በዋናው አስተዳዳሪ በጊዜያዊነት እንዲቆም ተደርጓል። መዳረሻዎን እንደገና ለማስከፈት እባክዎ
                    የሰንበት ት/ቤቱን ዋና አስተዳዳሪ ያነጋግሩ።
                  </p>
                </div>
              ) : isPending ? (
                <div className="border border-amber-300 bg-amber-50/70 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
                    <Clock className="w-5 h-5" />
                    <span>የመምህርነት መዳረሻ ጥያቄዎ ተልኳል — ማጽደቂያ በመጠበቅ ላይ ነው</span>
                  </div>
                  <p className="text-xs text-[#4A3E31] leading-relaxed">
                    ዋናው አስተዳዳሪ ጥያቄዎን ተመልክቶ ሲያጸድቀው የመምህራን መድረኩ ወዲያውኑ ይከፈትልዎታል።
                  </p>
                  {teacherAccessRequest && (
                    <div className="bg-white border border-amber-200 rounded-md p-3 text-xs space-y-1 text-[#4A3E31]">
                      <p>
                        <strong>ስም፦</strong> {teacherAccessRequest.displayName}
                      </p>
                      <p>
                        <strong>የተጠየቁ ክፍሎች፦</strong>{' '}
                        {teacherAccessRequest.assignedClasses
                          .map((c) => CLASS_LEVEL_LABELS[c])
                          .join('፣ ')}
                      </p>
                      {teacherAccessRequest.assignedSubjects.length > 0 && (
                        <p>
                          <strong>የትምህርት ዓይነቶች፦</strong>{' '}
                          {teacherAccessRequest.assignedSubjects
                            .map((s) => getSubjectLabel(s))
                            .join('፣ ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitAccessRequest} className="space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#143A6B] font-editorial">
                      የመምህርነት መዳረሻ መጠየቂያ ቅጽ
                    </h2>
                    <p className="text-xs text-[#52473A]">
                      የሰንበት ት/ቤት መምህር ከሆኑ መረጃዎን ሞልተው ይላኩ፤ ዋናው አስተዳዳሪ ሲያጸድቅዎት መድረኩ
                      ይከፈትልዎታል።
                    </p>
                  </div>

                  {isRejected && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md px-3.5 py-2.5 text-xs">
                      የቀድሞ ጥያቄዎ ውድቅ ተደርጓል። መረጃዎን አስተካክለው እንደገና መላክ ይችላሉ።
                    </div>
                  )}
                  {reqError && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md px-3.5 py-2.5 text-xs">
                      {reqError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                        ሙሉ ስም *
                      </label>
                      <input
                        type="text"
                        required
                        value={reqDisplayName}
                        onChange={(e) => setReqDisplayName(e.target.value)}
                        placeholder="ለምሳሌ፡ መ/ር አበበ ከበደ"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                        የክርስትና ስም
                      </label>
                      <input
                        type="text"
                        value={reqBaptismalName}
                        onChange={(e) => setReqBaptismalName(e.target.value)}
                        placeholder="ለምሳሌ፡ ወልደ ሚካኤል"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                        ስልክ ቁጥር
                      </label>
                      <input
                        type="tel"
                        value={reqPhone}
                        onChange={(e) => setReqPhone(e.target.value)}
                        placeholder="09..."
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                        የአገልግሎት / የትምህርት መስክ
                      </label>
                      <input
                        type="text"
                        value={reqSpecialization}
                        onChange={(e) => setReqSpecialization(e.target.value)}
                        placeholder="ለምሳሌ፡ ነገረ ሃይማኖት እና ግእዝ"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1A1612] mb-1.5">
                      የሚያስተምሯቸው ክፍሎች *
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {OFFICIAL_CLASS_CURRICULA.map((c) => {
                        const checked = reqClasses.includes(c.key);
                        return (
                          <label
                            key={c.key}
                            className={`flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg border cursor-pointer ${
                              checked
                                ? 'bg-[#143A6B]/10 border-[#143A6B] text-[#143A6B] font-semibold'
                                : 'bg-[#FAF7F0] border-[#DFCFAF] text-[#52473A]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleReqClass(c.key)}
                              className="accent-[#143A6B]"
                            />
                            <span className="truncate">{c.labelAm}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1A1612] mb-1.5">
                      የሚያስተምሯቸው የትምህርት ዓይነቶች
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {Array.from(new Set([...selectableSubjectKeys, ...reqSubjects])).map((subj) => {
                        const checked = reqSubjects.includes(subj);
                        return (
                          <label
                            key={subj}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-md border cursor-pointer ${
                              checked
                                ? 'bg-[#FBF4E2] border-[#C9973E] text-[#1A1612] font-semibold'
                                : 'bg-white border-[#DFCFAF] text-[#52473A]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleReqSubject(subj)}
                              className="accent-[#143A6B]"
                            />
                            <span className="truncate">{getSubjectLabel(subj)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                      ለዋና አስተዳዳሪው መልእክት (አማራጭ)
                    </label>
                    <textarea
                      rows={2}
                      value={reqNote}
                      onChange={(e) => setReqNote(e.target.value)}
                      placeholder="ተጨማሪ ማብራሪያ ካለ እዚህ ይጻፉ..."
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={reqSubmitting}
                    className="w-full px-5 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{reqSubmitting ? 'በመላክ ላይ...' : 'የመምህርነት መዳረሻ ጥያቄ ላክ'}</span>
                  </button>
                </form>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DFCFAF]">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#FAF7F0] cursor-pointer"
                >
                  ወደ ዋና ገጽ ተመለስ
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] cursor-pointer"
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

  const navItems: {
    id: TeacherTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'overview',
      label: 'አጠቃላይ ዕይታ',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'students',
      label: 'የክፍል ተማሪዎች',
      icon: <Users className="w-4 h-4" />,
      count: scopedStudents.length,
    },
    {
      id: 'attendance',
      label: 'ተገኝነት መዝጋቢ',
      icon: <ClipboardCheck className="w-4 h-4" />,
      count: teacherAttendance.length,
    },
    {
      id: 'timetable',
      label: 'ሳምንታዊ ሰዓት',
      icon: <Calendar className="w-4 h-4" />,
      count: classTimetables.length,
    },
    {
      id: 'lessons',
      label: 'መንፈሳዊ ትምህርቶች',
      icon: <BookOpen className="w-4 h-4" />,
      count: teachings.length,
    },
    {
      id: 'exams',
      label: 'ፈተና፣ ሥራ እና ውጤት',
      icon: <GraduationCap className="w-4 h-4" />,
      count: exams.length + assignments.length,
    },
    {
      id: 'qa_comms',
      label: 'ጥያቄና መልስ እና መልእክት',
      icon: <MessageCircleQuestion className="w-4 h-4" />,
      count: pendingQaCount,
    },
    ...(isApprovedPhoneTeacher
      ? [
          {
            id: 'profile' as TeacherTab,
            label: 'የግል መረጃዬ',
            icon: <UserCheck className="w-4 h-4" />,
          },
        ]
      : []),
  ];

  const activeNav = navItems.find((item) => item.id === activeTab);

  const selectTab = (tab: TeacherTab) => {
    clearFeedback();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#F5F1E8] admin-shell text-[#1A1612] flex flex-col">
      <div aria-hidden="true" className="hareg-band shrink-0 print:hidden" />

      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        {/* Teacher Left Navigation Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 bg-[#FAF7F0] border-b lg:border-b-0 lg:border-r border-[#DFCFAF] flex flex-col print:hidden">
          <div className="px-4 h-16 bg-[#143A6B] text-white flex items-center gap-3 border-b border-[#0E2B52]">
            <span className="w-9 h-9 rounded-lg bg-[#FAF7F0] border border-[#C9973E]/80 flex items-center justify-center shrink-0">
              <EthiopianCrossMark className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold font-editorial truncate leading-tight">
                {t.brandShort}
              </p>
              <p className="text-[11px] text-amber-200/95 truncate mt-0.5">
                የመምህራን መድረክ (Teacher Portal)
              </p>
            </div>
          </div>

          <div className="p-3 border-b border-[#DFCFAF] bg-[#FBF4E2]/70 hidden lg:block space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#143A6B]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{teacherDisplayName}</span>
            </div>
            {teacherSpecialization && (
              <p className="text-[11px] text-[#52473A] truncate">{teacherSpecialization}</p>
            )}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {assignedClassList.map((cls) => (
                <span
                  key={cls}
                  className="px-1.5 py-0.5 text-[10px] font-semibold bg-white border border-[#DFCFAF] rounded text-[#143A6B]"
                >
                  {CLASS_LEVEL_LABELS[cls].split(' ')[0]}
                </span>
              ))}
            </div>
          </div>

          <nav
            aria-label="Teacher Workspace Navigation"
            className="p-2.5 lg:p-3 flex lg:flex-col gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
          </nav>

          <div className="mt-auto p-3.5 border-t border-[#DFCFAF] hidden lg:block space-y-2 bg-[#F4EFE4]/70">
            <div className="text-xs text-[#52473A] truncate px-1 font-mono">
              {user?.email || teacherSession?.phone}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex-1 px-3 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.admin.backToSite}</span>
              </button>
              <button
                type="button"
                onClick={handleCombinedSignOut}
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
          <header className="admin-topbar sticky top-0 z-30 h-14 sm:h-16 bg-white/95 backdrop-blur-sm border-b border-[#DFCFAF] px-4 sm:px-8 flex items-center justify-between gap-4 print:hidden">
            <div className="text-sm text-[#52473A] truncate flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectTab('overview')}
                className="text-[#706252] hover:text-[#143A6B] font-medium cursor-pointer"
              >
                የመምህራን መድረክ
              </button>
              <span className="text-[#B8A27A]">/</span>
              <span className="font-bold text-[#143A6B] truncate">{activeNav?.label}</span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isBootstrapped && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#DFCFAF] text-[#143A6B] rounded-lg hover:bg-[#F3E7C9] cursor-pointer"
                >
                  ወደ ዋና አስተዳደር →
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="lg:hidden px-3 py-1.5 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] cursor-pointer"
              >
                {t.admin.backToSite}
              </button>
              <button
                type="button"
                onClick={handleCombinedSignOut}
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

              {/* 1. TEACHER OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Teacher Identity & Assigned Scope Banner */}
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#8B1E1E]">እንኳን በደህና መጡ</p>
                      <h1 className="text-lg sm:text-xl font-bold text-[#143A6B] font-editorial">
                        {teacherDisplayName}
                        {teacherBaptismalName ? ` (${teacherBaptismalName})` : ''}
                      </h1>
                      <p className="text-xs text-[#52473A]">
                        የተመደቡ ክፍሎች፦{' '}
                        <strong>
                          {assignedClassList.map((c) => CLASS_LEVEL_LABELS[c]).join(' · ')}
                        </strong>
                        {assignedSubjectList.length > 0 && (
                          <>
                            {' '}
                            | የትምህርት መስኮች፦{' '}
                            <strong>
                              {assignedSubjectList.map((s) => getSubjectLabel(s)).join('፣ ')}
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => selectTab('lessons')}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>አዲስ ትምህርት ጻፍ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectTab('attendance')}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#DFCFAF] text-[#143A6B] rounded-lg hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>ተገኝነት መዝግብ</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Teaching KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      type="button"
                      onClick={() => selectTab('students')}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#143A6B] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">የክፍል ተማሪዎች</p>
                        <Users className="w-4 h-4 text-[#143A6B]" />
                      </div>
                      <p className="text-2xl font-bold tabular-nums font-mono text-[#143A6B] mt-1.5">
                        {scopedStudents.length.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 tabular-nums">
                        ከጠቅላላ {approvedStudentsInRoster.length} የጸደቁ ተማሪዎች
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamsSubTab('online_exams');
                        selectTab('exams');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-emerald-700 rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">ክፍት ፈተና እና የቤት ሥራ</p>
                        <BookOpenCheck className="w-4 h-4 text-emerald-700" />
                      </div>
                      <p className="text-2xl font-bold tabular-nums font-mono text-emerald-700 mt-1.5">
                        {openAssessmentsCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 font-mono tabular-nums">
                        {exams.length} ፈተናዎች · {assignments.length} የቤት ሥራዎች
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExamsSubTab(
                          pendingExamGradingCount >= ungradedAssignmentCount
                            ? 'online_exams'
                            : 'assignments'
                        );
                        selectTab('exams');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#C9973E] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">እርማት የሚጠብቁ ሥራዎች</p>
                        <GraduationCap className="w-4 h-4 text-[#9A3412]" />
                      </div>
                      <p
                        className={`text-2xl font-bold tabular-nums font-mono mt-1.5 ${
                          pendingGradingTotal > 0 ? 'text-[#8B1E1E]' : 'text-emerald-700'
                        }`}
                      >
                        {pendingGradingTotal.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 tabular-nums">
                        {pendingExamGradingCount} ፈተና · {ungradedAssignmentCount} የቤት ሥራ
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setQaCommsSubTab('qa');
                        selectTab('qa_comms');
                      }}
                      className="bg-white border border-[#DFCFAF] border-t-4 border-t-[#8B1E1E] rounded-xl p-4 sm:p-5 text-left hover:bg-[#FAF7F0] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#52473A]">ያልተመለሱ ጥያቄዎች</p>
                        <MessageCircleQuestion className="w-4 h-4 text-[#8B1E1E]" />
                      </div>
                      <p
                        className={`text-2xl font-bold tabular-nums font-mono mt-1.5 ${
                          pendingQaCount > 0 ? 'text-[#8B1E1E]' : 'text-emerald-700'
                        }`}
                      >
                        {pendingQaCount.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 tabular-nums">
                        ጠቅላላ {spiritualQuestions.length} መንፈሳዊ ጥያቄዎች
                      </p>
                    </button>
                  </div>

                  {/* Quick Actions Strip */}
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                      <EthiopianCrossMark className="w-4 h-4" />
                      <span>ፈጣን የመምህር ተግባራት (Quick Actions)</span>
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <button
                        type="button"
                        onClick={() => selectTab('lessons')}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <BookOpen className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">ትምህርት ጻፍ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => selectTab('attendance')}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <ClipboardCheck className="w-5 h-5 text-emerald-700" />
                        <span className="text-xs font-bold text-[#1A1612]">ተገኝነት መዝግብ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setExamsSubTab('online_exams');
                          selectTab('exams');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#143A6B] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <GraduationCap className="w-5 h-5 text-[#143A6B]" />
                        <span className="text-xs font-bold text-[#1A1612]">ፈተና እና ውጤት</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setQaCommsSubTab('notify');
                          selectTab('qa_comms');
                        }}
                        className="p-3.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg hover:border-[#8B1E1E] hover:bg-[#FBF4E2] transition-colors flex flex-col items-center text-center gap-2 cursor-pointer"
                      >
                        <Bell className="w-5 h-5 text-[#8B1E1E]" />
                        <span className="text-xs font-bold text-[#1A1612]">ለተማሪዎች መልእክት ላክ</span>
                      </button>
                    </div>
                  </div>

                  {/* Class Breakdown & Upcoming Schedule */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="lg:col-span-6 bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col justify-between space-y-4">
                      <div className="flex items-center justify-between border-b border-[#DFCFAF] pb-3">
                        <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#143A6B]" />
                          <span>የተማሪዎች ድልድል በየክፍሉ</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => selectTab('students')}
                          className="text-xs font-semibold text-[#143A6B] hover:underline cursor-pointer"
                        >
                          ሙሉ ዝርዝር →
                        </button>
                      </div>

                      <div className="space-y-3.5">
                        {classBreakdown.map((row) => (
                          <div key={row.key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#1A1612] inline-flex items-center gap-1.5">
                                <span>{row.label}</span>
                                {row.isAssigned && (
                                  <span className="text-[10px] font-bold text-emerald-700">
                                    ✓ የተመደበ
                                  </span>
                                )}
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

                    <div className="lg:col-span-6 bg-white border border-[#DFCFAF] rounded-xl p-5 flex flex-col justify-between space-y-4">
                      <div className="flex items-center justify-between border-b border-[#DFCFAF] pb-3">
                        <h2 className="text-sm font-bold text-[#1A1612] flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-[#143A6B]" />
                          <span>የሚመጡ የት/ቤት መርሐግብራት</span>
                        </h2>
                        <span className="text-xs font-mono tabular-nums text-[#706252]">
                          {events.length} መርሐግብራት
                        </span>
                      </div>

                      {events.length === 0 ? (
                        <p className="text-xs text-[#706252] py-6 text-center">
                          እስካሁን የተመዘገበ መርሐግብር የለም።
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {events.slice(0, 4).map((ev) => (
                            <div
                              key={ev.id}
                              className="p-3 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#143A6B] truncate">
                                  {ev.titleAm || ev.titleEn}
                                </p>
                                <p className="text-[11px] text-[#52473A] truncate">
                                  {ev.locationAm || ev.locationEn}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-[11px] font-mono font-bold text-[#8B1E1E]">
                                  {ev.eventDate}
                                </p>
                                <p className="text-[10px] font-mono text-[#706252]">
                                  {ev.timeLabelAm || ev.timeLabelEn}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. NON-PII CLASS STUDENT ROSTER */}
              {activeTab === 'students' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        የክፍል ተማሪዎች መዝገብ (Non-PII Academic Roster)
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        የተማሪዎችን መንፈሳዊ ስም፣ ክፍል፣ የተገኝነት ሁኔታ እና የዓመቱን ውጤት ይከታተሉ።
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#706252] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="በስም ወይም መለያ ፈልግ..."
                          className="pl-8 pr-3 py-1.5 text-xs bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Class Filter Strip (Single class at a time) + Regular/Distance Filter */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {assignedClassList.map((cls) => {
                        const clsCount = approvedStudentsInRoster.filter(
                          (s) => normalizeClassLevel(s.classLevel) === cls
                        ).length;
                        return (
                          <button
                            key={cls}
                            type="button"
                            onClick={() => setClassScopeFilter(cls)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                              classScopeFilter === cls
                                ? 'bg-[#143A6B] text-white border-[#143A6B]'
                                : 'bg-[#FAF7F0] border-[#DFCFAF] text-[#52473A] hover:text-[#1A1612]'
                            }`}
                          >
                            {CLASS_LEVEL_LABELS[cls]} ({clsCount})
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-1 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-1 self-start">
                      {(
                        [
                          { id: 'all', label: 'ሁሉም' },
                          { id: 'regular', label: 'መደበኛ (ቅዳሜና እሑድ)' },
                          { id: 'distance', label: 'የርቀት (Coming Soon)' },
                        ] as const
                      ).map((modeOpt) => (
                        <button
                          key={modeOpt.id}
                          type="button"
                          onClick={() => setStudyModeFilter(modeOpt.id)}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                            studyModeFilter === modeOpt.id
                              ? 'bg-[#8B1E1E] text-white'
                              : 'text-[#52473A] hover:text-[#1A1612]'
                          }`}
                        >
                          {modeOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredRosterStudents.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-[#DFCFAF] rounded-lg bg-[#FAF7F0] space-y-1.5">
                      <UserCheck className="w-7 h-7 text-[#143A6B]/50 mx-auto" />
                      <p className="text-sm font-semibold text-[#1A1612]">
                        በዚህ ምድብ ውስጥ የጸደቁ ተማሪዎች አልተገኙም።
                      </p>
                      <p className="text-xs text-[#52473A]">
                        አዲስ ተማሪዎች በዋና አስተዳዳሪ ሲጸድቁ እዚህ ዝርዝር ውስጥ በራሳቸው ይታያሉ።
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-[#DFCFAF] rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-[#52473A]">
                          <tr>
                            <th className="py-2.5 px-3 font-bold">ተ.ቁ / መለያ</th>
                            <th className="py-2.5 px-3 font-bold">ሙሉ ስም</th>
                            <th className="py-2.5 px-3 font-bold">የክርስትና ስም</th>
                            <th className="py-2.5 px-3 font-bold">ክፍል</th>
                            <th className="py-2.5 px-3 font-bold">ተገኝነት (ተ/ዘ/ቀ)</th>
                            <th className="py-2.5 px-3 font-bold text-right">የዓመቱ አማካይ</th>
                            <th className="py-2.5 px-3 font-bold text-right">ሪፖርት ካርድ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DFCFAF]/70 bg-white">
                          {filteredRosterStudents.map((stu, idx) => {
                            const cls = normalizeClassLevel(stu.classLevel);
                            const att = attendanceByStudentUid.get(stu.studentUid);
                            const res = latestResultByStudentUid.get(stu.studentUid);
                            return (
                              <tr key={stu.studentUid} className="hover:bg-[#FAF7F0]/60">
                                <td className="py-2.5 px-3 font-mono tabular-nums text-[#706252]">
                                  {idx + 1}. {stu.studentUid.slice(0, 12)}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-[#1A1612]">
                                  {stu.fullName}
                                </td>
                                <td className="py-2.5 px-3 text-[#52473A]">
                                  {stu.baptismalName || '—'}
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#143A6B]/10 text-[#143A6B] rounded">
                                      {CLASS_LEVEL_LABELS[cls].split(' ')[0]}
                                    </span>
                                    {stu.studyMode === 'distance' && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded">
                                        የርቀት (Coming Soon)
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums">
                                  {att ? (
                                    <span>
                                      <span className="text-emerald-700 font-bold">
                                        {att.present}
                                      </span>{' '}
                                      / <span className="text-amber-700">{att.late}</span> /{' '}
                                      <span className="text-[#8B1E1E]">{att.absent}</span>
                                    </span>
                                  ) : (
                                    <span className="text-[#706252]">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                                  {res ? (
                                    <span className="font-bold text-[#143A6B]">
                                      {res.averageOutOf100.toFixed(1)} / 100
                                    </span>
                                  ) : (
                                    <span className="text-[#706252]">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <button
                                    type="button"
                                    disabled={downloadingReportUid === stu.studentUid}
                                    onClick={async () => {
                                      setDownloadingReportUid(stu.studentUid);
                                      try {
                                        const stuAtt = teacherAttendance.filter(
                                          (r) => r.studentUid === stu.studentUid
                                        );
                                        await downloadStudentReportCardPdf({
                                          studentUid: stu.studentUid,
                                          studentName: stu.fullName,
                                          baptismalName: stu.baptismalName,
                                          classLevel: cls,
                                          studyMode: stu.studyMode === 'distance' ? 'distance' : 'regular',
                                          academicYear: res?.academicYear || '2019 ዓ.ም.',
                                          result: res || null,
                                          attendanceRecords: stuAtt,
                                        });
                                      } catch (err) {
                                        setActionError(
                                          err instanceof Error
                                            ? err.message
                                            : 'የPDF ሪፖርት ካርድ ማውረድ አልተቻለም።'
                                        );
                                      } finally {
                                        setDownloadingReportUid(null);
                                      }
                                    }}
                                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>
                                      {downloadingReportUid === stu.studentUid ? '...' : 'PDF ካርድ'}
                                    </span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {effectiveUser && (
                    <div className="pt-4 border-t border-[#DFCFAF]">
                      <StudentDelegatesManager
                        delegates={studentDelegates}
                        studentDirectory={studentDirectory}
                        assignerUid={effectiveUser.uid}
                        assignerName={teacherDisplayName}
                        allowedClasses={assignedClassList}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 3. ATTENDANCE RECORDER */}
              {activeTab === 'attendance' && effectiveUser && (
                <div className="space-y-4">
                  <ConsecutiveAbsenceAlertCard alerts={consecutiveAbsenceAlerts} />
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <DepartmentAttendancePanel
                      dept="education_training"
                      user={effectiveUser}
                      isSuperAdmin={hasGoogleTeacherAccess}
                      studentDirectory={studentDirectory}
                    />
                  </div>
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <StaffAbsenceRequestsPanel
                      requests={absenceRequests}
                      reviewerUid={effectiveUser.uid}
                      reviewerName={teacherDisplayName}
                      staffEmails={
                        effectiveUser.email
                          ? [effectiveUser.email]
                          : [BOOTSTRAPPED_ADMIN_EMAIL]
                      }
                      allowedClasses={assignedClassList}
                      canDelete={hasGoogleTeacherAccess}
                    />
                  </div>
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <ClassSessionLogsPanel
                      logs={classSessionLogs}
                      reviewerUid={effectiveUser.uid}
                      reviewerName={teacherDisplayName}
                      staffEmails={
                        effectiveUser.email
                          ? [effectiveUser.email]
                          : [BOOTSTRAPPED_ADMIN_EMAIL]
                      }
                      allowedClasses={assignedClassList}
                      canDelete={hasGoogleTeacherAccess}
                    />
                  </div>
                </div>
              )}

              {/* 3b. WEEKLY CLASS TIMETABLE & SERVICE ROSTER */}
              {activeTab === 'timetable' && effectiveUser && (
                <div className="space-y-4">
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <ClassTimetableSection
                      entries={classTimetables}
                      canEdit
                      authorUid={effectiveUser.uid}
                      authorName={teacherDisplayName}
                      allowedClasses={assignedClassList}
                      defaultClassLevel={classScopeFilter}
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
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <ServiceRosterSection
                      rosters={serviceRosters}
                      canEdit
                      authorId={effectiveUser.uid}
                      authorName={teacherDisplayName}
                    />
                  </div>
                </div>
              )}

              {/* 4. LESSONS */}
              {activeTab === 'lessons' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="border-b border-[#DFCFAF] pb-4">
                    <h2 className="text-lg font-bold text-[#143A6B]">
                      መንፈሳዊ ትምህርቶች
                    </h2>
                    <p className="text-xs text-[#52473A] mt-0.5">
                      ለተማሪዎች መንፈሳዊ ትምህርቶችን በየክፍሉ ያዘጋጁ እና ያትሙ።
                    </p>
                  </div>

                  {effectiveUser && (
                    <AdminTeachingsSection
                      lang={lang}
                      user={effectiveUser}
                      teachings={teachings}
                      exams={exams}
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

              {/* 5. EXAMS, ASSIGNMENTS & ANNUAL GRADEBOOK */}
              {activeTab === 'exams' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        ፈተናዎች፣ የቃል ሥራዎች እና የዓመቱ ውጤት (/100)
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        ኦንላይን ፈተናዎችን ያዘጋጁ፣ የጽሑፍና የቃል ፈተናዎችን ያርሙ፣ እንዲሁም የዓመቱን 100% ውጤት ይሙሉ።
                      </p>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Exam Sections"
                      className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg self-start"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={examsSubTab === 'online_exams'}
                        onClick={() => {
                          clearFeedback();
                          setExamsSubTab('online_exams');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          examsSubTab === 'online_exams'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5" />
                        <span>ኦንላይን ፈተና እና የዓመቱ ውጤት</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {exams.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={examsSubTab === 'assignments'}
                        onClick={() => {
                          clearFeedback();
                          setExamsSubTab('assignments');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          examsSubTab === 'assignments'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>የቃል ፈተና እና የቤት ሥራ</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {assignments.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="tab"
                        aria-selected={examsSubTab === 'rank_marksheet'}
                        onClick={() => {
                          clearFeedback();
                          setExamsSubTab('rank_marksheet');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          examsSubTab === 'rank_marksheet'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>የክፍል ደረጃ እና ሰንጠረዥ</span>
                      </button>
                    </div>
                  </div>

                  {examsSubTab === 'online_exams' && effectiveUser && (
                    <EducationExamManager
                      user={effectiveUser}
                      isBootstrapped={hasGoogleTeacherAccess}
                      studentDirectory={studentDirectory}
                    />
                  )}

                  {examsSubTab === 'assignments' && effectiveUser && (
                    <AdminAssignmentsSection
                      user={effectiveUser}
                      assignments={assignments}
                      submissions={assignmentSubmissions}
                      studentAccounts={[]}
                      studentDirectory={studentDirectory}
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

                  {examsSubTab === 'rank_marksheet' && (
                    <ClassRankMarksheet
                      results={studentResults}
                      students={studentDirectory}
                      allowedClasses={assignedClassList}
                      preparedBy={teacherDisplayName}
                    />
                  )}
                </div>
              )}

              {/* 6. SPIRITUAL Q&A DESK & STUDENT NOTIFICATIONS */}
              {activeTab === 'qa_comms' && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        መንፈሳዊ ጥያቄና መልስ እና የክፍል መልእክቶች
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        ከተማሪዎች የሚቀርቡ መንፈሳዊ ጥያቄዎችን ይመልሱ እና ለተማሪዎች የመምህር ማሳሰቢያዎችን ይላኩ።
                      </p>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Q&A and Communication Sections"
                      className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg self-start"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={qaCommsSubTab === 'qa'}
                        onClick={() => {
                          clearFeedback();
                          setQaCommsSubTab('qa');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          qaCommsSubTab === 'qa'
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
                        aria-selected={qaCommsSubTab === 'notify'}
                        onClick={() => {
                          clearFeedback();
                          setQaCommsSubTab('notify');
                        }}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          qaCommsSubTab === 'notify'
                            ? 'bg-[#143A6B] text-white shadow-xs'
                            : 'text-[#52473A] hover:text-[#1A1612]'
                        }`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>ለተማሪዎች መልእክት ላክ</span>
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {teacherNotifications.length}
                        </span>
                      </button>
                    </div>
                  </div>

                  {qaCommsSubTab === 'qa' && effectiveUser && (
                    <AdminSpiritualQaSection
                      user={effectiveUser}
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

                  {qaCommsSubTab === 'notify' && effectiveUser && (
                    <StudentNotificationManager
                      senderUid={effectiveUser.uid}
                      senderDepartment="teacher"
                      senderName={teacherDisplayName}
                      notifications={teacherNotifications}
                      heading="ለተማሪዎች የመምህር ማሳሰቢያ መላኪያ"
                      subtitle="የክፍል ትምህርት ማሳሰቢያዎችን፣ የፈተና መመሪያዎችን እና የቤት ሥራ መልእክቶችን ወደ ተማሪዎች ፖርታል ይላኩ።"
                      onNotice={(msg) => {
                        setActionError(null);
                        setActionNotice(msg);
                      }}
                      onError={(msg) => {
                        setActionNotice(null);
                        setActionError(msg || null);
                      }}
                    />
                  )}
                </div>
              )}

              {/* 7. PHONE TEACHER OWN PROFILE & PASSWORD SETTINGS */}
              {activeTab === 'profile' && isApprovedPhoneTeacher && teacherSession && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="border-b border-[#DFCFAF] pb-4">
                    <h2 className="text-lg font-bold text-[#143A6B]">
                      የመምህር የግል መረጃ እና የይለፍ ቃል ማስተካከያ
                    </h2>
                    <p className="text-xs text-[#52473A] mt-0.5">
                      ስልክ ቁጥር፦ <span className="font-mono font-semibold">{teacherSession.phone}</span>{' '}
                      · መለያ፦ <span className="font-mono">{teacherSession.uid}</span>
                    </p>
                  </div>

                  <form onSubmit={handleSaveOwnProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          የክርስትና ስም
                        </label>
                        <input
                          type="text"
                          value={profBaptismal}
                          onChange={(e) => setProfBaptismal(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          የትምህርት / የአገልግሎት መስክ *
                        </label>
                        <input
                          type="text"
                          required
                          value={profSpecialization}
                          onChange={(e) => setProfSpecialization(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          የትምህርት ደረጃ
                        </label>
                        <input
                          type="text"
                          value={profEducation}
                          onChange={(e) => setProfEducation(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          የማስተማር ልምድ (ዓመት)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={80}
                          value={profExperience}
                          onChange={(e) => setProfExperience(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ቀድሞ ያገለገሉበት ሰንበት ት/ቤት
                        </label>
                        <input
                          type="text"
                          value={profChurch}
                          onChange={(e) => setProfChurch(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ኢሜይል
                        </label>
                        <input
                          type="email"
                          value={profEmail}
                          onChange={(e) => setProfEmail(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          አድራሻ
                        </label>
                        <input
                          type="text"
                          value={profAddress}
                          onChange={(e) => setProfAddress(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ተጨማሪ ማስታወሻ
                        </label>
                        <textarea
                          rows={2}
                          value={profNotes}
                          onChange={(e) => setProfNotes(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#DFCFAF] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          የአሁኑ የይለፍ ቃል (መቀየር ሲፈልጉ ብቻ)
                        </label>
                        <input
                          type="password"
                          value={profCurrPassword}
                          onChange={(e) => setProfCurrPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          አዲስ የይለፍ ቃል (ቢያንስ 4 ፊደል/ቁጥር)
                        </label>
                        <input
                          type="password"
                          value={profNewPassword}
                          onChange={(e) => setProfNewPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={profSaving}
                      className="px-5 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {profSaving ? 'በማስቀመጥ ላይ...' : 'ለውጦችን አስቀምጥ'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
