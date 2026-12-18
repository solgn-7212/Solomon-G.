import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, FileCheck2, Trash2, XCircle } from 'lucide-react';
import {
  AbsenceReasonCategory,
  AbsenceRequest,
  AbsenceRequestStatus,
  ClassLevelKey,
  TimetableDayType,
} from '../types';
import {
  CLASS_LEVEL_LABELS,
  CLASS_LEVEL_KEYS,
  normalizeClassLevel,
} from '../data/educationCurriculum';
import {
  deleteAbsenceRequest,
  reviewAbsenceRequest,
} from '../services/firestoreService';
import { formatIsoToEthiopianAm } from '../utils/ethiopianCalendar';

interface StaffAbsenceRequestsPanelProps {
  requests: AbsenceRequest[];
  reviewerUid: string;
  reviewerName: string;
  staffEmails: string[];
  allowedClasses?: ClassLevelKey[];
  canDelete?: boolean;
}

const DAY_TYPE_LABELS: Record<TimetableDayType, string> = {
  saturday: 'ቅዳሜ',
  sunday: 'እሑድ',
  distance_sunday: 'የርቀት እሑድ — Coming Soon (በቅርቡ)',
};

const REASON_LABELS: Record<AbsenceReasonCategory, string> = {
  illness: 'ህመም',
  family: 'የቤተሰብ ጉዳይ',
  school_exam: 'የትምህርት ፈተና / ሥራ',
  travel: 'ጉዞ',
  other: 'ሌላ ምክንያት',
};

