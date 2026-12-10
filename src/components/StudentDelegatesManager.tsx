import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CLASS_LEVEL_KEYS,
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  deleteStudentDelegate,
  searchStudentDirectoryServer,
  upsertStudentDelegate,
} from '../services/firestoreService';
import {
  ClassLevelKey,
  StudentDelegate,
  StudentDelegateStatus,
  StudentDirectoryEntry,
} from '../types';
import { formatFirestoreUserError } from '../utils/validation';

interface StudentDelegatesManagerProps {
  delegates: StudentDelegate[];
  studentDirectory: StudentDirectoryEntry[];
  assignerUid: string;
  assignerName: string;
  allowedClasses?: ClassLevelKey[];
}

const TITLE_PRESETS = ['የክፍል ተጠሪ', 'ረዳት የክፍል ተጠሪ', 'የክፍል መዝሙር ተጠሪ'];

export const StudentDelegatesManager: React.FC<StudentDelegatesManagerProps> = ({
  delegates,
  studentDirectory,
  assignerUid,
  assignerName,
  allowedClasses,
}) => {
  const visibleClasses = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? CLASS_LEVEL_KEYS.filter((c) => allowedClasses.includes(c))
        : CLASS_LEVEL_KEYS,
    [allowedClasses]
  );

  const [classFilter, setClassFilter] = useState<ClassLevelKey>(
    visibleClasses[0] || 'kedamay'
  );
  const [formOpen, setFormOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [serverStudents, setServerStudents] = useState<StudentDirectoryEntry[]>([]);
  const [searchingServer, setSearchingServer] = useState(false);

  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [selectedStudentName, setSelectedStudentName] = useState('');
  const [selectedBaptismal, setSelectedBaptismal] = useState('');
  const [selectedClass, setSelectedClass] = useState<ClassLevelKey>(
    visibleClasses[0] || 'kedamay'
  );
  const [titleAm, setTitleAm] = useState('የክፍል ተጠሪ');
  const [canTakeAttendance, setCanTakeAttendance] = useState(true);
  const [canReviewExcuses, setCanReviewExcuses] = useState(true);
  const [canSendClassAlerts, setCanSendClassAlerts] = useState(true);
  const [canLogClassReport, setCanLogClassReport] = useState(true);
  const [status, setStatus] = useState<StudentDelegateStatus>('active');

  const [saving, setSaving] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const activeClassFilter = visibleClasses.includes(classFilter)
    ? classFilter
    : visibleClasses[0] || 'kedamay';

  useEffect(() => {
    if (!formOpen) return;
    const timer = setTimeout(() => {
      setSearchingServer(true);
      searchStudentDirectoryServer({
        searchQuery: studentSearch,
        classFilter: selectedClass,
        pageSize: 30,
      })
        .then((res) => setServerStudents(res.items))
        .catch(() => setServerStudents([]))
        .finally(() => setSearchingServer(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [formOpen, studentSearch, selectedClass]);

  const classCandidates = useMemo(() => {
    const map = new Map<string, StudentDirectoryEntry>();
    for (const s of studentDirectory) {
      if (s.status !== 'approved') continue;
      if (normalizeClassLevel(s.classLevel) !== selectedClass) continue;
      map.set(s.studentUid || s.id, s);
    }
    for (const s of serverStudents) {
      if (s.status !== 'approved') continue;
      if (normalizeClassLevel(s.classLevel) !== selectedClass) continue;
      map.set(s.studentUid || s.id, s);
    }
    const q = studentSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((s) => {
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          (s.baptismalName || '').toLowerCase().includes(q) ||
          s.studentUid.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [studentDirectory, serverStudents, selectedClass, studentSearch]);

  const scopedDelegates = useMemo(
    () =>
      delegates.filter((d) =>
        visibleClasses.includes(normalizeClassLevel(d.classLevel))
      ),
    [delegates, visibleClasses]
  );

  const filteredDelegates = useMemo(
    () =>
      scopedDelegates.filter(
        (d) => normalizeClassLevel(d.classLevel) === activeClassFilter
      ),
    [scopedDelegates, activeClassFilter]
  );

  const openNewDelegate = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setSelectedStudentUid('');
    setSelectedStudentName('');
    setSelectedBaptismal('');
    setSelectedClass(activeClassFilter);
    setTitleAm('የክፍል ተጠሪ');
    setCanTakeAttendance(true);
    setCanReviewExcuses(true);
    setCanSendClassAlerts(true);
    setCanLogClassReport(true);
    setStatus('active');
    setStudentSearch('');
    setFormOpen(true);
  };

  const openEditDelegate = (d: StudentDelegate) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setSelectedStudentUid(d.studentUid);
    setSelectedStudentName(d.studentName);
    setSelectedBaptismal(d.baptismalName || '');
    setSelectedClass(normalizeClassLevel(d.classLevel));
    setTitleAm(d.titleAm || 'የክፍል ተጠሪ');
    setCanTakeAttendance(Boolean(d.canTakeAttendance));
    setCanReviewExcuses(Boolean(d.canReviewExcuses));
    setCanSendClassAlerts(Boolean(d.canSendClassAlerts));
    setCanLogClassReport(Boolean(d.canLogClassReport));
    setStatus(d.status);
    setFormOpen(true);
  };

  const handleSelectCandidate = (s: StudentDirectoryEntry) => {
    const uid = s.studentUid || s.id;
    setSelectedStudentUid(uid);
    setSelectedStudentName(s.fullName);
    setSelectedBaptismal(s.baptismalName || '');
    setSelectedClass(normalizeClassLevel(s.classLevel));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!selectedStudentUid || !selectedStudentName) {
      setErrorMsg('እባክዎ መጀመሪያ ከክፍሉ የጸደቁ ተማሪዎች መካከል አንዱን ይምረጡ።');
      return;
    }

    setSaving(true);
    try {
      await upsertStudentDelegate(assignerUid, {
        studentUid: selectedStudentUid,
        studentName: selectedStudentName,
        baptismalName: selectedBaptismal,
        classLevel: selectedClass,
        titleAm,
        canTakeAttendance,
        canReviewExcuses,
        canSendClassAlerts,
        canLogClassReport,
        status,
        assignedByName: assignerName,
      });
      setNoticeMsg(
        `${selectedStudentName} ለ${CLASS_LEVEL_LABELS[selectedClass]} «${titleAm}» ሆነው ተመድበዋል።`
      );
      setClassFilter(selectedClass);
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'የክፍል ተጠሪውን ማስቀመጥ አልተቻለም።'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (d: StudentDelegate) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyUid(d.studentUid);
    const nextStatus: StudentDelegateStatus = d.status === 'active' ? 'inactive' : 'active';
    try {
      await upsertStudentDelegate(assignerUid, {
        studentUid: d.studentUid,
        studentName: d.studentName,
        baptismalName: d.baptismalName,
        classLevel: d.classLevel,
        titleAm: d.titleAm,
        canTakeAttendance: d.canTakeAttendance,
        canReviewExcuses: d.canReviewExcuses,
        canSendClassAlerts: d.canSendClassAlerts,
        canLogClassReport: d.canLogClassReport,
        status: nextStatus,
        assignedByName: assignerName,
      });
      setNoticeMsg(
        nextStatus === 'active'
          ? `${d.studentName} ውክልናቸው ዳግም ተከፍቷል።`
          : `${d.studentName} ውክልናቸው ለጊዜው ታግዷል።`
      );
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ሁኔታውን መቀየር አልተቻለም።'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleDelete = async (d: StudentDelegate) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyUid(d.studentUid);
    try {
      await deleteStudentDelegate(d.studentUid);
      setNoticeMsg(`${d.studentName} ከክፍል ተጠሪነት ተነስተዋል።`);
      setConfirmDeleteUid(null);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ተጠሪውን ማንሳት አልተቻለም።'));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0B53A6] inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#8B1E1E]" />
            <span>የክፍል ተጠሪዎች (አለቆች) ውክልና</span>
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            ታማኝ ተማሪዎች ተማሪነታቸውን ሳይለቁ ለራሳቸው ክፍል ብቻ ስመ ጥሪ፣ ፈቃድ፣ ማስታወቂያ እና ሪፖርት እንዲረዱ ይመድቡ።
          </p>
        </div>

        <button
          type="button"
          onClick={() => (formOpen ? setFormOpen(false) : openNewDelegate())}
          className="px-3.5 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>{formOpen ? 'ቅጹን ዝጋ' : '+ አዲስ የክፍል ተጠሪ መድብ'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg p-3 text-xs sm:text-sm">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="border border-emerald-700/30 bg-emerald-50/90 text-emerald-900 rounded-lg p-3 text-xs sm:text-sm">
          {noticeMsg}
        </div>
      )}

      {/* Class Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {visibleClasses.map((cls) => {
          const count = scopedDelegates.filter(
            (d) => normalizeClassLevel(d.classLevel) === cls && d.status === 'active'
          ).length;
          const active = activeClassFilter === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => setClassFilter(cls)}
              className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                active
                  ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                  : 'bg-[#FFFDF7] text-[#1F1915] border-[#DFCFAF] hover:bg-[#FBF4E2]'
              }`}
            >
              <span className="text-xs sm:text-sm font-bold truncate">
                {CLASS_LEVEL_LABELS[cls]}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-mono font-bold rounded tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-[#FBF4E2] text-[#0B53A6]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Add / Edit Delegate Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF7] border-2 border-[#C9973E]/70 rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#DFCFAF] pb-2.5">
            <h4 className="text-sm font-bold text-[#8B1E1E]">
              {selectedStudentUid ? `ተጠሪ አስተካክል፡ ${selectedStudentName}` : 'አዲስ የክፍል ተጠሪ መመደቢያ'}
            </h4>
            <select
              aria-label="Class Level for Delegate"
              value={selectedClass}
              onChange={(e) => {
                setSelectedClass(e.target.value as ClassLevelKey);
                setSelectedStudentUid('');
                setSelectedStudentName('');
              }}
              className="px-2.5 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] rounded-md font-semibold text-[#0B53A6]"
            >
              {visibleClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {CLASS_LEVEL_LABELS[cls]}
                </option>
              ))}
            </select>
          </div>

          {!selectedStudentUid ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-[#4A3E31]">
                ፩. ከ{CLASS_LEVEL_LABELS[selectedClass]} ተማሪዎች መካከል ይምረጡ
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#706252] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="በስም፣ በክርስትና ስም ወይም በስልክ ይፈልጉ..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
                />
              </div>

              <div className="max-h-52 overflow-y-auto border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-[#FAF7F0]/60">
                {searchingServer && classCandidates.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#5C4E3D]">ተማሪዎችን በመፈለግ ላይ...</p>
                ) : classCandidates.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#5C4E3D]">
                    በ{CLASS_LEVEL_LABELS[selectedClass]} የጸደቀ ተማሪ አልተገኘም።
                  </p>
                ) : (
                  classCandidates.slice(0, 30).map((st) => {
                    const uid = st.studentUid || st.id;
                    const alreadyDelegate = delegates.some((d) => d.studentUid === uid);
                    return (
                      <button
                        key={uid}
                        type="button"
                        onClick={() => handleSelectCandidate(st)}
                        className="w-full px-3 py-2 text-left hover:bg-[#FBF4E2] flex items-center justify-between gap-2 text-xs sm:text-sm cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#1F1915]">{st.fullName}</span>
                          {st.baptismalName && (
                            <span className="text-xs text-[#5C4E3D] ml-1.5">
                              ({st.baptismalName})
                            </span>
                          )}
                        </div>
                        <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-[#0B53A6]/10 text-[#0B53A6] shrink-0">
                          {alreadyDelegate ? 'ቀድሞ ተመድቧል (አስተካክል)' : 'ምረጥ'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-[#1F1915]">
                  {selectedStudentName}{' '}
                  {selectedBaptismal && (
                    <span className="text-xs font-normal text-[#5C4E3D]">
                      ({selectedBaptismal})
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#0B53A6] font-semibold">
                  {CLASS_LEVEL_LABELS[selectedClass]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedStudentUid('');
                  setSelectedStudentName('');
                }}
                className="text-xs font-semibold text-[#8B1E1E] hover:underline cursor-pointer"
              >
                ሌላ ተማሪ ቀይር
              </button>
            </div>
          )}

          {/* Title & Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                ፪. የኃላፊነት መጠሪያ
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {TITLE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTitleAm(preset)}
                    className="px-2 py-0.5 text-[11px] bg-[#FBF4E2] border border-[#DFCFAF] rounded text-[#4A3E31] hover:bg-[#F3E7C9] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                ሁኔታ
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StudentDelegateStatus)}
                className="w-full px-3 py-2 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#1F1915]"
              >
                <option value="active">ንቁ (ክፍት)</option>
                <option value="inactive">ለጊዜው የታገደ</option>
              </select>
            </div>
          </div>

          {/* 4 Granular Permissions */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#4A3E31]">
              ፫. ተጠሪው ተማሪ የሚሠራቸው ተግባራት (ይምረጡ)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={canTakeAttendance}
                  onChange={(e) => setCanTakeAttendance(e.target.checked)}
                  className="mt-0.5 accent-[#0B53A6]"
                />
                <span className="text-xs">
                  <strong className="block text-[#1F1915]">ስመ ጥሪ (Attendance) መውሰድ</strong>
                  <span className="text-[#5C4E3D]">መምህሩ ሳይዝ ሲወጣ የክፍሉን ተገኝነት መመዝገብ</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={canReviewExcuses}
                  onChange={(e) => setCanReviewExcuses(e.target.checked)}
                  className="mt-0.5 accent-[#0B53A6]"
                />
                <span className="text-xs">
                  <strong className="block text-[#1F1915]">የፈቃድ ጥያቄዎችን ማየትና ማጽደቅ</strong>
                  <span className="text-[#5C4E3D]">የክፍሉ ተማሪዎች የሚልኩትን የመቅረት ፈቃድ መገምገም</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={canSendClassAlerts}
                  onChange={(e) => setCanSendClassAlerts(e.target.checked)}
                  className="mt-0.5 accent-[#0B53A6]"
                />
                <span className="text-xs">
                  <strong className="block text-[#1F1915]">ለክፍሉ ማስታወቂያ መላክ</strong>
                  <span className="text-[#5C4E3D]">ለራሱ ክፍል ተማሪዎች ብቻ አስፈላጊ መልእክት ማድረስ</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={canLogClassReport}
                  onChange={(e) => setCanLogClassReport(e.target.checked)}
                  className="mt-0.5 accent-[#0B53A6]"
                />
                <span className="text-xs">
                  <strong className="block text-[#1F1915]">የዕለት ክፍል ሪፖርት መጻፍ</strong>
                  <span className="text-[#5C4E3D]">የገባውን መምህር፣ ርዕስ እና የክፍሉን ሁኔታ ሪፖርት ማድረግ</span>
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-lg text-[#4A3E31] cursor-pointer"
            >
              ተመለስ
            </button>
            <button
              type="submit"
              disabled={saving || !selectedStudentUid}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'በማስቀመጥ ላይ...' : 'ውክልናውን አስቀምጥ'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Delegates for Selected Class */}
      {filteredDelegates.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-8 text-center space-y-2">
          <Users className="w-7 h-7 text-[#0B53A6]/50 mx-auto" />
          <p className="text-sm font-bold text-[#1F1915]">
            በ{CLASS_LEVEL_LABELS[activeClassFilter]} እስካሁን የተመደበ የክፍል ተጠሪ የለም።
          </p>
          <p className="text-xs text-[#5C4E3D]">
            «+ አዲስ የክፍል ተጠሪ መድብ» የሚለውን በመጫን ከክፍሉ ታማኝ ተማሪ መምረጥ ይችላሉ።
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredDelegates.map((d) => {
            const isActive = d.status === 'active';
            const isConfirmingDel = confirmDeleteUid === d.studentUid;
            return (
              <div
                key={d.studentUid}
                className={`border rounded-xl p-4 space-y-3 bg-[#FFFDF7] ${
                  isActive ? 'border-[#C9973E]/70' : 'border-[#DFCFAF] opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[#1F1915]">
                        {d.studentName}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-gray-100 text-gray-700 border-gray-300'
                        }`}
                      >
                        {isActive ? 'ንቁ' : 'የታገደ'}
                      </span>
                    </div>
                    <p className="text-xs text-[#0B53A6] font-semibold mt-0.5">
                      {d.titleAm} · {CLASS_LEVEL_LABELS[normalizeClassLevel(d.classLevel)]}
                    </p>
                    <p className="text-[11px] text-[#5C4E3D]">
                      የመደበው፡ {d.assignedByName}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditDelegate(d)}
                      title="ፍቃዶችን አስተካክል"
                      className="p-1.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === d.studentUid}
                      onClick={() => handleToggleStatus(d)}
                      title={isActive ? 'ለጊዜው አግድ' : 'ዳግም ክፈት'}
                      className="p-1.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded-md text-[#4A3E31] hover:bg-[#F3E7C9] disabled:opacity-50 cursor-pointer"
                    >
                      {isActive ? (
                        <PauseCircle className="w-3.5 h-3.5 text-amber-700" />
                      ) : (
                        <PlayCircle className="w-3.5 h-3.5 text-emerald-700" />
                      )}
                    </button>
                    {isConfirmingDel ? (
                      <button
                        type="button"
                        disabled={busyUid === d.studentUid}
                        onClick={() => handleDelete(d)}
                        className="px-2 py-1 text-[11px] font-bold bg-[#8B1E1E] text-white rounded-md cursor-pointer"
                      >
                        አረጋግጥ
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUid(d.studentUid)}
                        title="ውክልና አንሳ"
                        className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/30 rounded-md text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {d.canTakeAttendance && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                      ✓ ስመ ጥሪ
                    </span>
                  )}
                  {d.canReviewExcuses && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#0B53A6] border border-blue-200 rounded">
                      ✓ የፈቃድ ጥያቄ
                    </span>
                  )}
                  {d.canSendClassAlerts && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200 rounded">
                      ✓ ማስታወቂያ
                    </span>
                  )}
                  {d.canLogClassReport && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#FBF4E2] text-[#8B1E1E] border border-[#DFCFAF] rounded">
                      ✓ የዕለት ሪፖርት
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
