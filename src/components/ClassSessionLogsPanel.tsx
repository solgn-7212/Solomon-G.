import React, { useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, ClipboardList, Trash2 } from 'lucide-react';
import {
  CLASS_LEVEL_KEYS,
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  deleteClassSessionLog,
  reviewClassSessionLog,
} from '../services/firestoreService';
import {
  ClassLevelKey,
  ClassSessionAttendanceFlag,
  ClassSessionLog,
  TimetableDayType,
} from '../types';
import { formatIsoToEthiopianAm } from '../utils/ethiopianCalendar';
import { formatFirestoreUserError } from '../utils/validation';

interface ClassSessionLogsPanelProps {
  logs: ClassSessionLog[];
  reviewerUid: string;
  reviewerName: string;
  staffEmails: string[];
  allowedClasses?: ClassLevelKey[];
  canDelete?: boolean;
}

const DAY_LABELS: Record<TimetableDayType, string> = {
  saturday: 'ቅዳሜ',
  sunday: 'እሑድ',
  distance_sunday: 'የርቀት እሑድ — Coming Soon (በቅርቡ)',
};

const ATT_FLAG_META: Record<
  ClassSessionAttendanceFlag,
  { label: string; cls: string }
> = {
  teacher_recorded: {
    label: 'ስመ ጥሪ መምህሩ ወስዷል',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  delegate_recorded: {
    label: 'ስመ ጥሪ በተጠሪ ተወስዷል',
    cls: 'bg-blue-50 text-[#0B53A6] border-blue-200',
  },
  not_recorded: {
    label: 'ስመ ጥሪ አልተወሰደም',
    cls: 'bg-amber-50 text-amber-900 border-amber-200',
  },
};

export const ClassSessionLogsPanel: React.FC<ClassSessionLogsPanelProps> = ({
  logs,
  reviewerUid,
  reviewerName,
  staffEmails,
  allowedClasses,
  canDelete = false,
}) => {
  const visibleClasses = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? CLASS_LEVEL_KEYS.filter((c) => allowedClasses.includes(c))
        : CLASS_LEVEL_KEYS,
    [allowedClasses]
  );

  const [classFilter, setClassFilter] = useState<'all' | ClassLevelKey>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredLogs = useMemo(
    () =>
      logs.filter((l) => {
        const cls = normalizeClassLevel(l.classLevel);
        if (!visibleClasses.includes(cls)) return false;
        if (classFilter !== 'all' && cls !== classFilter) return false;
        return true;
      }),
    [logs, visibleClasses, classFilter]
  );

  const handleReview = async (log: ClassSessionLog) => {
    setErrorMsg(null);
    setBusyId(log.id);
    try {
      await reviewClassSessionLog(log, {
        uid: reviewerUid,
        name: reviewerName,
        staffEmails,
      });
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ሪፖርቱን ማረጋገጥ አልተቻለም።'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    setBusyId(id);
    try {
      await deleteClassSessionLog(id);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ሪፖርቱን መሰረዝ አልተቻለም።'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-xl p-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[#0B53A6] inline-flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#8B1E1E]" />
            <span>የክፍል ተጠሪዎች የዕለት ትምህርት ሪፖርት</span>
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            በክፍል ተጠሪ ተማሪዎች የተላኩ የዕለቱ መምህር፣ የትምህርት ርዕስ እና የስመ ጥሪ ሁኔታ ሪፖርቶች።
          </p>
        </div>

        <select
          aria-label="Filter logs by class"
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevelKey)}
          className="px-3 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-lg font-semibold text-[#1F1915] self-start sm:self-auto"
        >
          <option value="all">ሁሉም ክፍሎች</option>
          {visibleClasses.map((cls) => (
            <option key={cls} value={cls}>
              {CLASS_LEVEL_LABELS[cls]}
            </option>
          ))}
        </select>
      </div>

      {errorMsg && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-lg p-3 text-xs">
          {errorMsg}
        </div>
      )}

      {filteredLogs.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-7 text-center space-y-1.5">
          <BookOpenCheck className="w-6 h-6 text-[#0B53A6]/50 mx-auto" />
          <p className="text-xs sm:text-sm font-semibold text-[#1F1915]">
            እስካሁን የቀረበ የክፍል ተጠሪ ሪፖርት የለም።
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredLogs.map((log) => {
            const flagMeta = ATT_FLAG_META[log.attendanceFlag];
            const isReviewed = log.status === 'reviewed';
            return (
              <div
                key={log.id}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#8B1E1E]">
                      {formatIsoToEthiopianAm(log.sessionDate, { includeWeekday: true })}
                    </span>
                    <span className="px-2 py-0.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded font-semibold text-[#0B53A6]">
                      {CLASS_LEVEL_LABELS[normalizeClassLevel(log.classLevel)]}
                    </span>
                    <span className="text-[#5C4E3D]">{DAY_LABELS[log.dayType]}</span>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${flagMeta.cls}`}>
                      {flagMeta.label}
                    </span>
                  </div>

                  <p className="text-sm font-bold text-[#1F1915]">
                    ርዕስ፡ {log.lessonTopic}
                  </p>
                  <p className="text-xs text-[#4A3E31]">
                    ያስተማረው መምህር፡ <strong>{log.teacherName}</strong> · ሪፖርት ያደረገው ተጠሪ፡{' '}
                    <strong>{log.delegateName}</strong>
                  </p>
                  {log.notes && (
                    <p className="text-xs text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF]/80 rounded px-2.5 py-1.5 mt-1">
                      {log.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isReviewed ? (
                    <span className="px-2.5 py-1 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-lg inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ታይቷል ({log.reviewedByName})</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === log.id}
                      onClick={() => handleReview(log)}
                      className="px-3 py-1.5 text-xs font-bold bg-[#0B53A6] text-white rounded-lg hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{busyId === log.id ? 'በማረጋገጥ ላይ...' : 'ታይቷል (አረጋግጥ)'}</span>
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      disabled={busyId === log.id}
                      onClick={() => handleDelete(log.id)}
                      title="ሪፖርቱን አጥፋ"
                      className="p-1.5 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-lg text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
