import {
  AbsenceReasonCategory,
  AccessCodeRole,
  AccessCodeStatus,
  AgeGroup,
  AnnualSubjectKey,
  AssignmentStatus,
  AssignmentSubmissionStatus,
  AssignmentTaskType,
  AttendanceRecord,
  AttendanceStatus,
  CertificateTargetLevel,
  CertificateType,
  ClassCurriculumSubject,
  ClassLevelKey,
  ClassRankEntry,
  ClassSessionAttendanceFlag,
  ConsecutiveAbsenceAlert,
  ContactMessageStatus,
  ContributionCategory,
  ContributionPaymentMethod,
  Department,
  DepartmentAccountStatus,
  DeptRecordStatus,
  DocumentCategory,
  EmailDeliveryStatus,
  EmailDispatchChannel,
  EmailDispatchTriggerType,
  EventType,
  ExamClassLevel,
  ExamQuestion,
  ExamStatus,
  ExamSubmissionStatus,
  ExpenseCategory,
  GalleryPhotoCategory,
  MarkSchemeComponent,
  MezmurCategory,
  NotificationPriority,
  NotificationSender,
  OfficialDepartment,
  ParentCommentCategory,
  ParentCommentSenderRole,
  ParentRelationship,
  PaymentSubmissionChannel,
  PropertyItemCategory,
  PropertyLoanStatus,
  RegistrationStatus,
  ResultVisibilityConfig,
  ServiceDutyRole,
  SpiritualQuestionCategory,
  StudentAccountStatus,
  StudentAlertType,
  StudentAnnualResult,
  StudentDelegateStatus,
  StudentDirectoryEntry,
  StudentGender,
  StudentRegistrationProfile,
  StudentStudyMode,
  SubjectComponentScoresMap,
  SubjectScoresMap,
  TeacherAccountStatus,
  TeacherGender,
  TeacherStatus,
  TeachingCategory,
  TeachingStatus,
  TimetableDayType,
} from '../types';
import {
  ALL_VALID_SUBJECT_KEYS,
  clampScore100,
  ClassLevelCurriculum,
  computeAnnualSummary,
  getSubjectsForClass,
  isValidSubjectKeyFormat,
  makeShortSubjectLabel,
  normalizeClassLevel,
  resolveSubjectKeyFromLabel,
} from '../data/educationCurriculum';
import { ALL_MEZMUR_CATEGORIES } from '../data/mezmurCategories';

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export function isValidSubjectKey(subject?: string): subject is AnnualSubjectKey {
  return Boolean(
    subject && (ALL_VALID_SUBJECT_KEYS.includes(subject) || isValidSubjectKeyFormat(subject))
  );
}

export const LIMITS = {
  teaching: {
    titleMin: 2,
    titleMax: 160,
    summaryMin: 5,
    summaryMax: 400,
    bodyMin: 10,
    bodyMax: 12000,
    authorMin: 2,
    authorMax: 100,
    dateMin: 4,
    dateMax: 32,
    minutesMin: 1,
    minutesMax: 180,
    mediaUrlMax: 500,
  },
  libraryDocument: {
    titleMin: 2,
    titleMax: 180,
    summaryMin: 5,
    summaryMax: 500,
    contentMin: 10,
    contentMax: 20000,
    authorMin: 2,
    authorMax: 120,
    yearMin: 2,
    yearMax: 32,
    pagesMin: 1,
    pagesMax: 500,
    sourceMax: 160,
    pdfUrlMax: 500,
  },
  mezmur: {
    titleMin: 2,
    titleMax: 160,
    seasonMin: 2,
    seasonMax: 100,
    lyricsMin: 10,
    lyricsMax: 8000,
    composerMin: 2,
    composerMax: 120,
    mediaUrlMax: 500,
    customCategoryMax: 80,
  },
  contact: {
    fullNameMin: 2,
    fullNameMax: 120,
    phoneMax: 30,
    emailMax: 160,
    subjectMin: 2,
    subjectMax: 160,
    messageMin: 5,
    messageMax: 2000,
    adminNoteMax: 600,
  },
  gallery: {
    titleMin: 2,
    titleMax: 140,
    captionMax: 400,
    imageUrlMax: 600,
    takenDateMax: 32,
  },
  event: {
    titleMin: 2,
    titleMax: 160,
    descMin: 5,
    descMax: 2000,
    dateMin: 4,
    dateMax: 40,
    timeMin: 2,
    timeMax: 80,
    locationMin: 2,
    locationMax: 160,
  },
  registration: {
    fullNameMin: 2,
    fullNameMax: 120,
    baptismalMax: 100,
    phoneMin: 7,
    phoneMax: 30,
    emailMax: 160,
    notesMax: 1000,
    rejectionReasonMax: 500,
    studentAgeMin: 4,
    studentAgeMax: 120,
  },
  admin: {
    emailMin: 5,
    emailMax: 160,
    nameMin: 2,
    nameMax: 120,
  },
  deptRecord: {
    typeMin: 2,
    typeMax: 60,
    titleMin: 2,
    titleMax: 160,
    detailsMin: 2,
    detailsMax: 4000,
    dateMin: 2,
    dateMax: 40,
    metricMax: 120,
    amountMin: 0,
    amountMax: 100000000,
    ownerMin: 2,
    ownerMax: 100,
  },
  exam: {
    titleMin: 2,
    titleMax: 160,
    yearMin: 4,
    yearMax: 32,
    instructionsMax: 1000,
    durationMin: 5,
    durationMax: 180,
    questionsMin: 1,
    questionsMax: 40,
    questionPromptMin: 2,
    questionPromptMax: 500,
    optionMax: 240,
  },
  examSubmission: {
    studentNameMin: 2,
    studentNameMax: 120,
    studentEmailMin: 5,
    studentEmailMax: 160,
    teacherNoteMax: 500,
  },
  studentResult: {
    yearMin: 4,
    yearMax: 32,
    studentNameMin: 2,
    studentNameMax: 120,
    baptismalMax: 100,
    emailMax: 160,
    remarksMax: 500,
  },
  certificate: {
    codeMin: 6,
    codeMax: 40,
    rankMax: 60,
    remarksMax: 600,
  },
  assignment: {
    titleMin: 2,
    titleMax: 160,
    descMin: 4,
    descMax: 3000,
    subjectMin: 2,
    subjectMax: 100,
    responseMax: 4000,
    feedbackMax: 1000,
  },
  contribution: {
    receiptMin: 6,
    receiptMax: 40,
    monthMin: 2,
    monthMax: 40,
    amountMax: 1000000,
    notesMax: 400,
  },
  paymentSubmission: {
    yearMin: 4,
    yearMax: 32,
    monthMin: 2,
    monthMax: 48,
    txMin: 4,
    txMax: 64,
    amountMax: 1000000,
    noteMax: 300,
    reviewerNoteMax: 400,
    screenshotMaxLen: 160000,
  },
  expense: {
    voucherMin: 4,
    voucherMax: 40,
    titleMin: 2,
    titleMax: 160,
    amountMax: 1000000,
    notesMax: 400,
  },
  spiritualQuestion: {
    titleMin: 4,
    titleMax: 180,
    bodyMin: 8,
    bodyMax: 2000,
    answerMax: 4000,
  },
  teacher: {
    nameMin: 2,
    nameMax: 120,
    baptismalMax: 100,
    phoneMax: 30,
    specMax: 160,
    educationMax: 120,
    churchMax: 160,
    addressMax: 160,
    noteMax: 600,
    ageMin: 15,
    ageMax: 100,
  },
} as const;

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidIdString(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && ID_PATTERN.test(id);
}

export function sanitizeHttpsMediaUrl(raw?: string, maxLength = 500): string {
  const cleaned = sanitizeText(raw || '', maxLength);
  if (!cleaned) return '';
  if (!cleaned.startsWith('https://')) {
    throw new Error('የድምጽ ወይም የቪዲዮ አገናኝ (URL) በ https:// መጀመር አለበት።');
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') {
      throw new Error('የድምጽ ወይም የቪዲዮ አገናኝ (URL) በ https:// መጀመር አለበት።');
    }
    return cleaned;
  } catch {
    throw new Error('እባክዎ ትክክለኛ የ https:// አገናኝ (URL) ያስገቡ።');
  }
}

export type ParsedVideoEmbed =
  | { kind: 'youtube'; embedUrl: string; externalUrl: string }
  | { kind: 'direct_video'; src: string }
  | { kind: 'external'; url: string };

export function parseSafeVideoEmbed(raw?: string): ParsedVideoEmbed | null {
  const cleaned = sanitizeText(raw || '', 600);
  if (!cleaned || !cleaned.startsWith('https://')) return null;
  try {
    const url = new URL(cleaned);
    if (url.protocol !== 'https:') return null;
    const host = url.hostname.toLowerCase();
    let ytId = '';
    if (host === 'youtu.be') {
      ytId = url.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com' ||
      host === 'www.youtube-nocookie.com'
    ) {
      if (url.pathname.startsWith('/embed/')) {
        ytId = url.pathname.split('/')[2] || '';
      } else if (url.pathname.startsWith('/shorts/')) {
        ytId = url.pathname.split('/')[2] || '';
      } else {
        ytId = url.searchParams.get('v') || '';
      }
    }
    if (ytId && /^[a-zA-Z0-9_-]{6,20}$/.test(ytId)) {
      return {
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
        externalUrl: cleaned,
      };
    }
    const lowerPath = url.pathname.toLowerCase();
    if (
      lowerPath.endsWith('.mp4') ||
      lowerPath.endsWith('.webm') ||
      lowerPath.endsWith('.m4v') ||
      lowerPath.endsWith('.mov')
    ) {
      return { kind: 'direct_video', src: cleaned };
    }
    return { kind: 'external', url: cleaned };
  } catch {
    return null;
  }
}


export function validateTeachingPayload(input: {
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
}) {
  const titleAm = sanitizeText(input.titleAm, LIMITS.teaching.titleMax);
  const titleEn = sanitizeText(input.titleEn, LIMITS.teaching.titleMax);
  const summaryAm = sanitizeText(input.summaryAm, LIMITS.teaching.summaryMax);
  const summaryEn = sanitizeText(input.summaryEn, LIMITS.teaching.summaryMax);
  const bodyAm = sanitizeText(input.bodyAm, LIMITS.teaching.bodyMax);
  const bodyEn = sanitizeText(input.bodyEn, LIMITS.teaching.bodyMax);
  const authorName = sanitizeText(input.authorName, LIMITS.teaching.authorMax);
  const publishedDate = sanitizeText(input.publishedDate, LIMITS.teaching.dateMax);
  const audioUrl = sanitizeHttpsMediaUrl(input.audioUrl, LIMITS.teaching.mediaUrlMax);
  const videoUrl = sanitizeHttpsMediaUrl(input.videoUrl, LIMITS.teaching.mediaUrlMax);
  const classLevel: ExamClassLevel = input.classLevel || 'all';
  const subject: AnnualSubjectKey | undefined = isValidSubjectKey(input.subject)
    ? input.subject
    : undefined;
  const rawOrder = Number(input.lessonOrder);
  const lessonOrder =
    Number.isFinite(rawOrder) && rawOrder >= 1
      ? Math.min(999, Math.max(1, Math.round(rawOrder)))
      : 1;
  const status: TeachingStatus = input.status === 'draft' ? 'draft' : 'published';
  const rawLinkedDocId = sanitizeText(input.linkedDocumentId || '', 128);
  const linkedDocumentId =
    rawLinkedDocId && isValidIdString(rawLinkedDocId) ? rawLinkedDocId : '';
  const rawLinkedExamId = sanitizeText(input.linkedExamId || '', 128);
  const linkedExamId =
    rawLinkedExamId && isValidIdString(rawLinkedExamId) ? rawLinkedExamId : '';
  const readingMinutes = Math.min(
    LIMITS.teaching.minutesMax,
    Math.max(LIMITS.teaching.minutesMin, Math.round(Number(input.readingMinutes) || 5))
  );

  if (titleAm.length < LIMITS.teaching.titleMin || titleEn.length < LIMITS.teaching.titleMin) {
    throw new Error('Title must be at least 2 characters in both Amharic and English.');
  }
  if (summaryAm.length < LIMITS.teaching.summaryMin || summaryEn.length < LIMITS.teaching.summaryMin) {
    throw new Error('Summary must be at least 5 characters in both Amharic and English.');
  }
  if (bodyAm.length < LIMITS.teaching.bodyMin || bodyEn.length < LIMITS.teaching.bodyMin) {
    throw new Error('Content body must be at least 10 characters in both Amharic and English.');
  }
  if (authorName.length < LIMITS.teaching.authorMin) {
    throw new Error('Author name must be at least 2 characters.');
  }
  if (publishedDate.length < LIMITS.teaching.dateMin) {
    throw new Error('Published date is required.');
  }

  return {
    titleAm,
    titleEn,
    summaryAm,
    summaryEn,
    bodyAm,
    bodyEn,
    category: input.category,
    classLevel,
    ...(subject ? { subject } : {}),
    lessonOrder,
    status,
    linkedDocumentId,
    linkedExamId,
    authorName,
    readingMinutes,
    publishedDate,
    featured: Boolean(input.featured),
    audioUrl,
    videoUrl,
  };
}

export function validateMezmurPayload(input: {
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
}) {
  const titleAm = sanitizeText(input.titleAm, LIMITS.mezmur.titleMax);
  const titleEn = sanitizeText(input.titleEn, LIMITS.mezmur.titleMax);
  const seasonAm = sanitizeText(input.seasonAm, LIMITS.mezmur.seasonMax);
  const seasonEn = sanitizeText(input.seasonEn, LIMITS.mezmur.seasonMax);
  const customCategoryAm = sanitizeText(
    input.customCategoryAm || '',
    LIMITS.mezmur.customCategoryMax
  );
  const lyricsAm = sanitizeText(input.lyricsAm, LIMITS.mezmur.lyricsMax);
  const lyricsEn = sanitizeText(input.lyricsEn, LIMITS.mezmur.lyricsMax);
  const composerAm = sanitizeText(input.composerAm, LIMITS.mezmur.composerMax);
  const composerEn = sanitizeText(input.composerEn, LIMITS.mezmur.composerMax);
  const audioUrl = sanitizeHttpsMediaUrl(input.audioUrl, LIMITS.mezmur.mediaUrlMax);
  const videoUrl = sanitizeHttpsMediaUrl(input.videoUrl, LIMITS.mezmur.mediaUrlMax);

  if (!ALL_MEZMUR_CATEGORIES.includes(input.category)) {
    throw new Error('Invalid mezmur category.');
  }
  if (input.category === 'custom' && customCategoryAm.length < 2) {
    throw new Error('Custom mezmur category label must be at least 2 characters.');
  }
  if (titleAm.length < LIMITS.mezmur.titleMin || titleEn.length < LIMITS.mezmur.titleMin) {
    throw new Error('Mezmur title must be at least 2 characters in both languages.');
  }
  if (seasonAm.length < LIMITS.mezmur.seasonMin || seasonEn.length < LIMITS.mezmur.seasonMin) {
    throw new Error('Liturgical season must be at least 2 characters in both languages.');
  }
  if (lyricsAm.length < LIMITS.mezmur.lyricsMin || lyricsEn.length < LIMITS.mezmur.lyricsMin) {
    throw new Error('Lyrics must be at least 10 characters in both languages.');
  }
  if (composerAm.length < LIMITS.mezmur.composerMin || composerEn.length < LIMITS.mezmur.composerMin) {
    throw new Error('Composer/source must be at least 2 characters in both languages.');
  }

  return {
    titleAm,
    titleEn,
    seasonAm,
    seasonEn,
    category: input.category,
    customCategoryAm: input.category === 'custom' ? customCategoryAm : '',
    lyricsAm,
    lyricsEn,
    composerAm,
    composerEn,
    audioUrl,
    videoUrl,
  };
}

export function validateEventPayload(input: {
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
}) {
  const titleAm = sanitizeText(input.titleAm, LIMITS.event.titleMax);
  const titleEn = sanitizeText(input.titleEn, LIMITS.event.titleMax);
  const descriptionAm = sanitizeText(input.descriptionAm, LIMITS.event.descMax);
  const descriptionEn = sanitizeText(input.descriptionEn, LIMITS.event.descMax);
  const eventDate = sanitizeText(input.eventDate, LIMITS.event.dateMax);
  const timeLabelAm = sanitizeText(input.timeLabelAm, LIMITS.event.timeMax);
  const timeLabelEn = sanitizeText(input.timeLabelEn, LIMITS.event.timeMax);
  const locationAm = sanitizeText(input.locationAm, LIMITS.event.locationMax);
  const locationEn = sanitizeText(input.locationEn, LIMITS.event.locationMax);

  if (titleAm.length < LIMITS.event.titleMin || titleEn.length < LIMITS.event.titleMin) {
    throw new Error('Event title must be at least 2 characters in both languages.');
  }
  if (descriptionAm.length < LIMITS.event.descMin || descriptionEn.length < LIMITS.event.descMin) {
    throw new Error('Description must be at least 5 characters in both languages.');
  }
  if (eventDate.length < LIMITS.event.dateMin) {
    throw new Error('Event date is required.');
  }
  if (timeLabelAm.length < LIMITS.event.timeMin || timeLabelEn.length < LIMITS.event.timeMin) {
    throw new Error('Time label is required in both languages.');
  }
  if (locationAm.length < LIMITS.event.locationMin || locationEn.length < LIMITS.event.locationMin) {
    throw new Error('Location is required in both languages.');
  }

  return {
    titleAm,
    titleEn,
    descriptionAm,
    descriptionEn,
    eventDate,
    timeLabelAm,
    timeLabelEn,
    locationAm,
    locationEn,
    eventType: input.eventType,
    isHighlighted: Boolean(input.isHighlighted),
  };
}

