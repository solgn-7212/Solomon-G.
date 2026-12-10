import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  Award,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Edit3,
  FileText,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import {
  ACADEMIC_YEARS,
  CLASS_LEVEL_LABELS,
  computeAnnualSummary,
  createEmptySubjectScores,
  getGradeStatusLabel,
  getSubjectLabel,
  getSubjectsForClass,
  getSubjectShortLabel,
  normalizeClassLevel,
  useClassCurricula,
} from '../data/educationCurriculum';
import {
  createExam,
  createStudentResult,
  deleteExam,
  deleteExamSubmission,
  deleteStudentResult,
  searchStudentDirectoryServer,
  subscribeExamsForStaff,
  subscribeStudentResultsForStaff,
  subscribeSubmissionsForStaff,
  syncSubmissionToAnnualResult,
  updateExam,
  updateExamSubmissionGrade,
  updateStudentResult,
} from '../services/firestoreService';
import {
  AnnualSubjectKey,
  ClassLevelKey,
  Exam,
  ExamClassLevel,
  ExamQuestion,
  ExamStatus,
  ExamSubmission,
  ExamSubmissionStatus,
  MemberRegistration,
  StudentAccount,
  StudentAnnualResult,
  StudentDirectoryEntry,
  SubjectScoresMap,
} from '../types';

interface EducationExamManagerProps {
  user: User;
  isBootstrapped: boolean;
  registrations?: MemberRegistration[];
  studentAccounts?: StudentAccount[];
  studentDirectory?: StudentDirectoryEntry[];
  initialSubTab?: ManagerSubTab;
}

type ManagerSubTab = 'builder' | 'submissions' | 'gradebook';

const OPTION_PREFIXES = ['ሀ', 'ለ', 'ሐ', 'መ', 'ሠ'];

const EXAM_STATUS_LABELS: Record<ExamStatus, { label: string; dot: string; color: string }> = {
  draft: { label: 'ረቂቅ (ያልታተመ)', dot: '○', color: 'text-[#9A3412]' },
  published: { label: 'ለተማሪዎች ክፍት', dot: '●', color: 'text-emerald-800' },
  closed: { label: 'የተዘጋ', dot: '■', color: 'text-[#7D6C57]' },
};

