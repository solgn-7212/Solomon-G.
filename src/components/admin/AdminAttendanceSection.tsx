import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { BarChart3, ClipboardCheck, ClipboardList, FileCheck2, Users } from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../../data/departmentWorkspaces';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  AbsenceRequest,
  AttendanceRecord,
  ClassSessionLog,
  ExamSubmission,
  OfficialDepartment,
  StudentAccount,
  StudentAnnualResult,
  StudentDirectoryEntry,
} from '../../types';
import { purgeOrphanedAttendanceRecords } from '../../services/firestoreService';
import { computeConsecutiveAbsences } from '../../utils/validation';
import { AdminReportsPanel } from '../AdminReportsPanel';
import { AdminWeeklyAttendanceTrendsChart } from '../AdminWeeklyAttendanceTrendsChart';
import { ClassSessionLogsPanel } from '../ClassSessionLogsPanel';
import { ConsecutiveAbsenceAlertCard } from '../ConsecutiveAbsenceAlertCard';
import { DepartmentAttendancePanel } from '../DepartmentAttendancePanel';
import { StaffAbsenceRequestsPanel } from '../StaffAbsenceRequestsPanel';

export type AttendanceSubTab = 'list' | 'chart' | 'record' | 'excuses' | 'class_logs';

interface AdminAttendanceSectionProps {
  user: User;
  isBootstrapped: boolean;
  attendanceRecords: AttendanceRecord[];
  absenceRequests?: AbsenceRequest[];
  classSessionLogs?: ClassSessionLog[];
  allStudentResults: StudentAnnualResult[];
  allExamSubmissions: ExamSubmission[];
  studentAccounts: StudentAccount[];
  studentDirectory: StudentDirectoryEntry[];
}

