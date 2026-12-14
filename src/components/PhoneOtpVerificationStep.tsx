import React, { useEffect, useRef, useState } from 'react';
import { deleteApp, getApps, initializeApp } from 'firebase/app';
import {
  ConfirmationResult,
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

export interface VerifiedPhoneResult {
  e164Phone: string;
  displayPhone: string;
  phoneKey: string;
  method: 'sms_gateway' | 'firebase_phone';
  verificationProof: string;
}

interface PhoneOtpVerificationStepProps {
  purpose: 'student_register' | 'client_admin_register';
  initialPhone?: string;
  title?: string;
  subtitle?: string;
  onBeforeSendOtp?: (rawPhone: string, phoneKey: string) => Promise<void>;
  onVerified: (result: VerifiedPhoneResult) => void;
  onSwitchToLogin?: () => void;
}

function normalizeClientPhone(raw: string): {
  e164Phone: string;
  phoneKey: string;
  displayPhone: string;
} {
  const trimmed = (raw || '').trim();
  let digits = trimmed.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `251${digits.slice(1)}`;
  } else if ((digits.startsWith('9') || digits.startsWith('7')) && digits.length === 9) {
    digits = `251${digits}`;
  }
  if (digits.length < 9 || digits.length > 15 || !/^[1-9][0-9]{8,14}$/.test(digits)) {
    throw new Error('እባክዎ ትክክለኛ የስልክ ቁጥር ያስገቡ (ለምሳሌ፡ 0912345678 ወይም +251912345678)።');
  }
  return {
    e164Phone: `+${digits}`,
    phoneKey: digits,
    displayPhone: trimmed || `+${digits}`,
  };
}

function getIsolatedOtpApp() {
  const name = 'dtkm-otp-verifier';
  const existing = getApps().find((a) => a.name === name);
  return existing || initializeApp(firebaseConfig, name);
}