function createBlankQuestion(index: number): ExamQuestion {
  return {
    id: `q_${Date.now()}_${index + 1}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    points: 1,
  };
}

function toLocalDatetimeInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeInputValue(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString();
}

function formatScheduledDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('am-ET', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export function EducationExamManager({
  user,
  isBootstrapped,
  registrations = [],
  studentAccounts = [],
  studentDirectory = [],
  initialSubTab = 'builder',
}: EducationExamManagerProps) {
  const [subTab, setSubTab] = useState<ManagerSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<ExamSubmission[]>([]);
  const [results, setResults] = useState<StudentAnnualResult[]>([]);
  const [loading, setLoading] = useState(true);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Unified class filter at the top for effortless navigation
  const PAGE_SIZE = 50;
  const [selectedClass, setSelectedClass] = useState<'all' | ClassLevelKey>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<'all' | AnnualSubjectKey>('all');
  const [subSearch, setSubSearch] = useState('');
  const [subExamFilter, setSubExamFilter] = useState<string>('all');
  const [gradeYearFilter, setGradeYearFilter] = useState<string>('2019 ዓ.ም.');
  const [gradeSearch, setGradeSearch] = useState('');
  const [subPage, setSubPage] = useState(0);
  const [gradePages, setGradePages] = useState<Partial<Record<ClassLevelKey, number>>>({});

  // Exam Form State
  const [examFormOpen, setExamFormOpen] = useState(false);
  const [examAdvancedOpen, setExamAdvancedOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [exTitle, setExTitle] = useState('');
  const [exYear, setExYear] = useState<string>('2019 ዓ.ም.');
  const [exSubject, setExSubject] = useState<AnnualSubjectKey>('doctrine');
  const [exClassLevel, setExClassLevel] = useState<ExamClassLevel>('kedamay');
  const [exDuration, setExDuration] = useState<number>(30);
  const [exStatus, setExStatus] = useState<ExamStatus>('published');
  const [exScheduleMode, setExScheduleMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [exScheduledStartAt, setExScheduledStartAt] = useState<string>('');
  const [exInstructions, setExInstructions] = useState(
    'እያንዳንዱን ጥያቄ በጥሞና አንብበው ትክክለኛውን መልስ ይምረጡ። ውጤት ከ100 ነጥብ ይሠላል።'
  );
  const [exQuestions, setExQuestions] = useState<ExamQuestion[]>([createBlankQuestion(0)]);
  const [exSharedEmails, setExSharedEmails] = useState('');

  // Inline Submission Grade Edit State
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editSubScore, setEditSubScore] = useState<number>(0);
  const [editSubStatus, setEditSubStatus] = useState<ExamSubmissionStatus>('graded');
  const [editSubNote, setEditSubNote] = useState('');
  const [syncingSubId, setSyncingSubId] = useState<string | null>(null);

  // Gradebook Form & 100k Server Student Picker State
  const [resultFormOpen, setResultFormOpen] = useState(false);
  const [resStudentSearch, setResStudentSearch] = useState('');
  const [debouncedPickerSearch, setDebouncedPickerSearch] = useState('');
  const [serverPickerStudents, setServerPickerStudents] = useState<StudentDirectoryEntry[]>([]);
  const [serverPickerCursor, setServerPickerCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [serverPickerHasMore, setServerPickerHasMore] = useState(false);
  const [loadingPickerServer, setLoadingPickerServer] = useState(false);
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [resYear, setResYear] = useState<string>('2019 ዓ.ም.');
  const [resClassLevel, setResClassLevel] = useState<ClassLevelKey>('kedamay');
  const [resStudentUid, setResStudentUid] = useState('');
  const [resStudentEmail, setResStudentEmail] = useState('');
  const [resStudentName, setResStudentName] = useState('');
  const [resBaptismalName, setResBaptismalName] = useState('');
  const [resScores, setResScores] = useState<SubjectScoresMap>(createEmptySubjectScores('kedamay'));
  const [resRemarks, setResRemarks] = useState('');
  const [resSharedEmails, setResSharedEmails] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPickerSearch(resStudentSearch);
    }, 280);
    return () => clearTimeout(timer);
  }, [resStudentSearch]);

  useEffect(() => {
    if (!resultFormOpen || !user?.email) return;
    const q = debouncedPickerSearch.trim();
    if (!q) {
      setServerPickerStudents([]);
      setServerPickerCursor(null);
      setServerPickerHasMore(false);
      return;
    }
    let cancelled = false;
    setLoadingPickerServer(true);
    searchStudentDirectoryServer({
      searchQuery: q,
      pageSize: 24,
      cursor: null,
    })
      .then((res) => {
        if (cancelled) return;
        setServerPickerStudents(res.items);
        setServerPickerCursor(res.lastDoc);
        setServerPickerHasMore(res.hasMore);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPickerServer(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resultFormOpen, user?.email, debouncedPickerSearch]);

  const handleLoadMorePickerStudents = async () => {
    if (loadingPickerServer || !serverPickerCursor) return;
    setLoadingPickerServer(true);
    try {
      const res = await searchStudentDirectoryServer({
        searchQuery: debouncedPickerSearch.trim(),
        pageSize: 24,
        cursor: serverPickerCursor,
      });
      setServerPickerStudents((prev) => {
        const seen = new Set(prev.map((x) => x.studentUid));
        const next = [...prev];
        for (const item of res.items) {
          if (!seen.has(item.studentUid)) {
            seen.add(item.studentUid);
            next.push(item);
          }
        }
        return next;
      });
      setServerPickerCursor(res.lastDoc);
      setServerPickerHasMore(res.hasMore);
    } catch {
      // ignore transient error
    } finally {
      setLoadingPickerServer(false);
    }
  };

  useEffect(() => {
    setSubPage(0);
  }, [subExamFilter, selectedClass, subSearch]);

  useEffect(() => {
    setGradePages({});
  }, [gradeYearFilter, selectedClass, gradeSearch]);

  useEffect(() => {
    const email = user?.email;
    if (!email) {
      setLoading(false);
      return;
    }

    setLoading(true);
    let done = 0;
    const markDone = () => {
      done += 1;
      if (done >= 3) setLoading(false);
    };

    const unsubExams = subscribeExamsForStaff(
      email,
      isBootstrapped,
      (items) => {
        setExams(items);
        markDone();
      },
      (err) => {
        setActionError(err.message);
        markDone();
      }
    );

    const unsubSubs = subscribeSubmissionsForStaff(
      email,
      isBootstrapped,
      (items) => {
        setSubmissions(items);
        markDone();
      },
      (err) => {
        setActionError(err.message);
        markDone();
      }
    );

    const unsubResults = subscribeStudentResultsForStaff(
      email,
      isBootstrapped,
      (items) => {
        setResults(items);
        markDone();
      },
      (err) => {
        setActionError(err.message);
        markDone();
      }
    );

    return () => {
      unsubExams();
      unsubSubs();
      unsubResults();
    };
  }, [user?.email, isBootstrapped]);

  const clearFeedback = () => {
    setActionError(null);
    setActionNotice(null);
  };

  const buildStaffEmails = (extraRaw: string): string[] => {
    const extras = extraRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(
      new Set([user.email || '', BOOTSTRAPPED_ADMIN_EMAIL, ...extras].filter(Boolean))
    ).slice(0, 10);
  };

  const approvedStudents = useMemo(() => {
    const byUid = new Map<
      string,
      {
        pickerId: string;
        uid: string;
        fullName: string;
        baptismalName: string;
        contact: string;
        ageGroup: ClassLevelKey;
      }
    >();

    // 1. Safe non-PII studentDirectory (accessible to both Super Admin and Education Dept staff)
    for (const dir of studentDirectory) {
      if (dir.status !== 'approved') continue;
      byUid.set(dir.studentUid, {
        pickerId: `dir:${dir.studentUid}`,
        uid: dir.studentUid,
        fullName: dir.fullName,
        baptismalName: dir.baptismalName || '',
        contact: '',
        ageGroup: normalizeClassLevel(dir.classLevel),
      });
    }

    // 1b. Merge server-searched students (100k directory lookup)
    for (const dir of serverPickerStudents) {
      if (dir.status !== 'approved') continue;
      if (!byUid.has(dir.studentUid)) {
        byUid.set(dir.studentUid, {
          pickerId: `dir:${dir.studentUid}`,
          uid: dir.studentUid,
          fullName: dir.fullName,
          baptismalName: dir.baptismalName || '',
          contact: '',
          ageGroup: normalizeClassLevel(dir.classLevel),
        });
      }
    }

    // 2. Full studentAccounts (accessible to Super Admin, enriches contact info)
    for (const s of studentAccounts) {
      if (s.status !== 'approved') continue;
      byUid.set(s.id, {
        pickerId: `acc:${s.id}`,
        uid: s.id,
        fullName: s.fullName,
        baptismalName: s.baptismalName || '',
        contact: s.phone,
        ageGroup: normalizeClassLevel(s.ageGroup),
      });
    }

    // 3. Approved Google Auth registrations (optional)
    const extraGoogle: Array<{
      pickerId: string;
      uid: string;
      fullName: string;
      baptismalName: string;
      contact: string;
      ageGroup: ClassLevelKey;
    }> = [];
    for (const r of registrations) {
      if (r.status !== 'approved' && r.status !== 'reviewed') continue;
      const uid = r.applicantUid || '';
      if (uid && byUid.has(uid)) continue;
      extraGoogle.push({
        pickerId: `reg:${r.id}`,
        uid,
        fullName: r.fullName,
        baptismalName: r.baptismalName || '',
        contact: r.email || r.phone,
        ageGroup: normalizeClassLevel(r.ageGroup),
      });
    }

    return [...Array.from(byUid.values()), ...extraGoogle].sort((a, b) =>
      a.fullName.localeCompare(b.fullName)
    );
  }, [studentDirectory, serverPickerStudents, studentAccounts, registrations]);

  const searchableStudents = useMemo(() => {
    const q = resStudentSearch.trim().toLowerCase();
    const digitsOnly = q.replace(/\D/g, '');
    const list = approvedStudents.filter((st) => {
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.baptismalName.toLowerCase().includes(q) ||
        st.contact.toLowerCase().includes(q) ||
        st.uid.toLowerCase().includes(q) ||
        (digitsOnly.length >= 6 && st.uid.includes(digitsOnly))
      );
    });
    return list.slice(0, 24);
  }, [approvedStudents, resStudentSearch]);

  const curricula = useClassCurricula();

  const activeCurriculum = useMemo(
    () =>
      selectedClass === 'all'
        ? null
        : curricula.find((c) => c.key === selectedClass) || null,
    [curricula, selectedClass]
  );

  // Filtered Exams
  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      if (filterYear !== 'all' && ex.academicYear !== filterYear) return false;
      if (
        selectedClass !== 'all' &&
        ex.classLevel !== 'all' &&
        normalizeClassLevel(ex.classLevel) !== selectedClass
      ) {
        return false;
      }
      if (filterSubject !== 'all' && ex.subject !== filterSubject) return false;
      return true;
    });
  }, [exams, filterYear, selectedClass, filterSubject]);

  // Filtered Submissions
  const filteredSubmissions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return submissions.filter((s) => {
      if (subExamFilter !== 'all' && s.examId !== subExamFilter) return false;
      if (
        selectedClass !== 'all' &&
        s.classLevel !== 'all' &&
        normalizeClassLevel(s.classLevel) !== selectedClass
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.studentEmail.toLowerCase().includes(q) ||
        s.examTitle.toLowerCase().includes(q) ||
        getSubjectLabel(s.subject).toLowerCase().includes(q)
      );
    });
  }, [submissions, subExamFilter, selectedClass, subSearch]);

  const subTotalPages = Math.max(1, Math.ceil(filteredSubmissions.length / PAGE_SIZE));
  const pagedSubmissions = useMemo(() => {
    const safePage = Math.min(subPage, subTotalPages - 1);
    const start = safePage * PAGE_SIZE;
    return filteredSubmissions.slice(start, start + PAGE_SIZE);
  }, [filteredSubmissions, subPage, subTotalPages]);

  // Filtered Annual Results
  const filteredResults = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    return results.filter((r) => {
      if (gradeYearFilter !== 'all' && r.academicYear !== gradeYearFilter) return false;
      if (
        selectedClass !== 'all' &&
        normalizeClassLevel(r.classLevel) !== selectedClass
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.baptismalName.toLowerCase().includes(q) ||
        r.studentEmail.toLowerCase().includes(q)
      );
    });
  }, [results, gradeYearFilter, selectedClass, gradeSearch]);

  const avgFilteredScore = useMemo(() => {
    if (filteredResults.length === 0) return 0;
    const sum = filteredResults.reduce((acc, r) => acc + (r.averageOutOf100 || 0), 0);
    return Math.round((sum / filteredResults.length) * 10) / 10;
  }, [filteredResults]);

  const draftTotalPoints = useMemo(
    () => exQuestions.reduce((acc, q) => acc + Math.max(1, Number(q.points) || 1), 0),
    [exQuestions]
  );

  const examFormSubjects = useMemo(
    () => {
      void curricula;
      return getSubjectsForClass(exClassLevel);
    },
    [curricula, exClassLevel]
  );

  const resultFormSubjects = useMemo(
    () => curricula.find((c) => c.key === resClassLevel)?.subjects || [],
    [curricula, resClassLevel]
  );

  const liveResultSummary = useMemo(
    () => {
      void curricula;
      return computeAnnualSummary(resScores, resClassLevel);
    },
    [curricula, resScores, resClassLevel]
  );

  const handleClassSelect = (nextCls: 'all' | ClassLevelKey) => {
    setSelectedClass(nextCls);
    if (
      nextCls !== 'all' &&
      filterSubject !== 'all' &&
      !getSubjectsForClass(nextCls).some((s) => s.key === filterSubject)
    ) {
      setFilterSubject('all');
    }
  };

  // --- Exam Builder Actions ---
  const openNewExam = () => {
    clearFeedback();
    setEditingExamId(null);
    setExamAdvancedOpen(false);
    setExTitle('');
    setExYear('2019 ዓ.ም.');
    const initialClass: ExamClassLevel =
      selectedClass !== 'all' ? selectedClass : 'kedamay';
    setExClassLevel(initialClass);
    const classSubjects = getSubjectsForClass(initialClass);
    const preferredSubject =
      filterSubject !== 'all' && classSubjects.some((s) => s.key === filterSubject)
        ? filterSubject
        : classSubjects[0]?.key || 'doctrine';
    setExSubject(preferredSubject);
    setExDuration(30);
    setExStatus('published');
    setExScheduleMode('immediate');
    setExScheduledStartAt('');
    setExInstructions(
      'እያንዳንዱን ጥያቄ በጥሞና አንብበው ትክክለኛውን መልስ ይምረጡ። ውጤት ከ100 ነጥብ ይሠላል።'
    );
    setExQuestions([createBlankQuestion(0)]);
    setExSharedEmails('');
    setExamFormOpen(true);
  };

  const openEditExam = (ex: Exam) => {
    clearFeedback();
    setEditingExamId(ex.id);
    setExamAdvancedOpen(false);
    setExTitle(ex.title);
    setExYear(ex.academicYear);
    setExSubject(ex.subject);
    setExClassLevel(ex.classLevel);
    setExDuration(ex.durationMinutes);
    setExStatus(ex.status);
    const localDt = toLocalDatetimeInputValue(ex.scheduledStartAt);
    setExScheduleMode(localDt ? 'scheduled' : 'immediate');
    setExScheduledStartAt(localDt);
    setExInstructions(ex.instructions);
    setExQuestions(
      ex.questions.length > 0
        ? ex.questions.map((q) => ({ ...q, options: [...q.options] }))
        : [createBlankQuestion(0)]
    );
    const extras = (ex.staffEmails || []).filter(
      (em) =>
        em.toLowerCase() !== (user.email || '').toLowerCase() &&
        em.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    setExSharedEmails(extras.join(', '));
    setExamFormOpen(true);
  };

  const handleQuestionChange = (idx: number, patch: Partial<ExamQuestion>) => {
    setExQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const handleOptionChange = (qIdx: number, optIdx: number, val: string) => {
    setExQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleAddOption = (qIdx: number) => {
    setExQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length >= 5) return q;
        return { ...q, options: [...q.options, ''] };
      })
    );
  };

  const handleRemoveOption = (qIdx: number, optIdx: number) => {
    setExQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx || q.options.length <= 2) return q;
        const nextOpts = q.options.filter((_, oi) => oi !== optIdx);
        const nextCorrect = Math.min(q.correctIndex, nextOpts.length - 1);
        return { ...q, options: nextOpts, correctIndex: nextCorrect };
      })
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setSaving(true);
    try {
      const scheduledIso =
        exScheduleMode === 'scheduled'
          ? fromLocalDatetimeInputValue(exScheduledStartAt)
          : '';
      if (exScheduleMode === 'scheduled' && !scheduledIso) {
        throw new Error('እባክዎ ፈተናው የሚጀምርበትን ቀንና ሰዓት ይምረጡ።');
      }
      const payload = {
        title: exTitle,
        academicYear: exYear,
        subject: exSubject,
        classLevel: exClassLevel,
        durationMinutes: exDuration,
        status: exStatus,
        scheduledStartAt: scheduledIso,
        instructions: exInstructions,
        questions: exQuestions,
        staffEmails: buildStaffEmails(exSharedEmails),
      };
      if (editingExamId) {
        await updateExam(editingExamId, payload);
        setActionNotice('ፈተናው በትክክል ታድሷል።');
      } else {
        await createExam(user.uid, payload);
        setActionNotice('አዲስ ፈተና በትክክል ተዘጋጅቷል።');
      }
      setExamFormOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ፈተናውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickExamStatus = async (ex: Exam, nextStatus: ExamStatus) => {
    clearFeedback();
    try {
      await updateExam(ex.id, {
        title: ex.title,
        academicYear: ex.academicYear,
        subject: ex.subject,
        classLevel: ex.classLevel,
        durationMinutes: ex.durationMinutes,
        status: nextStatus,
        scheduledStartAt: ex.scheduledStartAt || '',
        instructions: ex.instructions,
        questions: ex.questions,
        staffEmails: buildStaffEmails((ex.staffEmails || []).join(',')),
      });
      setActionNotice(
        `የ«${ex.title}» ሁኔታ ወደ «${EXAM_STATUS_LABELS[nextStatus].label}» ተቀይሯል።`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ሁኔታውን መቀየር አልተቻለም።');
    }
  };

  // --- Submission Review & Sync Actions ---
  const openEditSubmission = (sub: ExamSubmission) => {
    clearFeedback();
    setEditingSubId(sub.id);
    setEditSubScore(sub.scoreOutOf100);
    setEditSubStatus(sub.status);
    setEditSubNote(sub.teacherNote || '');
  };

  const handleSaveSubmissionGrade = async (sub: ExamSubmission) => {
    clearFeedback();
    setSaving(true);
    try {
      await updateExamSubmissionGrade(sub.id, {
        scoreOutOf100: editSubScore,
        status: editSubStatus,
        teacherNote: editSubNote,
        staffEmails: buildStaffEmails((sub.staffEmails || []).join(',')),
      });
      setEditingSubId(null);
      setActionNotice(`የ${sub.studentName} የፈተና ውጤት (${editSubScore}/100) ተቀምጧል።`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ውጤቱን ማስተካከል አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncSubmissionToAnnual = async (sub: ExamSubmission) => {
    clearFeedback();
    setSyncingSubId(sub.id);
    try {
      const matchedStudent = approvedStudents.find(
        (st) =>
          (sub.studentUid && st.uid === sub.studentUid) ||
          (sub.studentEmail && st.contact === sub.studentEmail)
      );
      await syncSubmissionToAnnualResult(
        user.uid,
        sub,
        results,
        buildStaffEmails((sub.staffEmails || []).join(',')),
        matchedStudent?.ageGroup
      );
      setActionNotice(
        `የ${sub.studentName} የ${getSubjectLabel(sub.subject)} ውጤት (${sub.scoreOutOf100}/100) ወደ ${sub.academicYear} የውጤት መዝገብ ተላልፏል።`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ውጤቱን ማስተላለፍ አልተቻለም።');
    } finally {
      setSyncingSubId(null);
    }
  };

  // --- Gradebook Actions ---
  const openNewResult = () => {
    clearFeedback();
    setEditingResultId(null);
    setResStudentSearch('');
    setResYear(gradeYearFilter !== 'all' ? gradeYearFilter : '2019 ዓ.ም.');
    const initialClass: ClassLevelKey =
      selectedClass !== 'all' ? selectedClass : 'kedamay';
    setResClassLevel(initialClass);
    setResStudentUid('');
    setResStudentEmail('');
    setResStudentName('');
    setResBaptismalName('');
    setResScores(createEmptySubjectScores(initialClass));
    setResRemarks('');
    setResSharedEmails('');
    setResultFormOpen(true);
  };

  const openEditResult = (res: StudentAnnualResult) => {
    clearFeedback();
    setEditingResultId(res.id);
    setResStudentSearch('');
    setResYear(res.academicYear);
    setResClassLevel(normalizeClassLevel(res.classLevel));
    setResStudentUid(res.studentUid || '');
    setResStudentEmail(res.studentEmail || '');
    setResStudentName(res.studentName);
    setResBaptismalName(res.baptismalName || '');
    setResScores({ ...res.scores });
    setResRemarks(res.remarks || '');
    const extras = (res.staffEmails || []).filter(
      (em) =>
        em.toLowerCase() !== (user.email || '').toLowerCase() &&
        em.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
    );
    setResSharedEmails(extras.join(', '));
    setResultFormOpen(true);
  };

  const handleSelectRegisteredStudent = (pickerId: string) => {
    const found = approvedStudents.find((r) => r.pickerId === pickerId);
    if (!found) return;
    const normalized = normalizeClassLevel(found.ageGroup);
    setResStudentName(found.fullName);
    setResBaptismalName(found.baptismalName || '');
    setResStudentEmail(found.contact || '');
    setResStudentUid(found.uid || '');
    setResClassLevel(normalized);
    if (!editingResultId) {
      setResScores(createEmptySubjectScores(normalized));
    }
  };

  const handleSaveStudentResult = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setSaving(true);
    try {
      const payload = {
        academicYear: resYear,
        studentUid: resStudentUid,
        studentEmail: resStudentEmail,
        studentName: resStudentName,
        baptismalName: resBaptismalName,
        classLevel: resClassLevel,
        scores: resScores,
        remarks: resRemarks,
        staffEmails: buildStaffEmails(resSharedEmails),
      };
      if (editingResultId) {
        await updateStudentResult(editingResultId, user.uid, payload);
        setActionNotice(`የ${resStudentName} የ${CLASS_LEVEL_LABELS[resClassLevel]} ውጤት ታድሷል።`);
      } else {
        await createStudentResult(user.uid, payload);
        setActionNotice(`የ${resStudentName} የ${CLASS_LEVEL_LABELS[resClassLevel]} ውጤት ተመዝግቧል።`);
      }
      setResultFormOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'የተማሪውን ውጤት ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async (
    kind: 'exam' | 'submission' | 'result',
    id: string
  ) => {
    clearFeedback();
    try {
      if (kind === 'exam') await deleteExam(id);
      if (kind === 'submission') await deleteExamSubmission(id);
      if (kind === 'result') await deleteStudentResult(id);
      setConfirmDeleteKey(null);
      setActionNotice('መረጃው ተሰርዟል።');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'መረጃውን ማጥፋት አልተቻለም።');
    }
  };

  return (
    <div className="space-y-5">
      {/* Unified Compact Toolbar: Workflow Tabs + Class Select + Primary Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3 print:hidden">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFE5CD]/70 border border-[#D4C29E] rounded-md self-start"
          role="tablist"
          aria-label="Exam Management Sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'builder'}
            onClick={() => {
              clearFeedback();
              setSubTab('builder');
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'builder'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#3D3329] hover:text-[#1F1915]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>ፈተናዎች</span>
            <span className="font-mono text-xs tabular-nums opacity-85">({filteredExams.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'submissions'}
            onClick={() => {
              clearFeedback();
              setSubTab('submissions');
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'submissions'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#3D3329] hover:text-[#1F1915]'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>የተማሪ መልሶች</span>
            <span className="font-mono text-xs tabular-nums opacity-85">
              ({filteredSubmissions.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'gradebook'}
            onClick={() => {
              clearFeedback();
              setSubTab('gradebook');
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'gradebook'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#3D3329] hover:text-[#1F1915]'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>የውጤት መዝገብ</span>
            <span className="font-mono text-xs tabular-nums opacity-85">
              ({filteredResults.length})
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Filter by Class Level"
            value={selectedClass}
            onChange={(e) => handleClassSelect(e.target.value as 'all' | ClassLevelKey)}
            className="px-3 py-2 text-xs sm:text-sm font-medium bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
          >
            <option value="all">ሁሉም ክፍሎች</option>
            {curricula.map((cls) => (
              <option key={cls.key} value={cls.key}>
                {cls.labelAm}
              </option>
            ))}
          </select>

          {subTab === 'gradebook' ? (
            <button
              type="button"
              onClick={openNewResult}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>የተማሪ ውጤት መዝግብ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSubTab('builder');
                openNewExam();
              }}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>አዲስ ፈተና አዘጋጅ</span>
            </button>
          )}
        </div>
      </div>

      {/* Quiet Unboxed Context Metadata */}
      {(activeCurriculum || filteredResults.length > 0) && (
        <div className="text-xs text-[#5C4E3D] flex flex-wrap items-center justify-between gap-2 px-1 print:hidden">
          {activeCurriculum ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold text-[#8B1E1E]">
                {activeCurriculum.labelAm} ({activeCurriculum.subjects.length} ትምህርቶች)፦
              </span>
              {activeCurriculum.subjects.map((s, idx) => (
                <React.Fragment key={s.key}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>{s.labelAm}</span>
                </React.Fragment>
              ))}
            </div>
          ) : (
            <span>ውጤት፡ /100</span>
          )}
          {filteredResults.length > 0 && (
            <span className="font-mono tabular-nums font-semibold text-[#0B53A6]">
              አማካይ ውጤት {avgFilteredScore}/100
            </span>
          )}
        </div>
      )}

      {/* Alerts */}
      {actionError && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-sm p-3.5">
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="border border-emerald-700/30 bg-emerald-50/80 text-emerald-900 rounded-md text-sm p-3.5">
          {actionNotice}
        </div>
      )}

      {/* =====================================================================
          TAB 1: EXAMS (BUILDER & LIST)
         ===================================================================== */}
      {subTab === 'builder' && (
        <div className="space-y-5">
          {/* Simple Filter Row */}
          {!examFormOpen && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
              >
                <option value="all">ሁሉም ዓመታት</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value as 'all' | AnnualSubjectKey)}
                className="px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
              >
                <option value="all">ሁሉም ትምህርቶች</option>
                {getSubjectsForClass(selectedClass).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.labelAm}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Simplified Exam Editor Form */}
          {examFormOpen && (
            <form
              onSubmit={handleSaveExam}
              className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFCFAF]">
                <h3 className="text-base font-bold text-[#0B53A6]">
                  {editingExamId ? 'ፈተናውን አስተካክል' : 'አዲስ ፈተና አዘጋጅ'}
                </h3>
                <span className="text-xs font-mono text-[#5C4E3D] tabular-nums">
                  {exQuestions.length} ጥያቄዎች · ጠቅላላ ነጥብ {draftTotalPoints} → /100
                </span>
              </div>

              {/* Step 1: Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                    1. የትምህርት ክፍል *
                  </label>
                  <select
                    value={exClassLevel === 'all' ? 'all' : normalizeClassLevel(exClassLevel)}
                    onChange={(e) => {
                      const nextClass = e.target.value as ExamClassLevel;
                      setExClassLevel(nextClass);
                      const allowed = getSubjectsForClass(nextClass);
                      if (allowed.length > 0 && !allowed.some((s) => s.key === exSubject)) {
                        setExSubject(allowed[0].key);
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
                  <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                    2. የትምህርቱ ዓይነት *
                  </label>
                  <select
                    value={exSubject}
                    onChange={(e) => setExSubject(e.target.value as AnnualSubjectKey)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                  >
                    {examFormSubjects.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.labelAm}
                      </option>
                    ))}
                    {!examFormSubjects.some((s) => s.key === exSubject) && (
                      <option value={exSubject}>{getSubjectLabel(exSubject)}</option>
                    )}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                    3. የፈተናው ርዕስ *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    placeholder="ለምሳሌ፡ የ2019 ዓ.ም. የትምህርተ ሃይማኖት አጋማሽ ፈተና"
                    value={exTitle}
                    onChange={(e) => setExTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የትምህርት ዘመን
                  </label>
                  <select
                    value={exYear}
                    onChange={(e) => setExYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የፈተና ጊዜ (ደቂቃ)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={exDuration}
                    onChange={(e) => setExDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono tabular-nums text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    ሁኔታ
                  </label>
                  <select
                    value={exStatus}
                    onChange={(e) => setExStatus(e.target.value as ExamStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                  >
                    <option value="published">ለተማሪዎች ክፍት (ይታተም)</option>
                    <option value="draft">ረቂቅ (ለጊዜው የተደበቀ)</option>
                    <option value="closed">የተዘጋ</option>
                  </select>
                </div>
              </div>

              {/* Scheduled Start Date & Time Picker */}
              <div className="bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-md p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B53A6] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>የፈተና መጀመሪያ ሰዓት (ቀጠሮ)</span>
                  </span>
                  <span className="text-[11px] text-[#5C4E3D]">
                    በቀጠሮ ሲያዘጋጁ ተማሪዎች ሰዓቱ እስኪደርስ ቆጣሪ (Countdown) ይመለከታሉ
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1915] cursor-pointer">
                    <input
                      type="radio"
                      name="ex-schedule-mode"
                      checked={exScheduleMode === 'immediate'}
                      onChange={() => {
                        setExScheduleMode('immediate');
                        setExScheduledStartAt('');
                      }}
                      className="accent-[#0B53A6]"
                    />
                    <span>አሁኑኑ ክፍት ይሁን (ያለ ቀጠሮ)</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1915] cursor-pointer">
                    <input
                      type="radio"
                      name="ex-schedule-mode"
                      checked={exScheduleMode === 'scheduled'}
                      onChange={() => {
                        setExScheduleMode('scheduled');
                        if (!exScheduledStartAt) {
                          const defaultFuture = new Date(Date.now() + 60 * 60_000);
                          setExScheduledStartAt(
                            toLocalDatetimeInputValue(defaultFuture.toISOString())
                          );
                        }
                      }}
                      className="accent-[#0B53A6]"
                    />
                    <span>በተወሰነ ቀንና ሰዓት ይጀምር</span>
                  </label>
                </div>

                {exScheduleMode === 'scheduled' && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                    <label className="text-xs font-semibold text-[#4A3E31] shrink-0">
                      የሚጀምርበት ቀንና ሰዓት *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={exScheduledStartAt}
                      onChange={(e) => setExScheduledStartAt(e.target.value)}
                      className="px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono text-[#1F1915]"
                    />
                  </div>
                )}
              </div>

              {/* Optional Settings Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setExamAdvancedOpen((v) => !v)}
                  className="text-xs font-medium text-[#0B53A6] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {examAdvancedOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <span>ተጨማሪ ቅንብሮች (መመሪያ እና መምህራን ኢሜይል)</span>
                </button>

                {examAdvancedOpen && (
                  <div className="mt-3 pt-3 border-t border-[#DFCFAF] grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                        የፈተና መመሪያ ለተማሪዎች
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={exInstructions}
                        onChange={(e) => setExInstructions(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                        ሌሎች መምህራን ኢሜይል (በነጠላ ሰረዝ ይለዩ)
                      </label>
                      <input
                        type="text"
                        value={exSharedEmails}
                        onChange={(e) => setExSharedEmails(e.target.value)}
                        placeholder="teacher1@gmail.com, teacher2@gmail.com"
                        className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Clean Question List */}
              <div className="pt-3 border-t border-[#DFCFAF] space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#8B1E1E]">
                    ጥያቄዎች ({exQuestions.length} / 40)
                  </h4>
                  <span className="text-[11px] text-[#5C4E3D]">
                    ትክክለኛውን መልስ በክብ ምልክት ይምረጡ
                  </span>
                </div>

                <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-md">
                  {exQuestions.map((q, qIdx) => (
                    <div key={q.id} className="p-4 space-y-3 bg-[#FFFDF7]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#0B53A6] tabular-nums">
                          ጥያቄ {qIdx + 1}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="text-xs text-[#4A3E31] inline-flex items-center gap-1.5">
                            <span>ነጥብ:</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={q.points}
                              onChange={(e) =>
                                handleQuestionChange(qIdx, { points: Number(e.target.value) })
                              }
                              className="w-14 px-2 py-1 text-xs border border-[#D4C29E] rounded bg-[#FFFDF7] text-[#1F1915] font-mono tabular-nums"
                            />
                          </label>
                          {exQuestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                              }
                              className="text-xs text-[#8B1E1E] hover:underline cursor-pointer"
                            >
                              አስወግድ
                            </button>
                          )}
                        </div>
                      </div>

                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={500}
                        placeholder={`ጥያቄ ${qIdx + 1} እዚህ ይጻፉ *`}
                        value={q.prompt}
                        onChange={(e) => handleQuestionChange(qIdx, { prompt: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-[#FBF4E2]/40 border border-[#D4C29E] rounded-md text-[#1F1915] focus:bg-[#FFFDF7] focus:border-[#0B53A6] focus:outline-none"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct-${q.id}`}
                              checked={q.correctIndex === optIdx}
                              onChange={() =>
                                handleQuestionChange(qIdx, { correctIndex: optIdx })
                              }
                              aria-label={`ትክክለኛ መልስ ${optIdx + 1}`}
                              className="cursor-pointer accent-emerald-700 shrink-0"
                            />
                            <span className="text-xs font-bold text-[#4A3E31] w-4 shrink-0">
                              {OPTION_PREFIXES[optIdx] || optIdx + 1}.
                            </span>
                            <input
                              type="text"
                              required
                              maxLength={240}
                              placeholder={`ምርጫ ${OPTION_PREFIXES[optIdx] || optIdx + 1}`}
                              value={opt}
                              onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                              className={`flex-1 min-w-0 px-2.5 py-1.5 text-sm rounded-md text-[#1F1915] border ${
                                q.correctIndex === optIdx
                                  ? 'border-emerald-600 bg-emerald-50/50'
                                  : 'border-[#D4C29E] bg-[#FFFDF7]'
                              }`}
                            />
                            {q.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(qIdx, optIdx)}
                                className="text-xs text-[#7D6C57] hover:text-[#8B1E1E] px-1 cursor-pointer"
                                title="ምርጫ አስወግድ"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {q.options.length < 5 && (
                        <button
                          type="button"
                          onClick={() => handleAddOption(qIdx)}
                          className="text-xs font-medium text-[#0B53A6] hover:underline cursor-pointer"
                        >
                          + ተጨማሪ ምርጫ ጨምር
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={exQuestions.length >= 40}
                    onClick={() =>
                      setExQuestions((prev) => [...prev, createBlankQuestion(prev.length)])
                    }
                    className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ሌላ ጥያቄ ጨምር</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setExamFormOpen(false)}
                      className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                    >
                      ተው
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 cursor-pointer"
                    >
                      {saving
                        ? 'በማስቀመጥ ላይ...'
                        : editingExamId
                        ? 'ፈተናውን አድስ'
                        : 'ፈተናውን አስቀምጥ'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Exam List */}
          {loading ? (
            <div className="border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
              ፈተናዎች በመጫን ላይ ናቸው...
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="border border-[#DFCFAF] rounded-lg p-10 text-center space-y-2.5">
              <BookOpenCheck className="w-8 h-8 text-[#0B53A6]/60 mx-auto" />
              <p className="text-sm font-medium text-[#1F1915]">
                በዚህ ክፍል የተዘጋጀ ፈተና የለም።
              </p>
              <button
                type="button"
                onClick={openNewExam}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>የመጀመሪያውን ፈተና አዘጋጅ</span>
              </button>
            </div>
          ) : (
            <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FFFDF7]">
              {filteredExams.map((ex) => {
                const delKey = `exam-${ex.id}`;
                const st = EXAM_STATUS_LABELS[ex.status];
                const subCount = submissions.filter((s) => s.examId === ex.id).length;
                return (
                  <div
                    key={ex.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FBF4E2]/40 transition-colors"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D]">
                        <span className="font-semibold text-[#0B53A6]">
                          {CLASS_LEVEL_LABELS[ex.classLevel]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getSubjectLabel(ex.subject)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{ex.academicYear}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${st.color}`}>
                          {st.dot} {st.label}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-[#1F1915] truncate">
                        {ex.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4E3D] font-mono tabular-nums">
                        <span>{ex.questions.length} ጥያቄ</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.durationMinutes} ደቂቃ</span>
                        {ex.scheduledStartAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#8B1E1E] font-sans font-semibold">
                              <Clock className="w-3 h-3" />
                              መጀመሪያ፡ {formatScheduledDateTime(ex.scheduledStartAt)}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSubExamFilter(ex.id);
                            setSubTab('submissions');
                          }}
                          className="text-[#0B53A6] hover:underline cursor-pointer"
                        >
                          {subCount} የተማሪ መልሶች →
                        </button>
                      </div>
                    </div>

                    {confirmDeleteKey === delKey ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#8B1E1E]">እርግጠኛ ነዎት?</span>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete('exam', ex.id)}
                          className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                        >
                          አጥፋ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(null)}
                          className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                        >
                          ተው
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ex.status !== 'published' ? (
                          <button
                            type="button"
                            onClick={() => handleQuickExamStatus(ex, 'published')}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                          >
                            ክፈት
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickExamStatus(ex, 'closed')}
                            className="px-3 py-1.5 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] whitespace-nowrap cursor-pointer"
                          >
                            ዝጋ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditExam(ex)}
                          className="px-3 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>አስተካክል</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(delKey)}
                          className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                          title="አጥፋ"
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
      )}

      {/* =====================================================================
          TAB 2: STUDENT SUBMISSIONS & 1-CLICK GRADEBOOK SYNC
         ===================================================================== */}
      {subTab === 'submissions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <select
              value={subExamFilter}
              onChange={(e) => setSubExamFilter(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
            >
              <option value="all">ሁሉም ፈተናዎች</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({getSubjectShortLabel(ex.subject)})
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="የተማሪ ስም ወይም ፈተና ፈልግ..."
                className="pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md w-full sm:w-64"
              />
            </div>
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="border border-[#DFCFAF] rounded-lg p-10 text-center text-sm text-[#5C4E3D]">
              ገና የተሰጠ የኦንላይን ፈተና መልስ የለም።
            </div>
          ) : (
            <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FFFDF7] overflow-hidden">
              {pagedSubmissions.map((sub) => {
                const delKey = `sub-${sub.id}`;
                const isEditing = editingSubId === sub.id;
                return (
                  <div key={sub.id} className="p-4 sm:px-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4E3D]">
                          <span className="font-semibold text-[#0B53A6]">
                            {getSubjectLabel(sub.subject)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{sub.academicYear}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{sub.examTitle}</span>
                        </div>
                        <p className="text-sm sm:text-base font-bold text-[#1F1915]">
                          {sub.studentName}{' '}
                          <span className="text-xs font-normal text-[#5C4E3D] font-mono">
                            ({sub.studentEmail})
                          </span>
                        </p>
                        {sub.teacherNote && (
                          <p className="text-xs text-[#4A3E31] pt-0.5">
                            ማስታወሻ፡ {sub.teacherNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="text-right pr-2 border-r border-[#DFCFAF]">
                          <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#0B53A6]">
                            {sub.scoreOutOf100}
                            <span className="text-xs font-normal text-[#7D6C57]">/100</span>
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#5C4E3D]">
                            {sub.rawScore}/{sub.totalPoints} ጥሬ
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={syncingSubId === sub.id}
                          onClick={() => handleSyncSubmissionToAnnual(sub)}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          title="ይህንን ውጤት ወደ ተማሪው የክፍል ውጤት መዝገብ አስተላልፍ"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {syncingSubId === sub.id ? 'በመላክ ላይ...' : 'ወደ ውጤት መዝገብ ላክ'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingSubId(null) : openEditSubmission(sub)
                          }
                          className="px-3 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>አስተካክል</span>
                        </button>

                        {confirmDeleteKey === delKey ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete('submission', sub.id)}
                              className="px-2.5 py-1.5 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                            >
                              አጥፋ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="px-2.5 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                            >
                              ተው
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(delKey)}
                            className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                            title="አጥፋ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-md p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                            ውጤት (ከ100)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editSubScore}
                            onChange={(e) => setEditSubScore(Number(e.target.value))}
                            className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono tabular-nums text-[#1F1915]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                            ሁኔታ
                          </label>
                          <select
                            value={editSubStatus}
                            onChange={(e) =>
                              setEditSubStatus(e.target.value as ExamSubmissionStatus)
                            }
                            className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                          >
                            <option value="graded">ውጤት የተሰጠው</option>
                            <option value="submitted">የገባ</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                            የመምህር አስተያየት
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={500}
                              value={editSubNote}
                              onChange={(e) => setEditSubNote(e.target.value)}
                              placeholder="ማበረታቻ ወይም ማስታወሻ..."
                              className="flex-1 px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                            />
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleSaveSubmissionGrade(sub)}
                              className="px-4 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md cursor-pointer shrink-0"
                            >
                              አስቀምጥ
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {subTotalPages > 1 && (
                <div className="px-4 py-3 bg-[#FBF4E2]/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-mono tabular-nums text-[#4A3E31]">
                    ገጽ {subPage + 1} / {subTotalPages} ({filteredSubmissions.length} መልሶች)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={subPage === 0}
                      onClick={() => setSubPage((p) => Math.max(0, p - 1))}
                      className="px-3 py-1.5 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>ቀዳሚ ገጽ</span>
                    </button>
                    <button
                      type="button"
                      disabled={subPage >= subTotalPages - 1}
                      onClick={() => setSubPage((p) => Math.min(subTotalPages - 1, p + 1))}
                      className="px-3 py-1.5 font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>ቀጣይ ገጽ</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 3: SIMPLIFIED CLASS-SPECIFIC GRADEBOOK (/100 EACH)
         ===================================================================== */}
      {subTab === 'gradebook' && (
        <div className="space-y-5">
          {!resultFormOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={gradeYearFilter}
                  onChange={(e) => setGradeYearFilter(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
                >
                  <option value="all">ሁሉም ዓመታት</option>
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={gradeSearch}
                    onChange={(e) => setGradeSearch(e.target.value)}
                    placeholder="የተማሪ ስም ወይም ስልክ..."
                    className="pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md w-full sm:w-60"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={openNewResult}
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>አዲስ ውጤት መዝግብ</span>
              </button>
            </div>
          )}

          {/* Clean & Easy Grade Entry Form */}
          {resultFormOpen && (
            <form
              onSubmit={handleSaveStudentResult}
              className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 sm:p-6 space-y-5 print:hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFCFAF]">
                <h3 className="text-base font-bold text-[#0B53A6]">
                  {editingResultId
                    ? `የ${resStudentName} ውጤት ማስተካከያ (${CLASS_LEVEL_LABELS[resClassLevel]})`
                    : `አዲስ የተማሪ ውጤት መዝገብ (${CLASS_LEVEL_LABELS[resClassLevel]})`}
                </h3>
                <div className="text-xs font-mono tabular-nums text-[#4A3E31]">
                  ጠቅላላ፡{' '}
                  <strong className="text-[#0B53A6]">
                    {liveResultSummary.totalScore}/{liveResultSummary.maxTotalScore}
                  </strong>{' '}
                  · አማካይ፡{' '}
                  <strong className="text-emerald-800">
                    {liveResultSummary.averageOutOf100}/100
                  </strong>
                </div>
              </div>

              {/* Live Searchable Student Picker (links directly to Student Dashboard ID) */}
              <div className="bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-md p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#0B53A6] inline-flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5" />
                    <span>1. ተማሪ ይፈልጉና ይምረጡ (ውጤቱ በቀጥታ ለተማሪው ገጽ እንዲታይ) *</span>
                  </label>
                  {resStudentUid ? (
                    <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 rounded">
                      ተያይዟል: {resStudentUid}
                    </span>
                  ) : (
                    <span className="text-[11px] text-[#8B1E1E]">
                      ከታች ካሉት ተማሪዎች ይምረጡ (ስምና መለያ በራሱ ይሞላል)
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={resStudentSearch}
                    onChange={(e) => setResStudentSearch(e.target.value)}
                    placeholder="የተማሪ ስም፣ ስልክ (09...) ወይም Student ID (stu_...) ይጻፉ..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>

                {loadingPickerServer && searchableStudents.length === 0 ? (
                  <p className="text-xs text-[#5C4E3D]">
                    ተማሪን ከዳታቤዝ በመፈለግ ላይ...
                  </p>
                ) : approvedStudents.length === 0 && !resStudentSearch.trim() ? (
                  <p className="text-xs text-[#5C4E3D]">
                    የጸደቁ ተማሪዎች ገና አልተገኙም፤ ስልክ/ስም ይፈልጉ ወይም ከታች በእጅ ያስገቡ።
                  </p>
                ) : searchableStudents.length === 0 ? (
                  <p className="text-xs text-[#8B1E1E]">
                    «{resStudentSearch}» የሚል የተማሪ ስም ወይም መለያ አልተገኘም።
                  </p>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                      {searchableStudents.map((st) => {
                        const isSelected = Boolean(resStudentUid && st.uid === resStudentUid);
                        return (
                          <button
                            key={st.pickerId}
                            type="button"
                            onClick={() => {
                              handleSelectRegisteredStudent(st.pickerId);
                              setResStudentSearch(st.fullName);
                            }}
                            className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                                : 'bg-[#FFFDF7] border-[#DFCFAF] hover:bg-[#F3E7C9]/70 text-[#1F1915]'
                            }`}
                          >
                            <div className="text-xs font-bold truncate">{st.fullName}</div>
                            <div
                              className={`text-[11px] truncate ${
                                isSelected ? 'text-white/85' : 'text-[#5C4E3D]'
                              }`}
                            >
                              {CLASS_LEVEL_LABELS[st.ageGroup]}
                              {st.baptismalName ? ` · ${st.baptismalName}` : ''}
                            </div>
                            <div
                              className={`text-[10px] font-mono truncate mt-0.5 ${
                                isSelected ? 'text-amber-200' : 'text-[#7D6C57]'
                              }`}
                            >
                              {st.uid || st.contact || 'ID የለም'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {serverPickerHasMore && (
                      <button
                        type="button"
                        disabled={loadingPickerServer}
                        onClick={handleLoadMorePickerStudents}
                        className="text-xs font-semibold text-[#0B53A6] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {loadingPickerServer ? 'በመጫን ላይ...' : '+ ተጨማሪ ውጤቶችን ከዳታቤዝ ጫን'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                    የተማሪ ሙሉ ስም *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={resStudentName}
                    onChange={(e) => setResStudentName(e.target.value)}
                    placeholder="ሙሉ ስም"
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የክርስትና ስም
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={resBaptismalName}
                    onChange={(e) => setResBaptismalName(e.target.value)}
                    placeholder="ለምሳሌ፡ ገብረ ሚካኤል"
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የተማሪ መለያ (Student ID)
                  </label>
                  <input
                    type="text"
                    maxLength={128}
                    value={resStudentUid}
                    onChange={(e) => setResStudentUid(e.target.value)}
                    placeholder="stu_2519..."
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                    የትምህርት ክፍል *
                  </label>
                  <select
                    value={resClassLevel}
                    onChange={(e) => {
                      const nextClass = e.target.value as ClassLevelKey;
                      setResClassLevel(nextClass);
                      const nextDefaults = createEmptySubjectScores(nextClass);
                      setResScores((prev) => ({ ...nextDefaults, ...prev }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                  >
                    {curricula.map((cls) => (
                      <option key={cls.key} value={cls.key}>
                        {cls.labelAm} ({cls.subjects.length} ትምህርቶች)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የትምህርት ዘመን
                  </label>
                  <select
                    value={resYear}
                    onChange={(e) => setResYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                  >
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Direct /100 Subject Score Inputs */}
              <div className="bg-[#FBF4E2]/65 border border-[#DFCFAF] rounded-md p-4 space-y-3">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  2. የ{CLASS_LEVEL_LABELS[resClassLevel]} ትምህርቶች ውጤት (ከ100) *
                </p>
                {resultFormSubjects.length === 0 ? (
                  <div className="bg-[#FFFDF7] border border-dashed border-[#D4C29E] rounded-md p-4 text-center">
                    <p className="text-xs font-semibold text-[#8B1E1E]">
                      ለ{CLASS_LEVEL_LABELS[resClassLevel]} ገና የትምህርት ዓይነቶች አልተሞሉም።
                    </p>
                    <p className="text-[11px] text-[#5C4E3D] mt-1">
                      በቅድሚያ ከላይ በ«የየክፍሉ የትምህርት ዓይነቶች አስተዳደር» ውስጥ የዚህን ክፍል ትምህርቶች ይጨምሩ።
                    </p>
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 ${
                      resultFormSubjects.length >= 5
                        ? 'lg:grid-cols-5'
                        : resultFormSubjects.length === 4
                        ? 'lg:grid-cols-4'
                        : resultFormSubjects.length === 3
                        ? 'lg:grid-cols-3'
                        : 'lg:grid-cols-2'
                    } gap-3`}
                  >
                    {resultFormSubjects.map((subj) => (
                      <div
                        key={subj.key}
                        className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3"
                      >
                        <label className="block text-xs font-semibold text-[#1F1915] mb-1.5">
                          {subj.labelAm}
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            required
                            value={resScores[subj.key] ?? 0}
                            onChange={(e) =>
                              setResScores((prev) => ({
                                ...prev,
                                [subj.key]: Number(e.target.value),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-sm font-mono font-bold tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                          />
                          <span className="text-xs font-mono text-[#5C4E3D] shrink-0">/100</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Directly Visible Teacher Comments & Optional Contact/Sharing */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                    3. የመምህር አስተያየት እና ማበረታቻ (Comments — በተማሪው ገጽ ይታያል)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={resRemarks}
                    onChange={(e) => setResRemarks(e.target.value)}
                    placeholder="ስለ ተማሪው የትምህርት አቀባበልና ተሳትፎ አስተያየት ይጻፉ..."
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የተማሪ ስልክ ቁጥር / መለያ (አማራጭ)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={resStudentEmail}
                    onChange={(e) => setResStudentEmail(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono text-[#1F1915]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setResultFormOpen(false)}
                  className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
                >
                  ተው
                </button>
                <button
                  type="submit"
                  disabled={saving || resultFormSubjects.length === 0}
                  className="px-5 py-2 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'በማስቀመጥ ላይ...' : 'ውጤቱን አስቀምጥ'}
                </button>
              </div>
            </form>
          )}

          {/* Clean Class-Grouped Gradebook Tables */}
          {filteredResults.length === 0 ? (
            <div className="border border-[#DFCFAF] rounded-lg p-10 text-center space-y-2.5">
              <CheckCircle2 className="w-8 h-8 text-[#0B53A6]/50 mx-auto" />
              <p className="text-sm font-medium text-[#1F1915]">
                በዚህ ክፍል የተመዘገበ የተማሪ ውጤት የለም።
              </p>
              <button
                type="button"
                onClick={openNewResult}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ውጤት መዝግብ</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {curricula.map((cls) => {
                const classResults = filteredResults.filter(
                  (r) => normalizeClassLevel(r.classLevel) === cls.key
                );
                if (classResults.length === 0) return null;
                const maxClassTotal = cls.subjects.length * 100;
                const clsTotalPages = Math.max(1, Math.ceil(classResults.length / PAGE_SIZE));
                const clsPage = Math.min(gradePages[cls.key] ?? 0, clsTotalPages - 1);
                const pagedClassResults = classResults.slice(
                  clsPage * PAGE_SIZE,
                  (clsPage + 1) * PAGE_SIZE
                );

                return (
                  <div
                    key={cls.key}
                    className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-[#FBF4E2]/80 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0B53A6]">
                        {cls.labelAm} ({cls.subjects.length} ትምህርቶች)
                      </h3>
                      <span className="text-xs font-mono text-[#5C4E3D] tabular-nums">
                        {classResults.length} ተማሪዎች
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#FBF4E2]/45 border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                            <th className="py-2.5 px-4">ተማሪ</th>
                            <th className="py-2.5 px-3">ዘመን</th>
                            {cls.subjects.map((s) => (
                              <th key={s.key} className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                {s.shortLabelAm}
                              </th>
                            ))}
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">
                              ጠቅላላ (/{maxClassTotal})
                            </th>
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">
                              አማካይ (/100)
                            </th>
                            <th className="py-2.5 px-3 whitespace-nowrap">ውሳኔ</th>
                            <th className="py-2.5 px-3 text-right print:hidden">ተግባር</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DFCFAF]">
                          {pagedClassResults.map((res) => {
                            const delKey = `res-${res.id}`;
                            const summary = computeAnnualSummary(res.scores, cls.key);
                            const status = getGradeStatusLabel(summary.averageOutOf100);
                            const statusColor =
                              status.tone === 'emerald'
                                ? 'text-emerald-800'
                                : status.tone === 'blue'
                                ? 'text-[#0B53A6]'
                                : status.tone === 'amber'
                                ? 'text-[#9A3412]'
                                : 'text-[#8B1E1E]';

                            return (
                              <tr key={res.id} className="hover:bg-[#FBF4E2]/45">
                                <td className="py-2.5 px-4">
                                  <div className="font-bold text-[#1F1915]">{res.studentName}</div>
                                  <div className="text-[11px] text-[#5C4E3D] font-mono">
                                    {res.studentUid || res.studentEmail || res.baptismalName || '—'}
                                  </div>
                                  {res.remarks && (
                                    <div className="text-[11px] text-[#0B53A6] mt-0.5 line-clamp-1">
                                      አስተያየት፡ {res.remarks}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-xs text-[#7D6C57] tabular-nums whitespace-nowrap">
                                  {res.academicYear}
                                </td>
                                {cls.subjects.map((subj) => {
                                  const val = res.scores[subj.key] ?? 0;
                                  return (
                                    <td
                                      key={subj.key}
                                      className={`py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold ${
                                        val < 50 ? 'text-[#8B1E1E]' : 'text-[#1F1915]'
                                      }`}
                                    >
                                      {val}
                                    </td>
                                  );
                                })}
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#1F1915]">
                                  {summary.totalScore}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#0B53A6]">
                                  {summary.averageOutOf100}
                                </td>
                                <td
                                  className={`py-2.5 px-3 text-xs font-semibold whitespace-nowrap ${statusColor}`}
                                >
                                  {status.labelAm}
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                                  {confirmDeleteKey === delKey ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleConfirmDelete('result', res.id)}
                                        className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                      >
                                        አጥፋ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                      >
                                        ተው
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openEditResult(res)}
                                        className="p-1.5 bg-[#FBF4E2] border border-[#D4C29E] rounded hover:bg-[#F3E7C9] text-[#1F1915] cursor-pointer"
                                        title="አስተካክል"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(delKey)}
                                        className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded hover:bg-red-100/60 text-[#8B1E1E] cursor-pointer"
                                        title="አጥፋ"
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
                    {clsTotalPages > 1 && (
                      <div className="px-4 py-3 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
                        <span className="font-mono tabular-nums text-[#4A3E31]">
                          ገጽ {clsPage + 1} / {clsTotalPages} ({classResults.length} ተማሪዎች)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={clsPage === 0}
                            onClick={() =>
                              setGradePages((prev) => ({
                                ...prev,
                                [cls.key]: Math.max(0, clsPage - 1),
                              }))
                            }
                            className="px-3 py-1.5 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <span>ቀዳሚ</span>
                          </button>
                          <button
                            type="button"
                            disabled={clsPage >= clsTotalPages - 1}
                            onClick={() =>
                              setGradePages((prev) => ({
                                ...prev,
                                [cls.key]: Math.min(clsTotalPages - 1, clsPage + 1),
                              }))
                            }
                            className="px-3 py-1.5 font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>ቀጣይ</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
