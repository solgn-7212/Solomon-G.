import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Clock, FileText, Send, XCircle } from 'lucide-react';
import {
  AbsenceReasonCategory,
  AbsenceRequest,
  StudentSession,
  TimetableDayType,
} from '../types';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../data/educationCurriculum';
import { createAbsenceRequest } from '../services/firestoreService';

interface StudentAbsenceExcusePanelProps {
  studentSession: StudentSession;
  requests: AbsenceRequest[];
}

const DAY_TYPE_LABELS: Record<TimetableDayType, string> = {
  saturday: 'ቅዳሜ ትምህርት',
  sunday: 'እሑድ መደበኛ ትምህርት',
  distance_sunday: 'የርቀት እሑድ — Coming Soon (በቅርቡ)',
};

const REASON_CATEGORY_LABELS: Record<AbsenceReasonCategory, string> = {
  illness: 'ህመም / የጤና እክል',
  family: 'አስቸኳይ የቤተሰብ ጉዳይ',
  school_exam: 'የቀለም ትምህርት ፈተና / ሥራ',
  travel: 'ጉዞ / ከከተማ መውጣት',
  other: 'ሌላ ምክንያት',
};

function getDefaultUpcomingWeekendDate(studyMode: 'regular' | 'distance'): string {
  const now = new Date();
  const targetDay = studyMode === 'distance' ? 0 : now.getDay() === 6 ? 6 : 0;
  const diff = (targetDay - now.getDay() + 7) % 7 || 7;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  return target.toISOString().slice(0, 10);
}

