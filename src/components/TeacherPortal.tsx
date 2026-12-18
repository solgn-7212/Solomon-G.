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
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageCircleQuestion,
  MessageSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  normalizeClassLevel,
  useClassCurricula,
} from '../data/educationCurriculum';
import { UI_COPY } from '../data/translations';
import {
  loginTeacherWithCredentials,
  registerTeacherAccount,
  toTeacherSession,
  updateTeacherOwnProfile,
  verifyRegistrationAccessCode,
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
import { computeConsecutiveAbsences, validateAndNormalizeUsername } from '../utils/validation';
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
import { ParentCommentModal } from './ParentCommentModal';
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
  const t = UI_COPY[lang];
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [examsSubTab, setExamsSubTab] = useState<ExamsSubTab>('online_exams');
  const [qaCommsSubTab, setQaCommsSubTab] = useState<QaCommsSubTab>('qa');

  const [classScopeFilter, setClassScopeFilter] = useState<ClassLevelKey>('kedamay');
  const [studyModeFilter, setStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [studentSearch, setStudentSearch] = useState('');
  const [downloadingReportUid, setDownloadingReportUid] = useState<string | null>(null);
  const [commentTargetStudent, setCommentTargetStudent] =
    useState<StudentDirectoryEntry | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [uidCopied, setUidCopied] = useState(false);

  // Dedicated Teacher Access Code & Username/Phone Login State
  const [teacherAuthMode, setTeacherAuthMode] = useState<'login' | 'register'>('login');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [phoneAuthBusy, setPhoneAuthBusy] = useState(false);
  const [phoneAuthError, setPhoneAuthError] = useState<string | null>(null);
  const [loginSuccessBanner, setLoginSuccessBanner] = useState<string | null>(null);
  const [checkedStatusAccount, setCheckedStatusAccount] = useState<TeacherAccount | null>(null);

  // Teacher 2-Step Registration State
  const [regStep, setRegStep] = useState<1 | 2>(1);
  const [regAccessCode, setRegAccessCode] = useState('');
  const [verifyingRegCode, setVerifyingRegCode] = useState(false);
  const [verifiedRegCodeInfo, setVerifiedRegCodeInfo] = useState<{
    codeId: string;
    label: string;
    autoApprove: boolean;
  } | null>(null);
  const [regUsername, setRegUsername] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regGender, setRegGender] = useState<TeacherGender>('male');
  const [regAge, setRegAge] = useState('28');
  const [regBaptismalName, setRegBaptismalName] = useState('');
  const [regSpecialization, setRegSpecialization] = useState('');
  const [regEducationLevel, setRegEducationLevel] = useState('');
  const [regExperienceYears, setRegExperienceYears] = useState('0');
  const [regPreviousChurch, setRegPreviousChurch] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regAssignedClasses, setRegAssignedClasses] = useState<ClassLevelKey[]>(['kedamay']);
  const [regNotes, setRegNotes] = useState('');
  const [regBusy, setRegBusy] = useState(false);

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

  const isScopedTeacher = !isBootstrapped;

  const assignedClassList: ClassLevelKey[] = useMemo(() => {
    if (isBootstrapped) return ALL_CLASS_KEYS;
    const set = new Set<ClassLevelKey>();
    if (teacherProfile && teacherProfile.assignedClasses.length > 0) {
      for (const c of teacherProfile.assignedClasses) set.add(c);
    }
    if (teacherSession && teacherSession.assignedClasses.length > 0) {
      for (const c of teacherSession.assignedClasses) set.add(c);
    }
    if (effectiveUser?.uid) {
      for (const cls of curricula) {
        if (cls.subjects.some((s) => s.teacherUid === effectiveUser.uid)) {
          set.add(cls.key);
        }
      }
    }
    return ALL_CLASS_KEYS.filter((k) => set.has(k));
  }, [isBootstrapped, teacherProfile, teacherSession, curricula, effectiveUser?.uid]);

  const assignedClassSet = useMemo(() => new Set(assignedClassList), [assignedClassList]);
  const noClassAssigned = isScopedTeacher && assignedClassList.length === 0;

  const assignedSubjectList: AnnualSubjectKey[] = useMemo(() => {
    const set = new Set<AnnualSubjectKey>();
    if (teacherProfile && teacherProfile.assignedSubjects.length > 0) {
      for (const s of teacherProfile.assignedSubjects) set.add(s);
    }
    if (teacherSession && teacherSession.assignedSubjects.length > 0) {
      for (const s of teacherSession.assignedSubjects) set.add(s);
    }
    if (effectiveUser?.uid) {
      for (const cls of curricula) {
        for (const s of cls.subjects) {
          if (s.teacherUid === effectiveUser.uid) {
            set.add(s.key);
          }
        }
      }
    }
    return Array.from(set);
  }, [teacherProfile, teacherSession, curricula, effectiveUser?.uid]);

  useEffect(() => {
    if (assignedClassList.length > 0 && !assignedClassList.includes(classScopeFilter)) {
      setClassScopeFilter(assignedClassList[0]);
    }
  }, [assignedClassList, classScopeFilter]);

  const scopedStudentDirectory = useMemo(() => {
    if (!isScopedTeacher) return studentDirectory;
    return studentDirectory.filter((s) => assignedClassSet.has(normalizeClassLevel(s.classLevel)));
  }, [studentDirectory, isScopedTeacher, assignedClassSet]);

  const approvedStudentsInRoster = useMemo(() => {
    return scopedStudentDirectory.filter((s) => s.status === 'approved');
  }, [scopedStudentDirectory]);

  const scopedStudents = useMemo(() => {
    if (noClassAssigned) return [];
    return approvedStudentsInRoster.filter((s) => {
      return normalizeClassLevel(s.classLevel) === classScopeFilter;
    });
  }, [noClassAssigned, approvedStudentsInRoster, classScopeFilter]);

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

  const scopedAttendance = useMemo(() => {
    if (!isScopedTeacher) return teacherAttendance;
    return teacherAttendance.filter((r) => assignedClassSet.has(normalizeClassLevel(r.classLevel)));
  }, [teacherAttendance, isScopedTeacher, assignedClassSet]);

  const scopedAbsenceRequests = useMemo(() => {
    if (!isScopedTeacher) return absenceRequests;
    return absenceRequests.filter((r) => assignedClassSet.has(normalizeClassLevel(r.classLevel)));
  }, [absenceRequests, isScopedTeacher, assignedClassSet]);

  const scopedClassSessionLogs = useMemo(() => {
    if (!isScopedTeacher) return classSessionLogs;
    return classSessionLogs.filter((l) => assignedClassSet.has(normalizeClassLevel(l.classLevel)));
  }, [classSessionLogs, isScopedTeacher, assignedClassSet]);

  const scopedDelegates = useMemo(() => {
    if (!isScopedTeacher) return studentDelegates;
    return studentDelegates.filter((d) => assignedClassSet.has(normalizeClassLevel(d.classLevel)));
  }, [studentDelegates, isScopedTeacher, assignedClassSet]);

  const scopedTimetables = useMemo(() => {
    if (!isScopedTeacher) return classTimetables;
    return classTimetables.filter((e) => assignedClassSet.has(normalizeClassLevel(e.classLevel)));
  }, [classTimetables, isScopedTeacher, assignedClassSet]);

  const scopedServiceRosters = useMemo(() => {
    if (!isScopedTeacher) return serviceRosters;
    return serviceRosters.filter(
      (r) => r.classLevel !== 'all' && assignedClassSet.has(normalizeClassLevel(r.classLevel))
    );
  }, [serviceRosters, isScopedTeacher, assignedClassSet]);

  const scopedTeachings = useMemo(() => {
    if (!isScopedTeacher) return teachings;
    return teachings.filter((item) => {
      const lvl = item.classLevel || 'all';
      return lvl !== 'all' && assignedClassSet.has(normalizeClassLevel(lvl));
    });
  }, [teachings, isScopedTeacher, assignedClassSet]);

  const scopedExams = useMemo(() => {
    if (!isScopedTeacher) return exams;
    return exams.filter(
      (ex) => ex.classLevel !== 'all' && assignedClassSet.has(normalizeClassLevel(ex.classLevel))
    );
  }, [exams, isScopedTeacher, assignedClassSet]);

  const scopedExamIds = useMemo(() => new Set(scopedExams.map((e) => e.id)), [scopedExams]);

  const scopedExamSubmissions = useMemo(() => {
    if (!isScopedTeacher) return examSubmissions;
    return examSubmissions.filter((sub) =>
      sub.classLevel === 'all'
        ? scopedExamIds.has(sub.examId)
        : assignedClassSet.has(normalizeClassLevel(sub.classLevel))
    );
  }, [examSubmissions, isScopedTeacher, scopedExamIds, assignedClassSet]);

  const scopedStudentResults = useMemo(() => {
    if (!isScopedTeacher) return studentResults;
    return studentResults.filter((r) => assignedClassSet.has(normalizeClassLevel(r.classLevel)));
  }, [studentResults, isScopedTeacher, assignedClassSet]);

  const scopedAssignments = useMemo(() => {
    if (!isScopedTeacher) return assignments;
    return assignments.filter(
      (a) => a.classLevel !== 'all' && assignedClassSet.has(normalizeClassLevel(a.classLevel))
    );
  }, [assignments, isScopedTeacher, assignedClassSet]);

  const scopedAssignmentSubmissions = useMemo(() => {
    if (!isScopedTeacher) return assignmentSubmissions;
    return assignmentSubmissions.filter((sub) =>
      assignedClassSet.has(normalizeClassLevel(sub.classLevel))
    );
  }, [assignmentSubmissions, isScopedTeacher, assignedClassSet]);

  const scopedSpiritualQuestions = useMemo(() => {
    if (!isScopedTeacher) return spiritualQuestions;
    return spiritualQuestions.filter((q) => assignedClassSet.has(normalizeClassLevel(q.classLevel)));
  }, [spiritualQuestions, isScopedTeacher, assignedClassSet]);

  const scopedTeacherNotifications = useMemo(() => {
    if (!isScopedTeacher) return teacherNotifications;
    return teacherNotifications.filter(
      (n) => n.targetClassLevel !== 'all' && assignedClassSet.has(normalizeClassLevel(n.targetClassLevel))
    );
  }, [teacherNotifications, isScopedTeacher, assignedClassSet]);

  const consecutiveAbsenceAlerts = useMemo(() => {
    return computeConsecutiveAbsences(scopedAttendance, approvedStudentsInRoster, {
      minStreak: 2,
    });
  }, [scopedAttendance, approvedStudentsInRoster]);

  const attendanceByStudentUid = useMemo(() => {
    const map = new Map<string, { present: number; late: number; absent: number; total: number }>();
    for (const rec of scopedAttendance) {
      const prev = map.get(rec.studentUid) || { present: 0, late: 0, absent: 0, total: 0 };
      prev.total += 1;
      if (rec.status === 'present') prev.present += 1;
      else if (rec.status === 'late') prev.late += 1;
      else if (rec.status === 'absent') prev.absent += 1;
      map.set(rec.studentUid, prev);
    }
    return map;
  }, [scopedAttendance]);

  const latestResultByStudentUid = useMemo(() => {
    const map = new Map<string, StudentAnnualResult>();
    for (const res of scopedStudentResults) {
      const existing = map.get(res.studentUid);
      if (!existing || res.academicYear > existing.academicYear) {
        map.set(res.studentUid, res);
      }
    }
    return map;
  }, [scopedStudentResults]);

  const pendingExamGradingCount = useMemo(
    () => scopedExamSubmissions.filter((sub) => sub.status === 'submitted').length,
    [scopedExamSubmissions]
  );

  const ungradedAssignmentCount = useMemo(
    () => scopedAssignmentSubmissions.filter((sub) => sub.status === 'submitted').length,
    [scopedAssignmentSubmissions]
  );

  const pendingGradingTotal = pendingExamGradingCount + ungradedAssignmentCount;

  const pendingQaCount = useMemo(
    () => scopedSpiritualQuestions.filter((q) => q.status === 'pending').length,
    [scopedSpiritualQuestions]
  );

  const openAssessmentsCount = useMemo(
    () =>
      scopedExams.filter((e) => e.status === 'published').length +
      scopedAssignments.filter((a) => a.status === 'open').length,
    [scopedExams, scopedAssignments]
  );

  const classBreakdown = useMemo(() => {
    const total = Math.max(1, approvedStudentsInRoster.length);
    return assignedClassList.map((key) => {
      const count = approvedStudentsInRoster.filter(
        (s) => normalizeClassLevel(s.classLevel) === key
      ).length;
      const pct = Math.round((count / total) * 100);
      return {
        key,
        label: CLASS_LEVEL_LABELS[key],
        count,
        pct,
        isAssigned: true,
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

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneAuthError(null);
    setLoginSuccessBanner(null);
    setPhoneAuthBusy(true);
    try {
      const account = await loginTeacherWithCredentials(loginPhone, loginPassword);
      if (account.status === 'approved') {
        setCheckedStatusAccount(null);
        onTeacherPhoneAuthSuccess(toTeacherSession(account));
      } else if (account.status === 'pending') {
        setCheckedStatusAccount(account);
        onPendingTeacherAccount(account);
      } else {
        setCheckedStatusAccount(account);
      }
    } catch (err) {
      setPhoneAuthError(err instanceof Error ? err.message : 'መግባት አልተቻለም።');
    } finally {
      setPhoneAuthBusy(false);
    }
  };

  const handleVerifyTeacherCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingRegCode) return;
    setPhoneAuthError(null);
    setVerifyingRegCode(true);
    try {
      const info = await verifyRegistrationAccessCode(regAccessCode, 'teacher');
      setVerifiedRegCodeInfo({
        codeId: info.codeId,
        label: info.label,
        autoApprove: info.autoApprove,
      });
      setRegStep(2);
    } catch (err) {
      setPhoneAuthError(
        err instanceof Error
          ? err.message
          : 'ያስገቡት የመምህር መመዝገቢያ ኮድ ትክክል አይደለም። ከዋና አስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።'
      );
    } finally {
      setVerifyingRegCode(false);
    }
  };

  const toggleRegClass = (cls: ClassLevelKey) => {
    setRegAssignedClasses((prev) =>
      prev.includes(cls) ? prev.filter((item) => item !== cls) : [...prev, cls]
    );
  };

  const handleRegisterTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regBusy) return;
    setPhoneAuthError(null);

    try {
      validateAndNormalizeUsername(regUsername);
    } catch (err) {
      setPhoneAuthError(
        err instanceof Error ? err.message : 'እባክዎ ትክክለኛ የተጠቃሚ ስም (Username) ያስገቡ።'
      );
      return;
    }

    if (regPassword.trim().length < 4) {
      setPhoneAuthError('የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    if (regPassword.trim() !== regPasswordConfirm.trim()) {
      setPhoneAuthError('ሁለቱ የይለፍ ቃሎች አልተመሳሰሉም።');
      return;
    }

    const words = regFullName.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
    const firstName = (words[0] || '').slice(0, 40);
    const fatherName = (words[1] || '').slice(0, 40);
    const grandfatherName = words.slice(2).join(' ').slice(0, 40);
    if (!firstName || [firstName, fatherName, grandfatherName].filter(Boolean).join(' ').length < 2) {
      setPhoneAuthError('እባክዎ ሙሉ ስምዎን (ቢያንስ ፪ ፊደላት) ያስገቡ።');
      return;
    }

    const parsedAge = Math.trunc(Number(regAge));
    if (!Number.isFinite(parsedAge) || parsedAge < 15 || parsedAge > 100) {
      setPhoneAuthError('እባክዎ ትክክለኛ ዕድሜዎን (ከ15 እስከ 100 ዓመት) ያስገቡ።');
      return;
    }

    if (regSpecialization.trim().length < 2) {
      setPhoneAuthError('እባክዎ የሚያስተምሩበትን የትምህርት ወይም የአገልግሎት መስክ ይግለጹ።');
      return;
    }

    setRegBusy(true);
    try {
      const created = await registerTeacherAccount({
        accessCode: regAccessCode,
        username: regUsername,
        phone: regPhone,
        password: regPassword,
        firstName,
        fatherName,
        grandfatherName,
        baptismalName: regBaptismalName.trim(),
        gender: regGender,
        age: parsedAge,
        educationLevel: regEducationLevel.trim(),
        specialization: regSpecialization.trim(),
        experienceYears: Math.max(0, Math.trunc(Number(regExperienceYears) || 0)),
        previousServiceChurch: regPreviousChurch.trim(),
        email: regEmail.trim(),
        address: regAddress.trim(),
        assignedClasses: regAssignedClasses,
        assignedSubjects: [],
        notes: regNotes.trim(),
      });

      setLoginPhone(created.username || created.phone);
      setLoginPassword('');
      setRegStep(1);
      setRegAccessCode('');
      setVerifiedRegCodeInfo(null);
      setRegUsername('');
      setRegPassword('');
      setRegPasswordConfirm('');
      setTeacherAuthMode('login');
      setLoginSuccessBanner(
        created.status === 'approved'
          ? `የመምህር ምዝገባዎ በተሳካ ሁኔታ ተጠናቅቆ ጸድቋል! አሁን በተጠቃሚ ስምዎ (${created.username}) እና በይለፍ ቃልዎ ይግቡ።`
          : `የመምህር ምዝገባዎ በተሳካ ሁኔታ ተልኳል! ዋናው አስተዳዳሪ ሲያጸድቀው በተጠቃሚ ስምዎ (${created.username}) እና በይለፍ ቃልዎ መግባት ይችላሉ።`
      );
    } catch (err) {
      setPhoneAuthError(
        err instanceof Error ? err.message : 'የመምህር ምዝገባውን ማጠናቀቅ አልተቻለም።'
      );
    } finally {
      setRegBusy(false);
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

  if (authLoading && !isApprovedPhoneTeacher) {
    return (
      <div className="min-h-screen brana-desk flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-md w-full" spineClassName="w-4 sm:w-5" tickCount={3}>
          <div className="flex-1 brana-page p-6 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-6 text-center bg-white space-y-2">
              <p className="text-xs font-bold text-[#8B1E1E]">የመምህር መግቢያ</p>
              <p className="text-sm text-[#4A3E31]">የመምህር መግቢያ በመጫን ላይ ነው...</p>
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
        <BranaBookFrame className="max-w-lg w-full" spineClassName="w-4 sm:w-6" tickCount={5}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-5 sm:p-7 bg-white space-y-5 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs font-medium text-[#5C4E3D] hover:text-[#143A6B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                  የትምህርት እና ሥልጠና ክፍል
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#143A6B] font-editorial flex items-center gap-2">
                  <span>የመምህር መግቢያ እና ምዝገባ</span>
                  <EthiopianCrossMark className="w-5 h-5 shrink-0" />
                </h1>
                <ManuscriptFiligreeDivider compact className="max-w-xs" />
                <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                  ቀድሞ የተመዘገቡ መምህራን በተጠቃሚ ስማቸው (Username) ወይም ስልክ ቁጥር ይግቡ፤ አዲስ መምህራን ከዋና አስተዳዳሪ በተሰጠ ኮድ ይመዝገቡ።
                </p>
              </div>

              {displayedStatusAccount ? (
                <div className="space-y-4">
                  {displayedStatusAccount.status === 'pending' && (
                    <div className="border border-amber-300 bg-amber-50/80 rounded-lg p-5 space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                        <Clock className="w-5 h-5 shrink-0" />
                        <span>መለያዎ የዋና አስተዳዳሪ ማረጋገጫ በመጠበቅ ላይ ነው</span>
                      </div>
                      <p className="text-xs text-[#4A3E31] leading-relaxed">
                        ዋናው አስተዳዳሪ መለያዎንና ክፍልዎን ሲያጸድቅልዎ ወዲያውኑ መግባት ይችላሉ።
                      </p>
                      <div className="bg-white border border-amber-200 rounded-md p-3.5 text-xs space-y-1 text-[#4A3E31]">
                        <p>
                          <strong>ሙሉ ስም፦</strong> {displayedStatusAccount.fullName}{' '}
                          {displayedStatusAccount.baptismalName
                            ? `(${displayedStatusAccount.baptismalName})`
                            : ''}
                        </p>
                        {displayedStatusAccount.username && (
                          <p>
                            <strong>የተጠቃሚ ስም፦</strong>{' '}
                            <span className="font-mono">{displayedStatusAccount.username}</span>
                          </p>
                        )}
                        <p>
                          <strong>ስልክ ቁጥር፦</strong>{' '}
                          <span className="font-mono">{displayedStatusAccount.phone}</span>
                        </p>
                      </div>
                    </div>
                  )}

                  {displayedStatusAccount.status === 'rejected' && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] rounded-lg p-5 space-y-3">
                      <div className="flex items-center gap-2 text-[#8B1E1E] font-bold text-sm">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>ይህ መለያ አልጸደቀም</span>
                      </div>
                      {displayedStatusAccount.rejectionReason && (
                        <p className="text-xs text-[#4A3E31] bg-white border border-[#8B1E1E]/20 rounded p-2.5">
                          <strong>ምክንያት፦</strong> {displayedStatusAccount.rejectionReason}
                        </p>
                      )}
                      <p className="text-xs text-[#4A3E31]">
                        እባክዎ ለማስተካከል የሰንበት ት/ቤቱን ዋና አስተዳዳሪ ያነጋግሩ።
                      </p>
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
                      onClearPendingTeacherAccount();
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] cursor-pointer whitespace-nowrap"
                  >
                    ወደ መግቢያ ተመለስ
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Login / Register Mode Switcher */}
                  <div className="grid grid-cols-2 p-1 bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherAuthMode('login');
                        setPhoneAuthError(null);
                      }}
                      className={`py-2 px-3 text-xs font-bold rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        teacherAuthMode === 'login'
                          ? 'bg-[#143A6B] text-white'
                          : 'text-[#5C4E3D] hover:text-[#1F1915]'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>መግቢያ (Login)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherAuthMode('register');
                        setPhoneAuthError(null);
                        setLoginSuccessBanner(null);
                      }}
                      className={`py-2 px-3 text-xs font-bold rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        teacherAuthMode === 'register'
                          ? 'bg-[#8B1E1E] text-white'
                          : 'text-[#5C4E3D] hover:text-[#1F1915]'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>አዲስ መምህር ምዝገባ</span>
                    </button>
                  </div>

                  {loginSuccessBanner && teacherAuthMode === 'login' && (
                    <div className="border border-emerald-300 bg-emerald-50 text-emerald-900 rounded-lg px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{loginSuccessBanner}</span>
                    </div>
                  )}

                  {phoneAuthError && (
                    <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg px-3.5 py-2.5 text-xs">
                      {phoneAuthError}
                    </div>
                  )}

                  {teacherAuthMode === 'login' ? (
                    <>
                      <form onSubmit={handlePhoneLogin} className="space-y-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የተጠቃሚ ስም (Username) ወይም ስልክ ቁጥር *
                          </label>
                          <input
                            type="text"
                            required
                            value={loginPhone}
                            onChange={(e) => setLoginPhone(e.target.value)}
                            placeholder="ለምሳሌ፡ memhir_abebe ወይም 0911223344"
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
                              className="px-3 py-2.5 text-xs font-semibold bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer whitespace-nowrap"
                            >
                              {showLoginPassword ? 'ደብቅ' : 'አሳይ'}
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={phoneAuthBusy}
                          className="w-full px-5 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                        >
                          {phoneAuthBusy ? 'በማረጋገጥ ላይ...' : 'ግባ'}
                        </button>
                      </form>

                      <PinResetRequestBox accountRole="teacher" defaultPhone={loginPhone} />

                      <div className="pt-3 border-t border-[#DFCFAF] space-y-2.5">
                        <p className="text-[11px] text-center text-[#706252]">
                          በGoogle መለያ ለተመደቡ መምህራን እና አስተዳዳሪዎች
                        </p>
                        <button
                          type="button"
                          onClick={onGoogleSignIn}
                          className="w-full px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#FAF7F0] border border-[#DFCFAF] text-[#143A6B] rounded-lg hover:bg-[#F3E7C9] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          በGoogle መለያ ግባ
                        </button>
                      </div>
                    </>
                  ) : regStep === 1 ? (
                    <form onSubmit={handleVerifyTeacherCode} className="space-y-4">
                      <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-3.5 space-y-1">
                        <p className="text-xs font-bold text-[#8B1E1E]">
                          ❖ ደረጃ 1 ከ 2 — ከአስተዳዳሪ የተሰጠ የመምህር መግቢያ ኮድ ❖
                        </p>
                        <p className="text-xs text-[#4A3E31] leading-relaxed">
                          ያለ SMS ወጪ ለመመዝገብ ከዋና አስተዳዳሪ የተሰጠዎትን የመምህር መመዝገቢያ ኮድ ያስገቡ።
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ከአስተዳዳሪ የተሰጠ የመምህር መመዝገቢያ ኮድ *
                        </label>
                        <input
                          type="text"
                          required
                          value={regAccessCode}
                          onChange={(e) => setRegAccessCode(e.target.value.toUpperCase())}
                          placeholder="ለምሳሌ፡ TEA-2026-ABCD"
                          className="w-full px-3 py-2.5 text-sm font-mono uppercase tracking-wider bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={verifyingRegCode}
                        className="w-full px-5 py-2.5 text-sm font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#701616] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {verifyingRegCode
                          ? 'ኮዱን በማረጋገጥ ላይ...'
                          : 'ኮዱን አረጋግጥና ወደ ምዝገባ ቀጥል →'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleRegisterTeacherSubmit} className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs">
                        <span className="font-bold text-emerald-800 inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            ደረጃ 2 ከ 2 — ኮድ ({verifiedRegCodeInfo?.label || 'መምህር'}) ተረጋግጧል
                            {verifiedRegCodeInfo?.autoApprove ? ' · ወዲያውኑ ይጸድቃል' : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRegStep(1);
                            setPhoneAuthError(null);
                          }}
                          className="text-[#143A6B] font-bold hover:underline cursor-pointer"
                        >
                          ኮድ ቀይር
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ሙሉ ስም (ከነአባት ስም) *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={120}
                            value={regFullName}
                            onChange={(e) => setRegFullName(e.target.value)}
                            placeholder="ለምሳሌ፡ መምህር ገብረ ሚካኤል ተስፋዬ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የተጠቃሚ ስም (Username) *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={3}
                            maxLength={32}
                            value={regUsername}
                            onChange={(e) => setRegUsername(e.target.value.replace(/\s+/g, ''))}
                            placeholder="memhir_abebe"
                            className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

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

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የይለፍ ቃል (ቢያንስ 4) *
                          </label>
                          <div className="relative">
                            <input
                              type={showRegPassword ? 'text' : 'password'}
                              required
                              minLength={4}
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="••••"
                              className="w-full px-3 pr-9 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPassword((v) => !v)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C4E3D] cursor-pointer"
                            >
                              {showRegPassword ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የይለፍ ቃል ማረጋገጫ *
                          </label>
                          <input
                            type={showRegPassword ? 'text' : 'password'}
                            required
                            minLength={4}
                            value={regPasswordConfirm}
                            onChange={(e) => setRegPasswordConfirm(e.target.value)}
                            placeholder="••••"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ጾታ *
                          </label>
                          <select
                            value={regGender}
                            onChange={(e) => setRegGender(e.target.value as TeacherGender)}
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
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
                            required
                            min={15}
                            max={100}
                            value={regAge}
                            onChange={(e) => setRegAge(e.target.value)}
                            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የትምህርት / የአገልግሎት መስክ *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={160}
                            value={regSpecialization}
                            onChange={(e) => setRegSpecialization(e.target.value)}
                            placeholder="ለምሳሌ፡ ትምህርተ ሃይማኖት፣ የቤተ ክርስቲያን ታሪክ፣ መዝሙር"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የክርስትና ስም (አማራጭ)
                          </label>
                          <input
                            type="text"
                            maxLength={100}
                            value={regBaptismalName}
                            onChange={(e) => setRegBaptismalName(e.target.value)}
                            placeholder="ወልደ ሚካኤል"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የትምህርት ደረጃ (አማራጭ)
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            value={regEducationLevel}
                            onChange={(e) => setRegEducationLevel(e.target.value)}
                            placeholder="ለምሳሌ፡ ዲግሪ / ዲፕሎማ"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            የአገልግሎት ልምድ (ዓመት)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={80}
                            value={regExperienceYears}
                            onChange={(e) => setRegExperienceYears(e.target.value)}
                            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                            ቀደም ሲል ያገለገሉበት ደብር (አማራጭ)
                          </label>
                          <input
                            type="text"
                            maxLength={160}
                            value={regPreviousChurch}
                            onChange={(e) => setRegPreviousChurch(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>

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
                            አድራሻ (አማራጭ)
                          </label>
                          <input
                            type="text"
                            maxLength={160}
                            value={regAddress}
                            onChange={(e) => setRegAddress(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1.5">
                          የሚያስተምሩባቸው ክፍሎች (ይምረጡ)
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ALL_CLASS_KEYS.map((clsKey) => {
                            const selected = regAssignedClasses.includes(clsKey);
                            return (
                              <button
                                key={clsKey}
                                type="button"
                                onClick={() => toggleRegClass(clsKey)}
                                className={`px-2.5 py-2 rounded-md border text-xs font-semibold text-left cursor-pointer ${
                                  selected
                                    ? 'bg-[#FBF4E2] border-[#143A6B] text-[#143A6B]'
                                    : 'bg-white border-[#DFCFAF] text-[#5C4E3D]'
                                }`}
                              >
                                {selected ? '✓ ' : ''}
                                {CLASS_LEVEL_LABELS[clsKey]}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#1A1612] mb-1">
                          ተጨማሪ ማስታወሻ (አማራጭ)
                        </label>
                        <input
                          type="text"
                          maxLength={600}
                          value={regNotes}
                          onChange={(e) => setRegNotes(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#DFCFAF] rounded-lg focus:outline-none focus:border-[#143A6B]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={regBusy}
                        className="w-full px-5 py-2.5 text-sm font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#701616] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {regBusy ? 'በመመዝገብ ላይ...' : 'የመምህር ምዝገባውን አጠናቅቅ'}
                      </button>
                    </form>
                  )}
                </div>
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
                ወደ የመምህር መለያዎ ለመግባት የGoogle ኢሜይል አድራሻዎ ({user.email}) የተረጋገጠ መሆን አለበት።
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  ወደ ዋና ገጽ ተመለስ
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg cursor-pointer whitespace-nowrap"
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
    const isPending = teacherAccessRequest?.status === 'pending';

    return (
      <div className="min-h-screen brana-desk text-[#1F1915] flex items-center justify-center p-4 sm:p-8">
        <BranaBookFrame className="max-w-lg w-full" spineClassName="w-4 sm:w-6" tickCount={5}>
          <div className="flex-1 brana-page p-5 sm:p-8">
            <div className="border border-[#DFCFAF] rounded-lg p-5 sm:p-7 bg-white space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs font-medium text-[#5C4E3D] hover:text-[#143A6B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t.admin.backToSite}</span>
                </button>
                <span className="text-xs font-bold text-[#8B1E1E]">የመምህር መግቢያ ፍቃድ</span>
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
                  className="px-3 py-1.5 bg-white border border-[#DFCFAF] rounded-md text-[#143A6B] font-semibold inline-flex items-center gap-1.5 hover:bg-[#F3E7C9] cursor-pointer whitespace-nowrap"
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
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>የመምህርነት መዳረሻዎ በጊዜያዊነት ታግዷል</span>
                  </div>
                  <p className="text-xs text-[#4A3E31] leading-relaxed">
                    የመምህር መለያዎ በዋናው አስተዳዳሪ በጊዜያዊነት እንዲቆም ተደርጓል። መዳረሻዎን እንደገና ለማስከፈት እባክዎ
                    የሰንበት ት/ቤቱን ዋና አስተዳዳሪ ያነጋግሩ።
                  </p>
                </div>
              ) : isPending ? (
                <div className="border border-amber-300 bg-amber-50/70 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <Clock className="w-5 h-5 shrink-0" />
                    <span>የመምህርነት መለያዎ ማጽደቂያ በመጠበቅ ላይ ነው</span>
                  </div>
                  <p className="text-xs text-[#4A3E31] leading-relaxed">
                    ዋናው አስተዳዳሪ መለያዎን እና የሚያስተምሩትን ክፍል ሲያጸድቅልዎ ወዲያውኑ ይከፈትልዎታል።
                  </p>
                </div>
              ) : (
                <div className="border border-[#DFCFAF] bg-[#FAF7F0] rounded-lg p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-[#143A6B] font-bold text-sm">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-[#8B1E1E]" />
                    <span>ይህ መለያ ገና ክፍል አልተመደበለትም</span>
                  </div>
                  <p className="text-xs text-[#4A3E31] leading-relaxed">
                    የመምህር መለያና ክፍል የሚፈጠረው በዋናው አስተዳዳሪ በኩል (የአስተዳደር ገጽ → መምህራን እና የክፍል ምደባ)
                    ብቻ ነው። ዋናው አስተዳዳሪ ይህን UID በመጠቀም ሲመድብዎ ወደ ክፍልዎ መግባት ይችላሉ።
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DFCFAF]">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#FAF7F0] cursor-pointer whitespace-nowrap"
                >
                  ወደ ዋና ገጽ ተመለስ
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 text-xs font-semibold bg-[#F6F1E6] border border-[#DFCFAF] rounded-lg text-[#1A1612] hover:bg-[#EDE6D6] cursor-pointer whitespace-nowrap"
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
      count: approvedStudentsInRoster.length,
    },
    {
      id: 'attendance',
      label: 'ተገኝነት መዝጋቢ',
      icon: <ClipboardCheck className="w-4 h-4" />,
      count: scopedAttendance.length,
    },
    {
      id: 'timetable',
      label: 'ሳምንታዊ ሰዓት',
      icon: <Calendar className="w-4 h-4" />,
      count: scopedTimetables.length,
    },
    {
      id: 'lessons',
      label: 'መንፈሳዊ ትምህርቶች',
      icon: <BookOpen className="w-4 h-4" />,
      count: scopedTeachings.length,
    },
    {
      id: 'exams',
      label: 'ፈተና፣ ሥራ እና ውጤት',
      icon: <GraduationCap className="w-4 h-4" />,
      count: scopedExams.length + scopedAssignments.length,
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
            <span className="w-10 h-10 rounded-full bg-[#FAF7F0] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
              <EthiopianCrossMark className="w-full h-full border-0" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold font-editorial truncate leading-tight">
                {t.brandShort}
              </p>
              <p className="text-[11px] text-amber-200/95 truncate mt-0.5">
                {noClassAssigned
                  ? 'የመምህር ክፍል'
                  : assignedClassList.map((c) => CLASS_LEVEL_LABELS[c].split(' ')[0]).join(' · ')}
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
                የመምህር ክፍል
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

              {noClassAssigned && activeTab !== 'profile' ? (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-8 text-center space-y-2.5">
                  <ShieldAlert className="w-8 h-8 text-[#8B1E1E] mx-auto" />
                  <h2 className="text-base font-bold text-[#143A6B]">
                    እስካሁን የተመደበልዎት ክፍል የለም
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52473A] max-w-md mx-auto leading-relaxed">
                    የሚያስተምሩበትን ክፍል እና የትምህርት ዓይነት ዋናው አስተዳዳሪ በአስተዳደር ገጽ ሲመድብልዎ ተማሪዎችዎ እና
                    የክፍሉ ሥራዎች እዚህ ይታያሉ።
                  </p>
                </div>
              ) : null}

              {/* 1. TEACHER OVERVIEW */}
              {activeTab === 'overview' && !noClassAssigned && (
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
                        {approvedStudentsInRoster.length.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#706252] mt-1 truncate">
                        {assignedClassList.map((c) => CLASS_LEVEL_LABELS[c].split(' ')[0]).join(' · ')}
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
                        {scopedExams.length} ፈተናዎች · {scopedAssignments.length} የቤት ሥራዎች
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
                        ጠቅላላ {scopedSpiritualQuestions.length} መንፈሳዊ ጥያቄዎች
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
                          <span>የተመደቡ ክፍሎች ተማሪዎች</span>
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
                              </span>
                              <span className="font-mono tabular-nums font-bold text-[#143A6B]">
                                {row.count} ተማሪዎች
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
              {activeTab === 'students' && !noClassAssigned && (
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

                  {/* Class Filter Strip (only assigned class(es)) + Regular/Distance Filter */}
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
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setCommentTargetStudent(stu)}
                                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#8B1E1E] text-white rounded hover:bg-[#731818] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                      title="ለዚህ ተማሪ ወላጅ አስተያየት ላክ"
                                    >
                                      <MessageSquare className="w-3 h-3" />
                                      <span>ለወላጅ አስተያየት</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={downloadingReportUid === stu.studentUid}
                                        onClick={async () => {
                                          setDownloadingReportUid(stu.studentUid);
                                          try {
                                            const stuAtt = scopedAttendance.filter(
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
                                  </div>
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
                          delegates={scopedDelegates}
                          studentDirectory={scopedStudentDirectory}
                          assignerUid={effectiveUser.uid}
                          assignerName={teacherDisplayName}
                          allowedClasses={assignedClassList}
                        />
                      </div>
                    )}
                  </div>
                )}

              {/* 3. ATTENDANCE RECORDER */}
              {activeTab === 'attendance' && !noClassAssigned && effectiveUser && (
                <div className="space-y-4">
                  <ConsecutiveAbsenceAlertCard alerts={consecutiveAbsenceAlerts} />
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <DepartmentAttendancePanel
                      dept="education_training"
                      user={effectiveUser}
                      isSuperAdmin={isBootstrapped}
                      studentDirectory={scopedStudentDirectory}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
                    />
                  </div>
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <StaffAbsenceRequestsPanel
                      requests={scopedAbsenceRequests}
                      reviewerUid={effectiveUser.uid}
                      reviewerName={teacherDisplayName}
                      staffEmails={
                        effectiveUser.email
                          ? [effectiveUser.email]
                          : [BOOTSTRAPPED_ADMIN_EMAIL]
                      }
                      allowedClasses={assignedClassList}
                      canDelete={isBootstrapped}
                    />
                  </div>
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <ClassSessionLogsPanel
                      logs={scopedClassSessionLogs}
                      reviewerUid={effectiveUser.uid}
                      reviewerName={teacherDisplayName}
                      staffEmails={
                        effectiveUser.email
                          ? [effectiveUser.email]
                          : [BOOTSTRAPPED_ADMIN_EMAIL]
                      }
                      allowedClasses={assignedClassList}
                      canDelete={isBootstrapped}
                    />
                  </div>
                </div>
              )}

              {/* 3b. WEEKLY CLASS TIMETABLE & SERVICE ROSTER */}
              {activeTab === 'timetable' && !noClassAssigned && effectiveUser && (
                <div className="space-y-4">
                  <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6">
                    <ClassTimetableSection
                      entries={scopedTimetables}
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
                      rosters={scopedServiceRosters}
                      canEdit
                      authorId={effectiveUser.uid}
                      authorName={teacherDisplayName}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
                    />
                  </div>
                </div>
              )}

              {/* 4. LESSONS */}
              {activeTab === 'lessons' && !noClassAssigned && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="border-b border-[#DFCFAF] pb-4">
                    <h2 className="text-lg font-bold text-[#143A6B]">
                      መንፈሳዊ ትምህርቶች
                    </h2>
                    <p className="text-xs text-[#52473A] mt-0.5">
                      ለተመደበልዎት ክፍል መንፈሳዊ ትምህርቶችን ያዘጋጁ እና ያትሙ።
                    </p>
                  </div>

                  {effectiveUser && (
                    <AdminTeachingsSection
                      lang={lang}
                      user={effectiveUser}
                      teachings={scopedTeachings}
                      exams={scopedExams}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
                      allowedSubjects={
                        isBootstrapped || assignedSubjectList.length === 0
                          ? undefined
                          : assignedSubjectList
                      }
                      hideCurriculumEditor={isScopedTeacher}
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
              {activeTab === 'exams' && !noClassAssigned && (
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
                          {scopedExams.length}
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
                          {scopedAssignments.length}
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
                      studentDirectory={scopedStudentDirectory}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
                      allowedSubjects={
                        isBootstrapped || assignedSubjectList.length === 0
                          ? undefined
                          : assignedSubjectList
                      }
                    />
                  )}

                  {examsSubTab === 'assignments' && effectiveUser && (
                    <AdminAssignmentsSection
                      user={effectiveUser}
                      assignments={scopedAssignments}
                      submissions={scopedAssignmentSubmissions}
                      studentAccounts={[]}
                      studentDirectory={scopedStudentDirectory}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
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
                      results={scopedStudentResults}
                      students={scopedStudentDirectory}
                      allowedClasses={assignedClassList}
                      preparedBy={teacherDisplayName}
                    />
                  )}
                </div>
              )}

              {/* 6. SPIRITUAL Q&A DESK & STUDENT NOTIFICATIONS */}
              {activeTab === 'qa_comms' && !noClassAssigned && (
                <div className="bg-white border border-[#DFCFAF] rounded-xl p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-[#143A6B]">
                        መንፈሳዊ ጥያቄና መልስ እና የክፍል መልእክቶች
                      </h2>
                      <p className="text-xs text-[#52473A] mt-0.5">
                        ከክፍልዎ ተማሪዎች የሚቀርቡ መንፈሳዊ ጥያቄዎችን ይመልሱ እና ለክፍልዎ ተማሪዎች ማሳሰቢያዎችን ይላኩ።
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
                          {scopedTeacherNotifications.length}
                        </span>
                      </button>
                    </div>
                  </div>

                  {qaCommsSubTab === 'qa' && effectiveUser && (
                    <AdminSpiritualQaSection
                      user={effectiveUser}
                      questions={scopedSpiritualQuestions}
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
                      notifications={scopedTeacherNotifications}
                      allowedClasses={isBootstrapped ? undefined : assignedClassList}
                      heading="ለተማሪዎች የመምህር ማሳሰቢያ መላኪያ"
                      subtitle="የክፍል ትምህርት ማሳሰቢያዎችን፣ የፈተና መመሪያዎችን እና የቤት ሥራ መልእክቶችን ወደ ክፍልዎ ተማሪዎች ይላኩ።"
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

      {commentTargetStudent && effectiveUser && (
        <ParentCommentModal
          studentUid={commentTargetStudent.studentUid}
          studentName={commentTargetStudent.fullName}
          classLevel={normalizeClassLevel(commentTargetStudent.classLevel)}
          senderRole="teacher"
          senderUid={effectiveUser.uid}
          senderName={teacherDisplayName}
          staffEmails={
            effectiveUser.email ? [effectiveUser.email] : [BOOTSTRAPPED_ADMIN_EMAIL]
          }
          onClose={() => setCommentTargetStudent(null)}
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
