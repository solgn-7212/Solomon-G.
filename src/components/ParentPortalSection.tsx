import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  KeyRound,
  LogOut,
  Phone,
  Printer,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
} from '../data/educationCurriculum';
import { UI_COPY } from '../data/translations';
import { fetchParentStudentSummary } from '../services/firestoreService';
import {
  AnnualSubjectKey,
  AttendanceStatus,
  CertificateType,
  PageRoute,
  ParentStudentSummary,
} from '../types';

const CERT_TYPE_LABELS: Record<CertificateType, string> = {
  promotion: 'የክፍል ማለፊያ የምስክር ወረቀት',
  completion: 'የትምህርት ማጠናቀቂያ የምስክር ወረቀት',
  excellence: 'የላቀ ውጤት ሽልማት',
  service: 'የአገልግሎት ምስጋና የምስክር ወረቀት',
};

interface ParentPortalSectionProps {
  onNavigate: (page: PageRoute) => void;
}

const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, { text: string; colorClass: string }> = {
  present: { text: 'ተገኝቷል/ለች', colorClass: 'text-emerald-800' },
  absent: { text: 'ቀርቷል/ታለች', colorClass: 'text-[#8B1E1E]' },
  excused: { text: 'በፈቃድ የቀረ', colorClass: 'text-amber-800' },
  late: { text: 'ዘግይቷል/ታለች', colorClass: 'text-amber-800' },
};