export const StudentAbsenceExcusePanel: React.FC<StudentAbsenceExcusePanelProps> = ({
  studentSession,
  requests,
}) => {
  const isDistance = studentSession.studyMode === 'distance';
  const [absenceDate, setAbsenceDate] = useState<string>(() =>
    getDefaultUpcomingWeekendDate(isDistance ? 'distance' : 'regular')
  );
  const [dayType, setDayType] = useState<TimetableDayType>(
    isDistance ? 'distance_sunday' : 'sunday'
  );
  const [reasonCategory, setReasonCategory] = useState<AbsenceReasonCategory>('family');
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const sortedRequests = useMemo(
    () => [...requests].sort((a, b) => b.absenceDate.localeCompare(a.absenceDate)),
    [requests]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await createAbsenceRequest({
        studentUid: studentSession.uid,
        studentName: studentSession.fullName,
        baptismalName: studentSession.baptismalName || '',
        classLevel: normalizeClassLevel(studentSession.ageGroup),
        studyMode: isDistance ? 'distance' : 'regular',
        absenceDate,
        dayType,
        reasonCategory,
        reasonText,
      });
      setReasonText('');
      setSuccessMsg('የፈቃድ ጥያቄዎ በተሳካ ሁኔታ ተልኳል። መምህርዎ ሲያጸድቀው በተገኝነት መዝገብ ላይ «በፍቃድ የቀረ» ተብሎ ይመዘገባል።');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'የፈቃድ ጥያቄውን መላክ አልተቻለም። እባክዎ እንደገና ይሞክሩ።'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#143A6B] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#8B1E1E]" />
              የቅድሚያ የፈቃድ ጥያቄ ማቅረቢያ (Absence Excuse)
            </h3>
            <p className="text-xs text-[#6E5D48] mt-1">
              በትምህርት ቀን በቂ ምክንያት ሲያጋጥምዎ አስቀድመው ለመምህርዎ ያሳውቁ።
              {' · '}
              {CLASS_LEVEL_LABELS[normalizeClassLevel(studentSession.ageGroup)]}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#143A6B] font-mono tabular-nums">
            የተላኩ ጥያቄዎች፡ {sortedRequests.length}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                የሚቀሩበት ቀን
              </label>
              <input
                type="date"
                value={absenceDate}
                onChange={(e) => setAbsenceDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-[#DFCFAF] bg-white text-sm text-[#1F1915] font-mono focus:outline-none focus:ring-2 focus:ring-[#143A6B]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                የትምህርት ቀን ዓይነት
              </label>
              <select
                value={dayType}
                onChange={(e) => setDayType(e.target.value as TimetableDayType)}
                className="w-full px-3 py-2 rounded-xl border border-[#DFCFAF] bg-white text-sm text-[#1F1915] focus:outline-none focus:ring-2 focus:ring-[#143A6B]/30"
              >
                <option value="saturday">{DAY_TYPE_LABELS.saturday}</option>
                <option value="sunday">{DAY_TYPE_LABELS.sunday}</option>
                <option value="distance_sunday" disabled={!isDistance}>
                  {DAY_TYPE_LABELS.distance_sunday}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4A3E31] mb-1">
                የምክንያት ምድብ
              </label>
              <select
                value={reasonCategory}
                onChange={(e) => setReasonCategory(e.target.value as AbsenceReasonCategory)}
                className="w-full px-3 py-2 rounded-xl border border-[#DFCFAF] bg-white text-sm text-[#1F1915] focus:outline-none focus:ring-2 focus:ring-[#143A6B]/30"
              >
                {Object.entries(REASON_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4A3E31] mb-1">
              ዝርዝር ማብራሪያ (ለምን መቅረት እንደፈለጉ በአጭሩ ይግለጹ)
            </label>
            <textarea
              rows={3}
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              maxLength={600}
              required
              placeholder="ምሳሌ፡ በዕለቱ የቤተሰብ ጉዳይ ስላለብኝ ከክፍል መቅረት ግድ ሆኖብኛል።"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFCFAF] bg-white text-sm text-[#1F1915] focus:outline-none focus:ring-2 focus:ring-[#143A6B]/30"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#8B1E1E]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {successMsg}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143A6B] text-white text-sm font-bold hover:bg-[#0F2C52] disabled:opacity-60 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'በመላክ ላይ...' : 'የፈቃድ ጥያቄ ላክ'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-[#DFCFAF] rounded-2xl p-5 sm:p-6">
        <h4 className="text-sm font-bold text-[#143A6B] flex items-center gap-2 mb-3">
          <CalendarCheck2 className="w-4 h-4 text-[#8B1E1E]" />
          የላኳቸው የፈቃድ ጥያቄዎች ዝርዝር
        </h4>

        {sortedRequests.length === 0 ? (
          <p className="text-xs text-[#6E5D48] py-4">
            እስካሁን የላኩት የፈቃድ ጥያቄ የለም።
          </p>
        ) : (
          <div className="divide-y divide-[#EDE2CB]">
            {sortedRequests.map((req) => (
              <div key={req.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48]">
                    <span className="font-mono font-bold text-[#143A6B] tabular-nums">
                      {req.absenceDate}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#4A3E31]">
                      {DAY_TYPE_LABELS[req.dayType] || req.dayType}
                    </span>
                    <span>·</span>
                    <span>{REASON_CATEGORY_LABELS[req.reasonCategory] || req.reasonCategory}</span>
                  </div>
                  <p className="text-sm text-[#1F1915]">{req.reasonText}</p>
                  {req.staffNote && (
                    <p className="text-xs text-[#4A3E31] bg-[#FAF7F0] border border-[#EDE2CB] rounded-lg px-2.5 py-1.5 mt-1">
                      የመምህር / አስተዳዳሪ ምላሽ{req.reviewedByName ? ` (${req.reviewedByName})` : ''}፡ {req.staffNote}
                    </p>
                  )}
                </div>

                <div className="shrink-0 flex items-center gap-1.5 text-xs font-bold">
                  {req.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      ጸድቋል (በፍቃድ)
                    </span>
                  ) : req.status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1 text-[#8B1E1E]">
                      <XCircle className="w-4 h-4" />
                      አልጸደቀም
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Clock className="w-4 h-4" />
                      ምላሽ በመጠበቅ ላይ
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
