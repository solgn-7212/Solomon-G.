import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from './firebase';
import { SEVEN_DEPARTMENT_KEYS } from './data/departmentWorkspaces';
import {
  normalizeClassLevel,
  syncDynamicClassCurricula,
  syncDynamicMarkSchemes,
} from './data/educationCurriculum';
import {
  checkIsUserAdmin,
  ensureAdminDeviceSlot,
  ensureClientAdminDeviceSlot,
  ensureStudentSelfDirectoryEntry,
  flushStudentActiveTime,
  recordStudentSessionStart,
  registerAdminWithPhone,
  registerClientAdminWithPhone,
  removeAdminDeviceSlot,
  removeClientAdminDeviceSlot,
  resolveAdminIdentity,
  subscribeActiveStudentNotifications,
  subscribeAdminAccountById,
  subscribeAdminDeviceLock,
  subscribeAdmins,
  subscribeAllAbsenceRequests,
  subscribeAllAdminAccounts,
  subscribeAllDelegateRecordedAttendance,
  subscribeAllDepartmentLocks,
  subscribeAllDepartmentMembers,
  subscribeAllDeptAccessRequests,
  subscribeAllEmailDispatches,
  subscribeAllRegistrations,
  subscribeAllStudentAccounts,
  subscribeAllStudentDelegates,
  subscribeAllStudentNotifications,
  subscribeAllTeacherAccessRequests,
  subscribeAllTeacherAccounts,
  subscribeAllAttendance,
  subscribeAssignmentsForStaff,
  subscribeAssignmentSubmissionsForStaff,
  subscribeCertificatesForStaff,
  subscribeClassSessionLogs,
  subscribeClassCurricula,
  subscribeClassTimetables,
  subscribeContactMessages,
  subscribeContributionsForStaff,
  subscribeDeptAttendance,
  subscribeDeptStudentNotifications,
  subscribeEvents,
  subscribeExamsForStaff,
  subscribeExpensesForStaff,
  subscribeFinancePaymentSubmissions,
  subscribeGalleryPhotos,
  subscribeMezmurs,
  subscribeOpenAssignments,
  subscribeOwnTeacherAccessRequest,
  subscribeOwnTeacherProfile,
  subscribePinResetRequests,
  subscribePropertyItems,
  subscribePropertyLoans,
  subscribePublicFaqQuestions,
  subscribePublishedExams,
  subscribeServiceRosters,
  subscribeSpiritualQuestionsForStaff,
  subscribeStudentAbsenceRequests,
  subscribeStudentAccountById,
  subscribeStudentAssignmentSubmissions,
  subscribeStudentCertificates,
  subscribeStudentContributions,
  subscribeStudentDelegateById,
  subscribeStudentDirectRooms,
  subscribeStudentDirectory,
  subscribeStudentGroupRooms,
  subscribeStudentOwnAttendance,
  subscribeStudentOwnResults,
  subscribeStudentPaymentSubmissions,
  subscribeStudentPersonalAlerts,
  subscribeStudentResultsForStaff,
  subscribeStudentSpiritualQuestions,
  subscribeStudentSubmissions,
  subscribeSubjectMarkSchemes,
  subscribeSubmissionsForStaff,
  subscribeTeacherAccountById,
  subscribeTeachers,
  subscribeTeachings,
  subscribeUserDepartmentMemberships,
  syncApprovedStudentsToDirectory,
  toStudentSession,
  toTeacherSession,
  verifyAdminPhoneCredentials,
} from './services/firestoreService';
import {
  AbsenceRequest,
  AdminAccount,
  AdminAccountStatus,
  AdminDeviceLock,
  AdminRecord,
  AdminRole,
  AdminUidMapEntry,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  ChurchEvent,
  ClassSessionLog,
  ClassTimetableEntry,
  ContactMessage,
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
  OfficialDepartment,
  PageRoute,
  PinResetRequest,
  PropertyItem,
  PropertyLoan,
  SchoolExpense,
  ServiceRosterEntry,
  SpiritualQuestion,
  StudentAccount,
  StudentAlert,
  StudentAnnualResult,
  StudentCertificate,
  StudentChatRoom,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentPaymentSubmission,
  StudentSession,
  TeacherAccessRequest,
  TeacherAccount,
  TeacherRecord,
  TeacherSession,
  Teaching,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicSite } from './components/PublicSite';
import { AdminDashboard } from './components/AdminDashboard';
import { DepartmentPortal } from './components/DepartmentPortal';
import { TeacherPortal } from './components/TeacherPortal';
import { getOrCreateDeviceId, MAX_ADMIN_DEVICES } from './utils/deviceLock';
import {
  getPersistedStudentUid,
  persistApprovedStudentUid,
  persistPendingStudentUid,
} from './utils/studentSessionStorage';
import {
  getPersistedTeacherUid,
  persistApprovedTeacherUid,
  persistPendingTeacherUid,
} from './utils/teacherSessionStorage';

function parseRouteFromHash(): PageRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (raw === 'teachings') return 'teachings';
  if (raw === 'mezmurs') return 'mezmurs';
  if (raw === 'schedule') return 'schedule';
  if (raw === 'calendar') return 'calendar';
  if (raw === 'gallery') return 'gallery';
  if (raw === 'contact') return 'contact';
  if (raw === 'parent') return 'parent';
  if (raw === 'register') return 'register';
  if (raw === 'exams') return 'exams';
  if (raw === 'admin') return 'admin';
  if (raw === 'teacher') return 'teacher';
  if (raw.startsWith('dept/')) {
    const deptPart = raw.slice(5) as OfficialDepartment;
    if (SEVEN_DEPARTMENT_KEYS.includes(deptPart)) {
      return `dept/${deptPart}`;
    }
  }
  return 'home';
}

