import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  UserPlus,
  X,
} from 'lucide-react';
import {
  getSubjectLabel,
  OFFICIAL_CLASS_CURRICULA,
  SUBJECT_SUGGESTIONS,
  useClassCurricula,
} from '../../data/educationCurriculum';
import { adminCreateWalkInTeacher } from '../../services/firestoreService';
import {
  AnnualSubjectKey,
  ClassLevelKey,
  TeacherAccount,
  TeacherGender,
} from '../../types';
import { formatFirestoreUserError } from '../../utils/validation';

interface WalkInTeacherModalProps {
  onClose: () => void;
  onCreated: (teacher: TeacherAccount) => void;
}

const OFFICIAL_SUBJECT_KEYS: AnnualSubjectKey[] = [
  'doctrine',
  'bible_study',
  'church_history',
  'geez',
  'matthew_andemta',
  'ethiopian_church_history',
  'world_church_history',
  'mysteries',
  'john_andemta_1',
  'john_andemta_2',
];

export function WalkInTeacherModal({ onClose, onCreated }: WalkInTeacherModalProps) {
  const curricula = useClassCurricula();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [grandfatherName, setGrandfatherName] = useState('');
  const [baptismalName, setBaptismalName] = useState('');
  const [gender, setGender] = useState<TeacherGender>('male');
  const [age, setAge] = useState('25');

  const [educationLevel, setEducationLevel] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState('1');
  const [previousServiceChurch, setPreviousServiceChurch] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [assignedClasses, setAssignedClasses] = useState<ClassLevelKey[]>(['kedamay']);
  const [assignedSubjects, setAssignedSubjects] = useState<AnnualSubjectKey[]>(['doctrine']);
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTeacher, setCreatedTeacher] = useState<TeacherAccount | null>(null);

  const toggleClass = (cls: ClassLevelKey) => {
    setAssignedClasses((prev) => {
      if (prev.includes(cls)) {
        return prev.length > 1 ? prev.filter((c) => c !== cls) : prev;
      }
      return [...prev, cls];
    });
  };

  const toggleSubject = (subj: AnnualSubjectKey) => {
    setAssignedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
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
      setErrorMsg('ጊዜያዊ የይለፍ ቃል (PIN) ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    if (firstName.trim().length < 1 || fatherName.trim().length < 1) {
      setErrorMsg('እባክዎ ስም እና የአባት ስም ያስገቡ።');
      return;
    }
    if (specialization.trim().length < 2) {
      setErrorMsg('እባክዎ የመምህሩን የትምህርት ወይም የአገልግሎት መስክ ይግለጹ።');
      return;
    }

    const parsedAge = Math.trunc(Number(age));
    if (!Number.isFinite(parsedAge) || parsedAge < 15 || parsedAge > 100) {
      setErrorMsg('እባክዎ ትክክለኛ ዕድሜ (15–100) ያስገቡ።');
      return;
    }

    setSaving(true);
    try {
      const created = await adminCreateWalkInTeacher({
        phone: phone.trim(),
        password: password.trim(),
        firstName: firstName.trim(),
        fatherName: fatherName.trim(),
        grandfatherName: grandfatherName.trim(),
        baptismalName: baptismalName.trim(),
        gender,
        age: parsedAge,
        educationLevel: educationLevel.trim(),
        specialization: specialization.trim(),
        experienceYears: Math.max(0, Math.trunc(Number(experienceYears) || 0)),
        previousServiceChurch: previousServiceChurch.trim(),
        email: email.trim(),
        address: address.trim(),
        assignedClasses,
        assignedSubjects,
        notes: notes.trim() || 'በዋና አስተዳዳሪ በቀጥታ የተመዘገበ መምህር',
      });
      setCreatedTeacher(created);
      onCreated(created);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'መምህሩን መመዝገብ አልተቻለም።'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#FFFDF8] border border-[#DFCFAF] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-[#FAF7F0] border-b border-[#DFCFAF] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-[#8B1E1E]" />
            <div>
              <h3 className="text-base font-bold text-[#143A6B]">
                አዲስ መምህር በስልክ ቁጥር ቀጥታ ምዝገባ
              </h3>
              <p className="text-[11px] text-[#5C4E3D]">
                በአስተዳዳሪ የተመዘገበ መምህር ወዲያውኑ ጸድቆ በ/#/teacher በስልክ ቁጥሩ መግባት ይችላል።
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5C4E3D] hover:bg-[#EDE2CB] cursor-pointer"
            aria-label="ዝጋ"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {createdTeacher ? (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>መምህር {createdTeacher.fullName} በተሳካ ሁኔታ ተመዝግበዋል!</span>
                </div>
                <p className="text-xs text-emerald-900">
                  መምህሩ ወደ <strong>/#/teacher</strong> ገብተው በስልክ ቁጥራቸው{' '}
                  <strong className="font-mono">{createdTeacher.phone}</strong> እና በሰጡዋቸው
                  ጊዜያዊ PIN መጠቀም ይችላሉ።
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreatedTeacher(null);
                    setPhone('');
                    setPassword('');
                    setFirstName('');
                    setFatherName('');
                    setGrandfatherName('');
                    setBaptismalName('');
                    setSpecialization('');
                    setNotes('');
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#143A6B] hover:bg-[#FAF7F0] cursor-pointer"
                >
                  ሌላ መምህር ጨምር
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] cursor-pointer"
                >
                  ዝጋ
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-lg">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl p-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#143A6B] mb-1">
                    የመምህሩ ስልክ ቁጥር *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0911223344"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#143A6B] mb-1">
                    ጊዜያዊ የይለፍ ቃል (PIN) *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="ቢያንስ 4 ቁጥር/ፊደል"
                      className="w-full px-3 py-2 pr-9 text-sm bg-white border border-[#D4C29E] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[#5C4E3D] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">ስም *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">የአባት ስም *</label>
                  <input
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">የአያት ስም</label>
                  <input
                    type="text"
                    value={grandfatherName}
                    onChange={(e) => setGrandfatherName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">የክርስትና ስም</label>
                  <input
                    type="text"
                    value={baptismalName}
                    onChange={(e) => setBaptismalName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">ጾታ *</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as TeacherGender)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  >
                    <option value="male">ወንድ</option>
                    <option value="female">ሴት</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">ዕድሜ *</label>
                  <input
                    type="number"
                    min={15}
                    max={100}
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    የትምህርት / የአገልግሎት መስክ *
                  </label>
                  <input
                    type="text"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="ለምሳሌ፡ የነገረ መለኮት እና የመጽሐፍ ቅዱስ መምህር"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    የትምህርት ደረጃ (አማራጭ)
                  </label>
                  <input
                    type="text"
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    placeholder="ለምሳሌ፡ ዲግሪ / ዲፕሎማ"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    የአገልግሎት ልምድ (ዓመት)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    ቀድሞ ያገለገሉበት ደብር
                  </label>
                  <input
                    type="text"
                    value={previousServiceChurch}
                    onChange={(e) => setPreviousServiceChurch(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">አድራሻ</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#143A6B]">
                  የሚያስተምሩባቸው ክፍሎች (ቢያንስ 1 ይምረጡ) *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {OFFICIAL_CLASS_CURRICULA.map((cls) => {
                    const selected = assignedClasses.includes(cls.key);
                    return (
                      <button
                        key={cls.key}
                        type="button"
                        onClick={() => toggleClass(cls.key)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          selected
                            ? 'bg-[#143A6B] text-white border-[#143A6B]'
                            : 'bg-white text-[#3D3329] border-[#DFCFAF]'
                        }`}
                      >
                        {cls.code} · {cls.labelAm}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#143A6B]">
                  የሚያስተምሯቸው ትምህርቶች
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {((): AnnualSubjectKey[] => {
                    const fromCurricula = Array.from(
                      new Set(curricula.flatMap((c) => c.subjects.map((s) => s.key)))
                    );
                    const base =
                      fromCurricula.length > 0
                        ? fromCurricula
                        : SUBJECT_SUGGESTIONS.map((s) => s.key);
                    return Array.from(new Set([...base, ...assignedSubjects]));
                  })().map((subjKey) => {
                    const selected = assignedSubjects.includes(subjKey);
                    return (
                      <button
                        key={subjKey}
                        type="button"
                        onClick={() => toggleSubject(subjKey)}
                        className={`px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                          selected
                            ? 'bg-[#8B1E1E] text-white border-[#8B1E1E]'
                            : 'bg-white text-[#4A3E31] border-[#DFCFAF]'
                        }`}
                      >
                        {getSubjectLabel(subjKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    ኢሜይል (አማራጭ)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">ማስታወሻ</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ተጨማሪ ማብራሪያ..."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DFCFAF]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer"
                >
                  ተወው
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#731818] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'በመመዝገብ ላይ...' : 'መምህሩን መዝግብና አጽድቅ'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
