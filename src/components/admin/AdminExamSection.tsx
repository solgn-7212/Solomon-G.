import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpenCheck, GraduationCap, Trophy } from 'lucide-react';
import {
  Assignment,
  AssignmentSubmission,
  MemberRegistration,
  StudentAccount,
  StudentAnnualResult,
  StudentCertificate,
  StudentDirectoryEntry,
  TeacherAccount,
  TeacherRecord,
} from '../../types';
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

export function AdminExamSection({
  user,
  isBootstrapped,
  registrations,
  studentAccounts,
  studentDirectory,
  studentResults = [],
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

