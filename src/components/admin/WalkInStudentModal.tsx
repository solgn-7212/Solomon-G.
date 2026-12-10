import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS } from '../../data/educationCurriculum';
import { adminCreateWalkInStudent } from '../../services/firestoreService';
import { AgeGroup, StudentAccount, StudentGender, StudentStudyMode } from '../../types';
import { downloadRegistrationSlipPdf } from '../../utils/pdfGenerator';
import {
  compressPortraitPhotoTo3x4,
  formatFirestoreUserError,
  suggestClassLevelFromAge,
} from '../../utils/validation';

interface WalkInStudentModalProps {
  onClose: () => void;
  onCreated: (student: StudentAccount) => void;
}

export function WalkInStudentModal({ onClose, onCreated }: WalkInStudentModalProps) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [grandfatherName, setGrandfatherName] = useState('');
  const [baptismalName, setBaptismalName] = useState('');
  const [gender, setGender] = useState<StudentGender | ''>('');
  const [age, setAge] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('kedamay');
  const [ageGroupManual, setAgeGroupManual] = useState(false);
  const [studyMode, setStudyMode] = useState<StudentStudyMode>('regular');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const [subCity, setSubCity] = useState('');
  const [woreda, setWoreda] = useState('');
  const [confessorName, setConfessorName] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdStudent, setCreatedStudent] = useState<StudentAccount | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg(null);

    if (phone.replace(/\D/g, '').length < 9) {
      setErrorMsg('እባክዎ ትክክለኛ የስልክ ቁጥር (ቢያንስ 9 አኃዞች) ያስገቡ።');
      return;
    }
    if (password.trim().length < 4) {
      setErrorMsg('ጊዜያዊ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    if (
      firstName.trim().length < 2 ||
      fatherName.trim().length < 2 ||
      grandfatherName.trim().length < 2
    ) {
      setErrorMsg('እባክዎ ስም፣ የአባት ስም እና የአያት ስም (ቢያንስ ፪ ፊደላት) በሙሉ ያስገቡ።');
      return;
    }
    if (baptismalName.trim().length < 2) {
      setErrorMsg('እባክዎ የክርስትና ስም (ቢያንስ ፪ ፊደላት) ያስገቡ።');
      return;
    }
    if (!gender) {
      setErrorMsg('እባክዎ ጾታ ይምረጡ።');
      return;
    }

    const parsedAge = Math.trunc(Number(age));
    if (!Number.isFinite(parsedAge) || parsedAge < 4 || parsedAge > 120) {
      setErrorMsg('እባክዎ ትክክለኛ ዕድሜ (4–120) ያስገቡ።');
      return;
    }

    const fullSignature = `${firstName.trim()} ${fatherName.trim()} ${grandfatherName.trim()}`.trim();

    setSaving(true);
    try {
      const created = await adminCreateWalkInStudent({
        phone: phone.trim(),
        password: password.trim(),
        firstName: firstName.trim(),
        fatherName: fatherName.trim(),
        grandfatherName: grandfatherName.trim(),
        baptismalName: baptismalName.trim(),
        gender,
        age: parsedAge,
        ageGroup,
        studyMode,
        department: 'general',
        notes: notes.trim() || 'በአካል (Walk-in) በአስተዳዳሪ የተመዘገበ',
        profile: {
          photoDataUrl,
          email: '',
          subCity: subCity.trim(),
          woreda: woreda.trim(),
          confessorName: confessorName.trim(),
          emergencyName: emergencyName.trim(),
          emergencyPhone: emergencyPhone.trim(),
          oathAccepted: true,
          oathSignature: fullSignature,
        },
      });
      setCreatedStudent(created);
      onCreated(created);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'ተማሪውን መመዝገብ አልተቻለም።'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#140C06]/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#FFFDF7] border-2 border-[#C9973E] rounded-xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#24180F] px-5 py-3.5 flex items-center justify-between gap-3 border-b border-[#8D6127]">
          <div className="flex items-center gap-2.5 text-[#F6E9CB]">
            <UserPlus className="w-4 h-4 text-[#C9973E]" />
            <h3 className="text-sm sm:text-base font-bold">
              ❖ በአካል የመጣ ተማሪ ፈጣን ምዝገባ (Walk-in) ❖
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#F6E9CB] text-[#23140A] hover:bg-[#EBD6A8] cursor-pointer"
            aria-label="ዝጋ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {createdStudent ? (
          <div className="p-6 space-y-5">
            <div className="border border-emerald-400/70 bg-emerald-50/90 rounded-lg p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-emerald-900">
                  ተማሪው በቀጥታ ጸድቆ ተመዝግቧል!
                </p>
                <p className="text-xs text-[#3D3329]">
                  <strong>{createdStudent.fullName}</strong> ({createdStudent.phone}) —{' '}
                  {CLASS_LEVEL_LABELS[createdStudent.ageGroup]}
                  {createdStudent.studyMode === 'distance'
                    ? ' · የርቀት (Coming Soon)'
                    : ' · መደበኛ (ቅዳሜና እሑድ)'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => void downloadRegistrationSlipPdf(createdStudent)}
                className="px-4 py-2 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>የምዝገባ ደረሰኝ (PDF) አውርድ</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-semibold border border-[#D4C29E] bg-[#FBF4E2] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
              >
                ጨርስ
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto"
          >
            <p className="text-xs text-[#5C4E3D] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md px-3.5 py-2.5">
              በአካል የመጣን ተማሪ ሲመዘግቡ መለያው ወዲያውኑ «የጸደቀ (Approved)» ሆኖ ከተማሪዎች መዝገብ ጋር
              ይገናኛል።
            </p>

            {errorMsg && (
              <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs p-3">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div className="shrink-0 flex flex-col items-center gap-1.5 mx-auto sm:mx-0">
                <div className="w-20 aspect-[3/4] rounded border-2 border-dashed border-[#C9973E] bg-[#FBF4E2] overflow-hidden flex items-center justify-center">
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="ጉርድ ፎቶ"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-5 h-5 text-[#8B7A63]" />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <label className="px-2 py-0.5 text-[11px] font-bold border border-[#C9973E] rounded bg-[#FFFDF7] text-[#0B53A6] cursor-pointer">
                    {photoBusy ? '...' : photoDataUrl ? 'ቀይር' : 'ፎቶ'}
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
                      className="p-0.5 text-[#8B1E1E] border border-[#8B1E1E]/30 rounded bg-[#FDF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    ስልክ ቁጥር *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    ጊዜያዊ የይለፍ ቃል (ቢያንስ 4) *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="ለምሳሌ 1234"
                      className="w-full px-3 py-2 pr-9 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D6C57] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">ስም *</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">የአባት ስም *</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">የአያት ስም *</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={grandfatherName}
                  onChange={(e) => setGrandfatherName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የክርስትና ስም *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={baptismalName}
                  onChange={(e) => setBaptismalName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">ጾታ *</label>
                <select
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value as StudentGender)}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                >
                  <option value="">ይምረጡ...</option>
                  <option value="male">ወንድ</option>
                  <option value="female">ሴት</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">ዕድሜ *</label>
                <input
                  type="number"
                  required
                  min={4}
                  max={120}
                  value={age}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAge(val);
                    const parsed = Math.trunc(Number(val));
                    if (!ageGroupManual && Number.isFinite(parsed) && parsed >= 4 && parsed <= 120) {
                      setAgeGroup(suggestClassLevelFromAge(parsed));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  የትምህርት ክፍል *
                </label>
                <select
                  value={ageGroup}
                  onChange={(e) => {
                    setAgeGroupManual(true);
                    setAgeGroup(e.target.value as AgeGroup);
                  }}
                  className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                >
                  <option value="kedamay">{CLASS_LEVEL_LABELS.kedamay}</option>
                  <option value="kaelay">{CLASS_LEVEL_LABELS.kaelay}</option>
                  <option value="salsay">{CLASS_LEVEL_LABELS.salsay}</option>
                  <option value="rabay">{CLASS_LEVEL_LABELS.rabay}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">
                የትምህርት መርሐ ግብር *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setStudyMode('regular')}
                  className={`px-3 py-2 text-left text-xs rounded-md border cursor-pointer transition-colors ${
                    studyMode === 'regular'
                      ? 'bg-[#FBF4E2] border-[#0B53A6] text-[#0B53A6] font-bold'
                      : 'bg-[#FFFDF7] border-[#D4C29E] text-[#3D3329]'
                  }`}
                >
                  መደበኛ (ቅዳሜ እና እሑድ)
                </button>
                <div className="px-3 py-2 text-xs rounded-md border border-dashed border-[#D4C29E] bg-[#F5EFE0]/70 text-[#7D6C57] flex items-center justify-between gap-1">
                  <span>የርቀት ትምህርት</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900">
                    Coming Soon
                  </span>
                </div>
                <div className="px-3 py-2 text-xs rounded-md border border-dashed border-[#D4C29E] bg-[#F5EFE0]/70 text-[#7D6C57] flex items-center justify-between gap-1">
                  <span>የኦንላይን ትምህርት</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={100}
                value={subCity}
                onChange={(e) => setSubCity(e.target.value)}
                placeholder="ክፍለ ከተማ / ከተማ"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={woreda}
                onChange={(e) => setWoreda(e.target.value)}
                placeholder="ወረዳ"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={120}
                value={confessorName}
                onChange={(e) => setConfessorName(e.target.value)}
                placeholder="የንስሐ አባት ስም"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="text"
                maxLength={120}
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                placeholder="የአደጋ ጊዜ ተጠሪ ስም"
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
              <input
                type="tel"
                maxLength={30}
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="የተጠሪ ስልክ"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
            </div>

            <input
              type="text"
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ተጨማሪ ማስታወሻ (አማራጭ)"
              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
            />

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#DFCFAF]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium border border-[#D4C29E] bg-[#FBF4E2] text-[#3D3329] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
              >
                ሰርዝ
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs sm:text-sm font-bold bg-emerald-700 text-white rounded-md hover:bg-emerald-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{saving ? 'በመመዝገብ ላይ...' : 'መዝግብ እና አጽድቅ'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
