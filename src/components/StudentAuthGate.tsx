import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Phone,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { UI_COPY } from '../data/translations';
import {
  checkRegistrationTransactionIdAvailable,
  loginStudentWithCredentials,
  registerStudentAccount,
  resubmitRejectedStudentAccount,
  toStudentSession,
  verifyRegistrationAccessCode,
} from '../services/firestoreService';
import {
  AgeGroup,
  PaymentSubmissionChannel,
  RegistrationPaymentConfig,
  StudentAccount,
  StudentGender,
  StudentRegistrationProfile,
  StudentSession,
  StudentStudyMode,
} from '../types';
import { downloadRegistrationSlipPdf } from '../utils/pdfGenerator';
import {
  compressPortraitPhotoTo3x4,
  evaluateStudentClassEligibility,
  formatFirestoreUserError,
  suggestClassLevelFromAge,
  validateAndNormalizeUsername,
} from '../utils/validation';
import { BranaBookFrame, EthiopianCrossMark } from './ManuscriptOrnaments';
import { PinResetRequestBox } from './PinResetRequestBox';

const DRAFT_STORAGE_KEY = 'dtkm_student_reg_draft_v3';

type AuthMode = 'login' | 'register';

const CLASS_CHOICES: { id: AgeGroup; label: string; hint: string }[] = [
  { id: 'kedamay', label: 'ቀዳማይ ክፍል', hint: '≤11 ዓመት' },
  { id: 'kaelay', label: 'ካዕላይ ክፍል', hint: '12–16 ዓመት' },
  { id: 'salsay', label: 'ሳልሣይ ክፍል', hint: '17–22 ዓመት' },
  { id: 'rabay', label: 'ራብዓይ ክፍል', hint: '23+ ዓመት' },
];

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

function splitFullNameParts(raw: string): {
  firstName: string;
  fatherName: string;
  grandfatherName: string;
  fullName: string;
} {
  const words = raw.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const firstName = (words[0] || '').slice(0, 40);
  const fatherName = (words[1] || '').slice(0, 40);
  const grandfatherName = words.slice(2).join(' ').slice(0, 40);
  const fullName = [firstName, fatherName, grandfatherName].filter(Boolean).join(' ').slice(0, 120);
  return { firstName, fatherName, grandfatherName, fullName };
}

const REG_PAYMENT_CHANNELS: { id: PaymentSubmissionChannel; labelAm: string }[] = [
  { id: 'cbe_bank', labelAm: 'የኢትዮጵያ ንግድ ባንክ (CBE)' },
  { id: 'telebirr', labelAm: 'ቴሌብር (Telebirr)' },
  { id: 'cbe_birr', labelAm: 'CBE Birr' },
  { id: 'abyssinia_bank', labelAm: 'አቢሲኒያ ባንክ / ሌላ ባንክ' },
  { id: 'other', labelAm: 'ሌላ የክፍያ መንገድ' },
];

interface StudentAuthGateProps {
  initialMode?: AuthMode;
  onAuthenticated: (
    session: StudentSession,
    options?: { rememberDevice?: boolean }
  ) => void;
  onClose?: () => void;
  titleOverride?: string;
  embedded?: boolean;
  registrationPaymentConfig?: RegistrationPaymentConfig | null;
  externalPendingAccount?: StudentAccount | null;
  onPendingAccountRegistered?: (account: StudentAccount) => void;
  onClearPendingAccount?: () => void;
}

