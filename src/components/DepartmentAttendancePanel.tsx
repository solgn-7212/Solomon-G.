import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../firebase';
import { DEPT_WORKSPACE_CONFIGS } from '../data/departmentWorkspaces';
import {
  formatIsoToEthiopianAm,
  getTodayIsoDate,
} from '../utils/ethiopianCalendar';
import { EthiopianDateInput } from './EthiopianDateInput';
import {
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
  OFFICIAL_CLASS_CURRICULA,
} from '../data/educationCurriculum';
import {
  deleteAttendanceRecord,
  fetchStudentDirectoryCount,
  saveWeeklyAttendanceBatch,
  searchStudentDirectoryServer,
  subscribeDeptAttendance,
} from '../services/firestoreService';
import {
  AttendanceRecord,
  AttendanceStatus,
  ClassLevelKey,
  OfficialDepartment,
  StudentDirectoryEntry,
  StudentStudyMode,
} from '../types';

interface DepartmentAttendancePanelProps {
  dept: OfficialDepartment;
  user: User;
  isSuperAdmin: boolean;
  studentDirectory: StudentDirectoryEntry[];
  allowedClasses?: ClassLevelKey[];
}

interface RosterStudent {
  studentUid: string;
  fullName: string;
  baptismalName: string;
  classLevel: ClassLevelKey;
  department: OfficialDepartment | 'general';
  studyMode?: 'regular' | 'distance';
}

