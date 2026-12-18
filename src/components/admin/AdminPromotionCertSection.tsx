import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Award, CheckSquare, Download, Plus, Search, Square, Trash2 } from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  deleteStudentCertificate,
  issueStudentCertificate,
  promoteStudentsAndIssueCertificates,
} from '../../services/firestoreService';
import {
  CertificateTargetLevel,
  CertificateType,
  ClassLevelKey,
  StudentAccount,
  StudentAnnualResult,
  StudentCertificate,
  StudentDirectoryEntry,
} from '../../types';
import {
  formatIsoToEthiopianAm,
  getCurrentEthiopianAcademicYearAm,
  getTodayIsoDate,
} from '../../utils/ethiopianCalendar';
import { downloadCertificatePdf } from '../../utils/pdfGenerator';
import { EthiopianDateInput } from '../EthiopianDateInput';

interface AdminPromotionCertSectionProps {
  user: User;
  isBootstrapped: boolean;
  certificates: StudentCertificate[];
  studentAccounts: StudentAccount[];
  studentDirectory: StudentDirectoryEntry[];
  studentResults: StudentAnnualResult[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const NEXT_CLASS_MAP: Record<ClassLevelKey, ClassLevelKey | 'graduated'> = {
  kedamay: 'kaelay',
  kaelay: 'salsay',
  salsay: 'rabay',
  rabay: 'graduated',
};

const TARGET_LABELS: Record<string, string> = {
  ...CLASS_LEVEL_LABELS,
  graduated: 'የራብዓይ ክፍል ተመራቂ (ምረቃ)',
};

const CERT_TYPE_LABELS: Record<CertificateType, string> = {
  promotion: 'የክፍል ዝውውር',
  completion: 'የትምህርት ማጠናቀቂያ',
  excellence: 'የላቀ ውጤት ክብር',
  service: 'የመንፈሳዊ አገልግሎት',
};

export function AdminPromotionCertSection({
  user,
  isBootstrapped,
  certificates,
  studentAccounts,
  studentDirectory,
  studentResults,
  onNotice,
  onError,
}: AdminPromotionCertSectionProps) {
  const [sourceClass, setSourceClass] = useState<ClassLevelKey>('kedamay');
  const [targetClass, setTargetClass] = useState<ClassLevelKey | 'graduated'>('kaelay');
  const [academicYear, setAcademicYear] = useState(() => getCurrentEthiopianAcademicYearAm());
  const [minPassScore, setMinPassScore] = useState(50);
  const [issuedDate, setIssuedDate] = useState(() => getTodayIsoDate());
  const [batchRemarks, setBatchRemarks] = useState('በትምህርትና በሥነ-ምግባር ብቃት ወደ ቀጣዩ ክፍል ተዛውሯል።');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [batchBusy, setBatchBusy] = useState(false);

  // Manual single certificate form
  const [manualOpen, setManualOpen] = useState(false);
  const [mStudentUid, setMStudentUid] = useState('');
  const [mCertType, setMCertType] = useState<CertificateType>('excellence');
  const [mFromClass, setMFromClass] = useState<ClassLevelKey>('kedamay');
  const [mToClass, setMToClass] = useState<CertificateTargetLevel>('kaelay');
  const [mAvgScore, setMAvgScore] = useState(90);
  const [mRankLabel, setMRankLabel] = useState('1ኛ ደረጃ / በላቀ ውጤት');
  const [mRemarks, setMRemarks] = useState('');
  const [mBusy, setMBusy] = useState(false);

  // Search & PDF busy
  const [certSearch, setCertSearch] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleSourceClassChange = (cls: ClassLevelKey) => {
    setSourceClass(cls);
    setTargetClass(NEXT_CLASS_MAP[cls]);
    setSelectedIds({});
  };

  // Merge approved students from studentDirectory or studentAccounts
  const approvedStudents = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; fullName: string; baptismalName: string; classLevel: ClassLevelKey }
    >();
    for (const entry of studentDirectory) {
      if (entry.status !== 'approved') continue;
      map.set(entry.studentUid, {
        uid: entry.studentUid,
        fullName: entry.fullName,
        baptismalName: entry.baptismalName || '',
        classLevel: normalizeClassLevel(entry.classLevel),
      });
    }
    for (const acc of studentAccounts) {
      if (acc.status !== 'approved') continue;
      if (!map.has(acc.id)) {
        map.set(acc.id, {
          uid: acc.id,
          fullName: acc.fullName,
          baptismalName: acc.baptismalName || '',
          classLevel: normalizeClassLevel(acc.ageGroup),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [studentDirectory, studentAccounts]);

  // Match annual results for each student in sourceClass
  const classCandidates = useMemo(() => {
    return approvedStudents
      .filter((st) => st.classLevel === sourceClass)
      .map((st) => {
        const res =
          studentResults.find(
            (r) =>
              r.studentUid === st.uid &&
              r.academicYear.trim() === academicYear.trim()
          ) || studentResults.find((r) => r.studentUid === st.uid);
        const avg = res ? res.averageOutOf100 : 0;
        const meetsPass = avg >= minPassScore;
        return {
          ...st,
          averageScore: avg,
          hasResultRecord: Boolean(res),
          meetsPass,
        };
      });
  }, [approvedStudents, sourceClass, studentResults, academicYear, minPassScore]);

  const effectiveSelectedUids = useMemo(() => {
    return classCandidates
      .filter((c) => {
        if (typeof selectedIds[c.uid] === 'boolean') return selectedIds[c.uid];
        return c.hasResultRecord ? c.meetsPass : false;
      })
      .map((c) => c.uid);
  }, [classCandidates, selectedIds]);

  const toggleCandidate = (uid: string, currentlySelected: boolean) => {
    setSelectedIds((prev) => ({ ...prev, [uid]: !currentlySelected }));
  };

  const selectAllPassing = () => {
    const next: Record<string, boolean> = {};
    for (const c of classCandidates) {
      next[c.uid] = c.hasResultRecord ? c.meetsPass : true;
    }
    setSelectedIds(next);
  };

  const clearSelection = () => {
    const next: Record<string, boolean> = {};
    for (const c of classCandidates) {
      next[c.uid] = false;
    }
    setSelectedIds(next);
  };

  const handleBatchPromoteAndCertify = async () => {
    const chosen = classCandidates.filter((c) => effectiveSelectedUids.includes(c.uid));
    if (chosen.length === 0) {
      onError?.('እባክዎ ቢያንስ አንድ ተማሪ ይምረጡ።');
      return;
    }
    setBatchBusy(true);
    try {
      const staffEmails = [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean);
      const res = await promoteStudentsAndIssueCertificates({
        issuedByUid: user.uid,
        issuedByName: user.displayName || user.email || 'የትምህርት ክፍል',
        staffEmails,
        academicYear,
        issuedDate,
        canPromoteStudentClass: isBootstrapped,
        entries: chosen.map((c) => ({
          studentUid: c.uid,
          studentName: c.fullName,
          baptismalName: c.baptismalName,
          fromClassLevel: sourceClass,
          toClassLevel: targetClass,
          averageScore: c.averageScore,
          rankLabel: c.averageScore >= 85 ? 'በላቀ ውጤት የተዛወረ' : 'በክብር የተዛወረ',
          remarks: batchRemarks,
          certType: targetClass === 'graduated' ? 'completion' : 'promotion',
        })),
      });
      setSelectedIds({});
      onNotice?.(
        res.accountsPromoted > 0
          ? `${res.accountsPromoted} ተማሪዎች ወደ ${TARGET_LABELS[targetClass]} ተዛውረዋል፤ ${res.certificatesIssued} ሰርተፊኬቶችም ተሰጥተዋል።`
          : `${res.certificatesIssued} የክፍል ዝውውር/ማጠናቀቂያ ሰርተፊኬቶች ተሰጥተዋል።`
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ዝውውሩን እና ሰርተፊኬቱን ማስቀመጥ አልተቻለም።');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleIssueManualCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = approvedStudents.find((s) => s.uid === mStudentUid);
    if (!stu) {
      onError?.('እባክዎ ተማሪ ይምረጡ።');
      return;
    }
    setMBusy(true);
    try {
      const seq = String(Date.now()).slice(-5);
      const yr = academicYear.replace(/[^\d]/g, '').slice(0, 4) || '2019';
      await issueStudentCertificate(user.uid, {
        certificateCode: `DTKM-${yr}-${seq}`,
        studentUid: stu.uid,
        studentName: stu.fullName,
        baptismalName: stu.baptismalName,
        academicYear,
        fromClassLevel: mFromClass,
        toClassLevel: mToClass,
        certType: mCertType,
        averageScore: mAvgScore,
        rankLabel: mRankLabel,
        remarks: mRemarks,
        issuedByName: user.displayName || user.email || 'የትምህርት ክፍል',
        issuedDate,
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
      });
      setManualOpen(false);
      setMRemarks('');
      onNotice?.(`ለ${stu.fullName} የምስክር ወረቀት ተሰጥቷል።`);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ሰርተፊኬቱን መስጠት አልተቻለም።');
    } finally {
      setMBusy(false);
    }
  };

  const handleDownloadPdf = async (cert: StudentCertificate) => {
    setDownloadingId(cert.id);
    try {
      await downloadCertificatePdf(cert);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'PDF ማውረድ አልተቻለም።');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteCert = async (certId: string) => {
    setDeletingId(certId);
    try {
      await deleteStudentCertificate(certId);
      onNotice?.('ሰርተፊኬቱ ተሰርዟል።');
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ሰርተፊኬቱን መሰረዝ አልተቻለም።');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredCertificates = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter(
      (c) =>
        c.studentName.toLowerCase().includes(q) ||
        c.certificateCode.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q)
    );
  }, [certificates, certSearch]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ጠቅላላ የተሰጡ ሰርተፊኬቶች</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B53A6] mt-1">
            {certificates.length}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">
            በ{CLASS_LEVEL_LABELS[sourceClass]} ያሉ ተማሪዎች
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#1F1915] mt-1">
            {classCandidates.length}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">የተመረጡ ለዝውውር</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {effectiveSelectedUids.length}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">የምረቃ / ማጠናቀቂያ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1">
            {certificates.filter((c) => c.toClassLevel === 'graduated' || c.certType === 'completion').length}
          </p>
        </div>
      </div>

      {/* Batch Class Promotion & Certificate Issuance Card */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
          <div>
            <h3 className="text-base font-bold text-[#0B53A6] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#8B1E1E]" />
              <span>የክፍል ዝውውር እና ጅምላ ሰርተፊኬት መስጫ</span>
            </h3>
            <p className="text-xs text-[#5C4E3D] mt-0.5">
              {isBootstrapped
                ? 'ተማሪዎችን ወደ ቀጣይ ክፍል በማዛወር በአንድ ጊዜ ኦፊሴላዊ የምስክር ወረቀት ይስጡ።'
                : 'የምስክር ወረቀቶችን በጅምላ ያዘጋጁ (ዋናው የክፍል ደረጃ መዝገብ በዋና አስተዳዳሪ ይዘምናል)።'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold border border-[#D4C29E] bg-[#FBF4E2] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#0B53A6]" />
            <span>{manualOpen ? 'ዝጋ' : 'የግል ሰርተፊኬት ስጥ'}</span>
          </button>
        </div>

        {/* Manual Single Certificate Drawer */}
        {manualOpen && (
          <form
            onSubmit={handleIssueManualCertificate}
            className="bg-[#FBF4E2]/80 border border-[#C9973E]/50 rounded-lg p-4 space-y-3"
          >
            <p className="text-xs font-bold text-[#8B1E1E]">❖ ነጠላ / ልዩ ሰርተፊኬት መስጫ ቅጽ</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ተማሪ ይምረጡ *
                </label>
                <select
                  value={mStudentUid}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setMStudentUid(uid);
                    const found = approvedStudents.find((s) => s.uid === uid);
                    if (found) {
                      setMFromClass(found.classLevel);
                      setMToClass(NEXT_CLASS_MAP[found.classLevel]);
                    }
                  }}
                  required
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  <option value="">-- ተማሪ ይምረጡ --</option>
                  {approvedStudents.map((st) => (
                    <option key={st.uid} value={st.uid}>
                      {st.fullName} ({CLASS_LEVEL_LABELS[st.classLevel]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  የሰርተፊኬት ዓይነት
                </label>
                <select
                  value={mCertType}
                  onChange={(e) => setMCertType(e.target.value as CertificateType)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  <option value="promotion">የክፍል ዝውውር</option>
                  <option value="excellence">የላቀ ውጤት ክብር</option>
                  <option value="completion">የትምህርት ማጠናቀቂያ</option>
                  <option value="service">የመንፈሳዊ አገልግሎት</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  አማካይ ውጤት (/100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={mAvgScore}
                  onChange={(e) => setMAvgScore(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ከየትኛው ክፍል
                </label>
                <select
                  value={mFromClass}
                  onChange={(e) => setMFromClass(e.target.value as ClassLevelKey)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  {(['kedamay', 'kaelay', 'salsay', 'rabay'] as ClassLevelKey[]).map((k) => (
                    <option key={k} value={k}>
                      {CLASS_LEVEL_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ወደየትኛው ክፍል / ደረጃ
                </label>
                <select
                  value={mToClass}
                  onChange={(e) => setMToClass(e.target.value as CertificateTargetLevel)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                >
                  {(['kedamay', 'kaelay', 'salsay', 'rabay', 'graduated'] as const).map((k) => (
                    <option key={k} value={k}>
                      {TARGET_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ደረጃ / ማዕረግ
                </label>
                <input
                  type="text"
                  value={mRankLabel}
                  onChange={(e) => setMRankLabel(e.target.value)}
                  placeholder="ለምሳሌ፡ 1ኛ ደረጃ"
                  className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={mRemarks}
                onChange={(e) => setMRemarks(e.target.value)}
                placeholder="ተጨማሪ ማሳሰቢያ / የምስጋና ቃል (አማራጭ)"
                className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
              />
              <button
                type="submit"
                disabled={mBusy}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {mBusy ? 'በመላክ ላይ...' : 'ሰርተፊኬቱን አጽድቅና ስጥ'}
              </button>
            </div>
          </form>
        )}

        {/* Batch Configuration Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
              መነሻ ክፍል
            </label>
            <select
              value={sourceClass}
              onChange={(e) => handleSourceClassChange(e.target.value as ClassLevelKey)}
              className="w-full px-2.5 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
            >
              {(['kedamay', 'kaelay', 'salsay', 'rabay'] as ClassLevelKey[]).map((k) => (
                <option key={k} value={k}>
                  {CLASS_LEVEL_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
              መድረሻ ክፍል
            </label>
            <select
              value={targetClass}
              onChange={(e) =>
                setTargetClass(e.target.value as ClassLevelKey | 'graduated')
              }
              className="w-full px-2.5 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
            >
              {(['kaelay', 'salsay', 'rabay', 'graduated'] as const).map((k) => (
                <option key={k} value={k}>
                  {TARGET_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
              የትምህርት ዘመን
            </label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
              ዝቅተኛ ማለፊያ (/100)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={minPassScore}
              onChange={(e) => setMinPassScore(Number(e.target.value) || 0)}
              className="w-full px-2.5 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
              የተሰጠበት ቀን (በኢ.ዘ.)
            </label>
            <EthiopianDateInput
              value={issuedDate}
              onChange={setIssuedDate}
              compact
            />
          </div>
        </div>

        {/* Eligible Students Checklist */}
        {classCandidates.length === 0 ? (
          <div className="border border-dashed border-[#D4C29E] rounded-lg p-6 text-center text-xs text-[#5C4E3D] bg-[#FBF4E2]/40">
            በ{CLASS_LEVEL_LABELS[sourceClass]} ውስጥ የጸደቁ ተማሪዎች አልተገኙም።
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllPassing}
                  className="px-3 py-1.5 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded hover:bg-[#F3E7C9] cursor-pointer"
                >
                  ሁሉንም ምረጥ
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-3 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] rounded hover:bg-[#FBF4E2] cursor-pointer"
                >
                  ምርጫ አጽዳ
                </button>
              </div>
              <button
                type="button"
                disabled={batchBusy || effectiveSelectedUids.length === 0}
                onClick={handleBatchPromoteAndCertify}
                className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>
                  {batchBusy
                    ? 'በማስቀመጥ ላይ...'
                    : `የተመረጡትን (${effectiveSelectedUids.length}) አዛውርና ሰርተፊኬት ስጥ`}
                </span>
              </button>
            </div>

            <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                    <th className="py-2.5 px-3 w-10">ምረጥ</th>
                    <th className="py-2.5 px-3">ሙሉ ስም</th>
                    <th className="py-2.5 px-3">የክርስትና ስም</th>
                    <th className="py-2.5 px-3 text-right">አማካይ (/100)</th>
                    <th className="py-2.5 px-3">ሁኔታ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFCFAF]">
                  {classCandidates.map((cand) => {
                    const isChecked = effectiveSelectedUids.includes(cand.uid);
                    return (
                      <tr
                        key={cand.uid}
                        onClick={() => toggleCandidate(cand.uid, isChecked)}
                        className="hover:bg-[#FBF4E2]/50 cursor-pointer"
                      >
                        <td className="py-2.5 px-3">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-[#0B53A6]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#9C8B74]" />
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                          {cand.fullName}
                        </td>
                        <td className="py-2.5 px-3 text-[#5C4E3D]">
                          {cand.baptismalName || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#0B53A6]">
                          {cand.hasResultRecord ? `${cand.averageScore}` : 'አልተመዘገበም'}
                        </td>
                        <td className="py-2.5 px-3">
                          {cand.hasResultRecord ? (
                            cand.meetsPass ? (
                              <span className="text-emerald-700 font-semibold">ለዝውውር ብቁ</span>
                            ) : (
                              <span className="text-[#8B1E1E] font-medium">ከማለፊያ በታች</span>
                            )
                          ) : (
                            <span className="text-[#7A6A56]">ውጤት ገና አልተሞላም</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <input
              type="text"
              value={batchRemarks}
              onChange={(e) => setBatchRemarks(e.target.value)}
              placeholder="በሰርተፊኬቱ ላይ የሚታተም የጋራ ማሳሰቢያ..."
              className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/50 border border-[#D4C29E] rounded-md"
            />
          </div>
        )}
      </div>

      {/* Issued Certificates Archive */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#0B53A6]">
            የተሰጡ ሰርተፊኬቶች መዝገብ ({filteredCertificates.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={certSearch}
              onChange={(e) => setCertSearch(e.target.value)}
              placeholder="በስም ወይም በኮድ ፈልግ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
            />
          </div>
        </div>

        {filteredCertificates.length === 0 ? (
          <p className="text-xs text-[#5C4E3D] text-center py-6">
            እስካሁን የተሰጠ ሰርተፊኬት የለም።
          </p>
        ) : (
          <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                  <th className="py-2.5 px-3">ኮድ</th>
                  <th className="py-2.5 px-3">ተማሪ</th>
                  <th className="py-2.5 px-3">ዝውውር / ዓይነት</th>
                  <th className="py-2.5 px-3 text-right">አማካይ</th>
                  <th className="py-2.5 px-3">ቀን</th>
                  <th className="py-2.5 px-3 text-right">እርምጃ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFCFAF]">
                {filteredCertificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-[#FBF4E2]/50">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#8B1E1E] whitespace-nowrap">
                      {cert.certificateCode}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                      {cert.studentName}
                      {cert.baptismalName && (
                        <span className="block text-[11px] font-normal text-[#5C4E3D]">
                          {cert.baptismalName}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[#3D3329]">
                      <span className="font-semibold text-[#0B53A6]">
                        {CERT_TYPE_LABELS[cert.certType]}
                      </span>
                      <span className="block text-[11px] text-[#5C4E3D]">
                        {CLASS_LEVEL_LABELS[cert.fromClassLevel]} → {TARGET_LABELS[cert.toClassLevel]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">
                      {cert.averageScore}/100
                    </td>
                    <td className="py-2.5 px-3 text-[#5C4E3D] whitespace-nowrap">
                      {formatIsoToEthiopianAm(cert.issuedDate)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={downloadingId === cert.id}
                          onClick={() => handleDownloadPdf(cert)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{downloadingId === cert.id ? '...' : 'PDF'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === cert.id}
                          onClick={() => handleDeleteCert(cert.id)}
                          className="p-1.5 text-[#8B1E1E] hover:bg-red-50 rounded cursor-pointer"
                          title="ሰርዝ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
