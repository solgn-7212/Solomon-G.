import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpenCheck, CheckCircle2, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  createAssignment,
  deleteAssignment,
  gradeOrCreateAssignmentSubmission,
  updateAssignment,
} from '../../services/firestoreService';
import {
  Assignment,
  AssignmentStatus,
  AssignmentSubmission,
  AssignmentTaskType,
  ClassLevelKey,
  ExamClassLevel,
  StudentAccount,
  StudentDirectoryEntry,
} from '../../types';
import { formatIsoToEthiopianAm, getTodayIsoDate } from '../../utils/ethiopianCalendar';
import { EthiopianDateInput } from '../EthiopianDateInput';

interface AdminAssignmentsSectionProps {
  user: User;
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  studentAccounts: StudentAccount[];
  studentDirectory: StudentDirectoryEntry[];
  allowedClasses?: ClassLevelKey[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const TASK_TYPE_LABELS: Record<AssignmentTaskType, string> = {
  oral_exam: 'የቃል ፈተና (Oral Exam)',
  memorization: 'የቃል ጥናት / ንባብ',
  homework: 'የቤት ሥራ (Homework)',
  project: 'የግል/ቡድን ፕሮጀክት',
};

export function AdminAssignmentsSection({
  user,
  assignments,
  submissions,
  studentAccounts,
  studentDirectory,
  allowedClasses,
  onNotice,
  onError,
}: AdminAssignmentsSectionProps) {
  const visibleClasses: ClassLevelKey[] = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? allowedClasses
        : ['kedamay', 'kaelay', 'salsay', 'rabay'],
    [allowedClasses]
  );
  const isClassRestricted = Boolean(
    allowedClasses && allowedClasses.length > 0 && allowedClasses.length < 4
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleAm, setTitleAm] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [taskType, setTaskType] = useState<AssignmentTaskType>('oral_exam');
  const [classLevel, setClassLevel] = useState<ExamClassLevel>('all');
  const [subjectLabel, setSubjectLabel] = useState('ነገረ ሃይማኖት');
  const [dueDate, setDueDate] = useState(() => getTodayIsoDate());
  const [maxScore, setMaxScore] = useState(20);
  const [status, setStatus] = useState<AssignmentStatus>('open');
  const [saving, setSaving] = useState(false);

  const [gradingAssignmentId, setGradingAssignmentId] = useState<string | null>(null);
  const [gradeStudentUid, setGradeStudentUid] = useState('');
  const [gradeScore, setGradeScore] = useState(18);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradingBusy, setGradingBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const approvedStudents = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; fullName: string; baptismalName: string; classLevel: ClassLevelKey }
    >();
    for (const d of studentDirectory) {
      if (d.status !== 'approved') continue;
      map.set(d.studentUid, {
        uid: d.studentUid,
        fullName: d.fullName,
        baptismalName: d.baptismalName || '',
        classLevel: normalizeClassLevel(d.classLevel),
      });
    }
    for (const acc of studentAccounts) {
      if (acc.status !== 'approved') continue;
      if (!map.has(acc.id)) {
        map.set(acc.id, {
          uid: acc.id,
          fullName: acc.fullName,
          baptismalName: acc.baptismalName || '',
          classLevel: normalizeClassLevel(acc.ageGroup),
        });
      }
    }
    const list = Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
    if (allowedClasses && allowedClasses.length > 0) {
      return list.filter((s) => allowedClasses.includes(s.classLevel));
    }
    return list;
  }, [studentDirectory, studentAccounts, allowedClasses]);

  const gradingAssignment = useMemo(
    () => assignments.find((a) => a.id === gradingAssignmentId) || null,
    [assignments, gradingAssignmentId]
  );

  const openNewForm = () => {
    setEditingId(null);
    setTitleAm('');
    setDescriptionAm('');
    setTaskType('oral_exam');
    setClassLevel(isClassRestricted ? visibleClasses[0] || 'kedamay' : 'all');
    setSubjectLabel('ነገረ ሃይማኖት');
    setDueDate(getTodayIsoDate());
    setMaxScore(20);
    setStatus('open');
    setFormOpen(true);
  };

  const openEditForm = (item: Assignment) => {
    setEditingId(item.id);
    setTitleAm(item.titleAm);
    setDescriptionAm(item.descriptionAm);
    setTaskType(item.taskType);
    setClassLevel(item.classLevel);
    setSubjectLabel(item.subjectLabel);
    setDueDate(item.dueDate);
    setMaxScore(item.maxScore);
    setStatus(item.status);
    setFormOpen(true);
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        titleAm,
        titleEn: titleAm,
        descriptionAm,
        taskType,
        classLevel,
        subjectLabel,
        dueDate,
        maxScore,
        status,
        authorName: user.displayName || user.email || 'የትምህርት ክፍል መምህር',
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
      };
      if (editingId) {
        await updateAssignment(editingId, payload);
      } else {
        await createAssignment(user.uid, payload);
      }

      onNotice?.(
        editingId
          ? 'የቃል ፈተና / የቤት ሥራ መመሪያው ተሻሽሏል።'
          : 'አዲስ የቃል ፈተና / የቤት ሥራ ተፈጥሯል።'
      );
      setFormOpen(false);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingAssignment) return;
    const stu = approvedStudents.find((s) => s.uid === gradeStudentUid);
    if (!stu) {
      onError?.('እባክዎ ተማሪ ይምረጡ።');
      return;
    }
    setGradingBusy(true);
    try {
      await gradeOrCreateAssignmentSubmission({
        gradedByUid: user.uid,
        gradedByName: user.displayName || user.email || 'መምህር',
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
        assignment: gradingAssignment,
        studentUid: stu.uid,
        studentName: stu.fullName,
        baptismalName: stu.baptismalName,
        classLevel: stu.classLevel,
        score: gradeScore,
        teacherFeedback: gradeFeedback,
      });
      setGradeFeedback('');
      onNotice?.(`ለ${stu.fullName} የ${gradingAssignment.titleAm} ውጤት (${gradeScore}/${gradingAssignment.maxScore}) ተመዝግቧል።`);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ውጤቱን ማስቀመጥ አልተቻለም።');
    } finally {
      setGradingBusy(false);
    }
  };

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allowedSet =
      allowedClasses && allowedClasses.length > 0 ? new Set(allowedClasses) : null;
    return assignments.filter((a) => {
      if (allowedSet) {
        if (a.classLevel === 'all') {
          if (isClassRestricted && a.authorId !== user.uid) return false;
        } else if (!allowedSet.has(normalizeClassLevel(a.classLevel))) {
          return false;
        }
      }
      if (!q) return true;
      return (
        a.titleAm.toLowerCase().includes(q) ||
        a.subjectLabel.toLowerCase().includes(q)
      );
    });
  }, [assignments, searchQuery, allowedClasses, isClassRestricted, user.uid]);

  const assignmentSubmissions = useMemo(() => {
    if (!gradingAssignment) return [];
    return submissions.filter((s) => s.assignmentId === gradingAssignment.id);
  }, [submissions, gradingAssignment]);

  const eligibleStudentsForGrading = useMemo(() => {
    if (!gradingAssignment) return approvedStudents;
    if (gradingAssignment.classLevel === 'all') return approvedStudents;
    const targetCls = normalizeClassLevel(gradingAssignment.classLevel);
    return approvedStudents.filter((s) => s.classLevel === targetCls);
  }, [approvedStudents, gradingAssignment]);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0B53A6] flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-[#8B1E1E]" />
              <span>የቃል ፈተና፣ የቃል ጥናት እና የቤት ሥራ አስተዳደር</span>
            </h3>
            <p className="text-xs text-[#5C4E3D] mt-0.5">
              የቃል ፈተናዎችን፣ የጸሎት/መዝሙር ጥናቶችን እና የቤት ሥራዎችን በመፍጠር የተማሪዎችን ምላሽ ያርሙ።
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ሥራ ፈልግ..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md w-44"
              />
            </div>
            <button
              type="button"
              onClick={openNewForm}
              className="px-3.5 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>አዲስ ሥራ / የቃል ፈተና</span>
            </button>
          </div>
        </div>

        {/* Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSaveAssignment}
            className="bg-[#FBF4E2]/80 border border-[#C9973E]/50 rounded-lg p-4 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#DFCFAF] pb-2">
              <p className="text-xs font-bold text-[#8B1E1E]">
                {editingId ? 'የሥራ/ፈተና መመሪያ ማስተካከያ' : 'አዲስ የቃል ፈተና / የቤት ሥራ መፍጠሪያ'}
              </p>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ርዕስ *
                </label>
                <input
                  type="text"
                  required
                  value={titleAm}
                  onChange={(e) => setTitleAm(e.target.value)}
                  placeholder="ለምሳሌ፡ የውዳሴ ማርያም የሰኞ ንባብ የቃል ፈተና"
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ዓይነት
                </label>
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value as AssignmentTaskType)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  {(Object.keys(TASK_TYPE_LABELS) as AssignmentTaskType[]).map((k) => (
                    <option key={k} value={k}>
                      {TASK_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ክፍል
                </label>
                <select
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value as ExamClassLevel)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  {!isClassRestricted && <option value="all">ለሁሉም ክፍሎች</option>}
                  {visibleClasses.map((k) => (
                    <option key={k} value={k}>
                      {CLASS_LEVEL_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ትምህርት
                </label>
                <input
                  type="text"
                  required
                  value={subjectLabel}
                  onChange={(e) => setSubjectLabel(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                    የመጨረሻ ቀን (በኢ.ዘ.)
                  </label>
                  <EthiopianDateInput
                    value={dueDate}
                    onChange={setDueDate}
                    compact
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                    ጠቅላላ ነጥብ
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={maxScore}
                    onChange={(e) => setMaxScore(Number(e.target.value) || 20)}
                    className="w-full h-8 px-2.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                መመሪያ እና ዝርዝር *
              </label>
              <textarea
                rows={3}
                required
                value={descriptionAm}
                onChange={(e) => setDescriptionAm(e.target.value)}
                placeholder="ተማሪዎች መዘጋጀት ወይም መጻፍ ያለባቸውን ዝርዝር ይጻፉ..."
                className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <label className="font-semibold text-[#4A3E31]">ሁኔታ፡</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                    className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                  >
                    <option value="open">ክፍት (ለተማሪዎች የሚታይ)</option>
                    <option value="closed">ዝግ (ተጠናቅቋል)</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {saving ? 'በማስቀመጥ ላይ...' : editingId ? 'አሻሽል' : 'መዝግብና አትም'}
              </button>
            </div>
          </form>
        )}

        {/* Assignments Cards */}
        {filteredAssignments.length === 0 ? (
          <p className="text-xs text-[#5C4E3D] text-center py-8">
            ገና ምንም የቃል ፈተና ወይም የቤት ሥራ አልተፈጠረም።
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAssignments.map((item) => {
              const subsForThis = submissions.filter((s) => s.assignmentId === item.id);
              const gradedCount = subsForThis.filter((s) => s.status === 'graded').length;
              const isSelected = gradingAssignmentId === item.id;

              return (
                <div
                  key={item.id}
                  className={`border rounded-lg p-4 space-y-3 transition-colors ${
                    isSelected
                      ? 'border-[#0B53A6] bg-[#FBF4E2]/90'
                      : 'border-[#DFCFAF] bg-[#FFFDF7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#8B1E1E]">
                        {TASK_TYPE_LABELS[item.taskType]} ·{' '}
                        {item.classLevel === 'all'
                          ? 'ሁሉም ክፍሎች'
                          : CLASS_LEVEL_LABELS[item.classLevel]}
                      </p>
                      <h4 className="text-sm font-bold text-[#1F1915] mt-0.5">
                        {item.titleAm}
                      </h4>
                    </div>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        item.status === 'open' ? 'text-emerald-700' : 'text-[#7A6A56]'
                      }`}
                    >
                      {item.status === 'open' ? 'ክፍት' : 'ዝግ'}
                    </span>
                  </div>

                  <p className="text-xs text-[#4A3E31] line-clamp-2 leading-relaxed">
                    {item.descriptionAm}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DFCFAF] text-[11px] text-[#5C4E3D] tabular-nums">
                    <span>
                      {item.subjectLabel} · ቀን፡ {formatIsoToEthiopianAm(item.dueDate)} · ከ{item.maxScore}
                    </span>
                    <span>
                      መልስ፡ {subsForThis.length} · የታረመ፡ {gradedCount}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setGradingAssignmentId(isSelected ? null : item.id)
                      }
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isSelected ? 'የውጤት መስጫ ዝጋ' : 'ውጤት ስጥ / መልሶችን እይ'}
                      </span>
                    </button>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="p-1.5 text-[#0B53A6] hover:bg-[#FBF4E2] rounded cursor-pointer"
                        title="አስተካክል"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteAssignment(item.id);
                            if (isSelected) setGradingAssignmentId(null);
                            onNotice?.('ሥራው ተሰርዟል።');
                          } catch (err) {
                            onError?.(
                              err instanceof Error ? err.message : 'መሰረዝ አልተቻለም።'
                            );
                          }
                        }}
                        className="p-1.5 text-[#8B1E1E] hover:bg-red-50 rounded cursor-pointer"
                        title="ሰርዝ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grading & Direct Oral Exam Evaluation Panel */}
      {gradingAssignment && (
        <div className="bg-[#FFFDF7] border-2 border-[#0B53A6]/35 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3">
            <div>
              <p className="text-[11px] font-bold text-[#8B1E1E]">
                ❖ የውጤት መስጫ እና እርማት መዝገብ
              </p>
              <h4 className="text-base font-bold text-[#0B53A6]">
                {gradingAssignment.titleAm} (ከ{gradingAssignment.maxScore})
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setGradingAssignmentId(null)}
              className="px-3 py-1.5 text-xs font-medium border border-[#D4C29E] rounded hover:bg-[#FBF4E2] cursor-pointer"
            >
              ዝጋ
            </button>
          </div>

          {/* Direct Oral Exam / Student Score Entry */}
          <form
            onSubmit={handleGradeSubmit}
            className="bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-lg p-4 space-y-3"
          >
            <p className="text-xs font-bold text-[#1F1915]">
              ለተማሪ ውጤት መመዝገቢያ (ለቃል ፈተና በቀጥታ ወይም የገባ መልስን ለማረም)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ተማሪ ይምረጡ *
                </label>
                <select
                  value={gradeStudentUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setGradeStudentUid(uid);
                    const existing = assignmentSubmissions.find(
                      (s) => s.studentUid === uid
                    );
                    if (existing) {
                      setGradeScore(existing.score);
                      setGradeFeedback(existing.teacherFeedback);
                    } else {
                      setGradeScore(gradingAssignment.maxScore);
                      setGradeFeedback('');
                    }
                  }}
                  required
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  <option value="">-- ተማሪ ይምረጡ --</option>
                  {eligibleStudentsForGrading.map((st) => (
                    <option key={st.uid} value={st.uid}>
                      {st.fullName} ({CLASS_LEVEL_LABELS[st.classLevel]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ውጤት (ከ{gradingAssignment.maxScore}) *
                </label>
                <input
                  type="number"
                  min={0}
                  max={gradingAssignment.maxScore}
                  required
                  value={gradeScore}
                  onChange={(e) => setGradeScore(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={gradingBusy}
                  className="w-full px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {gradingBusy ? 'በማስቀመጥ ላይ...' : 'ውጤት አስቀምጥ'}
                </button>
              </div>
            </div>
            <input
              type="text"
              value={gradeFeedback}
              onChange={(e) => setGradeFeedback(e.target.value)}
              placeholder="የመምህር አስተያየት (ለምሳሌ፡ በጣም ጥሩ አነባበብ እና ዝግጅት)..."
              className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
            />
          </form>

          {/* Submissions List */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold text-[#8B1E1E]">
              የተላኩ መልሶች እና የተመዘገቡ ውጤቶች ({assignmentSubmissions.length})
            </h5>
            {assignmentSubmissions.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] py-4">
                ገና ምንም የተማሪ መልስ ወይም ውጤት አልተመዘገበም። ከላይ ከተማሪ ዝርዝር ውስጥ በመምረጥ መመዝገብ ይችላሉ።
              </p>
            ) : (
              <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-lg">
                {assignmentSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-3.5 flex flex-wrap items-start justify-between gap-3 bg-[#FFFDF7]"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <p className="text-xs font-bold text-[#1F1915]">
                        {sub.studentName}{' '}
                        <span className="font-normal text-[#5C4E3D]">
                          · {CLASS_LEVEL_LABELS[sub.classLevel]}
                        </span>
                      </p>
                      <p className="text-xs text-[#3D3329] whitespace-pre-line bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded p-2">
                        {sub.responseText}
                      </p>
                      {sub.teacherFeedback && (
                        <p className="text-[11px] text-[#0B53A6]">
                          <strong>የመምህር አስተያየት፡</strong> {sub.teacherFeedback}
                        </p>
                      )}
                    </div>
                    <div className="text-right space-y-1.5">
                      <p className="font-mono tabular-nums text-sm font-bold text-[#0B53A6]">
                        {sub.status === 'graded'
                          ? `${sub.score} / ${sub.maxScore}`
                          : 'ገና አልታረመም'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setGradeStudentUid(sub.studentUid);
                          setGradeScore(sub.status === 'graded' ? sub.score : gradingAssignment.maxScore);
                          setGradeFeedback(sub.teacherFeedback || '');
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold border border-[#D4C29E] bg-[#FBF4E2] rounded hover:bg-[#F3E7C9] cursor-pointer"
                      >
                        አርም / አሻሽል
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