export function validateRegistrationPayload(input: {
  fullName: string;
  baptismalName: string;
  phone: string;
  email: string;
  ageGroup: AgeGroup;
  department: Department;
  notes: string;
  status?: RegistrationStatus;
}) {
  const fullName = sanitizeText(input.fullName, LIMITS.registration.fullNameMax);
  const baptismalName = sanitizeText(input.baptismalName, LIMITS.registration.baptismalMax);
  const phone = sanitizeText(input.phone, LIMITS.registration.phoneMax);
  const email = sanitizeText(input.email, LIMITS.registration.emailMax);
  const notes = sanitizeText(input.notes, LIMITS.registration.notesMax);

  if (fullName.length < LIMITS.registration.fullNameMin) {
    throw new Error('Full name must be at least 2 characters.');
  }
  if (phone.length < LIMITS.registration.phoneMin) {
    throw new Error('Phone number must be at least 7 characters.');
  }

  return {
    fullName,
    baptismalName,
    phone,
    email,
    ageGroup: input.ageGroup,
    department: input.department,
    notes,
    status: input.status ?? 'pending',
  };
}

export function validateDeptRecordPayload(input: {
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
}) {
  const recordType = sanitizeText(input.recordType, LIMITS.deptRecord.typeMax);
  const titleAm = sanitizeText(input.titleAm, LIMITS.deptRecord.titleMax);
  const titleEn = sanitizeText(input.titleEn, LIMITS.deptRecord.titleMax);
  const detailsAm = sanitizeText(input.detailsAm, LIMITS.deptRecord.detailsMax);
  const detailsEn = sanitizeText(input.detailsEn, LIMITS.deptRecord.detailsMax);
  const dateLabel = sanitizeText(input.dateLabel, LIMITS.deptRecord.dateMax);
  const metricLabel = sanitizeText(input.metricLabel, LIMITS.deptRecord.metricMax);
  const ownerName = sanitizeText(input.ownerName, LIMITS.deptRecord.ownerMax);
  const rawAmount = Number(input.amount);
  const amount = Number.isFinite(rawAmount)
    ? Math.min(LIMITS.deptRecord.amountMax, Math.max(LIMITS.deptRecord.amountMin, rawAmount))
    : 0;

  if (recordType.length < LIMITS.deptRecord.typeMin) {
    throw new Error('Record category is required.');
  }
  if (titleAm.length < LIMITS.deptRecord.titleMin || titleEn.length < LIMITS.deptRecord.titleMin) {
    throw new Error('Title must be at least 2 characters in both Amharic and English.');
  }
  if (detailsAm.length < LIMITS.deptRecord.detailsMin || detailsEn.length < LIMITS.deptRecord.detailsMin) {
    throw new Error('Details must be at least 2 characters in both Amharic and English.');
  }
  if (dateLabel.length < LIMITS.deptRecord.dateMin) {
    throw new Error('Date or period label is required.');
  }
  if (ownerName.length < LIMITS.deptRecord.ownerMin) {
    throw new Error('Responsible lead name is required.');
  }

  const authorizedEmails = Array.from(
    new Set(
      input.authorizedEmails
        .map((e) => sanitizeText(e, LIMITS.admin.emailMax))
        .filter((e) => e.length >= 3)
    )
  ).slice(0, 10);

  if (authorizedEmails.length === 0) {
    throw new Error('At least one authorized email is required on the record.');
  }

  return {
    department: input.department,
    recordType,
    titleAm,
    titleEn,
    detailsAm,
    detailsEn,
    status: input.status,
    dateLabel,
    metricLabel,
    amount,
    ownerName,
    authorizedEmails,
  };
}