const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { labelAm: string; ariaLabelAm: string; activeCls: string; badgeCls: string }
> = {
  present: {
    labelAm: '✓',
    ariaLabelAm: 'ተገኝቷል',
    activeCls: 'bg-emerald-700 text-white border-emerald-700',
    badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  late: {
    labelAm: '✓',
    ariaLabelAm: 'ተገኝቷል',
    activeCls: 'bg-emerald-700 text-white border-emerald-700',
    badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  excused: {
    labelAm: '✕',
    ariaLabelAm: 'ቀርቷል',
    activeCls: 'bg-[#8B1E1E] text-white border-[#8B1E1E]',
    badgeCls: 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/35',
  },
  absent: {
    labelAm: '✕',
    ariaLabelAm: 'ቀርቷል',
    activeCls: 'bg-[#8B1E1E] text-white border-[#8B1E1E]',
    badgeCls: 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/35',
  },
};

function getTodayIso(): string {
  return getTodayIsoDate();
}

export function DepartmentAttendancePanel({
  dept,
  user,
  isSuperAdmin,
  studentDirectory,
  allowedClasses,
}: DepartmentAttendancePanelProps) {
  const cfg = DEPT_WORKSPACE_CONFIGS[dept];
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [sessionDate, setSessionDate] = useState<string>(() => getTodayIso());
  const [sessionTitle, setSessionTitle] = useState<string>(
    `ሳምንታዊ የ${cfg.nameAm} መርሐግብር`
  );
  const visibleClasses = useMemo(() => {
    if (!allowedClasses || allowedClasses.length === 0) return OFFICIAL_CLASS_CURRICULA;
    return OFFICIAL_CLASS_CURRICULA.filter((c) => allowedClasses.includes(c.key));
  }, [allowedClasses]);
  const [classFilter, setClassFilter] = useState<ClassLevelKey>(
    () => (allowedClasses && allowedClasses[0]) || 'kedamay'
  );
  useEffect(() => {
    if (visibleClasses.length > 0 && !visibleClasses.some((c) => c.key === classFilter)) {
      setClassFilter(visibleClasses[0].key);
    }
  }, [visibleClasses, classFilter]);
  const [studyModeFilter, setStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [studentSearch, setStudentSearch] = useState('');

  const [draftStatusMap, setDraftStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [draftNotesMap, setDraftNotesMap] = useState<Record<string, string>>({});

  const PAGE_SIZE = 50;
  const [showRawHistory, setShowRawHistory] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [rosterPage, setRosterPage] = useState(0);

  const [serverDirCount, setServerDirCount] = useState<number | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [serverExtraStudents, setServerExtraStudents] = useState<StudentDirectoryEntry[]>([]);
  const [serverDirCursor, setServerDirCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [serverDirHasMore, setServerDirHasMore] = useState(false);
  const [loadingServerDir, setLoadingServerDir] = useState(false);

  useEffect(() => {
    setSessionTitle(`ሳምንታዊ የ${cfg.nameAm} መርሐግብር`);
  }, [cfg.nameAm]);

  useEffect(() => {
    if (!user?.email) return;
    fetchStudentDirectoryCount()
      .then((count) => setServerDirCount(count))
      .catch(() => {});
  }, [user?.email]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(studentSearch);
    }, 280);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  useEffect(() => {
    setRosterPage(0);
  }, [classFilter, studyModeFilter, debouncedSearch]);

  useEffect(() => {
    if (!user?.email) return;
    const q = debouncedSearch.trim();
    let cancelled = false;
    setLoadingServerDir(true);
    searchStudentDirectoryServer({
      searchQuery: q,
      classFilter,
      pageSize: PAGE_SIZE,
      cursor: null,
    })
      .then((res) => {
        if (cancelled) return;
        setServerExtraStudents(res.items);
        setServerDirCursor(res.lastDoc);
        setServerDirHasMore(res.hasMore);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingServerDir(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.email, debouncedSearch, classFilter]);

  const handleLoadMoreFromServer = async () => {
    if (loadingServerDir) return;
    setLoadingServerDir(true);
    try {
      const res = await searchStudentDirectoryServer({
        searchQuery: debouncedSearch.trim(),
        classFilter,
        pageSize: PAGE_SIZE,
        cursor: serverDirCursor,
      });
      setServerExtraStudents((prev) => {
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
      setServerDirCursor(res.lastDoc);
      setServerDirHasMore(res.hasMore);
    } catch {
      // ignore transient error
    } finally {
      setLoadingServerDir(false);
    }
  };

  useEffect(() => {
    const email = user?.email;
    if (!email) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeDeptAttendance(
      dept,
      email,
      isSuperAdmin,
      (items) => {
        setRecords(items);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [dept, user?.email, isSuperAdmin]);

  const recordsById = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const rec of records) {
      map.set(rec.id, rec);
    }
    return map;
  }, [records]);

  const rosterStudents: RosterStudent[] = useMemo(() => {
    const map = new Map<string, RosterStudent>();
    for (const entry of studentDirectory) {
      if (entry.status !== 'approved') continue;
      map.set(entry.studentUid, {
        studentUid: entry.studentUid,
        fullName: entry.fullName,
        baptismalName: entry.baptismalName,
        classLevel: normalizeClassLevel(entry.classLevel),
        department: entry.department,
        studyMode: entry.studyMode === 'distance' ? 'distance' : 'regular',
      });
    }
    for (const entry of serverExtraStudents) {
      if (entry.status !== 'approved') continue;
      if (!map.has(entry.studentUid)) {
        map.set(entry.studentUid, {
          studentUid: entry.studentUid,
          fullName: entry.fullName,
          baptismalName: entry.baptismalName,
          classLevel: normalizeClassLevel(entry.classLevel),
          department: entry.department,
          studyMode: entry.studyMode === 'distance' ? 'distance' : 'regular',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [studentDirectory, serverExtraStudents]);

  useEffect(() => {
    const nextStatus: Record<string, AttendanceStatus> = {};
    const nextNotes: Record<string, string> = {};
    let loadedTitle = '';
    for (const rec of records) {
      if (rec.sessionDate === sessionDate) {
        nextStatus[rec.studentUid] =
          rec.status === 'present' || rec.status === 'late' ? 'present' : 'absent';
        nextNotes[rec.studentUid] = rec.notes || '';
        if (!loadedTitle && rec.sessionTitle) {
          loadedTitle = rec.sessionTitle;
        }
      }
    }
    setDraftStatusMap(nextStatus);
    setDraftNotesMap(nextNotes);
    if (loadedTitle) {
      setSessionTitle(loadedTitle);
    }
  }, [sessionDate, records]);

  const filteredRoster = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    const digitsOnly = q.replace(/\D/g, '');
    return rosterStudents.filter((st) => {
      if (st.classLevel !== classFilter) return false;
      if (studyModeFilter !== 'all') {
        const mode: StudentStudyMode = st.studyMode === 'distance' ? 'distance' : 'regular';
        if (mode !== studyModeFilter) return false;
      }
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.baptismalName.toLowerCase().includes(q) ||
        st.studentUid.toLowerCase().includes(q) ||
        (digitsOnly.length >= 6 && st.studentUid.includes(digitsOnly))
      );
    });
  }, [rosterStudents, classFilter, studyModeFilter, studentSearch]);

  const rosterTotalPages = Math.max(1, Math.ceil(filteredRoster.length / PAGE_SIZE));
  const pagedRoster = useMemo(() => {
    const safePage = Math.min(rosterPage, rosterTotalPages - 1);
    const start = safePage * PAGE_SIZE;
    return filteredRoster.slice(start, start + PAGE_SIZE);
  }, [filteredRoster, rosterPage, rosterTotalPages]);

  const selectedCount = useMemo(
    () =>
      filteredRoster.filter((st) => Boolean(draftStatusMap[st.studentUid])).length,
    [filteredRoster, draftStatusMap]
  );

  const distinctSessions = useMemo(() => {
    const grouped = new Map<
      string,
      {
        sessionDate: string;
        sessionTitle: string;
        attended: number;
        absent: number;
        total: number;
        recordedByDelegate: boolean;
      }
    >();
    const allowedSet =
      allowedClasses && allowedClasses.length > 0 ? new Set(allowedClasses) : null;
    for (const rec of records) {
      if (allowedSet && !allowedSet.has(normalizeClassLevel(rec.classLevel))) continue;
      const cur = grouped.get(rec.sessionDate) || {
        sessionDate: rec.sessionDate,
        sessionTitle: rec.sessionTitle,
        attended: 0,
        absent: 0,
        total: 0,
        recordedByDelegate: false,
      };
      if (rec.status === 'present' || rec.status === 'late') cur.attended += 1;
      else if (rec.status === 'absent') cur.absent += 1;
      if (rec.recordedByUid.startsWith('stu_')) {
        cur.recordedByDelegate = true;
      }
      cur.total += 1;
      grouped.set(rec.sessionDate, cur);
    }
    return Array.from(grouped.values()).sort((a, b) =>
      b.sessionDate.localeCompare(a.sessionDate)
    );
  }, [records, allowedClasses]);

  const sessionRecords = useMemo(() => {
    const allowedSet =
      allowedClasses && allowedClasses.length > 0 ? new Set(allowedClasses) : null;
    return records.filter(
      (rec) =>
        rec.sessionDate === sessionDate &&
        (!allowedSet || allowedSet.has(normalizeClassLevel(rec.classLevel)))
    );
  }, [records, sessionDate, allowedClasses]);

  const handleMarkAllFiltered = (status: AttendanceStatus) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setDraftStatusMap((prev) => {
      const next = { ...prev };
      for (const st of pagedRoster) {
        next[st.studentUid] = status;
      }
      return next;
    });
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const entriesToSave = rosterStudents
      .filter((st) => Boolean(draftStatusMap[st.studentUid]))
      .map((st) => ({
        studentUid: st.studentUid,
        studentName: st.fullName,
        baptismalName: st.baptismalName,
        classLevel: st.classLevel,
        status: draftStatusMap[st.studentUid],
        notes: draftNotesMap[st.studentUid] || '',
      }));

    if (entriesToSave.length === 0) {
      setErrorMsg('ቢያንስ ለአንድ ተማሪ የተገኝነት ሁኔታ ይምረጡ።');
      return;
    }

    const staffEmails = Array.from(
      new Set([user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean))
    ).slice(0, 10);

    setSaving(true);
    try {
      const savedCount = await saveWeeklyAttendanceBatch(
        user.uid,
        {
          department: dept,
          sessionDate,
          sessionTitle,
          staffEmails,
          entries: entriesToSave,
        },
        recordsById
      );
      setNoticeMsg(
        `የ${formatIsoToEthiopianAm(sessionDate, { includeWeekday: true })} ተገኝነት (${savedCount} ተማሪዎች) ተቀምጧል።`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ተገኝነቱን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setDeletingId(id);
    try {
      await deleteAttendanceRecord(id);
      setNoticeMsg('መዝገቡ ተሰርዟል።');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'መዝገቡን መሰረዝ አልተቻለም።');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs sm:text-sm print:hidden">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="border border-emerald-700/30 bg-emerald-50/80 text-emerald-900 rounded-md p-3 text-xs sm:text-sm print:hidden">
          {noticeMsg}
        </div>
      )}

      {/* Clean Roll-Call Card */}
      <form
        onSubmit={handleSaveAttendance}
        className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-4 print:hidden"
      >
        {/* Session Date & Title */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
              ቀን (በኢ.ዘ.)
            </label>
            <EthiopianDateInput
              value={sessionDate}
              onChange={setSessionDate}
              compact
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
              የመርሐግብር ርዕስ
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              placeholder={`ሳምንታዊ የ${cfg.nameAm} መርሐግብር`}
              className="w-full px-3 py-1.5 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
            />
          </div>
        </div>

        {/* Dedicated Class-Only Selector Buttons */}
        <div
          className={`grid grid-cols-2 ${
            visibleClasses.length >= 4
              ? 'sm:grid-cols-4'
              : visibleClasses.length === 3
              ? 'sm:grid-cols-3'
              : visibleClasses.length === 2
              ? 'sm:grid-cols-2'
              : 'sm:grid-cols-1'
          } gap-1.5`}
        >
          {visibleClasses.map((cls) => {
            const active = classFilter === cls.key;
            return (
              <button
                key={cls.key}
                type="button"
                onClick={() => setClassFilter(cls.key)}
                className={`px-3 py-2 text-xs font-bold rounded-md border text-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                    : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                }`}
              >
                {cls.labelAm}
              </button>
            );
          })}
        </div>

        {/* Search, Study Mode Filter & Quick Mark All */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[#7D6C57] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="ተማሪ ፈልግ..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-0.5 bg-[#FAF7F0] border border-[#DFCFAF] rounded-md">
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
                className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                  studyModeFilter === opt.id
                    ? 'bg-[#143A6B] text-white'
                    : 'text-[#4A3E31] hover:bg-white'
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
            aria-label={`ሁሉንም ✓ (${pagedRoster.length})`}
            className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 rounded hover:bg-emerald-100 whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>ሁሉም ✓ ({pagedRoster.length})</span>
          </button>
        </div>

        {/* Clean Student Rows */}
        {(loading || loadingServerDir) && pagedRoster.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#5C4E3D]">
            በመጫን ላይ...
          </div>
        ) : filteredRoster.length === 0 ? (
          <div className="border border-[#DFCFAF] rounded-md p-6 text-center space-y-1.5 bg-[#FBF4E2]/40">
            <Users className="w-6 h-6 text-[#0B53A6]/50 mx-auto" />
            <p className="text-xs sm:text-sm font-semibold text-[#1F1915]">
              የተገኘ ተማሪ የለም።
            </p>
          </div>
        ) : (
          <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FFFDF7] overflow-hidden">
            {pagedRoster.map((st) => {
              const curStatus = draftStatusMap[st.studentUid];
              return (
                <div
                  key={st.studentUid}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#FBF4E2]/35"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#1F1915] truncate">
                      {st.fullName}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] bg-[#FBF4E2] border border-[#DFCFAF] rounded text-[#0B53A6] shrink-0">
                      {CLASS_LEVEL_LABELS[st.classLevel]}
                    </span>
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
                        const isSelected = curStatus === statusKey;
                        return (
                          <button
                            key={statusKey}
                            type="button"
                            title={meta.ariaLabelAm}
                            aria-label={meta.ariaLabelAm}
                            onClick={() =>
                              setDraftStatusMap((prev) => ({
                                ...prev,
                                [st.studentUid]: statusKey,
                              }))
                            }
                            className={`px-3 py-1 text-xs font-bold min-w-[38px] text-center rounded border transition-colors whitespace-nowrap cursor-pointer ${
                              isSelected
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

            {(rosterTotalPages > 1 || serverDirHasMore || (serverDirCount !== null && serverDirCount > rosterStudents.length)) && (
              <div className="px-3.5 py-2.5 bg-[#FBF4E2]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono tabular-nums text-[#4A3E31]">
                  ገጽ {rosterPage + 1} / {rosterTotalPages}
                </span>
                <div className="flex items-center gap-2">
                  {(serverDirHasMore || (serverDirCount !== null && serverDirCount > rosterStudents.length)) && (
                    <button
                      type="button"
                      disabled={loadingServerDir}
                      onClick={handleLoadMoreFromServer}
                      className="px-2.5 py-1 font-semibold bg-[#FBF4E2] border border-[#C9973E] rounded text-[#0B53A6] disabled:opacity-45 cursor-pointer"
                    >
                      {loadingServerDir ? 'በመጫን ላይ...' : '+ ተጨማሪ ጫን'}
                    </button>
                  )}
                  {rosterTotalPages > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={rosterPage === 0}
                        onClick={() => setRosterPage((p) => Math.max(0, p - 1))}
                        className="px-2.5 py-1 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>ቀዳሚ</span>
                      </button>
                      <button
                        type="button"
                        disabled={rosterPage >= rosterTotalPages - 1}
                        onClick={() => setRosterPage((p) => Math.min(rosterTotalPages - 1, p + 1))}
                        className="px-2.5 py-1 font-semibold bg-[#0B53A6] text-white rounded disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>ቀጣይ</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#5C4E3D] tabular-nums">
            የተመረጡት፡ <strong className="text-[#0B53A6] font-mono">{selectedCount}</strong>
          </span>
          <button
            type="submit"
            disabled={saving || rosterStudents.length === 0}
            className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'በማስቀመጥ ላይ...' : 'ተገኝነት አስቀምጥ'}</span>
          </button>
        </div>
      </form>

      {/* Compact Recent Sessions List */}
      {distinctSessions.length > 0 && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-[#0B53A6] inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>ቀደም ሲል የተመዘገቡ ቀናት ({distinctSessions.length})</span>
            </h3>
            {sessionRecords.length > 0 && (
              <button
                type="button"
                onClick={() => setShowRawHistory((prev) => !prev)}
                className="text-xs font-semibold text-[#8B1E1E] hover:underline cursor-pointer print:hidden"
              >
                {showRawHistory
                  ? 'ዝርዝር ደብቅ'
                  : `የ${formatIsoToEthiopianAm(sessionDate)} መዝገቦችን አጥፋ/እይ`}
              </button>
            )}
          </div>

          <div className="divide-y divide-[#DFCFAF]">
            {distinctSessions.slice(0, 10).map((sess) => {
              const rate =
                sess.total > 0 ? Math.round((sess.attended / sess.total) * 100) : 0;
              const isActiveDate = sess.sessionDate === sessionDate;
              return (
                <div
                  key={sess.sessionDate}
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                    isActiveDate ? 'bg-[#FBF4E2]/70' : 'hover:bg-[#FBF4E2]/40'
                  }`}
                >
                  <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span className="font-mono font-bold text-[#8B1E1E] tabular-nums">
                      {formatIsoToEthiopianAm(sess.sessionDate, { includeWeekday: true })}
                    </span>
                    <span className="font-semibold text-[#1F1915] truncate">
                      {sess.sessionTitle}
                    </span>
                    <span className="font-mono tabular-nums text-[#5C4E3D]">
                      ({sess.attended}/{sess.total} · {rate}%)
                    </span>
                    {sess.recordedByDelegate && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-50 text-[#0B53A6] border border-blue-200 rounded">
                        በክፍል ተጠሪ የተመዘገበ
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSessionDate(sess.sessionDate)}
                    className="px-2.5 py-1 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] shrink-0 cursor-pointer print:hidden"
                  >
                    ክፈት
                  </button>
                </div>
              );
            })}
          </div>

          {showRawHistory && sessionRecords.length > 0 && (
            <div className="border-t border-[#DFCFAF] divide-y divide-[#DFCFAF]">
              {sessionRecords.map((rec) => {
                const meta = ATTENDANCE_STATUS_META[rec.status];
                const isDelegateRecord = rec.recordedByUid.startsWith('stu_');
                return (
                  <div
                    key={rec.id}
                    className="px-4 py-2 flex items-center justify-between gap-3 text-xs bg-[#FFFDF7]"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-semibold text-[#1F1915] truncate">
                        {rec.studentName}
                      </span>
                      {isDelegateRecord && (
                        <span
                          title={rec.recordedByUid}
                          className="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-50 text-[#0B53A6] border border-blue-200 rounded shrink-0"
                        >
                          በተጠሪ ተማሪ
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        title={meta.ariaLabelAm}
                        aria-label={meta.ariaLabelAm}
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${meta.badgeCls}`}
                      >
                        {meta.labelAm}
                      </span>
                      <button
                        type="button"
                        disabled={deletingId === rec.id}
                        onClick={() => handleDeleteRecord(rec.id)}
                        title="አጥፋ"
                        className="p-1 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
