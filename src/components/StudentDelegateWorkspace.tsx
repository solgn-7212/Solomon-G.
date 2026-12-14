import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../data/educationCurriculum';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import {
  createClassSessionLog,
  createStudentNotification,
  deleteStudentNotification,
  fetchDelegateAttendanceForDate,
  saveWeeklyAttendanceBatch,
  searchStudentDirectoryServer,
  subscribeClassAbsenceRequestsForDelegate,
  subscribeClassSessionLogs,
  subscribeDelegateRecordedAttendance,
  subscribeDeptStudentNotifications,
} from '../services/firestoreService';
import {
  AbsenceRequest,
  AttendanceRecord,
  AttendanceStatus,
  ClassSessionAttendanceFlag,
  ClassSessionLog,
  NotificationPriority,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentNotification,
  StudentSession,
  StudentStudyMode,
  TimetableDayType,
} from '../types';
import { formatFirestoreUserError } from '../utils/validation';
import { StaffAbsenceRequestsPanel } from './StaffAbsenceRequestsPanel';

interface StudentDelegateWorkspaceProps {
  studentSession: StudentSession;
  delegate: StudentDelegate;
}

type DelegateTab = 'attendance' | 'excuses' | 'alerts' | 'reports';

const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { labelAm: string; ariaLabelAm: string; activeCls: string }
> = {
  present: {
    labelAm: '✓',
    ariaLabelAm: 'ተገኝቷል',
    activeCls: 'bg-emerald-700 text-white border-emerald-700',
  },
  late: {
    labelAm: '✓',
    ariaLabelAm: 'ተገኝቷል',
    activeCls: 'bg-emerald-700 text-white border-emerald-700',
  },
  excused: {
    labelAm: '✕',
    ariaLabelAm: 'ቀርቷል',
    activeCls: 'bg-[#8B1E1E] text-white border-[#8B1E1E]',
  },
  absent: {
    labelAm: '✕',
    ariaLabelAm: 'ቀርቷል',
    activeCls: 'bg-[#8B1E1E] text-white border-[#8B1E1E]',
  },
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const StudentDelegateWorkspace: React.FC<StudentDelegateWorkspaceProps> = ({
  studentSession,
  delegate,
}) => {
  const assignedClass = normalizeClassLevel(delegate.classLevel);
  const classLabel = CLASS_LEVEL_LABELS[assignedClass];

  const availableTabs = useMemo(() => {
    const list: Array<{ id: DelegateTab; label: string }> = [];
    if (delegate.canTakeAttendance) list.push({ id: 'attendance', label: 'ስመ ጥሪ መውሰድ' });
    if (delegate.canReviewExcuses) list.push({ id: 'excuses', label: 'የፈቃድ ጥያቄዎች' });
    if (delegate.canSendClassAlerts) list.push({ id: 'alerts', label: 'የክፍል ማስታወቂያ' });
    if (delegate.canLogClassReport) list.push({ id: 'reports', label: 'የዕለት ሪፖርት' });
    return list;
  }, [delegate]);

  const [activeTab, setActiveTab] = useState<DelegateTab>(
    availableTabs[0]?.id || 'attendance'
  );

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  // --- Attendance Taking State ---
  const [sessionDate, setSessionDate] = useState<string>(() => getTodayIso());
  const [sessionTitle, setSessionTitle] = useState<string>(
    `የ${classLabel} ሳምንታዊ ትምህርት (በተጠሪ)`
  );
  const [roster, setRoster] = useState<StudentDirectoryEntry[]>([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [studyModeFilter, setStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [draftStatusMap, setDraftStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [existingRecordsById, setExistingRecordsById] = useState<Map<string, AttendanceRecord>>(
    () => new Map()
  );
  const [myRecordedHistory, setMyRecordedHistory] = useState<AttendanceRecord[]>([]);
  const [savingAtt, setSavingAtt] = useState(false);
  const [attError, setAttError] = useState<string | null>(null);
  const [attNotice, setAttNotice] = useState<string | null>(null);

  // --- Excuses State ---
  const [classExcuses, setClassExcuses] = useState<AbsenceRequest[]>([]);

  // --- Class Alerts State ---
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertPriority, setAlertPriority] = useState<NotificationPriority>('normal');
  const [sentNotices, setSentNotices] = useState<StudentNotification[]>([]);
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // --- Class Session Log State ---
  const [logDate, setLogDate] = useState<string>(() => getTodayIso());
  const [logDayType, setLogDayType] = useState<TimetableDayType>('sunday');
  const [logTeacherName, setLogTeacherName] = useState('');
  const [logTopic, setLogTopic] = useState('');
  const [logAttFlag, setLogAttFlag] =
    useState<ClassSessionAttendanceFlag>('delegate_recorded');
  const [logNotes, setLogNotes] = useState('');
  const [myLogs, setMyLogs] = useState<ClassSessionLog[]>([]);
  const [savingLog, setSavingLog] = useState(false);
  const [logFeedback, setLogFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Load approved students in the delegate's assigned class
  useEffect(() => {
    if (!delegate.canTakeAttendance) return;
    let cancelled = false;
    setLoadingRoster(true);
    searchStudentDirectoryServer({
      classFilter: assignedClass,
      pageSize: 100,
    })
      .then((res) => {
        if (!cancelled) setRoster(res.items);
      })
      .catch(() => {
        if (!cancelled) setRoster([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingRoster(false);
      });
    return () => {
      cancelled = true;
    };
  }, [delegate.canTakeAttendance, assignedClass]);

  // Fetch existing attendance records for selected date (so teacher's partial entries appear pre-filled)
  useEffect(() => {
    if (!delegate.canTakeAttendance || roster.length === 0) return;
    let cancelled = false;
    const uids = roster.map((s) => s.studentUid || s.id);
    fetchDelegateAttendanceForDate(sessionDate, uids)
      .then((recMap) => {
        if (cancelled) return;
        setExistingRecordsById(recMap);
        const nextStatus: Record<string, AttendanceStatus> = {};
        recMap.forEach((rec) => {
          nextStatus[rec.studentUid] =
            rec.status === 'present' || rec.status === 'late' ? 'present' : 'absent';
        });
        setDraftStatusMap(nextStatus);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [delegate.canTakeAttendance, roster, sessionDate]);

  useEffect(() => {
    if (!delegate.canTakeAttendance) return;
    return subscribeDelegateRecordedAttendance(
      studentSession.uid,
      setMyRecordedHistory,
      () => setMyRecordedHistory([])
    );
  }, [delegate.canTakeAttendance, studentSession.uid]);

  useEffect(() => {
    if (!delegate.canReviewExcuses) return;
    return subscribeClassAbsenceRequestsForDelegate(
      assignedClass,
      setClassExcuses,
      () => setClassExcuses([])
    );
  }, [delegate.canReviewExcuses, assignedClass]);

  useEffect(() => {
    if (!delegate.canSendClassAlerts) return;
    return subscribeDeptStudentNotifications(
      studentSession.uid,
      setSentNotices,
      () => setSentNotices([])
    );
  }, [delegate.canSendClassAlerts, studentSession.uid]);

  useEffect(() => {
    if (!delegate.canLogClassReport) return;
    return subscribeClassSessionLogs(
      { scope: 'delegate', delegateUid: studentSession.uid },
      setMyLogs,
      () => setMyLogs([])
    );
  }, [delegate.canLogClassReport, studentSession.uid]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((st) => {
      const mode: StudentStudyMode = st.studyMode === 'distance' ? 'distance' : 'regular';
      if (studyModeFilter !== 'all' && mode !== studyModeFilter) return false;
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        (st.baptismalName || '').toLowerCase().includes(q)
      );
    });
  }, [roster, searchQuery, studyModeFilter]);

  const handleMarkAllFiltered = (status: AttendanceStatus) => {
    setAttError(null);
    setAttNotice(null);
    setDraftStatusMap((prev) => {
      const next = { ...prev };
      for (const st of filteredRoster) {
        next[st.studentUid || st.id] = status;
      }
      return next;
    });
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttError(null);
    setAttNotice(null);

    const entries = roster
      .filter((st) => Boolean(draftStatusMap[st.studentUid || st.id]))
      .map((st) => {
        const uid = st.studentUid || st.id;
        return {
          studentUid: uid,
          studentName: st.fullName,
          baptismalName: st.baptismalName || '',
          classLevel: assignedClass,
          status: draftStatusMap[uid],
          notes: `በክፍል ተጠሪ (${delegate.studentName}) የተመዘገበ`,
        };
      });

    if (entries.length === 0) {
      setAttError('ቢያንስ ለአንድ ተማሪ የተገኝነት ሁኔታ ይምረጡ።');
      return;
    }

    setSavingAtt(true);
    try {
      const count = await saveWeeklyAttendanceBatch(
        studentSession.uid,
        {
          department: 'education_training',
          sessionDate,
          sessionTitle,
          staffEmails: [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()],
          entries,
        },
        existingRecordsById
      );
      setAttNotice(`የ${sessionDate} ስመ ጥሪ (${count} ተማሪዎች) በተሳካ ሁኔታ ተመዝግቧል።`);
      const refreshed = await fetchDelegateAttendanceForDate(
        sessionDate,
        roster.map((s) => s.studentUid || s.id)
      );
      setExistingRecordsById(refreshed);
    } catch (err) {
      setAttError(formatFirestoreUserError(err, 'ስመ ጥሪውን ማስቀመጥ አልተቻለም።'));
    } finally {
      setSavingAtt(false);
    }
  };

  const handleSendAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertFeedback(null);
    setSendingAlert(true);
    try {
      await createStudentNotification(studentSession.uid, {
        title: alertTitle,
        message: alertMessage,
        senderDepartment: 'education_training',
        senderName: `${delegate.titleAm}፡ ${delegate.studentName}`,
        targetClassLevel: assignedClass,
        targetDepartment: 'all',
        priority: alertPriority,
        isActive: true,
      });
      setAlertTitle('');
      setAlertMessage('');
      setAlertPriority('normal');
      setAlertFeedback({
        type: 'ok',
        text: `ማስታወቂያው ለ${classLabel} ተማሪዎች በሙሉ ተልኳል።`,
      });
    } catch (err) {
      setAlertFeedback({
        type: 'err',
        text: formatFirestoreUserError(err, 'ማስታወቂያውን መላክ አልተቻለም።'),
      });
    } finally {
      setSendingAlert(false);
    }
  };

  const handleSaveSessionLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogFeedback(null);
    setSavingLog(true);
    try {
      await createClassSessionLog({
        sessionDate: logDate,
        dayType: logDayType,
        classLevel: assignedClass,
        teacherName: logTeacherName,
        lessonTopic: logTopic,
        attendanceFlag: logAttFlag,
        notes: logNotes,
        delegateUid: studentSession.uid,
        delegateName: delegate.studentName,
      });
      setLogTeacherName('');
      setLogTopic('');
      setLogNotes('');
      setLogFeedback({
        type: 'ok',
        text: 'የዕለቱ የክፍል ሪፖርት ለመምህሩ እና ለአስተዳዳሪው ተልኳል።',
      });
    } catch (err) {
      setLogFeedback({
        type: 'err',
        text: formatFirestoreUserError(err, 'ሪፖርቱን መላክ አልተቻለም።'),
      });
    } finally {
      setSavingLog(false);
    }
  };

  const pendingExcusesCount = useMemo(
    () => classExcuses.filter((r) => r.status === 'pending').length,
    [classExcuses]
  );

  const distinctMySessions = useMemo(() => {
    const map = new Map<string, { date: string; title: string; count: number }>();
    for (const r of myRecordedHistory) {
      const prev = map.get(r.sessionDate) || {
        date: r.sessionDate,
        title: r.sessionTitle,
        count: 0,
      };
      prev.count += 1;
      map.set(r.sessionDate, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [myRecordedHistory]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0B53A6] to-[#143A6B] text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-[#F6DFA8] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>❖ የክፍል ተጠሪ አገልግሎት · {delegate.titleAm} ❖</span>
          </p>
          <h3 className="text-lg font-bold mt-0.5">
            {classLabel} — የተወከለ የተማሪ ረዳት ገጽ
          </h3>
          <p className="text-xs text-white/85 mt-1">
            የሚሠሩት ተግባር ለ<strong>{classLabel}</strong> ብቻ የተገደበ ሲሆን፣ መምህሩ እና አስተዳዳሪው በስምዎ ያዩታል።
          </p>
        </div>
      </div>

      {/* Delegate Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#DFCFAF] pb-3">
        {availableTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                active
                  ? 'bg-[#8B1E1E] text-white border-[#8B1E1E]'
                  : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
              }`}
            >
              {tab.id === 'attendance' && <ClipboardCheck className="w-4 h-4" />}
              {tab.id === 'excuses' && <FileCheck2 className="w-4 h-4" />}
              {tab.id === 'alerts' && <Bell className="w-4 h-4" />}
              {tab.id === 'reports' && <ClipboardList className="w-4 h-4" />}
              <span>{tab.label}</span>
              {tab.id === 'excuses' && pendingExcusesCount > 0 && (
                <span className="font-mono text-xs tabular-nums opacity-90">
                  ({pendingExcusesCount})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TAKE CLASS ATTENDANCE */}
      {activeTab === 'attendance' && delegate.canTakeAttendance && (
        <div className="space-y-4">
          {attError && (
            <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg p-3 text-xs sm:text-sm">
              {attError}
            </div>
          )}
          {attNotice && (
            <div className="border border-emerald-700/30 bg-emerald-50/90 text-emerald-900 rounded-lg p-3 text-xs sm:text-sm">
              {attNotice}
            </div>
          )}

          <form
            onSubmit={handleSaveAttendance}
            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  የትምህርቱ ቀን
                </label>
                <input
                  type="date"
                  required
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg font-mono text-[#1F1915]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  የመርሐ ግብር መግለጫ
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {[
                    `የ${classLabel} ቅዳሜ ትምህርት (በተጠሪ)`,
                    `የ${classLabel} እሑድ ትምህርት (በተጠሪ)`,
                    `የ${classLabel} የ15 ቀን እሑድ (በተጠሪ)`,
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSessionTitle(preset)}
                      className="px-2 py-0.5 text-[11px] bg-[#FBF4E2] border border-[#DFCFAF] rounded text-[#4A3E31] hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#706252] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ተማሪ ፈልግ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-0.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'ሁሉም' },
                    { id: 'regular', label: 'መደበኛ' },
                    { id: 'distance', label: 'የርቀት (Coming Soon)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStudyModeFilter(opt.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                      studyModeFilter === opt.id
                        ? 'bg-[#0B53A6] text-white'
                        : 'text-[#4A3E31]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleMarkAllFiltered('present')}
                title="ሁሉንም ✓"
                aria-label={`ሁሉንም ✓ (${filteredRoster.length})`}
                className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-lg hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>ሁሉም ✓ ({filteredRoster.length})</span>
              </button>
            </div>

            {loadingRoster ? (
              <p className="p-5 text-center text-xs text-[#5C4E3D]">
                የ{classLabel} ተማሪዎችን በመጫን ላይ...
              </p>
            ) : filteredRoster.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5C4E3D] border border-[#DFCFAF] rounded-lg bg-[#FAF7F0]">
                <Users className="w-6 h-6 text-[#0B53A6]/50 mx-auto mb-1" />
                በዚህ ክፍል የተገኘ ተማሪ የለም።
              </div>
            ) : (
              <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FFFDF7] overflow-hidden">
                {filteredRoster.map((st) => {
                  const uid = st.studentUid || st.id;
                  const curStatus = draftStatusMap[uid];
                  return (
                    <div
                      key={uid}
                      className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FBF4E2]/35"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#1F1915] truncate">
                          {st.fullName}
                        </span>
                        {st.baptismalName && (
                          <span className="text-xs text-[#5C4E3D] truncate">
                            ({st.baptismalName})
                          </span>
                        )}
                        {st.studyMode === 'distance' && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded shrink-0">
                            የርቀት (Coming Soon)
                          </span>
                        )}
                      </div>

                      <div className="inline-flex flex-wrap items-center gap-1 shrink-0">
                        {(['present', 'absent'] as AttendanceStatus[]).map(
                          (statusKey) => {
                            const meta = ATTENDANCE_STATUS_META[statusKey];
                            const selected = curStatus === statusKey;
                            return (
                              <button
                                key={statusKey}
                                type="button"
                                title={meta.ariaLabelAm}
                                aria-label={meta.ariaLabelAm}
                                onClick={() =>
                                  setDraftStatusMap((prev) => ({
                                    ...prev,
                                    [uid]: statusKey,
                                  }))
                                }
                                className={`px-3 py-1 text-xs font-bold min-w-[38px] text-center rounded border transition-colors cursor-pointer ${
                                  selected
                                    ? meta.activeCls
                                    : 'bg-[#FFFDF7] text-[#4A3E31] border-[#D4C29E] hover:bg-[#F3E7C9]'
                                }`}
                              >
                                {meta.labelAm}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#5C4E3D]">
                የተመረጡት፡ <strong className="text-[#0B53A6] font-mono">{Object.keys(draftStatusMap).length}</strong>
              </span>
              <button
                type="submit"
                disabled={savingAtt || roster.length === 0}
                className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{savingAtt ? 'በማስቀመጥ ላይ...' : 'ስመ ጥሪ አስቀምጥ'}</span>
              </button>
            </div>
          </form>

          {distinctMySessions.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#0B53A6] inline-flex items-center gap-1.5 w-full">
                <Calendar className="w-4 h-4" />
                <span>እርስዎ የመዘገቧቸው ቀናት ({distinctMySessions.length})</span>
              </div>
              <div className="divide-y divide-[#DFCFAF]">
                {distinctMySessions.slice(0, 8).map((s) => (
                  <div
                    key={s.date}
                    className="px-4 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#8B1E1E] mr-2">{s.date}</span>
                      <span className="text-[#1F1915] font-medium">{s.title}</span>
                      <span className="text-[#5C4E3D] ml-1.5">({s.count} ተማሪዎች)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSessionDate(s.date)}
                      className="px-2 py-1 text-[11px] font-semibold bg-[#FBF4E2] border border-[#DFCFAF] rounded text-[#0B53A6] cursor-pointer"
                    >
                      ክፈት
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REVIEW EXCUSE REQUESTS */}
      {activeTab === 'excuses' && delegate.canReviewExcuses && (
        <StaffAbsenceRequestsPanel
          requests={classExcuses}
          reviewerUid={studentSession.uid}
          reviewerName={`${delegate.titleAm}፡ ${delegate.studentName}`}
          staffEmails={[BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()]}
          allowedClasses={[assignedClass]}
          canDelete={false}
        />
      )}

      {/* TAB 3: SEND CLASS NOTICE */}
      {activeTab === 'alerts' && delegate.canSendClassAlerts && (
        <div className="space-y-4">
          {alertFeedback && (
            <div
              className={`rounded-lg p-3 text-xs sm:text-sm border ${
                alertFeedback.type === 'ok'
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-900'
                  : 'bg-[#FDF2F2] border-[#8B1E1E]/35 text-[#8B1E1E]'
              }`}
            >
              {alertFeedback.text}
            </div>
          )}

          <form
            onSubmit={handleSendAlert}
            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-4 space-y-3"
          >
            <h4 className="text-sm font-bold text-[#0B53A6]">
              ለ{classLabel} ተማሪዎች ብቻ ማስታወቂያ መላክ
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  ርዕስ
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  placeholder="ለምሳሌ፡ የሚቀጥለው ሳምንት የንባብ ዝግጅት"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  አስቸኳይነት
                </label>
                <select
                  value={alertPriority}
                  onChange={(e) => setAlertPriority(e.target.value as NotificationPriority)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                >
                  <option value="normal">መደበኛ</option>
                  <option value="urgent">አስቸኳይ</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                መልእክት
              </label>
              <textarea
                rows={3}
                required
                minLength={4}
                maxLength={2000}
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                placeholder="ለክፍሉ ተማሪዎች የሚደርሰውን መልእክት እዚህ ይጻፉ..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingAlert}
                className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{sendingAlert ? 'በመላክ ላይ...' : 'ለክፍሉ ላክ'}</span>
              </button>
            </div>
          </form>

          {sentNotices.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl divide-y divide-[#DFCFAF]">
              <div className="px-4 py-2.5 bg-[#FBF4E2] text-xs font-bold text-[#8B1E1E]">
                ቀደም ሲል የላኳቸው ማስታወቂያዎች ({sentNotices.length})
              </div>
              {sentNotices.slice(0, 10).map((n) => (
                <div key={n.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#1F1915]">{n.title}</p>
                    <p className="text-xs text-[#4A3E31] mt-0.5">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteStudentNotification(n.id)}
                    title="አጥፋ"
                    className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/30 rounded text-[#8B1E1E] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DAILY CLASS SESSION REPORT */}
      {activeTab === 'reports' && delegate.canLogClassReport && (
        <div className="space-y-4">
          {logFeedback && (
            <div
              className={`rounded-lg p-3 text-xs sm:text-sm border ${
                logFeedback.type === 'ok'
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-900'
                  : 'bg-[#FDF2F2] border-[#8B1E1E]/35 text-[#8B1E1E]'
              }`}
            >
              {logFeedback.text}
            </div>
          )}

          <form
            onSubmit={handleSaveSessionLog}
            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-4 space-y-3"
          >
            <h4 className="text-sm font-bold text-[#0B53A6]">
              የዕለቱን የክፍል ትምህርት ሪፖርት መላክ
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">ቀን</label>
                <input
                  type="date"
                  required
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg font-mono text-[#1F1915]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">የትምህርት ቀን</label>
                <select
                  value={logDayType}
                  onChange={(e) => setLogDayType(e.target.value as TimetableDayType)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                >
                  <option value="saturday">ቅዳሜ</option>
                  <option value="sunday">እሑድ</option>
                  <option value="distance_sunday" disabled={logDayType !== 'distance_sunday'}>
                    የርቀት እሑድ — Coming Soon (በቅርቡ)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">የስመ ጥሪ ሁኔታ</label>
                <select
                  value={logAttFlag}
                  onChange={(e) => setLogAttFlag(e.target.value as ClassSessionAttendanceFlag)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                >
                  <option value="delegate_recorded">መምህሩ ሳይዝ ወጥቶ ተጠሪ ወስዷል</option>
                  <option value="teacher_recorded">መምህሩ ራሳቸው ወስደዋል</option>
                  <option value="not_recorded">አልተወሰደም</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  ያስተማረው መምህር ስም
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={logTeacherName}
                  onChange={(e) => setLogTeacherName(e.target.value)}
                  placeholder="ለምሳሌ፡ መምህር ዳዊት"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                  የተማሩት ትምህርት ርዕስ
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={logTopic}
                  onChange={(e) => setLogTopic(e.target.value)}
                  placeholder="ለምሳሌ፡ ምሥጢረ ሥላሴ ክፍል ፪"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                ተጨማሪ ማሳሰቢያ / የክፍሉ ሁኔታ (አማራጭ)
              </label>
              <textarea
                rows={2}
                maxLength={600}
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                placeholder="የክፍሉን ሂደት፣ የመምህር መገኘት ወይም ሌላ ማሳሰቢያ ይጻፉ..."
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLog}
                className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{savingLog ? 'በመላክ ላይ...' : 'ሪፖርቱን ላክ'}</span>
              </button>
            </div>
          </form>

          {myLogs.length > 0 && (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl divide-y divide-[#DFCFAF]">
              <div className="px-4 py-2.5 bg-[#FBF4E2] text-xs font-bold text-[#0B53A6]">
                የላኳቸው ሪፖርቶች ({myLogs.length})
              </div>
              {myLogs.slice(0, 10).map((l) => (
                <div key={l.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-[#8B1E1E] mr-2">{l.sessionDate}</span>
                    <span className="font-bold text-[#1F1915]">{l.lessonTopic}</span>
                    <span className="text-[#5C4E3D] ml-1.5">· {l.teacherName}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded border shrink-0 ${
                      l.status === 'reviewed'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-amber-50 text-amber-900 border-amber-300'
                    }`}
                  >
                    {l.status === 'reviewed' ? 'ታይቷል' : 'ተልኳል'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