export function validateExamPayload(input: {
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
}) {
  const title = sanitizeText(input.title, LIMITS.exam.titleMax);
  const academicYear = sanitizeText(input.academicYear, LIMITS.exam.yearMax);
  const instructions = sanitizeText(input.instructions, LIMITS.exam.instructionsMax);
  const durationMinutes = Math.min(
    LIMITS.exam.durationMax,
    Math.max(LIMITS.exam.durationMin, Math.round(Number(input.durationMinutes) || 30))
  );
  const rawScheduled = sanitizeText(input.scheduledStartAt || '', 40);
  let scheduledStartAt = '';
  if (rawScheduled) {
    const parsed = Date.parse(rawScheduled);
    if (!Number.isFinite(parsed)) {
      throw new Error('ትክክለኛ የፈተና መጀመሪያ ቀን እና ሰዓት ያስገቡ።');
    }
    scheduledStartAt = new Date(parsed).toISOString();
  }

  if (title.length < LIMITS.exam.titleMin) {
    throw new Error('የፈተናው ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (academicYear.length < LIMITS.exam.yearMin) {
    throw new Error('የትምህርት ዘመን (ለምሳሌ 2019 ዓ.ም.) ያስፈልጋል።');
  }
  if (!isValidSubjectKey(input.subject)) {
    throw new Error('ትክክለኛ የትምህርት ዓይነት ይምረጡ።');
  }

  const cleanQuestions: ExamQuestion[] = (input.questions || [])
    .slice(0, LIMITS.exam.questionsMax)
    .map((q, idx) => {
      const prompt = sanitizeText(q.prompt, LIMITS.exam.questionPromptMax);
      const options = (q.options || [])
        .map((opt) => sanitizeText(opt, LIMITS.exam.optionMax))
        .filter((opt) => opt.length >= 1)
        .slice(0, 5);
      if (prompt.length < LIMITS.exam.questionPromptMin) {
        throw new Error(`ጥያቄ #${idx + 1} ጽሑፍ አልተሞላም።`);
      }
      if (options.length < 2) {
        throw new Error(`ጥያቄ #${idx + 1} ቢያንስ 2 ምርጫዎች ሊኖሩት ይገባል።`);
      }
      const correctIndex = Math.min(
        options.length - 1,
        Math.max(0, Math.round(Number(q.correctIndex) || 0))
      );
      const points = Math.min(100, Math.max(1, Math.round(Number(q.points) || 1)));
      const qId = isValidIdString(q.id || '') ? q.id : `q_${idx + 1}`;
      return {
        id: qId,
        prompt,
        options,
        correctIndex,
        points,
      };
    });

  if (cleanQuestions.length < LIMITS.exam.questionsMin) {
    throw new Error('ፈተናው ቢያንስ 1 ጥያቄ ሊኖረው ይገባል።');
  }

  const totalPoints = cleanQuestions.reduce((sum, q) => sum + q.points, 0);

  const staffEmails = Array.from(
    new Set(
      input.staffEmails
        .map((e) => sanitizeText(e, LIMITS.admin.emailMax))
        .filter((e) => e.length >= 3)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የክፍሉ መምህር ኢሜይል ያስፈልጋል።');
  }

  return {
    title,
    academicYear,
    subject: input.subject,
    classLevel: input.classLevel,
    durationMinutes,
    scheduledStartAt,
    status: input.status,
    instructions,
    questions: cleanQuestions,
    totalPoints,
    staffEmails,
  };
}

export function validateExamSubmissionPayload(input: {
  examId: string;
  examTitle: string;
  academicYear: string;
  subject: AnnualSubjectKey;
  classLevel: ExamClassLevel;
  studentName: string;
  studentEmail: string;
  answers: number[];
  rawScore: number;
  totalPoints: number;
  scoreOutOf100: number;
  status: ExamSubmissionStatus;
  teacherNote: string;
  staffEmails: string[];
}) {
  if (!isValidIdString(input.examId)) {
    throw new Error('Invalid exam reference.');
  }
  const examTitle = sanitizeText(input.examTitle, LIMITS.exam.titleMax);
  const academicYear = sanitizeText(input.academicYear, LIMITS.exam.yearMax);
  const studentName = sanitizeText(input.studentName, LIMITS.examSubmission.studentNameMax);
  const studentEmail = sanitizeText(input.studentEmail, LIMITS.examSubmission.studentEmailMax);
  const teacherNote = sanitizeText(input.teacherNote, LIMITS.examSubmission.teacherNoteMax);

  if (studentName.length < LIMITS.examSubmission.studentNameMin) {
    throw new Error('የተማሪ ስም ያስፈልጋል።');
  }
  if (studentEmail.length < LIMITS.examSubmission.studentEmailMin) {
    throw new Error('የተማሪ ስልክ ቁጥር ወይም መለያ ያስፈልጋል።');
  }

  const cleanAnswers = (input.answers || [])
    .slice(0, LIMITS.exam.questionsMax)
    .map((a) => Math.max(-1, Math.min(4, Math.round(Number(a)))));

  const totalPoints = Math.max(1, Math.min(4000, Math.round(Number(input.totalPoints) || 1)));
  const rawScore = Math.max(0, Math.min(totalPoints, Math.round(Number(input.rawScore) || 0)));
  const scoreOutOf100 = clampScore100(input.scoreOutOf100);

  const staffEmails = Array.from(
    new Set(
      input.staffEmails
        .map((e) => sanitizeText(e, LIMITS.admin.emailMax))
        .filter((e) => e.length >= 3)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('At least one department staff email is required.');
  }

  return {
    examId: input.examId,
    examTitle,
    academicYear,
    subject: input.subject,
    classLevel: input.classLevel,
    studentName,
    studentEmail,
    answers: cleanAnswers,
    rawScore,
    totalPoints,
    scoreOutOf100,
    status: input.status,
    teacherNote,
    staffEmails,
  };
}

export function validateStudentResultPayload(input: {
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
}) {
  const academicYear = sanitizeText(input.academicYear, LIMITS.studentResult.yearMax);
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentEmail = sanitizeText(input.studentEmail, LIMITS.studentResult.emailMax).toLowerCase();
  const studentName = sanitizeText(input.studentName, LIMITS.studentResult.studentNameMax);
  const baptismalName = sanitizeText(input.baptismalName, LIMITS.studentResult.baptismalMax);
  const remarks = sanitizeText(input.remarks, LIMITS.studentResult.remarksMax);

  if (academicYear.length < LIMITS.studentResult.yearMin) {
    throw new Error('የትምህርት ዘመን (ለምሳሌ 2019 ዓ.ም.) ያስፈልጋል።');
  }
  if (studentName.length < LIMITS.studentResult.studentNameMin) {
    throw new Error('የተማሪው ሙሉ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (studentUid && !isValidIdString(studentUid)) {
    throw new Error('Invalid Student UID format.');
  }

  const classSubjects = getSubjectsForClass(input.classLevel);
  const scores: SubjectScoresMap = {};
  for (const subj of classSubjects) {
    scores[subj.key] = clampScore100(input.scores?.[subj.key] ?? 0);
  }
  for (const [key, raw] of Object.entries(input.scores || {})) {
    if (
      isValidSubjectKey(key) &&
      typeof raw === 'number' &&
      Number.isFinite(raw) &&
      scores[key] === undefined
    ) {
      scores[key] = clampScore100(raw);
    }
  }
  if (Object.keys(scores).length === 0) {
    throw new Error('ለዚህ ክፍል ገና የትምህርት ዓይነት ስላልተመደበ ውጤት መመዝገብ አይቻልም።');
  }

  const cleanComponentScores: SubjectComponentScoresMap = {};
  if (input.componentScores && typeof input.componentScores === 'object') {
    for (const [subjKey, compObj] of Object.entries(input.componentScores)) {
      if (!isValidSubjectKey(subjKey) || !compObj || typeof compObj !== 'object') {
        continue;
      }
      const nextCompMap: Record<string, number> = {};
      for (const [compId, rawVal] of Object.entries(compObj).slice(0, 10)) {
        if (!isValidIdString(compId)) continue;
        const num = Number(rawVal);
        if (!Number.isFinite(num)) continue;
        nextCompMap[compId] = Math.min(100, Math.max(0, Math.round(num * 10) / 10));
      }
      if (Object.keys(nextCompMap).length > 0 && Object.keys(cleanComponentScores).length < 20) {
        cleanComponentScores[subjKey as AnnualSubjectKey] = nextCompMap;
      }
    }
  }

  const summary = computeAnnualSummary(scores, input.classLevel);

  const staffEmails = Array.from(
    new Set(
      input.staffEmails
        .map((e) => sanitizeText(e, LIMITS.admin.emailMax))
        .filter((e) => e.length >= 3)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የክፍሉ መምህር ኢሜይል ያስፈልጋል።');
  }

  return {
    academicYear,
    studentUid,
    studentEmail,
    studentName,
    baptismalName,
    classLevel: input.classLevel,
    scores,
    ...(Object.keys(cleanComponentScores).length > 0
      ? { componentScores: cleanComponentScores }
      : {}),
    totalScore: summary.totalScore,
    averageOutOf100: summary.averageOutOf100,
    remarks,
    staffEmails,
  };
}

export function normalizePhoneToKey(raw: string): string {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `251${digits.slice(1)}`;
  }
  if (digits.length < 9 || digits.length > 15 || !/^[0-9]+$/.test(digits)) {
    throw new Error('እባክዎ ትክክለኛ የስልክ ቁጥር ያስገቡ (ለምሳሌ፡ 0912345678)።');
  }
  return digits;
}

export function generateRandomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashStudentPassword(
  salt: string,
  phoneKey: string,
  password: string
): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${phoneKey}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sanitizeStudentProfile(
  rawProfile?: Partial<StudentRegistrationProfile>
): StudentRegistrationProfile {
  const src = rawProfile ?? {};
  const photoDataUrl = typeof src.photoDataUrl === 'string' ? src.photoDataUrl.trim() : '';
  if (photoDataUrl && (!photoDataUrl.startsWith('data:image/') || photoDataUrl.length > 60000)) {
    throw new Error('የጉርድ ፎቶው መጠን ከተፈቀደው በላይ ነው። እባክዎ ሌላ ፎቶ ይምረጡ።');
  }

  const birthDayNum = src.birthDay ? Math.trunc(Number(src.birthDay)) : 0;
  const birthYearNum = src.birthYear ? Math.trunc(Number(src.birthYear)) : 0;

  const email = sanitizeText(src.email || '', 160).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ (ለምሳሌ፡ name@example.com) ወይም ባዶ ይተዉት።');
  }

  return {
    birthDay: Number.isFinite(birthDayNum) && birthDayNum >= 1 && birthDayNum <= 30 ? birthDayNum : 0,
    birthMonth: sanitizeText(src.birthMonth || '', 40),
    birthYear:
      Number.isFinite(birthYearNum) && birthYearNum >= 1900 && birthYearNum <= 2100
        ? birthYearNum
        : 0,
    photoDataUrl,

    email,
    subCity: sanitizeText(src.subCity || '', 100),
    woreda: sanitizeText(src.woreda || '', 100),
    neighborhood: sanitizeText(src.neighborhood || '', 120),
    emergencyName: sanitizeText(src.emergencyName || '', 120),
    emergencyRelation: sanitizeText(src.emergencyRelation || '', 80),
    emergencyPhone: sanitizeText(src.emergencyPhone || '', 30),

    fatherFullName: sanitizeText(src.fatherFullName || '', 120),
    fatherPhone: sanitizeText(src.fatherPhone || '', 30),
    fatherOccupation: sanitizeText(src.fatherOccupation || '', 100),
    motherFullName: sanitizeText(src.motherFullName || '', 120),
    motherPhone: sanitizeText(src.motherPhone || '', 30),
    motherOccupation: sanitizeText(src.motherOccupation || '', 100),

    confessorName: sanitizeText(src.confessorName || '', 120),
    confessorPhone: sanitizeText(src.confessorPhone || '', 30),
    baptismChurchName: sanitizeText(src.baptismChurchName || '', 120),
    spiritualRank: sanitizeText(src.spiritualRank || '', 80),
    previousSundaySchool: sanitizeText(src.previousSundaySchool || '', 160),
    hasTransferLetter: Boolean(src.hasTransferLetter),

    educationLevel: sanitizeText(src.educationLevel || '', 100),
    schoolName: sanitizeText(src.schoolName || '', 140),
    employmentStatus: sanitizeText(src.employmentStatus || '', 80),
    profession: sanitizeText(src.profession || '', 140),

    talents: sanitizeText(src.talents || '', 400),
    oathAccepted: Boolean(src.oathAccepted),
    oathSignature: sanitizeText(src.oathSignature || '', 120),
  };
}

export function sanitizeStudentStudyMode(raw?: unknown): StudentStudyMode {
  return raw === 'distance' ? 'distance' : 'regular';
}

export function validateStudentAccountPayload(input: {
  phone: string;
  password: string;
  username?: string;
  requireUsername?: boolean;
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  baptismalName: string;
  gender: StudentGender;
  age: number;
  ageGroup: AgeGroup;
  studyMode?: StudentStudyMode;
  department: OfficialDepartment | 'general';
  notes: string;
  profile: StudentRegistrationProfile;
}) {
  const phoneKey = normalizePhoneToKey(input.phone);
  const phone = sanitizeText(input.phone.trim() || phoneKey, 24);
  if (phone.length < 9) {
    throw new Error('የስልክ ቁጥሩ ቢያንስ 9 አኃዞች መሆን አለበት።');
  }
  if (!input.password || input.password.length < 4) {
    throw new Error('የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }

  let usernameFields: { username: string; usernameLower: string } | null = null;
  if (input.requireUsername || (typeof input.username === 'string' && input.username.trim().length > 0)) {
    usernameFields = validateAndNormalizeUsername(input.username || '');
  }

  const firstName = sanitizeText(input.firstName || '', 40);
  const fatherName = sanitizeText(input.fatherName || '', 40);
  const grandfatherName = sanitizeText(input.grandfatherName || '', 40);
  const fullName = sanitizeText(
    [firstName, fatherName, grandfatherName].filter(Boolean).join(' '),
    LIMITS.registration.fullNameMax
  );
  if (fullName.length < 2) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ ፪ ፊደላት) ያስገቡ።');
  }

  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.registration.baptismalMax);
  const notes = sanitizeText(input.notes, LIMITS.registration.notesMax);

  if (input.gender !== 'male' && input.gender !== 'female') {
    throw new Error('እባክዎ ጾታዎን (ወንድ / ሴት) ይምረጡ።');
  }

  const age = Math.trunc(Number(input.age));
  if (
    !Number.isFinite(age) ||
    age < LIMITS.registration.studentAgeMin ||
    age > LIMITS.registration.studentAgeMax
  ) {
    throw new Error(
      `እባክዎ ትክክለኛ ዕድሜዎን ያስገቡ (ከ${LIMITS.registration.studentAgeMin} እስከ ${LIMITS.registration.studentAgeMax} ዓመት)።`
    );
  }

  const profile = sanitizeStudentProfile(input.profile);
  if (!profile.oathAccepted) {
    throw new Error(
      'እባክዎ የሰንበት ትምህርት ቤቱን ሕግና ደንብ አክብረው ለመኖር የቃለ መሐላ/ስምምነት ሳጥኑን (✓) ያረጋግጡ።'
    );
  }
  if (profile.oathSignature.length < 2) {
    throw new Error('እባክዎ በስምምነቱ መጨረሻ ላይ ፊርማዎን (ሙሉ ስምዎን) ይጻፉ።');
  }

  return {
    phoneKey,
    phone,
    ...(usernameFields ?? {}),
    firstName,
    fatherName,
    grandfatherName,
    fullName,
    baptismalName,
    gender: input.gender,
    age,
    ageGroup: input.ageGroup,
    studyMode: sanitizeStudentStudyMode(input.studyMode),
    department: input.department,
    notes,
    profile,
  };
}

export function validateStudentSelfUpdatePayload(input: {
  notes: string;
  profile: StudentRegistrationProfile;
}) {
  const notes = sanitizeText(input.notes, LIMITS.registration.notesMax);
  const profile = sanitizeStudentProfile(input.profile);
  if (!profile.oathAccepted) {
    throw new Error('የቃለ መሐላ/ስምምነት ማረጋገጫ መኖር አለበት።');
  }
  if (profile.oathSignature.length < 2) {
    throw new Error('የተማሪ ፊርማ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  return { notes, profile };
}

export function validateStudentResubmitPayload(input: {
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
}) {
  const firstName = sanitizeText(input.firstName || '', 40);
  const fatherName = sanitizeText(input.fatherName || '', 40);
  const grandfatherName = sanitizeText(input.grandfatherName || '', 40);
  const fullName = sanitizeText(
    [firstName, fatherName, grandfatherName].filter(Boolean).join(' '),
    LIMITS.registration.fullNameMax
  );
  if (fullName.length < 2) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ ፪ ፊደላት) ያስገቡ።');
  }
  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.registration.baptismalMax);
  if (input.gender !== 'male' && input.gender !== 'female') {
    throw new Error('እባክዎ ጾታዎን (ወንድ / ሴት) ይምረጡ።');
  }
  const age = Math.trunc(Number(input.age));
  if (
    !Number.isFinite(age) ||
    age < LIMITS.registration.studentAgeMin ||
    age > LIMITS.registration.studentAgeMax
  ) {
    throw new Error(
      `እባክዎ ትክክለኛ ዕድሜዎን ያስገቡ (ከ${LIMITS.registration.studentAgeMin} እስከ ${LIMITS.registration.studentAgeMax} ዓመት)።`
    );
  }
  const notes = sanitizeText(input.notes, LIMITS.registration.notesMax);
  const profile = sanitizeStudentProfile(input.profile);
  if (!profile.oathAccepted || profile.oathSignature.length < 2) {
    throw new Error('እባክዎ ቃለ መሐላውን እና ፊርማዎን ያረጋግጡ።');
  }
  return {
    firstName,
    fatherName,
    grandfatherName,
    fullName,
    baptismalName,
    gender: input.gender,
    age,
    ageGroup: input.ageGroup,
    studyMode: sanitizeStudentStudyMode(input.studyMode),
    notes,
    profile,
  };
}

export function splitFullNameParts(raw: string): {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  fullName: string;
} {
  const words = raw.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const firstName = (words[0] || '').slice(0, 40);
  const fatherName = (words[1] || '').slice(0, 40);
  const grandfatherName = words.slice(2).join(' ').slice(0, 40);
  const fullName = [firstName, fatherName, grandfatherName].filter(Boolean).join(' ').slice(0, 120);
  return { firstName, fatherName, grandfatherName, fullName };
}

export function validateAdminStudentDossierUpdatePayload(input: {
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
}) {
  const firstName = sanitizeText(input.firstName || '', 40);
  const fatherName = sanitizeText(input.fatherName || '', 40);
  const grandfatherName = sanitizeText(input.grandfatherName || '', 40);
  const fullName = sanitizeText(
    [firstName, fatherName, grandfatherName].filter(Boolean).join(' '),
    LIMITS.registration.fullNameMax
  );
  if (fullName.length < 2) {
    throw new Error('እባክዎ የተማሪውን ሙሉ ስም (ቢያንስ ፪ ፊደላት) ያስገቡ።');
  }

  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.registration.baptismalMax);

  let gender: StudentGender | undefined;
  if (input.gender === 'male' || input.gender === 'female') {
    gender = input.gender;
  } else if (input.gender !== undefined && input.gender !== '') {
    throw new Error('እባክዎ ትክክለኛ ጾታ (ወንድ ወይም ሴት) ይምረጡ።');
  }

  let age: number | undefined;
  const rawAgeStr =
    input.age === undefined || input.age === null ? '' : String(input.age).trim();
  if (rawAgeStr !== '') {
    const parsedAge = Math.trunc(Number(rawAgeStr));
    if (
      !Number.isFinite(parsedAge) ||
      parsedAge < LIMITS.registration.studentAgeMin ||
      parsedAge > LIMITS.registration.studentAgeMax
    ) {
      throw new Error(
        `እባክዎ ትክክለኛ ዕድሜ ያስገቡ (ከ${LIMITS.registration.studentAgeMin} እስከ ${LIMITS.registration.studentAgeMax} ዓመት)።`
      );
    }
    age = parsedAge;
  }

  const notes = sanitizeText(input.notes || '', LIMITS.registration.notesMax);
  const rejectionReason =
    input.status === 'rejected'
      ? sanitizeText(input.rejectionReason || '', LIMITS.registration.rejectionReasonMax)
      : '';

  const fallbackSig = sanitizeText(input.profile.oathSignature || fullName, 120);
  const profile = sanitizeStudentProfile({
    ...input.profile,
    oathAccepted: input.profile.oathAccepted ?? true,
    oathSignature: fallbackSig.length >= 2 ? fallbackSig : fullName,
  });

  if (!profile.oathAccepted) {
    throw new Error('የማኅደር ስምምነት (ቃለ መሐላ) ማረጋገጫ መኖር አለበት።');
  }
  if (profile.oathSignature.length < 2) {
    throw new Error('የአባሉ ፊርማ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }

  return {
    firstName,
    fatherName,
    grandfatherName,
    fullName,
    baptismalName,
    gender,
    age,
    ageGroup: input.ageGroup,
    studyMode: sanitizeStudentStudyMode(input.studyMode),
    department: input.department,
    status: input.status,
    rejectionReason,
    notes,
    profile,
  };
}

export async function compressPortraitPhotoTo3x4(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('እባክዎ ትክክለኛ የምስል ፋይል (JPG / PNG) ብቻ ይምረጡ።');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ፎቶውን ማንበብ አልተቻለም።'));
      el.src = objectUrl;
    });

    const targetW = 180;
    const targetH = 240; // exact 3:4 portrait aspect ratio
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ፎቶውን ማዘጋጀት አልተቻለም።');
    }

    const srcRatio = img.width / img.height;
    const dstRatio = targetW / targetH;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (srcRatio > dstRatio) {
      sw = img.height * dstRatio;
      sx = (img.width - sw) / 2;
    } else if (srcRatio < dstRatio) {
      sh = img.width / dstRatio;
      sy = (img.height - sh) / 2;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    if (dataUrl.length > 55000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.5);
    }
    if (dataUrl.length > 55000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.35);
    }
    if (dataUrl.length > 60000) {
      throw new Error('የፎቶው መጠን በጣም ትልቅ ነው። እባክዎ አነስ ያለ ፎቶ ይምረጡ።');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function hashDepartmentPasscode(
  salt: string,
  dept: OfficialDepartment,
  passcode: string
): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${dept}:${passcode}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateDeptAccessRequestPayload(input: {
  uid: string;
  email: string;
  displayName: string;
  department: OfficialDepartment;
  note: string;
}) {
  const uid = sanitizeText(input.uid, 128);
  const email = sanitizeText(input.email, 160).toLowerCase();
  const displayName = sanitizeText(input.displayName, 120);
  const note = sanitizeText(input.note, 300);

  if (!isValidIdString(uid)) {
    throw new Error('Invalid user UID.');
  }
  if (email.length < 5) {
    throw new Error('Verified Google email is required.');
  }
  if (displayName.length < 2) {
    throw new Error('ሙሉ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }

  return {
    uid,
    email,
    displayName,
    department: input.department,
    note,
  };
}

export function validateStudentNotificationPayload(input: {
  title: string;
  message: string;
  senderDepartment: NotificationSender;
  senderName: string;
  targetClassLevel: ExamClassLevel;
  targetDepartment: 'all' | OfficialDepartment;
  priority: 'normal' | 'urgent';
  isActive: boolean;
}) {
  const title = sanitizeText(input.title, 160);
  const message = sanitizeText(input.message, 2000);
  const senderName = sanitizeText(input.senderName, 120);

  if (title.length < 2) {
    throw new Error('የመልእክቱ ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (message.length < 4) {
    throw new Error('የመልእክቱ ይዘት ቢያንስ 4 ፊደላት መሆን አለበት።');
  }
  if (senderName.length < 2) {
    throw new Error('የላኪ ስም መሞላት አለበት።');
  }

  return {
    title,
    message,
    senderDepartment: input.senderDepartment,
    senderName,
    targetClassLevel: input.targetClassLevel,
    targetDepartment: input.targetDepartment,
    priority: input.priority,
    isActive: Boolean(input.isActive),
  };
}

export function validateAttendancePayload(input: {
  department: OfficialDepartment;
  sessionDate: string;
  sessionTitle: string;
  studentUid: string;
  studentName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  status: 'present' | 'absent' | 'late' | 'excused';
  notes: string;
  staffEmails: string[];
}) {
  const sessionDate = sanitizeText(input.sessionDate, 10);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(sessionDate)) {
    throw new Error('የመርሐግብሩ ቀን በ YYYY-MM-DD ቅርጽ መሆን አለበት።');
  }
  const sessionMonth = sessionDate.slice(0, 7);
  const sessionTitle = sanitizeText(input.sessionTitle, 160);
  if (sessionTitle.length < 2) {
    throw new Error('የሳምንታዊ መርሐግብር ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  const studentUid = sanitizeText(input.studentUid, 128);
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (Student ID) ያስፈልጋል።');
  }
  const studentName = sanitizeText(input.studentName, 120);
  if (studentName.length < 2) {
    throw new Error('የተማሪ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  const baptismalName = sanitizeText(input.baptismalName, 100);
  const notes = sanitizeText(input.notes, 300);

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የክፍል አገልጋይ ኢሜይል ያስፈልጋል።');
  }

  return {
    department: input.department,
    sessionDate,
    sessionMonth,
    sessionTitle,
    studentUid,
    studentName,
    baptismalName,
    classLevel: input.classLevel,
    status: input.status,
    notes,
    staffEmails,
  };
}

export function validateStudentDirectoryPayload(input: {
  studentUid: string;
  fullName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  studyMode?: StudentStudyMode;
  department: OfficialDepartment | 'general';
  status: StudentAccountStatus;
}) {
  const studentUid = sanitizeText(input.studentUid, 128);
  if (!isValidIdString(studentUid)) {
    throw new Error('Valid student ID is required.');
  }
  const fullName = sanitizeText(input.fullName, 120);
  const baptismalName = sanitizeText(input.baptismalName, 100);
  if (fullName.length < 2) {
    throw new Error('Student full name must be at least 2 characters.');
  }
  return {
    studentUid,
    fullName,
    baptismalName,
    classLevel: input.classLevel,
    studyMode: sanitizeStudentStudyMode(input.studyMode),
    department: input.department,
    status: input.status,
  };
}

export function validateStudentAlertPayload(input: {
  studentUid: string;
  alertType: StudentAlertType;
  title: string;
  message: string;
  priority: NotificationPriority;
  senderDepartment: NotificationSender;
  senderName: string;
  relatedId?: string;
  isRead?: boolean;
}) {
  const studentUid = sanitizeText(input.studentUid, 128);
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (Student UID) ያስፈልጋል።');
  }
  const title = sanitizeText(input.title, 160);
  const message = sanitizeText(input.message, 2000);
  const senderName = sanitizeText(input.senderName, 120);
  const relatedId = sanitizeText(input.relatedId || '', 128);

  if (title.length < 2) {
    throw new Error('የማሳሰቢያው ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (message.length < 4) {
    throw new Error('የማሳሰቢያው መልእክት ቢያንስ 4 ፊደላት መሆን አለበት።');
  }
  if (senderName.length < 2) {
    throw new Error('የላኪ ስም መሞላት አለበት።');
  }

  return {
    studentUid,
    alertType: input.alertType,
    title,
    message,
    priority: input.priority,
    senderDepartment: input.senderDepartment,
    senderName,
    relatedId,
    isRead: Boolean(input.isRead),
  };
}

export function validateEmailDispatchPayload(input: {
  triggerType: EmailDispatchTriggerType;
  recipientUid: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  channel: EmailDispatchChannel;
  deliveryStatus: EmailDeliveryStatus;
  providerMessage: string;
}) {
  const recipientUid = sanitizeText(input.recipientUid, 128);
  if (!isValidIdString(recipientUid)) {
    throw new Error('ትክክለኛ የተቀባይ መለያ (UID) ያስፈልጋል።');
  }
  const recipientName = sanitizeText(input.recipientName, 120);
  const recipientEmail = sanitizeText(input.recipientEmail, 160).toLowerCase();
  const subject = sanitizeText(input.subject, 200);
  const body = sanitizeText(input.body, 4000);
  const providerMessage = sanitizeText(input.providerMessage, 400);

  if (recipientName.length < 2) {
    throw new Error('የተቀባይ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (subject.length < 2) {
    throw new Error('የኢሜይሉ ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (body.length < 4) {
    throw new Error('የኢሜይሉ ይዘት ቢያንስ 4 ፊደላት መሆን አለበት።');
  }

  return {
    triggerType: input.triggerType,
    recipientUid,
    recipientName,
    recipientEmail,
    subject,
    body,
    channel: input.channel,
    deliveryStatus: input.deliveryStatus,
    providerMessage,
  };
}

export function validateLibraryDocumentPayload(input: {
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
}) {
  const titleAm = sanitizeText(input.titleAm, LIMITS.libraryDocument.titleMax);
  const titleEn = sanitizeText(input.titleEn || input.titleAm, LIMITS.libraryDocument.titleMax);
  const summaryAm = sanitizeText(input.summaryAm, LIMITS.libraryDocument.summaryMax);
  const summaryEn = sanitizeText(
    input.summaryEn || input.summaryAm,
    LIMITS.libraryDocument.summaryMax
  );
  const contentAm = sanitizeText(input.contentAm, LIMITS.libraryDocument.contentMax);
  const authorName = sanitizeText(input.authorName, LIMITS.libraryDocument.authorMax);
  const publishedYear = sanitizeText(input.publishedYear, LIMITS.libraryDocument.yearMax);
  const sourceLabel = sanitizeText(input.sourceLabel || '', LIMITS.libraryDocument.sourceMax);
  const rawPdfUrl = sanitizeText(input.pdfUrl || '', LIMITS.libraryDocument.pdfUrlMax);

  if (rawPdfUrl && !rawPdfUrl.startsWith('https://')) {
    throw new Error('የPDF አድራሻ (URL) በ https:// መጀመር አለበት።');
  }
  if (titleAm.length < LIMITS.libraryDocument.titleMin) {
    throw new Error('የሰነዱ ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (summaryAm.length < LIMITS.libraryDocument.summaryMin) {
    throw new Error('የሰነዱ ማጠቃለያ ቢያንስ 5 ፊደላት መሆን አለበት።');
  }
  if (contentAm.length < LIMITS.libraryDocument.contentMin) {
    throw new Error('የሰነዱ ሙሉ ጽሑፍ ቢያንስ 10 ፊደላት መሆን አለበት።');
  }
  if (authorName.length < LIMITS.libraryDocument.authorMin) {
    throw new Error('የአዘጋጁ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (publishedYear.length < LIMITS.libraryDocument.yearMin) {
    throw new Error('የታተመበት ዘመን መሞላት አለበት።');
  }

  const pageCount = Math.min(
    LIMITS.libraryDocument.pagesMax,
    Math.max(LIMITS.libraryDocument.pagesMin, Math.round(Number(input.pageCount) || 1))
  );

  return {
    titleAm,
    titleEn,
    summaryAm,
    summaryEn,
    contentAm,
    category: input.category,
    classLevel: input.classLevel || 'all',
    authorName,
    publishedYear,
    pageCount,
    sourceLabel,
    ...(rawPdfUrl ? { pdfUrl: rawPdfUrl } : {}),
  };
}

export function validateCertificatePayload(input: {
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
}) {
  const certificateCode = sanitizeText(input.certificateCode, LIMITS.certificate.codeMax);
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentName = sanitizeText(input.studentName, 120);
  const baptismalName = sanitizeText(input.baptismalName, 100);
  const academicYear = sanitizeText(input.academicYear, 32);
  const rankLabel = sanitizeText(input.rankLabel, LIMITS.certificate.rankMax);
  const remarks = sanitizeText(input.remarks, LIMITS.certificate.remarksMax);
  const issuedByName = sanitizeText(input.issuedByName, 120);
  const issuedDate = sanitizeText(input.issuedDate, 32);
  const averageScore = clampScore100(input.averageScore);

  if (certificateCode.length < LIMITS.certificate.codeMin) {
    throw new Error('የሰርተፊኬት መለያ ኮድ ቢያንስ 6 ፊደላት/ቁጥሮች መሆን አለበት።');
  }
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (Student UID) ያስፈልጋል።');
  }
  if (studentName.length < 2) {
    throw new Error('የተማሪው ሙሉ ስም መሞላት አለበት።');
  }
  if (academicYear.length < 2) {
    throw new Error('የትምህርት ዘመን መሞላት አለበት።');
  }
  if (issuedByName.length < 2) {
    throw new Error('የአጽዳቂ/ሰጪ አካል ስም መሞላት አለበት።');
  }
  if (issuedDate.length < 4) {
    throw new Error('የተሰጠበት ቀን መሞላት አለበት።');
  }

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የክፍሉ መምህር ኢሜይል ያስፈልጋል።');
  }

  return {
    certificateCode,
    studentUid,
    studentName,
    baptismalName,
    academicYear,
    fromClassLevel: input.fromClassLevel,
    toClassLevel: input.toClassLevel,
    certType: input.certType,
    averageScore,
    rankLabel,
    remarks,
    issuedByName,
    issuedDate,
    staffEmails,
  };
}

export function validateAssignmentPayload(input: {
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
}) {
  const titleAm = sanitizeText(input.titleAm, LIMITS.assignment.titleMax);
  const titleEn = sanitizeText(input.titleEn || input.titleAm, LIMITS.assignment.titleMax);
  const descriptionAm = sanitizeText(input.descriptionAm, LIMITS.assignment.descMax);
  const subjectLabel = sanitizeText(input.subjectLabel, LIMITS.assignment.subjectMax);
  const dueDate = sanitizeText(input.dueDate, 32);
  const authorName = sanitizeText(input.authorName, 120);
  const maxScore = Math.min(100, Math.max(1, Math.round(Number(input.maxScore) || 20)));

  if (titleAm.length < LIMITS.assignment.titleMin) {
    throw new Error('የተግባር/ፈተናው ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  if (descriptionAm.length < LIMITS.assignment.descMin) {
    throw new Error('የመመሪያው ዝርዝር ቢያንስ 4 ፊደላት መሆን አለበት።');
  }
  if (subjectLabel.length < LIMITS.assignment.subjectMin) {
    throw new Error('የትምህርቱ ስም መሞላት አለበት።');
  }
  if (dueDate.length < 4) {
    throw new Error('የመጨረሻ ቀን (Due Date) መሞላት አለበት።');
  }
  if (authorName.length < 2) {
    throw new Error('የመምህር ስም መሞላት አለበት።');
  }

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የክፍሉ መምህር ኢሜይል ያስፈልጋል።');
  }

  return {
    titleAm,
    titleEn,
    descriptionAm,
    taskType: input.taskType,
    classLevel: input.classLevel,
    subjectLabel,
    dueDate,
    maxScore,
    status: input.status,
    authorName,
    staffEmails,
  };
}

export function validateAssignmentSubmissionPayload(input: {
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
}) {
  const assignmentId = sanitizeText(input.assignmentId, 128);
  const assignmentTitle = sanitizeText(input.assignmentTitle, 160);
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentName = sanitizeText(input.studentName, 120);
  const baptismalName = sanitizeText(input.baptismalName, 100);
  const responseText = sanitizeText(input.responseText, LIMITS.assignment.responseMax);
  const teacherFeedback = sanitizeText(input.teacherFeedback, LIMITS.assignment.feedbackMax);
  const gradedByUid = sanitizeText(input.gradedByUid, 128);
  const gradedByName = sanitizeText(input.gradedByName, 120);
  const maxScore = Math.min(100, Math.max(1, Math.round(Number(input.maxScore) || 20)));
  const score = Math.min(maxScore, Math.max(0, Math.round(Number(input.score) || 0)));

  if (!isValidIdString(assignmentId)) {
    throw new Error('ትክክለኛ የሥራ መለያ (Assignment ID) ያስፈልጋል።');
  }
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (Student UID) ያስፈልጋል።');
  }
  if (assignmentTitle.length < 2 || studentName.length < 2) {
    throw new Error('የሥራው ርዕስ እና የተማሪ ስም መሞላት አለበት።');
  }

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  return {
    assignmentId,
    assignmentTitle,
    taskType: input.taskType,
    studentUid,
    studentName,
    baptismalName,
    classLevel: input.classLevel,
    responseText,
    score,
    maxScore,
    status: input.status,
    teacherFeedback,
    gradedByUid,
    gradedByName,
    staffEmails,
  };
}

export function validateContributionPayload(input: {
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
}) {
  const receiptNumber = sanitizeText(input.receiptNumber, LIMITS.contribution.receiptMax);
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentName = sanitizeText(input.studentName, 120);
  const baptismalName = sanitizeText(input.baptismalName, 100);
  const monthLabel = sanitizeText(input.monthLabel, LIMITS.contribution.monthMax);
  const paidDate = sanitizeText(input.paidDate, 32);
  const notes = sanitizeText(input.notes, LIMITS.contribution.notesMax);
  const recordedByName = sanitizeText(input.recordedByName, 120);
  const amountEtb = Math.round(Number(input.amountEtb) * 100) / 100;

  if (receiptNumber.length < LIMITS.contribution.receiptMin) {
    throw new Error('የደረሰኝ ቁጥር ቢያንስ 6 ፊደላት/ቁጥሮች መሆን አለበት።');
  }
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የአባል መለያ (Student UID) ይምረጡ።');
  }
  if (studentName.length < 2) {
    throw new Error('የከፋይ ስም መሞላት አለበት።');
  }
  if (monthLabel.length < LIMITS.contribution.monthMin) {
    throw new Error('የመዋጮ ወር/ምክንያት መግለጫ መሞላት አለበት።');
  }
  if (!Number.isFinite(amountEtb) || amountEtb <= 0 || amountEtb > LIMITS.contribution.amountMax) {
    throw new Error('የብር መጠን ከ 0 በላይ መሆን አለበት።');
  }
  if (paidDate.length < 4) {
    throw new Error('የክፍያ ቀን መሞላት አለበት።');
  }
  if (recordedByName.length < 2) {
    throw new Error('የተቀባይ (ገንዘብ ያዥ) ስም መሞላት አለበት።');
  }

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የፋይናንስ አስተዳዳሪ ኢሜይል ያስፈልጋል።');
  }

  return {
    receiptNumber,
    studentUid,
    studentName,
    baptismalName,
    classLevel: input.classLevel,
    category: input.category,
    monthLabel,
    amountEtb,
    paymentMethod: input.paymentMethod,
    paidDate,
    notes,
    recordedByName,
    staffEmails,
  };
}

export function validateExpensePayload(input: {
  voucherNumber: string;
  title: string;
  category: ExpenseCategory;
  amountEtb: number;
  paymentMethod: ContributionPaymentMethod;
  expenseDate: string;
  notes: string;
  recordedByName: string;
  staffEmails: string[];
}) {
  const voucherNumber = sanitizeText(input.voucherNumber, LIMITS.expense.voucherMax);
  const title = sanitizeText(input.title, LIMITS.expense.titleMax);
  const expenseDate = sanitizeText(input.expenseDate, 32);
  const notes = sanitizeText(input.notes, LIMITS.expense.notesMax);
  const recordedByName = sanitizeText(input.recordedByName, 120);
  const amountEtb = Math.round(Number(input.amountEtb) * 100) / 100;

  if (voucherNumber.length < LIMITS.expense.voucherMin) {
    throw new Error('የወጪ ሰነድ ቁጥር ቢያንስ 4 ፊደላት/ቁጥሮች መሆን አለበት።');
  }
  if (title.length < LIMITS.expense.titleMin) {
    throw new Error('የወጪው ምክንያት / ርዕስ መሞላት አለበት።');
  }
  if (!Number.isFinite(amountEtb) || amountEtb <= 0 || amountEtb > LIMITS.expense.amountMax) {
    throw new Error('የወጪው መጠን ከ 0 በላይ መሆን አለበት።');
  }
  if (expenseDate.length < 4) {
    throw new Error('የወጪው ቀን መሞላት አለበት።');
  }
  if (recordedByName.length < 2) {
    throw new Error('የመዝጋቢው ስም መሞላት አለበት።');
  }

  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);

  if (staffEmails.length === 0) {
    throw new Error('ቢያንስ አንድ የፋይናንስ አስተዳዳሪ ኢሜይል ያስፈልጋል።');
  }

  return {
    voucherNumber,
    title,
    category: input.category,
    amountEtb,
    paymentMethod: input.paymentMethod,
    expenseDate,
    notes,
    recordedByName,
    staffEmails,
  };
}

export function validateSpiritualQuestionPayload(input: {
  studentUid: string;
  studentName: string;
  classLevel: AgeGroup;
  category: SpiritualQuestionCategory;
  questionTitle: string;
  questionBody: string;
  isAnonymous: boolean;
}) {
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentName = sanitizeText(input.studentName, 120);
  const questionTitle = sanitizeText(input.questionTitle, LIMITS.spiritualQuestion.titleMax);
  const questionBody = sanitizeText(input.questionBody, LIMITS.spiritualQuestion.bodyMax);

  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (UID) ያስፈልጋል።');
  }
  if (studentName.length < 2) {
    throw new Error('የተማሪ ስም መሞላት አለበት።');
  }
  if (questionTitle.length < LIMITS.spiritualQuestion.titleMin) {
    throw new Error('የጥያቄው ርዕስ ቢያንስ 4 ፊደላት መሆን አለበት።');
  }
  if (questionBody.length < LIMITS.spiritualQuestion.bodyMin) {
    throw new Error('የጥያቄው ዝርዝር ቢያንስ 8 ፊደላት መሆን አለበት።');
  }

  return {
    studentUid,
    studentName,
    classLevel: input.classLevel,
    category: input.category,
    questionTitle,
    questionBody,
    isAnonymous: Boolean(input.isAnonymous),
  };
}

export function suggestClassLevelFromAge(ageNum: number): AgeGroup {
  if (!Number.isFinite(ageNum) || ageNum <= 11) return 'kedamay';
  if (ageNum <= 16) return 'kaelay';
  if (ageNum <= 22) return 'salsay';
  return 'rabay';
}

export const CLASS_LEVEL_AGE_RULES: Record<
  ClassLevelKey,
  { labelAm: string; minAge: number; maxAge: number; ageRangeAm: string }
> = {
  kedamay: { labelAm: 'ቀዳማይ ክፍል', minAge: 4, maxAge: 11, ageRangeAm: '4–11 ዓመት' },
  kaelay: { labelAm: 'ካዕላይ ክፍል', minAge: 12, maxAge: 16, ageRangeAm: '12–16 ዓመት' },
  salsay: { labelAm: 'ሳልሳይ ክፍል', minAge: 17, maxAge: 22, ageRangeAm: '17–22 ዓመት' },
  rabay: { labelAm: 'ራዕባይ ክፍል', minAge: 23, maxAge: 120, ageRangeAm: '23+ ዓመት' },
};

export interface StudentClassEligibilityResult {
  ageValid: boolean;
  isEligible: boolean;
  ageNum: number;
  normalizedSelected: ClassLevelKey;
  recommendedClass: ClassLevelKey;
  selectedLabelAm: string;
  recommendedLabelAm: string;
  ageRangeAm: string;
  messageAm: string;
}

export function evaluateStudentClassEligibility(
  ageInput: number | undefined | null,
  selectedClass: AgeGroup | ClassLevelKey | undefined | null
): StudentClassEligibilityResult {
  const normalizedSelected = normalizeClassLevel(selectedClass || 'kedamay');
  const ageNum = typeof ageInput === 'number' && Number.isFinite(ageInput) ? Math.round(ageInput) : 0;
  const ageValid = ageNum >= 4 && ageNum <= 120;
  const recommendedClass = normalizeClassLevel(
    ageValid ? suggestClassLevelFromAge(ageNum) : normalizedSelected
  );
  const selectedRule = CLASS_LEVEL_AGE_RULES[normalizedSelected];
  const recommendedRule = CLASS_LEVEL_AGE_RULES[recommendedClass];
  const isEligible =
    ageValid && ageNum >= selectedRule.minAge && ageNum <= selectedRule.maxAge;

  let messageAm = '';
  if (!ageValid) {
    messageAm = `ዕድሜ አልተሞላም (${selectedRule.labelAm}: ${selectedRule.ageRangeAm} ይጠይቃል)።`;
  } else if (isEligible) {
    messageAm = `ዕድሜው (${ageNum} ዓመት) ለ${selectedRule.labelAm} (${selectedRule.ageRangeAm}) ብቁ ነው።`;
  } else {
    messageAm = `ዕድሜው (${ageNum} ዓመት) ለ${selectedRule.labelAm} (${selectedRule.ageRangeAm}) አይመጥንም፤ የሚመከረው ${recommendedRule.labelAm} (${recommendedRule.ageRangeAm}) ነው።`;
  }

  return {
    ageValid,
    isEligible,
    ageNum,
    normalizedSelected,
    recommendedClass,
    selectedLabelAm: selectedRule.labelAm,
    recommendedLabelAm: recommendedRule.labelAm,
    ageRangeAm: selectedRule.ageRangeAm,
    messageAm,
  };
}

export function formatFirestoreUserError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return fallback;

  let extracted = raw.trim();
  let operationType = '';
  let path = '';
  let hasSignedInUser = false;
  if (extracted.startsWith('{')) {
    try {
      const parsed = JSON.parse(extracted) as {
        error?: unknown;
        operationType?: unknown;
        path?: unknown;
        authInfo?: { email?: unknown; userId?: unknown };
      };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        extracted = parsed.error.trim();
      }
      if (typeof parsed.operationType === 'string') {
        operationType = parsed.operationType;
      }
      if (typeof parsed.path === 'string') {
        path = parsed.path;
      }
      if (parsed.authInfo && (parsed.authInfo.email || parsed.authInfo.userId)) {
        hasSignedInUser = true;
      }
    } catch {
      // Not valid JSON; continue with raw string
    }
  }

  const lower = extracted.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission denied')
  ) {
    if (path.startsWith('studentDirectory/')) {
      return 'ተማሪው ተመዝግቧል ነገር ግን ወደ የጋራ መዝገብ (Directory) ማስገባት አልተቻለም። እባክዎ በአስተዳዳሪ መለያዎ መግባትዎን ያረጋግጡ።';
    }
    if ((operationType === 'create' || operationType === 'write') && path.startsWith('studentAccounts/')) {
      if (hasSignedInUser && fallback.includes('ተማሪውን መመዝገብ')) {
        return 'ምዝገባውን ማጽደቅ እና ማስቀመጥ አልተቻለም፦ የአስተዳዳሪ መለያ ፈቃድ (Admin Permission) ወይም የገቡት መረጃዎች ትክክለኛነት አልተረጋገጠም። እባክዎ ገጹን አድሰው በዋና አስተዳዳሪ መለያ እንደገና ይሞክሩ።';
      }
      return 'ምዝገባውን መላክ አልተቻለም፦ የገቡት መረጃዎች ትክክለኛ መሆናቸውን (ሙሉ ስም፣ ስልክ ቁጥር፣ የይለፍ ቃል፣ ጾታ፣ ዕድሜ እና ስምምነት) ያረጋግጡ። ስልክ ቁጥሩ ቀድሞ ተመዝግቦ ከሆነ በመግቢያ በኩል ይግቡ።';
    }
    return 'የመረጃ ቋት ፈቃድ ስህተት ተከስቷል፦ እባክዎ የገባው መረጃ ትክክለኛ መሆኑን ያረጋግጡ ወይም በአስተዳዳሪ መለያ ገብተው እንደገና ይሞክሩ።';
  }
  if (
    lower.includes('offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return 'ከመረጃ ቋቱ (Internet/Server) ጋር መገናኘት አልተቻለም። እባክዎ ኢንተርኔትዎን አረጋግጠው እንደገና ይሞክሩ።';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return 'የመረጃ ቋቱ ዕለታዊ ገደብ (Quota) ላይ ደርሷል። እባክዎ ጥቂት ቆይተው ይሞክሩ።';
  }
  if (lower.includes('already-exists')) {
    return 'ይህ ስልክ ቁጥር አስቀድሞ ተመዝግቧል። እባክዎ «ተማሪ ነኝ — ግባ» በሚለው ይግቡ።';
  }

  return extracted || fallback;
}

