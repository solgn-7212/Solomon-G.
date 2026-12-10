import React, { useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Clock, Send } from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { submitStudentAssignmentResponse } from '../../services/firestoreService';
import {
  Assignment,
  AssignmentSubmission,
  AssignmentTaskType,
  StudentSession,
} from '../../types';

interface StudentAssignmentsPanelProps {
  studentSession: StudentSession;
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
}

const TASK_TYPE_LABELS: Record<AssignmentTaskType, string> = {
  oral_exam: 'የቃል ፈተና (Oral Exam)',
  memorization: 'የቃል ጥናት / ንባብ',
  homework: 'የቤት ሥራ (Homework)',
  project: 'የግል/ቡድን ፕሮጀክት',
};

export function StudentAssignmentsPanel({
  studentSession,
  assignments,
  submissions,
}: StudentAssignmentsPanelProps) {
  const studentClass = normalizeClassLevel(studentSession.ageGroup);

  const relevantAssignments = useMemo(() => {
    return assignments.filter(
      (a) =>
        a.classLevel === 'all' ||
        normalizeClassLevel(a.classLevel) === studentClass
    );
  }, [assignments, studentClass]);

  const submissionByAssignmentId = useMemo(() => {
    const map = new Map<string, AssignmentSubmission>();
    for (const sub of submissions) {
      map.set(sub.assignmentId, sub);
    }
    return map;
  }, [submissions]);

  // Include any graded oral-exam submissions even if assignment closed or differs
  const extraGradedSubmissions = useMemo(() => {
    const openIds = new Set(relevantAssignments.map((a) => a.id));
    return submissions.filter((s) => !openIds.has(s.assignmentId));
  }, [relevantAssignments, submissions]);

  const [typeFilter, setTypeFilter] = useState<'all' | AssignmentTaskType>('all');
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredAssignments = useMemo(() => {
    if (typeFilter === 'all') return relevantAssignments;
    return relevantAssignments.filter((a) => a.taskType === typeFilter);
  }, [relevantAssignments, typeFilter]);

  const gradedCount = useMemo(
    () => submissions.filter((s) => s.status === 'graded').length,
    [submissions]
  );

  const openEditor = (item: Assignment, existing?: AssignmentSubmission) => {
    if (editingAssignmentId === item.id) {
      setEditingAssignmentId(null);
      return;
    }
    setEditingAssignmentId(item.id);
    setDraftText(existing?.responseText || '');
    setErrorMsg(null);
    setNotice(null);
  };

  const handleSubmitResponse = async (e: React.FormEvent, item: Assignment) => {
    e.preventDefault();
    setBusyId(item.id);
    setErrorMsg(null);
    setNotice(null);
    try {
      await submitStudentAssignmentResponse({
        assignment: item,
        studentUid: studentSession.uid,
        studentName: studentSession.fullName,
        baptismalName: studentSession.baptismalName || '',
        classLevel: studentSession.ageGroup,
        responseText: draftText,
      });
      setEditingAssignmentId(null);
      setNotice(`«${item.titleAm}» መልስዎ/ማስታወሻዎ በተሳካ ሁኔታ ተልኳል።`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'መልስዎን መላክ አልተቻለም።');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI & Intro */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ የቃል ፈተና፣ የቃል ጥናት እና የቤት ሥራ ❖
          </p>
          <h3 className="text-lg font-bold text-[#0B53A6] mt-0.5">
            ለ{CLASS_LEVEL_LABELS[studentClass]} የተሰጡ ሥራዎች
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            የቤት ሥራዎን ይላኩ ወይም የቃል ፈተና ውጤትዎን እና የመምህር አስተያየት ይከታተሉ።
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">ክፍት ሥራዎች</span>
            <span className="font-mono text-xl font-bold tabular-nums text-[#0B53A6]">
              {relevantAssignments.length}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">የተመለሱ/የታረሙ</span>
            <span className="font-mono text-xl font-bold tabular-nums text-emerald-700">
              {gradedCount}
            </span>
          </div>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-md px-4 py-3 text-xs sm:text-sm font-medium">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-md px-4 py-3 text-xs sm:text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['all', 'ሁሉም'],
            ['oral_exam', 'የቃል ፈተና'],
            ['memorization', 'የቃል ጥናት / ንባብ'],
            ['homework', 'የቤት ሥራ'],
            ['project', 'ፕሮጀክት'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTypeFilter(key)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              typeFilter === key
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Assignments List */}
      {filteredAssignments.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center">
          <BookOpenCheck className="w-7 h-7 text-[#8B1E1E]/60 mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1F1915]">
            በአሁኑ ጊዜ ለክፍልዎ የተከፈተ የቤት ሥራ ወይም የቃል ፈተና የለም።
          </p>
          <p className="text-xs text-[#5C4E3D] mt-1">
            የትምህርት ክፍሉ አዳዲስ የቃል ፈተና ወይም የጥናት ተግባራት ሲያወጣ እዚህ ይታያሉ።
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAssignments.map((item) => {
            const sub = submissionByAssignmentId.get(item.id);
            const isGraded = sub?.status === 'graded';
            const isSubmitted = sub?.status === 'submitted';
            const isEditing = editingAssignmentId === item.id;

            return (
              <div
                key={item.id}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="text-[#8B1E1E]">
                        ❖ {TASK_TYPE_LABELS[item.taskType]}
                      </span>
                      <span className="text-[#DFCFAF]">|</span>
                      <span className="text-[#0B53A6]">{item.subjectLabel}</span>
                      <span className="text-[#DFCFAF]">|</span>
                      <span className="font-mono tabular-nums text-[#5C4E3D]">
                        ማስረከቢያ፡ {item.dueDate}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[#1F1915]">
                      {item.titleAm}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#3D3329] whitespace-pre-line leading-relaxed">
                      {item.descriptionAm}
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-1.5">
                    {isGraded && sub ? (
                      <div className="bg-emerald-50 border border-emerald-300 rounded-md px-3.5 py-2 text-center">
                        <p className="text-[11px] font-semibold text-emerald-800 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>ውጤት</span>
                        </p>
                        <p className="font-mono text-lg font-bold tabular-nums text-emerald-700">
                          {sub.score} / {sub.maxScore}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md px-3 py-1.5 font-mono text-xs font-bold tabular-nums text-[#0B53A6]">
                        ከ {item.maxScore} ነጥብ
                      </div>
                    )}

                    {!isGraded && (
                      <button
                        type="button"
                        onClick={() => openEditor(item, sub)}
                        className="w-full px-3.5 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] cursor-pointer whitespace-nowrap"
                      >
                        {isEditing
                          ? 'ዝጋ'
                          : isSubmitted
                          ? 'መልስ አስተካክል'
                          : 'መልስ / ዝግጅት ላክ'}
                      </button>
                    )}
                  </div>
                </div>

                {sub && (
                  <div className="bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-md p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#3D3329] inline-flex items-center gap-1.5">
                        {isGraded ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>በ{sub.gradedByName || 'መምህር'} ተገምግሟል</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-[#0B53A6]" />
                            <span>ተልኳል — የመምህር እርማት በመጠበቅ ላይ</span>
                          </>
                        )}
                      </span>
                    </div>
                    {sub.responseText && (
                      <p className="text-xs text-[#3D3329] whitespace-pre-line">
                        <strong className="text-[#5C4E3D]">የተላከ መልስ፡ </strong>
                        {sub.responseText}
                      </p>
                    )}
                    {sub.teacherFeedback && (
                      <p className="text-xs text-[#0B53A6] bg-[#FFFDF7] border border-[#DFCFAF] rounded px-3 py-2">
                        <strong>የመምህር አስተያየት፡ </strong>
                        {sub.teacherFeedback}
                      </p>
                    )}
                  </div>
                )}

                {isEditing && !isGraded && (
                  <form
                    onSubmit={(e) => handleSubmitResponse(e, item)}
                    className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-md p-4 space-y-3"
                  >
                    <label className="block text-xs font-bold text-[#3D3329]">
                      የእርስዎ መልስ ወይም የቃል ጥናት ማስታወሻ
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      placeholder="መልስዎን ወይም ያዘጋጁትን ማብራሪያ እዚህ ይጻፉ..."
                      className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#DFCFAF] rounded-md focus:outline-none focus:border-[#0B53A6]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingAssignmentId(null)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] rounded-md text-[#3D3329] cursor-pointer"
                      >
                        ተው
                      </button>
                      <button
                        type="submit"
                        disabled={busyId === item.id}
                        className="px-4 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{busyId === item.id ? 'በመላክ ላይ...' : 'ላክ'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Extra graded oral/past submissions */}
      {extraGradedSubmissions.length > 0 && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-3">
          <h4 className="text-sm font-bold text-[#8B1E1E]">
            ❖ የተጠናቀቁ / የቃል ፈተና ውጤቶች ❖
          </h4>
          <div className="divide-y divide-[#EFE3C8]">
            {extraGradedSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div>
                  <p className="font-bold text-[#1F1915]">{sub.assignmentTitle}</p>
                  <p className="text-xs text-[#5C4E3D]">
                    {TASK_TYPE_LABELS[sub.taskType]}
                    {sub.teacherFeedback ? ` · ${sub.teacherFeedback}` : ''}
                  </p>
                </div>
                <span className="font-mono font-bold tabular-nums text-emerald-700">
                  {sub.score} / {sub.maxScore}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
