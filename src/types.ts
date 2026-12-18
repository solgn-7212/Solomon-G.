import { Timestamp } from 'firebase/firestore';

export type Language = 'am' | 'en';
export type OfficialDepartment =
  | 'education_training'
  | 'mezmur_arts'
  | 'hr_admin'
  | 'program_gubae'
  | 'finance_property'
  | 'info_relations'
  | 'planning_dev';

export type PageRoute =
  | 'home'
  | 'teachings'
  | 'mezmurs'
  | 'schedule'
  | 'calendar'
  | 'gallery'
  | 'contact'
  | 'parent'
  | 'register'
  | 'exams'
  | 'admin'
  | 'teacher'
  | `dept/${OfficialDepartment}`;

export type TeachingCategory = 'doctrine' | 'scripture' | 'history' | 'christian_life';
export type MezmurCategory =
  | 'amlak'
  | 'melaekt'
  | 'emebetachin'
  | 'semaetat'
  | 'tsadkan'
  | 'nebiyat'
  | 'misgana'
  | 'timket'
  | 'nisiha'
  | 'gena'
  | 'tinsae'
  | 'kidus_mikael'
  | 'tsom'
  | 'yezewetir'
  | 'custom';
export type EventType = 'gubae' | 'feast' | 'pilgrimage' | 'notice';
export type ClassLevelKey = 'kedamay' | 'kaelay' | 'salsay' | 'rabay';
export type AgeGroup = ClassLevelKey | 'children' | 'youth' | 'adult';

export type OfficialSubjectKey =
  | 'doctrine'
  | 'bible_study'
  | 'church_history'
  | 'geez'
  | 'matthew_andemta'
  | 'ethiopian_church_history'
  | 'world_church_history'
  | 'mysteries'
  | 'john_andemta_1'
  | 'john_andemta_2'
  | 'scripture'
  | 'christian_ethics'
  | 'liturgy_geez';

export type AnnualSubjectKey = OfficialSubjectKey | (string & {});

export interface ClassCurriculumSubject {
  key: AnnualSubjectKey;
  code: string;
  labelAm: string;
  shortLabelAm: string;
  descriptionAm: string;
  maxScore: 100;
  teacherUid?: string;
  teacherName?: string;
}