const VALID_CLASS_LEVEL_KEYS: readonly ClassLevelKey[] = [
  'kedamay',
  'kaelay',
  'salsay',
  'rabay',
];

export function sanitizeTeacherClasses(raw: ClassLevelKey[]): ClassLevelKey[] {
  const unique = Array.from(
    new Set(
      (Array.isArray(raw) ? raw : []).filter((c): c is ClassLevelKey =>
        VALID_CLASS_LEVEL_KEYS.includes(c)
      )
    )
  ).slice(0, 4);
  return unique.length > 0 ? unique : ['kedamay'];
}

export function sanitizeTeacherSubjects(raw: AnnualSubjectKey[]): AnnualSubjectKey[] {
  return Array.from(
    new Set(
      (Array.isArray(raw) ? raw : []).filter((s): s is AnnualSubjectKey =>
        isValidSubjectKey(s)
      )
    )
  ).slice(0, 30);
}

export function validateTeacherPayload(input: {
  uid: string;
  email: string;
  displayName: string;
  baptismalName?: string;
  phone?: string;
  specialization?: string;
  assignedClasses: ClassLevelKey[];
  assignedSubjects?: AnnualSubjectKey[];
  status?: TeacherStatus;
}) {
  const uid = sanitizeText(input.uid, 128);
  const email = sanitizeText(input.email, LIMITS.admin.emailMax).toLowerCase();
  const displayName = sanitizeText(input.displayName, LIMITS.teacher.nameMax);
  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.teacher.baptismalMax);
  const phone = sanitizeText(input.phone || '', LIMITS.teacher.phoneMax);
  const specialization = sanitizeText(input.specialization || '', LIMITS.teacher.specMax);

  if (!isValidIdString(uid)) {
    throw new Error('ትክክለኛ የመምህር መለያ (Google UID) ያስፈልጋል።');
  }
  if (email.length < 5 || !email.includes('@')) {
    throw new Error('ትክክለኛ የመምህር Google ኢሜይል አድራሻ ያስፈልጋል።');
  }
  if (displayName.length < LIMITS.teacher.nameMin) {
    throw new Error('የመምህር ሙሉ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }

  return {
    uid,
    email,
    displayName,
    baptismalName,
    phone,
    specialization,
    assignedClasses: sanitizeTeacherClasses(input.assignedClasses),
    assignedSubjects: sanitizeTeacherSubjects(input.assignedSubjects || []),
    status: (input.status === 'inactive' ? 'inactive' : 'active') as TeacherStatus,
  };
}

export function validateTeacherAccessRequestPayload(input: {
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
  const uid = sanitizeText(input.uid, 128);
  const email = sanitizeText(input.email, LIMITS.admin.emailMax).toLowerCase();
  const displayName = sanitizeText(input.displayName, LIMITS.teacher.nameMax);
  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.teacher.baptismalMax);
  const phone = sanitizeText(input.phone || '', LIMITS.teacher.phoneMax);
  const specialization = sanitizeText(input.specialization || '', LIMITS.teacher.specMax);
  const note = sanitizeText(input.note || '', LIMITS.teacher.noteMax);

  if (!isValidIdString(uid)) {
    throw new Error('ትክክለኛ የGoogle መለያ (UID) ያስፈልጋል።');
  }
  if (email.length < 5 || !email.includes('@')) {
    throw new Error('የተረጋገጠ የGoogle ኢሜይል አድራሻ ያስፈልጋል።');
  }
  if (displayName.length < LIMITS.teacher.nameMin) {
    throw new Error('ሙሉ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }

  return {
    uid,
    email,
    displayName,
    baptismalName,
    phone,
    specialization,
    assignedClasses: sanitizeTeacherClasses(input.assignedClasses),
    assignedSubjects: sanitizeTeacherSubjects(input.assignedSubjects || []),
    note,
  };
}

export async function hashTeacherPassword(
  salt: string,
  phoneKey: string,
  password: string
): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`dtkm-teacher-v1:${salt}:${phoneKey}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateTeacherAccountPayload(input: {
  phone: string;
  password: string;
  username?: string;
  requireUsername?: boolean;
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
}) {
  const phoneKey = normalizePhoneToKey(input.phone);
  const phone = sanitizeText(input.phone.trim() || phoneKey, 24);
  if (phone.length < 9) {
    throw new Error('የስልክ ቁጥሩ ቢያንስ 9 አኃዞች መሆን አለበት።');
  }
  if (!input.password || input.password.trim().length < 4) {
    throw new Error('የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }

  let usernameFields: { username: string; usernameLower: string } | null = null;
  if (input.requireUsername || (typeof input.username === 'string' && input.username.trim().length > 0)) {
    usernameFields = validateAndNormalizeUsername(input.username || '');
  }

  const firstName = sanitizeText(input.firstName || '', 40);
  const fatherName = sanitizeText(input.fatherName || '', 40);
  const grandfatherName = sanitizeText(input.grandfatherName || '', 40);
  const fullName = sanitizeText(
    [firstName, fatherName, grandfatherName].filter(Boolean).join(' '),
    LIMITS.teacher.nameMax
  );
  if (fullName.length < LIMITS.teacher.nameMin) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ ፪ ፊደላት) ያስገቡ።');
  }

  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.teacher.baptismalMax);
  if (input.gender !== 'male' && input.gender !== 'female') {
    throw new Error('እባክዎ ጾታዎን (ወንድ / ሴት) ይምረጡ።');
  }

  const age = Math.trunc(Number(input.age));
  if (!Number.isFinite(age) || age < LIMITS.teacher.ageMin || age > LIMITS.teacher.ageMax) {
    throw new Error(
      `እባክዎ ትክክለኛ ዕድሜዎን ያስገቡ (ከ${LIMITS.teacher.ageMin} እስከ ${LIMITS.teacher.ageMax} ዓመት)።`
    );
  }

  const educationLevel = sanitizeText(input.educationLevel || '', LIMITS.teacher.educationMax);
  const specialization = sanitizeText(input.specialization || '', LIMITS.teacher.specMax);
  if (specialization.length < 2) {
    throw new Error('እባክዎ የሚያገለግሉበትን የትምህርት ወይም የአገልግሎት መስክ ይግለጹ።');
  }

  const rawExp = Math.trunc(Number(input.experienceYears || 0));
  const experienceYears = Number.isFinite(rawExp) ? Math.min(80, Math.max(0, rawExp)) : 0;
  const previousServiceChurch = sanitizeText(
    input.previousServiceChurch || '',
    LIMITS.teacher.churchMax
  );
  const email = sanitizeText(input.email || '', LIMITS.admin.emailMax).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ ወይም ባዶ ይተዉት።');
  }
  const address = sanitizeText(input.address || '', LIMITS.teacher.addressMax);
  const notes = sanitizeText(input.notes || '', LIMITS.teacher.noteMax);

  return {
    phoneKey,
    phone,
    ...(usernameFields ?? {}),
    firstName,
    fatherName,
    grandfatherName,
    fullName,
    baptismalName,
    gender: input.gender,
    age,
    educationLevel,
    specialization,
    experienceYears,
    previousServiceChurch,
    email,
    address,
    assignedClasses: sanitizeTeacherClasses(input.assignedClasses),
    assignedSubjects: sanitizeTeacherSubjects(input.assignedSubjects || []),
    notes,
  };
}

export function validateTeacherAccountResubmitPayload(input: {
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
}) {
  const validated = validateTeacherAccountPayload({
    phone: '0911111111',
    password: 'valid_placeholder',
    ...input,
  });
  return {
    firstName: validated.firstName,
    fatherName: validated.fatherName,
    grandfatherName: validated.grandfatherName,
    fullName: validated.fullName,
    baptismalName: validated.baptismalName,
    gender: validated.gender,
    age: validated.age,
    educationLevel: validated.educationLevel,
    specialization: validated.specialization,
    experienceYears: validated.experienceYears,
    previousServiceChurch: validated.previousServiceChurch,
    email: validated.email,
    address: validated.address,
    assignedClasses: validated.assignedClasses,
    assignedSubjects: validated.assignedSubjects,
    notes: validated.notes,
  };
}

export function validateTeacherAccountSelfUpdatePayload(input: {
  baptismalName: string;
  educationLevel: string;
  specialization: string;
  experienceYears: number;
  previousServiceChurch: string;
  email?: string;
  address?: string;
  notes: string;
}) {
  const baptismalName = sanitizeText(input.baptismalName || '', LIMITS.teacher.baptismalMax);
  const educationLevel = sanitizeText(input.educationLevel || '', LIMITS.teacher.educationMax);
  const specialization = sanitizeText(input.specialization || '', LIMITS.teacher.specMax);
  if (specialization.length < 2) {
    throw new Error('የአገልግሎት / የትምህርት መስክ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  const rawExp = Math.trunc(Number(input.experienceYears || 0));
  const experienceYears = Number.isFinite(rawExp) ? Math.min(80, Math.max(0, rawExp)) : 0;
  const previousServiceChurch = sanitizeText(
    input.previousServiceChurch || '',
    LIMITS.teacher.churchMax
  );
  const email = sanitizeText(input.email || '', LIMITS.admin.emailMax).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ ወይም ባዶ ይተዉት።');
  }
  const address = sanitizeText(input.address || '', LIMITS.teacher.addressMax);
  const notes = sanitizeText(input.notes || '', LIMITS.teacher.noteMax);

  return {
    baptismalName,
    educationLevel,
    specialization,
    experienceYears,
    previousServiceChurch,
    email,
    address,
    notes,
  };
}

export function validateAdminTeacherAccountUpdatePayload(input: {
  status: TeacherAccountStatus;
  assignedClasses: ClassLevelKey[];
  assignedSubjects: AnnualSubjectKey[];
  specialization: string;
  notes: string;
  rejectionReason?: string;
}) {
  const validStatuses: TeacherAccountStatus[] = ['pending', 'approved', 'rejected', 'inactive'];
  const status: TeacherAccountStatus = validStatuses.includes(input.status)
    ? input.status
    : 'pending';
  return {
    status,
    assignedClasses: sanitizeTeacherClasses(input.assignedClasses),
    assignedSubjects: sanitizeTeacherSubjects(input.assignedSubjects || []),
    specialization: sanitizeText(input.specialization || '', LIMITS.teacher.specMax),
    notes: sanitizeText(input.notes || '', LIMITS.teacher.noteMax),
    rejectionReason:
      status === 'rejected'
        ? sanitizeText(input.rejectionReason || '', LIMITS.registration.rejectionReasonMax)
        : '',
  };
}

export function validatePinResetRequestPayload(input: {
  accountRole: 'student' | 'teacher';
  phone: string;
  requesterName: string;
  note?: string;
}) {
  if (input.accountRole !== 'student' && input.accountRole !== 'teacher') {
    throw new Error('እባክዎ የተጠቃሚውን ሚና (ተማሪ ወይም መምህር) ይምረጡ።');
  }
  const phoneKey = normalizePhoneToKey(input.phone);
  const phone = sanitizeText(input.phone.trim() || phoneKey, 24);
  if (phone.length < 9) {
    throw new Error('ትክክለኛ የስልክ ቁጥር (ቢያንስ 9 አኃዞች) ያስገቡ።');
  }
  const requesterName = sanitizeText(input.requesterName || '', 120);
  if (requesterName.length < 2) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const note = sanitizeText(input.note || '', 400);
  return {
    accountRole: input.accountRole,
    phoneKey,
    phone,
    requesterName,
    note,
  };
}

export function validateClassTimetablePayload(input: {
  classLevel: ClassLevelKey;
  dayType: TimetableDayType;
  startTime: string;
  endTime: string;
  subjectLabel: string;
  teacherName?: string;
  roomLabel?: string;
  notes?: string;
}) {
  const validClasses: ClassLevelKey[] = ['kedamay', 'kaelay', 'salsay', 'rabay'];
  if (!validClasses.includes(input.classLevel)) {
    throw new Error('እባክዎ ትክክለኛ የትምህርት ክፍል (ቀዳማይ–ራብዓይ) ይምረጡ።');
  }
  const validDayTypes: TimetableDayType[] = ['saturday', 'sunday', 'distance_sunday'];
  if (!validDayTypes.includes(input.dayType)) {
    throw new Error('እባክዎ የመርሐ ግብሩን ቀን (ቅዳሜ / እሑድ / በ15 ቀን እሑድ) ይምረጡ።');
  }
  const startTime = sanitizeText(input.startTime || '', 32);
  const endTime = sanitizeText(input.endTime || '', 32);
  if (startTime.length < 2 || endTime.length < 2) {
    throw new Error('እባክዎ የመጀመሪያና የመጨረሻ ሰዓት በትክክል ያስገቡ።');
  }
  const subjectLabel = sanitizeText(input.subjectLabel || '', 140);
  if (subjectLabel.length < 2) {
    throw new Error('እባክዎ የትምህርቱን ስም (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const teacherName = sanitizeText(input.teacherName || '', 120);
  const roomLabel = sanitizeText(input.roomLabel || '', 80);
  const notes = sanitizeText(input.notes || '', 300);
  return {
    classLevel: input.classLevel,
    dayType: input.dayType,
    startTime,
    endTime,
    subjectLabel,
    teacherName,
    roomLabel,
    notes,
  };
}

export function computeConsecutiveAbsences(
  records: AttendanceRecord[],
  students: StudentDirectoryEntry[],
  options?: {
    minStreak?: number;
    classFilter?: ClassLevelKey;
    requireDirectoryMatch?: boolean;
  }
): ConsecutiveAbsenceAlert[] {
  const minStreak = options?.minStreak ?? 2;
  const studentByUid = new Map<string, StudentDirectoryEntry>();
  for (const s of students) {
    if (s.status === 'approved') {
      studentByUid.set(s.studentUid || s.id, s);
    }
  }

  const byStudent = new Map<string, AttendanceRecord[]>();
  for (const rec of records) {
    if (options?.classFilter && normalizeClassLevel(rec.classLevel) !== options.classFilter) {
      continue;
    }
    const list = byStudent.get(rec.studentUid) || [];
    list.push(rec);
    byStudent.set(rec.studentUid, list);
  }

  const alerts: ConsecutiveAbsenceAlert[] = [];
  for (const [studentUid, recs] of byStudent.entries()) {
    const dir = studentByUid.get(studentUid);
    if ((students.length > 0 || options?.requireDirectoryMatch) && !dir) {
      // Only raise alerts for currently approved students when directory is supplied
      continue;
    }
    const sorted = [...recs].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
    let consecutiveAbsences = 0;
    let totalAbsences = 0;
    let lastAbsentDate = '';

    for (const r of sorted) {
      if (r.status === 'absent') {
        totalAbsences += 1;
        if (!lastAbsentDate) lastAbsentDate = r.sessionDate;
      }
    }

    for (const r of sorted) {
      if (r.status === 'absent') {
        consecutiveAbsences += 1;
      } else {
        break;
      }
    }

    if (consecutiveAbsences >= minStreak) {
      const firstRec = sorted[0];
      alerts.push({
        studentUid,
        studentName: dir?.fullName || firstRec.studentName,
        baptismalName: dir?.baptismalName || firstRec.baptismalName || '',
        classLevel: normalizeClassLevel(dir?.classLevel || firstRec.classLevel),
        studyMode: dir?.studyMode === 'distance' ? 'distance' : 'regular',
        consecutiveAbsences,
        totalAbsences,
        totalSessions: sorted.length,
        lastAbsentDate: lastAbsentDate || firstRec.sessionDate,
        lastSessionDate: firstRec.sessionDate,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (b.consecutiveAbsences !== a.consecutiveAbsences) {
      return b.consecutiveAbsences - a.consecutiveAbsences;
    }
    return b.lastAbsentDate.localeCompare(a.lastAbsentDate);
  });
}

export function validateAbsenceRequestPayload(input: {
  studentUid: string;
  studentName: string;
  baptismalName?: string;
  classLevel: AgeGroup;
  studyMode?: StudentStudyMode;
  absenceDate: string;
  dayType: TimetableDayType;
  reasonCategory: AbsenceReasonCategory;
  reasonText: string;
}) {
  const studentUid = sanitizeText(input.studentUid || '', 128);
  if (!/^stu_[0-9]{9,15}$/.test(studentUid)) {
    throw new Error('የፈቃድ ጥያቄ ለመላክ በጸደቀ የተማሪ መለያ መግባት ያስፈልጋል።');
  }
  const studentName = sanitizeText(input.studentName || '', 120);
  if (studentName.length < 2) {
    throw new Error('የተማሪው ሙሉ ስም መሞላት አለበት።');
  }
  const baptismalName = sanitizeText(input.baptismalName || '', 100);
  const classLevel = normalizeClassLevel(input.classLevel);
  const studyMode: StudentStudyMode = input.studyMode === 'distance' ? 'distance' : 'regular';
  const absenceDate = sanitizeText(input.absenceDate || '', 16);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(absenceDate)) {
    throw new Error('እባክዎ ትክክለኛ የመቅረት ቀን (YYYY-MM-DD) ይምረጡ።');
  }
  const validDayTypes: TimetableDayType[] = ['saturday', 'sunday', 'distance_sunday'];
  if (!validDayTypes.includes(input.dayType)) {
    throw new Error('እባክዎ የትምህርቱን ቀን (ቅዳሜ / እሑድ / የርቀት እሑድ) ይምረጡ።');
  }
  const validReasons: AbsenceReasonCategory[] = [
    'illness',
    'family',
    'school_exam',
    'travel',
    'other',
  ];
  if (!validReasons.includes(input.reasonCategory)) {
    throw new Error('እባክዎ የፈቃድ ምክንያት ምድብ ይምረጡ።');
  }
  const reasonText = sanitizeText(input.reasonText || '', 600);
  if (reasonText.length < 4) {
    throw new Error('እባክዎ የመቅረት ምክንያቱን በግልጽ (ቢያንስ 4 ፊደላት) ያብራሩ።');
  }
  return {
    studentUid,
    studentName,
    baptismalName,
    classLevel,
    studyMode,
    absenceDate,
    dayType: input.dayType,
    reasonCategory: input.reasonCategory,
    reasonText,
  };
}

export function computeClassRankMarksheet(
  results: StudentAnnualResult[],
  students: StudentDirectoryEntry[],
  options: {
    classLevel: ClassLevelKey;
    academicYear: string;
    studyModeFilter?: 'all' | StudentStudyMode;
  }
): ClassRankEntry[] {
  const dirMap = new Map<string, StudentDirectoryEntry>();
  for (const s of students) {
    dirMap.set(s.studentUid || s.id, s);
  }

  const targetClass = normalizeClassLevel(options.classLevel);
  const filtered = results.filter((r) => {
    if (normalizeClassLevel(r.classLevel) !== targetClass) return false;
    if (r.academicYear !== options.academicYear) return false;
    const dir = dirMap.get(r.studentUid);
    const mode: StudentStudyMode = dir?.studyMode === 'distance' ? 'distance' : 'regular';
    if (options.studyModeFilter && options.studyModeFilter !== 'all' && mode !== options.studyModeFilter) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (b.averageOutOf100 !== a.averageOutOf100) {
      return b.averageOutOf100 - a.averageOutOf100;
    }
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    return a.studentName.localeCompare(b.studentName);
  });

  let currentRank = 0;
  let lastAvg: number | null = null;
  let lastTotal: number | null = null;

  return sorted.map((r, index) => {
    if (r.averageOutOf100 !== lastAvg || r.totalScore !== lastTotal) {
      currentRank = index + 1;
      lastAvg = r.averageOutOf100;
      lastTotal = r.totalScore;
    }
    const dir = dirMap.get(r.studentUid);
    return {
      rank: currentRank,
      studentUid: r.studentUid,
      studentName: dir?.fullName || r.studentName,
      baptismalName: dir?.baptismalName || r.baptismalName || '',
      classLevel: targetClass,
      studyMode: dir?.studyMode === 'distance' ? 'distance' : 'regular',
      academicYear: r.academicYear,
      scores: r.scores || {},
      totalScore: r.totalScore,
      averageOutOf100: r.averageOutOf100,
      remarks: r.remarks || '',
      resultId: r.id,
    };
  });
}

export function validateServiceRosterPayload(input: {
  dutyDate: string;
  dayType: TimetableDayType;
  classLevel: ClassLevelKey | 'all';
  dutyRole: ServiceDutyRole;
  dutyTitle: string;
  assignedNames: string;
  notes?: string;
}) {
  const dutyDate = sanitizeText(input.dutyDate || '', 16);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dutyDate)) {
    throw new Error('እባክዎ ትክክለኛ የአገልግሎት ቀን (YYYY-MM-DD) ይምረጡ።');
  }
  const validDayTypes: TimetableDayType[] = ['saturday', 'sunday', 'distance_sunday'];
  if (!validDayTypes.includes(input.dayType)) {
    throw new Error('እባክዎ የአገልግሎቱን ቀን ዓይነት ይምረጡ።');
  }
  const validClasses: Array<ClassLevelKey | 'all'> = ['all', 'kedamay', 'kaelay', 'salsay', 'rabay'];
  const classLevel = validClasses.includes(input.classLevel) ? input.classLevel : 'all';
  const validRoles: ServiceDutyRole[] = [
    'mezmur_choir',
    'scripture_reader',
    'hospitality',
    'prayer_lead',
    'cleanup_setup',
    'other',
  ];
  if (!validRoles.includes(input.dutyRole)) {
    throw new Error('እባክዎ የአገልግሎቱን ዘርፍ ይምረጡ።');
  }
  const dutyTitle = sanitizeText(input.dutyTitle || '', 140);
  if (dutyTitle.length < 2) {
    throw new Error('እባክዎ የአገልግሎቱን ርዕስ (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const assignedNames = sanitizeText(input.assignedNames || '', 300);
  if (assignedNames.length < 2) {
    throw new Error('እባክዎ የአገልጋዮቹን / የተረኞቹን ስም ያስገቡ።');
  }
  const notes = sanitizeText(input.notes || '', 300);

  return {
    dutyDate,
    dayType: input.dayType,
    classLevel,
    dutyRole: input.dutyRole,
    dutyTitle,
    assignedNames,
    notes,
  };
}

export function validatePropertyItemPayload(input: {
  itemCode: string;
  name: string;
  category: PropertyItemCategory;
  totalQuantity: number;
  availableQuantity?: number;
  location?: string;
  notes?: string;
}) {
  const itemCode = sanitizeText(input.itemCode || '', 40).toUpperCase();
  if (itemCode.length < 3) {
    throw new Error('የንብረት / የመጽሐፍ መለያ ኮድ ቢያንስ 3 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }
  const name = sanitizeText(input.name || '', 160);
  if (name.length < 2) {
    throw new Error('የንብረቱ ወይም የመጽሐፉ ስም (ቢያንስ 2 ፊደላት) መሞላት አለበት።');
  }
  const validCategories: PropertyItemCategory[] = [
    'spiritual_book',
    'mezmur_instrument',
    'liturgical_vestment',
    'electronics_media',
    'other',
  ];
  if (!validCategories.includes(input.category)) {
    throw new Error('እባክዎ ትክክለኛ የንብረት ምድብ ይምረጡ።');
  }
  const rawTotal = Math.trunc(Number(input.totalQuantity));
  if (!Number.isFinite(rawTotal) || rawTotal < 1 || rawTotal > 10000) {
    throw new Error('ጠቅላላ ብዛት ከ 1 እስከ 10,000 መሆን አለበት።');
  }
  const rawAvail =
    input.availableQuantity === undefined ? rawTotal : Math.trunc(Number(input.availableQuantity));
  const availableQuantity = Number.isFinite(rawAvail)
    ? Math.min(rawTotal, Math.max(0, rawAvail))
    : rawTotal;
  const location = sanitizeText(input.location || '', 120);
  const notes = sanitizeText(input.notes || '', 300);

  return {
    itemCode,
    name,
    category: input.category,
    totalQuantity: rawTotal,
    availableQuantity,
    location,
    notes,
  };
}

export function validatePropertyLoanPayload(input: {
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
  returnDate?: string;
  status?: PropertyLoanStatus;
  returnCondition?: string;
  notes?: string;
  recordedByName: string;
  staffEmails: string[];
}) {
  const loanCode = sanitizeText(input.loanCode || '', 40).toUpperCase();
  if (loanCode.length < 4) {
    throw new Error('የውሰት መዝገብ ኮድ ቢያንስ 4 ፊደላት/ቁጥሮች መሆን አለበት።');
  }
  const itemId = sanitizeText(input.itemId || '', 128);
  const itemName = sanitizeText(input.itemName || '', 160);
  if (itemName.length < 2) {
    throw new Error('የተዋሰው መጽሐፍ ወይም ንብረት ስም መሞላት አለበት።');
  }
  const validCategories: PropertyItemCategory[] = [
    'spiritual_book',
    'mezmur_instrument',
    'liturgical_vestment',
    'electronics_media',
    'other',
  ];
  if (!validCategories.includes(input.category)) {
    throw new Error('እባክዎ ትክክለኛ የንብረት ምድብ ይምረጡ።');
  }
  const quantity = Math.trunc(Number(input.quantity));
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > 500) {
    throw new Error('የተዋሰው ብዛት ከ 1 እስከ 500 መሆን አለበት።');
  }
  const borrowerName = sanitizeText(input.borrowerName || '', 120);
  if (borrowerName.length < 2) {
    throw new Error('የተዋሽው ሙሉ ስም መሞላት አለበት።');
  }
  const borrowerPhone = sanitizeText(input.borrowerPhone || '', 24);
  const borrowerUid = sanitizeText(input.borrowerUid || '', 128);
  const borrowDate = sanitizeText(input.borrowDate || '', 16);
  const dueDate = sanitizeText(input.dueDate || '', 16);
  if (
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(borrowDate) ||
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dueDate)
  ) {
    throw new Error('እባክዎ ትክክለኛ የውሰት እና የመመለሻ ቀን (YYYY-MM-DD) ይምረጡ።');
  }
  const returnDate = sanitizeText(input.returnDate || '', 16);
  const status: PropertyLoanStatus =
    input.status === 'returned' || input.status === 'lost' ? input.status : 'borrowed';
  const returnCondition = sanitizeText(input.returnCondition || '', 160);
  const notes = sanitizeText(input.notes || '', 300);
  const recordedByName = sanitizeText(input.recordedByName || 'የንብረት ክፍል', 120) || 'የንብረት ክፍል';
  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);
  if (staffEmails.length === 0) {
    throw new Error('የንብረት ክፍል ኃላፊ ኢሜይል ያስፈልጋል።');
  }

  return {
    loanCode,
    itemId,
    itemName,
    category: input.category,
    quantity,
    borrowerName,
    borrowerPhone,
    borrowerUid,
    borrowDate,
    dueDate,
    returnDate,
    status,
    returnCondition,
    notes,
    recordedByName,
    staffEmails,
  };
}

export function validateStudentDelegatePayload(input: {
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
}) {
  const studentUid = sanitizeText(input.studentUid || '', 128);
  if (!/^stu_[0-9]{9,15}$/.test(studentUid)) {
    throw new Error('የተማሪ መለያ ቁጥር (stu_...) ትክክል አይደለም።');
  }
  const studentName = sanitizeText(input.studentName || '', 120);
  if (studentName.length < 2) {
    throw new Error('የተማሪው ሙሉ ስም መሞላት አለበት።');
  }
  const baptismalName = sanitizeText(input.baptismalName || '', 100);
  const classLevel = normalizeClassLevel(input.classLevel);
  const titleAm = sanitizeText(input.titleAm || 'የክፍል ተጠሪ', 80) || 'የክፍል ተጠሪ';
  const canTakeAttendance = Boolean(input.canTakeAttendance);
  const canReviewExcuses = Boolean(input.canReviewExcuses);
  const canSendClassAlerts = Boolean(input.canSendClassAlerts);
  const canLogClassReport = Boolean(input.canLogClassReport);
  if (
    !canTakeAttendance &&
    !canReviewExcuses &&
    !canSendClassAlerts &&
    !canLogClassReport
  ) {
    throw new Error('እባክዎ ለተጠሪው ቢያንስ አንድ የሥራ ፍቃድ ይምረጡ።');
  }
  const status: StudentDelegateStatus = input.status === 'inactive' ? 'inactive' : 'active';
  const assignedByName = sanitizeText(input.assignedByName || 'አስተዳዳሪ', 120) || 'አስተዳዳሪ';

  return {
    studentUid,
    studentName,
    baptismalName,
    classLevel,
    titleAm,
    canTakeAttendance,
    canReviewExcuses,
    canSendClassAlerts,
    canLogClassReport,
    status,
    assignedByName,
  };
}

export function validateClassSessionLogPayload(input: {
  sessionDate: string;
  dayType: TimetableDayType;
  classLevel: AgeGroup;
  teacherName: string;
  lessonTopic: string;
  attendanceFlag: ClassSessionAttendanceFlag;
  notes?: string;
  delegateUid: string;
  delegateName: string;
  staffEmails: string[];
}) {
  const sessionDate = sanitizeText(input.sessionDate || '', 16);
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(sessionDate)) {
    throw new Error('እባክዎ ትክክለኛ የትምህርት ቀን (YYYY-MM-DD) ይምረጡ።');
  }
  const validDayTypes: TimetableDayType[] = ['saturday', 'sunday', 'distance_sunday'];
  if (!validDayTypes.includes(input.dayType)) {
    throw new Error('እባክዎ የትምህርቱን ቀን ዓይነት ይምረጡ።');
  }
  const classLevel = normalizeClassLevel(input.classLevel);
  const teacherName = sanitizeText(input.teacherName || '', 120);
  if (teacherName.length < 2) {
    throw new Error('እባክዎ ያስተማረውን መምህር ስም (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const lessonTopic = sanitizeText(input.lessonTopic || '', 200);
  if (lessonTopic.length < 2) {
    throw new Error('እባክዎ የተሰጠውን ትምህርት ርዕስ (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const validFlags: ClassSessionAttendanceFlag[] = [
    'teacher_recorded',
    'delegate_recorded',
    'not_recorded',
  ];
  const attendanceFlag: ClassSessionAttendanceFlag = validFlags.includes(input.attendanceFlag)
    ? input.attendanceFlag
    : 'delegate_recorded';
  const notes = sanitizeText(input.notes || '', 600);
  const delegateUid = sanitizeText(input.delegateUid || '', 128);
  if (!/^stu_[0-9]{9,15}$/.test(delegateUid)) {
    throw new Error('የክፍል ተጠሪ መለያ ትክክል አይደለም።');
  }
  const delegateName = sanitizeText(input.delegateName || '', 120);
  if (delegateName.length < 2) {
    throw new Error('የክፍል ተጠሪ ስም መሞላት አለበት።');
  }
  const staffEmails = Array.from(
    new Set(
      (Array.isArray(input.staffEmails) ? input.staffEmails : [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter((e) => e.length >= 5)
    )
  ).slice(0, 10);
  if (staffEmails.length === 0) {
    throw new Error('የክፍሉ መምህር ወይም አስተዳዳሪ ኢሜይል ያስፈልጋል።');
  }

  return {
    sessionDate,
    dayType: input.dayType,
    classLevel,
    teacherName,
    lessonTopic,
    attendanceFlag,
    notes,
    delegateUid,
    delegateName,
    staffEmails,
  };
}

export function validateContactMessagePayload(input: {
  fullName: string;
  phone?: string;
  email?: string;
  subject: string;
  message: string;
}) {
  const fullName = sanitizeText(input.fullName || '', LIMITS.contact.fullNameMax);
  if (fullName.length < LIMITS.contact.fullNameMin) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const phone = sanitizeText(input.phone || '', LIMITS.contact.phoneMax);
  const email = sanitizeText(input.email || '', LIMITS.contact.emailMax);
  if (phone.length < 7 && email.length < 5) {
    throw new Error('ምላሽ ለመላክ እባክዎ ትክክለኛ ስልክ ቁጥር ወይም ኢሜይል ያስገቡ።');
  }
  const subject = sanitizeText(input.subject || '', LIMITS.contact.subjectMax);
  if (subject.length < LIMITS.contact.subjectMin) {
    throw new Error('እባክዎ የመልእክቱን ርዕስ ያስገቡ።');
  }
  const message = sanitizeText(input.message || '', LIMITS.contact.messageMax);
  if (message.length < LIMITS.contact.messageMin) {
    throw new Error('እባክዎ መልእክትዎን በግልጽ (ቢያንስ 5 ፊደላት) ይጻፉ።');
  }
  return {
    fullName,
    phone,
    email,
    subject,
    message,
    status: 'new' as ContactMessageStatus,
    adminNote: '',
    resolvedByUid: '',
  };
}

export function validateGalleryPhotoPayload(input: {
  titleAm: string;
  captionAm?: string;
  category: GalleryPhotoCategory;
  imageUrl: string;
  takenDate?: string;
}) {
  const titleAm = sanitizeText(input.titleAm || '', LIMITS.gallery.titleMax);
  if (titleAm.length < LIMITS.gallery.titleMin) {
    throw new Error('የፎቶው ርዕስ ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  const captionAm = sanitizeText(input.captionAm || '', LIMITS.gallery.captionMax);
  const validCategories: GalleryPhotoCategory[] = [
    'gubae',
    'mezmur',
    'education',
    'feast',
    'service',
  ];
  if (!validCategories.includes(input.category)) {
    throw new Error('እባክዎ ትክክለኛ የፎቶ ምድብ ይምረጡ።');
  }
  const imageUrl = sanitizeHttpsMediaUrl(input.imageUrl, LIMITS.gallery.imageUrlMax);
  if (imageUrl.length < 10) {
    throw new Error('እባክዎ ትክክለኛ የ https:// ፎቶ አገናኝ (Image URL) ያስገቡ።');
  }
  const takenDate = sanitizeText(input.takenDate || '', LIMITS.gallery.takenDateMax);

  return {
    titleAm,
    captionAm,
    category: input.category,
    imageUrl,
    takenDate,
  };
}

export function validateClassCurriculumPayload(input: {
  classLevel: ClassLevelKey;
  subjects: Array<{
    key?: AnnualSubjectKey;
    code?: string;
    labelAm: string;
    shortLabelAm?: string;
    descriptionAm?: string;
    teacherUid?: string;
    teacherName?: string;
  }>;
  updatedByName?: string;
}) {
  if (!VALID_CLASS_LEVEL_KEYS.includes(input.classLevel)) {
    throw new Error('ትክክለኛ የትምህርት ክፍል ይምረጡ።');
  }

  const rawList = Array.isArray(input.subjects) ? input.subjects.slice(0, 20) : [];
  const seenKeys = new Set<string>();
  const subjects: ClassCurriculumSubject[] = [];

  for (let i = 0; i < rawList.length; i += 1) {
    const raw = rawList[i];
    const labelAm = sanitizeText(raw.labelAm || '', 120);
    if (labelAm.length < 2) {
      throw new Error('የትምህርቱ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
    }
    const resolvedKey =
      raw.key && isValidSubjectKeyFormat(raw.key)
        ? raw.key
        : resolveSubjectKeyFromLabel(labelAm);
    if (seenKeys.has(resolvedKey)) {
      continue;
    }
    seenKeys.add(resolvedKey);

    const shortLabelAm =
      sanitizeText(raw.shortLabelAm || '', 60) || makeShortSubjectLabel(labelAm);
    const descriptionAm = sanitizeText(raw.descriptionAm || '', 400);
    const code = sanitizeText(
      raw.code || String(subjects.length + 1).padStart(2, '0'),
      10
    );
    const teacherUid =
      raw.teacherUid && isValidIdString(raw.teacherUid.trim())
        ? sanitizeText(raw.teacherUid.trim(), 128)
        : '';
    const teacherName = sanitizeText(raw.teacherName || '', 120);

    subjects.push({
      key: resolvedKey,
      code,
      labelAm,
      shortLabelAm,
      descriptionAm,
      maxScore: 100,
      ...(teacherUid ? { teacherUid } : {}),
      ...(teacherName ? { teacherName } : {}),
    });
  }

  const updatedByName =
    sanitizeText(input.updatedByName || '', 120) || 'ዋና አስተዳዳሪ';

  return {
    classLevel: input.classLevel,
    subjects,
    updatedByName,
  };
}

export function validateSubjectMarkSchemePayload(input: {
  classLevel: ClassLevelKey;
  subjectKey: AnnualSubjectKey;
  items: Array<{ id?: string; labelAm: string; maxPoints: number }>;
  updatedByName?: string;
}) {
  if (!['kedamay', 'kaelay', 'salsay', 'rabay'].includes(input.classLevel)) {
    throw new Error('የክፍል ደረጃው ትክክል አይደለም።');
  }
  if (!isValidSubjectKey(input.subjectKey)) {
    throw new Error('የትምህርት ዓይነት መለያው ትክክል አይደለም።');
  }
  const rawItems = Array.isArray(input.items) ? input.items : [];
  if (rawItems.length < 1 || rawItems.length > 10) {
    throw new Error('ቢያንስ 1 እና ቢበዛ 10 የምዘና ክፍሎች መኖር አለባቸው።');
  }

  const seenIds = new Set<string>();
  const items: MarkSchemeComponent[] = [];
  let sum = 0;

  for (let i = 0; i < rawItems.length; i += 1) {
    const raw = rawItems[i];
    const labelAm = sanitizeText(raw.labelAm || '', 80);
    if (labelAm.length < 1) {
      throw new Error(`የተራ ቁጥር ${i + 1} የምዘና ክፍል ስም ያስፈልጋል።`);
    }
    const numPoints = Math.round(Number(raw.maxPoints) * 10) / 10;
    if (!Number.isFinite(numPoints) || numPoints < 1 || numPoints > 100) {
      throw new Error(`"${labelAm}" ከ1 እስከ 100 ነጥብ መሆን አለበት።`);
    }

    const baseId =
      raw.id && isValidIdString(raw.id.trim())
        ? raw.id.trim().slice(0, 64)
        : `comp_${i + 1}`;
    let finalId = baseId;
    let suffix = 2;
    while (seenIds.has(finalId)) {
      finalId = `${baseId}_${suffix}`;
      suffix += 1;
    }
    seenIds.add(finalId);
    sum = Math.round((sum + numPoints) * 10) / 10;
    items.push({
      id: finalId,
      labelAm,
      maxPoints: numPoints,
    });
  }

  if (Math.abs(sum - 100) > 0.01) {
    throw new Error(
      `የምዘና ክፍሎቹ አጠቃላይ ድምር ልክ 100 መሆን አለበት (አሁን ${sum}/100 ነው)።`
    );
  }

  const updatedByName = sanitizeText(input.updatedByName || '', 120) || 'መምህር';

  return {
    classLevel: input.classLevel,
    subjectKey: input.subjectKey,
    items,
    updatedByName,
  };
}

export function normalizeTransactionIdKey(raw: string): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  if (cleaned.length < LIMITS.paymentSubmission.txMin || cleaned.length > LIMITS.paymentSubmission.txMax) {
    throw new Error(
      'እባክዎ ትክክለኛ የTransaction ID ቁጥር (ቢያንስ 4 ፊደላት/ቁጥሮች) ያስገቡ።'
    );
  }
  return cleaned;
}

export async function compressPaymentScreenshot(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('እባክዎ ትክክለኛ የምስል ፋይል (JPG / PNG / WebP) ብቻ ይምረጡ።');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('የክፍያውን Screenshot ምስል ማንበብ አልተቻለም።'));
      el.src = objectUrl;
    });

    const maxDim = 920;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    let targetW = Math.max(120, Math.round(img.width * scale));
    let targetH = Math.max(120, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('የክፍያውን Screenshot ማዘጋጀት አልተቻለም።');
    }

    const encodeAt = (w: number, h: number, quality: number) => {
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', quality);
    };

    let dataUrl = encodeAt(targetW, targetH, 0.78);
    if (dataUrl.length > 145000) {
      dataUrl = encodeAt(targetW, targetH, 0.6);
    }
    if (dataUrl.length > 145000) {
      targetW = Math.max(120, Math.round(targetW * 0.75));
      targetH = Math.max(120, Math.round(targetH * 0.75));
      dataUrl = encodeAt(targetW, targetH, 0.5);
    }
    if (dataUrl.length > 155000) {
      dataUrl = encodeAt(targetW, targetH, 0.35);
    }
    if (dataUrl.length > LIMITS.paymentSubmission.screenshotMaxLen) {
      throw new Error('የScreenshot ፋይሉ መጠን በጣም ትልቅ ነው። እባክዎ አነስ ያለ ምስል ይምረጡ።');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const VALID_PAYMENT_CHANNELS: readonly PaymentSubmissionChannel[] = [
  'telebirr',
  'cbe_bank',
  'cbe_birr',
  'abyssinia_bank',
  'other',
];

export function validatePaymentSubmissionPayload(input: {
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
}) {
  const academicYear = sanitizeText(input.academicYear, LIMITS.paymentSubmission.yearMax);
  const monthLabelAm = sanitizeText(input.monthLabelAm, LIMITS.paymentSubmission.monthMax);
  const transactionId = sanitizeText(input.transactionId, LIMITS.paymentSubmission.txMax);
  const txKey = normalizeTransactionIdKey(transactionId);
  const screenshotDataUrl = (input.screenshotDataUrl || '').trim();
  const studentNote = sanitizeText(input.studentNote || '', LIMITS.paymentSubmission.noteMax);
  const studentUid = sanitizeText(input.studentUid, 128);
  const studentName = sanitizeText(input.studentName, 120);
  const baptismalName = sanitizeText(input.baptismalName || '', 100);
  const amountEtb = Math.round(Number(input.amountEtb) * 100) / 100;

  if (academicYear.length < LIMITS.paymentSubmission.yearMin) {
    throw new Error('የትምህርት ዓመት መሞላት አለበት።');
  }
  if (monthLabelAm.length < LIMITS.paymentSubmission.monthMin) {
    throw new Error('የሚከፍሉበት ወር መመረጥ/መሞላት አለበት።');
  }
  if (!Number.isFinite(amountEtb) || amountEtb <= 0 || amountEtb > LIMITS.paymentSubmission.amountMax) {
    throw new Error('የክፍያው የብር መጠን ከ 0 በላይ መሆን አለበት።');
  }
  if (!VALID_PAYMENT_CHANNELS.includes(input.paymentChannel)) {
    throw new Error('እባክዎ ትክክለኛ የክፍያ መንገድ ይምረጡ።');
  }
  if (
    !screenshotDataUrl.startsWith('data:image/') ||
    screenshotDataUrl.length < 30 ||
    screenshotDataUrl.length > LIMITS.paymentSubmission.screenshotMaxLen
  ) {
    throw new Error('እባክዎ የክፍያውን ደረሰኝ Screenshot ምስል ይስቀሉ።');
  }
  if (!isValidIdString(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ (UID) ያስፈልጋል።');
  }
  if (studentName.length < 2) {
    throw new Error('የተማሪ ስም መሞላት አለበት።');
  }

  return {
    academicYear,
    monthLabelAm,
    amountEtb,
    paymentChannel: input.paymentChannel,
    transactionId,
    txKey,
    screenshotDataUrl,
    studentNote,
    studentUid,
    studentName,
    baptismalName,
    classLevel: input.classLevel,
  };
}

export function buildDirectChatRoomId(uidA: string, uidB: string): string {
  const a = sanitizeText(uidA, 64);
  const b = sanitizeText(uidB, 64);
  if (!/^stu_[0-9]{9,15}$/.test(a) || !/^stu_[0-9]{9,15}$/.test(b) || a === b) {
    throw new Error('የግል ውይይት ለመጀመር ሁለት የተለያዩ ተማሪዎች መመረጥ አለባቸው።');
  }
  const [m1, m2] = a < b ? [a, b] : [b, a];
  return `dm_${m1}_${m2}`;
}

export function validateStudentChatRoomPayload(input: {
  roomType: 'group' | 'direct';
  title: string;
  description?: string;
  classScope?: 'all' | ClassLevelKey;
  isOpenToClass?: boolean;
  member1Uid?: string;
  member2Uid?: string;
  participantUids?: string[];
  participantNames?: Record<string, string>;
  createdByUid: string;
  createdByName: string;
}) {
  const roomType: 'group' | 'direct' = input.roomType === 'direct' ? 'direct' : 'group';
  const title = sanitizeText(input.title, 120);
  if (title.length < 2) {
    throw new Error('የውይይት ቡድን ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
  }
  const description = sanitizeText(input.description || '', 240);
  const validClassLevels = new Set<string>([
    'all',
    'kedamay',
    'kaelay',
    'salsay',
    'rabay',
    'children',
    'youth',
    'adult',
  ]);
  const classScope = validClassLevels.has(input.classScope || '')
    ? (input.classScope as 'all' | ClassLevelKey)
    : 'all';
  const isOpenToClass = roomType === 'direct' ? false : Boolean(input.isOpenToClass);

  const cleanUids = Array.from(
    new Set(
      (Array.isArray(input.participantUids) ? input.participantUids : [])
        .map((u) => sanitizeText(u, 64))
        .filter((u) => /^stu_[0-9]{9,15}$/.test(u))
    )
  ).slice(0, 50);

  const cleanNames: Record<string, string> = {};
  if (input.participantNames && typeof input.participantNames === 'object') {
    for (const [uid, name] of Object.entries(input.participantNames).slice(0, 50)) {
      if (!/^stu_[0-9]{9,15}$/.test(uid)) continue;
      const safeName = sanitizeText(name, 120);
      if (safeName) {
        cleanNames[uid] = safeName;
      }
    }
  }

  let member1Uid = '';
  let member2Uid = '';
  if (roomType === 'direct') {
    const raw1 = sanitizeText(input.member1Uid || '', 64);
    const raw2 = sanitizeText(input.member2Uid || '', 64);
    if (!/^stu_[0-9]{9,15}$/.test(raw1) || !/^stu_[0-9]{9,15}$/.test(raw2) || raw1 === raw2) {
      throw new Error('ትክክለኛ የሁለት ተማሪዎች መለያ ያስፈልጋል።');
    }
    if (raw1 < raw2) {
      member1Uid = raw1;
      member2Uid = raw2;
    } else {
      member1Uid = raw2;
      member2Uid = raw1;
    }
  }

  const createdByUid = sanitizeText(input.createdByUid, 128);
  if (!isValidIdString(createdByUid)) {
    throw new Error('ትክክለኛ የፈጣሪ መለያ ያስፈልጋል።');
  }
  const createdByName = sanitizeText(input.createdByName, 120) || 'ተማሪ';

  return {
    roomType,
    title,
    description,
    classScope,
    isOpenToClass,
    member1Uid,
    member2Uid,
    participantUids: roomType === 'direct' ? [member1Uid, member2Uid] : cleanUids,
    participantNames: cleanNames,
    createdByUid,
    createdByName,
  };
}

export function validateStudentChatMessagePayload(input: {
  roomId: string;
  roomType: 'group' | 'direct';
  senderUid: string;
  senderName: string;
  senderBaptismalName?: string;
  senderClassLevel: ClassLevelKey;
  recipientUid?: string;
  text: string;
  replyToId?: string;
  replyToSenderName?: string;
  replyToSnippet?: string;
  forwardedFromName?: string;
}) {
  const roomId = sanitizeText(input.roomId, 128);
  if (!isValidIdString(roomId)) {
    throw new Error('ትክክለኛ የውይይት ክፍል መለያ ያስፈልጋል።');
  }
  const roomType: 'group' | 'direct' = input.roomType === 'direct' ? 'direct' : 'group';
  const senderUid = sanitizeText(input.senderUid, 64);
  if (!/^stu_[0-9]{9,15}$/.test(senderUid)) {
    throw new Error('መልዕክት ለመላክ የጸደቀ የተማሪ መለያ ያስፈልጋል።');
  }
  const senderName = sanitizeText(input.senderName, 120);
  if (senderName.length < 2) {
    throw new Error('የላኪ ስም መሞላት አለበት።');
  }
  const senderBaptismalName = sanitizeText(input.senderBaptismalName || '', 100);
  const recipientUid = roomType === 'direct' ? sanitizeText(input.recipientUid || '', 64) : '';
  if (roomType === 'direct' && (!/^stu_[0-9]{9,15}$/.test(recipientUid) || recipientUid === senderUid)) {
    throw new Error('ትክክለኛ የተቀባይ ተማሪ መለያ ያስፈልጋል።');
  }
  const text = (input.text || '').trim().replace(/\r\n/g, '\n').slice(0, 1500);
  if (text.length < 1) {
    throw new Error('እባክዎ የሚላከውን መልዕክት ይጻፉ።');
  }
  const replyToId = sanitizeText(input.replyToId || '', 128);
  const replyToSenderName = replyToId ? sanitizeText(input.replyToSenderName || '', 120) : '';
  const replyToSnippet = replyToId ? sanitizeText(input.replyToSnippet || '', 160) : '';
  const forwardedFromName = sanitizeText(input.forwardedFromName || '', 120);

  return {
    roomId,
    roomType,
    senderUid,
    senderName,
    senderBaptismalName,
    senderClassLevel: input.senderClassLevel,
    recipientUid,
    text,
    replyToId,
    replyToSenderName,
    replyToSnippet,
    ...(forwardedFromName ? { forwardedFromName } : {}),
  };
}

export const RESULT_RELEASE_DURATION_DAYS = 3;
export const RESULT_RELEASE_WINDOW_MS = RESULT_RELEASE_DURATION_DAYS * 24 * 60 * 60 * 1000;

export function isResultVisibilityWindowOpen(
  config: ResultVisibilityConfig | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!config || !config.enabled) return false;
  if (
    !Number.isFinite(config.releasedAtMs) ||
    !Number.isFinite(config.expiresAtMs) ||
    config.releasedAtMs <= 0 ||
    config.expiresAtMs <= config.releasedAtMs
  ) {
    return false;
  }
  return nowMs >= config.releasedAtMs && nowMs < config.expiresAtMs;
}

export function isAnnualResultCompletedOutOf100(
  result: StudentAnnualResult,
  curricula?: ClassLevelCurriculum[]
): boolean {
  if (!result || !result.scores) return false;
  const normalizedClass = normalizeClassLevel(result.classLevel);
  const classSubjects =
    curricula?.find((c) => c.key === normalizedClass)?.subjects ??
    getSubjectsForClass(normalizedClass);
  const subjectKeys =
    classSubjects.length > 0
      ? classSubjects.map((s) => s.key)
      : Object.keys(result.scores);
  if (subjectKeys.length === 0) return false;

  // Must have a positive, graded score out of 100 for every subject in the class curriculum
  return subjectKeys.every((key) => {
    const val = result.scores[key];
    return typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 100;
  });
}

export function formatResultReleaseRemainingAm(
  expiresAtMs: number,
  nowMs = Date.now()
): string {
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  if (remainingMs <= 0) return 'ጊዜው አልቋል';
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ቀን`);
  if (hours > 0 || days > 0) parts.push(`${hours} ሰዓት`);
  parts.push(`${mins} ደቂቃ`);
  return parts.join(' ');
}

const VALID_PARENT_RELATIONSHIPS: ParentRelationship[] = [
  'father',
  'mother',
  'guardian',
  'other',
];

const VALID_PARENT_COMMENT_CATEGORIES: ParentCommentCategory[] = [
  'academic',
  'behavior',
  'attendance',
  'spiritual',
  'general',
];

export function validateParentAccountPayload(input: {
  phone: string;
  password?: string;
  username?: string;
  requireUsername?: boolean;
  fullName: string;
  relationship: ParentRelationship;
  email?: string;
  notes?: string;
  linkedStudentUids: string[];
  requirePassword?: boolean;
}) {
  const phoneKey = normalizePhoneToKey(input.phone);
  const phone = sanitizeText(input.phone, 24);
  if (phone.length < 9) {
    throw new Error('ትክክለኛ የወላጅ ስልክ ቁጥር ያስገቡ።');
  }
  let usernameFields: { username: string; usernameLower: string } | null = null;
  if (input.requireUsername || (typeof input.username === 'string' && input.username.trim().length > 0)) {
    usernameFields = validateAndNormalizeUsername(input.username || '');
  }
  const fullName = sanitizeText(input.fullName, 120);
  if (fullName.length < 2) {
    throw new Error('እባክዎ የወላጅ / አሳዳጊ ሙሉ ስም ያስገቡ።');
  }
  const relationship: ParentRelationship = VALID_PARENT_RELATIONSHIPS.includes(
    input.relationship
  )
    ? input.relationship
    : 'guardian';

  const email = sanitizeText(input.email || '', 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('የገባው የኢሜይል አድራሻ ትክክል አይደለም።');
  }

  const notes = sanitizeText(input.notes || '', 500);

  if (input.requirePassword !== false) {
    const pw = (input.password || '').trim();
    if (pw.length < 4 || pw.length > 64) {
      throw new Error('የይለፍ ቃል (PIN) ከ4 እስከ 64 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
    }
  }

  const linkedStudentUids = Array.from(
    new Set(
      (input.linkedStudentUids || [])
        .map((uid) => sanitizeText(uid, 32))
        .filter((uid) => /^stu_[0-9]{9,15}$/.test(uid))
    )
  ).slice(0, 10);

  if (linkedStudentUids.length === 0) {
    throw new Error('ቢያንስ አንድ የተማሪ መለያ ማያያዝ አለብዎት።');
  }

  return {
    phoneKey,
    phone,
    ...(usernameFields ?? {}),
    fullName,
    relationship,
    email,
    notes,
    linkedStudentUids,
  };
}

export function validateParentCommentPayload(input: {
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
}) {
  const studentUid = sanitizeText(input.studentUid, 32);
  if (!/^stu_[0-9]{9,15}$/.test(studentUid)) {
    throw new Error('ትክክለኛ የተማሪ መለያ ያስፈልጋል።');
  }
  const studentName = sanitizeText(input.studentName, 120);
  if (studentName.length < 2) {
    throw new Error('የተማሪ ስም መሞላት አለበት።');
  }
  const classLevel = normalizeClassLevel(input.classLevel);
  const senderRole: ParentCommentSenderRole =
    input.senderRole === 'admin' ? 'admin' : 'teacher';
  const senderUid = sanitizeText(input.senderUid, 128);
  if (!isValidIdString(senderUid)) {
    throw new Error('የላኪ መለያ ትክክል አይደለም።');
  }
  const senderName = sanitizeText(input.senderName, 120);
  if (senderName.length < 2) {
    throw new Error('የላኪ ስም መሞላት አለበት።');
  }
  const category: ParentCommentCategory = VALID_PARENT_COMMENT_CATEGORIES.includes(
    input.category
  )
    ? input.category
    : 'general';
  const priority: NotificationPriority =
    input.priority === 'urgent' ? 'urgent' : 'normal';
  const title = sanitizeText(input.title, 160);
  if (title.length < 2) {
    throw new Error('እባክዎ የአስተያየቱን ርዕስ (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const message = (input.message || '').trim().replace(/\r\n/g, '\n').slice(0, 2500);
  if (message.length < 3) {
    throw new Error('እባክዎ ለወላጅ የሚላከውን አስተያየት (ቢያንስ 3 ፊደላት) ይጻፉ።');
  }

  const staffEmails = Array.from(
    new Set(
      (input.staffEmails || [])
        .map((e) => sanitizeText(e, 160).toLowerCase())
        .filter(Boolean)
    )
  ).slice(0, 10);
  if (staffEmails.length === 0) {
    staffEmails.push(`${senderUid}@dtkm.local`);
  }

  return {
    studentUid,
    studentName,
    classLevel,
    senderRole,
    senderUid,
    senderName,
    category,
    priority,
    title,
    message,
    staffEmails,
  };
}

export function validateMonthlyDuesConfigPayload(input: {
  monthlyAmountEtb: number;
  dueDayOfMonth: number;
  reminderDaysBefore: number;
  note?: string;
  updatedByName?: string;
}) {
  const monthlyAmountEtb = Number(input.monthlyAmountEtb);
  if (!Number.isFinite(monthlyAmountEtb) || monthlyAmountEtb < 1 || monthlyAmountEtb > 100000) {
    throw new Error('ወርሃዊ የመዋጮ መጠን ከ1 እስከ 100,000 ብር መሆን አለበት።');
  }
  const dueDayOfMonth = Math.round(Number(input.dueDayOfMonth));
  if (!Number.isFinite(dueDayOfMonth) || dueDayOfMonth < 1 || dueDayOfMonth > 30) {
    throw new Error('የወሩ መክፈያ ቀን ከ1 እስከ 30 መሆን አለበት።');
  }
  const reminderDaysBefore = Math.round(Number(input.reminderDaysBefore));
  if (!Number.isFinite(reminderDaysBefore) || reminderDaysBefore < 1 || reminderDaysBefore > 15) {
    throw new Error('ቅድመ-ማሳሰቢያ የሚላክበት ቀን ከ1 እስከ 15 ቀን መሆን አለበት።');
  }
  const note = sanitizeText(input.note || '', 400);
  const updatedByName = sanitizeText(input.updatedByName || 'ዋና አስተዳዳሪ', 120) || 'ዋና አስተዳዳሪ';

  return {
    monthlyAmountEtb,
    dueDayOfMonth,
    reminderDaysBefore,
    note,
    updatedByName,
  };
}

export function validateRegistrationPaymentConfigPayload(input: {
  bankOrChannelName: string;
  accountNumber: string;
  accountHolderName: string;
  secondaryChannelName?: string;
  secondaryAccountNumber?: string;
  feeAmountEtb: number;
  note?: string;
  isEnabled: boolean;
  updatedByName?: string;
}) {
  const bankOrChannelName = sanitizeText(input.bankOrChannelName, 80);
  if (bankOrChannelName.length < 2) {
    throw new Error('እባክዎ የባንክ ወይም የክፍያ መንገድ ስም (ለምሳሌ፡ CBE / Telebirr) ያስገቡ።');
  }
  const accountNumber = sanitizeText(input.accountNumber, 64);
  if (accountNumber.length < 3) {
    throw new Error('እባክዎ ትክክለኛ የክፍያ አካውንት ቁጥር ወይም ስልክ ቁጥር ያስገቡ።');
  }
  const accountHolderName = sanitizeText(input.accountHolderName, 120);
  if (accountHolderName.length < 2) {
    throw new Error('እባክዎ የአካውንቱን ባለቤት/የት/ቤቱን ስም ያስገቡ።');
  }
  const secondaryChannelName = sanitizeText(input.secondaryChannelName || '', 80);
  const secondaryAccountNumber = sanitizeText(input.secondaryAccountNumber || '', 64);
  if ((secondaryChannelName && !secondaryAccountNumber) || (!secondaryChannelName && secondaryAccountNumber)) {
    throw new Error('ሁለተኛ የክፍያ አማራጭ ካስገቡ የባንኩን ስምና አካውንት ቁጥር አንድ ላይ ይሙሉ።');
  }
  const feeAmountEtb = Math.round(Number(input.feeAmountEtb) * 100) / 100;
  if (!Number.isFinite(feeAmountEtb) || feeAmountEtb < 0 || feeAmountEtb > 100000) {
    throw new Error('የምዝገባ ክፍያ መጠን ከ0 እስከ 100,000 ብር መሆን አለበት።');
  }
  const note = sanitizeText(input.note || '', 400);
  const updatedByName = sanitizeText(input.updatedByName || 'ዋና አስተዳዳሪ', 120) || 'ዋና አስተዳዳሪ';

  return {
    bankOrChannelName,
    accountNumber,
    accountHolderName,
    ...(secondaryChannelName && secondaryAccountNumber
      ? { secondaryChannelName, secondaryAccountNumber }
      : {}),
    feeAmountEtb,
    ...(note ? { note } : {}),
    isEnabled: Boolean(input.isEnabled),
    updatedByName,
  };
}

// ============================================================================
// ADMIN-ISSUED ACCESS CODES, USERNAMES & ISOLATED DEPARTMENT ACCOUNTS
// ============================================================================

const OFFICIAL_DEPARTMENTS_LIST: readonly OfficialDepartment[] = [
  'education_training',
  'mezmur_arts',
  'hr_admin',
  'program_gubae',
  'finance_property',
  'info_relations',
  'planning_dev',
];

const DEPT_CODE_PREFIX_MAP: Record<OfficialDepartment, string> = {
  education_training: 'EDU',
  mezmur_arts: 'MEZ',
  hr_admin: 'HRA',
  program_gubae: 'PRG',
  finance_property: 'FIN',
  info_relations: 'INF',
  planning_dev: 'PLN',
};

const VALID_ACCESS_CODE_ROLES: readonly AccessCodeRole[] = [
  'department',
  'teacher',
  'student',
  'parent',
];

const ACCESS_CODE_SAFE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function validateAndNormalizeUsername(raw: string): {
  username: string;
  usernameLower: string;
} {
  const username = (raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,32}$/.test(username)) {
    throw new Error(
      'የተጠቃሚ ስም (Username) ከ3 እስከ 32 የእንግሊዝኛ ፊደላት፣ ቁጥሮች፣ _ ወይም - ብቻ መሆን አለበት (ክፍተት ወይም ነጥብ አይፈቀድም)።'
    );
  }
  return {
    username,
    usernameLower: username.toLowerCase(),
  };
}

export function usernameToIndexId(usernameLower: string): string {
  const clean = (usernameLower || '').trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,32}$/.test(clean)) {
    throw new Error('የተጠቃሚ ስም ትክክል አይደለም።');
  }
  return `un_${clean}`;
}

export function normalizeAccessCodeInput(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function generateReadableAccessCode(
  role: AccessCodeRole,
  department?: OfficialDepartment
): string {
  let tag = 'USR';
  if (role === 'department') {
    tag = department ? DEPT_CODE_PREFIX_MAP[department] || 'DEP' : 'DEP';
  } else if (role === 'teacher') {
    tag = 'TEA';
  } else if (role === 'student') {
    tag = 'STU';
  } else if (role === 'parent') {
    tag = 'PAR';
  }
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i += 1) {
    part1 += ACCESS_CODE_SAFE_CHARS[bytes[i] % ACCESS_CODE_SAFE_CHARS.length];
    part2 += ACCESS_CODE_SAFE_CHARS[bytes[i + 4] % ACCESS_CODE_SAFE_CHARS.length];
  }
  return `DTKM-${tag}-${part1}-${part2}`;
}

export async function hashAccessCode(normalizedCode: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`dtkm-access-code-v1:${normalizedCode}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function getAccessCodeDocId(rawCode: string): Promise<{
  normalizedCode: string;
  codeHash: string;
  codeId: string;
}> {
  const normalizedCode = normalizeAccessCodeInput(rawCode);
  if (normalizedCode.length < 4 || normalizedCode.length > 48 || !/^[A-Z0-9_-]+$/.test(normalizedCode)) {
    throw new Error('እባክዎ ትክክለኛ የመግቢያ ኮድ (ከ4 እስከ 48 ፊደላት/ቁጥሮች) ያስገቡ።');
  }
  const codeHash = await hashAccessCode(normalizedCode);
  const codeId = `ac_${codeHash.slice(0, 32)}`;
  return { normalizedCode, codeHash, codeId };
}

export async function hashDeptAccountPassword(
  salt: string,
  department: OfficialDepartment,
  usernameLower: string,
  password: string
): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`dtkm-dept-v1:${salt}:${department}:${usernameLower}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateRegistrationAccessCodePayload(input: {
  role: AccessCodeRole;
  department?: OfficialDepartment | '';
  codeDisplay: string;
  label?: string;
  maxUses: number;
  autoApprove?: boolean;
}) {
  if (!VALID_ACCESS_CODE_ROLES.includes(input.role)) {
    throw new Error('የመግቢያ ኮዱ ሚና ትክክል አይደለም።');
  }
  let department: OfficialDepartment | '' = '';
  if (input.role === 'department') {
    if (!input.department || !OFFICIAL_DEPARTMENTS_LIST.includes(input.department)) {
      throw new Error('ለክፍል መግቢያ ኮድ ከ7ቱ ክፍላት አንዱን መምረጥ አለብዎት።');
    }
    department = input.department;
  }
  const codeDisplay = normalizeAccessCodeInput(input.codeDisplay);
  if (codeDisplay.length < 4 || codeDisplay.length > 48 || !/^[A-Z0-9_-]+$/.test(codeDisplay)) {
    throw new Error('የመግቢያ ኮዱ ከ4 እስከ 48 የእንግሊዝኛ ፊደላት/ቁጥሮች ወይም (-) መሆን አለበት።');
  }
  const label = sanitizeText(input.label || '', 120);
  const maxUses = Math.trunc(Number(input.maxUses));
  if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 5000) {
    throw new Error('የአጠቃቀም ብዛት ከ1 እስከ 5000 መሆን አለበት።');
  }
  const autoApprove =
    input.role === 'department' || input.role === 'parent'
      ? true
      : Boolean(input.autoApprove);

  return {
    role: input.role,
    department,
    codeDisplay,
    label,
    maxUses,
    autoApprove,
    status: 'active' as AccessCodeStatus,
  };
}

export function validateDepartmentAccountPayload(input: {
  department: OfficialDepartment;
  username: string;
  password: string;
  fullName: string;
  roleTitle: string;
  phone?: string;
}) {
  if (!OFFICIAL_DEPARTMENTS_LIST.includes(input.department)) {
    throw new Error('የተመረጠው ክፍል ትክክል አይደለም።');
  }
  const { username, usernameLower } = validateAndNormalizeUsername(input.username);
  const pw = (input.password || '').trim();
  if (pw.length < 4 || pw.length > 64) {
    throw new Error('የይለፍ ቃል (Password) ከ4 እስከ 64 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
  }
  const fullName = sanitizeText(input.fullName || '', 120);
  if (fullName.length < 2) {
    throw new Error('እባክዎ ሙሉ ስምዎን (ቢያንስ 2 ፊደላት) ያስገቡ።');
  }
  const roleTitle = sanitizeText(input.roleTitle || '', 100) || 'የክፍል አገልጋይ';
  if (roleTitle.length < 2) {
    throw new Error('እባክዎ የአገልግሎት ድርሻዎን / ማዕረግዎን ያስገቡ።');
  }
  const rawPhone = (input.phone || '').trim();
  const phone = rawPhone ? sanitizeText(rawPhone, 24) : '';
  const accountId = `dep_${input.department}__${usernameLower}`;
  const virtualEmail = `${accountId}@dtkm.local`;

  return {
    department: input.department,
    username,
    usernameLower,
    fullName,
    roleTitle,
    phone,
    accountId,
    virtualEmail,
    status: 'approved' as DepartmentAccountStatus,
  };
}



