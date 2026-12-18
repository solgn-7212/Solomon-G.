import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  MessageSquare,
  Pencil,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ParentCommentModal } from '../ParentCommentModal';
import {
  CLASS_LEVEL_LABELS,
  normalizeClassLevel,
  useClassCurricula,
} from '../../data/educationCurriculum';
import { UI_COPY } from '../../data/translations';
import { formatIsoToEthiopianAm } from '../../utils/ethiopianCalendar';
import {
  adminResetStudentPassword,
  adminUpdateStudentAccount,
  adminUpdateStudentDossier,
} from '../../services/firestoreService';
import {
  AgeGroup,
  AttendanceRecord,
  ContributionCategory,
  Language,
  MemberContribution,
  StudentAccount,
  StudentAccountStatus,
  StudentAnnualResult,
  StudentGender,
  StudentStudyMode,
} from '../../types';
import {
  downloadContributionReceiptPdf,
  downloadRegistrationSlipPdf,
  downloadStudentReportCardPdf,
} from '../../utils/pdfGenerator';
import {
  compressPortraitPhotoTo3x4,
  evaluateStudentClassEligibility,
  formatFirestoreUserError,
  splitFullNameParts,
} from '../../utils/validation';
import { HaregFrame, ManuscriptFiligreeDivider } from '../ManuscriptOrnaments';

const ETHIOPIAN_MONTHS = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
];

const SPIRITUAL_RANK_OPTIONS = [
  'ምእመን (ማዕረግ የለም)',
  'ዲቁና',
  'ቅስና',
  'መዘምር / አናጉንስጢስ',
  'ሌላ የቤተ ክርስቲያን አገልግሎት',
];

const EMPLOYMENT_STATUS_OPTIONS = [
  'ተማሪ',
  'የመንግሥት ሠራተኛ',
  'የግል ሠራተኛ',
  'የግል ሥራ',
  'ሌላ',
];

