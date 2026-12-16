import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Eye,
  GraduationCap,
  Lock,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { useClassCurricula } from '../../data/educationCurriculum';
import {
  closeStudentResultsVisibility,
  releaseStudentResultsFor3Days,
} from '../../services/firestoreService';
import {
  Assignment,
  AssignmentSubmission,
  MemberRegistration,
  ResultVisibilityConfig,
  StudentAccount,
  StudentAnnualResult,
  StudentCertificate,
  StudentDirectoryEntry,
  TeacherAccount,
  TeacherRecord,
} from '../../types';
import {
  formatFirestoreUserError,
  formatResultReleaseRemainingAm,
  isAnnualResultCompletedOutOf100,
  isResultVisibilityWindowOpen,
} from '../../utils/validation';
import { ClassRankMarksheet } from '../ClassRankMarksheet';
import { EducationExamManager } from '../EducationExamManager';
import { AdminAssignmentsSection } from './AdminAssignmentsSection';
import { AdminClassCurriculumCard } from './AdminClassCurriculumCard';

interface AdminExamSectionProps {
  user: User;
  isBootstrapped: boolean;
  registrations: MemberRegistration[];
  studentAccounts: StudentAccount[];
  studentDirectory: StudentDirectoryEntry[];
  studentResults?: StudentAnnualResult[];
  resultVisibility?: ResultVisibilityConfig | null;
  certificates?: StudentCertificate[];
  assignments?: Assignment[];
  assignmentSubmissions?: AssignmentSubmission[];
  teachers?: TeacherRecord[];
  teacherAccounts?: TeacherAccount[];
  totalResultsCount: number;
  totalExamsCount: number;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

type ExamSectionSubTab =
  | 'exams_results'
  | 'assignments'
  | 'rank_marksheet';

function formatReleaseTimestampAm(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '—';
  try {
    return new Intl.DateTimeFormat('am-ET', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export function AdminExamSection({
  user,
  isBootstrapped,
  registrations,
  studentAccounts,
  studentDirectory,
  studentResults = [],
  resultVisibility = null,
  certificates = [],
  assignments = [],
  assignmentSubmissions = [],
  teachers = [],
  teacherAccounts = [],
  totalResultsCount,
  totalExamsCount,
  onNotice,
  onError,
}: AdminExamSectionProps) {
  const [subTab, setSubTab] = useState<ExamSectionSubTab>('exams_results');
  const curricula = useClassCurricula();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [requireComplete100, setRequireComplete100] = useState<boolean>(
    resultVisibility?.requireCompleteOutOf100 ?? true
  );
  const [releaseNote, setReleaseNote] = useState<string>(resultVisibility?.note || '');
  const [togglingRelease, setTogglingRelease] = useState(false);

  useEffect(() => {
    if (resultVisibility) {
      setRequireComplete100(resultVisibility.requireCompleteOutOf100 !== false);
      setReleaseNote(resultVisibility.note || '');
    }
  }, [resultVisibility]);

  const isWindowOpen = isResultVisibilityWindowOpen(resultVisibility, nowMs);
  const hasExpiredWindow = Boolean(
    resultVisibility?.enabled &&
      resultVisibility.expiresAtMs > 0 &&
      nowMs >= resultVisibility.expiresAtMs
  );

  useEffect(() => {
    if (!isWindowOpen) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [isWindowOpen]);

  const completionCounts = useMemo(() => {
    let completed = 0;
    let incomplete = 0;
    for (const res of studentResults) {
      if (isAnnualResultCompletedOutOf100(res, curricula)) {
        completed += 1;
      } else {
        incomplete += 1;
      }
    }
    return { completed, incomplete };
  }, [studentResults, curricula]);

  const handleReleaseFor3Days = async () => {
    if (togglingRelease) return;
    setTogglingRelease(true);
    try {
      await releaseStudentResultsFor3Days(
        user.uid,
        user.displayName || 'ዋና አስተዳዳሪ',
        {
          requireCompleteOutOf100: requireComplete100,
          note: releaseNote,
        }
      );
      setNowMs(Date.now());
      onNotice?.('የተማሪዎች ውጤት መመልከቻ ለ3 ቀን (72 ሰዓት) ብቻ ተከፍቷል። ከ3 ቀን በኋላ በራስ-ሰር ይዘጋል።');
    } catch (err) {
      onError?.(formatFirestoreUserError(err, 'የውጤት መመልከቻውን መክፈት አልተቻለም።'));
    } finally {
      setTogglingRelease(false);
    }
  };

  const handleCloseResultsNow = async () => {
    if (togglingRelease) return;
    setTogglingRelease(true);
    try {
      await closeStudentResultsVisibility(user.uid, user.displayName || 'ዋና አስተዳዳሪ');
      setNowMs(Date.now());
      onNotice?.('የተማሪዎች ውጤት መመልከቻ አሁኑኑ ተዘግቷል፤ ተማሪዎች ውጤት ማየት አይችሉም።');
    } catch (err) {
      onError?.(formatFirestoreUserError(err, 'የውጤት መመልከቻውን መዝጋት አልተቻለም።'));
    } finally {
      setTogglingRelease(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-[#DFCFAF] pb-4 print:hidden space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B53A6]">
            ❖ ፈተና፣ የቃል ሥራ እና የክፍል ዝውውር አስተዳደር ❖
          </h2>
          <p className="text-xs text-[#5C4E3D] mt-0.5 tabular-nums">
            የኦንላይን ፈተናዎች፣ የቃል ፈተናና የቤት ሥራ፣ ዓመታዊ ውጤቶች እና የክፍል ዝውውር ሰርተፊኬት ·{' '}
            {totalExamsCount} ፈተናዎች · {assignments.length} የቃል/ቤት ሥራዎች · {certificates.length}{' '}
            ሰርተፊኬቶች
          </p>
        </div>

        {/* Admin 3-Day Result Release Control Card */}
        <div
          className={`rounded-xl border-2 p-4 space-y-3 transition-colors ${
            isWindowOpen
              ? 'bg-emerald-50/75 border-emerald-400'
              : 'bg-[#FBF4E2] border-[#C9973E]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {isWindowOpen ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-emerald-700 text-white">
                    <Eye className="w-3.5 h-3.5" />
                    <span>ውጤት መመልከቻ ክፍት ነው (ለ3 ቀን)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#8B1E1E] text-white">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {hasExpiredWindow
                        ? 'የ3 ቀን ውጤት መመልከቻ ጊዜው አልቋል (ተዘግቷል)'
                        : 'የተማሪዎች ውጤት መመልከቻ ተቆልፏል'}
                    </span>
                  </span>
                )}
                <span className="text-xs font-mono text-[#5C4E3D] tabular-nums">
                  ከ100 የተጠናቀቁ ውጤቶች፡ <strong className="text-[#0B53A6]">{completionCounts.completed}</strong>
                  {completionCounts.incomplete > 0 && (
                    <>
                      {' '}
                      · ገና ያልተጠናቀቁ (0/100)፡{' '}
                      <strong className="text-[#8B1E1E]">{completionCounts.incomplete}</strong>
                    </>
                  )}
                </span>
              </div>

              {isWindowOpen && resultVisibility ? (
                <p className="text-xs text-emerald-950 leading-relaxed">
                  <strong>የቀረው ጊዜ፦</strong>{' '}
                  <span className="font-mono font-bold tabular-nums">
                    {formatResultReleaseRemainingAm(resultVisibility.expiresAtMs, nowMs)}
                  </span>{' '}
                  · የተከፈተበት፡ {formatReleaseTimestampAm(resultVisibility.releasedAtMs)} ·{' '}
                  በራስ-ሰር የሚዘጋበት፡ <strong>{formatReleaseTimestampAm(resultVisibility.expiresAtMs)}</strong>
                  {resultVisibility.requireCompleteOutOf100 !== false &&
                    ' · ከመቶ (100%) የጨረሱ ተማሪዎች ብቻ ይታያቸዋል'}
                </p>
              ) : (
                <p className="text-xs text-[#4A3E31] leading-relaxed">
                  ተማሪዎች ፈተና እንደወሰዱ ወዲያውኑ ወይም 0/100 ሳይጠናቀቅ ውጤት አይታያቸውም። ሁሉም ትምህርቶች ከመቶ (100%) ከተጠናቀቁ በኋላ እዚህ «ውጤት እዩ — ለ3 ቀን ፍቀድ» ሲሉ ለ3 ቀን ብቻ ተከፍቶ በራስ-ሰር ይዘጋል።
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isWindowOpen ? (
                <>
                  <button
                    type="button"
                    disabled={togglingRelease}
                    onClick={() => void handleReleaseFor3Days()}
                    className="h-9 px-3.5 text-xs font-semibold bg-white border border-emerald-600 text-emerald-800 hover:bg-emerald-100 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${togglingRelease ? 'animate-spin' : ''}`} />
                    <span>3 ቀኑን ከአሁን አድስ</span>
                  </button>
                  <button
                    type="button"
                    disabled={togglingRelease}
                    onClick={() => void handleCloseResultsNow()}
                    className="h-9 px-3.5 text-xs font-bold bg-[#8B1E1E] hover:bg-[#731818] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>አሁኑኑ ዝጋ / ቆልፍ</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={togglingRelease}
                  onClick={() => void handleReleaseFor3Days()}
                  className="h-9 px-4 text-xs sm:text-sm font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{togglingRelease ? 'በመክፈት ላይ...' : 'ውጤት እዩ — ለ3 ቀን ፍቀድ'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[#DFCFAF]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <label className="inline-flex items-center gap-2 text-[#1F1915] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={requireComplete100}
                onChange={(e) => setRequireComplete100(e.target.checked)}
                className="w-4 h-4 accent-[#0B53A6] rounded"
              />
              <span>ሁሉም ትምህርቶች ከመቶ (100%) ሲጨርሱ ብቻ ይታይ (0/100 ገና ያልተሞላ አይታይም)</span>
            </label>
            <div className="flex items-center gap-2 sm:w-72">
              <Clock className="w-3.5 h-3.5 text-[#706252] shrink-0" />
              <input
                type="text"
                maxLength={120}
                value={releaseNote}
                onChange={(e) => setReleaseNote(e.target.value)}
                placeholder="ለተማሪዎች አጭር ማስታወሻ (አማራጭ)..."
                className="w-full h-8 px-2.5 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('exams_results')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'exams_results'
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>ፈተና እና የ5 ትምህርቶች ውጤት</span>
            <span className="font-mono text-xs tabular-nums opacity-85">
              ({totalResultsCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('assignments')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'assignments'
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>የቃል ፈተና እና የቤት ሥራ</span>
            <span className="font-mono text-xs tabular-nums opacity-85">
              ({assignments.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('rank_marksheet')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === 'rank_marksheet'
                ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>የክፍል ደረጃ እና ሰንጠረዥ</span>
          </button>
        </div>
      </div>

      <div className="print:hidden">
        <AdminClassCurriculumCard
          user={user}
          defaultExpanded={false}
          teachers={teachers}
          teacherAccounts={teacherAccounts}
          onNotice={onNotice}
          onError={onError}
        />
      </div>

      {subTab === 'exams_results' && (
        <EducationExamManager
          user={user}
          isBootstrapped={isBootstrapped}
          registrations={registrations}
          studentAccounts={studentAccounts}
          studentDirectory={studentDirectory}
          initialSubTab="builder"
        />
      )}

      {subTab === 'assignments' && (
        <AdminAssignmentsSection
          user={user}
          assignments={assignments}
          submissions={assignmentSubmissions}
          studentAccounts={studentAccounts}
          studentDirectory={studentDirectory}
          onNotice={onNotice}
          onError={onError}
        />
      )}

      {subTab === 'rank_marksheet' && (
        <ClassRankMarksheet
          results={studentResults}
          students={studentDirectory}
          preparedBy={user.displayName || user.email || 'የትምህርት ክፍል'}
        />
      )}
    </div>
  );
}