function AppContent() {
  const lang: Language = 'am';
  const [route, setRoute] = useState<PageRoute>(parseRouteFromHash);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [adminUidMap, setAdminUidMap] = useState<AdminUidMapEntry | null>(null);
  const [clientAdminAccount, setClientAdminAccount] = useState<AdminAccount | null>(null);

  const [dbTeachings, setDbTeachings] = useState<Teaching[]>([]);
  const [dbMezmurs, setDbMezmurs] = useState<Mezmur[]>([]);
  const [dbEvents, setDbEvents] = useState<ChurchEvent[]>([]);
  const [classTimetables, setClassTimetables] = useState<ClassTimetableEntry[]>([]);
  const [serviceRosters, setServiceRosters] = useState<ServiceRosterEntry[]>([]);
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [allRegistrations, setAllRegistrations] = useState<MemberRegistration[]>([]);
  const [studentAccounts, setStudentAccounts] = useState<StudentAccount[]>([]);
  const [studentDirectory, setStudentDirectory] = useState<StudentDirectoryEntry[]>([]);
  const [studentSession, setStudentSession] = useState<StudentSession | null>(null);
  const [studentAccount, setStudentAccount] = useState<StudentAccount | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [departmentMembers, setDepartmentMembers] = useState<DepartmentMember[]>([]);
  const [departmentLocks, setDepartmentLocks] = useState<DepartmentLock[]>([]);
  const [deptAccessRequests, setDeptAccessRequests] = useState<DeptAccessRequest[]>([]);
  const [studentNotifications, setStudentNotifications] = useState<StudentNotification[]>([]);
  const [adminNotifications, setAdminNotifications] = useState<StudentNotification[]>([]);
  const [studentPersonalAlerts, setStudentPersonalAlerts] = useState<StudentAlert[]>([]);
  const [emailDispatches, setEmailDispatches] = useState<EmailDispatchLog[]>([]);
  const [adminExams, setAdminExams] = useState<Exam[]>([]);
  const [publishedExams, setPublishedExams] = useState<Exam[]>([]);
  const [studentSubmissions, setStudentSubmissions] = useState<ExamSubmission[]>([]);
  const [studentResults, setStudentResults] = useState<StudentAnnualResult[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<AttendanceRecord[]>([]);
  const [studentAbsenceRequests, setStudentAbsenceRequests] = useState<AbsenceRequest[]>([]);
  const [allAttendance, setAllAttendance] = useState<AttendanceRecord[]>([]);
  const [adminAbsenceRequests, setAdminAbsenceRequests] = useState<AbsenceRequest[]>([]);
  const [allStudentResults, setAllStudentResults] = useState<StudentAnnualResult[]>([]);
  const [allExamSubmissions, setAllExamSubmissions] = useState<ExamSubmission[]>([]);

  // Student-scoped state for Modules #2, #3, #4, #5
  const [studentCertificates, setStudentCertificates] = useState<StudentCertificate[]>([]);
  const [openAssignments, setOpenAssignments] = useState<Assignment[]>([]);
  const [studentAssignmentSubmissions, setStudentAssignmentSubmissions] = useState<
    AssignmentSubmission[]
  >([]);
  const [studentContributions, setStudentContributions] = useState<MemberContribution[]>([]);
  const [studentPaymentSubmissions, setStudentPaymentSubmissions] = useState<
    StudentPaymentSubmission[]
  >([]);
  const [studentMyQuestions, setStudentMyQuestions] = useState<SpiritualQuestion[]>([]);
  const [publicFaqQuestions, setPublicFaqQuestions] = useState<SpiritualQuestion[]>([]);
  const [chatGroupRooms, setChatGroupRooms] = useState<StudentChatRoom[]>([]);
  const [chatDirectRooms, setChatDirectRooms] = useState<StudentChatRoom[]>([]);
  const [chatReadMap, setChatReadMap] = useState<Record<string, number>>({});

  // Super Admin state for Modules #2, #3, #4, #5
  const [adminCertificates, setAdminCertificates] = useState<StudentCertificate[]>([]);
  const [adminAssignments, setAdminAssignments] = useState<Assignment[]>([]);
  const [adminAssignmentSubmissions, setAdminAssignmentSubmissions] = useState<
    AssignmentSubmission[]
  >([]);
  const [adminContributions, setAdminContributions] = useState<MemberContribution[]>([]);
  const [adminPaymentSubmissions, setAdminPaymentSubmissions] = useState<
    StudentPaymentSubmission[]
  >([]);
  const [adminExpenses, setAdminExpenses] = useState<SchoolExpense[]>([]);
  const [adminPropertyItems, setAdminPropertyItems] = useState<PropertyItem[]>([]);
  const [adminPropertyLoans, setAdminPropertyLoans] = useState<PropertyLoan[]>([]);
  const [adminSpiritualQuestions, setAdminSpiritualQuestions] = useState<SpiritualQuestion[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [teacherAccessRequests, setTeacherAccessRequests] = useState<TeacherAccessRequest[]>([]);
  const [teacherAccounts, setTeacherAccounts] = useState<TeacherAccount[]>([]);
  const [pinResetRequests, setPinResetRequests] = useState<PinResetRequest[]>([]);
  const [studentDelegate, setStudentDelegate] = useState<StudentDelegate | null>(null);
  const [adminStudentDelegates, setAdminStudentDelegates] = useState<StudentDelegate[]>([]);
  const [adminClassSessionLogs, setAdminClassSessionLogs] = useState<ClassSessionLog[]>([]);
  const [adminContactMessages, setAdminContactMessages] = useState<ContactMessage[]>([]);

  // Teacher Portal state (scoped for active teachers on /#/teacher)
  const [ownTeacherProfile, setOwnTeacherProfile] = useState<TeacherRecord | null>(null);
  const [ownTeacherAccessRequest, setOwnTeacherAccessRequest] =
    useState<TeacherAccessRequest | null>(null);
  const [teacherSession, setTeacherSession] = useState<TeacherSession | null>(null);
  const [teacherAccount, setTeacherAccount] = useState<TeacherAccount | null>(null);
  const [persistedPendingTeacherUid, setPersistedPendingTeacherUid] = useState<string | null>(null);
  const [pendingTeacherAccount, setPendingTeacherAccount] = useState<TeacherAccount | null>(null);
  const [teacherExams, setTeacherExams] = useState<Exam[]>([]);
  const [teacherExamSubmissions, setTeacherExamSubmissions] = useState<ExamSubmission[]>([]);
  const [teacherResults, setTeacherResults] = useState<StudentAnnualResult[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<Assignment[]>([]);
  const [teacherAssignmentSubmissions, setTeacherAssignmentSubmissions] = useState<
    AssignmentSubmission[]
  >([]);
  const [teacherSpiritualQuestions, setTeacherSpiritualQuestions] = useState<
    SpiritualQuestion[]
  >([]);
  const [teacherAttendance, setTeacherAttendance] = useState<AttendanceRecord[]>([]);
  const [teacherDelegateAttendance, setTeacherDelegateAttendance] = useState<AttendanceRecord[]>([]);
  const [teacherAbsenceRequests, setTeacherAbsenceRequests] = useState<AbsenceRequest[]>([]);
  const [teacherNotifications, setTeacherNotifications] = useState<StudentNotification[]>([]);
  const [teacherDelegates, setTeacherDelegates] = useState<StudentDelegate[]>([]);
  const [teacherClassSessionLogs, setTeacherClassSessionLogs] = useState<ClassSessionLog[]>([]);

  // Persistent Pending Student Session state
  const [persistedPendingUid, setPersistedPendingUid] = useState<string | null>(null);
  const [pendingStudentAccount, setPendingStudentAccount] = useState<StudentAccount | null>(null);

  // Super Admin Phone Auth & Strict 2-Device Limit state
  const [adminDeviceLock, setAdminDeviceLock] = useState<AdminDeviceLock | null>(null);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminDeviceStatus, setAdminDeviceStatus] = useState<
    'idle' | 'checking' | 'allowed' | 'blocked'
  >('idle');
  const [activeAdminPhoneUid, setActiveAdminPhoneUid] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('dtkm_admin_phone_uid');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const { approvedUid, pendingUid } = getPersistedStudentUid();
    if (approvedUid) {
      persistApprovedStudentUid(approvedUid);
      setStudentSession((prev) =>
        prev || {
          uid: approvedUid,
          phone: '',
          phoneKey: approvedUid.replace(/^stu_/, ''),
          fullName: '',
          baptismalName: '',
          ageGroup: 'kedamay',
          studyMode: 'regular',
          department: 'general',
          status: 'approved',
        }
      );
    } else if (pendingUid) {
      setPersistedPendingUid(pendingUid);
    }

    const persistedTeacher = getPersistedTeacherUid();
    if (persistedTeacher.approvedUid) {
      persistApprovedTeacherUid(persistedTeacher.approvedUid);
      setTeacherSession((prev) =>
        prev || {
          uid: persistedTeacher.approvedUid!,
          phoneKey: persistedTeacher.approvedUid!.replace(/^tea_/, ''),
          phone: '',
          firstName: '',
          fatherName: '',
          grandfatherName: '',
          fullName: '',
          baptismalName: '',
          gender: 'male',
          age: 18,
          educationLevel: '',
          specialization: '',
          experienceYears: 0,
          previousServiceChurch: '',
          email: '',
          address: '',
          assignedClasses: ['kedamay'],
          assignedSubjects: [],
          notes: '',
          status: 'approved',
        }
      );
    } else if (persistedTeacher.pendingUid) {
      setPersistedPendingTeacherUid(persistedTeacher.pendingUid);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    const nextHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', `/${nextHash}`);
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const identity = await resolveAdminIdentity(
            currentUser.uid,
            currentUser.email,
            currentUser.emailVerified
          );
          setIsAdmin(identity.isAdmin);
          setAdminRole(identity.role);
          setAdminUidMap(identity.uidMap);
          if (identity.isAdmin) {
            setAdminDeviceStatus((prev) => (prev === 'allowed' ? 'allowed' : 'checking'));
          } else {
            setAdminDeviceStatus('idle');
            setClientAdminAccount(null);
          }
        } catch {
          setIsAdmin(false);
          setAdminRole(null);
          setAdminUidMap(null);
          setClientAdminAccount(null);
          setAdminDeviceStatus('idle');
        }
      } else {
        setIsAdmin(false);
        setAdminRole(null);
        setAdminUidMap(null);
        setClientAdminAccount(null);
        setAdminDeviceStatus('idle');
        setAdminDeviceLock(null);
        setAdminAccounts([]);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Strict 2-device enforcement & live revocation listener for Super Admin & Client Admin
  useEffect(() => {
    if (authLoading || !user || !isAdmin || !adminRole) {
      setAdminDeviceStatus('idle');
      setAdminDeviceLock(null);
      return;
    }

    let cancelled = false;
    const currentDeviceId = getOrCreateDeviceId();
    setAdminDeviceStatus((prev) => (prev === 'allowed' ? 'allowed' : 'checking'));

    if (adminRole === 'super_admin') {
      ensureAdminDeviceSlot(activeAdminPhoneUid)
        .then((res) => {
          if (cancelled) return;
          setAdminDeviceLock((prev) =>
            prev
              ? { ...prev, authorizedDevices: res.devices }
              : {
                  id: 'primary_super_admin',
                  ownerEmail: BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
                  authorizedDevices: res.devices,
                  maxDevices: MAX_ADMIN_DEVICES,
                }
          );
          setAdminDeviceStatus(res.allowed ? 'allowed' : 'blocked');
        })
        .catch(() => {
          if (!cancelled) {
            setAdminDeviceStatus('blocked');
          }
        });

      const unsubLock = subscribeAdminDeviceLock(
        (lock) => {
          if (cancelled) return;
          setAdminDeviceLock(lock);
          if (!lock) return;
          const devices = Array.isArray(lock.authorizedDevices) ? lock.authorizedDevices : [];
          const hasCurrent = devices.some((d) => d.deviceId === currentDeviceId);
          if (!hasCurrent) {
            setAdminDeviceStatus((prev) => {
              if (prev === 'allowed') return 'blocked';
              if (devices.length >= MAX_ADMIN_DEVICES) return 'blocked';
              return prev;
            });
          } else {
            setAdminDeviceStatus('allowed');
          }
        },
        () => {
          // Keep current gate state on transient read error
        }
      );

      return () => {
        cancelled = true;
        unsubLock();
      };
    }

    // Client Admin 2-device enforcement & real-time revocation listener
    const clientAccountId = adminUidMap?.accountId;
    if (!clientAccountId) {
      setAdminDeviceStatus('blocked');
      return;
    }

    ensureClientAdminDeviceSlot(clientAccountId)
      .then((res) => {
        if (cancelled) return;
        setAdminDeviceLock({
          id: clientAccountId,
          ownerEmail: (user.email || '').toLowerCase(),
          authorizedDevices: res.devices,
          maxDevices: MAX_ADMIN_DEVICES,
        });
        setAdminDeviceStatus(res.allowed ? 'allowed' : 'blocked');
      })
      .catch(() => {
        if (!cancelled) {
          setAdminDeviceStatus('blocked');
        }
      });

    const unsubClientAcc = subscribeAdminAccountById(
      clientAccountId,
      (acc) => {
        if (cancelled) return;
        setClientAdminAccount(acc);
        if (!acc || acc.status !== 'approved') {
          setIsAdmin(false);
          setAdminRole(null);
          setAdminUidMap(null);
          setAdminDeviceStatus('idle');
          return;
        }
        const devices = Array.isArray(acc.authorizedDevices) ? acc.authorizedDevices : [];
        setAdminDeviceLock({
          id: acc.id,
          ownerEmail: acc.ownerEmail,
          authorizedDevices: devices,
          maxDevices: MAX_ADMIN_DEVICES,
        });
        const hasCurrent = devices.some((d) => d.deviceId === currentDeviceId);
        if (!hasCurrent) {
          setAdminDeviceStatus((prev) => {
            if (prev === 'allowed') return 'blocked';
            if (devices.length >= MAX_ADMIN_DEVICES) return 'blocked';
            return prev;
          });
        } else {
          setAdminDeviceStatus('allowed');
        }
      },
      () => {
        // Keep current gate state on transient read error
      }
    );

    return () => {
      cancelled = true;
      unsubClientAcc();
    };
  }, [authLoading, user, isAdmin, adminRole, adminUidMap?.accountId, activeAdminPhoneUid]);

  // Re-verify persisted phone+password student session in real time against Firestore
  useEffect(() => {
    const savedUid =
      studentSession?.uid || window.localStorage.getItem('dtkm_student_uid');
    if (!savedUid) return;
    const unsub = subscribeStudentAccountById(
      savedUid,
      (acc) => {
        if (acc && acc.status === 'approved') {
          persistApprovedStudentUid(acc.id);
          setPendingStudentAccount(null);
          setPersistedPendingUid(null);
          setStudentAccount(acc);
          setStudentSession(toStudentSession(acc));
        } else {
          persistApprovedStudentUid(null);
          setStudentAccount(null);
          setStudentSession(null);
        }
      },
      () => {
        persistApprovedStudentUid(null);
        setStudentAccount(null);
        setStudentSession(null);
      }
    );
    return () => unsub();
  }, [studentSession?.uid]);

  // Live subscription for pending student registration so the website auto-unlocks upon approval
  useEffect(() => {
    if (studentSession?.status === 'approved' || !persistedPendingUid) return;
    const unsub = subscribeStudentAccountById(
      persistedPendingUid,
      (acc) => {
        if (!acc) {
          persistPendingStudentUid(null);
          setPersistedPendingUid(null);
          setPendingStudentAccount(null);
          return;
        }
        if (acc.status === 'approved') {
          persistApprovedStudentUid(acc.id);
          setPersistedPendingUid(null);
          setPendingStudentAccount(null);
          setStudentAccount(acc);
          setStudentSession(toStudentSession(acc));
        } else {
          setPendingStudentAccount(acc);
        }
      },
      () => {
        // Ignore transient offline read error
      }
    );
    return () => unsub();
  }, [persistedPendingUid, studentSession?.status]);

  const activeTrackedStudentUid = studentSession?.uid || pendingStudentAccount?.id || null;
  const activeTrackedUidRef = useRef<string | null>(null);
  const unsyncedStudentSecondsRef = useRef<number>(0);

  const flushPendingStudentTime = useCallback((uidOverride?: string | null, minSeconds = 1) => {
    const uid = uidOverride ?? activeTrackedUidRef.current;
    const wholeSeconds = Math.floor(unsyncedStudentSecondsRef.current);
    if (!uid || wholeSeconds < minSeconds) return;
    unsyncedStudentSecondsRef.current -= wholeSeconds;
    void flushStudentActiveTime(uid, wholeSeconds);
  }, []);

  useEffect(() => {
    if (!activeTrackedStudentUid) {
      activeTrackedUidRef.current = null;
      unsyncedStudentSecondsRef.current = 0;
      return;
    }

    activeTrackedUidRef.current = activeTrackedStudentUid;
    unsyncedStudentSecondsRef.current = 0;

    try {
      const visitKey = `dtkm_stu_visit_${activeTrackedStudentUid}`;
      if (!window.sessionStorage.getItem(visitKey)) {
        window.sessionStorage.setItem(visitKey, String(Date.now()));
        void recordStudentSessionStart(activeTrackedStudentUid);
      }
    } catch {
      // Ignore sessionStorage errors
    }

    let lastTickMs = Date.now();
    const timer = window.setInterval(() => {
      const nowMs = Date.now();
      const deltaMs = nowMs - lastTickMs;
      lastTickMs = nowMs;

      if (document.visibilityState !== 'visible') return;
      // Ignore device sleep / long tab-throttle jumps (>15s) so hours/minutes stay accurate
      if (deltaMs > 0 && deltaMs <= 15_000) {
        unsyncedStudentSecondsRef.current += deltaMs / 1000;
        if (unsyncedStudentSecondsRef.current >= 60) {
          flushPendingStudentTime(activeTrackedStudentUid, 15);
        }
      }
    }, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingStudentTime(activeTrackedStudentUid, 3);
      } else {
        lastTickMs = Date.now();
      }
    };

    const handlePageHide = () => {
      flushPendingStudentTime(activeTrackedStudentUid, 3);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      flushPendingStudentTime(activeTrackedStudentUid, 3);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [activeTrackedStudentUid, flushPendingStudentTime]);

  // Re-verify persisted phone+password teacher session in real time against Firestore
  useEffect(() => {
    const savedUid =
      teacherSession?.uid || window.localStorage.getItem('dtkm_teacher_uid');
    if (!savedUid) return;
    const unsub = subscribeTeacherAccountById(
      savedUid,
      (acc) => {
        if (acc && acc.status === 'approved') {
          persistApprovedTeacherUid(acc.id);
          setPendingTeacherAccount(null);
          setPersistedPendingTeacherUid(null);
          setTeacherAccount(acc);
          setTeacherSession(toTeacherSession(acc));
        } else {
          persistApprovedTeacherUid(null);
          setTeacherAccount(null);
          setTeacherSession(null);
        }
      },
      () => {
        persistApprovedTeacherUid(null);
        setTeacherAccount(null);
        setTeacherSession(null);
      }
    );
    return () => unsub();
  }, [teacherSession?.uid]);

  // Live subscription for pending phone teacher registration so /#/teacher auto-unlocks upon approval
  useEffect(() => {
    if (teacherSession?.status === 'approved' || !persistedPendingTeacherUid) return;
    const unsub = subscribeTeacherAccountById(
      persistedPendingTeacherUid,
      (acc) => {
        if (!acc) {
          persistPendingTeacherUid(null);
          setPersistedPendingTeacherUid(null);
          setPendingTeacherAccount(null);
          return;
        }
        if (acc.status === 'approved') {
          persistApprovedTeacherUid(acc.id);
          setPersistedPendingTeacherUid(null);
          setPendingTeacherAccount(null);
          setTeacherAccount(acc);
          setTeacherSession(toTeacherSession(acc));
        } else {
          setPendingTeacherAccount(acc);
        }
      },
      () => {
        // Ignore transient offline read error
      }
    );
    return () => unsub();
  }, [persistedPendingTeacherUid, teacherSession?.status]);

  const hasApprovedStudent = Boolean(
    studentSession && studentSession.status === 'approved'
  );
  const isStaffPortalRoute =
    route === 'admin' || route === 'teacher' || route.startsWith('dept/');
  const canLoadSchoolContent = hasApprovedStudent || isStaffPortalRoute;

  // Weekly class timetable, service roster, events, gallery & FAQs
  useEffect(() => {
    const unsubTimetables = subscribeClassTimetables(
      setClassTimetables,
      () => setClassTimetables([])
    );
    const unsubRosters = subscribeServiceRosters(
      setServiceRosters,
      () => setServiceRosters([])
    );
    const unsubEvents = subscribeEvents(
      setDbEvents,
      () => setDbEvents([])
    );
    const unsubGallery = subscribeGalleryPhotos(
      setGalleryPhotos,
      () => setGalleryPhotos([])
    );
    const unsubFaqQa = subscribePublicFaqQuestions(
      setPublicFaqQuestions,
      () => setPublicFaqQuestions([])
    );
    const unsubClassCurricula = subscribeClassCurricula(
      (items) => syncDynamicClassCurricula(items, true),
      () => syncDynamicClassCurricula([], true)
    );
    const unsubMarkSchemes = subscribeSubjectMarkSchemes(
      (items) => syncDynamicMarkSchemes(items),
      () => syncDynamicMarkSchemes([])
    );
    return () => {
      unsubTimetables();
      unsubRosters();
      unsubEvents();
      unsubGallery();
      unsubFaqQa();
      unsubClassCurricula();
      unsubMarkSchemes();
    };
  }, []);

  // Content subscriptions — ONLY active for approved students or Admin/Department portals
  useEffect(() => {
    if (authLoading) return;
    if (!canLoadSchoolContent) {
      setDbTeachings([]);
      setDbMezmurs([]);
      setPublishedExams([]);
      setStudentNotifications([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 2) setDataLoading(false);
    };

    const unsubTeachings = subscribeTeachings(
      (items) => {
        setDbTeachings(items);
        markLoaded();
      },
      () => markLoaded()
    );
    const unsubMezmurs = subscribeMezmurs(
      (items) => {
        setDbMezmurs(items);
        markLoaded();
      },
      () => markLoaded()
    );
    const unsubExams = subscribePublishedExams(
      setPublishedExams,
      () => setPublishedExams([])
    );
    const unsubNotifications = subscribeActiveStudentNotifications(
      setStudentNotifications,
      () => setStudentNotifications([])
    );

    return () => {
      unsubTeachings();
      unsubMezmurs();
      unsubExams();
      unsubNotifications();
    };
  }, [authLoading, canLoadSchoolContent]);

  // Approved student's submissions & annual grades
  useEffect(() => {
    if (authLoading) return;

    const approvedStudentUid =
      studentSession && studentSession.status === 'approved' ? studentSession.uid : null;

    if (!approvedStudentUid) {
      setStudentSubmissions([]);
      setStudentResults([]);
      setStudentAttendance([]);
      setStudentAbsenceRequests([]);
      setStudentPersonalAlerts([]);
      setStudentCertificates([]);
      setOpenAssignments([]);
      setStudentAssignmentSubmissions([]);
      setStudentContributions([]);
      setStudentPaymentSubmissions([]);
      setStudentMyQuestions([]);
      setStudentDelegate(null);
      return;
    }

    const unsubSubs = subscribeStudentSubmissions(
      approvedStudentUid,
      setStudentSubmissions,
      () => setStudentSubmissions([])
    );
    const unsubResults = subscribeStudentOwnResults(
      approvedStudentUid,
      null,
      setStudentResults,
      () => setStudentResults([])
    );
    const unsubAttendance = subscribeStudentOwnAttendance(
      approvedStudentUid,
      setStudentAttendance,
      () => setStudentAttendance([])
    );
    const unsubAbsenceRequests = subscribeStudentAbsenceRequests(
      approvedStudentUid,
      setStudentAbsenceRequests,
      () => setStudentAbsenceRequests([])
    );
    const unsubPersonalAlerts = subscribeStudentPersonalAlerts(
      approvedStudentUid,
      setStudentPersonalAlerts,
      () => setStudentPersonalAlerts([])
    );
    const unsubCerts = subscribeStudentCertificates(
      approvedStudentUid,
      setStudentCertificates,
      () => setStudentCertificates([])
    );
    const unsubOpenAssign = subscribeOpenAssignments(
      setOpenAssignments,
      () => setOpenAssignments([])
    );
    const unsubAssignSubs = subscribeStudentAssignmentSubmissions(
      approvedStudentUid,
      setStudentAssignmentSubmissions,
      () => setStudentAssignmentSubmissions([])
    );
    const unsubContribs = subscribeStudentContributions(
      approvedStudentUid,
      setStudentContributions,
      () => setStudentContributions([])
    );
    const unsubPaymentSubs = subscribeStudentPaymentSubmissions(
      approvedStudentUid,
      setStudentPaymentSubmissions,
      () => setStudentPaymentSubmissions([])
    );
    const unsubMyQa = subscribeStudentSpiritualQuestions(
      approvedStudentUid,
      setStudentMyQuestions,
      () => setStudentMyQuestions([])
    );
    const unsubDelegate = subscribeStudentDelegateById(
      approvedStudentUid,
      setStudentDelegate,
      () => setStudentDelegate(null)
    );

    return () => {
      unsubSubs();
      unsubResults();
      unsubAttendance();
      unsubAbsenceRequests();
      unsubPersonalAlerts();
      unsubCerts();
      unsubOpenAssign();
      unsubAssignSubs();
      unsubContribs();
      unsubPaymentSubs();
      unsubMyQa();
      unsubDelegate();
    };
  }, [authLoading, studentSession]);

  // Real-time Student Chat room subscriptions & per-room read state for approved students
  const chatReadStorageKey =
    studentSession?.status === 'approved' && studentSession.uid
      ? `dtkm_chat_read_${studentSession.uid}`
      : '';

  useEffect(() => {
    if (!chatReadStorageKey) {
      setChatReadMap({});
      return;
    }
    try {
      const raw = window.localStorage.getItem(chatReadStorageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      if (parsed && typeof parsed === 'object') {
        const clean: Record<string, number> = {};
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            clean[k] = v;
          }
        }
        setChatReadMap(clean);
      } else {
        setChatReadMap({});
      }
    } catch {
      setChatReadMap({});
    }
  }, [chatReadStorageKey]);

  const markChatRoomRead = useCallback(
    (roomId: string, atMs?: number) => {
      if (!chatReadStorageKey || !roomId) return;
      const targetMs = Math.max(Date.now(), atMs || 0);
      setChatReadMap((prev) => {
        if ((prev[roomId] || 0) >= targetMs) return prev;
        const next = { ...prev, [roomId]: targetMs };
        try {
          window.localStorage.setItem(chatReadStorageKey, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [chatReadStorageKey]
  );

  useEffect(() => {
    if (authLoading) return;
    const approvedUid =
      studentSession && studentSession.status === 'approved' ? studentSession.uid : null;
    if (!approvedUid) {
      setChatGroupRooms([]);
      setChatDirectRooms([]);
      return;
    }
    const classLevel = normalizeClassLevel(studentSession?.ageGroup || 'all');
    const unsubGroup = subscribeStudentGroupRooms(
      approvedUid,
      classLevel,
      setChatGroupRooms,
      () => setChatGroupRooms([])
    );
    const unsubDirect = subscribeStudentDirectRooms(
      approvedUid,
      setChatDirectRooms,
      () => setChatDirectRooms([])
    );
    return () => {
      unsubGroup();
      unsubDirect();
    };
  }, [authLoading, studentSession?.uid, studentSession?.status, studentSession?.ageGroup]);

  const unreadChatCount = useMemo(() => {
    if (!studentSession || studentSession.status !== 'approved') return 0;
    let count = 0;
    for (const room of [...chatGroupRooms, ...chatDirectRooms]) {
      if (
        room.lastMessageText &&
        room.lastMessageAtMs > (chatReadMap[room.id] || 0) &&
        room.lastMessageSenderUid !== studentSession.uid
      ) {
        count += 1;
      }
    }
    return count;
  }, [chatGroupRooms, chatDirectRooms, chatReadMap, studentSession]);

  // Super Admin & Department Staff directory subscriptions
  useEffect(() => {
    if (authLoading || !user) {
      setAllRegistrations([]);
      setStudentAccounts([]);
      setStudentDirectory([]);
      setAdmins([]);
      setDepartmentMembers([]);
      setDepartmentLocks([]);
      setDeptAccessRequests([]);
      setAdminNotifications([]);
      setEmailDispatches([]);
      setAdminExams([]);
      setAllAttendance([]);
      setAdminAbsenceRequests([]);
      setAllStudentResults([]);
      setAllExamSubmissions([]);
      setAdminCertificates([]);
      setAdminAssignments([]);
      setAdminAssignmentSubmissions([]);
      setAdminContributions([]);
      setAdminExpenses([]);
      setAdminPropertyItems([]);
      setAdminPropertyLoans([]);
      setAdminSpiritualQuestions([]);
      setTeachers([]);
      setTeacherAccessRequests([]);
      setTeacherAccounts([]);
      setPinResetRequests([]);
      setAdminStudentDelegates([]);
      setAdminClassSessionLogs([]);
      setAdminContactMessages([]);
      setOwnTeacherProfile(null);
      setOwnTeacherAccessRequest(null);
      return;
    }
    const isSuperAdminActive = Boolean(
      isAdmin && adminRole === 'super_admin' && user.emailVerified
    );
    const hasAdminDashboardAccess = Boolean(
      isAdmin &&
        (adminRole === 'super_admin' || adminRole === 'client_admin') &&
        user.emailVerified &&
        adminDeviceStatus === 'allowed'
    );

    const unsubDirectory = user.emailVerified
      ? subscribeStudentDirectory(hasAdminDashboardAccess, setStudentDirectory, () =>
          setStudentDirectory([])
        )
      : (() => {
          setStudentDirectory([]);
          return () => {};
        })();

    const unsubOwnTeacherProfile = user.emailVerified
      ? subscribeOwnTeacherProfile(user.uid, setOwnTeacherProfile, () =>
          setOwnTeacherProfile(null)
        )
      : (() => {
          setOwnTeacherProfile(null);
          return () => {};
        })();

    const unsubOwnTeacherReq = user.emailVerified
      ? subscribeOwnTeacherAccessRequest(user.uid, setOwnTeacherAccessRequest, () =>
          setOwnTeacherAccessRequest(null)
        )
      : (() => {
          setOwnTeacherAccessRequest(null);
          return () => {};
        })();

    if (!hasAdminDashboardAccess) {
      setAllRegistrations([]);
      setStudentAccounts([]);
      setAdmins([]);
      setDepartmentLocks([]);
      setDeptAccessRequests([]);
      setAdminNotifications([]);
      setEmailDispatches([]);
      setAdminExams([]);
      setAllAttendance([]);
      setAdminAbsenceRequests([]);
      setAllStudentResults([]);
      setAllExamSubmissions([]);
      setAdminCertificates([]);
      setAdminAssignments([]);
      setAdminAssignmentSubmissions([]);
      setAdminContributions([]);
      setAdminExpenses([]);
      setAdminPropertyItems([]);
      setAdminPropertyLoans([]);
      setAdminSpiritualQuestions([]);
      setTeachers([]);
      setTeacherAccessRequests([]);
      setTeacherAccounts([]);
      setPinResetRequests([]);
      setAdminStudentDelegates([]);
      setAdminClassSessionLogs([]);
      setAdminContactMessages([]);
      setAdminAccounts([]);
      if (!isAdmin) {
        const unsubOwnDepts = subscribeUserDepartmentMemberships(user.uid, setDepartmentMembers);
        return () => {
          unsubDirectory();
          unsubOwnTeacherProfile();
          unsubOwnTeacherReq();
          unsubOwnDepts();
        };
      }
      setDepartmentMembers([]);
      return () => {
        unsubDirectory();
        unsubOwnTeacherProfile();
        unsubOwnTeacherReq();
      };
    }

    const unsubRegs = subscribeAllRegistrations(setAllRegistrations);
    const unsubStudents = subscribeAllStudentAccounts(setStudentAccounts, () =>
      setStudentAccounts([])
    );
    const unsubAdmins = isSuperAdminActive
      ? subscribeAdmins(setAdmins)
      : (() => {
          setAdmins([]);
          return () => {};
        })();
    const unsubDeptMembers = isSuperAdminActive
      ? subscribeAllDepartmentMembers(setDepartmentMembers)
      : (() => {
          setDepartmentMembers([]);
          return () => {};
        })();
    const unsubLocks = isSuperAdminActive
      ? subscribeAllDepartmentLocks(setDepartmentLocks, () => setDepartmentLocks([]))
      : (() => {
          setDepartmentLocks([]);
          return () => {};
        })();
    const unsubReqs = isSuperAdminActive
      ? subscribeAllDeptAccessRequests(setDeptAccessRequests, () => setDeptAccessRequests([]))
      : (() => {
          setDeptAccessRequests([]);
          return () => {};
        })();
    const unsubAdminNotifs = subscribeAllStudentNotifications(setAdminNotifications, () =>
      setAdminNotifications([])
    );
    const unsubEmailDispatches = isSuperAdminActive
      ? subscribeAllEmailDispatches(setEmailDispatches, () => setEmailDispatches([]))
      : (() => {
          setEmailDispatches([]);
          return () => {};
        })();
    const unsubAdminExams = subscribeExamsForStaff(
      user.email || BOOTSTRAPPED_ADMIN_EMAIL,
      true,
      setAdminExams,
      () => setAdminExams([])
    );
    const unsubAllAttendance = subscribeAllAttendance(
      setAllAttendance,
      () => setAllAttendance([]),
      1500
    );
    const unsubAdminAbsences = subscribeAllAbsenceRequests(
      setAdminAbsenceRequests,
      () => setAdminAbsenceRequests([]),
      300
    );
    const unsubAllResults = subscribeStudentResultsForStaff(
      user.email || BOOTSTRAPPED_ADMIN_EMAIL,
      true,
      setAllStudentResults,
      () => setAllStudentResults([])
    );
    const unsubAllSubmissions = subscribeSubmissionsForStaff(
      user.email || BOOTSTRAPPED_ADMIN_EMAIL,
      true,
      setAllExamSubmissions,
      () => setAllExamSubmissions([])
    );
    const adminEmail = user.email || BOOTSTRAPPED_ADMIN_EMAIL;
    const unsubAdminCerts = subscribeCertificatesForStaff(
      adminEmail,
      true,
      setAdminCertificates,
      () => setAdminCertificates([])
    );
    const unsubAdminAssign = subscribeAssignmentsForStaff(
      adminEmail,
      true,
      setAdminAssignments,
      () => setAdminAssignments([])
    );
    const unsubAdminAssignSubs = subscribeAssignmentSubmissionsForStaff(
      adminEmail,
      true,
      setAdminAssignmentSubmissions,
      () => setAdminAssignmentSubmissions([])
    );
    const unsubAdminContribs = subscribeContributionsForStaff(
      adminEmail,
      true,
      setAdminContributions,
      () => setAdminContributions([])
    );
    const unsubAdminPaymentSubs = subscribeFinancePaymentSubmissions(
      setAdminPaymentSubmissions,
      () => setAdminPaymentSubmissions([])
    );
    const unsubAdminExpenses = subscribeExpensesForStaff(
      adminEmail,
      true,
      setAdminExpenses,
      () => setAdminExpenses([])
    );
    const unsubAdminPropItems = subscribePropertyItems(
      setAdminPropertyItems,
      () => setAdminPropertyItems([])
    );
    const unsubAdminPropLoans = subscribePropertyLoans(
      setAdminPropertyLoans,
      () => setAdminPropertyLoans([])
    );
    const unsubAdminQa = subscribeSpiritualQuestionsForStaff(
      adminEmail,
      true,
      setAdminSpiritualQuestions,
      () => setAdminSpiritualQuestions([])
    );
    const unsubTeachers = subscribeTeachers(setTeachers, () => setTeachers([]));
    const unsubTeacherReqs = subscribeAllTeacherAccessRequests(setTeacherAccessRequests, () =>
      setTeacherAccessRequests([])
    );
    const unsubTeacherAccounts = subscribeAllTeacherAccounts(setTeacherAccounts, () =>
      setTeacherAccounts([])
    );
    const unsubPinResetRequests = subscribePinResetRequests(setPinResetRequests, () =>
      setPinResetRequests([])
    );
    const unsubAdminDelegates = subscribeAllStudentDelegates(true, setAdminStudentDelegates, () =>
      setAdminStudentDelegates([])
    );
    const unsubAdminClassLogs = subscribeClassSessionLogs(
      { scope: 'all' },
      setAdminClassSessionLogs,
      () => setAdminClassSessionLogs([])
    );
    const unsubContactMessages = subscribeContactMessages(
      setAdminContactMessages,
      () => setAdminContactMessages([])
    );
    const unsubAdminAccounts = isSuperAdminActive
      ? subscribeAllAdminAccounts(setAdminAccounts, () => setAdminAccounts([]))
      : (() => {
          setAdminAccounts([]);
          return () => {};
        })();
    return () => {
      unsubDirectory();
      unsubOwnTeacherProfile();
      unsubOwnTeacherReq();
      unsubRegs();
      unsubStudents();
      unsubAdmins();
      unsubDeptMembers();
      unsubLocks();
      unsubReqs();
      unsubAdminNotifs();
      unsubEmailDispatches();
      unsubAdminExams();
      unsubAllAttendance();
      unsubAdminAbsences();
      unsubAllResults();
      unsubAllSubmissions();
      unsubAdminCerts();
      unsubAdminAssign();
      unsubAdminAssignSubs();
      unsubAdminContribs();
      unsubAdminPaymentSubs();
      unsubAdminExpenses();
      unsubAdminPropItems();
      unsubAdminPropLoans();
      unsubAdminQa();
      unsubTeachers();
      unsubTeacherReqs();
      unsubTeacherAccounts();
      unsubPinResetRequests();
      unsubAdminDelegates();
      unsubAdminClassLogs();
      unsubContactMessages();
      unsubAdminAccounts();
    };
  }, [authLoading, user, isAdmin, adminRole, adminDeviceStatus]);

  // Non-PII student directory subscription for approved phone-registered teachers and approved students (classmate chat)
  useEffect(() => {
    if (studentSession?.status === 'approved') {
      void ensureStudentSelfDirectoryEntry(studentSession);
    }
    if (authLoading || user?.emailVerified) return;
    const isPhoneTeacher = route === 'teacher' && teacherSession?.status === 'approved';
    const isApprovedStudent = studentSession?.status === 'approved';
    if (!isPhoneTeacher && !isApprovedStudent) return;
    const unsubDir = subscribeStudentDirectory(false, setStudentDirectory, () =>
      setStudentDirectory([])
    );
    return () => unsubDir();
  }, [authLoading, user?.emailVerified, route, teacherSession?.status, studentSession]);

  // Keep studentDirectory synced with approved studentAccounts when an active admin is signed in
  useEffect(() => {
    if (
      authLoading ||
      !user?.emailVerified ||
      !isAdmin ||
      adminDeviceStatus !== 'allowed' ||
      studentAccounts.length === 0
    ) {
      return;
    }
    void syncApprovedStudentsToDirectory(user.uid, studentAccounts, studentDirectory);
  }, [authLoading, user, isAdmin, adminDeviceStatus, studentAccounts, studentDirectory]);

  // Teacher Portal subscriptions — active on /#/teacher for verified Google teachers/admin or approved phone teachers
  useEffect(() => {
    const isBootstrapped = Boolean(
      user &&
        user.emailVerified &&
        (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    const hasGoogleTeacherAccess = Boolean(
      !authLoading &&
        route === 'teacher' &&
        user &&
        user.emailVerified &&
        (isBootstrapped ||
          departmentMembers.some((dm) => dm.department === 'education_training') ||
          ownTeacherProfile?.status === 'active')
    );
    const hasPhoneTeacherAccess = Boolean(
      route === 'teacher' && teacherSession?.status === 'approved'
    );

    if (!hasGoogleTeacherAccess && !hasPhoneTeacherAccess) {
      setTeacherExams([]);
      setTeacherExamSubmissions([]);
      setTeacherResults([]);
      setTeacherAssignments([]);
      setTeacherAssignmentSubmissions([]);
      setTeacherSpiritualQuestions([]);
      setTeacherAttendance([]);
      setTeacherDelegateAttendance([]);
      setTeacherAbsenceRequests([]);
      setTeacherNotifications([]);
      setTeacherDelegates([]);
      setTeacherClassSessionLogs([]);
      return;
    }

    const useGlobalScope = hasGoogleTeacherAccess;
    const actorUid = hasGoogleTeacherAccess && user ? user.uid : teacherSession!.uid;
    const staffEmail =
      hasGoogleTeacherAccess && user ? user.email || '' : `${teacherSession!.uid}@dtkm.local`;

    const unsubTExams = subscribeExamsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherExams,
      () => setTeacherExams([])
    );
    const unsubTExamSubs = subscribeSubmissionsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherExamSubmissions,
      () => setTeacherExamSubmissions([])
    );
    const unsubTResults = subscribeStudentResultsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherResults,
      () => setTeacherResults([])
    );
    const unsubTAssign = subscribeAssignmentsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherAssignments,
      () => setTeacherAssignments([])
    );
    const unsubTAssignSubs = subscribeAssignmentSubmissionsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherAssignmentSubmissions,
      () => setTeacherAssignmentSubmissions([])
    );
    const unsubTQa = subscribeSpiritualQuestionsForStaff(
      staffEmail,
      useGlobalScope,
      setTeacherSpiritualQuestions,
      () => setTeacherSpiritualQuestions([])
    );
    const unsubTAtt = subscribeDeptAttendance(
      'education_training',
      staffEmail,
      useGlobalScope,
      setTeacherAttendance,
      () => setTeacherAttendance([]),
      500
    );
    const unsubTDelegateAtt = !useGlobalScope
      ? subscribeAllDelegateRecordedAttendance(
          setTeacherDelegateAttendance,
          () => setTeacherDelegateAttendance([])
        )
      : (() => {
          setTeacherDelegateAttendance([]);
          return () => {};
        })();
    const unsubTAbsences = subscribeAllAbsenceRequests(
      setTeacherAbsenceRequests,
      () => setTeacherAbsenceRequests([]),
      300,
      useGlobalScope
    );
    const unsubTNotifs = subscribeDeptStudentNotifications(
      actorUid,
      setTeacherNotifications,
      () => setTeacherNotifications([])
    );
    const unsubTDelegates = subscribeAllStudentDelegates(
      useGlobalScope,
      setTeacherDelegates,
      () => setTeacherDelegates([])
    );
    const unsubTClassLogs = subscribeClassSessionLogs(
      { scope: useGlobalScope ? 'all' : 'phone_staff' },
      setTeacherClassSessionLogs,
      () => setTeacherClassSessionLogs([])
    );

    return () => {
      unsubTExams();
      unsubTExamSubs();
      unsubTResults();
      unsubTAssign();
      unsubTAssignSubs();
      unsubTQa();
      unsubTAtt();
      unsubTDelegateAtt();
      unsubTAbsences();
      unsubTNotifs();
      unsubTDelegates();
      unsubTClassLogs();
    };
  }, [authLoading, route, user, departmentMembers, ownTeacherProfile?.status, teacherSession]);

  const mergedTeacherAttendance = useMemo(() => {
    if (teacherDelegateAttendance.length === 0) return teacherAttendance;
    const byId = new Map<string, AttendanceRecord>();
    for (const rec of teacherAttendance) byId.set(rec.id, rec);
    for (const rec of teacherDelegateAttendance) {
      if (!byId.has(rec.id)) byId.set(rec.id, rec);
    }
    return Array.from(byId.values()).sort((a, b) =>
      b.sessionDate.localeCompare(a.sessionDate)
    );
  }, [teacherAttendance, teacherDelegateAttendance]);

  const effectiveTeachings: Teaching[] = dbTeachings;
  const effectiveMezmurs: Mezmur[] = dbMezmurs;
  const effectiveEvents: ChurchEvent[] = dbEvents;

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    if (isAdmin) {
      try {
        if (adminRole === 'client_admin' && adminUidMap?.accountId) {
          await removeClientAdminDeviceSlot(adminUidMap.accountId, getOrCreateDeviceId());
        } else {
          await removeAdminDeviceSlot(getOrCreateDeviceId(), adminAccounts);
        }
      } catch {
        // Ignore transient offline errors on sign out
      }
      try {
        window.localStorage.removeItem('dtkm_admin_phone_uid');
      } catch {
        // Ignore storage errors
      }
      setActiveAdminPhoneUid(null);
      setAdminDeviceStatus('idle');
      setAdminDeviceLock(null);
      setAdminAccounts([]);
      setAdminRole(null);
      setAdminUidMap(null);
      setClientAdminAccount(null);
    }
    await signOut(auth);
  };

  const ensureBootstrappedAdminPopup = async () => {
    const current = auth.currentUser;
    const isAlreadySuper = Boolean(
      current?.emailVerified &&
        (current.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    if (isAlreadySuper) return;
    const cred = await signInWithPopup(auth, googleProvider);
    const signedEmail = (cred.user.email || '').toLowerCase();
    if (!cred.user.emailVerified || signedEmail !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      await signOut(auth);
      throw new Error(
        `የዋና አስተዳዳሪ ማረጋገጫ የሚሰራው በዋናው Google መለያ (${BOOTSTRAPPED_ADMIN_EMAIL}) ብቻ ነው።`
      );
    }
  };

  const ensureClientAdminGooglePopup = async (
    expectedGoogleEmail?: string,
    expectedGoogleUid?: string
  ) => {
    const current = auth.currentUser;
    const curEmail = (current?.email || '').toLowerCase();
    const curVerified = Boolean(current?.emailVerified);
    const matchesExisting =
      curVerified &&
      curEmail !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      (!expectedGoogleUid || current?.uid === expectedGoogleUid) &&
      (!expectedGoogleEmail || curEmail === expectedGoogleEmail.toLowerCase());

    if (matchesExisting && current) return current;

    const cred = await signInWithPopup(auth, googleProvider);
    const signedEmail = (cred.user.email || '').toLowerCase();
    if (!cred.user.emailVerified) {
      await signOut(auth);
      throw new Error('የGoogle መለያው ኢሜይል አልተረጋገጠም።');
    }
    if (signedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      await signOut(auth);
      throw new Error(
        `«${BOOTSTRAPPED_ADMIN_EMAIL}» የዋና አስተዳዳሪ (Super Admin) መለያ ነው። ለClient አስተዳዳሪ እባክዎ ሌላ የGoogle መለያ ይምረጡ።`
      );
    }
    if (expectedGoogleUid && cred.user.uid !== expectedGoogleUid) {
      await signOut(auth);
      throw new Error(
        `ይህ Client Admin መለያ የተያያዘው ከ${expectedGoogleEmail || 'ሌላ Google መለያ'} ጋር ነው። እባክዎ ትክክለኛውን Google መለያ ይምረጡ።`
      );
    }
    return cred.user;
  };

  const handleAdminPhoneLogin = async (phone: string, password: string) => {
    const acc = await verifyAdminPhoneCredentials(phone, password, 'super_admin');
    await ensureBootstrappedAdminPopup();
    try {
      window.localStorage.setItem('dtkm_admin_phone_uid', acc.id);
    } catch {
      // Ignore storage errors
    }
    setActiveAdminPhoneUid(acc.id);
    const slotRes = await ensureAdminDeviceSlot(acc.id);
    setAdminDeviceLock((prev) =>
      prev
        ? { ...prev, authorizedDevices: slotRes.devices }
        : {
            id: 'primary_super_admin',
            ownerEmail: BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
            authorizedDevices: slotRes.devices,
            maxDevices: MAX_ADMIN_DEVICES,
          }
    );
    if (!slotRes.allowed) {
      setAdminDeviceStatus('blocked');
      throw new Error(
        `ይህ የአስተዳዳሪ መለያ አስቀድሞ በ${MAX_ADMIN_DEVICES} መሣሪያዎች ላይ ተከፍቷል። ከ2 መሣሪያ በላይ መክፈት ወይም መሥራት አይቻልም።`
      );
    }
    setAdminDeviceStatus('allowed');
  };

  const handleAdminPhoneRegister = async (input: {
    fullName: string;
    baptismalName?: string;
    phone: string;
    password: string;
  }) => {
    await ensureBootstrappedAdminPopup();
    const acc = await registerAdminWithPhone(input);
    try {
      window.localStorage.setItem('dtkm_admin_phone_uid', acc.id);
    } catch {
      // Ignore storage errors
    }
    setActiveAdminPhoneUid(acc.id);
    setAdminDeviceStatus('allowed');
    setAdminDeviceLock((prev) =>
      prev
        ? { ...prev, authorizedDevices: acc.authorizedDevices }
        : {
            id: 'primary_super_admin',
            ownerEmail: BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
            authorizedDevices: acc.authorizedDevices,
            maxDevices: MAX_ADMIN_DEVICES,
          }
    );
    return acc;
  };

  const handleClientAdminLogin = async (
    phone: string,
    password: string
  ): Promise<{ ok: boolean; status: AdminAccountStatus; account: AdminAccount }> => {
    const acc = await verifyAdminPhoneCredentials(phone, password, 'client_admin');
    if (acc.status !== 'approved') {
      return { ok: false, status: acc.status, account: acc };
    }
    await ensureClientAdminGooglePopup(acc.googleEmail, acc.googleUid);
    const identity = await resolveAdminIdentity(
      auth.currentUser?.uid || '',
      auth.currentUser?.email,
      Boolean(auth.currentUser?.emailVerified)
    );
    if (!identity.isAdmin || identity.role !== 'client_admin') {
      throw new Error('የClient Admin ፍቃድዎ ገና በዋና አስተዳዳሪ (Super Admin) አልጸደቀም።');
    }
    setIsAdmin(true);
    setAdminRole('client_admin');
    setAdminUidMap(identity.uidMap);
    setClientAdminAccount(acc);
    try {
      window.localStorage.setItem('dtkm_admin_phone_uid', acc.id);
    } catch {
      // Ignore storage errors
    }
    setActiveAdminPhoneUid(acc.id);
    const slotRes = await ensureClientAdminDeviceSlot(acc.id);
    setAdminDeviceLock({
      id: acc.id,
      ownerEmail: acc.ownerEmail,
      authorizedDevices: slotRes.devices,
      maxDevices: MAX_ADMIN_DEVICES,
    });
    if (!slotRes.allowed) {
      setAdminDeviceStatus('blocked');
      throw new Error(
        `ይህ የClient አስተዳዳሪ መለያ አስቀድሞ በ${MAX_ADMIN_DEVICES} መሣሪያዎች ላይ ተከፍቷል። ከ2 መሣሪያ በላይ መክፈት ወይም መሥራት አይቻልም።`
      );
    }
    setAdminDeviceStatus('allowed');
    return { ok: true, status: 'approved', account: acc };
  };

  const handleClientAdminRegister = async (input: {
    fullName: string;
    baptismalName?: string;
    phone: string;
    password: string;
    assignedScope?: 'all' | OfficialDepartment;
    phoneVerified: boolean;
  }): Promise<AdminAccount> => {
    await ensureClientAdminGooglePopup();
    const created = await registerClientAdminWithPhone(input);
    // Keep non-approved user signed out cleanly so they see the Pending Approval confirmation screen
    await signOut(auth).catch(() => {});
    return created;
  };

  const handleRemoveAdminDevice = async (deviceId: string) => {
    if (adminRole === 'client_admin' && adminUidMap?.accountId) {
      await removeClientAdminDeviceSlot(adminUidMap.accountId, deviceId);
    } else {
      await removeAdminDeviceSlot(deviceId, adminAccounts);
    }
    if (deviceId === getOrCreateDeviceId()) {
      await handleSignOut();
    }
  };

  const handleRecheckAdminDeviceSlot = async () => {
    setAdminDeviceStatus('checking');
    try {
      if (adminRole === 'client_admin' && adminUidMap?.accountId) {
        const slotRes = await ensureClientAdminDeviceSlot(adminUidMap.accountId);
        setAdminDeviceLock({
          id: adminUidMap.accountId,
          ownerEmail: (user?.email || '').toLowerCase(),
          authorizedDevices: slotRes.devices,
          maxDevices: MAX_ADMIN_DEVICES,
        });
        setAdminDeviceStatus(slotRes.allowed ? 'allowed' : 'blocked');
        return;
      }
      const slotRes = await ensureAdminDeviceSlot(activeAdminPhoneUid);
      setAdminDeviceLock((prev) =>
        prev
          ? { ...prev, authorizedDevices: slotRes.devices }
          : {
              id: 'primary_super_admin',
              ownerEmail: BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
              authorizedDevices: slotRes.devices,
              maxDevices: MAX_ADMIN_DEVICES,
            }
      );
      setAdminDeviceStatus(slotRes.allowed ? 'allowed' : 'blocked');
    } catch {
      setAdminDeviceStatus('blocked');
    }
  };

  const handleStudentSignInSuccess = useCallback((session: StudentSession) => {
    if (session.status === 'approved') {
      persistApprovedStudentUid(session.uid);
      setPersistedPendingUid(null);
      setPendingStudentAccount(null);
      setStudentSession(session);
    }
  }, []);

  const handlePendingStudentAccount = useCallback((account: StudentAccount) => {
    if (account.status === 'pending') {
      persistPendingStudentUid(account.id);
      setPersistedPendingUid(account.id);
      setPendingStudentAccount(account);
    }
  }, []);

  const handleClearPendingStudentAccount = useCallback(() => {
    persistPendingStudentUid(null);
    setPersistedPendingUid(null);
    setPendingStudentAccount(null);
  }, []);

  const handleStudentSignOut = useCallback(() => {
    flushPendingStudentTime(studentSession?.uid || pendingStudentAccount?.id || null, 1);
    try {
      if (studentSession?.uid) {
        window.sessionStorage.removeItem(`dtkm_stu_visit_${studentSession.uid}`);
      }
    } catch {
      // Ignore sessionStorage errors
    }
    persistApprovedStudentUid(null);
    persistPendingStudentUid(null);
    setPersistedPendingUid(null);
    setPendingStudentAccount(null);
    setStudentAccount(null);
    setStudentSession(null);
    if (!isStaffPortalRoute) {
      navigate('home');
    }
  }, [
    flushPendingStudentTime,
    isStaffPortalRoute,
    navigate,
    pendingStudentAccount?.id,
    studentSession?.uid,
  ]);

  const handleTeacherPhoneSignInSuccess = useCallback((session: TeacherSession) => {
    if (session.status === 'approved') {
      persistApprovedTeacherUid(session.uid);
      setPersistedPendingTeacherUid(null);
      setPendingTeacherAccount(null);
      setTeacherSession(session);
    }
  }, []);

  const handlePendingTeacherAccount = useCallback((account: TeacherAccount) => {
    if (account.status === 'pending') {
      persistPendingTeacherUid(account.id);
      setPersistedPendingTeacherUid(account.id);
      setPendingTeacherAccount(account);
    }
  }, []);

  const handleClearPendingTeacherAccount = useCallback(() => {
    persistPendingTeacherUid(null);
    setPersistedPendingTeacherUid(null);
    setPendingTeacherAccount(null);
  }, []);

  const handleTeacherPhoneSignOut = useCallback(() => {
    persistApprovedTeacherUid(null);
    persistPendingTeacherUid(null);
    setPersistedPendingTeacherUid(null);
    setPendingTeacherAccount(null);
    setTeacherAccount(null);
    setTeacherSession(null);
  }, []);

  if (route === 'admin') {
    return (
      <AdminDashboard
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        adminRole={adminRole}
        clientAdminProfile={clientAdminAccount}
        authLoading={authLoading}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onBackToSite={() => navigate('home')}
        onOpenDeptPortal={(dept) => navigate(`dept/${dept}`)}
        teachings={effectiveTeachings}
        mezmurs={effectiveMezmurs}
        events={effectiveEvents}
        registrations={allRegistrations}
        studentAccounts={studentAccounts}
        studentDirectory={studentDirectory}
        attendanceRecords={allAttendance}
        absenceRequests={adminAbsenceRequests}
        allStudentResults={allStudentResults}
        allExamSubmissions={allExamSubmissions}
        admins={admins}
        departmentMembers={departmentMembers}
        departmentLocks={departmentLocks}
        deptAccessRequests={deptAccessRequests}
        studentNotifications={adminNotifications}
        exams={adminExams}
        emailDispatches={emailDispatches}
        certificates={adminCertificates}
        assignments={adminAssignments}
        assignmentSubmissions={adminAssignmentSubmissions}
        contributions={adminContributions}
        paymentSubmissions={adminPaymentSubmissions}
        expenses={adminExpenses}
        propertyItems={adminPropertyItems}
        propertyLoans={adminPropertyLoans}
        spiritualQuestions={adminSpiritualQuestions}
        teachers={teachers}
        teacherAccessRequests={teacherAccessRequests}
        teacherAccounts={teacherAccounts}
        classTimetables={classTimetables}
        serviceRosters={serviceRosters}
        pinResetRequests={pinResetRequests}
        studentDelegates={adminStudentDelegates}
        classSessionLogs={adminClassSessionLogs}
        contactMessages={adminContactMessages}
        galleryPhotos={galleryPhotos}
        onOpenTeacherPortal={() => navigate('teacher')}
        adminDeviceStatus={adminDeviceStatus}
        adminDeviceLock={adminDeviceLock}
        adminAccounts={adminAccounts}
        onAdminPhoneLogin={handleAdminPhoneLogin}
        onAdminPhoneRegister={handleAdminPhoneRegister}
        onClientAdminLogin={handleClientAdminLogin}
        onClientAdminRegister={handleClientAdminRegister}
        onRemoveAdminDevice={handleRemoveAdminDevice}
        onRecheckAdminDeviceSlot={handleRecheckAdminDeviceSlot}
      />
    );
  }

  if (route === 'teacher') {
    return (
      <TeacherPortal
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onNavigate={navigate}
        teacherProfile={ownTeacherProfile}
        teacherAccessRequest={ownTeacherAccessRequest}
        teacherSession={teacherSession}
        teacherAccount={teacherAccount}
        pendingTeacherAccount={pendingTeacherAccount}
        onTeacherPhoneAuthSuccess={handleTeacherPhoneSignInSuccess}
        onPendingTeacherAccount={handlePendingTeacherAccount}
        onClearPendingTeacherAccount={handleClearPendingTeacherAccount}
        onTeacherPhoneSignOut={handleTeacherPhoneSignOut}
        userDepartmentMemberships={departmentMembers}
        teachings={effectiveTeachings}
        events={effectiveEvents}
        classTimetables={classTimetables}
        serviceRosters={serviceRosters}
        studentDirectory={studentDirectory}
        exams={teacherExams}
        examSubmissions={teacherExamSubmissions}
        studentResults={teacherResults}
        assignments={teacherAssignments}
        assignmentSubmissions={teacherAssignmentSubmissions}
        spiritualQuestions={teacherSpiritualQuestions}
        teacherAttendance={mergedTeacherAttendance}
        absenceRequests={teacherAbsenceRequests}
        teacherNotifications={teacherNotifications}
        studentDelegates={teacherDelegates}
        classSessionLogs={teacherClassSessionLogs}
      />
    );
  }

  if (route.startsWith('dept/')) {
    const activeDept = route.slice(5) as OfficialDepartment;
    return (
      <DepartmentPortal
        dept={activeDept}
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onNavigate={navigate}
        teachings={effectiveTeachings}
        mezmurs={effectiveMezmurs}
        events={effectiveEvents}
        registrations={allRegistrations}
        studentDirectory={studentDirectory}
        userDepartmentMemberships={departmentMembers}
      />
    );
  }

  return (
    <PublicSite
      currentPage={route as Exclude<PageRoute, 'admin' | 'teacher' | `dept/${OfficialDepartment}`>}
      onNavigate={navigate}
      lang={lang}
      user={user}
      onGoogleSignIn={handleGoogleSignIn}
      onSignOut={handleSignOut}
      studentSession={studentSession}
      studentAccount={studentAccount}
      studentDelegate={studentDelegate}
      onStudentSignInSuccess={handleStudentSignInSuccess}
      onStudentSignOut={handleStudentSignOut}
      teachings={effectiveTeachings}
      mezmurs={effectiveMezmurs}
      events={effectiveEvents}
      classTimetables={classTimetables}
      serviceRosters={serviceRosters}
      galleryPhotos={galleryPhotos}
      publishedExams={publishedExams}
      studentSubmissions={studentSubmissions}
      studentResults={studentResults}
      studentAttendance={studentAttendance}
      studentAbsenceRequests={studentAbsenceRequests}
      studentNotifications={studentNotifications}
      studentPersonalAlerts={studentPersonalAlerts}
      studentCertificates={studentCertificates}
      openAssignments={openAssignments}
      studentAssignmentSubmissions={studentAssignmentSubmissions}
      studentContributions={studentContributions}
      studentPaymentSubmissions={studentPaymentSubmissions}
      studentMyQuestions={studentMyQuestions}
      publicFaqQuestions={publicFaqQuestions}
      studentDirectory={studentDirectory}
      chatGroupRooms={chatGroupRooms}
      chatDirectRooms={chatDirectRooms}
      chatReadMap={chatReadMap}
      unreadChatCount={unreadChatCount}
      onMarkChatRoomRead={markChatRoomRead}
      dataLoading={dataLoading}
      pendingStudentAccount={pendingStudentAccount}
      onPendingStudentAccount={handlePendingStudentAccount}
      onClearPendingStudentAccount={handleClearPendingStudentAccount}
    />
  );
}

export default function App() {
  return (
    <div className="manuscript-theme">
      <ErrorBoundary>
        <AppContent />
        <OfflineIndicator />
      </ErrorBoundary>
    </div>
  );
}