export function StudentAuthGate({
  initialMode = 'login',
  onAuthenticated,
  onClose,
  titleOverride,
  embedded = false,
  registrationPaymentConfig = null,
  externalPendingAccount = null,
  onPendingAccountRegistered,
  onClearPendingAccount,
}: StudentAuthGateProps) {
  const t = UI_COPY.am;
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  // Fast Core Inputs
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [regMethod, setRegMethod] = useState<'payment_tx' | 'access_code'>('payment_tx');
  const [txIdInput, setTxIdInput] = useState('');
  const [regPaymentChannel, setRegPaymentChannel] = useState<PaymentSubmissionChannel>('cbe_bank');
  const [verifyingTx, setVerifyingTx] = useState(false);
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);
  const [verifiedTxInfo, setVerifiedTxInfo] = useState<{
    txId: string;
    txKey: string;
    channel: PaymentSubmissionChannel;
    feeAmountEtb: number;
  } | null>(null);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [verifiedCodeInfo, setVerifiedCodeInfo] = useState<{
    codeId: string;
    label: string;
    autoApprove: boolean;
  } | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [baptismalName, setBaptismalName] = useState('');
  const [gender, setGender] = useState<StudentGender | ''>('');
  const [age, setAge] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('kedamay');
  const [ageGroupManual, setAgeGroupManual] = useState(false);
  const [studyMode, setStudyMode] = useState<StudentStudyMode>('regular');

  // Optional Extended Profile Fields
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const [legacyEmail, setLegacyEmail] = useState('');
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
  const [notes, setNotes] = useState('');
  const [oathAccepted, setOathAccepted] = useState(false);

  // Status & Flow State
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loginSuccessBanner, setLoginSuccessBanner] = useState<string | null>(null);
  const [pendingAccount, setPendingAccount] = useState<StudentAccount | null>(null);
  const [rejectedAccount, setRejectedAccount] = useState<StudentAccount | null>(null);
  const [phoneAlreadyExistsNotice, setPhoneAlreadyExistsNotice] = useState<{
    message: string;
    canLogin: boolean;
  } | null>(null);
  const [resubmitMode, setResubmitMode] = useState(false);
  const [downloadingSlip, setDownloadingSlip] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);

  // Sync external persisted pending account (e.g., returning to the mobile app before approval)
  useEffect(() => {
    if (externalPendingAccount && externalPendingAccount.status === 'pending') {
      setPendingAccount((prev) => prev || externalPendingAccount);
    }
  }, [externalPendingAccount]);

  // Hydrate non-secret draft on mount (never restores passwords)
  useEffect(() => {
    try {
      const raw =
        window.localStorage.getItem(DRAFT_STORAGE_KEY) ||
        window.localStorage.getItem('dtkm_student_reg_draft_v2');
      if (raw) {
        const d = JSON.parse(raw) as Record<string, unknown>;
        if (d && typeof d === 'object') {
          const restoredFullName =
            typeof d.fullNameInput === 'string' && d.fullNameInput.trim()
              ? d.fullNameInput
              : [d.firstName, d.fatherName, d.grandfatherName]
                  .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                  .join(' ');

          if (restoredFullName) {
            setFullNameInput(restoredFullName);
          }
          if (typeof d.phoneInput === 'string') setPhoneInput(d.phoneInput);
          if (typeof d.baptismalName === 'string') setBaptismalName(d.baptismalName);
          if (d.gender === 'male' || d.gender === 'female') setGender(d.gender);
          if (typeof d.age === 'string') setAge(d.age);
          if (
            d.ageGroup === 'kedamay' ||
            d.ageGroup === 'kaelay' ||
            d.ageGroup === 'salsay' ||
            d.ageGroup === 'rabay'
          ) {
            setAgeGroup(d.ageGroup);
          }
          if (d.studyMode === 'regular') {
            setStudyMode('regular');
          }
          if (typeof d.birthDay === 'string') setBirthDay(d.birthDay);
          if (typeof d.birthMonth === 'string') setBirthMonth(d.birthMonth);
          if (typeof d.birthYear === 'string') setBirthYear(d.birthYear);
          if (typeof d.photoDataUrl === 'string') setPhotoDataUrl(d.photoDataUrl);
          if (typeof d.subCity === 'string') setSubCity(d.subCity);
          if (typeof d.woreda === 'string') setWoreda(d.woreda);
          if (typeof d.neighborhood === 'string') setNeighborhood(d.neighborhood);
          if (typeof d.emergencyName === 'string') setEmergencyName(d.emergencyName);
          if (typeof d.emergencyRelation === 'string') setEmergencyRelation(d.emergencyRelation);
          if (typeof d.emergencyPhone === 'string') setEmergencyPhone(d.emergencyPhone);
          if (typeof d.fatherFullName === 'string') setFatherFullName(d.fatherFullName);
          if (typeof d.fatherPhone === 'string') setFatherPhone(d.fatherPhone);
          if (typeof d.fatherOccupation === 'string') setFatherOccupation(d.fatherOccupation);
          if (typeof d.motherFullName === 'string') setMotherFullName(d.motherFullName);
          if (typeof d.motherPhone === 'string') setMotherPhone(d.motherPhone);
          if (typeof d.motherOccupation === 'string') setMotherOccupation(d.motherOccupation);
          if (typeof d.confessorName === 'string') setConfessorName(d.confessorName);
          if (typeof d.confessorPhone === 'string') setConfessorPhone(d.confessorPhone);
          if (typeof d.baptismChurchName === 'string') setBaptismChurchName(d.baptismChurchName);
          if (typeof d.spiritualRank === 'string') setSpiritualRank(d.spiritualRank);
          if (typeof d.previousSundaySchool === 'string') {
            setPreviousSundaySchool(d.previousSundaySchool);
          }
          if (typeof d.hasTransferLetter === 'boolean') setHasTransferLetter(d.hasTransferLetter);
          if (typeof d.educationLevel === 'string') setEducationLevel(d.educationLevel);
          if (typeof d.schoolName === 'string') setSchoolName(d.schoolName);
          if (typeof d.employmentStatus === 'string') setEmploymentStatus(d.employmentStatus);
          if (typeof d.profession === 'string') setProfession(d.profession);
          if (typeof d.talents === 'string') setTalents(d.talents);
          if (typeof d.notes === 'string') setNotes(d.notes);
          if (typeof d.oathAccepted === 'boolean') setOathAccepted(d.oathAccepted);
        }
      }
    } catch {
      // Ignore corrupt draft
    }
  }, []);

  // Quietly auto-save non-secret draft fields
  useEffect(() => {
    if (mode !== 'register' || resubmitMode || pendingAccount) return;
    const hasInput = Boolean(
      fullNameInput.trim() ||
        phoneInput.trim() ||
        baptismalName.trim() ||
        age.trim() ||
        photoDataUrl
    );
    if (!hasInput) return;

    const timer = window.setTimeout(() => {
      const payload = {
        fullNameInput,
        phoneInput,
        baptismalName,
        gender,
        age,
        ageGroup,
        studyMode,
        birthDay,
        birthMonth,
        birthYear,
        photoDataUrl,
        subCity,
        woreda,
        neighborhood,
        emergencyName,
        emergencyRelation,
        emergencyPhone,
        fatherFullName,
        fatherPhone,
        fatherOccupation,
        motherFullName,
        motherPhone,
        motherOccupation,
        confessorName,
        confessorPhone,
        baptismChurchName,
        spiritualRank,
        previousSundaySchool,
        hasTransferLetter,
        educationLevel,
        schoolName,
        employmentStatus,
        profession,
        talents,
        notes,
        oathAccepted,
      };
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        try {
          window.localStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({ ...payload, photoDataUrl: '' })
          );
        } catch {
          // Ignore storage failure
        }
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    mode,
    resubmitMode,
    pendingAccount,
    fullNameInput,
    phoneInput,
    baptismalName,
    gender,
    age,
    ageGroup,
    studyMode,
    birthDay,
    birthMonth,
    birthYear,
    photoDataUrl,
    subCity,
    woreda,
    neighborhood,
    emergencyName,
    emergencyRelation,
    emergencyPhone,
    fatherFullName,
    fatherPhone,
    fatherOccupation,
    motherFullName,
    motherPhone,
    motherOccupation,
    confessorName,
    confessorPhone,
    baptismChurchName,
    spiritualRank,
    previousSundaySchool,
    hasTransferLetter,
    educationLevel,
    schoolName,
    employmentStatus,
    profession,
    talents,
    notes,
    oathAccepted,
  ]);

  const clearDraftAndResetForm = useCallback(() => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      window.localStorage.removeItem('dtkm_student_reg_draft_v2');
      window.localStorage.removeItem('dtkm_student_reg_draft_v1');
    } catch {
      // Ignore
    }
    setShowOptionalDetails(false);
    setUsernameInput('');
    setFullNameInput('');
    setPhoneInput('');
    setPasswordInput('');
    setBaptismalName('');
    setGender('');
    setAge('');
    setAgeGroup('kedamay');
    setAgeGroupManual(false);
    setStudyMode('regular');
    setBirthDay('');
    setBirthMonth('');
    setBirthYear('');
    setPhotoDataUrl('');
    setLegacyEmail('');
    setSubCity('');
    setWoreda('');
    setNeighborhood('');
    setEmergencyName('');
    setEmergencyRelation('');
    setEmergencyPhone('');
    setFatherFullName('');
    setFatherPhone('');
    setFatherOccupation('');
    setMotherFullName('');
    setMotherPhone('');
    setMotherOccupation('');
    setConfessorName('');
    setConfessorPhone('');
    setBaptismChurchName('');
    setSpiritualRank('');
    setPreviousSundaySchool('');
    setHasTransferLetter(false);
    setEducationLevel('');
    setSchoolName('');
    setEmploymentStatus('');
    setProfession('');
    setTalents('');
    setNotes('');
    setOathAccepted(false);
    setErrorMsg(null);
    setPhoneAlreadyExistsNotice(null);
  }, []);

  const handleDownloadSlip = async (account: StudentAccount) => {
    if (downloadingSlip) return;
    setDownloadingSlip(true);
    setErrorMsg(null);
    try {
      await downloadRegistrationSlipPdf(account);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'የምዝገባ ደረሰኙን ማውረድ አልተቻለም።'));
    } finally {
      setDownloadingSlip(false);
    }
  };

  const startResubmitFromRejected = (account: StudentAccount) => {
    const p = account.profile;
    setFullNameInput(
      account.fullName ||
        [account.firstName, account.fatherName, account.grandfatherName]
          .filter(Boolean)
          .join(' ')
    );
    setBaptismalName(account.baptismalName || '');
    setGender(account.gender || '');
    setBirthDay(p?.birthDay ? String(p.birthDay) : '');
    setBirthMonth(p?.birthMonth || '');
    setBirthYear(p?.birthYear ? String(p.birthYear) : '');
    setAge(typeof account.age === 'number' ? String(account.age) : '');
    setPhotoDataUrl(p?.photoDataUrl || '');

    setLegacyEmail(p?.email || '');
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
    setAgeGroup(account.ageGroup);
    setAgeGroupManual(true);
    setStudyMode('regular');
    setPreviousSundaySchool(p?.previousSundaySchool || '');
    setHasTransferLetter(Boolean(p?.hasTransferLetter));

    setEducationLevel(p?.educationLevel || '');
    setSchoolName(p?.schoolName || '');
    setEmploymentStatus(p?.employmentStatus || '');
    setProfession(p?.profession || '');

    setTalents(p?.talents || '');
    setNotes(account.notes || '');
    setOathAccepted(Boolean(p?.oathAccepted ?? true));

    setRejectedAccount(null);
    setErrorMsg(null);
    setPhoneAlreadyExistsNotice(null);
    setResubmitMode(true);
    setShowOptionalDetails(true);
    setMode('register');
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    setPhoneAlreadyExistsNotice(null);
    setRejectedAccount(null);
    if (resubmitMode) {
      setResubmitMode(false);
    }
    if (nextMode === 'register' && pendingAccount) {
      setPendingAccount(null);
      onClearPendingAccount?.();
    }
    if (nextMode === 'register') {
      setLoginSuccessBanner(null);
    }
    if (nextMode !== 'register') {
      setVerifiedCodeInfo(null);
      setVerifiedTxInfo(null);
    }
  };

  const handleCopyAccount = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedAccountKey(key);
      window.setTimeout(() => setCopiedAccountKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleVerifyRegistrationTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingTx) return;
    setErrorMsg(null);
    setVerifyingTx(true);
    try {
      const result = await checkRegistrationTransactionIdAvailable(txIdInput);
      if (!result.available) {
        setErrorMsg(
          result.reasonAm ||
            'ይህ የTransaction ID ቁጥር አስቀድሞ ጥቅም ላይ ውሏል። እባክዎ ትክክለኛ የክፍያ Transaction ID ያስገቡ።'
        );
        return;
      }
      setVerifiedCodeInfo(null);
      setVerifiedTxInfo({
        txId: result.displayTxId,
        txKey: result.txKey,
        channel: regPaymentChannel,
        feeAmountEtb: registrationPaymentConfig?.feeAmountEtb ?? 0,
      });
    } catch (err) {
      setErrorMsg(
        formatFirestoreUserError(
          err,
          'እባክዎ ትክክለኛ የTransaction ID ቁጥር (ቢያንስ 4 ፊደላት ወይም ቁጥሮች) ያስገቡ።'
        )
      );
    } finally {
      setVerifyingTx(false);
    }
  };

  const handleVerifyStudentCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingCode) return;
    setErrorMsg(null);
    setVerifyingCode(true);
    try {
      const info = await verifyRegistrationAccessCode(accessCodeInput, 'student');
      setVerifiedTxInfo(null);
      setVerifiedCodeInfo({
        codeId: info.codeId,
        label: info.label,
        autoApprove: info.autoApprove,
      });
    } catch (err) {
      setErrorMsg(
        formatFirestoreUserError(
          err,
          'ያስገቡት የተማሪ መመዝገቢያ ኮድ ትክክል አይደለም። ከአስተዳዳሪ ትክክለኛ ኮድ ይቀበሉ።'
        )
      );
    } finally {
      setVerifyingCode(false);
    }
  };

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

  const applyAgeValue = (rawVal: string) => {
    setAge(rawVal);
    const parsed = Math.trunc(Number(rawVal));
    if (!ageGroupManual && Number.isFinite(parsed) && parsed >= 4 && parsed <= 120) {
      setAgeGroup(suggestClassLevelFromAge(parsed));
    }
  };

  const handleBirthYearChange = (val: string) => {
    setBirthYear(val);
    const yr = Math.trunc(Number(val));
    if (yr >= 1910 && yr <= 2015) {
      const calcAge = Math.max(4, 2019 - yr);
      applyAgeValue(String(calcAge));
    }
  };

  const handleFastRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    setPhoneAlreadyExistsNotice(null);

    const parsedNames = splitFullNameParts(fullNameInput);
    if (parsedNames.fullName.length < 2) {
      setErrorMsg('እባክዎ ሙሉ ስምዎን (ለምሳሌ፡ ሰለሞን ጌታሁን) ያስገቡ።');
      return;
    }

    if (!resubmitMode && !verifiedCodeInfo && !verifiedTxInfo) {
      setErrorMsg('እባክዎ መጀመሪያ የክፍያ Transaction ID ወይም ከአስተዳዳሪ የተሰጠ ኮድ ያረጋግጡ።');
      return;
    }

    if (!resubmitMode && usernameInput.trim().length > 0) {
      try {
        validateAndNormalizeUsername(usernameInput);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'እባክዎ ትክክለኛ የተጠቃሚ ስም (Username) ያስገቡ።'
        );
        return;
      }
    }

    const digitsOnly = phoneInput.replace(/[^\d]/g, '');
    if (digitsOnly.length < 9) {
      setErrorMsg('እባክዎ ትክክለኛ ስልክ ቁጥር (ቢያንስ 9 አኃዝ፣ ለምሳሌ 0912345678) ያስገቡ።');
      return;
    }

    if (!resubmitMode && passwordInput.trim().length < 4) {
      setErrorMsg('የመግቢያ የይለፍ ቃል (PIN) ቢያንስ 4 ፊደል ወይም ቁጥር መሆን አለበት።');
      return;
    }

    if (!gender) {
      setErrorMsg('እባክዎ ጾታዎን (ወንድ ወይም ሴት) ይምረጡ።');
      return;
    }

    const parsedAge = Math.trunc(Number(age));
    if (!Number.isFinite(parsedAge) || parsedAge < 4 || parsedAge > 120) {
      setErrorMsg('እባክዎ ትክክለኛ ዕድሜዎን (ከ4 እስከ 120 ዓመት) ያስገቡ።');
      return;
    }

    if (!oathAccepted) {
      setErrorMsg('እባክዎ ከታች ያለውን የስምምነት ሳጥን (✓) ምልክት ያድርጉ።');
      return;
    }

    setBusy(true);

    const profilePayload: StudentRegistrationProfile = {
      birthDay: birthDay ? Math.trunc(Number(birthDay)) : 0,
      birthMonth,
      birthYear: birthYear ? Math.trunc(Number(birthYear)) : 0,
      photoDataUrl,

      email: resubmitMode ? legacyEmail.trim().toLowerCase() : '',
      subCity,
      woreda,
      neighborhood,
      emergencyName,
      emergencyRelation,
      emergencyPhone,

      fatherFullName,
      fatherPhone,
      fatherOccupation,
      motherFullName,
      motherPhone,
      motherOccupation,

      confessorName,
      confessorPhone,
      baptismChurchName,
      spiritualRank,
      previousSundaySchool,
      hasTransferLetter,

      educationLevel,
      schoolName,
      employmentStatus,
      profession,

      talents,
      oathAccepted: true,
      oathSignature: parsedNames.fullName,
    };

    try {
      if (resubmitMode) {
        const resubmitted = await resubmitRejectedStudentAccount(phoneInput, passwordInput, {
          firstName: parsedNames.firstName,
          fatherName: parsedNames.fatherName,
          grandfatherName: parsedNames.grandfatherName,
          baptismalName: baptismalName.trim(),
          gender,
          age: parsedAge,
          ageGroup,
          studyMode: 'regular',
          notes: notes.trim(),
          profile: profilePayload,
        });
        setResubmitMode(false);
        setLoginIdentifier(resubmitted.username || resubmitted.phone || phoneInput);
        setPasswordInput('');
        setMode('login');
        setLoginSuccessBanner(
          `የምዝገባ ማስተካከያዎ በተሳካ ሁኔታ ተልኳል! አሁን በተጠቃሚ ስምዎ (${
            resubmitted.username || resubmitted.phone
          }) እና በይለፍ ቃልዎ መግባት ይችላሉ።`
        );
      } else {
        const cleanUsername = usernameInput.trim();
        const created = await registerStudentAccount({
          ...(verifiedCodeInfo
            ? { accessCode: accessCodeInput }
            : verifiedTxInfo
            ? {
                registrationPayment: {
                  transactionId: verifiedTxInfo.txId,
                  paymentChannel: verifiedTxInfo.channel,
                  feeAmountEtb: verifiedTxInfo.feeAmountEtb,
                },
              }
            : {}),
          ...(cleanUsername ? { username: cleanUsername } : {}),
          phone: phoneInput,
          password: passwordInput,
          firstName: parsedNames.firstName,
          fatherName: parsedNames.fatherName,
          grandfatherName: parsedNames.grandfatherName,
          baptismalName: baptismalName.trim(),
          gender,
          age: parsedAge,
          ageGroup,
          studyMode: 'regular',
          department: 'general',
          notes: notes.trim(),
          profile: profilePayload,
        });
        try {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY);
          window.localStorage.removeItem('dtkm_student_reg_draft_v2');
          window.localStorage.removeItem('dtkm_student_reg_draft_v1');
        } catch {
          // Ignore
        }
        setAccessCodeInput('');
        setVerifiedCodeInfo(null);
        setTxIdInput('');
        setVerifiedTxInfo(null);
        setUsernameInput('');
        setPasswordInput('');

        if (created.status === 'approved') {
          // Option 2: Direct auto-login immediately after registration
          onAuthenticated(toStudentSession(created), { rememberDevice });
          return;
        }

        setPendingAccount(created);
        onPendingAccountRegistered?.(created);
      }
    } catch (err) {
      const msg = formatFirestoreUserError(err, 'ምዝገባውን መላክ አልተቻለም።');
      if (msg.includes('አስቀድሞ ተመዝግቧል')) {
        setPhoneAlreadyExistsNotice({
          message: 'ይህ ስልክ ቁጥር አስቀድሞ ተመዝግቧል። በመግቢያ በኩል መግባት ወይም ሁኔታውን ማየት ይችላሉ።',
          canLogin: true,
        });
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    setLoginSuccessBanner(null);
    setPhoneAlreadyExistsNotice(null);
    setPendingAccount(null);
    setRejectedAccount(null);
    setBusy(true);
    try {
      const account = await loginStudentWithCredentials(loginIdentifier, passwordInput);
      if (account.status === 'approved') {
        onAuthenticated(toStudentSession(account), { rememberDevice });
        return;
      }
      if (account.status === 'rejected') {
        setRejectedAccount(account);
        return;
      }
      setPendingAccount(account);
      onPendingAccountRegistered?.(account);
    } catch (err) {
      setErrorMsg(formatFirestoreUserError(err, 'መግባት አልተቻለም።'));
    } finally {
      setBusy(false);
    }
  };

  const hasAnyDraftInput = Boolean(
    fullNameInput.trim() || phoneInput.trim() || baptismalName.trim() || age.trim() || photoDataUrl
  );

  const innerContent = (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-[#DFCFAF] flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 mt-0.5 rounded-full bg-[#FBF4E2] border-2 border-[#C9973E] overflow-hidden flex items-center justify-center shrink-0">
            <EthiopianCrossMark className="w-full h-full border-0" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#8B1E1E]">
              ❖ የተማሪ መግቢያ እና ፈጣን ምዝገባ ❖
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B53A6] leading-snug">
              {titleOverride || 'የተማሪ መግቢያ እና የአባልነት ምዝገባ'}
            </h2>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="ዝጋ"
            className="p-1.5 rounded-md border border-[#DFCFAF] bg-[#FFFDF7] hover:bg-[#F3E7C9] text-[#1F1915] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 border-b border-[#DFCFAF] bg-[#FBF4E2]/80">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`py-3 px-4 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            mode === 'login'
              ? 'bg-[#FFFDF7] text-[#0B53A6] border-b-2 border-[#0B53A6]'
              : 'text-[#5C4E3D] hover:text-[#1F1915]'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>ተማሪ ነኝ — ግባ</span>
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`py-3 px-4 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            mode === 'register'
              ? 'bg-[#FFFDF7] text-[#0B53A6] border-b-2 border-[#0B53A6]'
              : 'text-[#5C4E3D] hover:text-[#1F1915]'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>አዲስ ተማሪ ምዝገባ</span>
        </button>
      </div>

      <div className="p-5 sm:p-7">
        {/* ==============================================================
            PENDING OR REJECTED STATUS VIEWS (Shared cleanly)
           ============================================================== */}
        {rejectedAccount ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-[#8B1E1E] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ❖ ምዝገባዎ ማስተካከያ ያስፈልገዋል ❖
                </p>
                <h3 className="text-base sm:text-lg font-bold text-[#1F1915]">
                  ሰላም {rejectedAccount.fullName}
                  {rejectedAccount.baptismalName ? ` (${rejectedAccount.baptismalName})` : ''}
                </h3>
                <p className="text-xs sm:text-sm text-[#4D1F1F] leading-relaxed">
                  <strong>ምክንያት፦</strong>{' '}
                  {rejectedAccount.rejectionReason?.trim()
                    ? rejectedAccount.rejectionReason
                    : 'የተሟላ መረጃ ወይም ጉርድ ፎቶ ያስፈልጋል — እባክዎ አስተካክለው በድጋሚ ይላኩ።'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#DFCFAF]">
              <button
                type="button"
                onClick={() => startResubmitFromRejected(rejectedAccount)}
                className="px-4 py-2.5 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] cursor-pointer"
              >
                መረጃዬን አስተካክዬ በድጋሚ እልካለሁ
              </button>
              <button
                type="button"
                disabled={downloadingSlip}
                onClick={() => void handleDownloadSlip(rejectedAccount)}
                className="px-3.5 py-2.5 text-xs font-bold border border-[#C9973E] bg-[#FFFDF7] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                <Download className="w-4 h-4" />
                <span>{downloadingSlip ? 'በማዘጋጀት...' : 'የምዝገባ ደረሰኝ (PDF)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRejectedAccount(null)}
                className="px-3.5 py-2.5 text-xs font-semibold border border-[#DFCFAF] bg-[#FFFDF7] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
              >
                ተመለስ
              </button>
            </div>
          </div>
        ) : pendingAccount ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              {mode === 'register' ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <Clock className="w-6 h-6 text-[#8B1E1E] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p
                  className={`text-xs font-bold ${
                    mode === 'register' ? 'text-emerald-800' : 'text-[#8B1E1E]'
                  }`}
                >
                  {mode === 'register'
                    ? 'ምዝገባዎ በተሳካ ሁኔታ ተልኳል!'
                    : '❖ የአስተዳዳሪ ማጽደቂያ በመጠበቅ ላይ ❖'}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-[#1F1915]">
                  ሰላም {pendingAccount.fullName}
                  {pendingAccount.baptismalName ? ` (${pendingAccount.baptismalName})` : ''}
                </h3>
                <p className="text-sm text-[#4A3E31] leading-relaxed">
                  {pendingAccount.registrationTxId
                    ? `የምዝገባ ቅጽዎ እና የክፍያ Transaction ID (${pendingAccount.registrationTxId}) ወደ አስተዳዳሪ ደርሷል። አስተዳዳሪው ብሩ መግባቱን እና ለመረጡት ክፍል ብቁ መሆንዎን አረጋግጦ ሲያጸድቅልዎ በስልክ ቁጥርዎ (${pendingAccount.phone}) እና በይለፍ ቃልዎ መግባት ይችላሉ።`
                    : `የምዝገባ ቅጽዎ ወደ አስተዳዳሪ ደርሷል። አስተዳዳሪው ሲያጸድቅልዎ ባስገቡት ስልክ ቁጥር (${pendingAccount.phone}) እና የይለፍ ቃል መግባት ይችላሉ።`}
                </p>
              </div>
            </div>

            <div className="border-t border-b border-[#DFCFAF] py-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#3D3329]">
              <p>
                <span className="text-[#6B5A45] block">ስልክ ቁጥር</span>
                <strong className="font-mono tabular-nums">{pendingAccount.phone}</strong>
              </p>
              <p>
                <span className="text-[#6B5A45] block">የትምህርት ክፍል</span>
                <strong>{t.register.ageOptions[pendingAccount.ageGroup] || pendingAccount.ageGroup}</strong>
              </p>
              {pendingAccount.registrationTxId ? (
                <p>
                  <span className="text-[#6B5A45] block">Transaction ID</span>
                  <strong className="font-mono tabular-nums text-[#0B53A6]">
                    {pendingAccount.registrationTxId}
                  </strong>
                </p>
              ) : (
                <p>
                  <span className="text-[#6B5A45] block">መርሐ ግብር</span>
                  <strong>
                    {pendingAccount.studyMode === 'distance'
                      ? 'የርቀት (Coming Soon)'
                      : 'መደበኛ (ቅዳሜና እሑድ)'}
                  </strong>
                </p>
              )}
              <p>
                <span className="text-[#6B5A45] block">ሁኔታ</span>
                <strong className="text-[#8B1E1E]">ማጽደቂያ በመጠበቅ ላይ</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={downloadingSlip}
                onClick={() => void handleDownloadSlip(pendingAccount)}
                className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold bg-[#8B1E1E] text-white rounded-md hover:bg-[#6E1717] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                <Download className="w-4 h-4" />
                <span>
                  {downloadingSlip ? 'በማዘጋጀት ላይ...' : 'የምዝገባ ደረሰኝ (PDF)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingAccount(null);
                  onClearPendingAccount?.();
                  setMode('login');
                }}
                className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] cursor-pointer"
              >
                ወደ ተማሪ መግቢያ ሂድ
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-medium border border-[#D4C29E] bg-[#FFFDF7] rounded-md text-[#3D3329] hover:bg-[#F3E7C9] cursor-pointer"
                >
                  ዝጋ
                </button>
              )}
            </div>
            {embedded && (
              <p className="text-xs text-[#0B53A6] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md px-3.5 py-2.5 leading-relaxed">
                ምዝገባዎ በአስተዳዳሪ ሲጸድቅ በዚህ መተግበሪያ ውስጥ በራሱ ይከፈታል።
              </p>
            )}
          </div>
        ) : mode === 'login' ? (
          /* ==============================================================
             MODE A: LOGIN (Username or Phone + Password)
             ============================================================== */
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginSuccessBanner && (
              <div className="border border-emerald-300 bg-emerald-50 text-emerald-900 rounded-md px-3.5 py-2.5 text-xs sm:text-sm font-medium leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{loginSuccessBanner}</span>
              </div>
            )}

            <p className="text-xs sm:text-sm text-[#5C4E3D] leading-relaxed">
              ባስመዘገቡት ስልክ ቁጥር (ወይም የተጠቃሚ ስም) እና ባለ 4+ አኃዝ የይለፍ ቃል (PIN) ይግቡ።
            </p>

            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1.5">
                ስልክ ቁጥር ወይም የተጠቃሚ ስም (Username) *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#7D6C57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="ለምሳሌ፡ 0912345678 (ወይም solomon_12)"
                  className="min-h-[44px] w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1.5">
                የይለፍ ቃል (PIN) *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="4-አኃዝ PIN ወይም የይለፍ ቃል"
                  className="min-h-[44px] w-full px-3.5 py-2.5 pr-11 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                  aria-label={showPassword ? 'ደብቅ' : 'አሳይ'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="min-h-[44px] flex items-center gap-2.5 text-xs text-[#2C241E] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="w-4 h-4 shrink-0 accent-[#0B53A6]"
              />
              <span>
                በዚህ ስልክ አስታውሰኝ (በሚቀጥለው ጊዜ በራሱ እንዲከፍት)
              </span>
            </label>

            {errorMsg && (
              <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs sm:text-sm p-3 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full py-3 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>
                {busy
                  ? 'በማረጋገጥ ላይ...'
                  : embedded
                  ? 'ግባ እና ፖርታሉን ክፈት'
                  : 'ግባ እና መጽሐፉን ክፈት'}
              </span>
            </button>

            <div className="pt-3 border-t border-[#DFCFAF] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5C4E3D]">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-[#0B53A6] font-bold hover:underline cursor-pointer text-left"
              >
                አዲስ ተማሪ ነዎት? ክፍያ ፈጽመው ይመዝገቡ →
              </button>
            </div>

            <PinResetRequestBox accountRole="student" defaultPhone={loginIdentifier} />
          </form>
        ) : !resubmitMode && !verifiedCodeInfo && !verifiedTxInfo ? (
          /* ==============================================================
             MODE B · STEP 1: ADMIN ACCOUNT NUMBER + TRANSACTION ID (OR ACCESS CODE)
             ============================================================== */
          regMethod === 'payment_tx' ? (
            <form onSubmit={handleVerifyRegistrationTx} className="space-y-4">
              <div className="bg-[#FBF4E2] border-2 border-[#C9973E]/70 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>❖ ደረጃ 1 ከ 2 — በአስተዳዳሪ አካውንት ከፍለው Transaction ID ያስገቡ ❖</span>
                  </p>
                  {registrationPaymentConfig?.isEnabled &&
                    registrationPaymentConfig.feeAmountEtb > 0 && (
                      <span className="text-xs font-bold bg-[#FFFDF7] border border-[#C9973E] text-[#8B1E1E] px-2.5 py-0.5 rounded tabular-nums">
                        የምዝገባ ክፍያ፡ {registrationPaymentConfig.feeAmountEtb.toLocaleString()} ብር
                      </span>
                    )}
                </div>

                {registrationPaymentConfig && registrationPaymentConfig.isEnabled ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#3D3329] leading-relaxed">
                      መጀመሪያ ከታች ወደቀረበው የሰንበት ትምህርት ቤቱ አካውንት ቁጥር ክፍያዎን ይፈጽሙ፤ ከዚያም የተላከልዎትን <strong>Transaction ID</strong> ከታች ሲያስገቡ ወዲያውኑ የምዝገባ ቅጹ ይከፈትልዎታል።
                    </p>

                    <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-bold text-[#6B5A45]">
                          {registrationPaymentConfig.bankOrChannelName}
                        </p>
                        <p className="text-base sm:text-lg font-mono font-bold text-[#0B53A6] tracking-wide select-all tabular-nums">
                          {registrationPaymentConfig.accountNumber}
                        </p>
                        <p className="text-xs text-[#3D3329]">
                          የአካውንት ስም፡ <strong>{registrationPaymentConfig.accountHolderName}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyAccount('primary', registrationPaymentConfig.accountNumber)
                        }
                        className="px-3 py-1.5 text-xs font-bold border border-[#C9973E] bg-[#FBF4E2] hover:bg-[#F3E7C9] text-[#0B53A6] rounded-md inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedAccountKey === 'primary' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="text-emerald-800">ተቀድቷል</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>ቁጥሩን ቅዳ</span>
                          </>
                        )}
                      </button>
                    </div>

                    {registrationPaymentConfig.secondaryChannelName &&
                      registrationPaymentConfig.secondaryAccountNumber && (
                        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-[11px] font-bold text-[#6B5A45]">
                              {registrationPaymentConfig.secondaryChannelName}
                            </p>
                            <p className="text-sm sm:text-base font-mono font-bold text-[#0B53A6] tracking-wide select-all tabular-nums">
                              {registrationPaymentConfig.secondaryAccountNumber}
                            </p>
                            <p className="text-xs text-[#3D3329]">
                              የአካውንት ስም፡ <strong>{registrationPaymentConfig.accountHolderName}</strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyAccount(
                                'secondary',
                                registrationPaymentConfig.secondaryAccountNumber || ''
                              )
                            }
                            className="px-3 py-1.5 text-xs font-bold border border-[#C9973E] bg-[#FBF4E2] hover:bg-[#F3E7C9] text-[#0B53A6] rounded-md inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          >
                            {copiedAccountKey === 'secondary' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span className="text-emerald-800">ተቀድቷል</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>ቁጥሩን ቅዳ</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                    {registrationPaymentConfig.note && (
                      <p className="text-xs text-[#5C4E3D] bg-[#FFFDF7]/70 border border-[#DFCFAF] rounded px-3 py-2 leading-relaxed">
                        <strong>ማሳሰቢያ፡</strong> {registrationPaymentConfig.note}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#7A350B] bg-[#FDF1D6] border border-amber-300 rounded-md px-3 py-2.5 leading-relaxed">
                    አስተዳዳሪው የምዝገባ ክፍያ አካውንት ቁጥር ገና አላስቀመጠም (ወይም ለጊዜው ዘግቶታል)። አስቀድመው ከከፈሉ Transaction ID ማስገባት ይችላሉ፣ ወይም ከታች ባለው «በአስተዳዳሪ ኮድ» አማራጭ ይመዝገቡ።
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-bold text-[#3D3329] mb-1.5">
                    የከፈሉበት መንገድ *
                  </label>
                  <select
                    value={regPaymentChannel}
                    onChange={(e) =>
                      setRegPaymentChannel(e.target.value as PaymentSubmissionChannel)
                    }
                    className="min-h-[44px] w-full px-3 py-2.5 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                  >
                    {REG_PAYMENT_CHANNELS.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.labelAm}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-7">
                  <label className="block text-xs font-bold text-[#3D3329] mb-1.5">
                    የክፍያ Transaction ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={txIdInput}
                    onChange={(e) => setTxIdInput(e.target.value.toUpperCase())}
                    placeholder="ለምሳሌ፡ FT26123ABC99"
                    className="min-h-[44px] w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs sm:text-sm p-3 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingTx}
                className="min-h-[46px] w-full py-3 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {verifyingTx
                    ? 'Transaction ID በማረጋገጥ ላይ...'
                    : 'Transaction ID አረጋግጥና ወደ መመዝገቢያ ቅጽ እለፍ →'}
                </span>
              </button>

              <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#0B53A6] font-bold hover:underline cursor-pointer"
                >
                  ቀድሞ ተመዝግበዋል? ወደ መግቢያ ሂድ →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegMethod('access_code');
                    setErrorMsg(null);
                  }}
                  className="text-[#8B1E1E] font-bold hover:underline cursor-pointer"
                >
                  ነፃ የአስተዳዳሪ ኮድ አለዎት? በኮድ ይመዝገቡ →
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyStudentCode} className="space-y-4">
              <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg p-3.5 space-y-1.5">
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ❖ ደረጃ 1 ከ 2 — ከአስተዳዳሪ የተሰጠ የተማሪ መግቢያ ኮድ ❖
                </p>
                <p className="text-xs text-[#4A3E31] leading-relaxed">
                  ከዋና አስተዳዳሪ የተሰጠዎትን የተማሪ መመዝገቢያ ኮድ ያስገቡ። ትክክለኛ ኮድ ካስገቡ በኋላ ወደ ሙሉው የምዝገባ ቅጽ ያልፋሉ።
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#3D3329] mb-1.5">
                  ከአስተዳዳሪ የተሰጠ የተማሪ መመዝገቢያ ኮድ *
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-[#7D6C57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                    placeholder="ለምሳሌ፡ STU-2026-ABCD"
                    className="min-h-[44px] w-full pl-10 pr-4 py-2.5 text-sm font-mono uppercase tracking-wider bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs sm:text-sm p-3 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingCode}
                className="min-h-[46px] w-full py-3 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{verifyingCode ? 'ኮዱን በማረጋገጥ ላይ...' : 'ኮዱን አረጋግጥና ወደ ምዝገባ ቀጥል →'}</span>
              </button>

              <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#0B53A6] font-bold hover:underline cursor-pointer"
                >
                  ቀድሞ ተመዝግበዋል? ወደ መግቢያ ሂድ →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegMethod('payment_tx');
                    setErrorMsg(null);
                  }}
                  className="text-[#8B1E1E] font-bold hover:underline cursor-pointer"
                >
                  ← በክፍያ (Transaction ID) ለመመዝገብ ተመለስ
                </button>
              </div>
            </form>
          )
        ) : (
          /* ==============================================================
             MODE B · STEP 2: STUDENT REGISTRATION FORM (AFTER TX ID OR ACCESS CODE)
             ============================================================== */
          <form onSubmit={handleFastRegisterSubmit} noValidate className="space-y-4">
            {/* Top Context Line */}
            {resubmitMode ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFCFAF] text-xs">
                <span className="font-bold text-[#8B1E1E]">
                  ❖ የምዝገባ ማስተካከያ ({phoneInput}) ❖
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResubmitMode(false);
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className="text-[#0B53A6] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>ወደ መግቢያ ተመለስ</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 text-xs">
                  <span className="font-bold text-emerald-800 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {verifiedTxInfo
                        ? `ደረጃ 2 ከ 2 — Transaction ID (${verifiedTxInfo.txId}) ተረጋግጧል · ከተመዘገቡ በኋላ አስተዳዳሪው ክፍያውንና የክፍል ብቃትዎን አረጋግጦ ያጸድቅልዎታል`
                        : `ደረጃ 2 ከ 2 — የአስተዳዳሪ ኮድ (${verifiedCodeInfo?.label || 'ተማሪ'}) ተረጋግጧል${verifiedCodeInfo?.autoApprove ? ' · ወዲያውኑ ይጸድቃል' : ''}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedCodeInfo(null);
                      setVerifiedTxInfo(null);
                      setErrorMsg(null);
                    }}
                    className="text-[#0B53A6] font-bold hover:underline cursor-pointer shrink-0"
                  >
                    {verifiedTxInfo ? 'Transaction ID ቀይር' : 'ኮድ ቀይር'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                  <span>
                    የ1 ደቂቃ ፈጣን ምዝገባ — ከተመዘገቡ በኋላ{verifiedCodeInfo?.autoApprove ? ' በቀጥታ ወደ መተግበሪያው ይገባሉ።' : ' በስልክ ቁጥርዎ እና በPIN ይገባሉ።'}
                  </span>
                  {hasAnyDraftInput && (
                    <button
                      type="button"
                      onClick={clearDraftAndResetForm}
                      className="text-[#8B1E1E] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>ቅጹን አጽዳ</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 1. Full Name */}
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">
                ሙሉ ስም (ከነአባት ስም) *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="ለምሳሌ፡ ሰለሞን ጌታሁን ወርቁ"
                className="min-h-[44px] w-full px-3.5 py-2.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
            </div>

            {/* 2. Phone Number + 4-digit PIN */}
            {!resubmitMode && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    ስልክ ቁጥር *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="ለምሳሌ፡ 0912345678"
                      className="min-h-[44px] w-full pl-9 pr-3 py-2.5 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#3D3329] mb-1">
                    የ4-አኃዝ መግቢያ ቁጥር / PIN (ቢያንስ 4) *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="ለምሳሌ፡ 1234"
                      className="min-h-[44px] w-full px-3.5 py-2.5 pr-11 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#7D6C57] hover:text-[#1F1915] cursor-pointer"
                      aria-label={showPassword ? 'ደብቅ' : 'አሳይ'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {phoneAlreadyExistsNotice && (
              <div className="border border-amber-400/80 bg-[#FDF1D6] text-[#7A350B] rounded-md px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>{phoneAlreadyExistsNotice.message}</span>
                {phoneAlreadyExistsNotice.canLogin && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-[#0B53A6] hover:underline cursor-pointer shrink-0"
                  >
                    ወደ መግቢያ ሂድ →
                  </button>
                )}
              </div>
            )}

            {/* 3. Gender (1-tap) + Age */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ጾታ *
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'male', label: 'ወንድ' },
                      { id: 'female', label: 'ሴት' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGender(opt.id)}
                      className={`min-h-[44px] py-2.5 px-2 text-xs font-bold rounded-md border transition-colors cursor-pointer ${
                        gender === opt.id
                          ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                          : 'bg-[#FFFDF7] text-[#3D3329] border-[#D4C29E] hover:bg-[#FBF4E2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-bold text-[#3D3329] mb-1">
                  ዕድሜ *
                </label>
                <input
                  type="number"
                  required
                  min={4}
                  max={120}
                  value={age}
                  onChange={(e) => applyAgeValue(e.target.value)}
                  placeholder="ለምሳሌ፡ 18"
                  className="min-h-[44px] w-full px-3 py-2.5 text-sm tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                />
              </div>
            </div>

            {/* 4. Class Level (Compact 4-button selector) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-[#3D3329]">
                  የትምህርት ክፍል *
                </label>
                <span className="text-[11px] text-[#6B5A45]">
                  በዕድሜ በራሱ ይመረጣል — መቀየር ይቻላል
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CLASS_CHOICES.map((cls) => {
                  const selected = ageGroup === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => {
                        setAgeGroupManual(true);
                        setAgeGroup(cls.id);
                      }}
                      className={`min-h-[44px] px-2.5 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#FBF4E2] border-[#0B53A6] text-[#0B53A6] ring-1 ring-[#0B53A6]'
                          : 'bg-[#FFFDF7] border-[#D4C29E] text-[#3D3329] hover:bg-[#FBF4E2]/60'
                      }`}
                    >
                      <span className="block text-xs font-bold leading-tight">
                        {cls.label}
                      </span>
                      <span className="block text-[10px] text-[#6B5A45] tabular-nums">
                        {cls.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const parsed = Math.trunc(Number(age));
                if (!Number.isFinite(parsed) || parsed < 4) return null;
                const elig = evaluateStudentClassEligibility(parsed, ageGroup);
                if (elig.isEligible) {
                  return (
                    <p className="mt-1.5 text-[11px] font-medium text-emerald-800">
                      ✓ {elig.messageAm}
                    </p>
                  );
                }
                return (
                  <p className="mt-1.5 text-[11px] font-medium text-[#7A350B] bg-[#FDF1D6] border border-amber-300 rounded px-2.5 py-1.5">
                    ⚠ {elig.messageAm}
                  </p>
                );
              })()}
            </div>

            {/* 5. Quiet Toggle for Optional Username, Baptismal Name, Photo & Extra Dossier */}
            <div className="pt-2 border-t border-[#DFCFAF]">
              <button
                type="button"
                onClick={() => setShowOptionalDetails((v) => !v)}
                className="min-h-[44px] text-xs font-bold text-[#0B53A6] hover:text-[#09458B] inline-flex items-center gap-1.5 cursor-pointer py-1 text-left"
              >
                {showOptionalDetails ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {showOptionalDetails
                    ? 'አማራጭ መረጃዎችን ደብቅ'
                    : '+ አማራጭ መረጃ (Username፣ የክርስትና ስም፣ 3×4 ፎቶ — በኋላ በ«መገለጫዬ» መሙላት ይቻላል)'}
                </span>
              </button>

              {showOptionalDetails && (
                <div className="mt-3 pt-3 border-t border-[#DFCFAF] space-y-4">
                  {/* Optional Username & Baptismal Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {!resubmitMode && (
                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          የተጠቃሚ ስም / Username (አማራጭ)
                        </label>
                        <input
                          type="text"
                          minLength={3}
                          maxLength={32}
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value.replace(/\s+/g, ''))}
                          placeholder="ባዶ መተው ይቻላል — ለምሳሌ፡ solomon_12"
                          className="min-h-[44px] w-full px-3.5 py-2 text-sm font-mono bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                        <span className="block text-[10px] text-[#6B5A45] mt-0.5">
                          ከፈለጉ ብቻ (ከ3 እስከ 32 የእንግሊዝኛ ፊደላት/ቁጥሮች፣ _ ወይም -)
                        </span>
                      </div>
                    )}

                    <div className={resubmitMode ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-bold text-[#3D3329] mb-1">
                        የክርስትና ስም (አማራጭ)
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={baptismalName}
                        onChange={(e) => setBaptismalName(e.target.value)}
                        placeholder="ለምሳሌ፡ ወልደ ሚካኤል"
                        className="min-h-[44px] w-full px-3.5 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Study Program */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-[#3D3329]">
                        የትምህርት መርሐ ግብር
                      </label>
                      <span className="text-[11px] text-[#6B5A45]">
                        መደበኛ ትምህርት (የርቀት እና የኦንላይን በቅርቡ)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStudyMode('regular')}
                        className={`px-3 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                          studyMode === 'regular'
                            ? 'bg-[#FBF4E2] border-[#0B53A6] text-[#0B53A6] ring-1 ring-[#0B53A6]'
                            : 'bg-[#FFFDF7] border-[#D4C29E] text-[#3D3329] hover:bg-[#FBF4E2]/60'
                        }`}
                      >
                        <span className="block text-xs font-bold leading-tight">
                          መደበኛ ትምህርት
                        </span>
                        <span className="block text-[10px] text-[#6B5A45] mt-0.5">
                          ዘወትር ቅዳሜ እና እሑድ
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="px-3 py-2 rounded-md border border-dashed border-[#D4C29E] bg-[#F5EFE0]/70 text-left opacity-75 cursor-not-allowed"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#5C4E3D] leading-tight">
                            የርቀት ትምህርት
                          </span>
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                            Coming Soon
                          </span>
                        </div>
                        <span className="block text-[10px] text-[#7D6C57] mt-0.5">
                          በቅርቡ ይጀመራል
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="px-3 py-2 rounded-md border border-dashed border-[#D4C29E] bg-[#F5EFE0]/70 text-left opacity-75 cursor-not-allowed"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#5C4E3D] leading-tight">
                            የኦንላይን ትምህርት
                          </span>
                          <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                            Coming Soon
                          </span>
                        </div>
                        <span className="block text-[10px] text-[#7D6C57] mt-0.5">
                          በቅርቡ ይጀመራል
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Photo & Birth Date */}
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="shrink-0 flex flex-col items-center gap-1.5 mx-auto sm:mx-0">
                      <div className="w-16 aspect-[3/4] rounded border border-dashed border-[#C9973E] bg-[#FBF4E2] overflow-hidden flex items-center justify-center">
                        {photoDataUrl ? (
                          <img
                            src={photoDataUrl}
                            alt="ጉርድ ፎቶ 3x4"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-4 h-4 text-[#7D6C57]" />
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <label className="px-2 py-0.5 text-[11px] font-bold bg-[#FFFDF7] border border-[#C9973E] rounded text-[#0B53A6] hover:bg-[#F3E7C9] cursor-pointer">
                          {photoBusy ? '...' : photoDataUrl ? 'ቀይር' : '3×4 ፎቶ'}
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
                            title="ፎቶ አጥፋ"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 w-full grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-[#3D3329] mb-1">
                          የትውልድ ቀን
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={birthDay}
                          onChange={(e) => setBirthDay(e.target.value)}
                          placeholder="ቀን"
                          className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#3D3329] mb-1">
                          ወር
                        </label>
                        <select
                          value={birthMonth}
                          onChange={(e) => setBirthMonth(e.target.value)}
                          className="w-full px-2 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        >
                          <option value="">ወር...</option>
                          {ETHIOPIAN_MONTHS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#3D3329] mb-1">
                          ዓ.ም.
                        </label>
                        <input
                          type="number"
                          min={1900}
                          max={2020}
                          value={birthYear}
                          onChange={(e) => handleBirthYearChange(e.target.value)}
                          placeholder="2000"
                          className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Address & Emergency */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      maxLength={100}
                      value={subCity}
                      onChange={(e) => setSubCity(e.target.value)}
                      placeholder="ከተማ / ክፍለ ከተማ"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={100}
                      value={woreda}
                      onChange={(e) => setWoreda(e.target.value)}
                      placeholder="ወረዳ / ቀበሌ"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="ልዩ ሰፈር"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="የአደጋ ጊዜ ተጠሪ ስም"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="ዝምድና"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="tel"
                      maxLength={30}
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="የተጠሪ ስልክ"
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>

                  {/* Spiritual & Education */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={confessorName}
                      onChange={(e) => setConfessorName(e.target.value)}
                      placeholder="የንስሐ አባት ስም"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="tel"
                      maxLength={30}
                      value={confessorPhone}
                      onChange={(e) => setConfessorPhone(e.target.value)}
                      placeholder="የንስሐ አባት ስልክ"
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <select
                      value={spiritualRank}
                      onChange={(e) => setSpiritualRank(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    >
                      <option value="">መንፈሳዊ ማዕረግ (ካለ)...</option>
                      {SPIRITUAL_RANK_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <select
                      value={employmentStatus}
                      onChange={(e) => setEmploymentStatus(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    >
                      <option value="">የሥራ / ትምህርት ሁኔታ...</option>
                      {EMPLOYMENT_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={100}
                      value={educationLevel}
                      onChange={(e) => setEducationLevel(e.target.value)}
                      placeholder="የትምህርት ደረጃ"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={400}
                      value={talents}
                      onChange={(e) => setTalents(e.target.value)}
                      placeholder="ልዩ ተሰጥኦ (በገና፣ ቅኔ፣ ሥዕል...)"
                      className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>

                  <input
                    type="text"
                    maxLength={1000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ተጨማሪ ማስታወሻ (ካለ)"
                    className="w-full px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* 6. One-Click Oath Checkbox + Remember Device */}
            <div className="space-y-1.5 pt-2 border-t border-[#DFCFAF]">
              <label className="min-h-[44px] flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={oathAccepted}
                  onChange={(e) => setOathAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 shrink-0 accent-[#0B53A6]"
                />
                <span className="text-xs text-[#2C241E] leading-relaxed">
                  የሰንበት ትምህርት ቤቱን ሕግና ደንብ አክብሬ ለመኖር እና የሰጠሁት መረጃ ትክክለኛ መሆኑን አረጋግጣለሁ። *
                </span>
              </label>

              {!resubmitMode && (
                <label className="min-h-[44px] flex items-center gap-2.5 text-xs text-[#2C241E] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="w-4 h-4 shrink-0 accent-[#0B53A6]"
                  />
                  <span>
                    በዚህ ስልክ አስታውሰኝ (በሚቀጥለው ጊዜ ያለ መግቢያ በራሱ እንዲከፍት)
                  </span>
                </label>
              )}
            </div>

            {/* Inline Error Right Above Submit */}
            {errorMsg && (
              <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs sm:text-sm p-3 leading-relaxed">
                {errorMsg}
              </div>
            )}

            {/* 7. Primary Submit Button */}
            <button
              type="submit"
              disabled={busy}
              className="min-h-[48px] w-full py-3 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {busy
                  ? 'በመመዝገብ ላይ...'
                  : resubmitMode
                  ? 'አስተካክሎ በድጋሚ ላክ'
                  : verifiedCodeInfo?.autoApprove
                  ? 'ምዝገባውን አጠናቅቅና በቀጥታ ግባ →'
                  : 'ምዝገባውን ላክ'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7] overflow-hidden">
        {innerContent}
      </div>
    );
  }

  return (
    <div className="max-w-xl w-full mx-auto">
      <BranaBookFrame spineClassName="w-5 sm:w-6" tickCount={4}>
        <div className="flex-1 brana-page p-3 sm:p-4">
          <div className="border border-[#DFCFAF] rounded-lg bg-[#FFFDF7]/95 overflow-hidden">
            {innerContent}
          </div>
        </div>
      </BranaBookFrame>
    </div>
  );
}