export function AdminAttendanceSection({
  user,
  isBootstrapped,
  attendanceRecords,
  absenceRequests = [],
  classSessionLogs = [],
  allStudentResults,
  allExamSubmissions,
  studentAccounts,
  studentDirectory,
}: AdminAttendanceSectionProps) {
  const [subTab, setSubTab] = useState<AttendanceSubTab>('list');
  const [selectedDept, setSelectedDept] = useState<OfficialDepartment>('education_training');
  const [purgingOrphans, setPurgingOrphans] = useState(false);
  const [cleanupNotice, setCleanupNotice] = useState<string | null>(null);
  const [cleanupError, setCleanupError] = useState<string | null>(null);

  const pendingExcuseCount = useMemo(
    () => absenceRequests.filter((r) => r.status === 'pending').length,
    [absenceRequests]
  );

  const unreviewedLogsCount = useMemo(
    () => classSessionLogs.filter((l) => l.status === 'submitted').length,
    [classSessionLogs]
  );

  const { activeAttendanceRecords, orphanedAttendanceRecords } = useMemo(() => {
    const rosterLoaded = studentAccounts.length > 0 || studentDirectory.length > 0;
    if (!rosterLoaded) {
      return {
        activeAttendanceRecords: attendanceRecords,
        orphanedAttendanceRecords: [] as AttendanceRecord[],
      };
    }

    const activeUids = new Set<string>();
    const rejectedUids = new Set<string>();
    for (const acc of studentAccounts) {
      if (acc.status === 'rejected') rejectedUids.add(acc.id);
      else activeUids.add(acc.id);
    }
    for (const dir of studentDirectory) {
      const uid = dir.studentUid || dir.id;
      if (!uid || rejectedUids.has(uid)) continue;
      if (dir.status === 'rejected') rejectedUids.add(uid);
      else activeUids.add(uid);
    }

    const active: AttendanceRecord[] = [];
    const orphaned: AttendanceRecord[] = [];
    for (const rec of attendanceRecords) {
      if (activeUids.has(rec.studentUid)) {
        active.push(rec);
      } else {
        orphaned.push(rec);
      }
    }
    return { activeAttendanceRecords: active, orphanedAttendanceRecords: orphaned };
  }, [attendanceRecords, studentAccounts, studentDirectory]);

  const consecutiveAbsenceAlerts = useMemo(
    () =>
      computeConsecutiveAbsences(activeAttendanceRecords, studentDirectory, {
        minStreak: 2,
        requireDirectoryMatch: studentAccounts.length > 0 || studentDirectory.length > 0,
      }),
    [activeAttendanceRecords, studentDirectory, studentAccounts.length]
  );

  const handlePurgeOrphanedAttendance = async () => {
    if (!isBootstrapped || orphanedAttendanceRecords.length === 0 || purgingOrphans) return;
    setPurgingOrphans(true);
    setCleanupNotice(null);
    setCleanupError(null);
    try {
      const deletedCount = await purgeOrphanedAttendanceRecords(orphanedAttendanceRecords);
      setCleanupNotice(
        deletedCount > 0
          ? `${deletedCount} የሌሉ ተማሪዎች የተገኝነት መዝገቦች በቋሚነት ተወግደዋል።`
          : 'የሚወገድ የተረፈ መዝገብ አልተገኘም።'
      );
    } catch (err) {
      setCleanupError(
        err instanceof Error ? err.message : 'የሌሉ ተማሪዎችን መዝገብ ማጽዳት አልተቻለም።'
      );
    } finally {
      setPurgingOrphans(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3.5 print:hidden">
        <h2 className="text-lg sm:text-xl font-bold text-[#0B53A6]">
          ❖ የተገኝነት ክትትል
        </h2>

        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg self-start"
          role="tablist"
          aria-label="Attendance Tracking Views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'list'}
            onClick={() => setSubTab('list')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'list'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#4A3E31] hover:text-[#1F1915]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>ዝርዝር</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'chart'}
            onClick={() => setSubTab('chart')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'chart'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#4A3E31] hover:text-[#1F1915]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>ግራፍ</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'record'}
            onClick={() => setSubTab('record')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'record'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#4A3E31] hover:text-[#1F1915]'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>ተገኝነት መመዝገቢያ</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'excuses'}
            onClick={() => setSubTab('excuses')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'excuses'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#4A3E31] hover:text-[#1F1915]'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>የፈቃድ ጥያቄዎች</span>
            {pendingExcuseCount > 0 && (
              <span className="font-mono text-xs tabular-nums opacity-90">
                ({pendingExcuseCount})
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'class_logs'}
            onClick={() => setSubTab('class_logs')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              subTab === 'class_logs'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#4A3E31] hover:text-[#1F1915]'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>የተጠሪዎች ሪፖርት</span>
            {unreviewedLogsCount > 0 && (
              <span className="font-mono text-xs tabular-nums opacity-90">
                ({unreviewedLogsCount})
              </span>
            )}
          </button>
        </div>
      </div>

      {cleanupError && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs sm:text-sm print:hidden">
          {cleanupError}
        </div>
      )}
      {cleanupNotice && (
        <div className="border border-emerald-700/30 bg-emerald-50/80 text-emerald-900 rounded-md p-3 text-xs sm:text-sm print:hidden">
          {cleanupNotice}
        </div>
      )}

      {subTab === 'list' && (
        <div className="space-y-4">
          <ConsecutiveAbsenceAlertCard alerts={consecutiveAbsenceAlerts} />
          <AdminReportsPanel
            attendanceRecords={activeAttendanceRecords}
            studentResults={allStudentResults}
            examSubmissions={allExamSubmissions}
            studentAccounts={studentAccounts}
            studentDirectory={studentDirectory}
            orphanedCount={isBootstrapped ? orphanedAttendanceRecords.length : 0}
            purgingOrphans={purgingOrphans}
            onPurgeOrphanedAttendance={
              isBootstrapped ? handlePurgeOrphanedAttendance : undefined
            }
          />
        </div>
      )}

      {subTab === 'chart' && (
        <AdminWeeklyAttendanceTrendsChart attendanceRecords={activeAttendanceRecords} />
      )}

      {subTab === 'record' && (
        <div className="space-y-4">
          <div className="bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold text-[#8B1E1E]">
              የአገልግሎት ክፍል ይምረጡ
            </span>
            <select
              aria-label="Select Department for Attendance"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value as OfficialDepartment)}
              className="px-3 py-1.5 text-xs sm:text-sm font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] min-w-[240px]"
            >
              {SEVEN_DEPARTMENT_KEYS.map((deptKey) => (
                <option key={deptKey} value={deptKey}>
                  {DEPT_WORKSPACE_CONFIGS[deptKey].code}. {DEPT_WORKSPACE_CONFIGS[deptKey].nameAm}
                </option>
              ))}
            </select>
          </div>

          <DepartmentAttendancePanel
            key={selectedDept}
            dept={selectedDept}
            user={user}
            isSuperAdmin={isBootstrapped}
            studentDirectory={studentDirectory}
          />

          <ConsecutiveAbsenceAlertCard alerts={consecutiveAbsenceAlerts} />
        </div>
      )}

      {subTab === 'excuses' && (
        <StaffAbsenceRequestsPanel
          requests={absenceRequests}
          reviewerUid={user.uid}
          reviewerName={user.displayName || 'ዋና አስተዳዳሪ'}
          staffEmails={[user.email || BOOTSTRAPPED_ADMIN_EMAIL]}
          canDelete
        />
      )}

      {subTab === 'class_logs' && (
        <ClassSessionLogsPanel
          logs={classSessionLogs}
          reviewerUid={user.uid}
          reviewerName={user.displayName || 'ዋና አስተዳዳሪ'}
          staffEmails={[user.email || BOOTSTRAPPED_ADMIN_EMAIL]}
          canDelete
        />
      )}
    </div>
  );
}
