import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  Query,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  QuerySnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { STARTER_EVENTS } from '../data/starterContent';
import { DEPT_WORKSPACE_CONFIGS } from '../data/departmentWorkspaces';
import {
  AbsenceReasonCategory,
  AbsenceRequest,
  AbsenceRequestStatus,
  AccessCodeRole,
  AccessCodeStatus,
  AdminRecord,
  AgeGroup,
  AnnualSubjectKey,
  Assignment,
  AssignmentStatus,
  AssignmentSubmission,
  AssignmentTaskType,
  AttendanceRecord,
  AttendanceStatus,
  CertificateTargetLevel,
  CertificateType,
  ChurchEvent,
  ClassCurriculumDoc,
  ClassCurriculumSubject,
  ClassLevelKey,
  ClassSessionAttendanceFlag,
  ClassSessionLog,
  ClassTimetableEntry,
  ContactMessage,
  ContactMessageStatus,
  ContributionCategory,
  ContributionPaymentMethod,
  Department,
  DepartmentAccount,
  DepartmentAccountStatus,
  DepartmentLock,
  DepartmentMember,
  DepartmentSession,
  DeptAccessRequest,
  DeptAccessRequestStatus,
  DeptRecord,
  DeptRecordStatus,
  DocumentCategory,
  EmailDeliveryStatus,
  EmailDispatchChannel,
  EmailDispatchLog,
  EmailDispatchTriggerType,
  EventType,
  Exam,
  ExamClassLevel,
  ExamQuestion,
  ExamStatus,
  ExamSubmission,
  ExamSubmissionStatus,
  ExpenseCategory,
  GalleryPhoto,
  GalleryPhotoCategory,
  LibraryDocument,
  MarkSchemeComponent,
  MemberContribution,
  MemberRegistration,
  Mezmur,
  MezmurCategory,
  MonthlyDuesConfig,
  NotificationPriority,
  NotificationSender,
  OfficialDepartment,
  ParentAccount,
  ParentChildFullData,
  ParentComment,
  ParentCommentCategory,
  ParentCommentSenderRole,
  ParentRelationship,
  ParentSession,
  ParentStudentSummary,
  PaymentSubmissionChannel,
  PaymentTransactionLock,
  PinResetRequest,
  PinResetRequestStatus,
  PropertyItem,
  PropertyItemCategory,
  PropertyLoan,
  PropertyLoanStatus,
  RegistrationAccessCode,
  RegistrationPaymentConfig,
  RegistrationStatus,
  ResultVisibilityConfig,
  SchoolExpense,
  ServiceDutyRole,
  ServiceRosterEntry,
  SpiritualQuestion,
  SpiritualQuestionCategory,
  SpiritualQuestionStatus,
  StudentAccount,
  StudentAccountStatus,
  StudentAlert,
  StudentAlertType,
  StudentAnnualResult,
  StudentCertificate,
  StudentChatMessage,
  StudentChatRoom,
  StudentChatRoomType,
  StudentDelegate,
  StudentDelegateStatus,
  StudentDirectoryEntry,
  StudentGender,
  StudentNotification,
  StudentPaymentSubmission,
  StudentRegistrationProfile,
  StudentSession,
  StudentStudyMode,
  SubjectComponentScoresMap,
  SubjectMarkScheme,
  SubjectScoresMap,
  TeacherAccessRequest,
  TeacherAccessRequestStatus,
  TeacherAccount,
  TeacherAccountStatus,
  TeacherGender,
  TeacherRecord,
  TeacherSession,
  TeacherStatus,
  Teaching,
  TeachingCategory,
  TeachingStatus,
  TimetableDayType,
  UsernameIndexEntry,
} from '../types';
import { LIBRARY_REPOSITORY_SEEDS } from '../data/libraryRepositorySeeds';
import {
  computeScoreOutOf100,
  createEmptySubjectScores,
  makeMarkSchemeDocId,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  buildWelcomeApprovalContent,
  sendEmailsViaBackend,
} from './notificationEmailService';
import { getTodayIsoDate } from '../utils/ethiopianCalendar';
import {
  generateRandomSalt,
  generateReadableAccessCode,
  getAccessCodeDocId,
  hashDepartmentPasscode,
  hashDeptAccountPassword,
  hashStudentPassword,
  hashTeacherPassword,
  isValidIdString,
  LIMITS,
  normalizePhoneToKey,
  normalizeTransactionIdKey,
  sanitizeText,
  usernameToIndexId,
  validateAdminTeacherAccountUpdatePayload,
  validateAndNormalizeUsername,
  validateAssignmentPayload,
  validateAssignmentSubmissionPayload,
  validateAttendancePayload,
  validateCertificatePayload,
  validateClassCurriculumPayload,
  validateClassTimetablePayload,
  validateContactMessagePayload,
  validateContributionPayload,
  validateDepartmentAccountPayload,
  validateDeptAccessRequestPayload,
  validateDeptRecordPayload,
  validateEmailDispatchPayload,
  validateEventPayload,
  validateExamPayload,
  validateExamSubmissionPayload,
  validateExpensePayload,
  validateGalleryPhotoPayload,
  validateLibraryDocumentPayload,
  validateMezmurPayload,
  validatePaymentSubmissionPayload,
  validatePinResetRequestPayload,
  validatePropertyItemPayload,
  validatePropertyLoanPayload,
  validateRegistrationAccessCodePayload,
  validateRegistrationPayload,
  validateServiceRosterPayload,
  validateSpiritualQuestionPayload,
  validateStudentAccountPayload,
  validateAdminStudentDossierUpdatePayload,
  validateStudentAlertPayload,
  validateStudentDirectoryPayload,
  validateStudentNotificationPayload,
  validateStudentResubmitPayload,
  validateStudentResultPayload,
  validateStudentSelfUpdatePayload,
  validateSubjectMarkSchemePayload,
  validateTeacherAccessRequestPayload,
  validateTeacherAccountPayload,
  validateTeacherAccountResubmitPayload,
  validateTeacherAccountSelfUpdatePayload,
  validateTeacherPayload,
  validateTeachingPayload,
  validateAbsenceRequestPayload,
  validateStudentDelegatePayload,
  validateClassSessionLogPayload,
  buildDirectChatRoomId,
  validateStudentChatRoomPayload,
  validateStudentChatMessagePayload,
  validateParentAccountPayload,
  validateParentCommentPayload,
  validateMonthlyDuesConfigPayload,
  validateRegistrationPaymentConfigPayload,
} from '../utils/validation';
import { computeMonthlyPaymentReminderStatus } from '../utils/ethiopianCalendar';