export function ParentPortalSection({ onNavigate }: ParentPortalSectionProps) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<ParentStudentSummary | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const result = await fetchParentStudentSummary(phone, password);
      setSummary(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'የተማሪውን መረጃ ማግኘት አልተቻለም። ስልክ ቁጥርና የይለፍ ቃል (PIN) ያረጋግጡ።'
      );
    } finally {
      setLoading(false);
    }
  };

  const attendanceStats = useMemo(() => {
    if (!summary) {
      return { total: 0, present: 0, excusedOrLate: 0, absent: 0, ratePercent: 0 };
    }
    const total = summary.attendance.length;
    const present = summary.attendance.filter((a) => a.status === 'present').length;
    const excusedOrLate = summary.attendance.filter(
      (a) => a.status === 'excused' || a.status === 'late'
    ).length;
    const absent = summary.attendance.filter((a) => a.status === 'absent').length;
    const ratePercent = total > 0 ? Math.round(((present + excusedOrLate) / total) * 100) : 0;
    return { total, present, excusedOrLate, absent, ratePercent };
  }, [summary]);

  if (!summary) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF]">
        <div className="lg:col-span-5 bg-[#FBF4E2]/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ የወላጅ / የአሳዳጊ መከታተያ ❖
            </p>
            <h1 className="text-2xl font-bold text-[#143A6B]">
              የተማሪ የክፍል ተገኝነት እና ውጤት መከታተያ
            </h1>
            <p className="text-sm text-[#4A3E31] leading-relaxed">
              ወላጆች ወይም አሳዳጊዎች የልጃቸውን የተመዘገበ ስልክ ቁጥርና የይለፍ ቃል (PIN) በማስገባት የሰንበት ት/ቤት ክትትል፣ ዓመታዊ ውጤት (/100) እና የምስክር ወረቀቶችን በንባብ (Read-Only) መመልከት ይችላሉ።
            </p>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-2 text-xs text-[#52473A]">
            <div className="flex items-center gap-2 font-bold text-[#143A6B]">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>የመረጃ ጥበቃ</span>
            </div>
            <p className="leading-relaxed">
              ይህ መድረክ የመረጃ እይታ ብቻ ነው፤ ማንኛውንም የተማሪ መረጃ አይቀይርም ወይም ፈተና አይጀምርም።
            </p>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="text-[#143A6B] font-semibold hover:underline inline-flex items-center gap-1 pt-1 cursor-pointer"
            >
              <span>አዲስ ተማሪ ለማስመዝገብ እዚህ ይጫኑ</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFDF7] p-6 sm:p-8 flex items-center">
          <form onSubmit={handleLookup} className="w-full max-w-md mx-auto space-y-4">
            <div className="border-b border-[#DFCFAF] pb-3">
              <h2 className="text-xl font-bold text-[#143A6B] inline-flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#8B1E1E]" />
                <span>የወላጅ መግቢያ</span>
              </h2>
              <p className="text-xs text-[#5C4E3D] mt-0.5">
                የልጅዎ የተመዘገበ ስልክ ቁጥርና የይለፍ ቃል (PIN) ያስገቡ።
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md text-xs sm:text-sm text-[#8B1E1E] font-medium"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="parent-phone" className="block text-xs font-semibold text-[#2C241E]">
                የተማሪው ስልክ ቁጥር
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="parent-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="parent-pin" className="block text-xs font-semibold text-[#2C241E]">
                የይለፍ ቃል (PIN)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="parent-pin"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#143A6B] focus:outline-none text-[#1F1915]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading ? 'መረጃ በመፈለግ ላይ...' : 'የተማሪውን መረጃ ይመልከቱ'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-8 bg-[#FFFDF7] space-y-8">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DFCFAF] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ የወላጅ መከታተያ · ንባብ ብቻ (Read-Only) ❖
          </p>
          <h1 className="text-2xl font-bold text-[#143A6B]">{summary.studentName}</h1>
          <p className="text-xs sm:text-sm text-[#52473A]">
            {summary.baptismalName ? `የክርስትና ስም፡ ${summary.baptismalName} · ` : ''}
            ክፍል፡ <strong className="text-[#143A6B]">{CLASS_LEVEL_LABELS[summary.classLevel]}</strong> ·{' '}
            {summary.studyMode === 'distance' ? 'የርቀት መርሐግብር (Coming Soon)' : 'መደበኛ (ቅዳሜ እና እሑድ)'} ·{' '}
            {UI_COPY.am.register.deptOptions[summary.department] || summary.department}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>አትም (Print)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSummary(null);
              setPassword('');
            }}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] text-[#8B1E1E] rounded-md hover:bg-[#FDF2F2] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ውጣ / ሌላ ተማሪ ፈልግ</span>
          </button>
        </div>
      </div>

      {/* Attendance Overview */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-5 h-5 text-[#143A6B]" />
          <h2 className="text-lg font-bold text-[#143A6B]">የክፍል ተገኝነት (Attendance)</h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
            <p className="text-xs text-[#5C4E3D]">ጠቅላላ ክፍለ ጊዜያት</p>
            <p className="text-2xl font-bold font-mono text-[#143A6B] tabular-nums mt-1">
              {attendanceStats.total}
            </p>
          </div>
          <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
            <p className="text-xs text-[#5C4E3D]">የተገኘበት</p>
            <p className="text-2xl font-bold font-mono text-emerald-800 tabular-nums mt-1">
              {attendanceStats.present}
            </p>
          </div>
          <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
            <p className="text-xs text-[#5C4E3D]">የቀረበት (ያለ ፈቃድ)</p>
            <p className="text-2xl font-bold font-mono text-[#8B1E1E] tabular-nums mt-1">
              {attendanceStats.absent}
            </p>
          </div>
          <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4">
            <p className="text-xs text-[#5C4E3D]">የተገኝነት መጠን</p>
            <p className="text-2xl font-bold font-mono text-[#143A6B] tabular-nums mt-1">
              {attendanceStats.ratePercent}%
            </p>
          </div>
        </div>

        {summary.attendance.length === 0 ? (
          <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
            እስካሁን የተመዘገበ የተገኝነት መረጃ የለም።
          </p>
        ) : (
          <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto bg-white">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-[#FAF7F0] border-b border-[#DFCFAF] text-xs text-[#52473A]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">ቀን</th>
                  <th className="px-4 py-2.5 font-semibold">ርዕስ / ክፍለ ጊዜ</th>
                  <th className="px-4 py-2.5 font-semibold">ሁኔታ</th>
                  <th className="px-4 py-2.5 font-semibold">ማስታወሻ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFCFAF]">
                {summary.attendance.slice(0, 20).map((rec) => {
                  const statusMeta = ATTENDANCE_STATUS_LABEL[rec.status];
                  return (
                    <tr key={rec.id} className="hover:bg-[#FAF7F0]/60">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#1F1915]">
                        {rec.sessionDate}
                      </td>
                      <td className="px-4 py-2.5 text-[#2C241E]">
                        {rec.sessionTitle || 'ሳምንታዊ ትምህርት'}
                      </td>
                      <td className={`px-4 py-2.5 font-semibold text-xs ${statusMeta.colorClass}`}>
                        {statusMeta.text}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#5C4E3D]">
                        {rec.notes || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Annual Academic Results (/100) */}
      <section className="space-y-4 border-t border-[#DFCFAF] pt-6">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#143A6B]" />
          <h2 className="text-lg font-bold text-[#143A6B]">ዓመታዊ የትምህርት ውጤት (/100)</h2>
        </div>

        {summary.annualResults.length === 0 ? (
          <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
            ገና የተመዘገበ ዓመታዊ ውጤት የለም።
          </p>
        ) : (
          <div className="space-y-4">
            {summary.annualResults.map((res) => (
              <div
                key={res.id}
                className="border border-[#DFCFAF] rounded-lg bg-[#FAF7F0]/65 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
                  <div>
                    <p className="text-xs font-bold text-[#8B1E1E]">
                      ዓመተ ምሕረት፡ {res.academicYear} · {CLASS_LEVEL_LABELS[res.classLevel]}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span>
                      ድምር፡{' '}
                      <strong className="font-mono text-[#143A6B] tabular-nums">
                        {res.totalScore}
                      </strong>
                    </span>
                    <span>
                      አማካይ፡{' '}
                      <strong className="font-mono text-[#8B1E1E] tabular-nums">
                        {res.averageOutOf100}/100
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {(Object.entries(res.scores || {}) as [AnnualSubjectKey, number | undefined][])
                    .filter(([, score]) => typeof score === 'number')
                    .map(([subjKey, score]) => (
                      <div
                        key={subjKey}
                        className="bg-white border border-[#DFCFAF] rounded-md px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="text-[#2C241E]">{getSubjectLabel(subjKey)}</span>
                        <span className="font-mono font-bold text-[#143A6B] tabular-nums">
                          {score}/100
                        </span>
                      </div>
                    ))}
                </div>

                {res.remarks && (
                  <p className="text-xs text-[#52473A] italic">አስተያየት፡ {res.remarks}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Issued Certificates */}
      <section className="space-y-4 border-t border-[#DFCFAF] pt-6">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#143A6B]" />
          <h2 className="text-lg font-bold text-[#143A6B]">የምስክር ወረቀቶች (Certificates)</h2>
        </div>

        {summary.certificates.length === 0 ? (
          <p className="text-sm text-[#5C4E3D] bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-5">
            እስካሁን የተሰጠ የምስክር ወረቀት የለም።
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.certificates.map((cert) => (
              <div
                key={cert.id}
                className="bg-[#FAF7F0] border border-[#C9973E]/50 rounded-lg p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#8B1E1E] font-bold">
                  <span>{cert.academicYear}</span>
                  <span className="font-mono tabular-nums">{cert.certificateCode}</span>
                </div>
                <h3 className="text-base font-bold text-[#143A6B]">
                  {CERT_TYPE_LABELS[cert.certType] || 'የምስክር ወረቀት'}
                </h3>
                <p className="text-xs text-[#52473A]">
                  የተሰጠበት ቀን፡ <span className="font-mono tabular-nums">{cert.issuedDate}</span>
                  {cert.averageScore ? ` · አማካይ፡ ${cert.averageScore}/100` : ''}
                  {cert.rankLabel ? ` · ደረጃ፡ ${cert.rankLabel}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
