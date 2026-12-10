import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { updateStudentOwnProfile } from '../../services/firestoreService';
import {
  StudentAccount,
  StudentRegistrationProfile,
  StudentSession,
} from '../../types';
import { downloadRegistrationSlipPdf } from '../../utils/pdfGenerator';
import { compressPortraitPhotoTo3x4, formatFirestoreUserError } from '../../utils/validation';

interface StudentProfilePanelProps {
  studentAccount: StudentAccount | null;
  studentSession: StudentSession;
  onProfileUpdated?: (updated: StudentAccount) => void;
}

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

export function StudentProfilePanel({
  studentAccount,
  studentSession,
  onProfileUpdated,
}: StudentProfilePanelProps) {
  const [subView, setSubView] = useState<'profile' | 'password'>('profile');

  // Editable Profile State
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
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

  const [educationLevel, setEducationLevel] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [profession, setProfession] = useState('');
  const [talents, setTalents] = useState('');
  const [notes, setNotes] = useState('');

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [saving, setSaving] = useState(false);
  const [downloadingSlip, setDownloadingSlip] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!studentAccount) return;
    const p = studentAccount.profile;
    setPhotoDataUrl(p?.photoDataUrl || '');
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
    setEducationLevel(p?.educationLevel || '');
    setSchoolName(p?.schoolName || '');
    setEmploymentStatus(p?.employmentStatus || '');
    setProfession(p?.profession || '');
    setTalents(p?.talents || '');
    setNotes(studentAccount.notes || '');
  }, [studentAccount]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setPhotoBusy(true);
    try {
      const compressed = await compressPortraitPhotoTo3x4(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ፎቶውን ማስገባት አልተቻለም።'));
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const buildMergedProfile = (): StudentRegistrationProfile => {
    const prev = studentAccount?.profile;
    return {
      birthDay: prev?.birthDay || 0,
      birthMonth: prev?.birthMonth || '',
      birthYear: prev?.birthYear || 0,
      photoDataUrl,
      email: prev?.email || '',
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
      spiritualRank: spiritualRank.trim(),
      previousSundaySchool: prev?.previousSundaySchool || '',
      hasTransferLetter: Boolean(prev?.hasTransferLetter),
      educationLevel: educationLevel.trim(),
      schoolName: schoolName.trim(),
      employmentStatus: employmentStatus.trim(),
      profession: profession.trim(),
      talents: talents.trim(),
      oathAccepted: prev?.oathAccepted ?? true,
      oathSignature:
        prev?.oathSignature || studentAccount?.fullName || studentSession.fullName,
    };
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentAccount || saving) return;
    setErrorMsg(null);
    setNotice(null);
    setSaving(true);
    try {
      const updated = await updateStudentOwnProfile(studentAccount.id, {
        notes: notes.trim(),
        profile: buildMergedProfile(),
      });
      onProfileUpdated?.(updated);
      setNotice('የግል መረጃዎ በተሳካ ሁኔታ ተዘምኗል።');
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'መረጃውን ማስቀመጥ አልተቻለም።'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentAccount || saving) return;
    setErrorMsg(null);
    setNotice(null);

    if (!currentPassword.trim()) {
      setErrorMsg('እባክዎ የአሁኑን የይለፍ ቃል ያስገቡ።');
      return;
    }
    if (newPassword.trim().length < 4) {
      setErrorMsg('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    if (newPassword.trim() !== confirmNewPassword.trim()) {
      setErrorMsg('አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም።');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateStudentOwnProfile(studentAccount.id, {
        notes: studentAccount.notes || '',
        profile: buildMergedProfile(),
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      });
      onProfileUpdated?.(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setNotice('የይለፍ ቃልዎ በተሳካ ሁኔታ ተቀይሯል!');
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'የይለፍ ቃል መቀየር አልተቻለም።'));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadSlip = async () => {
    if (!studentAccount || downloadingSlip) return;
    setDownloadingSlip(true);
    setErrorMsg(null);
    try {
      await downloadRegistrationSlipPdf(studentAccount);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ደረሰኙን ማውረድ አልተቻለም።'));
    } finally {
      setDownloadingSlip(false);
    }
  };

  const classLabel = CLASS_LEVEL_LABELS[normalizeClassLevel(studentSession.ageGroup)];

  return (
    <div className="space-y-5">
      {/* Top Official Identity & Slip Card */}
      <div className="bg-[#FBF4E2]/90 border border-[#DFCFAF] rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-16 aspect-[3/4] rounded-md border-2 border-[#C9973E] bg-[#FFFDF7] overflow-hidden shrink-0 flex items-center justify-center">
            {photoDataUrl ? (
              <img
                src={photoDataUrl}
                alt={studentSession.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserCheck className="w-6 h-6 text-[#8B7A63]" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ የተማሪ የግል ማኅደር እና መለያ ❖
            </p>
            <h3 className="text-lg font-bold text-[#0B53A6]">
              {studentSession.fullName}
            </h3>
            <p className="text-xs text-[#4A3E31] font-mono tabular-nums">
              የክርስትና ስም፡ {studentSession.baptismalName || '—'} · ስልክ፡ {studentSession.phone} ·{' '}
              {classLabel}
            </p>
            <p className="text-[11px] text-[#6B5A45] inline-flex items-center gap-1">
              <Lock className="w-3 h-3 text-[#8B1E1E]" />
              <span>ሙሉ ስም፣ የክርስትና ስም፣ ስልክ እና የትምህርት ክፍል በአስተዳዳሪ ብቻ ይቀየራሉ።</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!studentAccount || downloadingSlip}
            onClick={handleDownloadSlip}
            className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingSlip ? 'በማዘጋጀት ላይ...' : 'የምዝገባ ደረሰኝ (PDF)'}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg">
        <button
          type="button"
          onClick={() => {
            setSubView('profile');
            setNotice(null);
            setErrorMsg(null);
          }}
          className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            subView === 'profile'
              ? 'bg-[#0B53A6] text-white'
              : 'text-[#4A3E31] hover:text-[#1F1915]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>የግል እና የአድራሻ መረጃ</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSubView('password');
            setNotice(null);
            setErrorMsg(null);
          }}
          className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            subView === 'password'
              ? 'bg-[#8B1E1E] text-white'
              : 'text-[#4A3E31] hover:text-[#1F1915]'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>የይለፍ ቃል ቀይር</span>
        </button>
      </div>

      {notice && (
        <div className="border border-emerald-400/70 bg-emerald-50/90 text-emerald-900 rounded-md text-xs sm:text-sm p-3.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs sm:text-sm p-3.5">
          {errorMsg}
        </div>
      )}

      {!studentAccount ? (
        <div className="border border-[#DFCFAF] rounded-lg p-6 text-center text-sm text-[#5C4E3D] bg-[#FFFDF7]">
          የተማሪው ሙሉ ማኅደር ከዳታቤዝ በመጫን ላይ ነው...
        </div>
      ) : subView === 'profile' ? (
        <form
          onSubmit={handleSaveProfile}
          className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] p-5 space-y-6"
        >
          {/* Photo + Contact Email */}
          <div className="flex flex-col sm:flex-row gap-5 items-start pb-5 border-b border-[#DFCFAF]">
            <div className="shrink-0 flex flex-col items-center gap-1.5">
              <div className="w-24 aspect-[3/4] rounded-md border-2 border-dashed border-[#C9973E] bg-[#FBF4E2]/80 overflow-hidden flex items-center justify-center">
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt="ጉርድ ፎቶ"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-2 text-[#6B5A45]">
                    <Camera className="w-5 h-5 mx-auto mb-1 opacity-70" />
                    <span className="text-[10px] font-semibold">3×4 ፎቶ</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <label className="px-2.5 py-1 text-[11px] font-bold bg-[#FFFDF7] border border-[#C9973E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer">
                  {photoBusy ? 'በመጫን...' : photoDataUrl ? 'ቀይር' : 'ፎቶ አስገባ'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoUpload}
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

            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ክፍለ ከተማ / ከተማ
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={subCity}
                  onChange={(e) => setSubCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ወረዳ
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={woreda}
                  onChange={(e) => setWoreda(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ልዩ የሰፈር መጠሪያ
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="space-y-3 pb-5 border-b border-[#DFCFAF]">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ የአደጋ ጊዜ ተጠሪ መረጃ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የተጠሪ ስም
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ዝምድና
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={emergencyRelation}
                  onChange={(e) => setEmergencyRelation(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የተጠሪ ስልክ ቁጥር
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Family Info */}
          <div className="space-y-3 pb-5 border-b border-[#DFCFAF]">
            <p className="text-xs font-bold text-[#8B1E1E]">❖ የወላጅ / ቤተሰብ መረጃ</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={120}
                value={fatherFullName}
                onChange={(e) => setFatherFullName(e.target.value)}
                placeholder="የአባት ሙሉ ስም"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="tel"
                maxLength={30}
                value={fatherPhone}
                onChange={(e) => setFatherPhone(e.target.value)}
                placeholder="የአባት ስልክ"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={fatherOccupation}
                onChange={(e) => setFatherOccupation(e.target.value)}
                placeholder="የአባት የሥራ ሁኔታ"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={120}
                value={motherFullName}
                onChange={(e) => setMotherFullName(e.target.value)}
                placeholder="የእናት ሙሉ ስም"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="tel"
                maxLength={30}
                value={motherPhone}
                onChange={(e) => setMotherPhone(e.target.value)}
                placeholder="የእናት ስልክ"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={motherOccupation}
                onChange={(e) => setMotherOccupation(e.target.value)}
                placeholder="የእናት የሥራ ሁኔታ"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
            </div>
          </div>

          {/* Spiritual & Education */}
          <div className="space-y-3 pb-5 border-b border-[#DFCFAF]">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ መንፈሳዊ፣ የትምህርት እና የሥራ መረጃ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የንስሐ አባት ስም
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={confessorName}
                  onChange={(e) => setConfessorName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የንስሐ አባት ስልክ ቁጥር
                </label>
                <input
                  type="tel"
                  maxLength={30}
                  value={confessorPhone}
                  onChange={(e) => setConfessorPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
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
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  መንፈሳዊ ማዕረግ
                </label>
                <select
                  value={spiritualRank}
                  onChange={(e) => setSpiritualRank(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                >
                  <option value="">ይምረጡ...</option>
                  {SPIRITUAL_RANK_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የትምህርት ደረጃ
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ትምህርት ቤት / ኮሌጅ
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የሥራ ሁኔታ
                </label>
                <select
                  value={employmentStatus}
                  onChange={(e) => setEmploymentStatus(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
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
                  ልዩ ሙያ
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ልዩ ተሰጥኦ (በገና፣ ቅኔ፣ ሥዕል...)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={talents}
                  onChange={(e) => setTalents(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ተጨማሪ ማስታወሻ
                </label>
                <input
                  type="text"
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'በማስቀመጥ ላይ...' : 'ለውጦችን አስቀምጥ'}</span>
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleChangePassword}
          className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] p-5 sm:p-6 max-w-lg space-y-4"
        >
          <div className="space-y-1">
            <h4 className="text-base font-bold text-[#8B1E1E]">
              ❖ የመግቢያ የይለፍ ቃል (Password) መቀየሪያ
            </h4>
            <p className="text-xs text-[#5C4E3D]">
              ደህንነትዎን ለመጠበቅ መጀመሪያ የአሁኑን የይለፍ ቃልዎን ያረጋግጡ፣ ከዚያ አዲሱን ያስገቡ።
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">
              የአሁኑ የይለፍ ቃል *
            </label>
            <div className="relative">
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="የአሁኑን የይለፍ ቃል ያስገቡ"
                className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                aria-label={showPasswords ? 'ደብቅ' : 'አሳይ'}
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">
              አዲስ የይለፍ ቃል (ቢያንስ 4 ፊደል/ቁጥር) *
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="አዲሱን የይለፍ ቃል ያስገቡ"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">
              አዲሱን የይለፍ ቃል በድጋሚ ያረጋግጡ *
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={4}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="አዲሱን የይለፍ ቃል ደግመው ይጻፉ"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 text-sm font-bold bg-[#8B1E1E] text-white rounded-md hover:bg-[#6E1717] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{saving ? 'በመቀየር ላይ...' : 'የይለፍ ቃሉን ቀይር'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