export async function checkIsUserAdmin(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified || !uid || !email) return false;
  return email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export async function checkDeptStaffAccess(
  dept: OfficialDepartment,
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  const adminOk = await checkIsUserAdmin(uid, email, emailVerified);
  if (adminOk) return true;
  const memberDocId = `${dept}_${uid}`;
  const path = `departmentMembers/${memberDocId}`;
  try {
    const snap = await getDoc(doc(db, 'departmentMembers', memberDocId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeTeachings(
  onData: (items: Teaching[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'teachings';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Teaching[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Teaching, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeMezmurs(
  onData: (items: Mezmur[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'mezmurs';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Mezmur[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Mezmur, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeEvents(
  onData: (items: ChurchEvent[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'events';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChurchEvent[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChurchEvent, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeUserRegistrations(
  uid: string,
  onData: (items: MemberRegistration[]) => void
) {
  const path = 'registrations';
  const q = query(collection(db, path), where('applicantUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MemberRegistration[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MemberRegistration, 'id'>),
        }))
        .sort((a, b) => {
          const tA =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? a.createdAt.toMillis()
              : 0;
          const tB =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? b.createdAt.toMillis()
              : 0;
          return tB - tA;
        });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllRegistrations(
  onData: (items: MemberRegistration[]) => void,
  maxDocs = 150
) {
  const path = 'registrations';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MemberRegistration[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MemberRegistration, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAdmins(onData: (items: AdminRecord[]) => void) {
  const path = 'admins';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AdminRecord[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AdminRecord, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllDepartmentMembers(onData: (items: DepartmentMember[]) => void) {
  const path = 'departmentMembers';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DepartmentMember[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DepartmentMember, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserDepartmentMemberships(
  uid: string,
  onData: (items: DepartmentMember[]) => void
) {
  const path = 'departmentMembers';
  const q = query(collection(db, path), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DepartmentMember[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DepartmentMember, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeDeptRecords(
  dept: OfficialDepartment,
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: DeptRecord[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'deptRecords';
  const isDeptCodeUser = !isBootstrapped && isDeptCodeVirtualEmail(userEmail, dept);
  const q = isBootstrapped
    ? query(collection(db, path), where('department', '==', dept))
    : isDeptCodeUser
    ? query(
        collection(db, path),
        where('authorId', '>=', `dep_${dept}__`),
        where('authorId', '<', `dep_${dept}__~`)
      )
    : query(collection(db, path), where('authorizedEmails', 'array-contains', userEmail));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: DeptRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DeptRecord, 'id'>),
        }))
        .filter((item) => item.department === dept)
        .sort((a, b) => {
          const tA =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? a.createdAt.toMillis()
              : 0;
          const tB =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? b.createdAt.toMillis()
              : 0;
          return tB - tA;
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

// --- CRUD Operations ---

export async function createTeaching(
  authorId: string,
  input: {
    titleAm: string;
    titleEn: string;
    summaryAm: string;
    summaryEn: string;
    bodyAm: string;
    bodyEn: string;
    category: TeachingCategory;
    classLevel?: ExamClassLevel;
    subject?: AnnualSubjectKey;
    lessonOrder?: number;
    status?: TeachingStatus;
    linkedDocumentId?: string;
    linkedExamId?: string;
    authorName: string;
    readingMinutes: number;
    publishedDate: string;
    featured: boolean;
    audioUrl?: string;
    videoUrl?: string;
  }
) {
  const clean = validateTeachingPayload(input);
  const path = 'teachings';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeaching(
  id: string,
  input: {
    titleAm: string;
    titleEn: string;
    summaryAm: string;
    summaryEn: string;
    bodyAm: string;
    bodyEn: string;
    category: TeachingCategory;
    classLevel?: ExamClassLevel;
    subject?: AnnualSubjectKey;
    lessonOrder?: number;
    status?: TeachingStatus;
    linkedDocumentId?: string;
    linkedExamId?: string;
    authorName: string;
    readingMinutes: number;
    publishedDate: string;
    featured: boolean;
    audioUrl?: string;
    videoUrl?: string;
  }
) {
  const clean = validateTeachingPayload(input);
  const path = `teachings/${id}`;
  try {
    await updateDoc(doc(db, 'teachings', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeaching(id: string) {
  const path = `teachings/${id}`;
  try {
    await deleteDoc(doc(db, 'teachings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMezmur(
  authorId: string,
  input: {
    titleAm: string;
    titleEn: string;
    seasonAm: string;
    seasonEn: string;
    category: MezmurCategory;
    customCategoryAm?: string;
    lyricsAm: string;
    lyricsEn: string;
    composerAm: string;
    composerEn: string;
    audioUrl?: string;
    videoUrl?: string;
  }
) {
  const clean = validateMezmurPayload(input);
  const path = 'mezmurs';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMezmur(
  id: string,
  input: {
    titleAm: string;
    titleEn: string;
    seasonAm: string;
    seasonEn: string;
    category: MezmurCategory;
    customCategoryAm?: string;
    lyricsAm: string;
    lyricsEn: string;
    composerAm: string;
    composerEn: string;
    audioUrl?: string;
    videoUrl?: string;
  }
) {
  const clean = validateMezmurPayload(input);
  const path = `mezmurs/${id}`;
  try {
    await updateDoc(doc(db, 'mezmurs', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMezmur(id: string) {
  const path = `mezmurs/${id}`;
  try {
    await deleteDoc(doc(db, 'mezmurs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createEvent(
  authorId: string,
  input: {
    titleAm: string;
    titleEn: string;
    descriptionAm: string;
    descriptionEn: string;
    eventDate: string;
    timeLabelAm: string;
    timeLabelEn: string;
    locationAm: string;
    locationEn: string;
    eventType: EventType;
    isHighlighted: boolean;
  }
) {
  const clean = validateEventPayload(input);
  const path = 'events';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEvent(
  id: string,
  input: {
    titleAm: string;
    titleEn: string;
    descriptionAm: string;
    descriptionEn: string;
    eventDate: string;
    timeLabelAm: string;
    timeLabelEn: string;
    locationAm: string;
    locationEn: string;
    eventType: EventType;
    isHighlighted: boolean;
  }
) {
  const clean = validateEventPayload(input);
  const path = `events/${id}`;
  try {
    await updateDoc(doc(db, 'events', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEvent(id: string) {
  const path = `events/${id}`;
  try {
    await deleteDoc(doc(db, 'events', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createRegistration(
  applicantUid: string,
  input: {
    fullName: string;
    baptismalName: string;
    phone: string;
    email: string;
    ageGroup: AgeGroup;
    department: Department;
    notes: string;
  }
) {
  const clean = validateRegistrationPayload({ ...input, status: 'pending' });
  const path = 'registrations';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      status: 'pending',
      applicantUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOwnPendingRegistration(
  id: string,
  input: {
    fullName: string;
    baptismalName: string;
    phone: string;
    email: string;
    ageGroup: AgeGroup;
    department: Department;
    notes: string;
  }
) {
  const clean = validateRegistrationPayload({ ...input, status: 'pending' });
  const path = `registrations/${id}`;
  try {
    await updateDoc(doc(db, 'registrations', id), {
      fullName: clean.fullName,
      baptismalName: clean.baptismalName,
      phone: clean.phone,
      email: clean.email,
      ageGroup: clean.ageGroup,
      department: clean.department,
      notes: clean.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateRegistration(
  id: string,
  updates: {
    status: RegistrationStatus;
    department: Department;
    notes: string;
  }
) {
  const path = `registrations/${id}`;
  try {
    const regRef = doc(db, 'registrations', id);
    const prevSnap = await getDoc(regRef);
    const prevData = prevSnap.exists()
      ? (prevSnap.data() as Omit<MemberRegistration, 'id'>)
      : null;

    await updateDoc(regRef, {
      status: updates.status,
      department: updates.department,
      notes: sanitizeText(updates.notes, LIMITS.registration.notesMax),
      updatedAt: serverTimestamp(),
    });

    if (prevData && prevData.status !== 'approved' && updates.status === 'approved') {
      await triggerWelcomeNotificationOnApproval({
        studentUid: id,
        fullName: prevData.fullName,
        baptismalName: prevData.baptismalName,
        phone: prevData.phone,
        phoneKey: '',
        ageGroup: prevData.ageGroup,
        directEmail: prevData.email || '',
        createPortalAlert: false,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRegistration(id: string) {
  const path = `registrations/${id}`;
  try {
    await deleteDoc(doc(db, 'registrations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addAdminRecord(
  addedByUid: string,
  targetUid: string,
  email: string,
  displayName: string
) {
  const cleanUid = targetUid.trim();
  if (!isValidIdString(cleanUid)) {
    throw new Error('Target UID must contain only letters, numbers, underscores, or hyphens.');
  }
  const cleanEmail = sanitizeText(email, LIMITS.admin.emailMax);
  const cleanName = sanitizeText(displayName, LIMITS.admin.nameMax);
  if (cleanEmail.length < LIMITS.admin.emailMin || cleanName.length < LIMITS.admin.nameMin) {
    throw new Error('Valid email and display name are required.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: cleanEmail,
      displayName: cleanName,
      role: 'admin',
      addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminRecord(uid: string) {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addDepartmentMember(
  addedByUid: string,
  input: {
    uid: string;
    email: string;
    displayName: string;
    department: OfficialDepartment;
    roleTitle: string;
  }
) {
  const cleanUid = input.uid.trim();
  if (!isValidIdString(cleanUid)) {
    throw new Error('User UID must contain only letters, numbers, underscores, or hyphens.');
  }
  const cleanEmail = sanitizeText(input.email, LIMITS.admin.emailMax);
  const cleanName = sanitizeText(input.displayName, LIMITS.admin.nameMax);
  const cleanRole = sanitizeText(input.roleTitle, 100) || 'Department Member';
  if (cleanEmail.length < LIMITS.admin.emailMin || cleanName.length < LIMITS.admin.nameMin) {
    throw new Error('Valid email and display name are required.');
  }
  const docId = `${input.department}_${cleanUid}`;
  const path = `departmentMembers/${docId}`;
  try {
    await setDoc(doc(db, 'departmentMembers', docId), {
      uid: cleanUid,
      email: cleanEmail,
      displayName: cleanName,
      department: input.department,
      roleTitle: cleanRole,
      addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeDepartmentMember(memberDocId: string) {
  const path = `departmentMembers/${memberDocId}`;
  try {
    await deleteDoc(doc(db, 'departmentMembers', memberDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDeptRecord(
  authorId: string,
  input: {
    department: OfficialDepartment;
    recordType: string;
    titleAm: string;
    titleEn: string;
    detailsAm: string;
    detailsEn: string;
    status: DeptRecordStatus;
    dateLabel: string;
    metricLabel: string;
    amount: number;
    ownerName: string;
    authorizedEmails: string[];
  }
) {
  const clean = validateDeptRecordPayload(input);
  const path = 'deptRecords';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeptRecord(
  id: string,
  input: {
    department: OfficialDepartment;
    recordType: string;
    titleAm: string;
    titleEn: string;
    detailsAm: string;
    detailsEn: string;
    status: DeptRecordStatus;
    dateLabel: string;
    metricLabel: string;
    amount: number;
    ownerName: string;
    authorizedEmails: string[];
  }
) {
  const clean = validateDeptRecordPayload(input);
  const path = `deptRecords/${id}`;
  try {
    await updateDoc(doc(db, 'deptRecords', id), {
      recordType: clean.recordType,
      titleAm: clean.titleAm,
      titleEn: clean.titleEn,
      detailsAm: clean.detailsAm,
      detailsEn: clean.detailsEn,
      status: clean.status,
      dateLabel: clean.dateLabel,
      metricLabel: clean.metricLabel,
      amount: clean.amount,
      ownerName: clean.ownerName,
      authorizedEmails: clean.authorizedEmails,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeptRecord(id: string) {
  const path = `deptRecords/${id}`;
  try {
    await deleteDoc(doc(db, 'deptRecords', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDepartmentStarterRecords(
  dept: OfficialDepartment,
  authorId: string,
  authorizedEmails: string[]
) {
  const cfg = DEPT_WORKSPACE_CONFIGS[dept];
  const emails = Array.from(new Set(authorizedEmails.filter(Boolean))).slice(0, 10);
  if (emails.length === 0) return;
  const batch = writeBatch(db);
  for (const seed of cfg.starterRecords) {
    const ref = doc(collection(db, 'deptRecords'));
    batch.set(ref, {
      department: dept,
      recordType: seed.recordType,
      titleAm: seed.titleAm,
      titleEn: seed.titleEn,
      detailsAm: seed.detailsAm,
      detailsEn: seed.detailsEn,
      status: seed.status,
      dateLabel: seed.dateLabel,
      metricLabel: seed.metricLabel,
      amount: seed.amount,
      ownerName: seed.ownerName,
      authorizedEmails: emails,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_dept');
  }
}

export async function seedStarterArchive(authorId: string) {
  const batch = writeBatch(db);
  for (const item of STARTER_EVENTS) {
    const ref = doc(collection(db, 'events'));
    batch.set(ref, {
      ...item,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

// ============================================================================
// EDUCATION & TRAINING DEPT: EXAMS, STUDENT SUBMISSIONS & 5-SUBJECT GRADES (/100)
// ============================================================================

function getMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribePublishedExams(
  onData: (items: Exam[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  const path = 'exams';
  const q = query(collection(db, path), where('status', '==', 'published'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Exam[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Exam, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

function isPhoneTeacherStaffEmail(email: string): boolean {
  return /^tea_[0-9]{9,15}@dtkm\.local$/i.test(email.trim());
}

function isDeptCodeVirtualEmail(email: string, dept?: OfficialDepartment): boolean {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  if (dept) {
    return clean.startsWith(`dep_${dept}__`) && clean.endsWith('@dtkm.local');
  }
  return /^dep_[a-z_]+__[a-z0-9_-]{3,32}@dtkm\.local$/i.test(clean);
}

export function subscribeExamsForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: Exam[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 150
) {
  const path = 'exams';
  const emitError = (error: unknown) => {
    if (onError) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (
    !isBootstrapped &&
    (isPhoneTeacherStaffEmail(userEmail) || isDeptCodeVirtualEmail(userEmail, 'education_training'))
  ) {
    let teacherDocs: Exam[] = [];
    let deptDocs: Exam[] = [];
    let publishedDocs: Exam[] = [];
    const emitMerged = () => {
      const map = new Map<string, Exam>();
      for (const item of [...teacherDocs, ...deptDocs, ...publishedDocs]) {
        map.set(item.id, item);
      }
      onData(Array.from(map.values()).sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt)));
    };
    const unsubTea = onSnapshot(
      query(
        collection(db, path),
        where('authorId', '>=', 'tea_0'),
        where('authorId', '<', 'tea_:'),
        limit(maxDocs)
      ),
      (snapshot) => {
        teacherDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Exam, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubDept = onSnapshot(
      query(
        collection(db, path),
        where('authorId', '>=', 'dep_education_training__'),
        where('authorId', '<', 'dep_education_training__~'),
        limit(maxDocs)
      ),
      (snapshot) => {
        deptDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Exam, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubPub = onSnapshot(
      query(collection(db, path), where('status', '==', 'published'), limit(maxDocs)),
      (snapshot) => {
        publishedDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Exam, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    return () => {
      unsubTea();
      unsubDept();
      unsubPub();
    };
  }

  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Exam[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Exam, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    emitError
  );
}

export function subscribeStudentSubmissions(
  uid: string,
  onData: (items: ExamSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  const path = 'examSubmissions';
  const q = query(collection(db, path), where('studentUid', '==', uid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExamSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExamSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.submittedAt) - getMillis(a.submittedAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeSubmissionsForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: ExamSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'examSubmissions';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('submittedAt', 'desc'), limit(maxDocs))
    : isPhoneTeacherStaffEmail(userEmail) || isDeptCodeVirtualEmail(userEmail, 'education_training')
    ? query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      )
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExamSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExamSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.submittedAt) - getMillis(a.submittedAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentOwnResults(
  uid: string,
  email: string | null | undefined,
  onData: (items: StudentAnnualResult[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'studentResults';
  const normalizedEmail = (email || '').trim().toLowerCase();
  let byUid: StudentAnnualResult[] = [];
  let byEmail: StudentAnnualResult[] = [];

  const emitMerged = () => {
    const map = new Map<string, StudentAnnualResult>();
    for (const item of [...byUid, ...byEmail]) {
      map.set(item.id, item);
    }
    const merged = Array.from(map.values()).sort((a, b) =>
      b.academicYear.localeCompare(a.academicYear)
    );
    onData(merged);
  };

  const handleErr = (error: unknown) => {
    if (onError) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const unsubUid = onSnapshot(
    query(collection(db, path), where('studentUid', '==', uid)),
    (snapshot) => {
      byUid = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudentAnnualResult, 'id'>),
      }));
      emitMerged();
    },
    handleErr
  );

  const unsubEmail = normalizedEmail
    ? onSnapshot(
        query(collection(db, path), where('studentEmail', '==', normalizedEmail)),
        (snapshot) => {
          byEmail = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudentAnnualResult, 'id'>),
          }));
          emitMerged();
        },
        handleErr
      )
    : () => {};

  return () => {
    unsubUid();
    unsubEmail();
  };
}

export function subscribeStudentResultsForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: StudentAnnualResult[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'studentResults';
  const emitError = (error: unknown) => {
    if (onError) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (
    !isBootstrapped &&
    (isPhoneTeacherStaffEmail(userEmail) || isDeptCodeVirtualEmail(userEmail, 'education_training'))
  ) {
    let byStudent: StudentAnnualResult[] = [];
    let byTeacher: StudentAnnualResult[] = [];
    let byDept: StudentAnnualResult[] = [];
    const emitMerged = () => {
      const map = new Map<string, StudentAnnualResult>();
      for (const item of [...byStudent, ...byTeacher, ...byDept]) {
        map.set(item.id, item);
      }
      onData(Array.from(map.values()).sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt)));
    };
    const unsubStu = onSnapshot(
      query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      ),
      (snapshot) => {
        byStudent = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAnnualResult, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubTea = onSnapshot(
      query(
        collection(db, path),
        where('updatedByUid', '>=', 'tea_0'),
        where('updatedByUid', '<', 'tea_:'),
        limit(maxDocs)
      ),
      (snapshot) => {
        byTeacher = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAnnualResult, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubDept = onSnapshot(
      query(
        collection(db, path),
        where('updatedByUid', '>=', 'dep_education_training__'),
        where('updatedByUid', '<', 'dep_education_training__~'),
        limit(maxDocs)
      ),
      (snapshot) => {
        byDept = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAnnualResult, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    return () => {
      unsubStu();
      unsubTea();
      unsubDept();
    };
  }

  const q = isBootstrapped
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(maxDocs))
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentAnnualResult[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAnnualResult, 'id'>),
        }))
        .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
      onData(items);
    },
    emitError
  );
}

export async function createExam(
  authorId: string,
  input: {
    title: string;
    academicYear: string;
    subject: AnnualSubjectKey;
    classLevel: ExamClassLevel;
    durationMinutes: number;
    scheduledStartAt?: string;
    status: ExamStatus;
    instructions: string;
    questions: ExamQuestion[];
    staffEmails: string[];
  }
) {
  const clean = validateExamPayload(input);
  const path = 'exams';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExam(
  id: string,
  input: {
    title: string;
    academicYear: string;
    subject: AnnualSubjectKey;
    classLevel: ExamClassLevel;
    durationMinutes: number;
    scheduledStartAt?: string;
    status: ExamStatus;
    instructions: string;
    questions: ExamQuestion[];
    staffEmails: string[];
  }
) {
  const clean = validateExamPayload(input);
  const path = `exams/${id}`;
  try {
    await updateDoc(doc(db, 'exams', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExam(id: string) {
  const path = `exams/${id}`;
  try {
    await deleteDoc(doc(db, 'exams', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitStudentExam(
  studentUid: string,
  studentName: string,
  studentEmail: string,
  exam: Exam,
  answers: number[]
): Promise<{ rawScore: number; totalPoints: number; scoreOutOf100: number }> {
  let rawScore = 0;
  let totalPoints = 0;
  exam.questions.forEach((q, idx) => {
    const pts = Math.max(1, q.points || 1);
    totalPoints += pts;
    if (answers[idx] === q.correctIndex) {
      rawScore += pts;
    }
  });
  const scoreOutOf100 = computeScoreOutOf100(rawScore, totalPoints);
  const staffEmails = Array.from(
    new Set([...(exam.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);

  const clean = validateExamSubmissionPayload({
    examId: exam.id,
    examTitle: exam.title,
    academicYear: exam.academicYear,
    subject: exam.subject,
    classLevel: exam.classLevel,
    studentName,
    studentEmail,
    answers,
    rawScore,
    totalPoints,
    scoreOutOf100,
    status: 'graded',
    teacherNote: '',
    staffEmails,
  });

  const docId = `${exam.id}_${studentUid}`;
  const path = `examSubmissions/${docId}`;
  try {
    await setDoc(doc(db, 'examSubmissions', docId), {
      ...clean,
      studentUid,
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return { rawScore, totalPoints, scoreOutOf100 };
}

export async function updateExamSubmissionGrade(
  id: string,
  updates: {
    scoreOutOf100: number;
    status: ExamSubmissionStatus;
    teacherNote: string;
    staffEmails: string[];
  }
) {
  const path = `examSubmissions/${id}`;
  const staffEmails = Array.from(
    new Set([...(updates.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);
  try {
    await updateDoc(doc(db, 'examSubmissions', id), {
      scoreOutOf100: Math.min(100, Math.max(0, Math.round(Number(updates.scoreOutOf100) || 0))),
      status: updates.status,
      teacherNote: sanitizeText(updates.teacherNote, LIMITS.examSubmission.teacherNoteMax),
      staffEmails,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExamSubmission(id: string) {
  const path = `examSubmissions/${id}`;
  try {
    await deleteDoc(doc(db, 'examSubmissions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStudentResult(
  updatedByUid: string,
  input: {
    academicYear: string;
    studentUid: string;
    studentEmail: string;
    studentName: string;
    baptismalName: string;
    classLevel: AgeGroup;
    scores: SubjectScoresMap;
    componentScores?: SubjectComponentScoresMap;
    remarks: string;
    staffEmails: string[];
  }
) {
  const clean = validateStudentResultPayload(input);
  const path = 'studentResults';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      updatedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentResult(
  id: string,
  updatedByUid: string,
  input: {
    academicYear: string;
    studentUid: string;
    studentEmail: string;
    studentName: string;
    baptismalName: string;
    classLevel: AgeGroup;
    scores: SubjectScoresMap;
    componentScores?: SubjectComponentScoresMap;
    remarks: string;
    staffEmails: string[];
  }
) {
  const clean = validateStudentResultPayload(input);
  const path = `studentResults/${id}`;
  try {
    await updateDoc(doc(db, 'studentResults', id), {
      ...clean,
      updatedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentResult(id: string) {
  const path = `studentResults/${id}`;
  try {
    await deleteDoc(doc(db, 'studentResults', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncSubmissionToAnnualResult(
  updatedByUid: string,
  submission: ExamSubmission,
  existingResults: StudentAnnualResult[],
  staffEmails: string[],
  fallbackClassLevel?: AgeGroup
) {
  const normEmail = submission.studentEmail.trim().toLowerCase();
  const matched = existingResults.find(
    (r) =>
      r.academicYear === submission.academicYear &&
      ((submission.studentUid && r.studentUid === submission.studentUid) ||
        (normEmail && r.studentEmail.toLowerCase() === normEmail))
  );

  const mergedStaff = Array.from(
    new Set([...staffEmails, ...(matched?.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);

  if (matched) {
    const nextScores: SubjectScoresMap = {
      ...matched.scores,
      [submission.subject]: submission.scoreOutOf100,
    };
    await updateStudentResult(matched.id, updatedByUid, {
      academicYear: matched.academicYear,
      studentUid: matched.studentUid || submission.studentUid,
      studentEmail: matched.studentEmail || normEmail,
      studentName: matched.studentName,
      baptismalName: matched.baptismalName,
      classLevel: matched.classLevel,
      scores: nextScores,
      ...(matched.componentScores ? { componentScores: matched.componentScores } : {}),
      remarks: matched.remarks,
      staffEmails: mergedStaff,
    });
  } else {
    const classLevel: AgeGroup =
      submission.classLevel === 'all'
        ? fallbackClassLevel || 'kedamay'
        : submission.classLevel;
    const nextScores = createEmptySubjectScores(classLevel);
    nextScores[submission.subject] = submission.scoreOutOf100;
    await createStudentResult(updatedByUid, {
      academicYear: submission.academicYear,
      studentUid: submission.studentUid,
      studentEmail: normEmail,
      studentName: submission.studentName,
      baptismalName: '',
      classLevel,
      scores: nextScores,
      remarks: '',
      staffEmails: mergedStaff,
    });
  }
}

// ============================================================================
// STUDENT PHONE + PASSWORD ONBOARDING & ADMIN APPROVAL WORKFLOW
// ============================================================================

export function toStudentSession(account: StudentAccount): StudentSession {
  return {
    uid: account.id,
    phoneKey: account.phoneKey,
    phone: account.phone,
    ...(account.username ? { username: account.username } : {}),
    firstName: account.firstName,
    fatherName: account.fatherName,
    grandfatherName: account.grandfatherName,
    fullName: account.fullName,
    baptismalName: account.baptismalName,
    gender: account.gender,
    age: account.age,
    ageGroup: account.ageGroup,
    studyMode: account.studyMode === 'distance' ? 'distance' : 'regular',
    department: account.department,
    status: account.status,
  };
}

async function resolveAccountIdByIdentifier(
  identifier: string,
  expectedRole: 'student' | 'teacher' | 'parent'
): Promise<{ accountId: string; byUsername: boolean }> {
  const raw = (identifier || '').trim();
  if (!raw) {
    throw new Error('እባክዎ የተጠቃሚ ስም (Username) ወይም ስልክ ቁጥር ያስገቡ።');
  }
  const digitsOnly = raw.replace(/[^\d+]/g, '');
  const looksLikePhone = /^\+?[0-9]{9,15}$/.test(digitsOnly) && !/[a-zA-Z_-]/.test(raw);
  if (!looksLikePhone) {
    const { usernameLower } = validateAndNormalizeUsername(raw);
    const idxSnap = await getDoc(doc(db, 'usernameIndex', usernameToIndexId(usernameLower)));
    if (idxSnap.exists()) {
      const idx = idxSnap.data() as UsernameIndexEntry;
      if (idx.role !== expectedRole) {
        throw new Error('ይህ የተጠቃሚ ስም (Username) የዚህ ክፍል መለያ አይደለም። እባክዎ ትክክለኛውን መግቢያ ይጠቀሙ።');
      }
      return { accountId: idx.accountId, byUsername: true };
    }
    throw new Error('ይህ የተጠቃሚ ስም (Username) አልተመዘገበም። እባክዎ መጀመሪያ በመግቢያ ኮድ ይመዝገቡ።');
  }
  const phoneKey = normalizePhoneToKey(raw);
  const prefix = expectedRole === 'student' ? 'stu' : expectedRole === 'teacher' ? 'tea' : 'par';
  const coll =
    expectedRole === 'student'
      ? 'studentAccounts'
      : expectedRole === 'teacher'
      ? 'teacherAccounts'
      : 'parentAccounts';
  const byPhoneId = `${prefix}_${phoneKey}`;
  const snap = await getDoc(doc(db, coll, byPhoneId));
  if (snap.exists()) {
    return { accountId: byPhoneId, byUsername: false };
  }
  if (/^[0-9]{9,15}$/.test(raw)) {
    const idxSnap = await getDoc(doc(db, 'usernameIndex', usernameToIndexId(raw)));
    if (idxSnap.exists()) {
      const idx = idxSnap.data() as UsernameIndexEntry;
      if (idx.role === expectedRole) {
        return { accountId: idx.accountId, byUsername: true };
      }
    }
  }
  return { accountId: byPhoneId, byUsername: false };
}

export async function checkStudentPhoneExists(phone: string): Promise<{
  exists: boolean;
  status?: StudentAccountStatus;
  fullName?: string;
  rejectionReason?: string;
  phoneKey: string;
}> {
  const phoneKey = normalizePhoneToKey(phone);
  const accountId = `stu_${phoneKey}`;
  const path = `studentAccounts/${accountId}`;
  try {
    const snap = await getDoc(doc(db, 'studentAccounts', accountId));
    if (!snap.exists()) {
      return { exists: false, phoneKey };
    }
    const data = snap.data() as Omit<StudentAccount, 'id'>;
    return {
      exists: true,
      status: data.status,
      fullName: data.fullName,
      rejectionReason: data.rejectionReason || '',
      phoneKey,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkRegistrationTransactionIdAvailable(rawTransactionId: string): Promise<{
  available: boolean;
  txKey: string;
  displayTxId: string;
  reasonAm?: string;
}> {
  const displayTxId = sanitizeText(rawTransactionId, 64);
  const txKey = normalizeTransactionIdKey(displayTxId);
  try {
    const [regSnap, paySnap] = await Promise.all([
      getDoc(doc(db, 'registrationTxLocks', txKey)),
      getDoc(doc(db, 'paymentTransactionLocks', txKey)),
    ]);
    if (regSnap.exists()) {
      return {
        available: false,
        txKey,
        displayTxId,
        reasonAm:
          'ይህ የTransaction ID ቁጥር አስቀድሞ ለሌላ የተማሪ ምዝገባ ጥቅም ላይ ውሏል። እባክዎ ትክክለኛ አዲስ የክፍያ Transaction ID ያስገቡ።',
      };
    }
    if (paySnap.exists()) {
      return {
        available: false,
        txKey,
        displayTxId,
        reasonAm:
          'ይህ የTransaction ID ቁጥር አስቀድሞ ለወርሃዊ ክፍያ ጥቅም ላይ ውሏል። እባክዎ የምዝገባውን አዲስ Transaction ID ያስገቡ።',
      };
    }
    return { available: true, txKey, displayTxId };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `registrationTxLocks/${txKey}`);
    return { available: false, txKey, displayTxId };
  }
}

export async function registerStudentAccount(input: {
  accessCode?: string;
  registrationPayment?: {
    transactionId: string;
    paymentChannel: string;
    feeAmountEtb: number;
  };
  username?: string;
  phone: string;
  password: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  baptismalName: string;
  gender: StudentGender;
  age: number;
  ageGroup: AgeGroup;
  studyMode?: StudentStudyMode;
  department?: OfficialDepartment | 'general';
  notes: string;
  profile: StudentRegistrationProfile;
}): Promise<StudentAccount> {
  const clean = validateStudentAccountPayload({
    ...input,
    requireUsername: false,
    department: input.department ?? 'general',
  });
  const username = clean.username;
  const usernameLower = clean.usernameLower;
  const hasUsername = Boolean(username && usernameLower);
  const trimmedCode = (input.accessCode || '').trim();
  const isAccessCodeMode = Boolean(trimmedCode);

  let codeId: string | undefined;
  let regTxId: string | undefined;
  let regTxKey: string | undefined;
  let regChannel: PaymentSubmissionChannel | undefined;
  let regFeeEtb: number | undefined;

  if (isAccessCodeMode) {
    const resolved = await getAccessCodeDocId(trimmedCode);
    codeId = resolved.codeId;
  } else if (input.registrationPayment?.transactionId?.trim()) {
    regTxId = sanitizeText(input.registrationPayment.transactionId, 64);
    regTxKey = normalizeTransactionIdKey(regTxId);
    const rawChan = sanitizeText(input.registrationPayment.paymentChannel || 'cbe_bank', 24);
    regChannel = (
      rawChan === 'telebirr' ||
      rawChan === 'cbe_bank' ||
      rawChan === 'cbe_birr' ||
      rawChan === 'abyssinia_bank' ||
      rawChan === 'other'
        ? rawChan
        : 'cbe_bank'
    );
    regFeeEtb = Math.max(0, Math.round(Number(input.registrationPayment.feeAmountEtb || 0) * 100) / 100);
  } else {
    throw new Error('ለመመዝገብ የክፍያ Transaction ID ወይም የአስተዳዳሪ ኮድ ማስገባት አለብዎት።');
  }

  const accountId = `stu_${clean.phoneKey}`;
  const indexId = usernameLower ? usernameToIndexId(usernameLower) : null;
  const path = `studentAccounts/${accountId}`;

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashStudentPassword(passwordSalt, clean.phoneKey, input.password);

  let finalStatus: StudentAccountStatus = 'pending';

  try {
    await runTransaction(db, async (tx) => {
      const idxRef = indexId ? doc(db, 'usernameIndex', indexId) : null;
      const accRef = doc(db, 'studentAccounts', accountId);
      const dirRef = doc(db, 'studentDirectory', accountId);

      if (isAccessCodeMode && codeId) {
        const codeRef = doc(db, 'accessCodes', codeId);
        const [codeSnap, idxSnap, accSnap] = await Promise.all([
          tx.get(codeRef),
          idxRef ? tx.get(idxRef) : Promise.resolve(null),
          tx.get(accRef),
        ]);

        if (!codeSnap.exists()) {
          throw new Error('ያስገቡት የተማሪ መመዝገቢያ ኮድ አልተገኘም። እባክዎ ከአስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።');
        }
        const codeData = codeSnap.data() as Omit<RegistrationAccessCode, 'id'>;
        if (codeData.role !== 'student') {
          throw new Error('ይህ ኮድ ለተማሪ ምዝገባ አይደለም።');
        }
        if (codeData.status !== 'active' || codeData.usedCount >= codeData.maxUses) {
          throw new Error('ይህ የመመዝገቢያ ኮድ ታግዷል ወይም የአጠቃቀም ገደቡ አልቋል።');
        }
        if (accSnap.exists()) {
          throw new Error('ይህ የስልክ ቁጥር አስቀድሞ ተመዝግቧል። እባክዎ በስልክ ቁጥርዎ እና በይለፍ ቃልዎ ይግቡ።');
        }
        if (idxSnap && idxSnap.exists()) {
          throw new Error('ይህ የተጠቃሚ ስም (Username) አስቀድሞ ተይዟል። እባክዎ ሌላ ስም ይምረጡ ወይም ባዶ ይተዉት።');
        }

        finalStatus = codeData.autoApprove ? 'approved' : 'pending';
        const nextUsed = codeData.usedCount + 1;
        const nextCodeStatus: AccessCodeStatus =
          nextUsed >= codeData.maxUses ? 'exhausted' : 'active';

        tx.set(accRef, {
          phoneKey: clean.phoneKey,
          phone: clean.phone,
          ...(hasUsername ? { username, usernameLower } : {}),
          accessCodeId: codeId,
          passwordSalt,
          passwordHash,
          firstName: clean.firstName,
          fatherName: clean.fatherName,
          grandfatherName: clean.grandfatherName,
          fullName: clean.fullName,
          baptismalName: clean.baptismalName,
          gender: clean.gender,
          age: clean.age,
          ageGroup: clean.ageGroup,
          studyMode: clean.studyMode,
          department: clean.department,
          notes: clean.notes,
          profile: clean.profile,
          status: finalStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (idxRef && hasUsername && usernameLower) {
          tx.set(idxRef, {
            usernameLower,
            role: 'student' as AccessCodeRole,
            department: '',
            accountId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        tx.update(codeRef, {
          usedCount: nextUsed,
          status: nextCodeStatus,
          lastUsedByUid: accountId,
          updatedAt: serverTimestamp(),
        });

        if (finalStatus === 'approved') {
          const cleanDir = validateStudentDirectoryPayload({
            studentUid: accountId,
            fullName: clean.fullName,
            baptismalName: clean.baptismalName,
            classLevel: normalizeClassLevel(clean.ageGroup),
            studyMode: clean.studyMode,
            department: clean.department,
            status: 'approved',
          });
          tx.set(dirRef, {
            ...cleanDir,
            updatedByUid: accountId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (regTxKey && regTxId && regChannel) {
        const regTxRef = doc(db, 'registrationTxLocks', regTxKey);
        const payTxRef = doc(db, 'paymentTransactionLocks', regTxKey);
        const [regTxSnap, payTxSnap, idxSnap, accSnap] = await Promise.all([
          tx.get(regTxRef),
          tx.get(payTxRef),
          idxRef ? tx.get(idxRef) : Promise.resolve(null),
          tx.get(accRef),
        ]);

        if (regTxSnap.exists() || payTxSnap.exists()) {
          throw new Error(
            'ይህ የTransaction ID ቁጥር አስቀድሞ ጥቅም ላይ ውሏል። እባክዎ ትክክለኛ አዲስ የክፍያ Transaction ID ያስገቡ።'
          );
        }
        if (accSnap.exists()) {
          throw new Error('ይህ የስልክ ቁጥር አስቀድሞ ተመዝግቧል። እባክዎ በስልክ ቁጥርዎ እና በይለፍ ቃልዎ ይግቡ።');
        }
        if (idxSnap && idxSnap.exists()) {
          throw new Error('ይህ የተጠቃሚ ስም (Username) አስቀድሞ ተይዟል። እባክዎ ሌላ ስም ይምረጡ ወይም ባዶ ይተዉት።');
        }

        finalStatus = 'pending';

        tx.set(accRef, {
          phoneKey: clean.phoneKey,
          phone: clean.phone,
          ...(hasUsername ? { username, usernameLower } : {}),
          passwordSalt,
          passwordHash,
          firstName: clean.firstName,
          fatherName: clean.fatherName,
          grandfatherName: clean.grandfatherName,
          fullName: clean.fullName,
          baptismalName: clean.baptismalName,
          gender: clean.gender,
          age: clean.age,
          ageGroup: clean.ageGroup,
          studyMode: clean.studyMode,
          department: clean.department,
          notes: clean.notes,
          profile: clean.profile,
          registrationTxId: regTxId,
          registrationTxKey: regTxKey,
          registrationPaymentChannel: regChannel,
          registrationFeeEtb: regFeeEtb ?? 0,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(regTxRef, {
          txKey: regTxKey,
          accountId,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (idxRef && hasUsername && usernameLower) {
          tx.set(idxRef, {
            usernameLower,
            role: 'student' as AccessCodeRole,
            department: '',
            accountId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('አስቀድሞ') ||
        error.message.includes('ኮድ') ||
        error.message.includes('ተጠቃሚ ስም') ||
        error.message.includes('Transaction ID') ||
        error.message.includes('ገደቡ'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: accountId,
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    ...(hasUsername ? { username, usernameLower } : {}),
    ...(codeId ? { accessCodeId: codeId } : {}),
    ...(regTxId ? { registrationTxId: regTxId } : {}),
    ...(regTxKey ? { registrationTxKey: regTxKey } : {}),
    ...(regChannel ? { registrationPaymentChannel: regChannel } : {}),
    ...(regFeeEtb !== undefined ? { registrationFeeEtb: regFeeEtb } : {}),
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    ageGroup: clean.ageGroup,
    studyMode: clean.studyMode,
    department: clean.department,
    notes: clean.notes,
    profile: clean.profile,
    status: finalStatus,
  };
}

export async function loginStudentWithCredentials(
  identifier: string,
  password: string,
  options?: { recordActivity?: boolean }
): Promise<StudentAccount> {
  if (!password || password.length < 1) {
    throw new Error('እባክዎ የይለፍ ቃልዎን ያስገቡ።');
  }
  const { accountId } = await resolveAccountIdByIdentifier(identifier, 'student');
  const path = `studentAccounts/${accountId}`;

  let snapData: Omit<StudentAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(doc(db, 'studentAccounts', accountId));
    if (snap.exists()) {
      snapData = snap.data() as Omit<StudentAccount, 'id'>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error('ይህ መለያ ገና አልተመዘገበም። እባክዎ መጀመሪያ በአስተዳዳሪ ኮድ «አዲስ ተማሪ ምዝገባ» የሚለውን ይምረጡ።');
  }

  const computedHash = await hashStudentPassword(
    snapData.passwordSalt,
    snapData.phoneKey,
    password
  );
  if (computedHash !== snapData.passwordHash) {
    throw new Error('ያስገቡት የይለፍ ቃል ትክክል አይደለም። እባክዎ ደግመው ይሞክሩ።');
  }

  const nowMs = Date.now();
  const shouldRecord =
    options?.recordActivity !== false &&
    (snapData.status === 'pending' ||
      snapData.status === 'reviewed' ||
      snapData.status === 'approved');

  if (shouldRecord) {
    try {
      const updatePayload: Record<string, unknown> = {
        lastLoginAtMs: nowMs,
        lastActiveAtMs: nowMs,
        loginCount: increment(1),
        updatedAt: serverTimestamp(),
      };
      if (typeof snapData.firstLoginAtMs !== 'number') {
        updatePayload.firstLoginAtMs = nowMs;
      }
      await updateDoc(doc(db, 'studentAccounts', accountId), updatePayload);
      try {
        window.sessionStorage.setItem(`dtkm_stu_visit_${accountId}`, String(nowMs));
      } catch {
        // Ignore sessionStorage errors
      }
      snapData = {
        ...snapData,
        firstLoginAtMs:
          typeof snapData.firstLoginAtMs === 'number' ? snapData.firstLoginAtMs : nowMs,
        lastLoginAtMs: nowMs,
        lastActiveAtMs: nowMs,
        loginCount: (typeof snapData.loginCount === 'number' ? snapData.loginCount : 0) + 1,
      };
    } catch {
      // Non-critical telemetry write should never block login
    }
  }

  return {
    id: accountId,
    ...snapData,
  };
}

export async function loginStudentWithPhone(
  phone: string,
  password: string,
  options?: { recordActivity?: boolean }
): Promise<StudentAccount> {
  return loginStudentWithCredentials(phone, password, options);
}

export async function recordStudentSessionStart(accountId: string): Promise<void> {
  if (!accountId || !accountId.startsWith('stu_')) return;
  const nowMs = Date.now();
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'studentAccounts', accountId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const data = snap.data() as Partial<StudentAccount>;
      if (
        data.status !== 'pending' &&
        data.status !== 'reviewed' &&
        data.status !== 'approved'
      ) {
        return;
      }
      const nextCount = (typeof data.loginCount === 'number' ? data.loginCount : 0) + 1;
      const patch: Record<string, unknown> = {
        lastLoginAtMs: nowMs,
        lastActiveAtMs: nowMs,
        loginCount: nextCount,
        updatedAt: serverTimestamp(),
      };
      if (typeof data.firstLoginAtMs !== 'number') {
        patch.firstLoginAtMs = nowMs;
      }
      tx.update(ref, patch);
    });
  } catch {
    // Non-critical activity write
  }
}

export async function flushStudentActiveTime(
  accountId: string,
  deltaSeconds: number
): Promise<void> {
  if (!accountId || !accountId.startsWith('stu_')) return;
  const safeDelta = Math.min(3600, Math.round(deltaSeconds));
  if (!Number.isFinite(safeDelta) || safeDelta <= 0) return;
  try {
    await updateDoc(doc(db, 'studentAccounts', accountId), {
      totalActiveSeconds: increment(safeDelta),
      lastActiveAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical activity write
  }
}

export async function fetchAllStudentAccountsForActivity(
  maxTotal = 500
): Promise<StudentAccount[]> {
  const path = 'studentAccounts';
  const collected: StudentAccount[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  try {
    while (collected.length < maxTotal) {
      const batchSize = Math.min(100, maxTotal - collected.length);
      const q: Query<DocumentData> = cursor
        ? query(collection(db, path), orderBy('createdAt', 'desc'), startAfter(cursor), limit(batchSize))
        : query(collection(db, path), orderBy('createdAt', 'desc'), limit(batchSize));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      if (snap.empty) break;
      for (const d of snap.docs) {
        collected.push({
          id: d.id,
          ...(d.data() as Omit<StudentAccount, 'id'>),
        });
      }
      cursor = snap.docs[snap.docs.length - 1] ?? null;
      if (snap.docs.length < batchSize) break;
    }
    return collected;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentAccountById(
  accountId: string
): Promise<StudentAccount | null> {
  if (!accountId || !accountId.startsWith('stu_')) return null;
  const path = `studentAccounts/${accountId}`;
  try {
    const snap = await getDoc(doc(db, 'studentAccounts', accountId));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<StudentAccount, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeStudentAccountById(
  accountId: string,
  onAccount: (account: StudentAccount | null) => void,
  onError?: (err: Error) => void
) {
  if (!accountId || !accountId.startsWith('stu_')) {
    onAccount(null);
    return () => {};
  }
  const path = `studentAccounts/${accountId}`;
  return onSnapshot(
    doc(db, 'studentAccounts', accountId),
    (snap) => {
      if (!snap.exists()) {
        onAccount(null);
        return;
      }
      onAccount({
        id: snap.id,
        ...(snap.data() as Omit<StudentAccount, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllStudentAccounts(
  onData: (items: StudentAccount[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  const path = 'studentAccounts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentAccount[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudentAccount, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function adminUpdateStudentAccount(
  id: string,
  updates: {
    status: StudentAccountStatus;
    department: OfficialDepartment | 'general';
    ageGroup: AgeGroup;
    studyMode?: StudentStudyMode;
    notes: string;
    rejectionReason?: string;
  }
) {
  const path = `studentAccounts/${id}`;
  try {
    const accRef = doc(db, 'studentAccounts', id);
    const prevSnap = await getDoc(accRef);
    const prevAcc = prevSnap.exists() ? (prevSnap.data() as Omit<StudentAccount, 'id'>) : null;

    const cleanRejectionReason =
      updates.status === 'rejected'
        ? sanitizeText(updates.rejectionReason || '', LIMITS.registration.rejectionReasonMax)
        : '';

    const resolvedStudyMode: StudentStudyMode =
      updates.studyMode === 'distance' || (!updates.studyMode && prevAcc?.studyMode === 'distance')
        ? 'distance'
        : 'regular';

    const patch: Record<string, unknown> = {
      status: updates.status,
      department: updates.department,
      ageGroup: updates.ageGroup,
      notes: sanitizeText(updates.notes, LIMITS.registration.notesMax),
      rejectionReason: cleanRejectionReason,
      updatedAt: serverTimestamp(),
    };
    if (updates.studyMode) {
      patch.studyMode = resolvedStudyMode;
    }

    await updateDoc(accRef, patch);

    const updaterUid = auth.currentUser?.uid;
    if (updaterUid && isValidIdString(updaterUid)) {
      const accSnap = await getDoc(accRef);
      if (accSnap.exists()) {
        const acc = accSnap.data() as Omit<StudentAccount, 'id'>;
        const cleanDir = validateStudentDirectoryPayload({
          studentUid: id,
          fullName: acc.fullName,
          baptismalName: acc.baptismalName,
          classLevel: normalizeClassLevel(updates.ageGroup),
          studyMode: acc.studyMode === 'distance' ? 'distance' : 'regular',
          department: updates.department,
          status: updates.status,
        });
        const dirRef = doc(db, 'studentDirectory', id);
        const dirSnap = await getDoc(dirRef);
        if (dirSnap.exists()) {
          await updateDoc(dirRef, {
            fullName: cleanDir.fullName,
            baptismalName: cleanDir.baptismalName,
            classLevel: cleanDir.classLevel,
            studyMode: cleanDir.studyMode,
            department: cleanDir.department,
            status: cleanDir.status,
            updatedByUid: updaterUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(dirRef, {
            ...cleanDir,
            updatedByUid: updaterUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (updates.status === 'approved' && acc.registrationTxKey) {
          try {
            const txLockRef = doc(db, 'registrationTxLocks', acc.registrationTxKey);
            const txLockSnap = await getDoc(txLockRef);
            if (txLockSnap.exists() && txLockSnap.data().status === 'pending') {
              await updateDoc(txLockRef, {
                status: 'approved',
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Best-effort lock approval sync
          }
        }

        if (prevAcc && prevAcc.status !== 'approved' && updates.status === 'approved') {
          await triggerWelcomeNotificationOnApproval({
            studentUid: id,
            fullName: acc.fullName,
            baptismalName: acc.baptismalName,
            phone: acc.phone,
            phoneKey: acc.phoneKey,
            ageGroup: updates.ageGroup,
            directEmail: acc.profile?.email || '',
            createPortalAlert: true,
          });
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateStudentDossier(
  id: string,
  updates: {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    baptismalName: string;
    gender?: StudentGender | '';
    age?: number | string | null;
    ageGroup: AgeGroup;
    studyMode?: StudentStudyMode;
    department: OfficialDepartment | 'general';
    status: StudentAccountStatus;
    rejectionReason?: string;
    notes: string;
    profile: Partial<StudentRegistrationProfile>;
  }
): Promise<StudentAccount> {
  const clean = validateAdminStudentDossierUpdatePayload(updates);
  const path = `studentAccounts/${id}`;

  try {
    const accRef = doc(db, 'studentAccounts', id);
    const prevSnap = await getDoc(accRef);
    if (!prevSnap.exists()) {
      throw new Error('የተማሪው መዝገብ አልተገኘም።');
    }
    const prevAcc = prevSnap.data() as Omit<StudentAccount, 'id'>;

    const effectiveGender = clean.gender ?? prevAcc.gender;
    const effectiveAge =
      clean.age !== undefined
        ? clean.age
        : typeof prevAcc.age === 'number'
        ? prevAcc.age
        : undefined;

    const updatePayload: Record<string, unknown> = {
      firstName: clean.firstName,
      fatherName: clean.fatherName,
      grandfatherName: clean.grandfatherName,
      fullName: clean.fullName,
      baptismalName: clean.baptismalName,
      ageGroup: clean.ageGroup,
      studyMode: clean.studyMode,
      department: clean.department,
      status: clean.status,
      rejectionReason: clean.rejectionReason,
      notes: clean.notes,
      profile: clean.profile,
      updatedAt: serverTimestamp(),
    };
    if (effectiveGender === 'male' || effectiveGender === 'female') {
      updatePayload.gender = effectiveGender;
    }
    if (typeof effectiveAge === 'number') {
      updatePayload.age = effectiveAge;
    }

    await updateDoc(accRef, updatePayload);

    const updaterUid = auth.currentUser?.uid;
    if (updaterUid && isValidIdString(updaterUid)) {
      const cleanDir = validateStudentDirectoryPayload({
        studentUid: id,
        fullName: clean.fullName,
        baptismalName: clean.baptismalName,
        classLevel: normalizeClassLevel(clean.ageGroup),
        studyMode: clean.studyMode,
        department: clean.department,
        status: clean.status,
      });
      const dirRef = doc(db, 'studentDirectory', id);
      const dirSnap = await getDoc(dirRef);
      if (dirSnap.exists()) {
        await updateDoc(dirRef, {
          fullName: cleanDir.fullName,
          baptismalName: cleanDir.baptismalName,
          classLevel: cleanDir.classLevel,
          studyMode: cleanDir.studyMode,
          department: cleanDir.department,
          status: cleanDir.status,
          updatedByUid: updaterUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(dirRef, {
          ...cleanDir,
          updatedByUid: updaterUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (prevAcc.status !== 'approved' && clean.status === 'approved') {
        await triggerWelcomeNotificationOnApproval({
          studentUid: id,
          fullName: clean.fullName,
          baptismalName: clean.baptismalName,
          phone: prevAcc.phone,
          phoneKey: prevAcc.phoneKey,
          ageGroup: clean.ageGroup,
          directEmail: clean.profile.email || '',
          createPortalAlert: true,
        });
      }
    }

    return {
      id,
      ...prevAcc,
      firstName: clean.firstName,
      fatherName: clean.fatherName,
      grandfatherName: clean.grandfatherName,
      fullName: clean.fullName,
      baptismalName: clean.baptismalName,
      gender: effectiveGender,
      age: effectiveAge,
      ageGroup: clean.ageGroup,
      studyMode: clean.studyMode,
      department: clean.department,
      status: clean.status,
      rejectionReason: clean.rejectionReason,
      notes: clean.notes,
      profile: clean.profile,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('አልተገኘም')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetStudentPassword(
  id: string,
  newPassword: string
): Promise<void> {
  if (!newPassword || newPassword.trim().length < 4) {
    throw new Error('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }
  const path = `studentAccounts/${id}`;
  try {
    const accRef = doc(db, 'studentAccounts', id);
    const snap = await getDoc(accRef);
    if (!snap.exists()) {
      throw new Error('የተማሪው መዝገብ አልተገኘም።');
    }
    const acc = snap.data() as Omit<StudentAccount, 'id'>;
    const passwordSalt = generateRandomSalt();
    const passwordHash = await hashStudentPassword(
      passwordSalt,
      acc.phoneKey,
      newPassword.trim()
    );
    await updateDoc(accRef, {
      passwordSalt,
      passwordHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('አልተገኘም')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCreateWalkInStudent(input: {
  phone: string;
  password: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  baptismalName: string;
  gender: StudentGender;
  age: number;
  ageGroup: AgeGroup;
  studyMode?: StudentStudyMode;
  department?: OfficialDepartment | 'general';
  notes: string;
  profile: StudentRegistrationProfile;
}): Promise<StudentAccount> {
  const clean = validateStudentAccountPayload({
    ...input,
    department: input.department ?? 'general',
  });
  const accountId = `stu_${clean.phoneKey}`;
  const path = `studentAccounts/${accountId}`;

  try {
    const existing = await getDocFromServer(doc(db, 'studentAccounts', accountId));
    if (existing.exists()) {
      throw new Error('ይህ የስልክ ቁጥር አስቀድሞ በመዝገብ ውስጥ አለ።');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('አስቀድሞ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  const updaterUid = auth.currentUser?.uid;
  if (!updaterUid || !isValidIdString(updaterUid)) {
    throw new Error('የአስተዳዳሪ መለያ ማረጋገጫ አልተገኘም። እባክዎ በአስተዳዳሪ Google መለያዎ እንደገና ይግቡ።');
  }
  if (!auth.currentUser?.emailVerified) {
    throw new Error('የአስተዳዳሪ ኢሜይል ማረጋገጫ አልተሟላም። እባክዎ በተረጋገጠ አስተዳዳሪ መለያ ይግቡ።');
  }

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashStudentPassword(passwordSalt, clean.phoneKey, input.password);

  const accDocData = {
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    ageGroup: clean.ageGroup,
    studyMode: clean.studyMode,
    department: clean.department,
    notes: clean.notes,
    profile: clean.profile,
    status: 'approved' as StudentAccountStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const cleanDir = validateStudentDirectoryPayload({
    studentUid: accountId,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    classLevel: normalizeClassLevel(clean.ageGroup),
    studyMode: clean.studyMode,
    department: clean.department,
    status: 'approved',
  });

  try {
    await setDoc(doc(db, 'studentAccounts', accountId), accDocData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const dirPath = `studentDirectory/${accountId}`;
  try {
    const dirRef = doc(db, 'studentDirectory', accountId);
    const dirSnap = await getDoc(dirRef);
    if (dirSnap.exists()) {
      await updateDoc(dirRef, {
        fullName: cleanDir.fullName,
        baptismalName: cleanDir.baptismalName,
        classLevel: cleanDir.classLevel,
        studyMode: cleanDir.studyMode,
        department: cleanDir.department,
        status: cleanDir.status,
        updatedByUid: updaterUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(dirRef, {
        ...cleanDir,
        updatedByUid: updaterUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, dirPath);
  }

  await triggerWelcomeNotificationOnApproval({
    studentUid: accountId,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    phone: clean.phone,
    phoneKey: clean.phoneKey,
    ageGroup: clean.ageGroup,
    directEmail: clean.profile.email || '',
    createPortalAlert: true,
  });

  return {
    id: accountId,
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    ageGroup: clean.ageGroup,
    studyMode: clean.studyMode,
    department: clean.department,
    notes: clean.notes,
    profile: clean.profile,
    status: 'approved',
  };
}

export async function adminBatchApproveStudents(accounts: StudentAccount[]): Promise<number> {
  const targets = accounts.filter((a) => a.status !== 'approved');
  if (targets.length === 0) return 0;

  const updaterUid = auth.currentUser?.uid;
  if (!updaterUid || !isValidIdString(updaterUid)) {
    throw new Error('የአስተዳዳሪ መለያ ማረጋገጫ አልተገኘም።');
  }

  const chunkSize = 100;
  let approvedCount = 0;

  for (let i = 0; i < targets.length; i += chunkSize) {
    const slice = targets.slice(i, i + chunkSize);
    const dirExistence = await Promise.all(
      slice.map(async (acc) => {
        const dirSnap = await getDoc(doc(db, 'studentDirectory', acc.id));
        const txLockExists = acc.registrationTxKey
          ? await getDoc(doc(db, 'registrationTxLocks', acc.registrationTxKey))
              .then((s) => s.exists() && s.data().status === 'pending')
              .catch(() => false)
          : false;
        return { dirExists: dirSnap.exists(), approveTxLock: txLockExists };
      })
    );

    const batch = writeBatch(db);
    slice.forEach((acc, idx) => {
      const accRef = doc(db, 'studentAccounts', acc.id);
      batch.update(accRef, {
        status: 'approved',
        rejectionReason: '',
        updatedAt: serverTimestamp(),
      });

      if (acc.registrationTxKey && dirExistence[idx].approveTxLock) {
        batch.update(doc(db, 'registrationTxLocks', acc.registrationTxKey), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        });
      }

      const cleanDir = validateStudentDirectoryPayload({
        studentUid: acc.id,
        fullName: acc.fullName,
        baptismalName: acc.baptismalName,
        classLevel: normalizeClassLevel(acc.ageGroup),
        studyMode: acc.studyMode === 'distance' ? 'distance' : 'regular',
        department: acc.department,
        status: 'approved',
      });
      const dirRef = doc(db, 'studentDirectory', acc.id);
      if (dirExistence[idx].dirExists) {
        batch.update(dirRef, {
          fullName: cleanDir.fullName,
          baptismalName: cleanDir.baptismalName,
          classLevel: cleanDir.classLevel,
          studyMode: cleanDir.studyMode,
          department: cleanDir.department,
          status: cleanDir.status,
          updatedByUid: updaterUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(dirRef, {
          ...cleanDir,
          updatedByUid: updaterUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    try {
      await batch.commit();
      approvedCount += slice.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'studentAccounts');
    }
  }

  return approvedCount;
}

export async function adminBatchPromoteStudents(
  accounts: StudentAccount[],
  target: ClassLevelKey | 'archived'
): Promise<number> {
  if (accounts.length === 0) return 0;

  const updaterUid = auth.currentUser?.uid;
  if (!updaterUid || !isValidIdString(updaterUid)) {
    throw new Error('የአስተዳዳሪ መለያ ማረጋገጫ አልተገኘም።');
  }

  const chunkSize = 100;
  let promotedCount = 0;

  for (let i = 0; i < accounts.length; i += chunkSize) {
    const slice = accounts.slice(i, i + chunkSize);
    const dirExistence = await Promise.all(
      slice.map(async (acc) => {
        const dirSnap = await getDoc(doc(db, 'studentDirectory', acc.id));
        return dirSnap.exists();
      })
    );

    const batch = writeBatch(db);
    slice.forEach((acc, idx) => {
      const nextAgeGroup: ClassLevelKey =
        target === 'archived' ? normalizeClassLevel(acc.ageGroup) : target;
      const nextStatus: StudentAccountStatus =
        target === 'archived' ? 'archived' : acc.status;

      const accRef = doc(db, 'studentAccounts', acc.id);
      batch.update(accRef, {
        ageGroup: nextAgeGroup,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const cleanDir = validateStudentDirectoryPayload({
        studentUid: acc.id,
        fullName: acc.fullName,
        baptismalName: acc.baptismalName,
        classLevel: nextAgeGroup,
        studyMode: acc.studyMode === 'distance' ? 'distance' : 'regular',
        department: acc.department,
        status: nextStatus,
      });
      const dirRef = doc(db, 'studentDirectory', acc.id);
      if (dirExistence[idx]) {
        batch.update(dirRef, {
          fullName: cleanDir.fullName,
          baptismalName: cleanDir.baptismalName,
          classLevel: cleanDir.classLevel,
          studyMode: cleanDir.studyMode,
          department: cleanDir.department,
          status: cleanDir.status,
          updatedByUid: updaterUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(dirRef, {
          ...cleanDir,
          updatedByUid: updaterUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    try {
      await batch.commit();
      promotedCount += slice.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'studentAccounts');
    }
  }

  return promotedCount;
}

export async function updateStudentOwnProfile(
  studentUid: string,
  updates: {
    notes: string;
    profile: StudentRegistrationProfile;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<StudentAccount> {
  const clean = validateStudentSelfUpdatePayload({
    notes: updates.notes,
    profile: updates.profile,
  });
  const path = `studentAccounts/${studentUid}`;
  const accRef = doc(db, 'studentAccounts', studentUid);

  let snapData: Omit<StudentAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(accRef);
    if (snap.exists()) {
      snapData = snap.data() as Omit<StudentAccount, 'id'>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error('የተማሪው መለያ አልተገኘም።');
  }
  if (snapData.status !== 'approved') {
    throw new Error('መረጃ ማሻሻል የሚቻለው የጸደቀ መለያ ሲኖር ብቻ ነው።');
  }

  let nextSalt = snapData.passwordSalt;
  let nextHash = snapData.passwordHash;
  const wantsPasswordChange = Boolean(updates.newPassword && updates.newPassword.trim().length > 0);
  if (wantsPasswordChange) {
    const currentPw = (updates.currentPassword || '').trim();
    const newPw = (updates.newPassword || '').trim();
    if (newPw.length < 4) {
      throw new Error('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
    }
    const verifyHash = await hashStudentPassword(
      snapData.passwordSalt,
      snapData.phoneKey,
      currentPw
    );
    if (verifyHash !== snapData.passwordHash) {
      throw new Error('ያስገቡት የአሁኑ የይለፍ ቃል ትክክል አይደለም።');
    }
    nextSalt = generateRandomSalt();
    nextHash = await hashStudentPassword(nextSalt, snapData.phoneKey, newPw);
  }

  try {
    await updateDoc(accRef, {
      notes: clean.notes,
      profile: clean.profile,
      ...(wantsPasswordChange ? { passwordSalt: nextSalt, passwordHash: nextHash } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    id: studentUid,
    ...snapData,
    notes: clean.notes,
    profile: clean.profile,
    passwordSalt: nextSalt,
    passwordHash: nextHash,
  };
}

export async function resubmitRejectedStudentAccount(
  phone: string,
  password: string,
  updates: {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    baptismalName: string;
    gender: StudentGender;
    age: number;
    ageGroup: AgeGroup;
    studyMode?: StudentStudyMode;
    notes: string;
    profile: StudentRegistrationProfile;
  }
): Promise<StudentAccount> {
  const phoneKey = normalizePhoneToKey(phone);
  const accountId = `stu_${phoneKey}`;
  const path = `studentAccounts/${accountId}`;
  const accRef = doc(db, 'studentAccounts', accountId);

  let snapData: Omit<StudentAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(accRef);
    if (snap.exists()) {
      snapData = snap.data() as Omit<StudentAccount, 'id'>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error('የተማሪው መለያ አልተገኘም።');
  }
  if (snapData.status !== 'rejected') {
    throw new Error('ይህ መለያ እንደገና ለመላክ በውድቅ ሁኔታ ላይ መሆን አለበት።');
  }

  const computedHash = await hashStudentPassword(
    snapData.passwordSalt,
    snapData.phoneKey,
    password
  );
  if (computedHash !== snapData.passwordHash) {
    throw new Error('መረጃውን አስተካክሎ ለመላክ የይለፍ ቃልዎ ትክክል መሆን አለበት።');
  }

  const clean = validateStudentResubmitPayload(updates);

  try {
    await updateDoc(accRef, {
      firstName: clean.firstName,
      fatherName: clean.fatherName,
      grandfatherName: clean.grandfatherName,
      fullName: clean.fullName,
      baptismalName: clean.baptismalName,
      gender: clean.gender,
      age: clean.age,
      ageGroup: clean.ageGroup,
      studyMode: clean.studyMode,
      notes: clean.notes,
      profile: clean.profile,
      status: 'pending',
      rejectionReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    id: accountId,
    ...snapData,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    ageGroup: clean.ageGroup,
    studyMode: clean.studyMode,
    notes: clean.notes,
    profile: clean.profile,
    status: 'pending',
    rejectionReason: '',
  };
}

export async function deleteStudentAccount(id: string) {
  const path = `studentAccounts/${id}`;
  try {
    let registrationTxKey = '';
    try {
      const existingSnap = await getDoc(doc(db, 'studentAccounts', id));
      if (existingSnap.exists()) {
        registrationTxKey = String(existingSnap.data().registrationTxKey || '');
      }
    } catch {
      // Best-effort lookup for cleanup
    }
    await deleteDoc(doc(db, 'studentAccounts', id));
    if (registrationTxKey) {
      try {
        await deleteDoc(doc(db, 'registrationTxLocks', registrationTxKey));
      } catch {
        // Best-effort TX lock cleanup
      }
    }
    const dirSnap = await getDoc(doc(db, 'studentDirectory', id));
    if (dirSnap.exists()) {
      await deleteDoc(doc(db, 'studentDirectory', id));
    }
    try {
      const delSnap = await getDoc(doc(db, 'studentDelegates', id));
      if (delSnap.exists()) {
        await deleteDoc(doc(db, 'studentDelegates', id));
      }
    } catch {
      // Best-effort cleanup if caller lacks delegate delete permission
    }
    try {
      const attSnap = await getDocs(
        query(collection(db, 'attendance'), where('studentUid', '==', id), limit(500))
      );
      if (!attSnap.empty) {
        for (let i = 0; i < attSnap.docs.length; i += 400) {
          const chunk = attSnap.docs.slice(i, i + 400);
          const batch = writeBatch(db);
          for (const d of chunk) {
            batch.delete(d.ref);
          }
          await batch.commit();
        }
      }
    } catch {
      // Best-effort cleanup if caller lacks attendance delete permission
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function purgeOrphanedAttendanceRecords(
  candidateRecords: AttendanceRecord[]
): Promise<number> {
  if (candidateRecords.length === 0) return 0;
  const uniqueUids = Array.from(
    new Set(candidateRecords.map((r) => r.studentUid).filter(Boolean))
  );
  const confirmedOrphanUids = new Set<string>();

  try {
    for (let i = 0; i < uniqueUids.length; i += 20) {
      const slice = uniqueUids.slice(i, i + 20);
      const snaps = await Promise.all(
        slice.map((uid) => getDoc(doc(db, 'studentAccounts', uid)))
      );
      snaps.forEach((snap, idx) => {
        const uid = slice[idx];
        if (!snap.exists()) {
          confirmedOrphanUids.add(uid);
        } else {
          const status = (snap.data() as Partial<StudentAccount>).status;
          if (status === 'rejected') {
            confirmedOrphanUids.add(uid);
          }
        }
      });
    }

    const toDelete = candidateRecords.filter((rec) =>
      confirmedOrphanUids.has(rec.studentUid)
    );
    let deleted = 0;
    for (let i = 0; i < toDelete.length; i += 400) {
      const chunk = toDelete.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const rec of chunk) {
        batch.delete(doc(db, 'attendance', rec.id));
      }
      await batch.commit();
      deleted += chunk.length;
    }
    return deleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'attendance');
  }
}

// ============================================================================
// STRICT DEPARTMENT PASSCODE LOCKS & ACCESS REQUESTS (7-DEPT ISOLATION)
// ============================================================================

export function subscribeDepartmentLock(
  dept: OfficialDepartment,
  onLock: (lock: DepartmentLock | null) => void,
  onError?: (err: Error) => void
) {
  const path = `departmentLocks/${dept}`;
  return onSnapshot(
    doc(db, 'departmentLocks', dept),
    (snap) => {
      if (!snap.exists()) {
        onLock(null);
        return;
      }
      onLock({
        id: snap.id,
        ...(snap.data() as Omit<DepartmentLock, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllDepartmentLocks(
  onData: (items: DepartmentLock[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'departmentLocks';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: DepartmentLock[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DepartmentLock, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function setDepartmentPasscode(
  adminUid: string,
  dept: OfficialDepartment,
  passcode: string
) {
  const clean = passcode.trim();
  if (clean.length < 4 || clean.length > 64) {
    throw new Error('የክፍሉ የምስጢር ኮድ ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }
  const passcodeSalt = generateRandomSalt();
  const passcodeHash = await hashDepartmentPasscode(passcodeSalt, dept, clean);
  const path = `departmentLocks/${dept}`;
  try {
    const existing = await getDoc(doc(db, 'departmentLocks', dept));
    if (existing.exists()) {
      await updateDoc(doc(db, 'departmentLocks', dept), {
        passcodeSalt,
        passcodeHash,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'departmentLocks', dept), {
        department: dept,
        passcodeSalt,
        passcodeHash,
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearDepartmentPasscode(dept: OfficialDepartment) {
  const path = `departmentLocks/${dept}`;
  try {
    await deleteDoc(doc(db, 'departmentLocks', dept));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function verifyDepartmentPasscode(
  lock: DepartmentLock,
  passcode: string
): Promise<boolean> {
  const computed = await hashDepartmentPasscode(
    lock.passcodeSalt,
    lock.department,
    passcode.trim()
  );
  return computed === lock.passcodeHash;
}

export function subscribeAllDeptAccessRequests(
  onData: (items: DeptAccessRequest[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'deptAccessRequests';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DeptAccessRequest[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DeptAccessRequest, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeUserDeptAccessRequests(
  uid: string,
  onData: (items: DeptAccessRequest[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'deptAccessRequests';
  const q = query(collection(db, path), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DeptAccessRequest[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DeptAccessRequest, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function submitDeptAccessRequest(input: {
  uid: string;
  email: string;
  displayName: string;
  department: OfficialDepartment;
  note: string;
}) {
  const clean = validateDeptAccessRequestPayload(input);
  const docId = `${clean.department}_${clean.uid}`;
  const path = `deptAccessRequests/${docId}`;
  try {
    const existing = await getDoc(doc(db, 'deptAccessRequests', docId));
    if (existing.exists()) {
      const prev = existing.data() as DeptAccessRequest;
      if (prev.status === 'pending') {
        throw new Error('የመዳረሻ ጥያቄዎ ቀድሞ ተልኳል፤ የዋና አስተዳዳሪውን ማጽደቂያ በመጠበቅ ላይ ነው።');
      }
      if (prev.status === 'rejected') {
        await deleteDoc(doc(db, 'deptAccessRequests', docId));
      }
    }
    await setDoc(doc(db, 'deptAccessRequests', docId), {
      ...clean,
      status: 'pending' as DeptAccessRequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('ቀድሞ ተልኳል')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveDeptAccessRequest(
  adminUid: string,
  req: DeptAccessRequest,
  roleTitle?: string
) {
  const memberId = `${req.department}_${req.uid}`;
  const cleanRole = sanitizeText(roleTitle || 'የክፍል አስተዳዳሪ', 100) || 'የክፍል አስተዳዳሪ';
  const batch = writeBatch(db);
  batch.set(doc(db, 'departmentMembers', memberId), {
    uid: req.uid,
    email: req.email,
    displayName: req.displayName,
    department: req.department,
    roleTitle: cleanRole,
    addedByUid: adminUid,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'deptAccessRequests', req.id), {
    status: 'approved' as DeptAccessRequestStatus,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `deptAccessRequests/${req.id}`);
  }
}

export async function rejectDeptAccessRequest(requestId: string) {
  const path = `deptAccessRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'deptAccessRequests', requestId), {
      status: 'rejected' as DeptAccessRequestStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeptAccessRequest(requestId: string) {
  const path = `deptAccessRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'deptAccessRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// STUDENT BROADCAST NOTIFICATIONS (ADMIN & 7 DEPARTMENTS -> STUDENTS)
// ============================================================================

export function subscribeActiveStudentNotifications(
  onData: (items: StudentNotification[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 50
) {
  const path = 'studentNotifications';
  const q = query(collection(db, path), where('isActive', '==', true), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentNotification[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentNotification, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllStudentNotifications(
  onData: (items: StudentNotification[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  const path = 'studentNotifications';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentNotification[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudentNotification, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeDeptStudentNotifications(
  authorId: string,
  onData: (items: StudentNotification[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'studentNotifications';
  const isPhoneTeacher = /^tea_[0-9]{9,15}$/.test(authorId);
  const isPhoneStudent = /^stu_[0-9]{9,15}$/.test(authorId);
  const isDeptCodeAuthor = /^dep_[a-z_]+__[a-z0-9_-]{3,32}$/.test(authorId);
  const q = isPhoneTeacher
    ? query(collection(db, path), where('authorId', '>=', 'tea_0'), where('authorId', '<', 'tea_:'))
    : isPhoneStudent
    ? query(collection(db, path), where('authorId', '>=', 'stu_0'), where('authorId', '<', 'stu_:'))
    : isDeptCodeAuthor
    ? query(collection(db, path), where('authorId', '>=', 'dep_'), where('authorId', '<', 'deq_'))
    : query(collection(db, path), where('authorId', '==', authorId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentNotification[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentNotification, 'id'>),
        }))
        .filter((item) => (!isPhoneTeacher && !isPhoneStudent && !isDeptCodeAuthor) || item.authorId === authorId)
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createStudentNotification(
  authorId: string,
  input: {
    title: string;
    message: string;
    senderDepartment: NotificationSender;
    senderName: string;
    targetClassLevel: ExamClassLevel;
    targetDepartment: 'all' | OfficialDepartment;
    priority: NotificationPriority;
    isActive?: boolean;
  }
) {
  const clean = validateStudentNotificationPayload({
    ...input,
    isActive: input.isActive ?? true,
  });
  const path = 'studentNotifications';
  try {
    await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentNotification(
  id: string,
  input: {
    title: string;
    message: string;
    senderDepartment: NotificationSender;
    senderName: string;
    targetClassLevel: ExamClassLevel;
    targetDepartment: 'all' | OfficialDepartment;
    priority: NotificationPriority;
    isActive: boolean;
  }
) {
  const clean = validateStudentNotificationPayload(input);
  const path = `studentNotifications/${id}`;
  try {
    await updateDoc(doc(db, 'studentNotifications', id), {
      title: clean.title,
      message: clean.message,
      senderName: clean.senderName,
      targetClassLevel: clean.targetClassLevel,
      targetDepartment: clean.targetDepartment,
      priority: clean.priority,
      isActive: clean.isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentNotification(id: string) {
  const path = `studentNotifications/${id}`;
  try {
    await deleteDoc(doc(db, 'studentNotifications', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// SAFE NON-PII STUDENT DIRECTORY (SEARCHABLE BY ALL 7 DEPARTMENTS)
// ============================================================================

export function subscribeStudentDirectory(
  isBootstrapped: boolean,
  onData: (items: StudentDirectoryEntry[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 250
) {
  const path = 'studentDirectory';
  const q = isBootstrapped
    ? query(collection(db, path), limit(maxDocs))
    : query(collection(db, path), where('status', '==', 'approved'), limit(maxDocs));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentDirectoryEntry[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentDirectoryEntry, 'id'>),
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function syncApprovedStudentsToDirectory(
  adminUid: string,
  accounts: StudentAccount[],
  existingDirectory: StudentDirectoryEntry[]
): Promise<number> {
  if (!isValidIdString(adminUid)) return 0;
  const existingMap = new Map(existingDirectory.map((d) => [d.studentUid, d]));
  const missingOrStale = accounts.filter((acc) => {
    if (acc.status !== 'approved') return false;
    const prev = existingMap.get(acc.id);
    if (!prev) return true;
    const normClass = normalizeClassLevel(acc.ageGroup);
    const normMode = acc.studyMode === 'distance' ? 'distance' : 'regular';
    return (
      prev.fullName !== acc.fullName ||
      prev.baptismalName !== acc.baptismalName ||
      prev.classLevel !== normClass ||
      (prev.studyMode || 'regular') !== normMode ||
      prev.department !== acc.department ||
      prev.status !== acc.status
    );
  });

  if (missingOrStale.length === 0) return 0;

  let synced = 0;
  try {
    for (let i = 0; i < missingOrStale.length; i += 400) {
      const chunk = missingOrStale.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const acc of chunk) {
        const clean = validateStudentDirectoryPayload({
          studentUid: acc.id,
          fullName: acc.fullName,
          baptismalName: acc.baptismalName,
          classLevel: normalizeClassLevel(acc.ageGroup),
          studyMode: acc.studyMode === 'distance' ? 'distance' : 'regular',
          department: acc.department,
          status: acc.status,
        });
        const ref = doc(db, 'studentDirectory', acc.id);
        const existed = existingMap.has(acc.id);
        if (existed) {
          batch.update(ref, {
            fullName: clean.fullName,
            baptismalName: clean.baptismalName,
            classLevel: clean.classLevel,
            studyMode: clean.studyMode,
            department: clean.department,
            status: clean.status,
            updatedByUid: adminUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...clean,
            updatedByUid: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        synced += 1;
      }
      await batch.commit();
    }
    return synced;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'studentDirectory');
  }
}

export async function ensureStudentSelfDirectoryEntry(
  session: StudentSession
): Promise<void> {
  if (!session || session.status !== 'approved' || !/^stu_[0-9]{9,15}$/.test(session.uid)) {
    return;
  }
  const ref = doc(db, 'studentDirectory', session.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    const clean = validateStudentDirectoryPayload({
      studentUid: session.uid,
      fullName: session.fullName,
      baptismalName: session.baptismalName,
      classLevel: normalizeClassLevel(session.ageGroup),
      studyMode: session.studyMode === 'distance' ? 'distance' : 'regular',
      department: session.department || 'general',
      status: 'approved',
    });
    await setDoc(ref, {
      ...clean,
      updatedByUid: session.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking best-effort directory sync for legacy approved student accounts
  }
}

// ============================================================================
// WEEKLY ATTENDANCE TRACKER PER DEPARTMENT ('attendance' COLLECTION)
// ============================================================================

export function subscribeDeptAttendance(
  dept: OfficialDepartment,
  staffEmail: string,
  isBootstrapped: boolean,
  onData: (items: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 500
) {
  const path = 'attendance';
  const usePhoneTeacherQuery =
    !isBootstrapped && (isPhoneTeacherStaffEmail(staffEmail) || isDeptCodeVirtualEmail(staffEmail, dept));
  const q = isBootstrapped
    ? query(collection(db, path), where('department', '==', dept), limit(maxDocs))
    : usePhoneTeacherQuery
    ? query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      )
    : query(
        collection(db, path),
        where('department', '==', dept),
        where('staffEmails', 'array-contains', staffEmail.trim().toLowerCase()),
        limit(maxDocs)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
        .filter((rec) => !usePhoneTeacherQuery || rec.department === dept)
        .sort((a, b) => {
          const dateDiff = b.sessionDate.localeCompare(a.sessionDate);
          if (dateDiff !== 0) return dateDiff;
          return a.studentName.localeCompare(b.studentName);
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllAttendance(
  onData: (items: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 500
) {
  const path = 'attendance';
  const q = query(collection(db, path), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentOwnAttendance(
  studentUid: string,
  onData: (items: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 365
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'attendance';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function fetchStudentAttendanceByUid(
  studentUid: string,
  maxDocs = 365
): Promise<AttendanceRecord[]> {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    return [];
  }
  const path = 'attendance';
  try {
    const q = query(
      collection(db, path),
      where('studentUid', '==', studentUid),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AttendanceRecord, 'id'>),
      }))
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWeeklyAttendanceBatch(
  recordedByUid: string,
  input: {
    department: OfficialDepartment;
    sessionDate: string;
    sessionTitle: string;
    staffEmails: string[];
    entries: Array<{
      studentUid: string;
      studentName: string;
      baptismalName: string;
      classLevel: ClassLevelKey;
      status: AttendanceStatus;
      notes: string;
    }>;
  },
  existingRecordsById: Map<string, AttendanceRecord>
): Promise<number> {
  if (!isValidIdString(recordedByUid)) {
    throw new Error('Staff authentication required.');
  }
  if (input.entries.length === 0) {
    throw new Error('እባክዎ ቢያንስ አንድ የተማሪ የተገኝነት ሁኔታ ይምረጡ።');
  }

  let savedCount = 0;
  try {
    for (let i = 0; i < input.entries.length; i += 400) {
      const chunk = input.entries.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const entry of chunk) {
        const clean = validateAttendancePayload({
          department: input.department,
          sessionDate: input.sessionDate,
          sessionTitle: input.sessionTitle,
          studentUid: entry.studentUid,
          studentName: entry.studentName,
          baptismalName: entry.baptismalName,
          classLevel: entry.classLevel,
          status: entry.status,
          notes: entry.notes,
          staffEmails: input.staffEmails,
        });
        const docId = `${clean.department}_${clean.sessionDate}_${clean.studentUid}`;
        const ref = doc(db, 'attendance', docId);
        const existing = existingRecordsById.get(docId);
        if (existing) {
          batch.update(ref, {
            sessionMonth: clean.sessionMonth,
            sessionTitle: clean.sessionTitle,
            studentName: clean.studentName,
            baptismalName: clean.baptismalName,
            classLevel: clean.classLevel,
            status: clean.status,
            notes: clean.notes,
            staffEmails: clean.staffEmails,
            recordedByUid,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ...clean,
            recordedByUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        savedCount += 1;
      }
      await batch.commit();
    }
    return savedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance');
  }
}

export async function deleteAttendanceRecord(id: string) {
  const path = `attendance/${id}`;
  try {
    await deleteDoc(doc(db, 'attendance', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// 100,000+ STUDENT SCALABILITY: AGGREGATE COUNTS, O(1) LOOKUP & CURSOR PAGING
// ============================================================================

export interface StudentRegistryStats {
  total: number;
  approved: number;
  pending: number;
  archived?: number;
  male: number;
  female: number;
  byClass: Record<ClassLevelKey, number>;
}

export async function fetchStudentRegistryStats(): Promise<StudentRegistryStats> {
  const col = collection(db, 'studentAccounts');
  try {
    const [
      totalSnap,
      approvedSnap,
      pendingSnap,
      archivedSnap,
      maleSnap,
      femaleSnap,
      kedamaySnap,
      kaelaySnap,
      salsaySnap,
      rabaySnap,
    ] = await Promise.all([
      getCountFromServer(query(col)),
      getCountFromServer(query(col, where('status', '==', 'approved'))),
      getCountFromServer(query(col, where('status', '==', 'pending'))),
      getCountFromServer(query(col, where('status', '==', 'archived'))),
      getCountFromServer(query(col, where('gender', '==', 'male'))),
      getCountFromServer(query(col, where('gender', '==', 'female'))),
      getCountFromServer(query(col, where('ageGroup', '==', 'kedamay'))),
      getCountFromServer(query(col, where('ageGroup', '==', 'kaelay'))),
      getCountFromServer(query(col, where('ageGroup', '==', 'salsay'))),
      getCountFromServer(query(col, where('ageGroup', '==', 'rabay'))),
    ]);

    return {
      total: totalSnap.data().count,
      approved: approvedSnap.data().count,
      pending: pendingSnap.data().count,
      archived: archivedSnap.data().count,
      male: maleSnap.data().count,
      female: femaleSnap.data().count,
      byClass: {
        kedamay: kedamaySnap.data().count,
        kaelay: kaelaySnap.data().count,
        salsay: salsaySnap.data().count,
        rabay: rabaySnap.data().count,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentAccounts');
  }
}

export interface AdminScaleCounts {
  studentDirectoryApproved: number;
  attendanceTotal: number;
  studentResultsTotal: number;
  examSubmissionsTotal: number;
  pendingRegistrations: number;
}

export async function fetchAdminScaleCounts(): Promise<AdminScaleCounts> {
  try {
    const [dirSnap, attSnap, resSnap, subSnap, regSnap] = await Promise.all([
      getCountFromServer(
        query(collection(db, 'studentDirectory'), where('status', '==', 'approved'))
      ),
      getCountFromServer(query(collection(db, 'attendance'))),
      getCountFromServer(query(collection(db, 'studentResults'))),
      getCountFromServer(query(collection(db, 'examSubmissions'))),
      getCountFromServer(
        query(collection(db, 'registrations'), where('status', '==', 'pending'))
      ),
    ]);
    return {
      studentDirectoryApproved: dirSnap.data().count,
      attendanceTotal: attSnap.data().count,
      studentResultsTotal: resSnap.data().count,
      examSubmissionsTotal: subSnap.data().count,
      pendingRegistrations: regSnap.data().count,
    };
  } catch {
    return {
      studentDirectoryApproved: 0,
      attendanceTotal: 0,
      studentResultsTotal: 0,
      examSubmissionsTotal: 0,
      pendingRegistrations: 0,
    };
  }
}

export async function fetchStudentDirectoryCount(): Promise<number> {
  try {
    const snap = await getCountFromServer(
      query(collection(db, 'studentDirectory'), where('status', '==', 'approved'))
    );
    return snap.data().count;
  } catch {
    return 0;
  }
}

function tryExtractStudentAccountId(rawQuery: string): string | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;
  if (/^stu_[0-9]{9,15}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 9 && digits.length <= 15 && /^[+0-9\s()-]+$/.test(trimmed)) {
    try {
      return `stu_${normalizePhoneToKey(trimmed)}`;
    } catch {
      return null;
    }
  }
  return null;
}

export interface StudentAccountsPageResult {
  items: StudentAccount[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  isExactLookup?: boolean;
}

export async function fetchStudentAccountsPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  statusFilter?: 'all' | StudentAccountStatus;
  classFilter?: 'all' | ClassLevelKey;
  studyModeFilter?: 'all' | StudentStudyMode;
  searchQuery?: string;
}): Promise<StudentAccountsPageResult> {
  const pageSize = Math.min(100, Math.max(10, options.pageSize ?? 50));
  const statusFilter = options.statusFilter ?? 'all';
  const classFilter = options.classFilter ?? 'all';
  const studyModeFilter = options.studyModeFilter ?? 'all';
  const rawSearch = (options.searchQuery ?? '').trim();

  const matchesStudyMode = (acc: StudentAccount) => {
    if (studyModeFilter === 'all') return true;
    const mode: StudentStudyMode = acc.studyMode === 'distance' ? 'distance' : 'regular';
    return mode === studyModeFilter;
  };

  // 1. O(1) direct phone / stu_ ID lookup (instant even across 100,000+ students)
  const exactId = tryExtractStudentAccountId(rawSearch);
  if (exactId) {
    const path = `studentAccounts/${exactId}`;
    try {
      const snap = await getDoc(doc(db, 'studentAccounts', exactId));
      if (!snap.exists()) {
        return { items: [], lastDoc: null, hasMore: false, isExactLookup: true };
      }
      const acc: StudentAccount = {
        id: snap.id,
        ...(snap.data() as Omit<StudentAccount, 'id'>),
      };
      const matchesStatus = statusFilter === 'all' || acc.status === statusFilter;
      const matchesClass =
        classFilter === 'all' || normalizeClassLevel(acc.ageGroup) === classFilter;
      return {
        items: matchesStatus && matchesClass && matchesStudyMode(acc) ? [acc] : [],
        lastDoc: null,
        hasMore: false,
        isExactLookup: true,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  // 2. Prefix search on fullName (single-field index: range + orderBy on fullName)
  if (rawSearch.length >= 2) {
    try {
      const prefixQ = query(
        collection(db, 'studentAccounts'),
        orderBy('fullName'),
        where('fullName', '>=', rawSearch),
        where('fullName', '<=', `${rawSearch}\uf8ff`),
        limit(pageSize)
      );
      const snap = await getDocs(prefixQ);
      let items: StudentAccount[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudentAccount, 'id'>),
      }));
      items = items.filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (classFilter !== 'all' && normalizeClassLevel(s.ageGroup) !== classFilter) return false;
        if (!matchesStudyMode(s)) return false;
        return true;
      });
      return {
        items,
        lastDoc: snap.docs[snap.docs.length - 1] ?? null,
        hasMore: snap.docs.length === pageSize,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'studentAccounts');
    }
  }

  // 3. Cursor-paginated browse using single-field indexes (zero composite index required)
  const collected: StudentAccount[] = [];
  let currentCursor = options.cursor ?? null;
  let lastRawDoc: QueryDocumentSnapshot<DocumentData> | null = currentCursor;
  let exhausted = false;
  const maxChunks =
    (statusFilter !== 'all' && classFilter !== 'all') || studyModeFilter !== 'all' ? 5 : 1;

  try {
    for (let chunkIdx = 0; chunkIdx < maxChunks; chunkIdx += 1) {
      const constraints: QueryConstraint[] = [];
      if (statusFilter !== 'all') {
        constraints.push(where('status', '==', statusFilter));
      } else if (classFilter !== 'all') {
        constraints.push(where('ageGroup', '==', classFilter));
      } else {
        constraints.push(orderBy('createdAt', 'desc'));
      }
      if (currentCursor) {
        constraints.push(startAfter(currentCursor));
      }
      const fetchLimit = maxChunks > 1 ? 100 : pageSize + 1;
      constraints.push(limit(fetchLimit));

      const snap = await getDocs(query(collection(db, 'studentAccounts'), ...constraints));
      if (snap.empty) {
        exhausted = true;
        break;
      }

      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 1) {
        const d = docs[i];
        const acc: StudentAccount = {
          id: d.id,
          ...(d.data() as Omit<StudentAccount, 'id'>),
        };
        if (statusFilter !== 'all' && acc.status !== statusFilter) continue;
        if (classFilter !== 'all' && normalizeClassLevel(acc.ageGroup) !== classFilter) {
          continue;
        }
        if (!matchesStudyMode(acc)) continue;
        collected.push(acc);
        lastRawDoc = d;
        if (collected.length >= pageSize) {
          const hasMoreDocs = i < docs.length - 1 || docs.length === fetchLimit;
          return {
            items: collected,
            lastDoc: lastRawDoc,
            hasMore: hasMoreDocs,
          };
        }
      }

      currentCursor = docs[docs.length - 1];
      lastRawDoc = currentCursor;
      if (docs.length < fetchLimit) {
        exhausted = true;
        break;
      }
    }

    return {
      items: collected,
      lastDoc: lastRawDoc,
      hasMore: !exhausted && collected.length >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentAccounts');
  }
}

export interface StudentDirectoryPageResult {
  items: StudentDirectoryEntry[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function searchStudentDirectoryServer(options: {
  searchQuery?: string;
  classFilter?: 'all' | ClassLevelKey;
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}): Promise<StudentDirectoryPageResult> {
  const pageSize = Math.min(100, Math.max(10, options.pageSize ?? 50));
  const classFilter = options.classFilter ?? 'all';
  const rawSearch = (options.searchQuery ?? '').trim();

  // O(1) direct lookup by phone or stu_... ID (works for all verified dept staff)
  const exactId = tryExtractStudentAccountId(rawSearch);
  if (exactId) {
    try {
      const snap = await getDoc(doc(db, 'studentDirectory', exactId));
      if (!snap.exists()) {
        return { items: [], lastDoc: null, hasMore: false };
      }
      const entry: StudentDirectoryEntry = {
        id: snap.id,
        ...(snap.data() as Omit<StudentDirectoryEntry, 'id'>),
      };
      if (entry.status !== 'approved') {
        return { items: [], lastDoc: null, hasMore: false };
      }
      if (classFilter !== 'all' && normalizeClassLevel(entry.classLevel) !== classFilter) {
        return { items: [], lastDoc: null, hasMore: false };
      }
      return { items: [entry], lastDoc: null, hasMore: false };
    } catch {
      return { items: [], lastDoc: null, hasMore: false };
    }
  }

  // Always include where('status', '==', 'approved') so Firestore Rules allow all dept staff
  const collected: StudentDirectoryEntry[] = [];
  let currentCursor = options.cursor ?? null;
  let lastRawDoc: QueryDocumentSnapshot<DocumentData> | null = currentCursor;
  const qLower = rawSearch.toLowerCase();
  const maxChunks = qLower || classFilter !== 'all' ? 5 : 1;
  let exhausted = false;

  try {
    for (let chunkIdx = 0; chunkIdx < maxChunks; chunkIdx += 1) {
      const constraints: QueryConstraint[] = [where('status', '==', 'approved')];
      if (currentCursor) {
        constraints.push(startAfter(currentCursor));
      }
      const fetchLimit = maxChunks > 1 ? 120 : pageSize + 1;
      constraints.push(limit(fetchLimit));

      const snap = await getDocs(query(collection(db, 'studentDirectory'), ...constraints));
      if (snap.empty) {
        exhausted = true;
        break;
      }
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 1) {
        const d = docs[i];
        const entry: StudentDirectoryEntry = {
          id: d.id,
          ...(d.data() as Omit<StudentDirectoryEntry, 'id'>),
        };
        if (classFilter !== 'all' && normalizeClassLevel(entry.classLevel) !== classFilter) {
          continue;
        }
        if (qLower) {
          const hit =
            entry.fullName.toLowerCase().includes(qLower) ||
            entry.baptismalName.toLowerCase().includes(qLower) ||
            entry.studentUid.toLowerCase().includes(qLower);
          if (!hit) continue;
        }
        collected.push(entry);
        lastRawDoc = d;
        if (collected.length >= pageSize) {
          return {
            items: collected,
            lastDoc: lastRawDoc,
            hasMore: i < docs.length - 1 || docs.length === fetchLimit,
          };
        }
      }
      currentCursor = docs[docs.length - 1];
      lastRawDoc = currentCursor;
      if (docs.length < fetchLimit) {
        exhausted = true;
        break;
      }
    }

    return {
      items: collected,
      lastDoc: lastRawDoc,
      hasMore: !exhausted && collected.length >= pageSize,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentDirectory');
  }
}

// ============================================================================
// PERSONALIZED STUDENT ALERTS & AUTOMATED EMAIL DISPATCH AUDIT LOGS
// ============================================================================

async function triggerWelcomeNotificationOnApproval(params: {
  studentUid: string;
  fullName: string;
  baptismalName?: string;
  phone: string;
  phoneKey: string;
  ageGroup: AgeGroup;
  directEmail?: string;
  createPortalAlert?: boolean;
}) {
  const actor = auth.currentUser;
  if (!actor || !isValidIdString(actor.uid)) return;

  const isBootstrapped =
    Boolean(actor.emailVerified) &&
    (actor.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const welcome = buildWelcomeApprovalContent({
    fullName: params.fullName,
    baptismalName: params.baptismalName,
    phone: params.phone,
    ageGroup: params.ageGroup,
  });

  if (params.createPortalAlert !== false && isBootstrapped) {
    try {
      await createStudentAlert(actor.uid, {
        studentUid: params.studentUid,
        alertType: 'welcome',
        title: welcome.title,
        message: welcome.message,
        priority: 'normal',
        senderDepartment: 'admin',
        senderName: 'ዋና አስተዳዳሪ (ምዝገባ)',
        relatedId: params.studentUid,
        isRead: false,
      });
    } catch {
      // Never block approval if optional welcome portal alert fails
    }
  }

  if (!isBootstrapped) return;

  let resolvedEmail = (params.directEmail || '').trim().toLowerCase();
  if (!resolvedEmail && params.phoneKey) {
    try {
      const regSnap = await getDocs(query(collection(db, 'registrations'), limit(100)));
      for (const d of regSnap.docs) {
        const reg = d.data() as Omit<MemberRegistration, 'id'>;
        const email = (reg.email || '').trim().toLowerCase();
        if (!email) continue;
        try {
          if (normalizePhoneToKey(reg.phone) === params.phoneKey) {
            resolvedEmail = email;
            break;
          }
        } catch {
          // ignore malformed legacy phone
        }
      }
    } catch {
      // ignore fallback lookup error
    }
  }

  if (!resolvedEmail) {
    try {
      await recordEmailDispatch(actor.uid, {
        triggerType: 'welcome_approval',
        recipientUid: params.studentUid,
        recipientName: params.fullName,
        recipientEmail: '',
        subject: welcome.subject,
        body: welcome.message,
        channel: params.createPortalAlert !== false ? 'both' : 'email',
        deliveryStatus: 'no_email_on_file',
        providerMessage:
          'በምዝገባ ቅጹ ላይ የተማሪው ኢሜይል አልተሞላም፤ የእንኳን ደህና መጡ ማሳወቂያ በፖርታል ውስጥ ተቀምጧል።',
      });
    } catch {
      // non-blocking
    }
    return;
  }

  try {
    const idToken = await actor.getIdToken();
    const res = await sendEmailsViaBackend(idToken, [
      {
        to: resolvedEmail,
        studentName: params.fullName,
        subject: welcome.subject,
        text: welcome.message,
      },
    ]);
    const itemResult = res.results[0];
    const deliveryStatus: EmailDeliveryStatus =
      itemResult?.status === 'sent'
        ? 'sent'
        : itemResult?.status === 'failed'
        ? 'failed'
        : 'logged_no_smtp';

    await recordEmailDispatch(actor.uid, {
      triggerType: 'welcome_approval',
      recipientUid: params.studentUid,
      recipientName: params.fullName,
      recipientEmail: resolvedEmail,
      subject: welcome.subject,
      body: welcome.message,
      channel: params.createPortalAlert !== false ? 'both' : 'email',
      deliveryStatus,
      providerMessage: itemResult?.detail || 'Welcome notification processed',
    });
  } catch (err) {
    try {
      await recordEmailDispatch(actor.uid, {
        triggerType: 'welcome_approval',
        recipientUid: params.studentUid,
        recipientName: params.fullName,
        recipientEmail: resolvedEmail,
        subject: welcome.subject,
        body: welcome.message,
        channel: params.createPortalAlert !== false ? 'both' : 'email',
        deliveryStatus: 'failed',
        providerMessage: err instanceof Error ? err.message : 'Email dispatch error',
      });
    } catch {
      // non-blocking
    }
  }
}

export function subscribeStudentPersonalAlerts(
  studentUid: string,
  onData: (items: StudentAlert[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 50
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'studentAlerts';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentAlert[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentAlert, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createStudentAlert(
  authorId: string,
  input: {
    studentUid: string;
    alertType: StudentAlertType;
    title: string;
    message: string;
    priority: NotificationPriority;
    senderDepartment: NotificationSender;
    senderName: string;
    relatedId?: string;
    isRead?: boolean;
  }
) {
  const clean = validateStudentAlertPayload(input);
  const path = 'studentAlerts';
  try {
    const docRef = await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markStudentAlertRead(alertId: string) {
  const path = `studentAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'studentAlerts', alertId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentAlert(alertId: string) {
  const path = `studentAlerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'studentAlerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAllEmailDispatches(
  onData: (items: EmailDispatchLog[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 120
) {
  const path = 'emailDispatches';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmailDispatchLog[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EmailDispatchLog, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function recordEmailDispatch(
  triggeredByUid: string,
  input: {
    triggerType: EmailDispatchTriggerType;
    recipientUid: string;
    recipientName: string;
    recipientEmail: string;
    subject: string;
    body: string;
    channel: EmailDispatchChannel;
    deliveryStatus: EmailDeliveryStatus;
    providerMessage: string;
  }
) {
  const clean = validateEmailDispatchPayload(input);
  const path = 'emailDispatches';
  try {
    const docRef = await addDoc(collection(db, path), {
      ...clean,
      triggeredByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteEmailDispatch(dispatchId: string) {
  const path = `emailDispatches/${dispatchId}`;
  try {
    await deleteDoc(doc(db, 'emailDispatches', dispatchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// PUBLIC DIGITAL DOCUMENT REPOSITORY (SPIRITUAL, LITURGICAL & HISTORICAL PDFs)
// ============================================================================

export function subscribeLibraryDocuments(
  onData: (items: LibraryDocument[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 150
) {
  const path = 'libraryDocuments';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: LibraryDocument[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<LibraryDocument, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createLibraryDocument(
  authorId: string,
  input: {
    titleAm: string;
    titleEn: string;
    summaryAm: string;
    summaryEn: string;
    contentAm: string;
    category: DocumentCategory;
    classLevel: ExamClassLevel;
    authorName: string;
    publishedYear: string;
    pageCount: number;
    sourceLabel: string;
    pdfUrl?: string;
  }
) {
  const clean = validateLibraryDocumentPayload(input);
  const path = 'libraryDocuments';
  try {
    const docRef = await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLibraryDocument(
  id: string,
  input: {
    titleAm: string;
    titleEn: string;
    summaryAm: string;
    summaryEn: string;
    contentAm: string;
    category: DocumentCategory;
    classLevel: ExamClassLevel;
    authorName: string;
    publishedYear: string;
    pageCount: number;
    sourceLabel: string;
    pdfUrl?: string;
  }
) {
  const clean = validateLibraryDocumentPayload(input);
  const path = `libraryDocuments/${id}`;
  try {
    await updateDoc(doc(db, 'libraryDocuments', id), {
      ...clean,
      pdfUrl: clean.pdfUrl ?? '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLibraryDocument(id: string) {
  const path = `libraryDocuments/${id}`;
  try {
    await deleteDoc(doc(db, 'libraryDocuments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedLibraryDocuments(authorId: string) {
  const batch = writeBatch(db);
  for (const seed of LIBRARY_REPOSITORY_SEEDS) {
    const clean = validateLibraryDocumentPayload(seed);
    const ref = doc(collection(db, 'libraryDocuments'));
    batch.set(ref, {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_library_documents');
  }
}

// ============================================================================
// MODULE #2: CLASS PROMOTION & OFFICIAL CERTIFICATES
// ============================================================================

export function subscribeCertificatesForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: StudentCertificate[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'studentCertificates';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : isDeptCodeVirtualEmail(userEmail, 'education_training')
    ? query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      )
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentCertificate[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentCertificate, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentCertificates(
  studentUid: string,
  onData: (items: StudentCertificate[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 50
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'studentCertificates';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentCertificate[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentCertificate, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function issueStudentCertificate(
  issuedByUid: string,
  input: {
    certificateCode: string;
    studentUid: string;
    studentName: string;
    baptismalName: string;
    academicYear: string;
    fromClassLevel: AgeGroup;
    toClassLevel: CertificateTargetLevel;
    certType: CertificateType;
    averageScore: number;
    rankLabel: string;
    remarks: string;
    issuedByName: string;
    issuedDate: string;
    staffEmails: string[];
  }
) {
  const clean = validateCertificatePayload(input);
  const path = 'studentCertificates';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      issuedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStudentCertificate(certId: string) {
  const path = `studentCertificates/${certId}`;
  try {
    await deleteDoc(doc(db, 'studentCertificates', certId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function promoteStudentsAndIssueCertificates(params: {
  issuedByUid: string;
  issuedByName: string;
  staffEmails: string[];
  academicYear: string;
  issuedDate: string;
  canPromoteStudentClass: boolean;
  entries: Array<{
    studentUid: string;
    studentName: string;
    baptismalName: string;
    fromClassLevel: ClassLevelKey;
    toClassLevel: ClassLevelKey | 'graduated';
    averageScore: number;
    rankLabel: string;
    remarks: string;
    certType: CertificateType;
  }>;
}): Promise<{ certificatesIssued: number; accountsPromoted: number }> {
  const mergedStaff = Array.from(
    new Set([...(params.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);

  let certificatesIssued = 0;
  let accountsPromoted = 0;

  try {
    for (let i = 0; i < params.entries.length; i += 100) {
      const chunk = params.entries.slice(i, i + 100);
      const batch = writeBatch(db);
      for (let j = 0; j < chunk.length; j += 1) {
        const item = chunk[j];
        const seq = String(Date.now()).slice(-4) + String(i + j + 1).padStart(2, '0');
        const code = `DTKM-${params.academicYear.replace(/[^\d]/g, '').slice(0, 4) || '2019'}-${seq}`;
        const cleanCert = validateCertificatePayload({
          certificateCode: code,
          studentUid: item.studentUid,
          studentName: item.studentName,
          baptismalName: item.baptismalName,
          academicYear: params.academicYear,
          fromClassLevel: item.fromClassLevel,
          toClassLevel: item.toClassLevel,
          certType: item.certType,
          averageScore: item.averageScore,
          rankLabel: item.rankLabel,
          remarks: item.remarks,
          issuedByName: params.issuedByName,
          issuedDate: params.issuedDate,
          staffEmails: mergedStaff,
        });

        const certRef = doc(collection(db, 'studentCertificates'));
        batch.set(certRef, {
          ...cleanCert,
          issuedByUid: params.issuedByUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        certificatesIssued += 1;

        if (params.canPromoteStudentClass && item.toClassLevel !== 'graduated') {
          batch.update(doc(db, 'studentAccounts', item.studentUid), {
            ageGroup: item.toClassLevel,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'studentDirectory', item.studentUid), {
            classLevel: item.toClassLevel,
            updatedByUid: params.issuedByUid,
            updatedAt: serverTimestamp(),
          });
          accountsPromoted += 1;
        }
      }
      await batch.commit();
    }
    return { certificatesIssued, accountsPromoted };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'studentCertificates');
  }
}

// ============================================================================
// MODULE #3: ORAL EXAMS, MEMORIZATION & ASSIGNMENTS
// ============================================================================

export function subscribeAssignmentsForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: Assignment[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'assignments';
  const emitError = (error: unknown) => {
    if (onError) {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    } else {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  if (
    !isBootstrapped &&
    (isPhoneTeacherStaffEmail(userEmail) || isDeptCodeVirtualEmail(userEmail, 'education_training'))
  ) {
    let teacherDocs: Assignment[] = [];
    let deptDocs: Assignment[] = [];
    let openDocs: Assignment[] = [];
    const emitMerged = () => {
      const map = new Map<string, Assignment>();
      for (const item of [...teacherDocs, ...deptDocs, ...openDocs]) {
        map.set(item.id, item);
      }
      onData(Array.from(map.values()).sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt)));
    };
    const unsubTea = onSnapshot(
      query(
        collection(db, path),
        where('authorId', '>=', 'tea_0'),
        where('authorId', '<', 'tea_:'),
        limit(maxDocs)
      ),
      (snapshot) => {
        teacherDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Assignment, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubDept = onSnapshot(
      query(
        collection(db, path),
        where('authorId', '>=', 'dep_education_training__'),
        where('authorId', '<', 'dep_education_training__~'),
        limit(maxDocs)
      ),
      (snapshot) => {
        deptDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Assignment, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    const unsubOpen = onSnapshot(
      query(collection(db, path), where('status', '==', 'open'), limit(maxDocs)),
      (snapshot) => {
        openDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Assignment, 'id'>),
        }));
        emitMerged();
      },
      emitError
    );
    return () => {
      unsubTea();
      unsubDept();
      unsubOpen();
    };
  }

  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Assignment[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Assignment, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    emitError
  );
}

export function subscribeOpenAssignments(
  onData: (items: Assignment[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 120
) {
  const path = 'assignments';
  const q = query(collection(db, path), where('status', '==', 'open'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Assignment[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Assignment, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createAssignment(
  authorId: string,
  input: {
    titleAm: string;
    titleEn: string;
    descriptionAm: string;
    taskType: AssignmentTaskType;
    classLevel: ExamClassLevel;
    subjectLabel: string;
    dueDate: string;
    maxScore: number;
    status: AssignmentStatus;
    authorName: string;
    staffEmails: string[];
  }
) {
  const clean = validateAssignmentPayload(input);
  const path = 'assignments';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssignment(
  id: string,
  input: {
    titleAm: string;
    titleEn: string;
    descriptionAm: string;
    taskType: AssignmentTaskType;
    classLevel: ExamClassLevel;
    subjectLabel: string;
    dueDate: string;
    maxScore: number;
    status: AssignmentStatus;
    authorName: string;
    staffEmails: string[];
  }
) {
  const clean = validateAssignmentPayload(input);
  const path = `assignments/${id}`;
  try {
    await updateDoc(doc(db, 'assignments', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAssignment(id: string) {
  const path = `assignments/${id}`;
  try {
    await deleteDoc(doc(db, 'assignments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAssignmentSubmissionsForStaff(
  _userEmail: string,
  isBootstrapped: boolean,
  onData: (items: AssignmentSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'assignmentSubmissions';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(maxDocs))
    : query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AssignmentSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AssignmentSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentAssignmentSubmissions(
  studentUid: string,
  onData: (items: AssignmentSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 120
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'assignmentSubmissions';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AssignmentSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AssignmentSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function submitStudentAssignmentResponse(input: {
  assignment: Assignment;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
  responseText: string;
}) {
  const cleanText = sanitizeText(input.responseText, 4000);
  if (cleanText.length < 2) {
    throw new Error('እባክዎ መልስዎን ወይም የዝግጅት ማስታወሻዎን (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const docId = `${input.assignment.id}_${input.studentUid}`;
  const path = `assignmentSubmissions/${docId}`;

  try {
    const existing = await getDoc(doc(db, 'assignmentSubmissions', docId));
    if (existing.exists()) {
      const prev = existing.data() as AssignmentSubmission;
      if (prev.status === 'graded') {
        throw new Error('ይህ ሥራ በመምህር ቀድሞ ስለታረመ ማሻሻል አይቻልም።');
      }
      await updateDoc(doc(db, 'assignmentSubmissions', docId), {
        responseText: cleanText,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload = validateAssignmentSubmissionPayload({
        assignmentId: input.assignment.id,
        assignmentTitle: input.assignment.titleAm,
        taskType: input.assignment.taskType,
        studentUid: input.studentUid,
        studentName: input.studentName,
        baptismalName: input.baptismalName,
        classLevel: input.classLevel,
        responseText: cleanText,
        score: 0,
        maxScore: input.assignment.maxScore,
        status: 'submitted',
        teacherFeedback: '',
        gradedByUid: '',
        gradedByName: '',
        staffEmails: [],
      });
      await setDoc(doc(db, 'assignmentSubmissions', docId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('ቀድሞ ስለታረመ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function gradeOrCreateAssignmentSubmission(params: {
  gradedByUid: string;
  gradedByName: string;
  staffEmails: string[];
  assignment: Assignment;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
  score: number;
  teacherFeedback: string;
}) {
  const mergedStaff = Array.from(
    new Set([...(params.staffEmails || []), ...(params.assignment.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);

  const docId = `${params.assignment.id}_${params.studentUid}`;
  const path = `assignmentSubmissions/${docId}`;
  const clampedScore = Math.min(
    params.assignment.maxScore,
    Math.max(0, Math.round(Number(params.score) || 0))
  );
  const cleanFeedback = sanitizeText(params.teacherFeedback, 1000);
  const cleanGrader = sanitizeText(params.gradedByName || 'መምህር', 120);

  try {
    const existing = await getDoc(doc(db, 'assignmentSubmissions', docId));
    if (existing.exists()) {
      await updateDoc(doc(db, 'assignmentSubmissions', docId), {
        score: clampedScore,
        status: 'graded',
        teacherFeedback: cleanFeedback,
        gradedByUid: params.gradedByUid,
        gradedByName: cleanGrader,
        staffEmails: mergedStaff,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload = validateAssignmentSubmissionPayload({
        assignmentId: params.assignment.id,
        assignmentTitle: params.assignment.titleAm,
        taskType: params.assignment.taskType,
        studentUid: params.studentUid,
        studentName: params.studentName,
        baptismalName: params.baptismalName,
        classLevel: params.classLevel,
        responseText: 'በቃል / በክፍል ውስጥ የተገመገመ',
        score: clampedScore,
        maxScore: params.assignment.maxScore,
        status: 'graded',
        teacherFeedback: cleanFeedback,
        gradedByUid: params.gradedByUid,
        gradedByName: cleanGrader,
        staffEmails: mergedStaff,
      });
      await setDoc(doc(db, 'assignmentSubmissions', docId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAssignmentSubmission(id: string) {
  const path = `assignmentSubmissions/${id}`;
  try {
    await deleteDoc(doc(db, 'assignmentSubmissions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// MODULE #4: MEMBER MONTHLY DUES & OFFICIAL DIGITAL RECEIPTS
// ============================================================================

export function subscribeContributionsForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: MemberContribution[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'memberContributions';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : isDeptCodeVirtualEmail(userEmail, 'finance_property')
    ? query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      )
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MemberContribution[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MemberContribution, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentContributions(
  studentUid: string,
  onData: (items: MemberContribution[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'memberContributions';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: MemberContribution[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MemberContribution, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createMemberContribution(
  recordedByUid: string,
  input: {
    receiptNumber: string;
    studentUid: string;
    studentName: string;
    baptismalName: string;
    classLevel: AgeGroup;
    category: ContributionCategory;
    monthLabel: string;
    amountEtb: number;
    paymentMethod: ContributionPaymentMethod;
    paidDate: string;
    notes: string;
    recordedByName: string;
    staffEmails: string[];
  }
) {
  const clean = validateContributionPayload(input);
  const path = 'memberContributions';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      recordedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMemberContribution(id: string) {
  const path = `memberContributions/${id}`;
  try {
    await deleteDoc(doc(db, 'memberContributions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeExpensesForStaff(
  userEmail: string,
  isBootstrapped: boolean,
  onData: (items: SchoolExpense[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'schoolExpenses';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : isDeptCodeVirtualEmail(userEmail, 'finance_property')
    ? query(
        collection(db, path),
        where('recordedByUid', '>=', 'dep_finance_property__'),
        where('recordedByUid', '<', 'dep_finance_property__~'),
        limit(maxDocs)
      )
    : query(collection(db, path), where('staffEmails', 'array-contains', userEmail), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SchoolExpense[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SchoolExpense, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createSchoolExpense(
  recordedByUid: string,
  input: {
    voucherNumber: string;
    title: string;
    category: ExpenseCategory;
    amountEtb: number;
    paymentMethod: ContributionPaymentMethod;
    expenseDate: string;
    notes: string;
    recordedByName: string;
    staffEmails: string[];
  }
) {
  const clean = validateExpensePayload(input);
  const path = 'schoolExpenses';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      recordedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSchoolExpense(id: string) {
  const path = `schoolExpenses/${id}`;
  try {
    await deleteDoc(doc(db, 'schoolExpenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// MODULE #5: SPIRITUAL Q&A DESK & KNOWLEDGE BASE FAQ
// ============================================================================

export function subscribeSpiritualQuestionsForStaff(
  _userEmail: string,
  isBootstrapped: boolean,
  onData: (items: SpiritualQuestion[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 250
) {
  const path = 'spiritualQuestions';
  const q = isBootstrapped
    ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs))
    : query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SpiritualQuestion[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SpiritualQuestion, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeStudentSpiritualQuestions(
  studentUid: string,
  onData: (items: SpiritualQuestion[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'spiritualQuestions';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SpiritualQuestion[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SpiritualQuestion, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribePublicFaqQuestions(
  onData: (items: SpiritualQuestion[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 120
) {
  const path = 'spiritualQuestions';
  const q = query(collection(db, path), where('isPublicFaq', '==', true), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SpiritualQuestion[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SpiritualQuestion, 'id'>),
        }))
        .sort((a, b) => getMillis(b.updatedAt) - getMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function submitSpiritualQuestion(input: {
  studentUid: string;
  studentName: string;
  classLevel: AgeGroup;
  category: SpiritualQuestionCategory;
  questionTitle: string;
  questionBody: string;
  isAnonymous: boolean;
}) {
  const clean = validateSpiritualQuestionPayload(input);
  const path = 'spiritualQuestions';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      status: 'pending' as SpiritualQuestionStatus,
      answerBody: '',
      answeredByName: '',
      answeredByUid: '',
      isPublicFaq: false,
      staffEmails: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function answerSpiritualQuestion(params: {
  answeredByUid: string;
  answeredByName: string;
  staffEmails: string[];
  questionId: string;
  answerBody: string;
  category: SpiritualQuestionCategory;
  isPublicFaq: boolean;
}) {
  const cleanAnswer = sanitizeText(params.answerBody, 4000);
  if (cleanAnswer.length < 4) {
    throw new Error('እባክዎ መልስ (ቢያንስ 4 ፊደላት) ያስገቡ።');
  }
  const cleanName = sanitizeText(params.answeredByName || 'የትምህርት ክፍል መምህር', 120);
  const mergedStaff = Array.from(
    new Set([...(params.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
  ).slice(0, 10);

  const path = `spiritualQuestions/${params.questionId}`;
  try {
    await updateDoc(doc(db, 'spiritualQuestions', params.questionId), {
      status: 'answered' as SpiritualQuestionStatus,
      answerBody: cleanAnswer,
      answeredByName: cleanName,
      answeredByUid: params.answeredByUid,
      isPublicFaq: Boolean(params.isPublicFaq),
      category: params.category,
      staffEmails: mergedStaff,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSpiritualQuestion(questionId: string) {
  const path = `spiritualQuestions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'spiritualQuestions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// TEACHER PORTAL ROSTER & SELF-SERVICE ACCESS REQUESTS
// ============================================================================

export function subscribeTeachers(
  onData: (items: TeacherRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'teachers';
  const q = query(collection(db, path), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TeacherRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TeacherRecord, 'id'>),
        }))
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeOwnTeacherProfile(
  uid: string,
  onData: (record: TeacherRecord | null) => void,
  onError?: (err: Error) => void
) {
  if (!uid || !isValidIdString(uid)) {
    onData(null);
    return () => {};
  }
  const path = `teachers/${uid}`;
  return onSnapshot(
    doc(db, 'teachers', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<TeacherRecord, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        onData(null);
      }
    }
  );
}

export async function upsertTeacherRecord(
  adminUid: string,
  input: {
    uid: string;
    email: string;
    displayName: string;
    baptismalName?: string;
    phone?: string;
    specialization?: string;
    assignedClasses: ClassLevelKey[];
    assignedSubjects?: AnnualSubjectKey[];
    status?: TeacherStatus;
  }
) {
  const clean = validateTeacherPayload(input);
  const path = `teachers/${clean.uid}`;
  try {
    const ref = doc(db, 'teachers', clean.uid);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        email: clean.email,
        displayName: clean.displayName,
        baptismalName: clean.baptismalName,
        phone: clean.phone,
        specialization: clean.specialization,
        assignedClasses: clean.assignedClasses,
        assignedSubjects: clean.assignedSubjects,
        status: clean.status,
        addedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...clean,
        addedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTeacherRecord(uid: string) {
  const path = `teachers/${uid}`;
  try {
    await deleteDoc(doc(db, 'teachers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAllTeacherAccessRequests(
  onData: (items: TeacherAccessRequest[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'teacherAccessRequests';
  const q = query(collection(db, path), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TeacherAccessRequest[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TeacherAccessRequest, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeOwnTeacherAccessRequest(
  uid: string,
  onData: (req: TeacherAccessRequest | null) => void,
  onError?: (err: Error) => void
) {
  if (!uid || !isValidIdString(uid)) {
    onData(null);
    return () => {};
  }
  const path = `teacherAccessRequests/${uid}`;
  return onSnapshot(
    doc(db, 'teacherAccessRequests', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<TeacherAccessRequest, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        onData(null);
      }
    }
  );
}

export async function submitTeacherAccessRequest(input: {
  uid: string;
  email: string;
  displayName: string;
  baptismalName?: string;
  phone?: string;
  specialization?: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects?: AnnualSubjectKey[];
  note?: string;
}) {
  const clean = validateTeacherAccessRequestPayload(input);
  const path = `teacherAccessRequests/${clean.uid}`;
  try {
    const existing = await getDoc(doc(db, 'teacherAccessRequests', clean.uid));
    if (existing.exists()) {
      const prev = existing.data() as TeacherAccessRequest;
      if (prev.status === 'pending') {
        throw new Error('የመምህርነት መዳረሻ ጥያቄዎ ቀድሞ ተልኳል፤ የዋና አስተዳዳሪውን ማጽደቂያ በመጠበቅ ላይ ነው።');
      }
      await deleteDoc(doc(db, 'teacherAccessRequests', clean.uid));
    }
    await setDoc(doc(db, 'teacherAccessRequests', clean.uid), {
      ...clean,
      status: 'pending' as TeacherAccessRequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('ቀድሞ ተልኳል')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function approveTeacherAccessRequest(
  adminUid: string,
  req: TeacherAccessRequest,
  overrideClasses?: ClassLevelKey[],
  overrideSubjects?: AnnualSubjectKey[]
) {
  const cleanTeacher = validateTeacherPayload({
    uid: req.uid,
    email: req.email,
    displayName: req.displayName,
    baptismalName: req.baptismalName,
    phone: req.phone,
    specialization: req.specialization,
    assignedClasses: overrideClasses && overrideClasses.length > 0 ? overrideClasses : req.assignedClasses,
    assignedSubjects: overrideSubjects ?? req.assignedSubjects,
    status: 'active',
  });
  const batch = writeBatch(db);
  const teacherRef = doc(db, 'teachers', req.uid);
  const existingTeacher = await getDoc(teacherRef);
  if (existingTeacher.exists()) {
    batch.update(teacherRef, {
      email: cleanTeacher.email,
      displayName: cleanTeacher.displayName,
      baptismalName: cleanTeacher.baptismalName,
      phone: cleanTeacher.phone,
      specialization: cleanTeacher.specialization,
      assignedClasses: cleanTeacher.assignedClasses,
      assignedSubjects: cleanTeacher.assignedSubjects,
      status: 'active' as TeacherStatus,
      addedByUid: adminUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(teacherRef, {
      ...cleanTeacher,
      addedByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.update(doc(db, 'teacherAccessRequests', req.id), {
    assignedClasses: cleanTeacher.assignedClasses,
    assignedSubjects: cleanTeacher.assignedSubjects,
    status: 'approved' as TeacherAccessRequestStatus,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teacherAccessRequests/${req.id}`);
  }
}

export async function rejectTeacherAccessRequest(requestId: string) {
  const path = `teacherAccessRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'teacherAccessRequests', requestId), {
      status: 'rejected' as TeacherAccessRequestStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherAccessRequest(requestId: string) {
  const path = `teacherAccessRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'teacherAccessRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Phone-Registered Teacher Accounts (`teacherAccounts/tea_{phoneKey}`) ---
export function toTeacherSession(account: TeacherAccount): TeacherSession {
  return {
    uid: account.id,
    phoneKey: account.phoneKey,
    phone: account.phone,
    ...(account.username ? { username: account.username } : {}),
    firstName: account.firstName,
    fatherName: account.fatherName,
    grandfatherName: account.grandfatherName,
    fullName: account.fullName,
    baptismalName: account.baptismalName,
    gender: account.gender,
    age: account.age,
    educationLevel: account.educationLevel,
    specialization: account.specialization,
    experienceYears: account.experienceYears,
    previousServiceChurch: account.previousServiceChurch,
    email: account.email,
    address: account.address,
    assignedClasses: account.assignedClasses,
    assignedSubjects: account.assignedSubjects,
    notes: account.notes,
    status: account.status,
  };
}

export async function checkTeacherPhoneExists(phone: string): Promise<boolean> {
  const phoneKey = normalizePhoneToKey(phone);
  const accountId = `tea_${phoneKey}`;
  try {
    const snap = await getDocFromServer(doc(db, 'teacherAccounts', accountId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function registerTeacherAccount(input: {
  accessCode: string;
  username: string;
  phone: string;
  password: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  baptismalName: string;
  gender: TeacherGender;
  age: number;
  educationLevel: string;
  specialization: string;
  experienceYears: number;
  previousServiceChurch: string;
  email?: string;
  address?: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  notes: string;
}): Promise<TeacherAccount> {
  const clean = validateTeacherAccountPayload({
    ...input,
    requireUsername: true,
  });
  const username = clean.username!;
  const usernameLower = clean.usernameLower!;
  const { codeId } = await getAccessCodeDocId(input.accessCode);
  const accountId = `tea_${clean.phoneKey}`;
  const indexId = usernameToIndexId(usernameLower);
  const path = `teacherAccounts/${accountId}`;

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashTeacherPassword(passwordSalt, clean.phoneKey, input.password);
  let finalStatus: TeacherAccountStatus = 'pending';

  try {
    await runTransaction(db, async (tx) => {
      const codeRef = doc(db, 'accessCodes', codeId);
      const idxRef = doc(db, 'usernameIndex', indexId);
      const accRef = doc(db, 'teacherAccounts', accountId);

      const [codeSnap, idxSnap, accSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(idxRef),
        tx.get(accRef),
      ]);

      if (!codeSnap.exists()) {
        throw new Error('ያስገቡት የመምህር መመዝገቢያ ኮድ አልተገኘም። እባክዎ ከአስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።');
      }
      const codeData = codeSnap.data() as Omit<RegistrationAccessCode, 'id'>;
      if (codeData.role !== 'teacher') {
        throw new Error('ይህ ኮድ ለመምህር ምዝገባ አይደለም።');
      }
      if (codeData.status !== 'active' || codeData.usedCount >= codeData.maxUses) {
        throw new Error('ይህ የመመዝገቢያ ኮድ ታግዷል ወይም የአጠቃቀም ገደቡ አልቋል።');
      }
      if (accSnap.exists()) {
        throw new Error('ይህ የስልክ ቁጥር አስቀድሞ በመምህርነት ተመዝግቧል። እባክዎ በተጠቃሚ ስምዎ (Username) እና በይለፍ ቃልዎ ይግቡ።');
      }
      if (idxSnap.exists()) {
        throw new Error('ይህ የተጠቃሚ ስም (Username) አስቀድሞ ተይዟል። እባክዎ ሌላ ስም ይምረጡ።');
      }

      finalStatus = codeData.autoApprove ? 'approved' : 'pending';
      const nextUsed = codeData.usedCount + 1;
      const nextCodeStatus: AccessCodeStatus =
        nextUsed >= codeData.maxUses ? 'exhausted' : 'active';

      tx.set(accRef, {
        phoneKey: clean.phoneKey,
        phone: clean.phone,
        username,
        usernameLower,
        accessCodeId: codeId,
        passwordSalt,
        passwordHash,
        firstName: clean.firstName,
        fatherName: clean.fatherName,
        grandfatherName: clean.grandfatherName,
        fullName: clean.fullName,
        baptismalName: clean.baptismalName,
        gender: clean.gender,
        age: clean.age,
        educationLevel: clean.educationLevel,
        specialization: clean.specialization,
        experienceYears: clean.experienceYears,
        previousServiceChurch: clean.previousServiceChurch,
        email: clean.email,
        address: clean.address,
        assignedClasses: clean.assignedClasses,
        assignedSubjects: clean.assignedSubjects,
        notes: clean.notes,
        status: finalStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(idxRef, {
        usernameLower,
        role: 'teacher' as AccessCodeRole,
        department: '',
        accountId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(codeRef, {
        usedCount: nextUsed,
        status: nextCodeStatus,
        lastUsedByUid: accountId,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('አስቀድሞ') ||
        error.message.includes('ኮድ') ||
        error.message.includes('ተጠቃሚ ስም') ||
        error.message.includes('ገደቡ'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: accountId,
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    username,
    usernameLower,
    accessCodeId: codeId,
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    educationLevel: clean.educationLevel,
    specialization: clean.specialization,
    experienceYears: clean.experienceYears,
    previousServiceChurch: clean.previousServiceChurch,
    email: clean.email,
    address: clean.address,
    assignedClasses: clean.assignedClasses,
    assignedSubjects: clean.assignedSubjects,
    notes: clean.notes,
    status: finalStatus,
  };
}

export async function loginTeacherWithCredentials(
  identifier: string,
  password: string
): Promise<TeacherAccount> {
  if (!password || password.length < 1) {
    throw new Error('እባክዎ የይለፍ ቃልዎን ያስገቡ።');
  }
  const { accountId } = await resolveAccountIdByIdentifier(identifier, 'teacher');
  const path = `teacherAccounts/${accountId}`;

  let snapData: Omit<TeacherAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(doc(db, 'teacherAccounts', accountId));
    if (snap.exists()) {
      snapData = snap.data() as Omit<TeacherAccount, 'id'>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error('ይህ የመምህር መለያ ገና አልተመዘገበም። እባክዎ መጀመሪያ በአስተዳዳሪ ኮድ ይመዝገቡ።');
  }

  const computedHash = await hashTeacherPassword(
    snapData.passwordSalt,
    snapData.phoneKey,
    password
  );
  if (computedHash !== snapData.passwordHash) {
    throw new Error('ያስገቡት የይለፍ ቃል ትክክል አይደለም። እባክዎ ደግመው ይሞክሩ።');
  }

  return {
    id: accountId,
    ...snapData,
  };
}

export async function loginTeacherWithPhone(
  phone: string,
  password: string
): Promise<TeacherAccount> {
  return loginTeacherWithCredentials(phone, password);
}

export function subscribeTeacherAccountById(
  accountId: string,
  onAccount: (account: TeacherAccount | null) => void,
  onError?: (err: Error) => void
) {
  if (!accountId || !accountId.startsWith('tea_')) {
    onAccount(null);
    return () => {};
  }
  const path = `teacherAccounts/${accountId}`;
  return onSnapshot(
    doc(db, 'teacherAccounts', accountId),
    (snap) => {
      if (!snap.exists()) {
        onAccount(null);
        return;
      }
      onAccount({
        id: snap.id,
        ...(snap.data() as Omit<TeacherAccount, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllTeacherAccounts(
  onData: (items: TeacherAccount[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 150
) {
  const path = 'teacherAccounts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TeacherAccount[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<TeacherAccount, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function adminUpdateTeacherAccount(
  id: string,
  updates: {
    status: TeacherAccountStatus;
    assignedClasses: ClassLevelKey[];
    assignedSubjects: AnnualSubjectKey[];
    specialization: string;
    notes: string;
    rejectionReason?: string;
  }
) {
  const clean = validateAdminTeacherAccountUpdatePayload(updates);
  const path = `teacherAccounts/${id}`;
  try {
    await updateDoc(doc(db, 'teacherAccounts', id), {
      status: clean.status,
      assignedClasses: clean.assignedClasses,
      assignedSubjects: clean.assignedSubjects,
      specialization: clean.specialization,
      notes: clean.notes,
      rejectionReason: clean.rejectionReason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetTeacherPassword(id: string, newPassword: string) {
  if (!newPassword || newPassword.trim().length < 4) {
    throw new Error('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }
  const path = `teacherAccounts/${id}`;
  try {
    const snap = await getDoc(doc(db, 'teacherAccounts', id));
    if (!snap.exists()) {
      throw new Error('የመምህሩ መዝገብ አልተገኘም።');
    }
    const acc = snap.data() as Omit<TeacherAccount, 'id'>;
    const newSalt = generateRandomSalt();
    const newHash = await hashTeacherPassword(newSalt, acc.phoneKey, newPassword);
    await updateDoc(doc(db, 'teacherAccounts', id), {
      passwordSalt: newSalt,
      passwordHash: newHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resubmitRejectedTeacherAccount(
  phone: string,
  password: string,
  updates: {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    baptismalName: string;
    gender: TeacherGender;
    age: number;
    educationLevel: string;
    specialization: string;
    experienceYears: number;
    previousServiceChurch: string;
    email?: string;
    address?: string;
    assignedClasses: ClassLevelKey[];
    assignedSubjects: AnnualSubjectKey[];
    notes: string;
  }
): Promise<TeacherAccount> {
  const verified = await loginTeacherWithPhone(phone, password);
  if (verified.status !== 'rejected') {
    throw new Error('በድጋሚ መላክ የሚቻለው ውድቅ የተደረገ (Rejected) የመምህር ምዝገባ ብቻ ነው።');
  }
  const clean = validateTeacherAccountResubmitPayload(updates);
  const path = `teacherAccounts/${verified.id}`;
  try {
    await updateDoc(doc(db, 'teacherAccounts', verified.id), {
      firstName: clean.firstName,
      fatherName: clean.fatherName,
      grandfatherName: clean.grandfatherName,
      fullName: clean.fullName,
      baptismalName: clean.baptismalName,
      gender: clean.gender,
      age: clean.age,
      educationLevel: clean.educationLevel,
      specialization: clean.specialization,
      experienceYears: clean.experienceYears,
      previousServiceChurch: clean.previousServiceChurch,
      email: clean.email,
      address: clean.address,
      assignedClasses: clean.assignedClasses,
      assignedSubjects: clean.assignedSubjects,
      notes: clean.notes,
      status: 'pending' as TeacherAccountStatus,
      rejectionReason: '',
      updatedAt: serverTimestamp(),
    });
    return {
      ...verified,
      ...clean,
      status: 'pending',
      rejectionReason: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTeacherOwnProfile(
  teacherUid: string,
  updates: {
    baptismalName: string;
    educationLevel: string;
    specialization: string;
    experienceYears: number;
    previousServiceChurch: string;
    email?: string;
    address?: string;
    notes: string;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<TeacherAccount> {
  const path = `teacherAccounts/${teacherUid}`;
  const clean = validateTeacherAccountSelfUpdatePayload(updates);
  try {
    const snap = await getDoc(doc(db, 'teacherAccounts', teacherUid));
    if (!snap.exists()) {
      throw new Error('የመምህር መዝገብዎ አልተገኘም።');
    }
    const existing = snap.data() as Omit<TeacherAccount, 'id'>;
    let nextSalt = existing.passwordSalt;
    let nextHash = existing.passwordHash;

    if (updates.newPassword && updates.newPassword.trim().length > 0) {
      if (updates.newPassword.trim().length < 4) {
        throw new Error('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      }
      if (!updates.currentPassword) {
        throw new Error('የይለፍ ቃል ለመቀየር እባክዎ የአሁኑን የይለፍ ቃል ያስገቡ።');
      }
      const checkHash = await hashTeacherPassword(
        existing.passwordSalt,
        existing.phoneKey,
        updates.currentPassword
      );
      if (checkHash !== existing.passwordHash) {
        throw new Error('ያስገቡት የአሁኑ የይለፍ ቃል ትክክል አይደለም።');
      }
      nextSalt = generateRandomSalt();
      nextHash = await hashTeacherPassword(nextSalt, existing.phoneKey, updates.newPassword);
    }

    await updateDoc(doc(db, 'teacherAccounts', teacherUid), {
      baptismalName: clean.baptismalName,
      educationLevel: clean.educationLevel,
      specialization: clean.specialization,
      experienceYears: clean.experienceYears,
      previousServiceChurch: clean.previousServiceChurch,
      email: clean.email,
      address: clean.address,
      notes: clean.notes,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
      updatedAt: serverTimestamp(),
    });

    return {
      id: teacherUid,
      ...existing,
      ...clean,
      passwordSalt: nextSalt,
      passwordHash: nextHash,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherAccount(id: string) {
  const path = `teacherAccounts/${id}`;
  try {
    await deleteDoc(doc(db, 'teacherAccounts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminCreateWalkInTeacher(input: {
  phone: string;
  password: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  baptismalName: string;
  gender: TeacherGender;
  age: number;
  educationLevel: string;
  specialization: string;
  experienceYears: number;
  previousServiceChurch: string;
  email?: string;
  address?: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  notes: string;
}): Promise<TeacherAccount> {
  const clean = validateTeacherAccountPayload(input);
  const accountId = `tea_${clean.phoneKey}`;
  const path = `teacherAccounts/${accountId}`;

  const existing = await getDoc(doc(db, 'teacherAccounts', accountId));
  if (existing.exists()) {
    throw new Error('ይህ የስልክ ቁጥር አስቀድሞ በመምህርነት ተመዝግቧል።');
  }

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashTeacherPassword(passwordSalt, clean.phoneKey, input.password);

  const docData = {
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    educationLevel: clean.educationLevel,
    specialization: clean.specialization,
    experienceYears: clean.experienceYears,
    previousServiceChurch: clean.previousServiceChurch,
    email: clean.email,
    address: clean.address,
    assignedClasses: clean.assignedClasses,
    assignedSubjects: clean.assignedSubjects,
    notes: clean.notes,
    status: 'approved' as TeacherAccountStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'teacherAccounts', accountId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: accountId,
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    passwordSalt,
    passwordHash,
    firstName: clean.firstName,
    fatherName: clean.fatherName,
    grandfatherName: clean.grandfatherName,
    fullName: clean.fullName,
    baptismalName: clean.baptismalName,
    gender: clean.gender,
    age: clean.age,
    educationLevel: clean.educationLevel,
    specialization: clean.specialization,
    experienceYears: clean.experienceYears,
    previousServiceChurch: clean.previousServiceChurch,
    email: clean.email,
    address: clean.address,
    assignedClasses: clean.assignedClasses,
    assignedSubjects: clean.assignedSubjects,
    notes: clean.notes,
    status: 'approved',
  };
}

// --- PIN Reset Requests ---

export async function submitPinResetRequest(input: {
  accountRole: 'student' | 'teacher';
  phone: string;
  requesterName: string;
  note?: string;
}): Promise<PinResetRequest> {
  const clean = validatePinResetRequestPayload(input);
  const targetCollection = clean.accountRole === 'student' ? 'studentAccounts' : 'teacherAccounts';
  const targetId = `${clean.accountRole === 'student' ? 'stu' : 'tea'}_${clean.phoneKey}`;

  try {
    const snap = await getDoc(doc(db, targetCollection, targetId));
    if (!snap.exists()) {
      throw new Error(
        clean.accountRole === 'student'
          ? 'ይህ የስልክ ቁጥር በተማሪነት አልተመዘገበም። እባክዎ ትክክለኛውን የስልክ ቁጥር ያስገቡ።'
          : 'ይህ የስልክ ቁጥር በመምህርነት አልተመዘገበም። እባክዎ ትክክለኛውን የስልክ ቁጥር ያስገቡ።'
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('አልተመዘገበም')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `${targetCollection}/${targetId}`);
  }

  const ref = doc(collection(db, 'pinResetRequests'));
  const path = `pinResetRequests/${ref.id}`;
  const docData = {
    accountRole: clean.accountRole,
    phoneKey: clean.phoneKey,
    phone: clean.phone,
    requesterName: clean.requesterName,
    note: clean.note,
    status: 'pending' as PinResetRequestStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    ...clean,
    status: 'pending',
  };
}

export function subscribePinResetRequests(
  onData: (items: PinResetRequest[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  const path = 'pinResetRequests';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PinResetRequest[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PinResetRequest, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function adminResolvePinResetRequest(
  requestId: string,
  status: 'resolved' | 'dismissed',
  resolvedByUid: string,
  adminNote = ''
) {
  const path = `pinResetRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'pinResetRequests', requestId), {
      status,
      resolvedByUid: sanitizeText(resolvedByUid, 128),
      adminNote: sanitizeText(adminNote, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePinResetRequest(requestId: string) {
  const path = `pinResetRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'pinResetRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Class Timetables ---

export function subscribeClassTimetables(
  onData: (items: ClassTimetableEntry[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'classTimetables';
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ClassTimetableEntry[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ClassTimetableEntry, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createClassTimetableEntry(
  authorId: string,
  authorName: string,
  input: {
    classLevel: ClassLevelKey;
    dayType: TimetableDayType;
    startTime: string;
    endTime: string;
    subjectLabel: string;
    teacherName?: string;
    roomLabel?: string;
    notes?: string;
  }
): Promise<ClassTimetableEntry> {
  if (!isValidIdString(authorId)) {
    throw new Error('የአዘጋጅ መለያ ትክክል አይደለም።');
  }
  const clean = validateClassTimetablePayload(input);
  const cleanAuthorName = sanitizeText(authorName, 120) || 'መምህር';
  const ref = doc(collection(db, 'classTimetables'));
  const path = `classTimetables/${ref.id}`;
  const docData = {
    ...clean,
    authorId,
    authorName: cleanAuthorName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    ...clean,
    authorId,
    authorName: cleanAuthorName,
  };
}

export async function updateClassTimetableEntry(
  entryId: string,
  input: {
    classLevel: ClassLevelKey;
    dayType: TimetableDayType;
    startTime: string;
    endTime: string;
    subjectLabel: string;
    teacherName?: string;
    roomLabel?: string;
    notes?: string;
  }
) {
  const clean = validateClassTimetablePayload(input);
  const path = `classTimetables/${entryId}`;
  try {
    await updateDoc(doc(db, 'classTimetables', entryId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClassTimetableEntry(entryId: string) {
  const path = `classTimetables/${entryId}`;
  try {
    await deleteDoc(doc(db, 'classTimetables', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Student Absence Excuse Requests (የፈቃድ ጥያቄ) ---

export function subscribeStudentAbsenceRequests(
  studentUid: string,
  onData: (items: AbsenceRequest[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 60
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'absenceRequests';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AbsenceRequest[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AbsenceRequest, 'id'>),
        }))
        .sort((a, b) => b.absenceDate.localeCompare(a.absenceDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllAbsenceRequests(
  onData: (items: AbsenceRequest[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 250,
  isGlobalStaff = true
) {
  const path = 'absenceRequests';
  const q = isGlobalStaff
    ? query(collection(db, path), limit(maxDocs))
    : query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AbsenceRequest[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AbsenceRequest, 'id'>),
        }))
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return b.absenceDate.localeCompare(a.absenceDate);
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createAbsenceRequest(input: {
  studentUid: string;
  studentName: string;
  baptismalName?: string;
  classLevel: AgeGroup;
  studyMode?: StudentStudyMode;
  absenceDate: string;
  dayType: TimetableDayType;
  reasonCategory: AbsenceReasonCategory;
  reasonText: string;
}): Promise<AbsenceRequest> {
  const clean = validateAbsenceRequestPayload(input);
  const ref = doc(collection(db, 'absenceRequests'));
  const path = `absenceRequests/${ref.id}`;
  const staffEmails = [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()];
  const docData = {
    ...clean,
    status: 'pending' as AbsenceRequestStatus,
    staffNote: '',
    reviewedByUid: '',
    reviewedByName: '',
    staffEmails,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    ...clean,
    status: 'pending',
    staffNote: '',
    reviewedByUid: '',
    reviewedByName: '',
    staffEmails,
  };
}

export async function reviewAbsenceRequest(
  req: AbsenceRequest,
  decision: {
    status: 'approved' | 'rejected';
    staffNote: string;
    reviewedByUid: string;
    reviewedByName: string;
    staffEmails: string[];
  }
) {
  if (!isValidIdString(decision.reviewedByUid)) {
    throw new Error('የአስተዳዳሪ ወይም የመምህር መለያ ትክክል አይደለም።');
  }
  const cleanNote = sanitizeText(decision.staffNote || '', 400);
  const cleanReviewerName = sanitizeText(decision.reviewedByName || 'መምህር', 120) || 'መምህር';
  const cleanStaffEmails = Array.from(
    new Set(
      (decision.staffEmails || [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);
  if (cleanStaffEmails.length === 0) {
    cleanStaffEmails.push(BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
  }

  const reqRef = doc(db, 'absenceRequests', req.id);
  const path = `absenceRequests/${req.id}`;

  try {
    await updateDoc(reqRef, {
      status: decision.status,
      staffNote: cleanNote,
      reviewedByUid: decision.reviewedByUid,
      reviewedByName: cleanReviewerName,
      staffEmails: cleanStaffEmails,
      updatedAt: serverTimestamp(),
    });

    if (decision.status === 'approved') {
      const attPayload = validateAttendancePayload({
        department: 'education_training',
        sessionDate: req.absenceDate,
        sessionTitle: 'በፈቃድ የጸደቀ መቅረት',
        studentUid: req.studentUid,
        studentName: req.studentName,
        baptismalName: req.baptismalName,
        classLevel: normalizeClassLevel(req.classLevel),
        status: 'excused',
        notes: cleanNote ? `የፈቃድ ጥያቄ ጸድቋል፡ ${cleanNote}` : 'የፈቃድ ጥያቄ በመምህር/አስተዳዳሪ ጸድቋል',
        staffEmails: cleanStaffEmails,
      });
      const attId = `${attPayload.department}_${attPayload.sessionDate}_${attPayload.studentUid}`;
      const attRef = doc(db, 'attendance', attId);
      const existingAtt = await getDoc(attRef);
      if (existingAtt.exists()) {
        await updateDoc(attRef, {
          sessionMonth: attPayload.sessionMonth,
          sessionTitle: attPayload.sessionTitle,
          studentName: attPayload.studentName,
          baptismalName: attPayload.baptismalName,
          classLevel: attPayload.classLevel,
          status: 'excused',
          notes: attPayload.notes,
          staffEmails: attPayload.staffEmails,
          recordedByUid: decision.reviewedByUid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(attRef, {
          ...attPayload,
          recordedByUid: decision.reviewedByUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAbsenceRequest(requestId: string) {
  const path = `absenceRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'absenceRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Weekly Service Rosters (የአገልግሎት እና የተረኛ መደብ) ---

export function subscribeServiceRosters(
  onData: (items: ServiceRosterEntry[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'serviceRosters';
  const q = query(collection(db, path), orderBy('dutyDate', 'asc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ServiceRosterEntry[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ServiceRosterEntry, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createServiceRosterEntry(
  authorId: string,
  authorName: string,
  input: {
    dutyDate: string;
    dayType: TimetableDayType;
    classLevel: ClassLevelKey | 'all';
    dutyRole: ServiceDutyRole;
    dutyTitle: string;
    assignedNames: string;
    notes?: string;
  }
): Promise<ServiceRosterEntry> {
  if (!isValidIdString(authorId)) {
    throw new Error('የአዘጋጅ መለያ ትክክል አይደለም።');
  }
  const clean = validateServiceRosterPayload(input);
  const cleanAuthorName = sanitizeText(authorName, 120) || 'አስተዳዳሪ';
  const ref = doc(collection(db, 'serviceRosters'));
  const path = `serviceRosters/${ref.id}`;

  try {
    await setDoc(ref, {
      ...clean,
      authorId,
      authorName: cleanAuthorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    ...clean,
    authorId,
    authorName: cleanAuthorName,
  };
}

export async function updateServiceRosterEntry(
  rosterId: string,
  input: {
    dutyDate: string;
    dayType: TimetableDayType;
    classLevel: ClassLevelKey | 'all';
    dutyRole: ServiceDutyRole;
    dutyTitle: string;
    assignedNames: string;
    notes?: string;
  }
) {
  const clean = validateServiceRosterPayload(input);
  const path = `serviceRosters/${rosterId}`;
  try {
    await updateDoc(doc(db, 'serviceRosters', rosterId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceRosterEntry(rosterId: string) {
  const path = `serviceRosters/${rosterId}`;
  try {
    await deleteDoc(doc(db, 'serviceRosters', rosterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Physical Library Books & Property Inventory & Lending ---

export function subscribePropertyItems(
  onData: (items: PropertyItem[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300,
  options?: { staffEmail?: string; isBootstrapped?: boolean }
) {
  const path = 'propertyItems';
  const useDeptCodeQuery =
    Boolean(options?.staffEmail) &&
    !options?.isBootstrapped &&
    isDeptCodeVirtualEmail(options?.staffEmail || '', 'finance_property');
  const q = useDeptCodeQuery
    ? query(
        collection(db, path),
        where('authorId', '>=', 'dep_finance_property__'),
        where('authorId', '<', 'dep_finance_property__~'),
        limit(maxDocs)
      )
    : query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PropertyItem[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PropertyItem, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createPropertyItem(
  authorId: string,
  input: {
    itemCode: string;
    name: string;
    category: PropertyItemCategory;
    totalQuantity: number;
    availableQuantity?: number;
    location?: string;
    notes?: string;
  }
): Promise<PropertyItem> {
  if (!isValidIdString(authorId)) {
    throw new Error('የንብረት ክፍል መለያ ያስፈልጋል።');
  }
  const clean = validatePropertyItemPayload(input);
  const ref = doc(collection(db, 'propertyItems'));
  const path = `propertyItems/${ref.id}`;
  try {
    await setDoc(ref, {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: ref.id,
    ...clean,
    authorId,
  };
}

export async function updatePropertyItem(
  itemId: string,
  authorId: string,
  input: {
    itemCode: string;
    name: string;
    category: PropertyItemCategory;
    totalQuantity: number;
    availableQuantity: number;
    location?: string;
    notes?: string;
  }
) {
  if (!isValidIdString(authorId)) {
    throw new Error('የንብረት ክፍል መለያ ያስፈልጋል።');
  }
  const clean = validatePropertyItemPayload(input);
  const path = `propertyItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'propertyItems', itemId), {
      name: clean.name,
      category: clean.category,
      totalQuantity: clean.totalQuantity,
      availableQuantity: clean.availableQuantity,
      location: clean.location,
      notes: clean.notes,
      authorId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyItem(itemId: string) {
  const path = `propertyItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'propertyItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePropertyLoans(
  onData: (items: PropertyLoan[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 400,
  options?: { staffEmail?: string; isBootstrapped?: boolean }
) {
  const path = 'propertyLoans';
  const useDeptCodeQuery =
    Boolean(options?.staffEmail) &&
    !options?.isBootstrapped &&
    isDeptCodeVirtualEmail(options?.staffEmail || '', 'finance_property');
  const q = useDeptCodeQuery
    ? query(
        collection(db, path),
        where('recordedByUid', '>=', 'dep_finance_property__'),
        where('recordedByUid', '<', 'dep_finance_property__~'),
        limit(maxDocs)
      )
    : query(collection(db, path), orderBy('borrowDate', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PropertyLoan[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PropertyLoan, 'id'>),
        }))
        .sort((a, b) => b.borrowDate.localeCompare(a.borrowDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createPropertyLoan(
  recordedByUid: string,
  input: {
    loanCode: string;
    itemId?: string;
    itemName: string;
    category: PropertyItemCategory;
    quantity: number;
    borrowerName: string;
    borrowerPhone?: string;
    borrowerUid?: string;
    borrowDate: string;
    dueDate: string;
    notes?: string;
    recordedByName: string;
    staffEmails: string[];
  }
): Promise<PropertyLoan> {
  if (!isValidIdString(recordedByUid)) {
    throw new Error('የንብረት ክፍል መለያ ያስፈልጋል።');
  }
  const clean = validatePropertyLoanPayload({
    ...input,
    returnDate: '',
    status: 'borrowed',
    returnCondition: '',
  });
  const loanRef = doc(collection(db, 'propertyLoans'));
  const path = `propertyLoans/${loanRef.id}`;

  try {
    const batch = writeBatch(db);
    if (clean.itemId) {
      const itemRef = doc(db, 'propertyItems', clean.itemId);
      const itemSnap = await getDoc(itemRef);
      if (itemSnap.exists()) {
        const itemData = itemSnap.data() as Omit<PropertyItem, 'id'>;
        if (itemData.availableQuantity < clean.quantity) {
          throw new Error(
            `በቂ ቀሪ ብዛት የለም። በመጋዘን ያለው ቀሪ ብዛት ${itemData.availableQuantity} ብቻ ነው።`
          );
        }
        batch.update(itemRef, {
          availableQuantity: itemData.availableQuantity - clean.quantity,
          authorId: recordedByUid,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.set(loanRef, {
      ...clean,
      recordedByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (error instanceof Error && error.message.includes('በቂ ቀሪ ብዛት የለም')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: loanRef.id,
    ...clean,
    recordedByUid,
  };
}

export async function returnPropertyLoan(
  loan: PropertyLoan,
  recordedByUid: string,
  recordedByName: string,
  staffEmails: string[],
  resolution: {
    status: 'returned' | 'lost';
    returnDate: string;
    returnCondition: string;
  }
) {
  if (!isValidIdString(recordedByUid)) {
    throw new Error('የንብረት ክፍል መለያ ያስፈልጋል።');
  }
  const cleanReturnDate = sanitizeText(resolution.returnDate || '', 16);
  const cleanCondition = sanitizeText(resolution.returnCondition || '', 160);
  const cleanRecorderName = sanitizeText(recordedByName || loan.recordedByName, 120) || 'የንብረት ክፍል';
  const cleanStaffEmails = Array.from(
    new Set(
      [...staffEmails, ...(loan.staffEmails || [])]
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);
  if (cleanStaffEmails.length === 0) {
    cleanStaffEmails.push(BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
  }

  const loanRef = doc(db, 'propertyLoans', loan.id);
  const path = `propertyLoans/${loan.id}`;

  try {
    const batch = writeBatch(db);
    batch.update(loanRef, {
      status: resolution.status,
      returnDate: cleanReturnDate,
      returnCondition: cleanCondition,
      recordedByName: cleanRecorderName,
      recordedByUid,
      staffEmails: cleanStaffEmails,
      updatedAt: serverTimestamp(),
    });

    if (loan.status === 'borrowed' && resolution.status === 'returned' && loan.itemId) {
      const itemRef = doc(db, 'propertyItems', loan.itemId);
      const itemSnap = await getDoc(itemRef);
      if (itemSnap.exists()) {
        const itemData = itemSnap.data() as Omit<PropertyItem, 'id'>;
        const restoredQty = Math.min(
          itemData.totalQuantity,
          itemData.availableQuantity + loan.quantity
        );
        batch.update(itemRef, {
          availableQuantity: restoredQty,
          authorId: recordedByUid,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePropertyLoan(loan: PropertyLoan, recordedByUid?: string) {
  const path = `propertyLoans/${loan.id}`;
  try {
    const batch = writeBatch(db);
    if (loan.status === 'borrowed' && loan.itemId && recordedByUid && isValidIdString(recordedByUid)) {
      const itemRef = doc(db, 'propertyItems', loan.itemId);
      const itemSnap = await getDoc(itemRef);
      if (itemSnap.exists()) {
        const itemData = itemSnap.data() as Omit<PropertyItem, 'id'>;
        batch.update(itemRef, {
          availableQuantity: Math.min(itemData.totalQuantity, itemData.availableQuantity + loan.quantity),
          authorId: recordedByUid,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.delete(doc(db, 'propertyLoans', loan.id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// CLASS MONITOR / STUDENT DELEGATES & CLASS SESSION LOGS
// ============================================================================

export function subscribeStudentDelegateById(
  studentUid: string,
  onData: (delegate: StudentDelegate | null) => void,
  onError?: (err: Error) => void
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData(null);
    return () => {};
  }
  const path = `studentDelegates/${studentUid}`;
  return onSnapshot(
    doc(db, 'studentDelegates', studentUid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<StudentDelegate, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllStudentDelegates(
  isGlobalStaff: boolean,
  onData: (items: StudentDelegate[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'studentDelegates';
  const q = isGlobalStaff
    ? query(collection(db, path), limit(maxDocs))
    : query(collection(db, path), where('status', '==', 'active'), limit(maxDocs));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentDelegate[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentDelegate, 'id'>),
        }))
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
          return a.studentName.localeCompare(b.studentName);
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function upsertStudentDelegate(
  assignedByUid: string,
  input: {
    studentUid: string;
    studentName: string;
    baptismalName?: string;
    classLevel: AgeGroup;
    titleAm?: string;
    canTakeAttendance: boolean;
    canReviewExcuses: boolean;
    canSendClassAlerts: boolean;
    canLogClassReport: boolean;
    status?: StudentDelegateStatus;
    assignedByName?: string;
  }
) {
  if (!isValidIdString(assignedByUid)) {
    throw new Error('የአስተዳዳሪ ወይም የመምህር መለያ ያስፈልጋል።');
  }
  const clean = validateStudentDelegatePayload(input);
  const path = `studentDelegates/${clean.studentUid}`;
  const ref = doc(db, 'studentDelegates', clean.studentUid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...clean,
        assignedByUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...clean,
        assignedByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentDelegate(studentUid: string) {
  const path = `studentDelegates/${studentUid}`;
  try {
    await deleteDoc(doc(db, 'studentDelegates', studentUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchDelegateAttendanceForDate(
  sessionDate: string,
  studentUids: string[]
): Promise<Map<string, AttendanceRecord>> {
  const result = new Map<string, AttendanceRecord>();
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(sessionDate) || studentUids.length === 0) {
    return result;
  }
  const uniqueUids = Array.from(new Set(studentUids)).filter((uid) => /^stu_[0-9]{9,15}$/.test(uid));
  const snaps = await Promise.all(
    uniqueUids.map(async (uid) => {
      const docId = `education_training_${sessionDate}_${uid}`;
      try {
        const snap = await getDoc(doc(db, 'attendance', docId));
        return snap.exists()
          ? ({ id: snap.id, ...(snap.data() as Omit<AttendanceRecord, 'id'>) } as AttendanceRecord)
          : null;
      } catch {
        return null;
      }
    })
  );
  for (const rec of snaps) {
    if (rec) result.set(rec.id, rec);
  }
  return result;
}

export function subscribeDelegateRecordedAttendance(
  delegateUid: string,
  onData: (items: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  if (!delegateUid || !delegateUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'attendance';
  const q = query(collection(db, path), where('recordedByUid', '==', delegateUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeAllDelegateRecordedAttendance(
  onData: (items: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 500
) {
  const path = 'attendance';
  const q = query(
    collection(db, path),
    where('recordedByUid', '>=', 'stu_0'),
    where('recordedByUid', '<', 'stu_:'),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AttendanceRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeClassAbsenceRequestsForDelegate(
  classLevel: ClassLevelKey,
  onData: (items: AbsenceRequest[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300
) {
  const path = 'absenceRequests';
  const target = normalizeClassLevel(classLevel);
  const q = query(
    collection(db, path),
    where('studentUid', '>=', 'stu_0'),
    where('studentUid', '<', 'stu_:'),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AbsenceRequest[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AbsenceRequest, 'id'>),
        }))
        .filter((r) => normalizeClassLevel(r.classLevel) === target)
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return b.absenceDate.localeCompare(a.absenceDate);
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeClassSessionLogs(
  options: { scope: 'all' | 'phone_staff' | 'delegate'; delegateUid?: string },
  onData: (items: ClassSessionLog[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'classSessionLogs';
  let q;
  if (options.scope === 'delegate') {
    const uid = options.delegateUid || '';
    if (!uid.startsWith('stu_')) {
      onData([]);
      return () => {};
    }
    q = query(collection(db, path), where('delegateUid', '==', uid), limit(maxDocs));
  } else if (options.scope === 'phone_staff') {
    q = query(
      collection(db, path),
      where('delegateUid', '>=', 'stu_0'),
      where('delegateUid', '<', 'stu_:'),
      limit(maxDocs)
    );
  } else {
    q = query(collection(db, path), limit(maxDocs));
  }

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ClassSessionLog[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClassSessionLog, 'id'>),
        }))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createClassSessionLog(input: {
  sessionDate: string;
  dayType: TimetableDayType;
  classLevel: AgeGroup;
  teacherName: string;
  lessonTopic: string;
  attendanceFlag: ClassSessionAttendanceFlag;
  notes?: string;
  delegateUid: string;
  delegateName: string;
}): Promise<ClassSessionLog> {
  const staffEmails = [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()];
  const clean = validateClassSessionLogPayload({
    ...input,
    staffEmails,
  });
  const ref = doc(collection(db, 'classSessionLogs'));
  const path = `classSessionLogs/${ref.id}`;
  const docData = {
    ...clean,
    status: 'submitted' as const,
    reviewedByUid: '',
    reviewedByName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: ref.id,
    ...clean,
    status: 'submitted',
    reviewedByUid: '',
    reviewedByName: '',
  };
}

export async function reviewClassSessionLog(
  log: ClassSessionLog,
  reviewer: { uid: string; name: string; staffEmails: string[] }
) {
  if (!isValidIdString(reviewer.uid)) {
    throw new Error('የአስተዳዳሪ ወይም የመምህር መለያ ያስፈልጋል።');
  }
  const cleanName = sanitizeText(reviewer.name || 'መምህር', 120) || 'መምህር';
  const cleanEmails = Array.from(
    new Set(
      [...(reviewer.staffEmails || []), ...(log.staffEmails || []), BOOTSTRAPPED_ADMIN_EMAIL]
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  const path = `classSessionLogs/${log.id}`;
  try {
    await updateDoc(doc(db, 'classSessionLogs', log.id), {
      status: 'reviewed',
      reviewedByUid: reviewer.uid,
      reviewedByName: cleanName,
      staffEmails: cleanEmails,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClassSessionLog(id: string) {
  const path = `classSessionLogs/${id}`;
  try {
    await deleteDoc(doc(db, 'classSessionLogs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// PUBLIC CONTACT US INBOX ('contactMessages')
// ============================================================================

export async function submitContactMessage(input: {
  fullName: string;
  phone?: string;
  email?: string;
  subject: string;
  message: string;
}): Promise<string> {
  const clean = validateContactMessagePayload(input);
  const path = 'contactMessages';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeContactMessages(
  onData: (items: ContactMessage[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 150
) {
  const path = 'contactMessages';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ContactMessage[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ContactMessage, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function updateContactMessageStatus(
  id: string,
  input: {
    status: ContactMessageStatus;
    adminNote?: string;
    resolvedByUid: string;
  }
) {
  const cleanNote = sanitizeText(input.adminNote || '', LIMITS.contact.adminNoteMax);
  const cleanUid = sanitizeText(input.resolvedByUid || '', 128);
  const path = `contactMessages/${id}`;
  try {
    await updateDoc(doc(db, 'contactMessages', id), {
      status: input.status,
      adminNote: cleanNote,
      resolvedByUid: cleanUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactMessage(id: string) {
  const path = `contactMessages/${id}`;
  try {
    await deleteDoc(doc(db, 'contactMessages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// PUBLIC PHOTO GALLERY ('galleryPhotos')
// ============================================================================

export function subscribeGalleryPhotos(
  onData: (items: GalleryPhoto[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
) {
  const path = 'galleryPhotos';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GalleryPhoto[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GalleryPhoto, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createGalleryPhoto(
  authorId: string,
  input: {
    titleAm: string;
    captionAm?: string;
    category: GalleryPhotoCategory;
    imageUrl: string;
    takenDate?: string;
  }
) {
  const clean = validateGalleryPhotoPayload(input);
  const path = 'galleryPhotos';
  try {
    const ref = await addDoc(collection(db, path), {
      ...clean,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGalleryPhoto(id: string) {
  const path = `galleryPhotos/${id}`;
  try {
    await deleteDoc(doc(db, 'galleryPhotos', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// READ-ONLY PARENT TRACKING VIEW ('fetchParentStudentSummary')
// ============================================================================

export async function fetchParentStudentSummary(
  phone: string,
  password: string
): Promise<ParentStudentSummary> {
  const account = await loginStudentWithPhone(phone, password, { recordActivity: false });
  if (account.status !== 'approved') {
    if (account.status === 'pending' || account.status === 'reviewed') {
      throw new Error('የተማሪው ምዝገባ ገና በአስተዳደር ግምገማ ላይ ነው። ከጸደቀ በኋላ የወላጅ መከታተያው ይከፈታል።');
    }
    throw new Error('ይህ የተማሪ መለያ በአሁኑ ጊዜ ንቁ አይደለም።');
  }

  let attendance: AttendanceRecord[] = [];
  let annualResults: StudentAnnualResult[] = [];
  let certificates: StudentCertificate[] = [];

  try {
    const attSnap = await getDocs(
      query(collection(db, 'attendance'), where('studentUid', '==', account.id), limit(250))
    );
    attendance = attSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }

  try {
    const resSnap = await getDocs(
      query(collection(db, 'studentResults'), where('studentUid', '==', account.id), limit(40))
    );
    annualResults = resSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAnnualResult, 'id'>) }))
      .sort((a, b) => b.academicYear.localeCompare(a.academicYear));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentResults');
  }

  try {
    const certSnap = await getDocs(
      query(collection(db, 'studentCertificates'), where('studentUid', '==', account.id), limit(30))
    );
    certificates = certSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentCertificate, 'id'>) }))
      .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentCertificates');
  }

  return {
    studentName: account.fullName,
    baptismalName: account.baptismalName || '',
    classLevel: normalizeClassLevel(account.ageGroup),
    studyMode: account.studyMode === 'distance' ? 'distance' : 'regular',
    department: account.department,
    attendance,
    annualResults,
    certificates,
  };
}

// ============================================================================
// ADMIN-DEFINED CLASS CURRICULUM (SUBJECTS PER CLASS LEVEL)
// ============================================================================

export function subscribeClassCurricula(
  onData: (items: ClassCurriculumDoc[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'classCurricula';
  const q = query(collection(db, path), limit(10));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ClassCurriculumDoc, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error surfaced via onError callback
      }
    }
  );
}

export async function saveClassCurriculum(
  classLevel: ClassLevelKey,
  subjects: ClassCurriculumSubject[],
  updatedByUid: string,
  updatedByName?: string
): Promise<void> {
  const clean = validateClassCurriculumPayload({
    classLevel,
    subjects,
    updatedByName,
  });
  const path = `classCurricula/${clean.classLevel}`;
  const ref = doc(db, 'classCurricula', clean.classLevel);
  let existed = false;
  try {
    const snap = await getDoc(ref);
    existed = snap.exists();
    if (!existed) {
      await setDoc(ref, {
        classLevel: clean.classLevel,
        subjects: clean.subjects,
        updatedByUid,
        updatedByName: clean.updatedByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        subjects: clean.subjects,
        updatedByUid,
        updatedByName: clean.updatedByName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existed ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

// ============================================================================
// TEACHER-CUSTOMIZABLE /100 MARK LIST SCHEMES PER CLASS & SUBJECT
// ============================================================================

export function subscribeSubjectMarkSchemes(
  onData: (items: SubjectMarkScheme[]) => void,
  onError?: (err: unknown) => void
) {
  const path = 'subjectMarkSchemes';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SubjectMarkScheme, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error surfaced via onError callback
      }
    }
  );
}

export async function saveSubjectMarkScheme(
  classLevel: ClassLevelKey,
  subjectKey: AnnualSubjectKey,
  items: MarkSchemeComponent[],
  updatedByUid: string,
  updatedByName?: string
): Promise<void> {
  const clean = validateSubjectMarkSchemePayload({
    classLevel,
    subjectKey,
    items,
    updatedByName,
  });
  const schemeId = makeMarkSchemeDocId(clean.classLevel, clean.subjectKey);
  const path = `subjectMarkSchemes/${schemeId}`;
  const ref = doc(db, 'subjectMarkSchemes', schemeId);
  let existed = false;
  try {
    const snap = await getDoc(ref);
    existed = snap.exists();
    if (!existed) {
      await setDoc(ref, {
        classLevel: clean.classLevel,
        subjectKey: clean.subjectKey,
        items: clean.items,
        updatedByUid,
        updatedByName: clean.updatedByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        items: clean.items,
        updatedByUid,
        updatedByName: clean.updatedByName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existed ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

// ============================================================================
// STUDENT SELF-SUBMITTED PAYMENT VERIFICATION & UNIQUE TRANSACTION ID LOCKS
// ============================================================================

export function subscribeStudentPaymentSubmissions(
  studentUid: string,
  onData: (items: StudentPaymentSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  if (!studentUid || !studentUid.startsWith('stu_')) {
    onData([]);
    return () => {};
  }
  const path = 'paymentSubmissions';
  const q = query(collection(db, path), where('studentUid', '==', studentUid), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentPaymentSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentPaymentSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeFinancePaymentSubmissions(
  onData: (items: StudentPaymentSubmission[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 300,
  options?: { staffEmail?: string; isBootstrapped?: boolean }
) {
  const path = 'paymentSubmissions';
  const useDeptCodeQuery =
    Boolean(options?.staffEmail) &&
    !options?.isBootstrapped &&
    isDeptCodeVirtualEmail(options?.staffEmail || '', 'finance_property');
  const q = useDeptCodeQuery
    ? query(
        collection(db, path),
        where('studentUid', '>=', 'stu_0'),
        where('studentUid', '<', 'stu_:'),
        limit(maxDocs)
      )
    : query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentPaymentSubmission[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentPaymentSubmission, 'id'>),
        }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function checkPaymentTransactionKeyStatus(rawTransactionId: string): Promise<{
  txKey: string;
  lock: PaymentTransactionLock | null;
}> {
  const txKey = normalizeTransactionIdKey(rawTransactionId);
  const lockRef = doc(db, 'paymentTransactionLocks', txKey);
  try {
    const snap = await getDoc(lockRef);
    if (!snap.exists()) {
      return { txKey, lock: null };
    }
    return {
      txKey,
      lock: {
        id: snap.id,
        ...(snap.data() as Omit<PaymentTransactionLock, 'id'>),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `paymentTransactionLocks/${txKey}`);
    return { txKey, lock: null };
  }
}

export async function createStudentPaymentSubmission(input: {
  academicYear: string;
  monthLabelAm: string;
  amountEtb: number;
  paymentChannel: PaymentSubmissionChannel;
  transactionId: string;
  screenshotDataUrl: string;
  studentNote?: string;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
}): Promise<string> {
  const clean = validatePaymentSubmissionPayload(input);
  const lockRef = doc(db, 'paymentTransactionLocks', clean.txKey);
  const subRef = doc(collection(db, 'paymentSubmissions'));
  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const existingLock = lockSnap.data() as Partial<PaymentTransactionLock>;
        if (existingLock.status === 'approved') {
          throw new Error(
            'ይህ Transaction ID አስቀድሞ በሌላ ክፍያ ተረጋግጦ የጸደቀ ነው። በአንድ Transaction ID በድጋሚ ማስገባት አይቻልም።'
          );
        }
        throw new Error(
          'ይህ Transaction ID አስቀድሞ ተልኮ በማረጋገጥ ሂደት ላይ ነው። በአንድ Transaction ID ሁለት ጊዜ ማስገባት አይቻልም።'
        );
      }
      tx.set(subRef, {
        ...clean,
        status: 'pending',
        reviewedByUid: '',
        reviewedByName: '',
        reviewerNote: '',
        contributionId: '',
        staffEmails: [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.set(lockRef, {
        txKey: clean.txKey,
        submissionId: subRef.id,
        status: 'pending',
        academicYear: clean.academicYear,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return subRef.id;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('Transaction ID')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `paymentSubmissions/${subRef.id}`);
    return subRef.id;
  }
}

function mapChannelToContributionMethod(
  channel: PaymentSubmissionChannel
): ContributionPaymentMethod {
  if (channel === 'telebirr') return 'telebirr';
  if (channel === 'cbe_bank' || channel === 'cbe_birr' || channel === 'abyssinia_bank') {
    return 'bank_transfer';
  }
  return 'other';
}

export async function approvePaymentSubmission(input: {
  submission: StudentPaymentSubmission;
  reviewerUid: string;
  reviewerName: string;
  reviewerNote?: string;
  staffEmails: string[];
  existingContributionsCount?: number;
}): Promise<{ contributionId: string; receiptNumber: string }> {
  const { submission, reviewerUid } = input;
  const reviewerName = sanitizeText(input.reviewerName, 120) || 'የንብረትና ሂሳብ ክፍል';
  const reviewerNote = sanitizeText(
    input.reviewerNote || '',
    LIMITS.paymentSubmission.reviewerNoteMax
  );
  const staffEmails = Array.from(
    new Set(
      [...(Array.isArray(input.staffEmails) ? input.staffEmails : []), BOOTSTRAPPED_ADMIN_EMAIL]
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  const seq = String((input.existingContributionsCount || 0) + 1).padStart(4, '0');
  const tail = String(Date.now()).slice(-3);
  const receiptNumber = `DTKM-REC-${seq}${tail}`;
  const paidDate = getTodayIsoDate();
  const contribNotes = sanitizeText(
    `Transaction ID: ${submission.transactionId}${reviewerNote ? ` · ${reviewerNote}` : ''}`,
    LIMITS.contribution.notesMax
  );

  const cleanContrib = validateContributionPayload({
    receiptNumber,
    studentUid: submission.studentUid,
    studentName: submission.studentName,
    baptismalName: submission.baptismalName,
    classLevel: submission.classLevel,
    category: 'monthly_dues',
    monthLabel: submission.monthLabelAm,
    amountEtb: submission.amountEtb,
    paymentMethod: mapChannelToContributionMethod(submission.paymentChannel),
    paidDate,
    notes: contribNotes,
    recordedByName: reviewerName,
    staffEmails,
  });

  const subRef = doc(db, 'paymentSubmissions', submission.id);
  const lockRef = doc(db, 'paymentTransactionLocks', submission.txKey);
  const contribRef = doc(collection(db, 'memberContributions'));

  try {
    await runTransaction(db, async (tx) => {
      const subSnap = await tx.get(subRef);
      if (!subSnap.exists()) {
        throw new Error('የክፍያ ማስረጃው አልተገኘም።');
      }
      const curSub = subSnap.data() as Omit<StudentPaymentSubmission, 'id'>;
      if (curSub.status !== 'pending') {
        throw new Error('ይህ የክፍያ ማስረጃ ቀድሞውኑ ተገምግሟል።');
      }

      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const lockData = lockSnap.data() as PaymentTransactionLock;
        if (lockData.status === 'approved' || lockData.submissionId !== submission.id) {
          throw new Error(
            'ይህ Transaction ID አስቀድሞ በሌላ ክፍያ ላይ ተጠቅሟል፤ ስለዚህ ሊጸድቅ አይችልም።'
          );
        }
        tx.update(lockRef, {
          status: 'approved',
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(lockRef, {
          txKey: submission.txKey,
          submissionId: submission.id,
          status: 'approved',
          academicYear: submission.academicYear,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(contribRef, {
        ...cleanContrib,
        recordedByUid: reviewerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(subRef, {
        status: 'approved',
        reviewedByUid: reviewerUid,
        reviewedByName: reviewerName,
        reviewerNote,
        contributionId: contribRef.id,
        staffEmails,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Transaction ID') ||
        error.message.includes('የክፍያ'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `paymentSubmissions/${submission.id}`);
  }

  try {
    await createStudentAlert(reviewerUid, {
      studentUid: submission.studentUid,
      alertType: 'payment_approved',
      title: 'የወርሐዊ ክፍያዎ ተረጋግጦ ጸድቋል ✓',
      message: `ለ${submission.monthLabelAm} የከፈሉት ${submission.amountEtb.toLocaleString()} ብር (Transaction ID: ${submission.transactionId}) በአካውንታችን መግባቱ ተረጋግጦ ደረሰኝ (${receiptNumber}) ተዘጋጅቷል።${
        reviewerNote ? ` ማስታወሻ፡ ${reviewerNote}` : ''
      }`,
      priority: 'normal',
      senderDepartment: 'finance_property',
      senderName: reviewerName,
      relatedId: contribRef.id,
      isRead: false,
    });
  } catch {
    // Approval & receipt already committed atomically
  }

  return { contributionId: contribRef.id, receiptNumber };
}

export async function rejectPaymentSubmission(input: {
  submission: StudentPaymentSubmission;
  reviewerUid: string;
  reviewerName: string;
  reviewerNote: string;
  staffEmails: string[];
}): Promise<void> {
  const { submission, reviewerUid } = input;
  const reviewerName = sanitizeText(input.reviewerName, 120) || 'የንብረትና ሂሳብ ክፍል';
  const reviewerNote = sanitizeText(
    input.reviewerNote || 'ገንዘቡ አካውንት ውስጥ መግባቱ አልተረጋገጠም ወይም Screenshot ግልጽ አይደለም።',
    LIMITS.paymentSubmission.reviewerNoteMax
  );
  const staffEmails = Array.from(
    new Set(
      [...(Array.isArray(input.staffEmails) ? input.staffEmails : []), BOOTSTRAPPED_ADMIN_EMAIL]
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  const subRef = doc(db, 'paymentSubmissions', submission.id);
  const lockRef = doc(db, 'paymentTransactionLocks', submission.txKey);

  try {
    await runTransaction(db, async (tx) => {
      const subSnap = await tx.get(subRef);
      if (!subSnap.exists()) {
        throw new Error('የክፍያ ማስረጃው አልተገኘም።');
      }
      const curSub = subSnap.data() as Omit<StudentPaymentSubmission, 'id'>;
      if (curSub.status !== 'pending') {
        throw new Error('ይህ የክፍያ ማስረጃ ቀድሞውኑ ተገምግሟል።');
      }

      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        const lockData = lockSnap.data() as PaymentTransactionLock;
        if (lockData.status === 'pending' && lockData.submissionId === submission.id) {
          tx.delete(lockRef);
        }
      }

      tx.update(subRef, {
        status: 'rejected',
        reviewedByUid: reviewerUid,
        reviewedByName: reviewerName,
        reviewerNote,
        staffEmails,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('የክፍያ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `paymentSubmissions/${submission.id}`);
  }

  try {
    await createStudentAlert(reviewerUid, {
      studentUid: submission.studentUid,
      alertType: 'payment_rejected',
      title: 'የክፍያ ማረጋገጫዎ ውድቅ ተደርጓል ⚠',
      message: `ለ${submission.monthLabelAm} ያስገቡት ${submission.amountEtb.toLocaleString()} ብር (Transaction ID: ${submission.transactionId}) ክፍያ አልጸደቀም። ምክንያት፡ ${reviewerNote} እባክዎ ትክክለኛውን የክፍያ ማስረጃ በድጋሚ ያስገቡ።`,
      priority: 'urgent',
      senderDepartment: 'finance_property',
      senderName: reviewerName,
      relatedId: submission.id,
      isRead: false,
    });
  } catch {
    // Rejection already committed atomically
  }
}

// ============================================================================
// STUDENT-TO-STUDENT REAL-TIME GROUP & INDIVIDUAL CHAT
// ============================================================================

export const BUILT_IN_STUDENT_CHAT_ROOMS: Array<{
  id: string;
  title: string;
  description: string;
  classScope: 'all' | ClassLevelKey;
}> = [
  {
    id: 'grp_all_students',
    title: 'የሁሉም ተማሪዎች የጋራ ቡድን',
    description: 'የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት የሁሉም ተማሪዎች መንፈሳዊ ውይይትና መረዳጃ መድረክ',
    classScope: 'all',
  },
  {
    id: 'grp_class_kedamay',
    title: 'የቀዳማይ ክፍል ተማሪዎች ቡድን',
    description: 'ለቀዳማይ ክፍል ተማሪዎች የትምህርት ውይይትና መረጃ መለዋወጫ ቡድን',
    classScope: 'kedamay',
  },
  {
    id: 'grp_class_kaelay',
    title: 'የካዕላይ ክፍል ተማሪዎች ቡድን',
    description: 'ለካዕላይ ክፍል ተማሪዎች የትምህርት ውይይትና መረጃ መለዋወጫ ቡድን',
    classScope: 'kaelay',
  },
  {
    id: 'grp_class_salsay',
    title: 'የሣልሳይ ክፍል ተማሪዎች ቡድን',
    description: 'ለሣልሳይ ክፍል ተማሪዎች የትምህርት ውይይትና መረጃ መለዋወጫ ቡድን',
    classScope: 'salsay',
  },
  {
    id: 'grp_class_rabay',
    title: 'የራብዓይ ክፍል ተማሪዎች ቡድን',
    description: 'ለራብዓይ ክፍል ተማሪዎች የትምህርት ውይይትና መረጃ መለዋወጫ ቡድን',
    classScope: 'rabay',
  },
];

function buildVirtualDefaultChatRoom(def: (typeof BUILT_IN_STUDENT_CHAT_ROOMS)[number]): StudentChatRoom {
  return {
    id: def.id,
    roomType: 'group',
    title: def.title,
    description: def.description,
    classScope: def.classScope,
    isOpenToClass: true,
    member1Uid: '',
    member2Uid: '',
    participantUids: [],
    participantNames: {},
    createdByUid: 'system',
    createdByName: 'ሰንበት ት/ቤት',
    lastMessageText: '',
    lastMessageSenderUid: '',
    lastMessageSenderName: '',
    lastMessageAtMs: 0,
    messageCount: 0,
  };
}

export function subscribeStudentGroupRooms(
  studentUid: string,
  studentClassLevel: ClassLevelKey,
  onData: (rooms: StudentChatRoom[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 80
) {
  const path = 'studentChatRooms';
  const q = query(
    collection(db, path),
    where('roomType', '==', 'group'),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const byId = new Map<string, StudentChatRoom>();
      for (const def of BUILT_IN_STUDENT_CHAT_ROOMS) {
        if (def.classScope === 'all' || def.classScope === studentClassLevel) {
          byId.set(def.id, buildVirtualDefaultChatRoom(def));
        }
      }
      for (const d of snapshot.docs) {
        const room: StudentChatRoom = {
          id: d.id,
          ...(d.data() as Omit<StudentChatRoom, 'id'>),
        };
        const isAllowedOpen =
          room.isOpenToClass &&
          (room.classScope === 'all' || room.classScope === studentClassLevel);
        const isMember =
          room.createdByUid === studentUid ||
          (Array.isArray(room.participantUids) && room.participantUids.includes(studentUid));
        if (isAllowedOpen || isMember) {
          byId.set(room.id, room);
        }
      }
      const rooms = Array.from(byId.values()).sort((a, b) => {
        const diff = (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0);
        if (diff !== 0) return diff;
        if (a.id === `grp_class_${studentClassLevel}`) return -1;
        if (b.id === `grp_class_${studentClassLevel}`) return 1;
        if (a.id === 'grp_all_students') return -1;
        if (b.id === 'grp_all_students') return 1;
        return a.title.localeCompare(b.title);
      });
      onData(rooms);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export function subscribeStudentDirectRooms(
  studentUid: string,
  onData: (rooms: StudentChatRoom[]) => void,
  onError?: (err: Error) => void
) {
  if (!/^stu_[0-9]{9,15}$/.test(studentUid)) {
    onData([]);
    return () => {};
  }
  const path = 'studentChatRooms';
  const map1 = new Map<string, StudentChatRoom>();
  const map2 = new Map<string, StudentChatRoom>();

  const emitMerged = () => {
    const merged = new Map<string, StudentChatRoom>([...map1, ...map2]);
    const list = Array.from(merged.values()).sort((a, b) => {
      const diff = (b.lastMessageAtMs || 0) - (a.lastMessageAtMs || 0);
      if (diff !== 0) return diff;
      return getMillis(b.updatedAt) - getMillis(a.updatedAt);
    });
    onData(list);
  };

  const q1 = query(collection(db, path), where('member1Uid', '==', studentUid), limit(50));
  const q2 = query(collection(db, path), where('member2Uid', '==', studentUid), limit(50));

  const unsub1 = onSnapshot(
    q1,
    (snapshot) => {
      map1.clear();
      snapshot.docs.forEach((d) => {
        map1.set(d.id, { id: d.id, ...(d.data() as Omit<StudentChatRoom, 'id'>) });
      });
      emitMerged();
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );

  const unsub2 = onSnapshot(
    q2,
    (snapshot) => {
      map2.clear();
      snapshot.docs.forEach((d) => {
        map2.set(d.id, { id: d.id, ...(d.data() as Omit<StudentChatRoom, 'id'>) });
      });
      emitMerged();
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export function subscribeStudentChatMessages(
  roomId: string,
  onData: (messages: StudentChatMessage[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 600
) {
  if (!roomId || !isValidIdString(roomId)) {
    onData([]);
    return () => {};
  }
  const path = 'studentChatMessages';
  const q = query(
    collection(db, path),
    where('roomId', '==', roomId),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudentChatMessage[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudentChatMessage, 'id'>),
        }))
        .sort((a, b) => {
          const getOrderMs = (m: StudentChatMessage) => {
            const ms = getMillis(m.createdAt);
            if (ms > 0) return ms;
            const match = /^msg_([0-9]{10,15})_/.exec(m.id);
            return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
          };
          const timeDiff = getOrderMs(a) - getOrderMs(b);
          if (timeDiff !== 0) return timeDiff;
          return a.id.localeCompare(b.id);
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function createStudentGroupChatRoom(input: {
  title: string;
  description?: string;
  classScope: 'all' | ClassLevelKey;
  isOpenToClass: boolean;
  participantUids: string[];
  participantNames: Record<string, string>;
  creator: StudentSession;
}): Promise<StudentChatRoom> {
  const uidSet = Array.from(new Set([input.creator.uid, ...(input.participantUids || [])]));
  const namesMap: Record<string, string> = {
    ...(input.participantNames || {}),
    [input.creator.uid]: input.creator.fullName,
  };
  const clean = validateStudentChatRoomPayload({
    roomType: 'group',
    title: input.title,
    description: input.description || '',
    classScope: input.classScope,
    isOpenToClass: input.isOpenToClass,
    participantUids: uidSet,
    participantNames: namesMap,
    createdByUid: input.creator.uid,
    createdByName: input.creator.fullName,
  });

  const rand = Math.random().toString(36).slice(2, 7);
  const roomId = `grp_c_${Date.now()}_${rand}`;
  const path = `studentChatRooms/${roomId}`;

  const docData = {
    ...clean,
    lastMessageText: '',
    lastMessageSenderUid: '',
    lastMessageSenderName: '',
    lastMessageAtMs: Date.now(),
    messageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'studentChatRooms', roomId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: roomId,
    ...clean,
    lastMessageText: '',
    lastMessageSenderUid: '',
    lastMessageSenderName: '',
    lastMessageAtMs: docData.lastMessageAtMs,
    messageCount: 0,
  };
}

export async function openOrCreateDirectStudentChatRoom(
  me: StudentSession,
  peer: StudentDirectoryEntry
): Promise<StudentChatRoom> {
  const roomId = buildDirectChatRoomId(me.uid, peer.studentUid);
  const path = `studentChatRooms/${roomId}`;
  const roomRef = doc(db, 'studentChatRooms', roomId);

  try {
    const existing = await getDoc(roomRef);
    if (existing.exists()) {
      return {
        id: existing.id,
        ...(existing.data() as Omit<StudentChatRoom, 'id'>),
      };
    }

    const clean = validateStudentChatRoomPayload({
      roomType: 'direct',
      title: `${me.fullName} · ${peer.fullName}`,
      description: 'የሁለት ተማሪዎች የግል ውይይት',
      classScope: 'all',
      isOpenToClass: false,
      member1Uid: me.uid,
      member2Uid: peer.studentUid,
      participantUids: [me.uid, peer.studentUid],
      participantNames: {
        [me.uid]: me.fullName,
        [peer.studentUid]: peer.fullName,
      },
      createdByUid: me.uid,
      createdByName: me.fullName,
    });

    const nowMs = Date.now();
    await setDoc(roomRef, {
      ...clean,
      lastMessageText: '',
      lastMessageSenderUid: '',
      lastMessageSenderName: '',
      lastMessageAtMs: nowMs,
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: roomId,
      ...clean,
      lastMessageText: '',
      lastMessageSenderUid: '',
      lastMessageSenderName: '',
      lastMessageAtMs: nowMs,
      messageCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendStudentChatMessage(input: {
  room: StudentChatRoom;
  sender: StudentSession;
  text: string;
  replyTo?: StudentChatMessage | null;
  forwardedFromName?: string;
}): Promise<void> {
  const senderClass = normalizeClassLevel(input.sender.ageGroup);
  const recipientUid =
    input.room.roomType === 'direct'
      ? input.room.member1Uid === input.sender.uid
        ? input.room.member2Uid
        : input.room.member1Uid
      : '';

  const cleanMsg = validateStudentChatMessagePayload({
    roomId: input.room.id,
    roomType: input.room.roomType,
    senderUid: input.sender.uid,
    senderName: input.sender.fullName,
    senderBaptismalName: input.sender.baptismalName,
    senderClassLevel: senderClass,
    recipientUid,
    text: input.text,
    replyToId: input.replyTo?.id || '',
    replyToSenderName: input.replyTo?.senderName || '',
    replyToSnippet: input.replyTo?.text || '',
    forwardedFromName: input.forwardedFromName || '',
  });

  const rand = Math.random().toString(36).slice(2, 8);
  const msgId = `msg_${String(Date.now()).padStart(13, '0')}_${rand}`;
  const roomRef = doc(db, 'studentChatRooms', input.room.id);
  const msgRef = doc(db, 'studentChatMessages', msgId);
  const previewText = sanitizeText(cleanMsg.text.replace(/\s+/g, ' '), 180) || cleanMsg.text.slice(0, 180);
  const nowMs = Date.now();

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) {
        const cleanRoom = validateStudentChatRoomPayload({
          roomType: input.room.roomType,
          title: input.room.title,
          description: input.room.description,
          classScope: input.room.classScope,
          isOpenToClass: input.room.isOpenToClass,
          member1Uid: input.room.member1Uid,
          member2Uid: input.room.member2Uid,
          participantUids:
            input.room.roomType === 'direct'
              ? [input.room.member1Uid, input.room.member2Uid]
              : [input.sender.uid],
          participantNames:
            input.room.roomType === 'direct'
              ? input.room.participantNames
              : { [input.sender.uid]: input.sender.fullName },
          createdByUid: input.sender.uid,
          createdByName: input.sender.fullName,
        });
        tx.set(roomRef, {
          ...cleanRoom,
          lastMessageText: previewText,
          lastMessageSenderUid: cleanMsg.senderUid,
          lastMessageSenderName: cleanMsg.senderName,
          lastMessageAtMs: nowMs,
          messageCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = roomSnap.data() as Omit<StudentChatRoom, 'id'>;
        tx.update(roomRef, {
          lastMessageText: previewText,
          lastMessageSenderUid: cleanMsg.senderUid,
          lastMessageSenderName: cleanMsg.senderName,
          lastMessageAtMs: nowMs,
          messageCount: Math.max(0, Number(prev.messageCount || 0)) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(msgRef, {
        ...cleanMsg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `studentChatMessages/${msgId}`);
  }
}

export async function editStudentChatMessage(input: {
  messageId: string;
  roomId: string;
  text: string;
  isLatestRoomMessage?: boolean;
  senderUid?: string;
  senderName?: string;
}): Promise<void> {
  const cleanText = (input.text || '').trim().replace(/\r\n/g, '\n').slice(0, 1500);
  if (!cleanText) {
    throw new Error('እባክዎ የሚስተካከለውን መልዕክት ይጻፉ።');
  }
  const path = `studentChatMessages/${input.messageId}`;
  try {
    await updateDoc(doc(db, 'studentChatMessages', input.messageId), {
      text: cleanText,
      editedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    if (input.isLatestRoomMessage && input.roomId && input.senderUid && input.senderName) {
      const preview = sanitizeText(cleanText.replace(/\s+/g, ' '), 180) || cleanText.slice(0, 180);
      await updateDoc(doc(db, 'studentChatRooms', input.roomId), {
        lastMessageText: preview,
        lastMessageSenderUid: input.senderUid,
        lastMessageSenderName: sanitizeText(input.senderName, 120) || 'ተማሪ',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleStudentChatReaction(input: {
  messageId: string;
  emoji: string;
  studentUid: string;
}): Promise<void> {
  if (!/^stu_[0-9]{9,15}$/.test(input.studentUid)) return;
  const emoji = (input.emoji || '').trim().slice(0, 8);
  if (!emoji) return;
  const path = `studentChatMessages/${input.messageId}`;
  const msgRef = doc(db, 'studentChatMessages', input.messageId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(msgRef);
      if (!snap.exists()) return;
      const data = snap.data() as Omit<StudentChatMessage, 'id'>;
      const prevMap: Record<string, string[]> =
        data.reactions && typeof data.reactions === 'object' ? { ...data.reactions } : {};
      const currentList = Array.isArray(prevMap[emoji]) ? [...prevMap[emoji]] : [];
      const exists = currentList.includes(input.studentUid);
      const nextList = exists
        ? currentList.filter((u) => u !== input.studentUid)
        : Array.from(new Set([...currentList, input.studentUid])).slice(0, 120);
      if (nextList.length === 0) {
        delete prevMap[emoji];
      } else if (Object.keys(prevMap).length < 10 || emoji in prevMap) {
        prevMap[emoji] = nextList;
      }
      tx.update(msgRef, {
        reactions: prevMap,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pinStudentChatMessage(input: {
  roomId: string;
  message: StudentChatMessage | null;
}): Promise<void> {
  const path = `studentChatRooms/${input.roomId}`;
  try {
    if (!input.message) {
      await updateDoc(doc(db, 'studentChatRooms', input.roomId), {
        pinnedMessageId: '',
        pinnedMessageText: '',
        pinnedMessageSenderName: '',
        updatedAt: serverTimestamp(),
      });
      return;
    }
    const snippet =
      sanitizeText(input.message.text.replace(/\s+/g, ' '), 180) ||
      input.message.text.slice(0, 180);
    await updateDoc(doc(db, 'studentChatRooms', input.roomId), {
      pinnedMessageId: input.message.id,
      pinnedMessageText: snippet,
      pinnedMessageSenderName: sanitizeText(input.message.senderName, 120) || 'ተማሪ',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentChatMessage(
  messageId: string,
  roomSync?: {
    roomId: string;
    isLatestRoomMessage: boolean;
    previousMessage: StudentChatMessage | null;
    wasPinned: boolean;
  }
): Promise<void> {
  const path = `studentChatMessages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'studentChatMessages', messageId));
    if (roomSync?.roomId && roomSync.isLatestRoomMessage) {
      const prev = roomSync.previousMessage;
      const preview = prev
        ? sanitizeText(prev.text.replace(/\s+/g, ' '), 180) || prev.text.slice(0, 180)
        : '';
      await updateDoc(doc(db, 'studentChatRooms', roomSync.roomId), {
        lastMessageText: preview,
        lastMessageSenderUid: prev ? prev.senderUid : '',
        lastMessageSenderName: prev ? prev.senderName : '',
        lastMessageAtMs: prev ? getMillis(prev.createdAt) || Date.now() : 0,
        updatedAt: serverTimestamp(),
      });
    }
    if (roomSync?.roomId && roomSync.wasPinned) {
      await updateDoc(doc(db, 'studentChatRooms', roomSync.roomId), {
        pinnedMessageId: '',
        pinnedMessageText: '',
        pinnedMessageSenderName: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function leaveStudentChatGroup(input: {
  room: StudentChatRoom;
  studentUid: string;
}): Promise<void> {
  const path = `studentChatRooms/${input.room.id}`;
  const nextUids = (input.room.participantUids || []).filter((u) => u !== input.studentUid);
  const nextNames: Record<string, string> = { ...(input.room.participantNames || {}) };
  delete nextNames[input.studentUid];
  try {
    await updateDoc(doc(db, 'studentChatRooms', input.room.id), {
      participantUids: nextUids,
      participantNames: nextNames,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentChatGroup(roomId: string): Promise<void> {
  const path = `studentChatRooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'studentChatRooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateStudentChatGroupMembers(input: {
  roomId: string;
  participantUids: string[];
  participantNames: Record<string, string>;
  title?: string;
  description?: string;
}): Promise<void> {
  const path = `studentChatRooms/${input.roomId}`;
  const cleanUids = Array.from(
    new Set(
      input.participantUids
        .map((u) => sanitizeText(u, 64))
        .filter((u) => /^stu_[0-9]{9,15}$/.test(u))
    )
  ).slice(0, 50);
  const cleanNames: Record<string, string> = {};
  for (const uid of cleanUids) {
    const raw = sanitizeText(input.participantNames?.[uid] || '', 120);
    if (raw) cleanNames[uid] = raw;
  }
  const updates: Record<string, unknown> = {
    participantUids: cleanUids,
    participantNames: cleanNames,
    updatedAt: serverTimestamp(),
  };
  if (typeof input.title === 'string' && sanitizeText(input.title, 120).length >= 2) {
    updates.title = sanitizeText(input.title, 120);
  }
  if (typeof input.description === 'string') {
    updates.description = sanitizeText(input.description, 240);
  }
  try {
    await updateDoc(doc(db, 'studentChatRooms', input.roomId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================================
// ADMIN 3-DAY STUDENT RESULT VISIBILITY RELEASE WINDOW
// ============================================================================

export function subscribeResultVisibilityConfig(
  onData: (config: ResultVisibilityConfig | null) => void,
  onError?: (err: Error) => void
) {
  const path = 'schoolSettings/resultVisibility';
  return onSnapshot(
    doc(db, 'schoolSettings', 'resultVisibility'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<ResultVisibilityConfig, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function releaseStudentResultsFor3Days(
  adminUid: string,
  adminName: string,
  options?: { requireCompleteOutOf100?: boolean; note?: string }
): Promise<ResultVisibilityConfig> {
  const path = 'schoolSettings/resultVisibility';
  const nowMs = Date.now();
  const durationDays = 3;
  const expiresAtMs = nowMs + durationDays * 24 * 60 * 60 * 1000;
  const cleanName = sanitizeText(adminName || 'ዋና አስተዳዳሪ', 120) || 'ዋና አስተዳዳሪ';
  const cleanNote = sanitizeText(options?.note || '', 300);
  const requireComplete = options?.requireCompleteOutOf100 !== false;

  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'schoolSettings', 'resultVisibility');
      const snap = await tx.get(ref);
      const baseData: Record<string, unknown> = {
        enabled: true,
        releasedAtMs: nowMs,
        expiresAtMs,
        durationDays,
        requireCompleteOutOf100: requireComplete,
        ...(cleanNote ? { note: cleanNote } : {}),
        releasedByUid: adminUid,
        releasedByName: cleanName,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        tx.update(ref, baseData);
      } else {
        tx.set(ref, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }
    });
    return {
      id: 'resultVisibility',
      enabled: true,
      releasedAtMs: nowMs,
      expiresAtMs,
      durationDays,
      requireCompleteOutOf100: requireComplete,
      ...(cleanNote ? { note: cleanNote } : {}),
      releasedByUid: adminUid,
      releasedByName: cleanName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function closeStudentResultsVisibility(
  adminUid: string,
  adminName: string
): Promise<void> {
  const path = 'schoolSettings/resultVisibility';
  const nowMs = Date.now();
  const cleanName = sanitizeText(adminName || 'ዋና አስተዳዳሪ', 120) || 'ዋና አስተዳዳሪ';
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'schoolSettings', 'resultVisibility');
      const snap = await tx.get(ref);
      const prev = snap.exists() ? (snap.data() as Partial<ResultVisibilityConfig>) : {};
      const baseData: Record<string, unknown> = {
        enabled: false,
        releasedAtMs: typeof prev.releasedAtMs === 'number' ? prev.releasedAtMs : nowMs,
        expiresAtMs: nowMs,
        durationDays: 3,
        requireCompleteOutOf100:
          typeof prev.requireCompleteOutOf100 === 'boolean'
            ? prev.requireCompleteOutOf100
            : true,
        releasedByUid: adminUid,
        releasedByName: cleanName,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        tx.update(ref, baseData);
      } else {
        tx.set(ref, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// PARENT ACCOUNTS, FULL CHILD MONITORING, ADMIN/TEACHER COMMENTS & MONTHLY DUES
// ============================================================================

export function toParentSession(account: ParentAccount): ParentSession {
  return {
    uid: account.id,
    phoneKey: account.phoneKey,
    phone: account.phone,
    ...(account.username ? { username: account.username } : {}),
    fullName: account.fullName,
    relationship: account.relationship,
    email: account.email || '',
    linkedStudentUids: Array.isArray(account.linkedStudentUids)
      ? account.linkedStudentUids
      : [],
    status: account.status,
  };
}

export async function registerParentAccount(input: {
  accessCode: string;
  username: string;
  phone: string;
  password: string;
  fullName: string;
  relationship: ParentRelationship;
  email?: string;
  notes?: string;
  childPhone: string;
  childPin: string;
}): Promise<{ parent: ParentAccount; child: StudentAccount }> {
  // Verify the child first via their registered username/phone + PIN
  let childAccount: StudentAccount;
  try {
    childAccount = await loginStudentWithCredentials(input.childPhone, input.childPin, {
      recordActivity: false,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    if (rawMsg.includes('አልተመዘገበም')) {
      throw new Error('የልጅዎ መለያ በተማሪነት አልተመዘገበም። እባክዎ ትክክለኛውን የተማሪ ስልክ ወይም የተጠቃሚ ስም ያስገቡ።');
    }
    if (rawMsg.includes('የይለፍ ቃል')) {
      throw new Error('የልጅዎ የይለፍ ቃል (PIN) ትክክል አይደለም። ከልጅዎ ጋር በመነጋገር ትክክለኛውን PIN ያስገቡ።');
    }
    throw err;
  }

  const clean = validateParentAccountPayload({
    phone: input.phone,
    password: input.password,
    username: input.username,
    requireUsername: true,
    fullName: input.fullName,
    relationship: input.relationship,
    email: input.email,
    notes: input.notes,
    linkedStudentUids: [childAccount.id],
    requirePassword: true,
  });

  const username = clean.username!;
  const usernameLower = clean.usernameLower!;
  const { codeId } = await getAccessCodeDocId(input.accessCode);
  const accountId = `par_${clean.phoneKey}`;
  const indexId = usernameToIndexId(usernameLower);
  const path = `parentAccounts/${accountId}`;

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashStudentPassword(passwordSalt, clean.phoneKey, input.password);
  const nowMs = Date.now();

  try {
    await runTransaction(db, async (tx) => {
      const codeRef = doc(db, 'accessCodes', codeId);
      const idxRef = doc(db, 'usernameIndex', indexId);
      const accRef = doc(db, 'parentAccounts', accountId);

      const [codeSnap, idxSnap, accSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(idxRef),
        tx.get(accRef),
      ]);

      if (!codeSnap.exists()) {
        throw new Error('ያስገቡት የወላጅ መመዝገቢያ ኮድ አልተገኘም። እባክዎ ከአስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።');
      }
      const codeData = codeSnap.data() as Omit<RegistrationAccessCode, 'id'>;
      if (codeData.role !== 'parent') {
        throw new Error('ይህ ኮድ ለወላጅ ምዝገባ አይደለም።');
      }
      if (codeData.status !== 'active' || codeData.usedCount >= codeData.maxUses) {
        throw new Error('ይህ የመመዝገቢያ ኮድ ታግዷል ወይም የአጠቃቀም ገደቡ አልቋል።');
      }
      if (accSnap.exists()) {
        throw new Error(
          'ይህ የወላጅ ስልክ ቁጥር አስቀድሞ ተመዝግቧል። እባክዎ «የወላጅ መግቢያ» የሚለውን በመምረጥ ይግቡ።'
        );
      }
      if (idxSnap.exists()) {
        throw new Error('ይህ የተጠቃሚ ስም (Username) አስቀድሞ ተይዟል። እባክዎ ሌላ ስም ይምረጡ።');
      }

      const nextUsed = codeData.usedCount + 1;
      const nextCodeStatus: AccessCodeStatus =
        nextUsed >= codeData.maxUses ? 'exhausted' : 'active';

      tx.set(accRef, {
        phoneKey: clean.phoneKey,
        phone: clean.phone,
        username,
        usernameLower,
        accessCodeId: codeId,
        passwordSalt,
        passwordHash,
        fullName: clean.fullName,
        relationship: clean.relationship,
        ...(clean.email ? { email: clean.email } : {}),
        ...(clean.notes ? { notes: clean.notes } : {}),
        linkedStudentUids: clean.linkedStudentUids,
        status: 'active' as const,
        lastLoginAtMs: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(idxRef, {
        usernameLower,
        role: 'parent' as AccessCodeRole,
        department: '',
        accountId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(codeRef, {
        usedCount: nextUsed,
        status: nextCodeStatus,
        lastUsedByUid: accountId,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('አስቀድሞ') ||
        error.message.includes('ኮድ') ||
        error.message.includes('ተጠቃሚ ስም') ||
        error.message.includes('ገደቡ'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    parent: {
      id: accountId,
      phoneKey: clean.phoneKey,
      phone: clean.phone,
      username,
      usernameLower,
      accessCodeId: codeId,
      passwordSalt,
      passwordHash,
      fullName: clean.fullName,
      relationship: clean.relationship,
      email: clean.email,
      notes: clean.notes,
      linkedStudentUids: clean.linkedStudentUids,
      status: 'active',
      lastLoginAtMs: nowMs,
    },
    child: childAccount,
  };
}

export async function loginParentWithCredentials(
  identifier: string,
  password: string
): Promise<ParentAccount> {
  if (!password || password.length < 1) {
    throw new Error('እባክዎ የይለፍ ቃልዎን ያስገቡ።');
  }
  const { accountId } = await resolveAccountIdByIdentifier(identifier, 'parent');
  const path = `parentAccounts/${accountId}`;

  let snapData: Omit<ParentAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(doc(db, 'parentAccounts', accountId));
    if (snap.exists()) {
      snapData = snap.data() as Omit<ParentAccount, 'id'>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error(
      'ይህ የወላጅ መለያ ገና አልተመዘገበም። እባክዎ መጀመሪያ በአስተዳዳሪ ኮድ «አዲስ የወላጅ ምዝገባ» የሚለውን ይምረጡ።'
    );
  }

  const computedHash = await hashStudentPassword(
    snapData.passwordSalt,
    snapData.phoneKey,
    password
  );
  if (computedHash !== snapData.passwordHash) {
    throw new Error('ያስገቡት የይለፍ ቃል ትክክል አይደለም። እባክዎ ደግመው ይሞክሩ።');
  }

  if (snapData.status === 'suspended') {
    throw new Error('ይህ የወላጅ መለያ በጊዜያዊነት ታግዷል። እባክዎ አስተዳዳሪውን ያነጋግሩ።');
  }

  const nowMs = Date.now();
  try {
    await updateDoc(doc(db, 'parentAccounts', accountId), {
      lastLoginAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical login timestamp update
  }

  return {
    id: accountId,
    ...snapData,
    lastLoginAtMs: nowMs,
  };
}

export async function loginParentWithPhone(
  phone: string,
  password: string
): Promise<ParentAccount> {
  return loginParentWithCredentials(phone, password);
}

export async function fetchParentAccountByUid(
  parentUid: string
): Promise<ParentAccount | null> {
  if (!parentUid || !/^par_[0-9]{9,15}$/.test(parentUid)) return null;
  const path = `parentAccounts/${parentUid}`;
  try {
    const snap = await getDoc(doc(db, 'parentAccounts', parentUid));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<ParentAccount, 'id'>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function linkChildToParentAccount(input: {
  parentUid: string;
  childPhone: string;
  childPin: string;
}): Promise<{ parent: ParentAccount; child: StudentAccount }> {
  const child = await loginStudentWithPhone(input.childPhone, input.childPin, {
    recordActivity: false,
  });
  const path = `parentAccounts/${input.parentUid}`;
  let current: ParentAccount | null = null;
  try {
    const snap = await getDoc(doc(db, 'parentAccounts', input.parentUid));
    if (!snap.exists()) {
      throw new Error('የወላጅ መለያው አልተገኘም።');
    }
    current = { id: snap.id, ...(snap.data() as Omit<ParentAccount, 'id'>) };
  } catch (error) {
    if (error instanceof Error && error.message.includes('አልተገኘም')) throw error;
    handleFirestoreError(error, OperationType.GET, path);
  }
  if (!current) {
    throw new Error('የወላጅ መለያው አልተገኘም።');
  }

  const prevUids = Array.isArray(current.linkedStudentUids)
    ? current.linkedStudentUids
    : [];
  if (prevUids.includes(child.id)) {
    return { parent: current, child };
  }
  if (prevUids.length >= 10) {
    throw new Error('ከ10 በላይ ተማሪዎችን በአንድ የወላጅ መለያ ማያያዝ አይቻልም።');
  }
  const nextUids = [...prevUids, child.id];

  try {
    await updateDoc(doc(db, 'parentAccounts', input.parentUid), {
      linkedStudentUids: nextUids,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return {
    parent: {
      ...current,
      linkedStudentUids: nextUids,
    },
    child,
  };
}

export async function fetchParentChildFullData(
  studentUid: string
): Promise<ParentChildFullData> {
  if (!studentUid || !/^stu_[0-9]{9,15}$/.test(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ ያስፈልጋል።');
  }

  let studentAccount: StudentAccount | null = null;
  try {
    const accSnap = await getDoc(doc(db, 'studentAccounts', studentUid));
    if (!accSnap.exists()) {
      throw new Error('የተማሪው መረጃ አልተገኘም።');
    }
    studentAccount = {
      id: accSnap.id,
      ...(accSnap.data() as Omit<StudentAccount, 'id'>),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('አልተገኘም')) throw error;
    handleFirestoreError(error, OperationType.GET, `studentAccounts/${studentUid}`);
  }
  if (!studentAccount) {
    throw new Error('የተማሪው መረጃ አልተገኘም።');
  }

  const [
    attSnap,
    absSnap,
    resSnap,
    examSubSnap,
    assignSnap,
    assignSubSnap,
    certSnap,
    contribSnap,
    paySubSnap,
    alertSnap,
    notifSnap,
    commentSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'attendance'), where('studentUid', '==', studentUid), limit(250))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'attendance')
    ),
    getDocs(query(collection(db, 'absenceRequests'), where('studentUid', '==', studentUid), limit(60))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'absenceRequests')
    ),
    getDocs(query(collection(db, 'studentResults'), where('studentUid', '==', studentUid), limit(40))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'studentResults')
    ),
    getDocs(query(collection(db, 'examSubmissions'), where('studentUid', '==', studentUid), limit(100))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'examSubmissions')
    ),
    getDocs(query(collection(db, 'assignments'), where('status', '==', 'open'), limit(80))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'assignments')
    ),
    getDocs(query(collection(db, 'assignmentSubmissions'), where('studentUid', '==', studentUid), limit(100))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'assignmentSubmissions')
    ),
    getDocs(query(collection(db, 'studentCertificates'), where('studentUid', '==', studentUid), limit(30))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'studentCertificates')
    ),
    getDocs(query(collection(db, 'memberContributions'), where('studentUid', '==', studentUid), limit(120))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'memberContributions')
    ),
    getDocs(query(collection(db, 'paymentSubmissions'), where('studentUid', '==', studentUid), limit(80))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'paymentSubmissions')
    ),
    getDocs(query(collection(db, 'studentAlerts'), where('studentUid', '==', studentUid), limit(60))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'studentAlerts')
    ),
    getDocs(query(collection(db, 'studentNotifications'), where('isActive', '==', true), limit(50))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'studentNotifications')
    ),
    getDocs(query(collection(db, 'parentComments'), where('studentUid', '==', studentUid), limit(100))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, 'parentComments')
    ),
  ]);

  const childClass = normalizeClassLevel(studentAccount.ageGroup);

  const attendance = attSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

  const absenceRequests = absSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AbsenceRequest, 'id'>) }))
    .sort((a, b) => b.absenceDate.localeCompare(a.absenceDate));

  const annualResults = resSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAnnualResult, 'id'>) }))
    .sort((a, b) => b.academicYear.localeCompare(a.academicYear));

  const examSubmissions = examSubSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSubmission, 'id'>) }))
    .sort((a, b) => getMillis(b.submittedAt) - getMillis(a.submittedAt));

  const assignments = assignSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
    .filter((a) => a.classLevel === 'all' || a.classLevel === childClass)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  const assignmentSubmissions = assignSubSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AssignmentSubmission, 'id'>) }))
    .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

  const certificates = certSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentCertificate, 'id'>) }))
    .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));

  const contributions = contribSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<MemberContribution, 'id'>) }))
    .sort((a, b) => b.paidDate.localeCompare(a.paidDate));

  const paymentSubmissions = paySubSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentPaymentSubmission, 'id'>) }))
    .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

  const studentAlerts = alertSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAlert, 'id'>) }))
    .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

  const studentNotifications = notifSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentNotification, 'id'>) }))
    .filter(
      (n) =>
        (n.targetClassLevel === 'all' || n.targetClassLevel === childClass) &&
        (n.targetDepartment === 'all' || n.targetDepartment === studentAccount.department)
    )
    .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

  const parentComments = commentSnap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<ParentComment, 'id'>) }))
    .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));

  return {
    studentAccount,
    attendance,
    absenceRequests,
    annualResults,
    examSubmissions,
    assignments,
    assignmentSubmissions,
    certificates,
    contributions,
    paymentSubmissions,
    studentAlerts,
    studentNotifications,
    parentComments,
  };
}

export function subscribeParentCommentsForStudent(
  studentUid: string,
  onData: (items: ParentComment[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
) {
  if (!studentUid || !/^stu_[0-9]{9,15}$/.test(studentUid)) {
    onData([]);
    return () => {};
  }
  const path = 'parentComments';
  const q = query(
    collection(db, path),
    where('studentUid', '==', studentUid),
    limit(maxDocs)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ParentComment, 'id'>) }))
        .sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export function subscribeAllParentCommentsForStaff(
  onData: (items: ParentComment[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'parentComments';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ParentComment, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function createParentComment(input: {
  studentUid: string;
  studentName: string;
  classLevel: ClassLevelKey;
  senderRole: ParentCommentSenderRole;
  senderUid: string;
  senderName: string;
  category: ParentCommentCategory;
  priority: NotificationPriority;
  title: string;
  message: string;
  staffEmails?: string[];
}): Promise<string> {
  const clean = validateParentCommentPayload(input);
  const path = 'parentComments';
  try {
    const docRef = await addDoc(collection(db, path), {
      ...clean,
      isReadByParent: false,
      parentReadAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markParentCommentRead(commentId: string): Promise<void> {
  if (!isValidIdString(commentId)) return;
  const path = `parentComments/${commentId}`;
  try {
    await updateDoc(doc(db, 'parentComments', commentId), {
      isReadByParent: true,
      parentReadAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteParentComment(commentId: string): Promise<void> {
  if (!isValidIdString(commentId)) return;
  const path = `parentComments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'parentComments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMonthlyDuesConfig(
  onData: (config: MonthlyDuesConfig | null) => void,
  onError?: (err: Error) => void
) {
  const path = 'schoolSettings/monthlyDues';
  return onSnapshot(
    doc(db, 'schoolSettings', 'monthlyDues'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<MonthlyDuesConfig, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function saveMonthlyDuesConfig(input: {
  monthlyAmountEtb: number;
  dueDayOfMonth: number;
  reminderDaysBefore: number;
  note?: string;
  updatedByUid: string;
  updatedByName: string;
}): Promise<MonthlyDuesConfig> {
  const clean = validateMonthlyDuesConfigPayload(input);
  const path = 'schoolSettings/monthlyDues';
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'schoolSettings', 'monthlyDues');
      const snap = await tx.get(ref);
      const baseData: Record<string, unknown> = {
        monthlyAmountEtb: clean.monthlyAmountEtb,
        dueDayOfMonth: clean.dueDayOfMonth,
        reminderDaysBefore: clean.reminderDaysBefore,
        ...(clean.note ? { note: clean.note } : {}),
        updatedByUid: input.updatedByUid,
        updatedByName: clean.updatedByName,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        tx.update(ref, baseData);
      } else {
        tx.set(ref, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }
    });
    return {
      id: 'monthlyDues',
      monthlyAmountEtb: clean.monthlyAmountEtb,
      dueDayOfMonth: clean.dueDayOfMonth,
      reminderDaysBefore: clean.reminderDaysBefore,
      ...(clean.note ? { note: clean.note } : {}),
      updatedByUid: input.updatedByUid,
      updatedByName: clean.updatedByName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeRegistrationPaymentConfig(
  onData: (config: RegistrationPaymentConfig | null) => void,
  onError?: (err: Error) => void
) {
  const path = 'schoolSettings/registrationPayment';
  return onSnapshot(
    doc(db, 'schoolSettings', 'registrationPayment'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData({
        id: snap.id,
        ...(snap.data() as Omit<RegistrationPaymentConfig, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    }
  );
}

export async function saveRegistrationPaymentConfig(input: {
  bankOrChannelName: string;
  accountNumber: string;
  accountHolderName: string;
  secondaryChannelName?: string;
  secondaryAccountNumber?: string;
  feeAmountEtb: number;
  note?: string;
  isEnabled: boolean;
  updatedByUid: string;
  updatedByName: string;
}): Promise<RegistrationPaymentConfig> {
  const clean = validateRegistrationPaymentConfigPayload(input);
  const path = 'schoolSettings/registrationPayment';
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'schoolSettings', 'registrationPayment');
      const snap = await tx.get(ref);
      const baseData: Record<string, unknown> = {
        bankOrChannelName: clean.bankOrChannelName,
        accountNumber: clean.accountNumber,
        accountHolderName: clean.accountHolderName,
        secondaryChannelName: clean.secondaryChannelName || '',
        secondaryAccountNumber: clean.secondaryAccountNumber || '',
        feeAmountEtb: clean.feeAmountEtb,
        note: clean.note || '',
        isEnabled: clean.isEnabled,
        updatedByUid: input.updatedByUid,
        updatedByName: clean.updatedByName,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        tx.update(ref, baseData);
      } else {
        tx.set(ref, {
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }
    });
    return {
      id: 'registrationPayment',
      bankOrChannelName: clean.bankOrChannelName,
      accountNumber: clean.accountNumber,
      accountHolderName: clean.accountHolderName,
      ...(clean.secondaryChannelName ? { secondaryChannelName: clean.secondaryChannelName } : {}),
      ...(clean.secondaryAccountNumber ? { secondaryAccountNumber: clean.secondaryAccountNumber } : {}),
      feeAmountEtb: clean.feeAmountEtb,
      ...(clean.note ? { note: clean.note } : {}),
      isEnabled: clean.isEnabled,
      updatedByUid: input.updatedByUid,
      updatedByName: clean.updatedByName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function dispatchMonthlyDueReminders(params: {
  senderUid: string;
  senderName: string;
  students: StudentAccount[];
  contributions: MemberContribution[];
  paymentSubmissions: StudentPaymentSubmission[];
  config: MonthlyDuesConfig | null;
}): Promise<{ sentCount: number; alreadyPaidCount: number; skippedCount: number }> {
  const approvedStudents = params.students.filter((s) => s.status === 'approved');
  let sentCount = 0;
  let alreadyPaidCount = 0;
  let skippedCount = 0;

  for (const stu of approvedStudents) {
    const stuContribs = params.contributions.filter((c) => c.studentUid === stu.id);
    const stuSubs = params.paymentSubmissions.filter((p) => p.studentUid === stu.id);
    const status = computeMonthlyPaymentReminderStatus({
      contributions: stuContribs,
      paymentSubmissions: stuSubs,
      config: params.config,
    });

    if (status.paidContribution || status.pendingSubmission) {
      alreadyPaidCount += 1;
      continue;
    }

    if (!status.shouldNotifyAdvance) {
      skippedCount += 1;
      continue;
    }

    const countdownText =
      status.daysUntilDue > 0
        ? `መክፈያ ቀኑ ሊደርስ ${status.daysUntilDue} ቀን ብቻ ቀርቶታል (${status.dueDateEthAm})።`
        : status.daysUntilDue === 0
        ? `ዛሬ (${status.dueDateEthAm}) የመጨረሻ የመክፈያ ቀን ነው።`
        : `የመክፈያ ቀኑ (${status.dueDateEthAm}) ከ${Math.abs(status.daysUntilDue)} ቀን በፊት አልፏል።`;

    await createStudentAlert(params.senderUid, {
      studentUid: stu.id,
      alertType: 'monthly_due_reminder',
      title: `የ${status.targetMonthName} ወርሃዊ ክፍያ ማሳሰቢያ (${status.monthlyAmountEtb} ብር)`,
      message: `ውድ ወላጅ እና ${stu.fullName}፣ የ${status.targetMonthLabelAm} ወርሃዊ የአባልነት መዋጮ (${status.monthlyAmountEtb.toLocaleString()} ብር) ${countdownText}`,
      priority: 'urgent',
      senderDepartment: 'finance_property',
      senderName: params.senderName || 'የፋይናንስ ክፍል',
      relatedId: `due_${status.targetEthYear}_${status.targetEthMonth}`,
      isRead: false,
    });
    sentCount += 1;
  }

  return { sentCount, alreadyPaidCount, skippedCount };
}

// ============================================================================
// ADMIN REGISTRATION ACCESS CODES & ISOLATED DEPARTMENT ACCOUNTS
// ============================================================================

export function subscribeAllAccessCodes(
  onData: (items: RegistrationAccessCode[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'accessCodes';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: RegistrationAccessCode[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<RegistrationAccessCode, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createRegistrationAccessCode(
  adminUid: string,
  input: {
    role: AccessCodeRole;
    department?: OfficialDepartment | '';
    customCode?: string;
    label?: string;
    maxUses: number;
    autoApprove?: boolean;
  }
): Promise<RegistrationAccessCode> {
  if (!isValidIdString(adminUid)) {
    throw new Error('የአስተዳዳሪ መለያ (UID) ያስፈልጋል።');
  }
  const candidateCode =
    input.customCode && input.customCode.trim().length > 0
      ? input.customCode
      : generateReadableAccessCode(
          input.role,
          input.role === 'department' && input.department ? input.department : undefined
        );

  const clean = validateRegistrationAccessCodePayload({
    role: input.role,
    department: input.department,
    codeDisplay: candidateCode,
    label: input.label,
    maxUses: input.maxUses,
    autoApprove: input.autoApprove,
  });

  const { codeHash, codeId } = await getAccessCodeDocId(clean.codeDisplay);
  const path = `accessCodes/${codeId}`;

  try {
    const existing = await getDocFromServer(doc(db, 'accessCodes', codeId));
    if (existing.exists()) {
      throw new Error('ይህ የመግቢያ ኮድ አስቀድሞ አለ። እባክዎ ሌላ ኮድ ይፍጠሩ።');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('አስቀድሞ')) {
      throw error;
    }
  }

  const docData = {
    role: clean.role,
    department: clean.department,
    codeDisplay: clean.codeDisplay,
    codeHash,
    label: clean.label,
    maxUses: clean.maxUses,
    usedCount: 0,
    autoApprove: clean.autoApprove,
    status: 'active' as AccessCodeStatus,
    createdByUid: adminUid,
    lastUsedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'accessCodes', codeId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: codeId,
    role: clean.role,
    department: clean.department,
    codeDisplay: clean.codeDisplay,
    codeHash,
    label: clean.label,
    maxUses: clean.maxUses,
    usedCount: 0,
    autoApprove: clean.autoApprove,
    status: 'active',
    createdByUid: adminUid,
    lastUsedByUid: '',
  };
}

export async function verifyRegistrationAccessCode(
  rawCode: string,
  expectedRole: AccessCodeRole,
  expectedDepartment?: OfficialDepartment
): Promise<{
  codeId: string;
  role: AccessCodeRole;
  department: OfficialDepartment | '';
  label: string;
  autoApprove: boolean;
  remainingUses: number;
}> {
  const { codeId } = await getAccessCodeDocId(rawCode);
  const path = `accessCodes/${codeId}`;
  let snap;
  try {
    snap = await getDoc(doc(db, 'accessCodes', codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap || !snap.exists()) {
    throw new Error('ያስገቡት የመግቢያ ኮድ ትክክል አይደለም። እባክዎ ከዋና አስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።');
  }
  const data = snap.data() as Omit<RegistrationAccessCode, 'id'>;
  if (data.role !== expectedRole) {
    throw new Error('ይህ ኮድ ለዚህ ክፍል/ሚና የተዘጋጀ አይደለም። እባክዎ ትክክለኛውን መግቢያ ይጠቀሙ።');
  }
  if (expectedRole === 'department' && expectedDepartment && data.department !== expectedDepartment) {
    throw new Error('ይህ ኮድ ለዚህ ክፍል አይደለም። እባክዎ ለዚሁ ክፍል ብቻ የተሰጠውን ኮድ ያስገቡ።');
  }
  if (data.status === 'revoked') {
    throw new Error('ይህ የመግቢያ ኮድ በዋና አስተዳዳሪ ታግዷል።');
  }
  if (data.status === 'exhausted' || data.usedCount >= data.maxUses) {
    throw new Error('የዚህ መግቢያ ኮድ የመጠቀሚያ ብዛት አልቋል። እባክዎ አዲስ ኮድ ከአስተዳዳሪ ይጠይቁ።');
  }

  return {
    codeId,
    role: data.role,
    department: data.department,
    label: data.label,
    autoApprove: Boolean(data.autoApprove),
    remainingUses: Math.max(0, data.maxUses - data.usedCount),
  };
}

export async function updateRegistrationAccessCodeStatus(
  codeId: string,
  updates: {
    status?: AccessCodeStatus;
    label?: string;
    maxUses?: number;
    autoApprove?: boolean;
  }
): Promise<void> {
  const path = `accessCodes/${codeId}`;
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.status) patch.status = updates.status;
  if (typeof updates.label === 'string') patch.label = sanitizeText(updates.label, 120);
  if (typeof updates.maxUses === 'number') {
    const num = Math.trunc(updates.maxUses);
    if (num >= 1 && num <= 5000) patch.maxUses = num;
  }
  if (typeof updates.autoApprove === 'boolean') {
    patch.autoApprove = updates.autoApprove;
  }
  try {
    await updateDoc(doc(db, 'accessCodes', codeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRegistrationAccessCode(codeId: string): Promise<void> {
  const path = `accessCodes/${codeId}`;
  try {
    await deleteDoc(doc(db, 'accessCodes', codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function toDepartmentSession(account: DepartmentAccount): DepartmentSession {
  return {
    uid: account.id,
    department: account.department,
    username: account.username,
    fullName: account.fullName,
    roleTitle: account.roleTitle,
    phone: account.phone,
    virtualEmail: account.virtualEmail,
    status: account.status,
  };
}

export async function registerDepartmentAccountWithCode(input: {
  accessCode: string;
  department: OfficialDepartment;
  username: string;
  password: string;
  fullName: string;
  roleTitle: string;
  phone?: string;
}): Promise<DepartmentAccount> {
  const clean = validateDepartmentAccountPayload(input);
  const { codeId } = await getAccessCodeDocId(input.accessCode);
  const indexId = usernameToIndexId(clean.usernameLower);
  const path = `departmentAccounts/${clean.accountId}`;

  const passwordSalt = generateRandomSalt();
  const passwordHash = await hashDeptAccountPassword(
    passwordSalt,
    clean.department,
    clean.usernameLower,
    input.password.trim()
  );

  try {
    await runTransaction(db, async (tx) => {
      const codeRef = doc(db, 'accessCodes', codeId);
      const idxRef = doc(db, 'usernameIndex', indexId);
      const accRef = doc(db, 'departmentAccounts', clean.accountId);

      const [codeSnap, idxSnap, accSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(idxRef),
        tx.get(accRef),
      ]);

      if (!codeSnap.exists()) {
        throw new Error('ያስገቡት የክፍል መግቢያ ኮድ አልተገኘም። እባክዎ ከዋና አስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።');
      }
      const codeData = codeSnap.data() as Omit<RegistrationAccessCode, 'id'>;
      if (codeData.role !== 'department' || codeData.department !== clean.department) {
        throw new Error('ይህ ኮድ ለዚህ ክፍል አይደለም። እባክዎ የዚሁን ክፍል ኮድ ብቻ ያስገቡ።');
      }
      if (codeData.status !== 'active' || codeData.usedCount >= codeData.maxUses) {
        throw new Error('ይህ የመግቢያ ኮድ ታግዷል ወይም የአጠቃቀም ገደቡ አልቋል።');
      }
      if (idxSnap.exists() || accSnap.exists()) {
        throw new Error('ይህ የተጠቃሚ ስም (Username) አስቀድሞ ተይዟል። እባክዎ ሌላ የተጠቃሚ ስም ይምረጡ።');
      }

      const nextUsed = codeData.usedCount + 1;
      const nextCodeStatus: AccessCodeStatus =
        nextUsed >= codeData.maxUses ? 'exhausted' : 'active';

      tx.set(accRef, {
        department: clean.department,
        username: clean.username,
        usernameLower: clean.usernameLower,
        fullName: clean.fullName,
        roleTitle: clean.roleTitle,
        phone: clean.phone,
        virtualEmail: clean.virtualEmail,
        passwordSalt,
        passwordHash,
        accessCodeId: codeId,
        status: 'approved' as DepartmentAccountStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(idxRef, {
        usernameLower: clean.usernameLower,
        role: 'department' as AccessCodeRole,
        department: clean.department,
        accountId: clean.accountId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(codeRef, {
        usedCount: nextUsed,
        status: nextCodeStatus,
        lastUsedByUid: clean.accountId,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('አስቀድሞ') ||
        error.message.includes('ኮድ') ||
        error.message.includes('ተጠቃሚ ስም') ||
        error.message.includes('ገደቡ'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: clean.accountId,
    department: clean.department,
    username: clean.username,
    usernameLower: clean.usernameLower,
    fullName: clean.fullName,
    roleTitle: clean.roleTitle,
    phone: clean.phone,
    virtualEmail: clean.virtualEmail,
    passwordSalt,
    passwordHash,
    accessCodeId: codeId,
    status: 'approved',
  };
}

export async function loginDepartmentWithCredentials(
  department: OfficialDepartment,
  usernameInput: string,
  password: string
): Promise<DepartmentAccount> {
  if (!password || password.trim().length < 1) {
    throw new Error('እባክዎ የይለፍ ቃልዎን ያስገቡ።');
  }
  const { usernameLower } = validateAndNormalizeUsername(usernameInput);
  const accountId = `dep_${department}__${usernameLower}`;
  const path = `departmentAccounts/${accountId}`;

  let snapData: Omit<DepartmentAccount, 'id'> | null = null;
  try {
    const snap = await getDoc(doc(db, 'departmentAccounts', accountId));
    if (snap.exists()) {
      snapData = snap.data() as Omit<DepartmentAccount, 'id'>;
    } else {
      // Helpful check if username belongs to another department
      const idxSnap = await getDoc(doc(db, 'usernameIndex', usernameToIndexId(usernameLower)));
      if (idxSnap.exists()) {
        const idx = idxSnap.data() as UsernameIndexEntry;
        if (idx.role === 'department' && idx.department !== department) {
          throw new Error('ይህ የተጠቃሚ ስም የሌላ ክፍል ነው! እያንዳንዱ ክፍል በራሱ መግቢያ ብቻ መግባት አለበት።');
        }
        throw new Error('ይህ የተጠቃሚ ስም ለዚህ ክፍል አልተመዘገበም።');
      }
    }
  } catch (error) {
    if (error instanceof Error && (error.message.includes('የሌላ ክፍል') || error.message.includes('አልተመዘገበም'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    throw new Error('ይህ የተጠቃሚ ስም በዚህ ክፍል ገና አልተመዘገበም። እባክዎ መጀመሪያ ከአስተዳዳሪ የተሰጠዎትን ኮድ በመጠቀም ይመዝገቡ።');
  }

  if (snapData.department !== department) {
    throw new Error('ይህ መለያ የዚህ ክፍል አይደለም።');
  }

  const computedHash = await hashDeptAccountPassword(
    snapData.passwordSalt,
    department,
    snapData.usernameLower,
    password.trim()
  );
  if (computedHash !== snapData.passwordHash) {
    throw new Error('ያስገቡት የይለፍ ቃል ትክክል አይደለም። እባክዎ ደግመው ይሞክሩ።');
  }

  if (snapData.status === 'suspended') {
    throw new Error('ይህ የክፍል መለያ በጊዜያዊነት ታግዷል። እባክዎ ዋና አስተዳዳሪውን ያነጋግሩ።');
  }

  const nowMs = Date.now();
  try {
    await updateDoc(doc(db, 'departmentAccounts', accountId), {
      lastLoginAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical login timestamp
  }

  return {
    id: accountId,
    ...snapData,
    lastLoginAtMs: nowMs,
  };
}

export function subscribeDepartmentAccountById(
  accountId: string,
  onAccount: (account: DepartmentAccount | null) => void,
  onError?: (err: Error) => void
) {
  if (!accountId || !accountId.startsWith('dep_')) {
    onAccount(null);
    return () => {};
  }
  const path = `departmentAccounts/${accountId}`;
  return onSnapshot(
    doc(db, 'departmentAccounts', accountId),
    (snap) => {
      if (!snap.exists()) {
        onAccount(null);
        return;
      }
      onAccount({
        id: snap.id,
        ...(snap.data() as Omit<DepartmentAccount, 'id'>),
      });
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllDepartmentAccounts(
  onData: (items: DepartmentAccount[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 200
) {
  const path = 'departmentAccounts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxDocs));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DepartmentAccount[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DepartmentAccount, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function adminUpdateDepartmentAccountStatus(
  accountId: string,
  status: DepartmentAccountStatus
): Promise<void> {
  const path = `departmentAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'departmentAccounts', accountId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminResetDepartmentAccountPassword(
  accountId: string,
  newPassword: string
): Promise<void> {
  const pw = (newPassword || '').trim();
  if (pw.length < 4 || pw.length > 64) {
    throw new Error('አዲሱ የይለፍ ቃል ከ4 እስከ 64 ፊደላት/ቁጥሮች መሆን አለበት።');
  }
  const path = `departmentAccounts/${accountId}`;
  try {
    const snap = await getDoc(doc(db, 'departmentAccounts', accountId));
    if (!snap.exists()) {
      throw new Error('የክፍል መለያው አልተገኘም።');
    }
    const acc = snap.data() as Omit<DepartmentAccount, 'id'>;
    const nextSalt = generateRandomSalt();
    const nextHash = await hashDeptAccountPassword(
      nextSalt,
      acc.department,
      acc.usernameLower,
      pw
    );
    await updateDoc(doc(db, 'departmentAccounts', accountId), {
      passwordSalt: nextSalt,
      passwordHash: nextHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDepartmentAccount(accountId: string): Promise<void> {
  const path = `departmentAccounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'departmentAccounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}