export function PhoneOtpVerificationStep({
  purpose,
  initialPhone = '',
  title = 'የስልክ ቁጥር ማረጋገጫ (OTP)',
  subtitle = 'የሚመዘገቡበት ስልክ ቁጥር ትክክለኛ የእርስዎ መሆኑን ለማረጋገጥ ባለ 6-አኃዝ ኮድ በSMS ይላክልዎታል። ኮዱን ካረጋገጡ በኋላ ወደሚቀጥለው ቅጽ ይገባሉ።',
  onBeforeSendOtp,
  onVerified,
  onSwitchToLogin,
}: PhoneOtpVerificationStepProps) {
  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [otpCode, setOtpCode] = useState('');
  const [stage, setStage] = useState<'enter_phone' | 'enter_code'>('enter_phone');
  const [providerMode, setProviderMode] = useState<'sms_gateway' | 'firebase_phone'>('firebase_phone');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [sentPhoneInfo, setSentPhoneInfo] = useState<{
    e164Phone: string;
    phoneKey: string;
    displayPhone: string;
  } | null>(null);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/otp/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { smsConfigured?: boolean } | null) => {
        if (!cancelled && data && typeof data.smsConfigured === 'boolean') {
          setProviderMode(data.smsConfigured ? 'sms_gateway' : 'firebase_phone');
        }
      })
      .catch(() => {
        // Default safely to firebase_phone if status call is unreachable
      });

    return () => {
      cancelled = true;
      try {
        recaptchaVerifierRef.current?.clear();
      } catch {
        // Ignore cleanup errors
      }
      recaptchaVerifierRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const resetRecaptcha = () => {
    try {
      recaptchaVerifierRef.current?.clear();
    } catch {
      // Ignore clear errors
    }
    recaptchaVerifierRef.current = null;
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (busy || cooldownSec > 0) return;
    setErrorMsg(null);
    setInfoMsg(null);

    let normalized: { e164Phone: string; phoneKey: string; displayPhone: string };
    try {
      normalized = normalizeClientPhone(phoneInput);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ትክክለኛ የስልክ ቁጥር ያስገቡ።');
      return;
    }

    setBusy(true);
    try {
      if (onBeforeSendOtp) {
        await onBeforeSendOtp(normalized.displayPhone, normalized.phoneKey);
      }

      if (providerMode === 'sms_gateway') {
        const resp = await fetch('/api/otp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: normalized.e164Phone, purpose }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          code?: string;
        };
        if (resp.ok && data.ok) {
          setSentPhoneInfo(normalized);
          setStage('enter_code');
          setOtpCode('');
          setCooldownSec(45);
          setInfoMsg(
            `ባለ 6-አኃዝ የማረጋገጫ ኮድ (OTP) ወደ ${normalized.e164Phone} በSMS ተልኳል። እባክዎ ከስልክዎ ላይ ያለውን ኮድ ያስገቡ።`
          );
          return;
        }
        if (data.code !== 'SMS_NOT_CONFIGURED') {
          throw new Error(data.error || 'የማረጋገጫ ኮዱን መላክ አልተቻለም።');
        }
        setProviderMode('firebase_phone');
      }

      // Firebase Phone Auth real SMS path using an isolated secondary app so primary admin session is untouched
      if (!recaptchaContainerRef.current) {
        throw new Error('የreCAPTCHA ማረጋገጫ ቦታ አልተዘጋጀም። እባክዎ ገጹን ያድሱ።');
      }
      resetRecaptcha();

      const otpApp = getIsolatedOtpApp();
      const otpAuth = getAuth(otpApp);
      const verifier = new RecaptchaVerifier(otpAuth, recaptchaContainerRef.current, {
        size: 'normal',
      });
      recaptchaVerifierRef.current = verifier;
      await verifier.render();

      const confirmation = await signInWithPhoneNumber(
        otpAuth,
        normalized.e164Phone,
        verifier
      );
      confirmationResultRef.current = confirmation;
      setSentPhoneInfo(normalized);
      setStage('enter_code');
      setOtpCode('');
      setCooldownSec(45);
      setInfoMsg(
        `ባለ 6-አኃዝ የማረጋገጫ ኮድ (OTP) ወደ ${normalized.e164Phone} በSMS ተልኳል። እባክዎ ኮዱን ከታች ያስገቡ።`
      );
    } catch (err) {
      resetRecaptcha();
      const rawCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      const rawMessage = err instanceof Error ? err.message : String(err || '');

      if (rawCode === 'auth/operation-not-allowed' || rawMessage.includes('operation-not-allowed')) {
        setErrorMsg(
          'በFirebase Console ውስጥ «Authentication → Sign-in method → Phone» ገና አልበራም ወይም በሰርቨር ላይ የAfroMessage/Twilio SMS ቁልፍ አልተሞላም። እባክዎ ለአስተዳዳሪው ያሳውቁ።'
        );
      } else if (rawCode === 'auth/unauthorized-domain') {
        setErrorMsg(
          'ይህ ዶሜይን በFirebase Console (Authentication → Settings → Authorized domains) ውስጥ ስላልተጨመረ የSMS OTP መላክ አልተቻለም።'
        );
      } else if (rawCode === 'auth/captcha-check-failed') {
        setErrorMsg('የreCAPTCHA ማረጋገጫው አልተሳካም። እባክዎ «I am not a robot» የሚለውን በትክክል አረጋግጠው እንደገና ይሞክሩ።');
      } else if (rawCode === 'auth/too-many-requests') {
        setErrorMsg('በዚህ ስልክ ቁጥር ብዙ ሙከራዎች ተደርገዋል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።');
      } else if (rawCode === 'auth/invalid-phone-number') {
        setErrorMsg('የስልክ ቁጥሩ ቅርጸት ትክክል አይደለም (ለምሳሌ፡ 0912345678 ወይም +251912345678)።');
      } else {
        setErrorMsg(rawMessage || 'የማረጋገጫ ኮድ (OTP) መላክ አልተቻለም።');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !sentPhoneInfo) return;
    const cleanCode = otpCode.replace(/[^\d]/g, '').trim();
    if (cleanCode.length !== 6) {
      setErrorMsg('እባክዎ ወደ ስልክዎ የተላከውን ባለ 6-አኃዝ ኮድ በትክክል ያስገቡ።');
      return;
    }

    setErrorMsg(null);
    setBusy(true);
    try {
      if (providerMode === 'sms_gateway') {
        const resp = await fetch('/api/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: sentPhoneInfo.e164Phone,
            code: cleanCode,
            purpose,
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          verified?: boolean;
          verificationProof?: string;
          error?: string;
        };
        if (!resp.ok || !data.verified || !data.verificationProof) {
          throw new Error(data.error || 'ያስገቡት የማረጋገጫ ኮድ ትክክል አይደለም።');
        }
        onVerified({
          e164Phone: sentPhoneInfo.e164Phone,
          displayPhone: sentPhoneInfo.displayPhone,
          phoneKey: sentPhoneInfo.phoneKey,
          method: 'sms_gateway',
          verificationProof: data.verificationProof,
        });
        return;
      }

      if (!confirmationResultRef.current) {
        throw new Error('የOTP ክፍለ-ጊዜ ተቋርጧል። እባክዎ ኮዱን እንደገና ይላኩ።');
      }
      const cred = await confirmationResultRef.current.confirm(cleanCode);
      const confirmedNumber = cred.user.phoneNumber || sentPhoneInfo.e164Phone;
      const otpAuth = getAuth(getIsolatedOtpApp());
      await signOut(otpAuth).catch(() => {});
      const secondaryApp = getApps().find((a) => a.name === 'dtkm-otp-verifier');
      if (secondaryApp) {
        await deleteApp(secondaryApp).catch(() => {});
      }

      onVerified({
        e164Phone: confirmedNumber,
        displayPhone: sentPhoneInfo.displayPhone,
        phoneKey: sentPhoneInfo.phoneKey,
        method: 'firebase_phone',
        verificationProof: `firebase_phone:${cred.user.uid}`,
      });
    } catch (err) {
      const rawCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (rawCode === 'auth/invalid-verification-code') {
        setErrorMsg('ያስገቡት የማረጋገጫ ኮድ ትክክል አይደለም። እባክዎ SMSዎን አይተው በትክክል ያስገቡ።');
      } else if (rawCode === 'auth/code-expired') {
        setErrorMsg('የማረጋገጫ ኮዱ ጊዜው አልፏል። እባክዎ አዲስ ኮድ በድጋሚ ይላኩ።');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'ኮዱን ማረጋገጥ አልተቻለም።');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FBF4E2] border border-[#C9973E]/60 rounded-lg p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
          <span className="text-[#8B1E1E] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ደረጃ 1 ከ 2 — የስልክ ቁጥር OTP ማረጋገጫ</span>
          </span>
          <span className="text-[#5C4E3D]">ደረጃ 2 → ዋናው የምዝገባ ቅጽ</span>
        </div>
        <h3 className="text-sm sm:text-base font-bold text-[#0B53A6]">{title}</h3>
        <p className="text-xs text-[#4A3E31] leading-relaxed">{subtitle}</p>
      </div>

      {errorMsg && (
        <div className="border border-[#8B1E1E]/35 bg-[#FDF2F2] text-[#8B1E1E] rounded-md text-xs p-3 leading-relaxed flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {infoMsg && (
        <div className="border border-emerald-300 bg-emerald-50 text-emerald-900 rounded-md text-xs p-3 leading-relaxed flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
          <span>{infoMsg}</span>
        </div>
      )}

      {stage === 'enter_phone' ? (
        <form onSubmit={handleSendOtp} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">
              የሚመዘገቡበት ትክክለኛ ስልክ ቁጥር *
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="0912345678 ወይም +251912345678"
                className="min-h-[44px] w-full pl-9 pr-3 py-2.5 text-sm font-mono tabular-nums bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-[#6B5A45] mt-1">
              በ09 ወይም በ07 የሚጀምር የኢትዮጵያ ስልክ ቁጥር ሲያስገቡ በራሱ ወደ +251 ይቀየራል።
            </p>
          </div>

          {providerMode === 'firebase_phone' && (
            <div className="flex justify-center py-1">
              <div ref={recaptchaContainerRef} />
            </div>
          )}

          <button
            type="submit"
            disabled={busy || cooldownSec > 0}
            className="min-h-[46px] w-full py-2.5 px-4 text-sm font-bold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {busy
                ? 'የማረጋገጫ ኮድ በመላክ ላይ...'
                : cooldownSec > 0
                ? `እንደገና ለመላክ ${cooldownSec} ሰከንድ ይጠብቁ`
                : 'የማረጋገጫ ኮድ (OTP) ላክ'}
            </span>
          </button>

          {onSwitchToLogin && (
            <div className="pt-2 border-t border-[#DFCFAF] flex justify-end">
              <button
                type="button"
                onClick={onSwitchToLogin}
                className="text-xs font-bold text-[#0B53A6] hover:underline cursor-pointer"
              >
                ቀድሞ ተመዝግበዋል? ወደ መግቢያ ይሂዱ →
              </button>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF7] border border-[#D4C29E] rounded-md px-3 py-2 text-xs">
            <span className="font-mono font-bold text-[#0B53A6]">
              ስልክ፡ {sentPhoneInfo?.e164Phone}
            </span>
            <button
              type="button"
              onClick={() => {
                setStage('enter_phone');
                setOtpCode('');
                setErrorMsg(null);
                setInfoMsg(null);
                resetRecaptcha();
              }}
              className="text-[#8B1E1E] font-semibold hover:underline cursor-pointer"
            >
              ስልክ ቁጥር ቀይር
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">
              በSMS የደረሰዎት ባለ 6-አኃዝ ኮድ (OTP) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
              placeholder="123456"
              className="min-h-[48px] w-full px-4 py-2.5 text-center text-xl tracking-[0.45em] font-mono font-bold bg-[#FFFDF7] border border-[#D4C29E] rounded-md focus:border-[#0B53A6] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy || otpCode.length !== 6}
            className="min-h-[46px] w-full py-2.5 px-4 text-sm font-bold bg-[#8B1E1E] text-white rounded-md hover:bg-[#6E1717] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{busy ? 'ኮዱን በማረጋገጥ ላይ...' : 'ኮዱን አረጋግጥና ወደሚቀጥለው ቅጽ ቀጥል'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
            <button
              type="button"
              disabled={busy || cooldownSec > 0}
              onClick={() => {
                setStage('enter_phone');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="text-[#0B53A6] font-semibold inline-flex items-center gap-1 hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {cooldownSec > 0
                  ? `ኮዱ ካልደረሰዎት (${cooldownSec} ሰከንድ)`
                  : 'ኮዱ ካልደረሰዎት እንደገና ይላኩ'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