function PaperLineField({
  label,
  value,
  mono = false,
  className = '',
}: {
  label: string;
  value?: string | number | null;
  mono?: boolean;
  className?: string;
}) {
  const display =
    value !== undefined && value !== null && String(value).trim() !== ''
      ? String(value).trim()
      : '—';
  return (
    <div
      className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-[13px] ${className}`}
    >
      <span className="text-[#4D3620] font-semibold shrink-0">{label}፦</span>
      <span
        className={`flex-1 min-w-[90px] border-b border-dotted border-[#6B4620]/70 pb-0.5 font-semibold text-[#173A67] ${
          mono ? 'font-mono tabular-nums' : 'tabular-nums'
        }`}
      >
        {display}
      </span>
    </div>
  );
}

const CONTRIB_CATEGORY_AM: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ መዋጮ',
  charity_offering: 'በጎ አድራጎት',
  feast_contribution: 'የበዓልና ጉባኤ መዋጮ',
  building_support: 'ልማት እና ህንጻ',
  other: 'ሌላ አስተዋጽኦ',
};

interface StudentDossierModalProps {
  lang: Language;
  student: StudentAccount;
  initialEditMode?: boolean;
  contributions?: MemberContribution[];
  attendanceRecords?: AttendanceRecord[];
  studentResults?: StudentAnnualResult[];
  onClose: () => void;
  onOpenIdCard: (student: StudentAccount) => void;
  onQuickContribution?: (student: StudentAccount) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onStudentUpdated?: (updated?: StudentAccount) => void;
  adminUid?: string;
  adminName?: string;
  adminEmail?: string;
}

export function StudentDossierModal({
  lang,
  student,
  initialEditMode = false,
  contributions = [],
  attendanceRecords = [],
  studentResults = [],
  onClose,
  onOpenIdCard,
  onQuickContribution,
  onNotice,
  onError,
  onStudentUpdated,
  adminUid = 'admin',
  adminName = 'ዋና አስተዳዳሪ',
  adminEmail,
}: StudentDossierModalProps) {
  const t = UI_COPY[lang];

  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [showResetPw, setShowResetPw] = useState(false);
  const [newPwInput, setNewPwInput] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [resettingPw, setResettingPw] = useState(false);

  const [showRejectEditor, setShowRejectEditor] = useState(student.status === 'rejected');
  const [rejectionReasonInput, setRejectionReasonInput] = useState(student.rejectionReason || '');
  const [savingRejectReason, setSavingRejectReason] = useState(false);

  const [downloadingSlip, setDownloadingSlip] = useState(false);
  const [downloadingReportCard, setDownloadingReportCard] = useState(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [archivingBusy, setArchivingBusy] = useState(false);

  const studentContributions = useMemo(
    () => contributions.filter((c) => c.studentUid === student.id),
    [contributions, student.id]
  );

  const contributionStats = useMemo(() => {
    const totalEtb = studentContributions.reduce((sum, c) => sum + (c.amountEtb || 0), 0);
    const byCategory = (Object.keys(CONTRIB_CATEGORY_AM) as ContributionCategory[]).map((cat) => ({
      category: cat,
      label: CONTRIB_CATEGORY_AM[cat],
      amount: studentContributions
        .filter((c) => c.category === cat)
        .reduce((sum, c) => sum + (c.amountEtb || 0), 0),
    }));
    const lastPaidDate = studentContributions[0]?.paidDate
      ? formatIsoToEthiopianAm(studentContributions[0].paidDate)
      : '—';
    return {
      totalEtb,
      count: studentContributions.length,
      lastPaidDate,
      byCategory: byCategory.filter((item) => item.amount > 0),
    };
  }, [studentContributions]);

  const studentAttendanceSummary = useMemo(() => {
    const mine = attendanceRecords.filter((a) => a.studentUid === student.id);
    const present = mine.filter((a) => a.status === 'present').length;
    const late = mine.filter((a) => a.status === 'late').length;
    const excused = mine.filter((a) => a.status === 'excused').length;
    const absent = mine.filter((a) => a.status === 'absent').length;
    const total = mine.length;
    const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { total, present, late, excused, absent, pct, recent: mine.slice(0, 5) };
  }, [attendanceRecords, student.id]);

  const curricula = useClassCurricula();
  const classSubjects = useMemo(
    () => curricula.find((c) => c.key === normalizeClassLevel(student.ageGroup))?.subjects || [],
    [curricula, student.ageGroup]
  );

  const latestAnnualResult = useMemo(() => {
    return studentResults.find((r) => r.studentUid === student.id) || null;
  }, [studentResults, student.id]);

  // Full Dossier Edit Mode state
  const [editMode, setEditMode] = useState(initialEditMode);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [grandfatherName, setGrandfatherName] = useState('');
  const [baptismalName, setBaptismalName] = useState('');
  const [gender, setGender] = useState<StudentGender | ''>('');
  const [age, setAge] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('kedamay');
  const [studyMode, setStudyMode] = useState<StudentStudyMode>('regular');
  const [status, setStatus] = useState<StudentAccountStatus>(student.status);
  const [notes, setNotes] = useState('');

  // Profile fields
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [email, setEmail] = useState('');
  const [subCity, setSubCity] = useState('');
  const [woreda, setWoreda] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [fatherFullName, setFatherFullName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [fatherOccupation, setFatherOccupation] = useState('');
  const [motherFullName, setMotherFullName] = useState('');
  const [motherPhone, setMotherPhone] = useState('');
  const [motherOccupation, setMotherOccupation] = useState('');
  const [confessorName, setConfessorName] = useState('');
  const [confessorPhone, setConfessorPhone] = useState('');
  const [baptismChurchName, setBaptismChurchName] = useState('');
  const [spiritualRank, setSpiritualRank] = useState('');
  const [previousSundaySchool, setPreviousSundaySchool] = useState('');
  const [hasTransferLetter, setHasTransferLetter] = useState(false);
  const [educationLevel, setEducationLevel] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [profession, setProfession] = useState('');
  const [talents, setTalents] = useState('');
  const [oathSignature, setOathSignature] = useState('');
  const [oathAccepted, setOathAccepted] = useState(true);

  const hydrateEditFormFromStudent = (src: StudentAccount) => {
    const fallbackNames = splitFullNameParts(src.fullName || '');
    setFirstName(src.firstName || fallbackNames.firstName);
    setFatherName(src.fatherName || fallbackNames.fatherName);
    setGrandfatherName(src.grandfatherName || fallbackNames.grandfatherName);
    setBaptismalName(src.baptismalName || '');
    setGender(src.gender || '');
    setAge(typeof src.age === 'number' ? String(src.age) : '');
    setAgeGroup(normalizeClassLevel(src.ageGroup));
    setStudyMode(src.studyMode === 'distance' ? 'distance' : 'regular');
    setStatus(src.status);
    setNotes(src.notes || '');
    setRejectionReasonInput(src.rejectionReason || '');

    const p = src.profile;
    setPhotoDataUrl(p?.photoDataUrl || '');
    setBirthDay(p?.birthDay ? String(p.birthDay) : '');
    setBirthMonth(p?.birthMonth || '');
    setBirthYear(p?.birthYear ? String(p.birthYear) : '');
    setEmail(p?.email || '');
    setSubCity(p?.subCity || '');
    setWoreda(p?.woreda || '');
    setNeighborhood(p?.neighborhood || '');
    setEmergencyName(p?.emergencyName || '');
    setEmergencyRelation(p?.emergencyRelation || '');
    setEmergencyPhone(p?.emergencyPhone || '');
    setFatherFullName(p?.fatherFullName || '');
    setFatherPhone(p?.fatherPhone || '');
    setFatherOccupation(p?.fatherOccupation || '');
    setMotherFullName(p?.motherFullName || '');
    setMotherPhone(p?.motherPhone || '');
    setMotherOccupation(p?.motherOccupation || '');
    setConfessorName(p?.confessorName || '');
    setConfessorPhone(p?.confessorPhone || '');
    setBaptismChurchName(p?.baptismChurchName || '');
    setSpiritualRank(p?.spiritualRank || '');
    setPreviousSundaySchool(p?.previousSundaySchool || '');
    setHasTransferLetter(Boolean(p?.hasTransferLetter));
    setEducationLevel(p?.educationLevel || '');
    setSchoolName(p?.schoolName || '');
    setEmploymentStatus(p?.employmentStatus || '');
    setProfession(p?.profession || '');
    setTalents(p?.talents || '');
    setOathSignature(p?.oathSignature || src.fullName || '');
    setOathAccepted(p?.oathAccepted ?? true);
    setEditError(null);
  };

  useEffect(() => {
    setRejectionReasonInput(student.rejectionReason || '');
    setShowRejectEditor(student.status === 'rejected');
    hydrateEditFormFromStudent(student);
  }, [student]);

  useEffect(() => {
    setEditMode(initialEditMode);
  }, [initialEditMode, student.id]);

  const handleToggleEditMode = () => {
    if (!editMode) {
      hydrateEditFormFromStudent(student);
      setShowResetPw(false);
      setEditMode(true);
    } else {
      setEditMode(false);
      setEditError(null);
    }
  };

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError(null);
    setPhotoBusy(true);
    try {
      const compressed = await compressPortraitPhotoTo3x4(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setEditError(formatFirestoreUserError(err, 'ፎቶውን ማስገባት አልተቻለም።'));
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveDossierEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEdit) return;
    setEditError(null);
    setSavingEdit(true);

    try {
      const updated = await adminUpdateStudentDossier(student.id, {
        firstName: firstName.trim(),
        fatherName: fatherName.trim(),
        grandfatherName: grandfatherName.trim(),
        baptismalName: baptismalName.trim(),
        gender,
        age: age.trim(),
        ageGroup,
        studyMode,
        department: student.department || 'general',
        status,
        rejectionReason: status === 'rejected' ? rejectionReasonInput.trim() : '',
        notes: notes.trim(),
        profile: {
          photoDataUrl,
          birthDay: birthDay ? Math.trunc(Number(birthDay)) : 0,
          birthMonth,
          birthYear: birthYear ? Math.trunc(Number(birthYear)) : 0,
          email: email.trim(),
          subCity: subCity.trim(),
          woreda: woreda.trim(),
          neighborhood: neighborhood.trim(),
          emergencyName: emergencyName.trim(),
          emergencyRelation: emergencyRelation.trim(),
          emergencyPhone: emergencyPhone.trim(),
          fatherFullName: fatherFullName.trim(),
          fatherPhone: fatherPhone.trim(),
          fatherOccupation: fatherOccupation.trim(),
          motherFullName: motherFullName.trim(),
          motherPhone: motherPhone.trim(),
          motherOccupation: motherOccupation.trim(),
          confessorName: confessorName.trim(),
          confessorPhone: confessorPhone.trim(),
          baptismChurchName: baptismChurchName.trim(),
          spiritualRank,
          previousSundaySchool: previousSundaySchool.trim(),
          hasTransferLetter,
          educationLevel: educationLevel.trim(),
          schoolName: schoolName.trim(),
          employmentStatus,
          profession: profession.trim(),
          talents: talents.trim(),
          oathAccepted,
          oathSignature:
            oathSignature.trim() ||
            [firstName.trim(), fatherName.trim(), grandfatherName.trim()].filter(Boolean).join(' '),
        },
      });
      setEditMode(false);
      onStudentUpdated?.(updated);
      onNotice(`የተማሪ ${updated.fullName} ማኅደር እና የተሟላ መረጃ ተቀምጧል።`);
    } catch (err) {
      const msg = formatFirestoreUserError(err, 'የተማሪውን መረጃ ማስቀመጥ አልተቻለም።');
      setEditError(msg);
      onError(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resettingPw) return;
    if (newPwInput.trim().length < 4) {
      onError('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    setResettingPw(true);
    try {
      await adminResetStudentPassword(student.id, newPwInput.trim());
      setNewPwInput('');
      setShowResetPw(false);
      onStudentUpdated?.();
      onNotice(`የተማሪ ${student.fullName} የይለፍ ቃል በተሳካ ሁኔታ ተቀይሯል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'የይለፍ ቃል ማደስ አልተቻለም።'));
    } finally {
      setResettingPw(false);
    }
  };

  const handleSaveRejectionReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRejectReason) return;
    setSavingRejectReason(true);
    try {
      await adminUpdateStudentAccount(student.id, {
        status: 'rejected',
        department: student.department,
        ageGroup: student.ageGroup,
        notes: student.notes,
        rejectionReason: rejectionReasonInput.trim(),
      });
      onStudentUpdated?.({
        ...student,
        status: 'rejected',
        rejectionReason: rejectionReasonInput.trim(),
      });
      onNotice(`የተማሪ ${student.fullName} የውድቅ ምክንያት ተመዝግቧል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'ምክንያቱን ማስቀመጥ አልተቻለም።'));
    } finally {
      setSavingRejectReason(false);
    }
  };

  const handleDownloadSlip = async () => {
    if (downloadingSlip) return;
    setDownloadingSlip(true);
    try {
      await downloadRegistrationSlipPdf(student);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'ደረሰኙን ማውረድ አልተቻለም።'));
    } finally {
      setDownloadingSlip(false);
    }
  };

  const handleDownloadReportCard = async () => {
    if (downloadingReportCard) return;
    setDownloadingReportCard(true);
    try {
      const mineAttendance = attendanceRecords.filter((a) => a.studentUid === student.id);
      await downloadStudentReportCardPdf({
        studentUid: student.id,
        studentName: student.fullName,
        baptismalName: student.baptismalName,
        phone: student.phone,
        classLevel: student.ageGroup,
        studyMode: student.studyMode,
        academicYear: latestAnnualResult?.academicYear || '2018 ዓ.ም',
        result: latestAnnualResult,
        attendanceRecords: mineAttendance,
      });
    } catch (err) {
      onError(formatFirestoreUserError(err, 'የውጤት ካርዱን ማውረድ አልተቻለም።'));
    } finally {
      setDownloadingReportCard(false);
    }
  };

  return (
    <div
      className="brana-dossier-print fixed inset-0 z-50 bg-[#140C06]/80 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-2 sm:p-5 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl my-auto space-y-2.5 print:max-w-none print:space-y-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Admin Quick Utility Bar */}
        <div className="bg-[#24180F] border border-[#8D6127]/70 rounded-lg px-3.5 py-2.5 space-y-2.5 shadow-xl print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#EBD6A8] inline-flex items-center gap-1.5 mr-1">
                <FileText className="w-3.5 h-3.5 text-[#C9973E]" />
                <span>መለያ #{student.id.slice(0, 8)}</span>
              </span>

              <select
                aria-label="Dossier Class Level"
                disabled={editMode}
                value={normalizeClassLevel(student.ageGroup)}
                onChange={async (e) => {
                  const nextAgeGroup = e.target.value as AgeGroup;
                  try {
                    await adminUpdateStudentAccount(student.id, {
                      status: student.status,
                      department: student.department,
                      ageGroup: nextAgeGroup,
                      notes: student.notes,
                      rejectionReason: student.rejectionReason,
                    });
                    onStudentUpdated?.({ ...student, ageGroup: nextAgeGroup });
                  } catch (err) {
                    onError(formatFirestoreUserError(err, 'ክፍሉን ማዘመን አልተቻለም።'));
                  }
                }}
                className="h-8 px-2.5 text-xs border border-[#8D6127] rounded bg-[#F6E9CB] text-[#23140A] font-medium disabled:opacity-60"
              >
                <option value="kedamay">{t.register.ageOptions.kedamay}</option>
                <option value="kaelay">{t.register.ageOptions.kaelay}</option>
                <option value="salsay">{t.register.ageOptions.salsay}</option>
                <option value="rabay">{t.register.ageOptions.rabay}</option>
              </select>

              <select
                aria-label="Dossier Status"
                disabled={editMode}
                value={student.status}
                onChange={async (e) => {
                  const nextStatus = e.target.value as StudentAccountStatus;
                  const nextReason =
                    nextStatus === 'rejected' ? rejectionReasonInput.trim() : '';
                  try {
                    await adminUpdateStudentAccount(student.id, {
                      status: nextStatus,
                      department: student.department,
                      ageGroup: student.ageGroup,
                      notes: student.notes,
                      rejectionReason: nextReason,
                    });
                    setShowRejectEditor(nextStatus === 'rejected');
                    onStudentUpdated?.({
                      ...student,
                      status: nextStatus,
                      rejectionReason: nextReason,
                    });
                  } catch (err) {
                    onError(formatFirestoreUserError(err, 'ሁኔታውን ማዘመን አልተቻለም።'));
                  }
                }}
                className="h-8 px-2.5 text-xs font-semibold border border-[#8D6127] rounded bg-[#F6E9CB] text-[#23140A] disabled:opacity-60"
              >
                <option value="pending">{t.register.statusLabels.pending}</option>
                <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                <option value="approved">{t.register.statusLabels.approved}</option>
                <option value="rejected">ውድቅ የተደረገ</option>
                <option value="archived">በማህደር (ተመርቋል)</option>
              </select>

              {!editMode && student.status !== 'approved' && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await adminUpdateStudentAccount(student.id, {
                        status: 'approved',
                        department: student.department,
                        ageGroup: student.ageGroup,
                        notes: student.notes,
                        rejectionReason: '',
                      });
                      setShowRejectEditor(false);
                      onStudentUpdated?.({
                        ...student,
                        status: 'approved',
                        rejectionReason: '',
                      });
                      onNotice(
                        `የተማሪ ${student.fullName} (${student.phone}) ምዝገባ ጸድቋል! የእንኳን ደህና መጡ ማንቂያ በተማሪው ፖርታል ውስጥ ተልኳል።`
                      );
                    } catch (err) {
                      onError(formatFirestoreUserError(err, 'ማጽደቅ አልተቻለም።'));
                    }
                  }}
                  className="h-8 px-3 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ምዝገባውን አጽድቅ</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleEditMode}
                className={`h-8 px-3 text-xs font-bold border rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  editMode
                    ? 'bg-amber-600 hover:bg-amber-700 text-white border-[#F6E9CB]'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white border-[#C9973E]'
                }`}
                title="የቀረውን መረጃ ለመሙላት ወይም ለማስተካከል ይጫኑ"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{editMode ? 'ወደ ማኅደር ተመለስ' : 'አስተካክል / ሙላ (Edit)'}</span>
              </button>

              {!editMode && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowResetPw((v) => !v)}
                    className={`h-8 px-3 text-xs font-semibold border rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      showResetPw
                        ? 'bg-[#8B1E1E] text-white border-[#C9973E]'
                        : 'bg-[#F6E9CB] border-[#C9973E] hover:bg-[#EBD6A8] text-[#23140A]'
                    }`}
                    title="የተማሪውን የይለፍ ቃል ቀይር"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>የይለፍ ቃል ቀይር</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingSlip}
                    onClick={handleDownloadSlip}
                    className="h-8 px-3 text-xs font-semibold bg-[#F6E9CB] border border-[#C9973E] hover:bg-[#EBD6A8] text-[#0B53A6] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    title="ኦፊሴላዊ የምዝገባ ደረሰኝ (PDF) አውርድ"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingSlip ? 'በማዘጋጀት...' : 'ደረሰኝ (PDF)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingReportCard}
                    onClick={handleDownloadReportCard}
                    className="h-8 px-3 text-xs font-semibold bg-[#8B1E1E] border border-[#C9973E] hover:bg-[#731818] text-white rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    title="የተማሪ የውጤት እና የተገኝነት ካርድ (PDF) አውርድ"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>{downloadingReportCard ? 'በማዘጋጀት...' : 'የውጤት ካርድ (PDF)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenIdCard(student);
                    }}
                    className="h-8 px-3 text-xs font-semibold bg-[#0B53A6] border border-[#C9973E] hover:bg-[#09458B] text-white rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="የተማሪ መታወቂያ ካርድ (ID & QR) አዘጋጅ"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>መታወቂያ</span>
                  </button>
                  {onQuickContribution && student.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickContribution(student);
                      }}
                      className="h-8 px-3 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white border border-[#C9973E] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="ለዚህ ተማሪ ፈጣን መዋጮ መዝግብ"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>ፈጣን መዋጮ</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCommentModalOpen(true)}
                    className="h-8 px-3 text-xs font-semibold bg-[#F6E9CB] border border-[#C9973E] hover:bg-[#EBD6A8] text-[#8B1E1E] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="ለዚህ ተማሪ ወላጅ አስተያየት እና መረጃ ላክ"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>ለወላጅ አስተያየት</span>
                  </button>
                  <button
                    type="button"
                    disabled={archivingBusy}
                    onClick={async () => {
                      const nextStatus: StudentAccountStatus =
                        student.status === 'archived' ? 'approved' : 'archived';
                      setArchivingBusy(true);
                      try {
                        await adminUpdateStudentAccount(student.id, {
                          status: nextStatus,
                          department: student.department,
                          ageGroup: student.ageGroup,
                          notes: student.notes,
                          rejectionReason: '',
                        });
                        onStudentUpdated?.({
                          ...student,
                          status: nextStatus,
                          rejectionReason: '',
                        });
                        onNotice(
                          nextStatus === 'archived'
                            ? `ተማሪ ${student.fullName} ወደ የተመረቁ/ማህደር ተዛውሯል።`
                            : `ተማሪ ${student.fullName} ወደ ንቁ አባላት ተመልሷል።`
                        );
                      } catch (err) {
                        onError(formatFirestoreUserError(err, 'የተማሪውን ሁኔታ ማዘመን አልተቻለም።'));
                      } finally {
                        setArchivingBusy(false);
                      }
                    }}
                    className="h-8 px-3 text-xs font-semibold bg-[#F6E9CB] border border-[#C9973E] hover:bg-[#EBD6A8] text-[#5C4E3D] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    title={
                      student.status === 'archived'
                        ? 'ወደ ንቁ ተማሪ መልስ'
                        : 'ወደ የተመረቁ ማህደር አዛውር'
                    }
                  >
                    {student.status === 'archived' ? (
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Archive className="w-3.5 h-3.5 text-[#8B1E1E]" />
                    )}
                    <span>{student.status === 'archived' ? 'ወደ ንቁ መልስ' : 'ማህደር (Archive)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-8 px-3 text-xs font-semibold bg-[#F6E9CB] border border-[#C9973E] hover:bg-[#EBD6A8] text-[#23140A] rounded inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="ማኅደር አትም"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>አትም</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 inline-flex items-center justify-center bg-[#F6E9CB] border border-[#C9973E] hover:border-[#8B1E1E] text-[#23140A] rounded cursor-pointer"
                title="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Password Reset Bar */}
          {showResetPw && !editMode && (
            <form
              onSubmit={handleResetPassword}
              className="pt-2.5 border-t border-[#8D6127]/50 flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-[#EBD6A8] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#C9973E]" />
                <span>አዲስ የይለፍ ቃል (ቢያንስ 4)፦</span>
              </span>
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <input
                  type={showNewPw ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={newPwInput}
                  onChange={(e) => setNewPwInput(e.target.value)}
                  placeholder="አዲሱን የይለፍ ቃል ያስገቡ"
                  className="w-full h-8 px-2.5 pr-8 text-xs bg-[#FFFDF7] border border-[#C9973E] rounded text-[#1F1915] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5C4E3D] cursor-pointer"
                  aria-label={showNewPw ? 'ደብቅ' : 'አሳይ'}
                >
                  {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={resettingPw}
                className="h-8 px-3 text-xs font-bold bg-[#8B1E1E] hover:bg-[#6E1717] text-white rounded border border-[#C9973E] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {resettingPw ? 'በማደስ ላይ...' : 'አድስ'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetPw(false);
                  setNewPwInput('');
                }}
                className="h-8 px-2.5 text-xs bg-[#3A2718] text-[#EBD6A8] rounded border border-[#8D6127]/60 cursor-pointer"
              >
                ዝጋ
              </button>
            </form>
          )}

          {/* Inline Rejection Reason Bar */}
          {showRejectEditor && !editMode && (
            <form
              onSubmit={handleSaveRejectionReason}
              className="pt-2.5 border-t border-[#8D6127]/50 flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                <span>ውድቅ የተደረገበት ምክንያት (ለተማሪው የሚታይ)፦</span>
              </span>
              <input
                type="text"
                maxLength={500}
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                placeholder="ለምሳሌ፡ ጉርድ ፎቶ ወይም የክርስትና ስም ያልተሟላ ስለሆነ በድጋሚ ይስተካከል።"
                className="flex-1 min-w-[220px] h-8 px-2.5 text-xs bg-[#FFFDF7] border border-[#C9973E] rounded text-[#1F1915] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingRejectReason}
                className="h-8 px-3 text-xs font-bold bg-[#8B1E1E] hover:bg-[#6E1717] text-white rounded border border-[#C9973E] cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {savingRejectReason ? 'በማስቀመጥ...' : 'ምክንያቱን አስቀምጥ'}
              </button>
            </form>
          )}
        </div>

        {/* Brana Parchment Paper Frame */}
        <HaregFrame innerClassName="p-0" className="print:shadow-none">
          <div className="brana-page brana-scroll max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible p-3 sm:p-5 text-[#23140A]">
            {editMode ? (
              /* FULL ADMIN DOSSIER EDIT FORM */
              <form
                onSubmit={handleSaveDossierEdits}
                className="border-2 border-[#7A5328]/65 p-4 sm:p-6 bg-[#FFFDF7]/90 space-y-6 rounded-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#7A5328]/45">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#0B53A6] flex items-center gap-2">
                      <Pencil className="w-4 h-4 text-[#8B1E1E]" />
                      <span>የተማሪ ማኅደር ማስተካከያ እና የቀሩ መረጃዎች መሙያ</span>
                    </h3>
                    <p className="text-xs text-[#5C4E3D] mt-0.5">
                      ስልክ ቁጥር ({student.phone}) የተማሪው መለያ ስለሆነ አይቀየርም፤ ሌሎቹን መረጃዎች በሙሉ ማስተካከልና መሙላት ይችላሉ።
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode(false);
                        setEditError(null);
                      }}
                      className="h-9 px-3 text-xs font-semibold border border-[#D4C29E] bg-[#FBF4E2] text-[#23140A] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      ተው
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="h-9 px-4 text-xs font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingEdit ? 'በማስቀመጥ ላይ...' : 'ለውጦችን አስቀምጥ'}</span>
                    </button>
                  </div>
                </div>

                {editError && (
                  <div className="border border-[#8B1E1E]/45 bg-[#FDF2F2] text-[#8B1E1E] rounded-md p-3 text-xs sm:text-sm font-medium">
                    {editError}
                  </div>
                )}

                {/* Section 1 & 3x4 Photo */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/35">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፩. መሠረታዊ መረጃ እና ጉርድ ፎቶ (3×4)
                  </h4>

                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    <div className="shrink-0 flex flex-col items-center gap-2 mx-auto sm:mx-0">
                      <div className="w-24 aspect-[3/4] rounded border-2 border-dashed border-[#C9973E] bg-[#FBF4E2] overflow-hidden flex items-center justify-center">
                        {photoDataUrl ? (
                          <img
                            src={photoDataUrl}
                            alt={student.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center px-1 text-[#7D6C57]">
                            <Camera className="w-5 h-5 mx-auto mb-1 opacity-75" />
                            <span className="text-[10px] font-semibold block">3×4 ፎቶ</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className="px-2.5 py-1 text-[11px] font-bold bg-[#FBF4E2] border border-[#C9973E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer">
                          {photoBusy ? 'በመጫን...' : photoDataUrl ? 'ፎቶ ቀይር' : 'ፎቶ ስቀል'}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleEditPhotoUpload}
                            className="hidden"
                          />
                        </label>
                        {photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPhotoDataUrl('')}
                            className="p-1 text-[#8B1E1E] border border-[#8B1E1E]/30 rounded bg-[#FDF2F2] cursor-pointer"
                            title="ፎቶ አጥፋ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          ስም <span className="text-[#8B1E1E]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={40}
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="ለምሳሌ፡ ሰለሞን"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የአባት ስም
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={fatherName}
                          onChange={(e) => setFatherName(e.target.value)}
                          placeholder="ለምሳሌ፡ ጌታሁን"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የአያት ስም
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={grandfatherName}
                          onChange={(e) => setGrandfatherName(e.target.value)}
                          placeholder="ለምሳሌ፡ ወርቁ"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የክርስትና ስም
                        </label>
                        <input
                          type="text"
                          maxLength={100}
                          value={baptismalName}
                          onChange={(e) => setBaptismalName(e.target.value)}
                          placeholder="ለምሳሌ፡ ኃይለ ገብርኤል"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          ጾታ
                        </label>
                        <select
                          value={gender}
                          onChange={(e) => setGender(e.target.value as StudentGender | '')}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="">አልተመረጠም</option>
                          <option value="male">ወንድ</option>
                          <option value="female">ሴት</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          ዕድሜ (ዓመት)
                        </label>
                        <input
                          type="number"
                          min={4}
                          max={120}
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder="ለምሳሌ፡ 25"
                          className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የትምህርት ክፍል
                        </label>
                        <select
                          value={ageGroup}
                          onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="kedamay">{t.register.ageOptions.kedamay}</option>
                          <option value="kaelay">{t.register.ageOptions.kaelay}</option>
                          <option value="salsay">{t.register.ageOptions.salsay}</option>
                          <option value="rabay">{t.register.ageOptions.rabay}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የምዝገባ ሁኔታ
                        </label>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as StudentAccountStatus)}
                          className="w-full px-3 py-2 text-sm font-semibold bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="pending">{t.register.statusLabels.pending}</option>
                          <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                          <option value="approved">{t.register.statusLabels.approved}</option>
                          <option value="rejected">ውድቅ የተደረገ</option>
                          <option value="archived">በማህደር (ተመርቋል)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የትምህርት መርሐ ግብር
                        </label>
                        <select
                          value={studyMode}
                          onChange={(e) => setStudyMode(e.target.value as StudentStudyMode)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="regular">መደበኛ (ቅዳሜ እና እሑድ)</option>
                          <option value="distance" disabled={studyMode !== 'distance'}>
                            የርቀት ትምህርት — Coming Soon (በቅርቡ ይጀመራል)
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          ስልክ ቁጥር (መለያ — አይቀየርም)
                        </label>
                        <input
                          type="text"
                          disabled
                          value={student.phone}
                          className="w-full px-3 py-2 text-sm font-mono bg-[#FBF4E2] border border-[#DFCFAF] rounded-md text-[#5C4E3D]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የትውልድ ቀን (1–30)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={birthDay}
                          onChange={(e) => setBirthDay(e.target.value)}
                          placeholder="ቀን"
                          className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የትውልድ ወር
                        </label>
                        <select
                          value={birthMonth}
                          onChange={(e) => setBirthMonth(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="">ወር ይምረጡ...</option>
                          {ETHIOPIAN_MONTHS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የትውልድ ዓ.ም. (ኢ.ዘ.)
                        </label>
                        <input
                          type="number"
                          min={1900}
                          max={2100}
                          value={birthYear}
                          onChange={(e) => setBirthYear(e.target.value)}
                          placeholder="ለምሳሌ፡ 1994"
                          className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>

                      {status === 'rejected' && (
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-bold text-[#8B1E1E] mb-1">
                            ውድቅ የተደረገበት ምክንያት
                          </label>
                          <input
                            type="text"
                            maxLength={500}
                            value={rejectionReasonInput}
                            onChange={(e) => setRejectionReasonInput(e.target.value)}
                            placeholder="ለምሳሌ፡ ጉርድ ፎቶ ወይም መረጃው ስላልተሟላ ይስተካከል።"
                            className="w-full px-3 py-2 text-sm bg-white border border-[#8B1E1E]/50 rounded-md focus:border-[#8B1E1E] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Section 2: Address & Emergency Contact */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/35">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፪. የመኖሪያ አድራሻ እና የመገናኛ መረጃ
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ክፍለ ከተማ / ከተማ
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={subCity}
                        onChange={(e) => setSubCity(e.target.value)}
                        placeholder="ለምሳሌ፡ ጉለሌ / ደብረ ታቦር"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">ወረዳ</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={woreda}
                        onChange={(e) => setWoreda(e.target.value)}
                        placeholder="ለምሳሌ፡ 04"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ልዩ የሰፈር መጠሪያ
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={neighborhood}
                        onChange={(e) => setNeighborhood(e.target.value)}
                        placeholder="ለምሳሌ፡ ቅዱስ ሚካኤል አካባቢ"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የአደጋ ጊዜ ተጠሪ ስም
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={emergencyName}
                        onChange={(e) => setEmergencyName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">ዝምድና</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={emergencyRelation}
                        onChange={(e) => setEmergencyRelation(e.target.value)}
                        placeholder="ለምሳሌ፡ አባት / እህት"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የተጠሪ ስልክ ቁጥር
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={emergencyPhone}
                        onChange={(e) => setEmergencyPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ኢሜይል (አማራጭ — ለፖርታል ማሳሰቢያ)
                      </label>
                      <input
                        type="email"
                        maxLength={160}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full max-w-md px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                  </div>
                </section>

                {/* Section 3: Family Info */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/35">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፫. የቤተሰብ መረጃ
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የአባት ሙሉ ስም
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={fatherFullName}
                        onChange={(e) => setFatherFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የአባት ስልክ ቁጥር
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={fatherPhone}
                        onChange={(e) => setFatherPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የአባት የሥራ ሁኔታ
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={fatherOccupation}
                        onChange={(e) => setFatherOccupation(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የእናት ሙሉ ስም
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={motherFullName}
                        onChange={(e) => setMotherFullName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የእናት ስልክ ቁጥር
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={motherPhone}
                        onChange={(e) => setMotherPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የእናት የሥራ ሁኔታ
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={motherOccupation}
                        onChange={(e) => setMotherOccupation(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                  </div>
                </section>

                {/* Section 4: Spiritual Info */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/35">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፬. መንፈሳዊ መረጃ
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የንስሐ አባት ሙሉ ስም
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={confessorName}
                        onChange={(e) => setConfessorName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የንስሐ አባት ስልክ
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={confessorPhone}
                        onChange={(e) => setConfessorPhone(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የተጠመቁበት ቤተ ክርስቲያን
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={baptismChurchName}
                        onChange={(e) => setBaptismChurchName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        መንፈሳዊ ማዕረግ
                      </label>
                      <select
                        value={spiritualRank}
                        onChange={(e) => setSpiritualRank(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      >
                        <option value="">ይምረጡ...</option>
                        {SPIRITUAL_RANK_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ቀደም ሲል የነበሩበት ሰ/ት/ቤት
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={previousSundaySchool}
                        onChange={(e) => setPreviousSundaySchool(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs font-semibold text-[#23140A] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={hasTransferLetter}
                        onChange={(e) => setHasTransferLetter(e.target.checked)}
                        className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                      />
                      <span>የዝውውር መሸኛ ደብዳቤ አቅርቧል</span>
                    </label>
                  </div>
                </section>

                {/* Section 5 & 6: Education, Occupation, Talents & Notes */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/35">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፭–፮. የትምህርት፣ የሥራ ሁኔታ፣ ተሰጥኦ እና ማስታወሻ
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የዓለማዊ ትምህርት ደረጃ
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={educationLevel}
                        onChange={(e) => setEducationLevel(e.target.value)}
                        placeholder="ለምሳሌ፡ 10ኛ ክፍል / ዲግሪ"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ትምህርት ቤት / ዩኒቨርሲቲ
                      </label>
                      <input
                        type="text"
                        maxLength={140}
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የሥራ ሁኔታ
                      </label>
                      <select
                        value={employmentStatus}
                        onChange={(e) => setEmploymentStatus(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      >
                        <option value="">ይምረጡ...</option>
                        {EMPLOYMENT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ልዩ ሙያ (ለአገልግሎት)
                      </label>
                      <input
                        type="text"
                        maxLength={140}
                        value={profession}
                        onChange={(e) => setProfession(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ልዩ ተሰጥኦ (መዝሙር፣ ሥነ-ጽሑፍ፣ ዲዛይን፣ ቴክኖሎጂ ወዘተ)
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={talents}
                        onChange={(e) => setTalents(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        ተጨማሪ ማስታወሻ
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                  </div>
                </section>

                {/* Section 7: Oath & Save Bar */}
                <section className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <div>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የአባሉ ፊርማ (ቃለ መሐላ)
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={oathSignature}
                        onChange={(e) => setOathSignature(e.target.value)}
                        placeholder="ሙሉ ስም"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#23140A] cursor-pointer py-2">
                      <input
                        type="checkbox"
                        checked={oathAccepted}
                        onChange={(e) => setOathAccepted(e.target.checked)}
                        className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                      />
                      <span>የሰንበት ትምህርት ቤቱን ደንብ ስምምነት (ቃለ መሐላ) ተቀብሏል</span>
                    </label>
                  </div>

                  <div className="pt-3 border-t border-[#DFCFAF] flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode(false);
                        setEditError(null);
                      }}
                      className="h-10 px-4 text-xs sm:text-sm font-semibold border border-[#D4C29E] bg-[#FBF4E2] text-[#23140A] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      ተው
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="h-10 px-5 text-xs sm:text-sm font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingEdit ? 'በማስቀመጥ ላይ...' : 'ለውጦችን አስቀምጥ'}</span>
                    </button>
                  </div>
                </section>
              </form>
            ) : (
              /* PRINTABLE BRANA PAPER FOLIO VIEW */
              <div className="brana-dossier-sheet border-2 border-[#7A5328]/65 p-4 sm:p-7 bg-[#F6E8C6]/35 space-y-6">
                <header className="text-center space-y-1.5 pb-4 border-b border-[#7A5328]/45">
                  <p className="text-xs sm:text-sm font-bold text-[#8B1E1E] tracking-wide">
                    ❖ በስመ አብ ወወልድ ወመንፈስ ቅዱስ ፩ አምላክ ❖
                  </p>
                  <h3 className="font-editorial text-lg sm:text-2xl font-bold text-[#173A67] leading-snug">
                    የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት
                  </h3>
                  <p className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    የአባልነት መመዝገቢያ እና መንፈሳዊ ማኅደር — ሙሉ ዝርዝር ቅጽ
                  </p>
                  <ManuscriptFiligreeDivider className="pt-1" />
                </header>

                {student.status === 'rejected' && (
                  <div className="border border-[#8B1E1E]/45 bg-[#FDF2F2] px-4 py-3 text-xs text-[#8B1E1E] space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>ይህ ምዝገባ ውድቅ ተደርጓል</span>
                    </p>
                    <p className="text-[#4D1F1F]">
                      <strong>ምክንያት፦</strong>{' '}
                      {student.rejectionReason?.trim()
                        ? student.rejectionReason
                        : 'ምክንያት አልተገለጸም — ከላይ «ውድቅ የተደረገበት ምክንያት» ውስጥ መጨመር ይችላሉ።'}
                    </p>
                  </div>
                )}

                {!student.profile && (
                  <div className="border border-dashed border-[#8B1E1E]/45 bg-[#EBD6A8]/50 px-3.5 py-2.5 text-xs text-[#4D3620] flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <span>
                      ማሳሰቢያ፡ ይህ ተማሪ የተመዘገበው አዲሱ ባለ ፮ ክፍል ዝርዝር ቅጽ ከመውጣቱ በፊት ስለነበር
                      የቀሩትን መረጃዎች «አስተካክል / ሙላ» በመጫን መሙላት ይችላሉ።
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleEditMode}
                      className="px-3 py-1 text-xs font-bold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>የቀረውን ሙላ</span>
                    </button>
                  </div>
                )}

                {(student.registrationTxId || typeof student.age === 'number') && (() => {
                  const elig = evaluateStudentClassEligibility(student.age, student.ageGroup);
                  return (
                    <div className="border border-[#C9973E] bg-[#FBF4E2]/80 px-4 py-3 text-xs space-y-1.5 print:hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#0B53A6]">
                          ❖ የምዝገባ ክፍያ (Transaction ID) እና የክፍል ብቃት ማረጋገጫ
                        </span>
                        {student.registrationTxId ? (
                          <span className="font-mono font-bold text-[#1A1612] bg-white px-2.5 py-0.5 border border-[#0B53A6]/30 rounded select-all">
                            TX: {student.registrationTxId}
                            {student.registrationPaymentChannel
                              ? ` · ${student.registrationPaymentChannel}`
                              : ''}
                            {typeof student.registrationFeeEtb === 'number'
                              ? ` · ${student.registrationFeeEtb} ብር`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-[#5C4E3D] font-medium">
                            {student.accessCodeId
                              ? 'በአስተዳደር ኮድ የተመዘገበ'
                              : 'ያለ Transaction ID የተመዘገበ'}
                          </span>
                        )}
                      </div>
                      <p
                        className={`font-semibold flex items-center gap-1.5 ${
                          elig.isEligible ? 'text-emerald-800' : 'text-amber-900'
                        }`}
                      >
                        {elig.isEligible ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        )}
                        <span>{elig.messageAm}</span>
                      </p>
                    </div>
                  );
                })()}

                {/* Top Identity Block & Double-Framed 3x4 Passport Photo */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch justify-between gap-5 pb-5 border-b border-[#7A5328]/45">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 content-start">
                    <PaperLineField
                      label="የማኅደር መለያ ቁጥር"
                      value={`#${student.id.slice(0, 8)}`}
                      mono
                    />
                    <PaperLineField
                      label="የምዝገባ ሁኔታ"
                      value={
                        student.status === 'approved'
                          ? '✓ ጸድቋል'
                          : student.status === 'reviewed'
                          ? 'በመታየት ላይ'
                          : student.status === 'rejected'
                          ? 'ውድቅ የተደረገ'
                          : student.status === 'archived'
                          ? '◫ በማህደር (ተመርቋል)'
                          : 'ማጽደቂያ በመጠበቅ ላይ'
                      }
                    />
                    <PaperLineField
                      label="ሙሉ ስም (ከነአያት)"
                      value={
                        [student.firstName, student.fatherName, student.grandfatherName]
                          .filter(Boolean)
                          .join(' ') || student.fullName
                      }
                      className="sm:col-span-2"
                    />
                    <PaperLineField label="የክርስትና ስም" value={student.baptismalName} />
                    <PaperLineField label="የሞባይል ስልክ ቁጥር" value={student.phone} mono />
                    <PaperLineField
                      label="ጾታ እና ዕድሜ"
                      value={`${
                        student.gender === 'male'
                          ? 'ወንድ'
                          : student.gender === 'female'
                          ? 'ሴት'
                          : '—'
                      }${typeof student.age === 'number' ? ` · ${student.age} ዓመት` : ''}`}
                    />
                    <PaperLineField
                      label="የትምህርት ክፍል"
                      value={CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)]}
                    />
                    <PaperLineField
                      label="የትምህርት መርሐ ግብር"
                      value={
                        student.studyMode === 'distance'
                          ? 'የርቀት ትምህርት (Coming Soon)'
                          : 'መደበኛ ትምህርት (ቅዳሜ እና እሑድ)'
                      }
                    />
                  </div>

                  <div className="shrink-0 flex flex-col items-center justify-start">
                    <div className="w-28 aspect-[3/4] border-2 border-[#6B4620] p-1 bg-[#FBF4E2] shadow-inner">
                      <div className="w-full h-full border border-[#8B1E1E]/45 bg-[#F4E6C3]/60 overflow-hidden flex items-center justify-center">
                        {student.profile?.photoDataUrl ? (
                          <img
                            src={student.profile.photoDataUrl}
                            alt={student.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center px-2 text-[#6B4620]">
                            <UserIcon className="w-7 h-7 mx-auto mb-1 opacity-70" />
                            <span className="text-[10px] font-semibold block leading-tight">
                              ጉርድ ፎቶ
                              <br />
                              (3×4)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#8B1E1E] mt-1 tracking-wide">
                      ጉርድ ፎቶግራፍ 3×4
                    </span>
                  </div>
                </div>

                {/* Section 1: Personal Info */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፩. የግል መረጃ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-2.5">
                    <PaperLineField label="የአባሉ ስም" value={student.firstName || student.fullName} />
                    <PaperLineField label="የአባት ስም" value={student.fatherName} />
                    <PaperLineField label="የአያት ስም" value={student.grandfatherName} />
                    <PaperLineField label="የክርስትና ስም" value={student.baptismalName} />
                    <PaperLineField
                      label="ጾታ"
                      value={
                        student.gender === 'male'
                          ? 'ወንድ'
                          : student.gender === 'female'
                          ? 'ሴት'
                          : '—'
                      }
                    />
                    <PaperLineField
                      label="ዕድሜ"
                      value={typeof student.age === 'number' ? `${student.age} ዓመት` : '—'}
                    />
                    <PaperLineField
                      label="የትውልድ ዘመን (ኢ.ዘ.)"
                      value={
                        student.profile?.birthMonth ||
                        student.profile?.birthYear ||
                        student.profile?.birthDay
                          ? `${student.profile.birthDay || '—'} ${
                              student.profile.birthMonth || ''
                            } ${student.profile.birthYear || ''} ዓ.ም.`.trim()
                          : '—'
                      }
                    />
                  </div>
                </section>

                {/* Section 2: Address & Emergency Contact */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፪. የመኖሪያ አድራሻ እና የመገናኛ መረጃ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-2.5">
                    <PaperLineField label="ክፍለ ከተማ / ከተማ" value={student.profile?.subCity} />
                    <PaperLineField label="ወረዳ" value={student.profile?.woreda} />
                    <PaperLineField label="ልዩ የሰፈር መጠሪያ" value={student.profile?.neighborhood} />
                    {student.profile?.email && (
                      <PaperLineField label="ኢሜይል" value={student.profile.email} mono />
                    )}
                    <PaperLineField label="የአደጋ ጊዜ ተጠሪ ስም" value={student.profile?.emergencyName} />
                    <PaperLineField label="ዝምድና" value={student.profile?.emergencyRelation} />
                    <PaperLineField label="የተጠሪ ስልክ ቁጥር" value={student.profile?.emergencyPhone} mono />
                  </div>
                </section>

                {/* Section 3: Family Info */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፫. የቤተሰብ መረጃ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-2.5">
                    <PaperLineField label="የአባት ሙሉ ስም" value={student.profile?.fatherFullName} />
                    <PaperLineField label="የአባት ስልክ ቁጥር" value={student.profile?.fatherPhone} mono />
                    <PaperLineField label="የአባት የሥራ ሁኔታ" value={student.profile?.fatherOccupation} />
                    <PaperLineField label="የእናት ሙሉ ስም" value={student.profile?.motherFullName} />
                    <PaperLineField label="የእናት ስልክ ቁጥር" value={student.profile?.motherPhone} mono />
                    <PaperLineField label="የእናት የሥራ ሁኔታ" value={student.profile?.motherOccupation} />
                  </div>
                </section>

                {/* Section 4: Spiritual Info */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፬. መንፈሳዊ መረጃ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-2.5">
                    <PaperLineField label="የንስሐ አባት ሙሉ ስም" value={student.profile?.confessorName} />
                    <PaperLineField label="የንስሐ አባት ስልክ" value={student.profile?.confessorPhone} mono />
                    <PaperLineField label="የተጠመቁበት ቤተ ክርስቲያን" value={student.profile?.baptismChurchName} />
                    <PaperLineField label="መንፈሳዊ ማዕረግ" value={student.profile?.spiritualRank} />
                    <PaperLineField
                      label="የትምህርት ክፍል"
                      value={CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)]}
                    />
                    <PaperLineField
                      label="ቀደም ሲል የነበሩበት ሰ/ት/ቤት"
                      value={student.profile?.previousSundaySchool}
                    />
                    <div className="flex items-center gap-2 text-xs sm:text-[13px] sm:col-span-3">
                      <span className="text-[#4D3620] font-semibold">የዝውውር መሸኛ ደብዳቤ፦</span>
                      <span className="font-bold text-[#173A67]">
                        {student.profile?.hasTransferLetter ? '☑ አለው' : '☐ የለውም'}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Section 5: Education & Occupation */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፭. የትምህርት እና የሥራ ሁኔታ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                    <PaperLineField label="የዓለማዊ ትምህርት ደረጃ" value={student.profile?.educationLevel} />
                    <PaperLineField label="ትምህርት ቤት / ዩኒቨርሲቲ" value={student.profile?.schoolName} />
                    <PaperLineField label="የሥራ ሁኔታ" value={student.profile?.employmentStatus} />
                    <PaperLineField label="ልዩ ሙያ (ለአገልግሎት)" value={student.profile?.profession} />
                  </div>
                </section>

                {/* Section 6: Talents & Notes */}
                <section className="space-y-3 pb-5 border-b border-[#7A5328]/40">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex items-center gap-2">
                    <span>❖ ፮. ልዩ ተሰጥኦ እና ማስታወሻ</span>
                    <span className="flex-1 border-b border-[#8B1E1E]/25" />
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                    <PaperLineField label="ልዩ ተሰጥኦ" value={student.profile?.talents} />
                    <PaperLineField label="ተጨማሪ ማስታወሻ" value={student.notes} />
                  </div>
                </section>

                {/* Section 7: Oath & Official Seal */}
                <section className="border-2 border-[#8B1E1E]/40 bg-[#EBD6A8]/45 p-4 sm:p-5 space-y-4">
                  <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                    ❖ ፯. ቃለ መሐላ / ስምምነት፣ ፊርማ እና የጽሕፈት ቤት ማረጋገጫ
                  </h4>

                  <p className="text-xs sm:text-sm leading-relaxed text-[#23140A] flex items-start gap-2.5">
                    <span className="text-base leading-none text-[#8B1E1E] shrink-0 mt-0.5">
                      {student.profile?.oathAccepted ? '☑' : '☐'}
                    </span>
                    <span className="font-medium">
                      «ከላይ የተሞላው መረጃ ትክክለኛ መሆኑን እና የሰንበት ትምህርት ቤቱን ሕግና ደንብ አክብሬ ለመኖር ቃል
                      እገባለሁ።»
                    </span>
                  </p>

                  <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end border-t border-[#7A5328]/35">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[#4D3620] block">
                        የአባሉ ፊርማ (ሙሉ ስም)፦
                      </span>
                      <div className="border-b border-[#6B4620] pb-1 min-h-[28px] flex items-end">
                        <span className="font-serif italic text-base sm:text-lg font-bold text-[#173A67]">
                          {student.profile?.oathSignature || '— (ቀድሞ የተመዘገበ)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3">
                      <div className="text-right space-y-0.5">
                        <span className="text-[11px] font-bold text-[#4D3620] block">
                          የሰንበት ት/ቤቱ ማኅተም እና ማረጋገጫ
                        </span>
                        <span
                          className={`text-xs font-bold block ${
                            student.status === 'approved' ? 'text-emerald-800' : 'text-[#8B1E1E]'
                          }`}
                        >
                          {student.status === 'approved'
                            ? '✓ በአስተዳዳሪ የጸደቀ ማኅደር'
                            : student.status === 'reviewed'
                            ? 'በማረጋገጥ ሂደት ላይ'
                            : student.status === 'rejected'
                            ? '✕ ውድቅ የተደረገ'
                            : student.status === 'archived'
                            ? '◫ የተመረቀ / በማህደር የተቀመጠ'
                            : 'ማጽደቂያ የሚጠብቅ'}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Section 8: Integrated Student Profile Panels (Contributions, Class Subjects & Marks, Attendance) */}
                <section className="space-y-4 pt-2 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-bold text-[#8B1E1E] flex-1 flex items-center gap-2">
                      <span>❖ ፰. የትምህርት፣ የመዋጮ እና የተገኝነት ማጠቃለያ</span>
                      <span className="flex-1 border-b border-[#8B1E1E]/25" />
                    </h4>
                    <button
                      type="button"
                      onClick={() => setCommentModalOpen(true)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#8B1E1E] hover:bg-[#731818] text-white rounded inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>ለወላጅ አስተያየት ላክ / ታሪክ እይ</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Contribution Summary Card (Positive Sunday School Stewardship) */}
                    <div className="bg-[#FFFDF7] border border-[#C9973E]/60 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#DFCFAF] pb-2">
                        <h5 className="text-xs font-bold text-[#0B53A6] flex items-center gap-1.5">
                          <Coins className="w-4 h-4 text-[#8B1E1E]" />
                          <span>የመዋጮ እና በጎ አድራጎት ማጠቃለያ</span>
                        </h5>
                        {onQuickContribution && student.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onQuickContribution(student);
                            }}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 cursor-pointer"
                          >
                            + ፈጣን መዋጮ
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded p-2">
                          <p className="text-[10px] text-[#5C4E3D]">ጠቅላላ መዋጮ</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                            {contributionStats.totalEtb.toLocaleString()} ብር
                          </p>
                        </div>
                        <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded p-2">
                          <p className="text-[10px] text-[#5C4E3D]">ደረሰኞች</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-[#0B53A6] mt-0.5">
                            {contributionStats.count}
                          </p>
                        </div>
                        <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded p-2">
                          <p className="text-[10px] text-[#5C4E3D]">የመጨረሻ ቀን</p>
                          <p className="text-[11px] font-bold font-mono tabular-nums text-[#1F1915] mt-1">
                            {contributionStats.lastPaidDate}
                          </p>
                        </div>
                      </div>
                      {contributionStats.byCategory.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {contributionStats.byCategory.map((row) => (
                            <div
                              key={row.category}
                              className="flex items-center justify-between text-xs border-b border-dotted border-[#DFCFAF] py-1"
                            >
                              <span className="text-[#4D3620]">{row.label}</span>
                              <span className="font-mono font-semibold text-[#173A67] tabular-nums">
                                {row.amount.toLocaleString()} ብር
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Attendance Summary Card */}
                    <div className="bg-[#FFFDF7] border border-[#C9973E]/60 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#DFCFAF] pb-2">
                        <h5 className="text-xs font-bold text-[#0B53A6] flex items-center gap-1.5">
                          <CalendarCheck className="w-4 h-4 text-[#8B1E1E]" />
                          <span>የተገኝነት ማጠቃለያ</span>
                        </h5>
                        <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          {studentAttendanceSummary.total > 0
                            ? `${studentAttendanceSummary.pct}% ተገኝነት`
                            : 'ገና አልተመዘገበም'}
                        </span>
                      </div>
                      {studentAttendanceSummary.total === 0 ? (
                        <p className="text-xs text-[#5C4E3D] py-4 text-center">
                          ለዚህ ተማሪ ገና የተገኝነት መዝገብ አልተመዘገበም።
                        </p>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-2 text-center">
                            <div className="bg-emerald-50 border border-emerald-200 rounded p-2">
                              <p className="text-xs font-bold text-emerald-800" title="ተገኝቷል" aria-label="ተገኝቷል">✓</p>
                              <p className="text-sm font-bold font-mono text-emerald-700 tabular-nums">
                                {studentAttendanceSummary.present + studentAttendanceSummary.late}
                              </p>
                            </div>
                            <div className="bg-[#FDF2F2] border border-[#8B1E1E]/30 rounded p-2">
                              <p className="text-xs font-bold text-[#8B1E1E]" title="ቀርቷል" aria-label="ቀርቷል">✕</p>
                              <p className="text-sm font-bold font-mono text-[#8B1E1E] tabular-nums">
                                {studentAttendanceSummary.absent + studentAttendanceSummary.excused}
                              </p>
                            </div>
                          </div>
                          <div className="space-y-1">
                            {studentAttendanceSummary.recent.map((att) => (
                              <div
                                key={att.id}
                                className="flex items-center justify-between text-[11px] text-[#4D3620]"
                              >
                                <span className="truncate">{att.sessionTitle}</span>
                                <span className="text-[#5C4E3D] shrink-0 ml-2 font-bold">
                                  {formatIsoToEthiopianAm(att.sessionDate, { includeWeekday: true })} ·{' '}
                                  {att.status === 'present' || att.status === 'late' ? '✓' : '✕'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Assigned Class Subjects & Annual Marks Table */}
                  <div className="bg-[#FFFDF7] border border-[#C9973E]/60 rounded-lg overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
                      <h5 className="text-xs font-bold text-[#0B53A6] flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-[#8B1E1E]" />
                        <span>
                          የተመደቡበት ክፍል ትምህርቶች ({CLASS_LEVEL_LABELS[normalizeClassLevel(student.ageGroup)]}) — {classSubjects.length} ትምህርቶች
                        </span>
                      </h5>
                      {latestAnnualResult && (
                        <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          {latestAnnualResult.academicYear} · አማካይ፡{' '}
                          {latestAnnualResult.averageOutOf100}/100
                        </span>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF5E8] border-b border-[#DFCFAF] text-[11px] font-bold text-[#4D3620]">
                            <th className="py-2 px-3 w-10">#</th>
                            <th className="py-2 px-3">የትምህርቱ ስም</th>
                            <th className="py-2 px-3">ኮድ</th>
                            <th className="py-2 px-3 text-right">ከፍተኛ ነጥብ</th>
                            <th className="py-2 px-3 text-right">ያገኙት ውጤት</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DFCFAF]/70">
                          {classSubjects.map((subj, i) => {
                            const score = latestAnnualResult?.scores?.[subj.key];
                            return (
                              <tr key={subj.key}>
                                <td className="py-2 px-3 font-mono text-[#7D6C57]">{i + 1}</td>
                                <td className="py-2 px-3 font-semibold text-[#1F1915]">
                                  {subj.labelAm}
                                </td>
                                <td className="py-2 px-3 font-mono text-[#0B53A6]">
                                  {subj.code}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-[#5C4E3D]">
                                  {subj.maxScore}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-[#173A67]">
                                  {typeof score === 'number' ? `${score} / 100` : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Contribution Receipts History */}
                  <div className="bg-[#FFFDF7] border border-[#C9973E]/60 rounded-lg overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-center justify-between">
                      <h5 className="text-xs font-bold text-[#0B53A6]">
                        የመዋጮ ደረሰኞች ታሪክ ({studentContributions.length})
                      </h5>
                    </div>
                    {studentContributions.length === 0 ? (
                      <p className="text-xs text-[#5C4E3D] text-center py-4">
                        ለዚህ ተማሪ የተመዘገበ የመዋጮ ደረሰኝ ገና የለም።
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#FAF5E8] border-b border-[#DFCFAF] text-[11px] font-bold text-[#4D3620]">
                              <th className="py-2 px-3">ደረሰኝ ቁጥር</th>
                              <th className="py-2 px-3">ዓይነት እና ወር</th>
                              <th className="py-2 px-3 text-right">መጠን</th>
                              <th className="py-2 px-3">ቀን</th>
                              <th className="py-2 px-3 text-right">PDF</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#DFCFAF]/70">
                            {studentContributions.map((c) => (
                              <tr key={c.id}>
                                <td className="py-2 px-3 font-mono text-[#8B1E1E]">
                                  {c.receiptNumber}
                                </td>
                                <td className="py-2 px-3 text-[#1F1915]">
                                  {CONTRIB_CATEGORY_AM[c.category]} · {c.monthLabel}
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                                  {c.amountEtb.toLocaleString()} ብር
                                </td>
                                <td className="py-2 px-3 text-[#5C4E3D]">
                                  {formatIsoToEthiopianAm(c.paidDate)}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    disabled={downloadingReceiptId === c.id}
                                    onClick={async () => {
                                      setDownloadingReceiptId(c.id);
                                      try {
                                        await downloadContributionReceiptPdf(c);
                                      } catch (err) {
                                        onError(
                                          formatFirestoreUserError(err, 'ደረሰኙን ማውረድ አልተቻለም።')
                                        );
                                      } finally {
                                        setDownloadingReceiptId(null);
                                      }
                                    }}
                                    className="px-2 py-1 text-[11px] font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] cursor-pointer disabled:opacity-60"
                                  >
                                    {downloadingReceiptId === c.id ? '...' : 'PDF'}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        </HaregFrame>
      </div>
      {commentModalOpen && (
        <ParentCommentModal
          studentUid={student.id}
          studentName={student.fullName}
          classLevel={normalizeClassLevel(student.ageGroup)}
          senderRole="admin"
          senderUid={adminUid}
          senderName={adminName}
          staffEmails={adminEmail ? [adminEmail] : []}
          onClose={() => setCommentModalOpen(false)}
          onNotice={onNotice}
          onError={onError}
        />
      )}
    </div>
  );
}