export const StaffAbsenceRequestsPanel: React.FC<StaffAbsenceRequestsPanelProps> = ({
  requests,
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

  const [statusFilter, setStatusFilter] = useState<'all' | AbsenceRequestStatus>('pending');
  const [classFilter, setClassFilter] = useState<'all' | ClassLevelKey>('all');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const scopedRequests = useMemo(() => {
    return requests.filter((r) => {
      const cls = normalizeClassLevel(r.classLevel);
      if (allowedClasses && allowedClasses.length > 0 && !allowedClasses.includes(cls)) {
        return false;
      }
      if (classFilter !== 'all' && cls !== classFilter) {
        return false;
      }
      if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [requests, allowedClasses, classFilter, statusFilter]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      const cls = normalizeClassLevel(r.classLevel);
      if (allowedClasses && allowedClasses.length > 0 && !allowedClasses.includes(cls)) continue;
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'approved') approved += 1;
      else if (r.status === 'rejected') rejected += 1;
    }
    return { pending, approved, rejected, total: pending + approved + rejected };
  }, [requests, allowedClasses]);

  const handleDecision = async (req: AbsenceRequest, status: 'approved' | 'rejected') => {
    setFeedback(null);
    setBusyId(req.id);
    try {
      await reviewAbsenceRequest(req, {
        status,
        staffNote: notesById[req.id] ?? req.staffNote ?? '',
        reviewedByUid: reviewerUid,
        reviewedByName: reviewerName,
        staffEmails,
      });
      setFeedback({
        kind: 'ok',
        text:
          status === 'approved'
            ? `የ${req.studentName} የፈቃድ ጥያቄ ጸድቆ ለ${formatIsoToEthiopianAm(req.absenceDate, { includeWeekday: true })} በተገኝነት መዝገብ ላይ «በፍቃድ» ተመዝግቧል።`
            : `የ${req.studentName} የፈቃድ ጥያቄ ውድቅ ተደርጓል።`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'የፈቃድ ጥያቄውን ማስተናገድ አልተቻለም።',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    setBusyId(id);
    try {
      await deleteAbsenceRequest(id);
      setConfirmDeleteId(null);
      setFeedback({ kind: 'ok', text: 'የፈቃድ ጥያቄው መዝገብ ተሰርዟል።' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'መዝገቡን መሰረዝ አልተቻለም።',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white border border-[#DFCFAF] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#143A6B] flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-[#8B1E1E]" />
            የተማሪዎች የፈቃድ ጥያቄዎች ማስተናገጃ (Absence Requests)
          </h3>
          <p className="text-xs text-[#6E5D48] mt-1">
            ጥያቄውን ሲያጸድቁ የተማሪው የተገኝነት መዝገብ በቀጥታ «በፍቃድ የቀረ (Excused)» ሆኖ ይመዘገባል።
          </p>
        </div>

        <div className="text-xs font-semibold text-[#4A3E31] font-mono tabular-nums flex flex-wrap gap-3">
          <span className="text-amber-700">በመጠባበቅ ላይ፡ {counts.pending}</span>
          <span>·</span>
          <span className="text-emerald-700">የጸደቁ፡ {counts.approved}</span>
          <span>·</span>
          <span className="text-[#8B1E1E]">ውድቅ፡ {counts.rejected}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EDE2CB]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['pending', `በመጠባበቅ ላይ (${counts.pending})`],
              ['approved', `የጸደቁ (${counts.approved})`],
              ['rejected', `ውድቅ (${counts.rejected})`],
              ['all', `ሁሉም (${counts.total})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                statusFilter === key
                  ? 'bg-[#143A6B] text-white'
                  : 'bg-[#FAF7F0] text-[#4A3E31] border border-[#DFCFAF] hover:bg-[#F3EAD8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-[#6E5D48]">ክፍል፡</label>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevelKey)}
            className="px-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
          >
            <option value="all">ሁሉም ክፍሎች</option>
            {visibleClasses.map((cls) => (
              <option key={cls} value={cls}>
                {CLASS_LEVEL_LABELS[cls]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-[#8B1E1E]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {scopedRequests.length === 0 ? (
        <div className="py-8 text-center text-sm text-[#6E5D48]">
          በተመረጠው ማጣሪያ ውስጥ ምንም የፈቃድ ጥያቄ አልተገኘም።
        </div>
      ) : (
        <div className="space-y-3">
          {scopedRequests.map((req) => {
            const cls = normalizeClassLevel(req.classLevel);
            const noteVal = notesById[req.id] ?? req.staffNote ?? '';
            const isBusy = busyId === req.id;

            return (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-[#DFCFAF] bg-[#FFFDF9] space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1F1915]">
                        {req.studentName}
                      </span>
                      {req.baptismalName && (
                        <span className="text-xs text-[#6E5D48]">
                          (የክርስትና፡ {req.baptismalName})
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48] mt-1">
                      <span className="font-semibold text-[#143A6B]">
                        {CLASS_LEVEL_LABELS[cls]}
                      </span>
                      <span>·</span>
                      <span>{req.studyMode === 'distance' ? 'የርቀት ተማሪ (Coming Soon)' : 'መደበኛ ተማሪ'}</span>
                      <span>·</span>
                      <span className="font-bold text-[#8B1E1E]">
                        {formatIsoToEthiopianAm(req.absenceDate, { includeWeekday: true })}
                      </span>
                      <span>·</span>
                      <span>{DAY_TYPE_LABELS[req.dayType] || req.dayType}</span>
                      <span>·</span>
                      <span>{REASON_LABELS[req.reasonCategory] || req.reasonCategory}</span>
                    </div>
                  </div>

                  <div className="shrink-0 text-xs font-bold">
                    {req.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        ጸድቋል
                      </span>
                    ) : req.status === 'rejected' ? (
                      <span className="inline-flex items-center gap-1 text-[#8B1E1E]">
                        <XCircle className="w-4 h-4" />
                        አልጸደቀም
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <Clock className="w-4 h-4" />
                        በመጠባበቅ ላይ
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#2C241E] bg-[#FAF7F0] border border-[#EDE2CB] rounded-lg px-3 py-2">
                  {req.reasonText}
                </p>

                <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 pt-1">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    maxLength={400}
                    placeholder="ለተማሪው የሚላክ የምላሽ ማስታወሻ (አማራጭ)..."
                    className="flex-1 px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs text-[#1F1915]"
                  />

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(req, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      አጽድቅ (በፍቃድ)
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(req, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold hover:bg-[#6E1616] disabled:opacity-60 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      ውድቅ አድርግ
                    </button>

                    {canDelete &&
                      (confirmDeleteId === req.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(req.id)}
                            className="px-2.5 py-2 rounded-lg bg-red-700 text-white text-xs font-bold cursor-pointer"
                          >
                            አረጋግጥ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-2 rounded-lg border border-[#DFCFAF] text-xs font-semibold text-[#4A3E31] cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(req.id)}
                          aria-label="ሰርዝ"
                          className="p-2 rounded-lg border border-[#DFCFAF] text-[#8B1E1E] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