export interface ClassCurriculumDoc {
  id: string;
  classLevel: ClassLevelKey;
  subjects: ClassCurriculumSubject[];
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MarkSchemeComponent {
  id: string;
  labelAm: string;
  maxPoints: number;
}

export interface SubjectMarkScheme {
  id: string;
  classLevel: ClassLevelKey;
  subjectKey: AnnualSubjectKey;
  items: MarkSchemeComponent[];
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ExamClassLevel = 'all' | AgeGroup;
export type ExamStatus = 'draft' | 'published' | 'closed';
export type ExamSubmissionStatus = 'submitted' | 'graded';

export type Department =
  | OfficialDepartment
  | 'education'
  | 'mezmur'
  | 'arts'
  | 'charity'
  | 'general';

export type RegistrationStatus = 'pending' | 'reviewed' | 'approved';
export type DeptRecordStatus = 'planned' | 'active' | 'completed' | 'archived';

export type TeachingStatus = 'draft' | 'published';

export interface Teaching {
  id: string;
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
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type DocumentCategory =
  | 'spiritual_teaching'
  | 'liturgical_guide'
  | 'historical_text';

export interface LibraryDocument {
  id: string;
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
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Mezmur {
  id: string;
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
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ChurchEvent {
  id: string;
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
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MemberRegistration {
  id: string;
  fullName: string;
  baptismalName: string;
  phone: string;
  email: string;
  ageGroup: AgeGroup;
  department: Department;
  notes: string;
  status: RegistrationStatus;
  applicantUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AdminRecord {
  id: string;
  email: string;
  displayName: string;
  role: 'admin';
  addedByUid: string;
  createdAt?: Timestamp | string;
}

export interface DepartmentMember {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  department: OfficialDepartment;
  roleTitle: string;
  addedByUid: string;
  createdAt?: Timestamp | string;
}

export interface DeptRecord {
  id: string;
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
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export interface Exam {
  id: string;
  title: string;
  academicYear: string;
  subject: AnnualSubjectKey;
  classLevel: ExamClassLevel;
  durationMinutes: number;
  scheduledStartAt?: string;
  status: ExamStatus;
  instructions: string;
  questions: ExamQuestion[];
  totalPoints: number;
  staffEmails: string[];
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examTitle: string;
  academicYear: string;
  subject: AnnualSubjectKey;
  classLevel: ExamClassLevel;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  answers: number[];
  rawScore: number;
  totalPoints: number;
  scoreOutOf100: number;
  status: ExamSubmissionStatus;
  teacherNote: string;
  staffEmails: string[];
  submittedAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type SubjectScoresMap = Partial<Record<AnnualSubjectKey, number>>;
export type SubjectComponentScoresMap = Partial<
  Record<AnnualSubjectKey, Record<string, number>>
>;

export interface StudentAnnualResult {
  id: string;
  academicYear: string;
  studentUid: string;
  studentEmail: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
  scores: SubjectScoresMap;
  componentScores?: SubjectComponentScoresMap;
  totalScore: number;
  averageOutOf100: number;
  remarks: string;
  staffEmails: string[];
  updatedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type StudentAccountStatus =
  | 'pending'
  | 'reviewed'
  | 'approved'
  | 'rejected'
  | 'archived';
export type StudentGender = 'male' | 'female';

export interface StudentRegistrationProfile {
  // 1. Personal Info
  birthDay?: number;
  birthMonth?: string;
  birthYear?: number;
  photoDataUrl?: string;

  // 2. Address & Emergency Contact
  email?: string;
  subCity?: string;
  woreda?: string;
  neighborhood?: string;
  emergencyName?: string;
  emergencyRelation?: string;
  emergencyPhone?: string;

  // 3. Family Info
  fatherFullName?: string;
  fatherPhone?: string;
  fatherOccupation?: string;
  motherFullName?: string;
  motherPhone?: string;
  motherOccupation?: string;

  // 4. Spiritual Info
  confessorName?: string;
  confessorPhone?: string;
  baptismChurchName?: string;
  spiritualRank?: string;
  previousSundaySchool?: string;
  hasTransferLetter?: boolean;

  // 5. Education & Occupation
  educationLevel?: string;
  schoolName?: string;
  employmentStatus?: string;
  profession?: string;

  // 6. Talents & Oath
  talents?: string;
  oathAccepted: boolean;
  oathSignature: string;
}

export type StudentStudyMode = 'regular' | 'distance';

export interface StudentAccount {
  id: string;
  phoneKey: string;
  phone: string;
  username?: string;
  usernameLower?: string;
  accessCodeId?: string;
  passwordSalt: string;
  passwordHash: string;
  firstName?: string;
  fatherName?: string;
  grandfatherName?: string;
  fullName: string;
  baptismalName: string;
  gender?: StudentGender;
  age?: number;
  ageGroup: AgeGroup;
  studyMode?: StudentStudyMode;
  department: OfficialDepartment | 'general';
  notes: string;
  profile?: StudentRegistrationProfile;
  registrationTxId?: string;
  registrationTxKey?: string;
  registrationPaymentChannel?: PaymentSubmissionChannel;
  registrationFeeEtb?: number;
  status: StudentAccountStatus;
  rejectionReason?: string;
  firstLoginAtMs?: number;
  lastLoginAtMs?: number;
  lastActiveAtMs?: number;
  totalActiveSeconds?: number;
  loginCount?: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface StudentSession {
  uid: string;
  phoneKey: string;
  phone: string;
  username?: string;
  firstName?: string;
  fatherName?: string;
  grandfatherName?: string;
  fullName: string;
  baptismalName: string;
  gender?: StudentGender;
  age?: number;
  ageGroup: AgeGroup;
  studyMode?: StudentStudyMode;
  department: OfficialDepartment | 'general';
  status: StudentAccountStatus;
}

export interface DepartmentLock {
  id: string;
  department: OfficialDepartment;
  passcodeSalt: string;
  passcodeHash: string;
  updatedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type DeptAccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface DeptAccessRequest {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  department: OfficialDepartment;
  note: string;
  status: DeptAccessRequestStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type NotificationPriority = 'normal' | 'urgent';
export type NotificationSender = 'admin' | 'teacher' | OfficialDepartment;

export type TeacherStatus = 'active' | 'inactive';

export interface TeacherRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  baptismalName: string;
  phone: string;
  specialization: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  status: TeacherStatus;
  addedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type TeacherAccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface TeacherAccessRequest {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  baptismalName: string;
  phone: string;
  specialization: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  note: string;
  status: TeacherAccessRequestStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface StudentNotification {
  id: string;
  title: string;
  message: string;
  senderDepartment: NotificationSender;
  senderName: string;
  targetClassLevel: ExamClassLevel;
  targetDepartment: 'all' | OfficialDepartment;
  priority: NotificationPriority;
  isActive: boolean;
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceRecord {
  id: string;
  department: OfficialDepartment;
  sessionDate: string; // YYYY-MM-DD
  sessionMonth: string; // YYYY-MM
  sessionTitle: string;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  status: AttendanceStatus;
  notes: string;
  staffEmails: string[];
  recordedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface StudentDirectoryEntry {
  id: string; // equals studentUid (e.g. stu_251911223344)
  studentUid: string;
  fullName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode?: StudentStudyMode;
  department: OfficialDepartment | 'general';
  status: StudentAccountStatus;
  updatedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type StudentAlertType =
  | 'welcome'
  | 'upcoming_exam'
  | 'missing_attendance'
  | 'payment_approved'
  | 'payment_rejected'
  | 'monthly_due_reminder'
  | 'custom';

export interface StudentAlert {
  id: string;
  studentUid: string;
  alertType: StudentAlertType;
  title: string;
  message: string;
  priority: NotificationPriority;
  senderDepartment: NotificationSender;
  senderName: string;
  relatedId: string;
  isRead: boolean;
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type EmailDispatchTriggerType =
  | 'welcome_approval'
  | 'upcoming_exam'
  | 'missing_attendance'
  | 'manual_broadcast';

export type EmailDispatchChannel = 'email' | 'in_portal' | 'both';
export type EmailDeliveryStatus =
  | 'sent'
  | 'logged_no_smtp'
  | 'no_email_on_file'
  | 'failed';

export interface EmailDispatchLog {
  id: string;
  triggerType: EmailDispatchTriggerType;
  recipientUid: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  channel: EmailDispatchChannel;
  deliveryStatus: EmailDeliveryStatus;
  providerMessage: string;
  triggeredByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type CertificateType = 'promotion' | 'completion' | 'excellence' | 'service';
export type CertificateTargetLevel = AgeGroup | 'graduated';

export interface StudentCertificate {
  id: string;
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
  issuedByUid: string;
  issuedDate: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type AssignmentTaskType = 'oral_exam' | 'memorization' | 'homework' | 'project';
export type AssignmentStatus = 'open' | 'closed';
export type AssignmentSubmissionStatus = 'submitted' | 'graded';

export interface Assignment {
  id: string;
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
  authorId: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  taskType: AssignmentTaskType;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
  responseText: string;
  score: number;
  maxScore: number;
  status: AssignmentSubmissionStatus;
  teacherFeedback: string;
  gradedByUid: string;
  gradedByName: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ContributionCategory =
  | 'monthly_dues'
  | 'charity_offering'
  | 'feast_contribution'
  | 'building_support'
  | 'other';

export type ContributionPaymentMethod = 'cash' | 'telebirr' | 'bank_transfer' | 'other';

export interface MemberContribution {
  id: string;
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
  recordedByUid: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ExpenseCategory =
  | 'teaching_materials'
  | 'feast_gubae'
  | 'charity_aid'
  | 'mezmur_equipment'
  | 'maintenance_utility'
  | 'other';

export interface SchoolExpense {
  id: string;
  voucherNumber: string;
  title: string;
  category: ExpenseCategory;
  amountEtb: number;
  paymentMethod: ContributionPaymentMethod;
  expenseDate: string;
  notes: string;
  recordedByName: string;
  recordedByUid: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type SpiritualQuestionCategory =
  | 'doctrine'
  | 'scripture'
  | 'liturgy'
  | 'spiritual_life'
  | 'church_history';

export type SpiritualQuestionStatus = 'pending' | 'answered';

export interface SpiritualQuestion {
  id: string;
  studentUid: string;
  studentName: string;
  classLevel: AgeGroup;
  category: SpiritualQuestionCategory;
  questionTitle: string;
  questionBody: string;
  isAnonymous: boolean;
  status: SpiritualQuestionStatus;
  answerBody: string;
  answeredByName: string;
  answeredByUid: string;
  isPublicFaq: boolean;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type TeacherAccountStatus = 'pending' | 'approved' | 'rejected' | 'inactive';
export type TeacherGender = 'male' | 'female';

export interface TeacherAccount {
  id: string; // 'tea_' + phoneKey
  phoneKey: string;
  phone: string;
  username?: string;
  usernameLower?: string;
  accessCodeId?: string;
  passwordSalt: string;
  passwordHash: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  fullName: string;
  baptismalName: string;
  gender: TeacherGender;
  age: number;
  educationLevel: string;
  specialization: string;
  experienceYears: number;
  previousServiceChurch: string;
  email: string;
  address: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  notes: string;
  status: TeacherAccountStatus;
  rejectionReason?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface TeacherSession {
  uid: string;
  phoneKey: string;
  phone: string;
  username?: string;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  fullName: string;
  baptismalName: string;
  gender: TeacherGender;
  age: number;
  educationLevel: string;
  specialization: string;
  experienceYears: number;
  previousServiceChurch: string;
  email: string;
  address: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  notes: string;
  status: TeacherAccountStatus;
}

export type PinResetRequestStatus = 'pending' | 'resolved' | 'dismissed';

export interface PinResetRequest {
  id: string;
  accountRole: 'student' | 'teacher';
  phoneKey: string;
  phone: string;
  requesterName: string;
  note: string;
  status: PinResetRequestStatus;
  resolvedByUid?: string;
  adminNote?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type TimetableDayType = 'saturday' | 'sunday' | 'distance_sunday';

export interface ClassTimetableEntry {
  id: string;
  classLevel: ClassLevelKey;
  dayType: TimetableDayType;
  startTime: string;
  endTime: string;
  subjectLabel: string;
  teacherName: string;
  roomLabel: string;
  notes: string;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ConsecutiveAbsenceAlert {
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode: StudentStudyMode;
  consecutiveAbsences: number;
  totalAbsences: number;
  totalSessions: number;
  lastAbsentDate: string;
  lastSessionDate: string;
}

export type AbsenceRequestStatus = 'pending' | 'approved' | 'rejected';

export type AbsenceReasonCategory =
  | 'illness'
  | 'family'
  | 'school_exam'
  | 'travel'
  | 'other';

export interface AbsenceRequest {
  id: string;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode: StudentStudyMode;
  absenceDate: string;
  dayType: TimetableDayType;
  reasonCategory: AbsenceReasonCategory;
  reasonText: string;
  status: AbsenceRequestStatus;
  staffNote: string;
  reviewedByUid: string;
  reviewedByName: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ClassRankEntry {
  rank: number;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode: StudentStudyMode;
  academicYear: string;
  scores: SubjectScoresMap;
  totalScore: number;
  averageOutOf100: number;
  remarks: string;
  resultId: string;
}

export type ServiceDutyRole =
  | 'mezmur_choir'
  | 'scripture_reader'
  | 'hospitality'
  | 'prayer_lead'
  | 'cleanup_setup'
  | 'other';

export interface ServiceRosterEntry {
  id: string;
  dutyDate: string;
  dayType: TimetableDayType;
  classLevel: ClassLevelKey | 'all';
  dutyRole: ServiceDutyRole;
  dutyTitle: string;
  assignedNames: string;
  notes: string;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type PropertyItemCategory =
  | 'spiritual_book'
  | 'mezmur_instrument'
  | 'liturgical_vestment'
  | 'electronics_media'
  | 'other';

export type PropertyLoanStatus = 'borrowed' | 'returned' | 'lost';

export interface PropertyItem {
  id: string;
  itemCode: string;
  name: string;
  category: PropertyItemCategory;
  totalQuantity: number;
  availableQuantity: number;
  location: string;
  notes: string;
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface PropertyLoan {
  id: string;
  loanCode: string;
  itemId: string;
  itemName: string;
  category: PropertyItemCategory;
  quantity: number;
  borrowerName: string;
  borrowerPhone: string;
  borrowerUid: string;
  borrowDate: string;
  dueDate: string;
  returnDate: string;
  status: PropertyLoanStatus;
  returnCondition: string;
  notes: string;
  recordedByName: string;
  recordedByUid: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type StudentDelegateStatus = 'active' | 'inactive';

export interface StudentDelegate {
  id: string; // equals studentUid (e.g. stu_251911223344)
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  titleAm: string;
  canTakeAttendance: boolean;
  canReviewExcuses: boolean;
  canSendClassAlerts: boolean;
  canLogClassReport: boolean;
  status: StudentDelegateStatus;
  assignedByUid: string;
  assignedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ClassSessionAttendanceFlag =
  | 'teacher_recorded'
  | 'delegate_recorded'
  | 'not_recorded';

export type ClassSessionLogStatus = 'submitted' | 'reviewed';

export interface ClassSessionLog {
  id: string;
  sessionDate: string; // YYYY-MM-DD
  dayType: TimetableDayType;
  classLevel: ClassLevelKey;
  teacherName: string;
  lessonTopic: string;
  attendanceFlag: ClassSessionAttendanceFlag;
  notes: string;
  delegateUid: string;
  delegateName: string;
  status: ClassSessionLogStatus;
  reviewedByUid: string;
  reviewedByName: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ContactMessageStatus = 'new' | 'read' | 'resolved';

export interface ContactMessage {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  adminNote: string;
  resolvedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type GalleryPhotoCategory = 'gubae' | 'mezmur' | 'education' | 'feast' | 'service';

export interface GalleryPhoto {
  id: string;
  titleAm: string;
  captionAm: string;
  category: GalleryPhotoCategory;
  imageUrl: string;
  takenDate: string;
  authorId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ParentStudentSummary {
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode: StudentStudyMode;
  department: OfficialDepartment | 'general';
  attendance: AttendanceRecord[];
  annualResults: StudentAnnualResult[];
  certificates: StudentCertificate[];
}

export type PaymentSubmissionChannel =
  | 'telebirr'
  | 'cbe_bank'
  | 'cbe_birr'
  | 'abyssinia_bank'
  | 'other';

export type PaymentSubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface StudentPaymentSubmission {
  id: string;
  academicYear: string;
  monthLabelAm: string;
  amountEtb: number;
  paymentChannel: PaymentSubmissionChannel;
  transactionId: string;
  txKey: string;
  screenshotDataUrl: string;
  studentNote: string;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: AgeGroup;
  status: PaymentSubmissionStatus;
  reviewedByUid: string;
  reviewedByName: string;
  reviewerNote: string;
  contributionId: string;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type PaymentTransactionLockStatus = 'pending' | 'approved';

export interface PaymentTransactionLock {
  id: string;
  txKey: string;
  submissionId: string;
  status: PaymentTransactionLockStatus;
  academicYear: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type StudentChatRoomType = 'group' | 'direct';

export interface StudentChatRoom {
  id: string; // grp_all_students | grp_class_{level} | grp_c_{ts}_{rand} | dm_{uidA}_{uidB}
  roomType: StudentChatRoomType;
  title: string;
  description: string;
  classScope: 'all' | ClassLevelKey;
  isOpenToClass: boolean;
  member1Uid: string; // For direct chat: smaller stu_ UID; '' for group
  member2Uid: string; // For direct chat: larger stu_ UID; '' for group
  participantUids: string[];
  participantNames: Record<string, string>;
  createdByUid: string;
  createdByName: string;
  lastMessageText: string;
  lastMessageSenderUid: string;
  lastMessageSenderName: string;
  lastMessageAtMs: number;
  messageCount: number;
  pinnedMessageId?: string;
  pinnedMessageText?: string;
  pinnedMessageSenderName?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface StudentChatMessage {
  id: string;
  roomId: string;
  roomType: StudentChatRoomType;
  senderUid: string;
  senderName: string;
  senderBaptismalName: string;
  senderClassLevel: ClassLevelKey;
  recipientUid: string; // For direct chat: peer stu_ UID; '' for group
  text: string;
  replyToId: string;
  replyToSenderName: string;
  replyToSnippet: string;
  forwardedFromName?: string;
  editedAtMs?: number;
  reactions?: Record<string, string[]>;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ResultVisibilityConfig {
  id: string;
  enabled: boolean;
  releasedAtMs: number;
  expiresAtMs: number;
  durationDays: number;
  requireCompleteOutOf100: boolean;
  note?: string;
  releasedByUid: string;
  releasedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ParentRelationship = 'father' | 'mother' | 'guardian' | 'other';
export type ParentAccountStatus = 'active' | 'suspended';

export interface ParentAccount {
  id: string; // 'par_' + phoneKey
  phoneKey: string;
  phone: string;
  username?: string;
  usernameLower?: string;
  accessCodeId?: string;
  passwordSalt: string;
  passwordHash: string;
  fullName: string;
  relationship: ParentRelationship;
  email?: string;
  notes?: string;
  linkedStudentUids: string[];
  status: ParentAccountStatus;
  lastLoginAtMs?: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ParentSession {
  uid: string;
  phoneKey: string;
  phone: string;
  username?: string;
  fullName: string;
  relationship: ParentRelationship;
  email?: string;
  linkedStudentUids: string[];
  status: ParentAccountStatus;
}

export type ParentCommentSenderRole = 'admin' | 'teacher';
export type ParentCommentCategory =
  | 'academic'
  | 'behavior'
  | 'attendance'
  | 'spiritual'
  | 'general';

export interface ParentComment {
  id: string;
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
  isReadByParent: boolean;
  parentReadAtMs: number;
  staffEmails: string[];
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface MonthlyDuesConfig {
  id: string;
  monthlyAmountEtb: number;
  dueDayOfMonth: number; // Ethiopian month day (1-30)
  reminderDaysBefore: number; // default 5
  note?: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface RegistrationPaymentConfig {
  id: string;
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
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface RegistrationTxLock {
  id: string;
  txKey: string;
  accountId: string;
  status: PaymentTransactionLockStatus;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ParentChildFullData {
  studentAccount: StudentAccount;
  attendance: AttendanceRecord[];
  absenceRequests: AbsenceRequest[];
  annualResults: StudentAnnualResult[];
  examSubmissions: ExamSubmission[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  certificates: StudentCertificate[];
  contributions: MemberContribution[];
  paymentSubmissions: StudentPaymentSubmission[];
  studentAlerts: StudentAlert[];
  studentNotifications: StudentNotification[];
  parentComments: ParentComment[];
}

export type AccessCodeRole = 'department' | 'teacher' | 'student' | 'parent';
export type AccessCodeStatus = 'active' | 'revoked' | 'exhausted';

export interface RegistrationAccessCode {
  id: string; // 'ac_' + 32-hex SHA-256 prefix of normalized code
  role: AccessCodeRole;
  department: OfficialDepartment | '';
  codeDisplay: string;
  codeHash: string;
  label: string;
  maxUses: number;
  usedCount: number;
  autoApprove: boolean;
  status: AccessCodeStatus;
  createdByUid: string;
  lastUsedByUid: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type DepartmentAccountStatus = 'approved' | 'suspended';

export interface DepartmentAccount {
  id: string; // 'dep_' + dept + '__' + usernameSlug
  department: OfficialDepartment;
  username: string;
  usernameLower: string;
  fullName: string;
  roleTitle: string;
  phone: string;
  virtualEmail: string;
  passwordSalt: string;
  passwordHash: string;
  accessCodeId: string;
  status: DepartmentAccountStatus;
  lastLoginAtMs?: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface DepartmentSession {
  uid: string;
  department: OfficialDepartment;
  username: string;
  fullName: string;
  roleTitle: string;
  phone: string;
  virtualEmail: string;
  status: DepartmentAccountStatus;
}

export interface UsernameIndexEntry {
  id: string; // 'un_' + sanitized usernameLower
  usernameLower: string;
  role: AccessCodeRole;
  department: OfficialDepartment | '';
  accountId: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}
