import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Eye,
  ImagePlus,
  Landmark,
  Receipt,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import {
  checkPaymentTransactionKeyStatus,
  createStudentPaymentSubmission,
  markStudentAlertRead,
} from '../../services/firestoreService';
import {
  ContributionCategory,
  ContributionPaymentMethod,
  MemberContribution,
  MonthlyDuesConfig,
  PaymentSubmissionChannel,
  StudentAlert,
  StudentPaymentSubmission,
  StudentSession,
} from '../../types';
import {
  computeMonthlyPaymentReminderStatus,
  formatIsoToEthiopianAm,
} from '../../utils/ethiopianCalendar';
import { downloadContributionReceiptPdf } from '../../utils/pdfGenerator';
import {
  compressPaymentScreenshot,
  normalizeTransactionIdKey,
} from '../../utils/validation';

interface StudentContributionsPanelProps {
  studentSession?: StudentSession | null;
  contributions: MemberContribution[];
  paymentSubmissions?: StudentPaymentSubmission[];
  paymentAlerts?: StudentAlert[];
  monthlyDuesConfig?: MonthlyDuesConfig | null;
}

const CATEGORY_LABELS: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ የአባልነት መዋጮ',
  charity_offering: 'የበጎ አድራጎት / ድጋፍ',
  feast_contribution: 'የበዓልና ጉባኤ መዋጮ',
  building_support: 'የልማት እና ህንጻ አስተዋጽኦ',
  other: 'ሌላ መንፈሳዊ አስተዋጽኦ',
};

const METHOD_LABELS: Record<ContributionPaymentMethod, string> = {
  cash: 'ጥሬ ገንዘብ',
  telebirr: 'ቴሌብር',
  bank_transfer: 'ባንክ ዝውውር',
  other: 'ሌላ',
};

const CHANNEL_LABELS: Record<PaymentSubmissionChannel, string> = {
  telebirr: 'ቴሌብር (Telebirr)',
  cbe_bank: 'የኢትዮጵያ ንግድ ባንክ (CBE)',
  cbe_birr: 'CBE Birr',
  abyssinia_bank: 'አቢሲኒያ ባንክ (BOA)',
  other: 'ሌላ ባንክ / መንገድ',
};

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

export function StudentContributionsPanel({
  studentSession = null,
  contributions,
  paymentSubmissions = [],
  paymentAlerts = [],
  monthlyDuesConfig = null,
}: StudentContributionsPanelProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Student Payment Submission Form State
  const [academicYear, setAcademicYear] = useState('2019 ዓ.ም.');
  const [selectedMonth, setSelectedMonth] = useState('ኅዳር');
  const [customMonth, setCustomMonth] = useState('');
  const [amountEtb, setAmountEtb] = useState<number>(100);
  const [paymentChannel, setPaymentChannel] =
    useState<PaymentSubmissionChannel>('telebirr');
  const [transactionId, setTransactionId] = useState('');
  const [txCheckWarning, setTxCheckWarning] = useState<string | null>(null);
  const [txChecking, setTxChecking] = useState(false);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotBusy, setScreenshotBusy] = useState(false);
  const [studentNote, setStudentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Lightbox & Read-alert state
  const [previewSubmission, setPreviewSubmission] =
    useState<StudentPaymentSubmission | null>(null);
  const [markingAlertId, setMarkingAlertId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const totalEtb = contributions.reduce((sum, c) => sum + (c.amountEtb || 0), 0);
    const duesCount = contributions.filter((c) => c.category === 'monthly_dues').length;
    const pendingCount = paymentSubmissions.filter((p) => p.status === 'pending').length;
    return { totalEtb, count: contributions.length, duesCount, pendingCount };
  }, [contributions, paymentSubmissions]);

  const reminderStatus = useMemo(
    () =>
      computeMonthlyPaymentReminderStatus({
        contributions,
        paymentSubmissions,
        config: monthlyDuesConfig,
      }),
    [monthlyDuesConfig, contributions, paymentSubmissions]
  );

  const handleDownload = async (contrib: MemberContribution) => {
    setDownloadingId(contrib.id);
    setErrorMsg(null);
    try {
      await downloadContributionReceiptPdf(contrib);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ደረሰኙን ማውረድ አልተቻለም።');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setScreenshotBusy(true);
    try {
      const compressed = await compressPaymentScreenshot(file);
      setScreenshotDataUrl(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'የScreenshot ፋይሉን መጫን አልተቻለም።'
      );
    } finally {
      setScreenshotBusy(false);
      e.target.value = '';
    }
  };

  const verifyTransactionIdAvailability = async (rawValue: string): Promise<boolean> => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setTxCheckWarning(null);
      return true;
    }
    let normalized = '';
    try {
      normalized = normalizeTransactionIdKey(trimmed);
    } catch {
      setTxCheckWarning(null);
      return true;
    }

    const ownDuplicate = paymentSubmissions.find(
      (p) => p.txKey === normalized && p.status !== 'rejected'
    );
    if (ownDuplicate) {
      setTxCheckWarning(
        ownDuplicate.status === 'approved'
          ? `ይህ Transaction ID (${normalized}) ቀድሞውኑ ለ${ownDuplicate.monthLabelAm} ጸድቆ ደረሰኝ ተቆርጦበታል።`
          : `ይህ Transaction ID (${normalized}) ቀድሞውኑ ለ${ownDuplicate.monthLabelAm} ተልኮ በመረጋገጥ ላይ ነው።`
      );
      return false;
    }

    setTxChecking(true);
    try {
      const { lock } = await checkPaymentTransactionKeyStatus(trimmed);
      if (lock) {
        setTxCheckWarning(
          lock.status === 'approved'
            ? 'ይህ Transaction ID አስቀድሞ በሌላ ክፍያ ተረጋግጦ የጸደቀ ነው፤ በድጋሚ ማስገባት አይቻልም።'
            : 'ይህ Transaction ID አስቀድሞ በሌላ ተማሪ ተልኮ በማረጋገጥ ሂደት ላይ ነው፤ በድጋሚ ማስገባት አይቻልም።'
        );
        return false;
      }
      setTxCheckWarning(null);
      return true;
    } catch {
      setTxCheckWarning(null);
      return true;
    } finally {
      setTxChecking(false);
    }
  };

  const handleSubmitPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentSession || studentSession.status !== 'approved') {
      setErrorMsg('የክፍያ ማስረጃ ለመላክ በጸደቀ የተማሪ መለያ መግባት አለብዎት።');
      return;
    }
    setErrorMsg(null);
    setNoticeMsg(null);

    const effectiveMonth =
      selectedMonth === '__custom__'
        ? customMonth.trim()
        : `${selectedMonth} ${academicYear.trim()}`.trim();

    if (!effectiveMonth || effectiveMonth.length < 2) {
      setErrorMsg('እባክዎ የሚከፍሉበትን ወር ይምረጡ ወይም ይጻፉ።');
      return;
    }
    if (!screenshotDataUrl) {
      setErrorMsg('እባክዎ የክፍያውን Screenshot ፎቶ ያስገቡ።');
      return;
    }

    setSubmitting(true);
    try {
      const available = await verifyTransactionIdAvailability(transactionId);
      if (!available) {
        setSubmitting(false);
        return;
      }
      await createStudentPaymentSubmission({
        academicYear: academicYear.trim(),
        monthLabelAm: effectiveMonth,
        amountEtb,
        paymentChannel,
        transactionId: transactionId.trim(),
        screenshotDataUrl,
        studentNote: studentNote.trim(),
        studentUid: studentSession.uid,
        studentName: studentSession.fullName,
        baptismalName: studentSession.baptismalName || '',
        classLevel: studentSession.ageGroup,
      });
      setTransactionId('');
      setTxCheckWarning(null);
      setScreenshotDataUrl('');
      setStudentNote('');
      setCustomMonth('');
      setNoticeMsg(
        `የ${effectiveMonth} (${amountEtb.toLocaleString()} ብር) የክፍያ ማስረጃዎ በተሳካ ሁኔታ ተልኳል። የፋይናንስ ክፍል ገንዘቡ መግባቱን ሲያረጋግጥ ወዲያውኑ መልእክት ይደርስዎታል።`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'የክፍያ ማስረጃውን መላክ አልተቻለም።'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact KPI Summary Bar */}
      <div className="pb-4 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#143A6B]">
            ወርሐዊ መዋጮ እና ክፍያ
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            በባንክ ወይም ቴሌብር የከፈሉትን Transaction ID እና Screenshot ይላኩ።
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">የጸደቀ</span>
            <span className="font-mono text-lg font-bold tabular-nums text-[#0B53A6]">
              {summary.totalEtb.toLocaleString()} ብር
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">በመረጋገጥ ላይ</span>
            <span className="font-mono text-lg font-bold tabular-nums text-amber-700">
              {summary.pendingCount}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[#5C4E3D] block">ደረሰኞች</span>
            <span className="font-mono text-lg font-bold tabular-nums text-emerald-700">
              {summary.count}
            </span>
          </div>
        </div>
      </div>

      {/* 5-Day Advance Monthly Payment Reminder Banner */}
      {reminderStatus.shouldNotifyAdvance && (
        <div className="rounded-lg border border-amber-400 bg-amber-50/90 text-amber-950 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BellRing className="w-5 h-5 text-[#8B1E1E] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-[#8B1E1E]">
                ❖ የወርሃዊ ክፍያ ማሳሰቢያ — {reminderStatus.targetMonthLabelAm}
              </p>
              <p className="text-xs leading-relaxed">
                የ{reminderStatus.targetMonthLabelAm} ወርሃዊ ክፍያ የመጨረሻ ቀን ({reminderStatus.dueDateEthAm}) እየደረሰ ነው።{' '}
                <span className="font-mono font-bold tabular-nums">
                  ({reminderStatus.monthlyAmountEtb} ብር · በየወሩ {reminderStatus.dueDayOfMonth} ቀን)
                </span>
              </p>
            </div>
          </div>
          <div className="text-[11px] font-semibold inline-flex items-center gap-1.5 text-amber-900 shrink-0">
            <Calendar className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {reminderStatus.daysUntilDue > 0
                ? `${reminderStatus.daysUntilDue} ቀን ቀርቷል`
                : reminderStatus.daysUntilDue === 0
                ? 'ዛሬ የመጨረሻ ቀን'
                : `${Math.abs(reminderStatus.daysUntilDue)} ቀን አልፏል`}
            </span>
          </div>
        </div>
      )}

      {/* Targeted Payment Approval / Rejection / Due Reminder Alerts */}
      {paymentAlerts.length > 0 && (
        <div className="space-y-2.5">
          {paymentAlerts.slice(0, 4).map((alert) => {
            const isApproved = alert.alertType === 'payment_approved';
            const isDueReminder = alert.alertType === 'monthly_due_reminder';
            return (
              <div
                key={alert.id}
                className={`rounded-lg border p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  isApproved
                    ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                    : isDueReminder
                    ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                    : 'bg-[#FDF2F2] border-[#8B1E1E]/40 text-[#5C1212]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    {isApproved ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : isDueReminder ? (
                      <BellRing className="w-4 h-4 text-amber-800 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#8B1E1E] shrink-0" />
                    )}
                    <span>{alert.title}</span>
                    {!alert.isRead && (
                      <span className="text-[11px] font-semibold underline">
                        አዲስ
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed">{alert.message}</p>
                  <p className="text-[11px] opacity-75 inline-flex items-center gap-1">
                    <Bell className="w-3 h-3" />
                    <span>ከ፡ {alert.senderName}</span>
                  </p>
                </div>
                {!alert.isRead && (
                  <button
                    type="button"
                    disabled={markingAlertId === alert.id}
                    onClick={async () => {
                      setMarkingAlertId(alert.id);
                      try {
                        await markStudentAlertRead(alert.id);
                      } catch {
                        // ignore transient read mark error
                      } finally {
                        setMarkingAlertId(null);
                      }
                    }}
                    className="px-3 py-1.5 text-[11px] font-semibold bg-white border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#FBF4E2] shrink-0 cursor-pointer"
                  >
                    {markingAlertId === alert.id ? '...' : '✓ አንብቤያለሁ'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div className="bg-[#FDF2F2] border border-[#8B1E1E]/40 text-[#8B1E1E] rounded-md px-4 py-3 text-xs sm:text-sm">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-md px-4 py-3 text-xs sm:text-sm flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>{noticeMsg}</span>
        </div>
      )}

      {/* Self-Service Monthly Payment Submission Form */}
      {studentSession && studentSession.status === 'approved' && (
        <form
          onSubmit={handleSubmitPaymentProof}
          className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3">
            <h4 className="text-sm font-bold text-[#143A6B] flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#0B53A6]" />
              <span>አዲስ የክፍያ ማስረጃ ላክ</span>
            </h4>
            <span className="text-[11px] text-[#5C4E3D]">
              አንድ Transaction ID በድጋሚ አይቀበልም
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                የትምህርት ዓመት *
              </label>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="ለምሳሌ፡ 2019 ዓ.ም."
                className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                የሚከፍሉበት ወር *
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md"
              >
                {ETHIOPIAN_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                <option value="__custom__">ሌላ (በእጅ ለመጻፍ)</option>
              </select>
              {selectedMonth === '__custom__' && (
                <input
                  type="text"
                  required
                  value={customMonth}
                  onChange={(e) => setCustomMonth(e.target.value)}
                  placeholder="የወሩን ስም ይጻፉ..."
                  className="mt-2 w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                የተከፈለው የብር መጠን (ETB) *
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={amountEtb}
                onChange={(e) => setAmountEtb(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                ክፍያ የተፈጸመበት አካውንት *
              </label>
              <select
                value={paymentChannel}
                onChange={(e) =>
                  setPaymentChannel(e.target.value as PaymentSubmissionChannel)
                }
                className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md"
              >
                {(Object.keys(CHANNEL_LABELS) as PaymentSubmissionChannel[]).map((ch) => (
                  <option key={ch} value={ch}>
                    {CHANNEL_LABELS[ch]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                Transaction ID / Reference Number *
              </label>
              <input
                type="text"
                required
                value={transactionId}
                onChange={(e) => {
                  setTransactionId(e.target.value);
                  if (txCheckWarning) setTxCheckWarning(null);
                }}
                onBlur={() => {
                  void verifyTransactionIdAvailability(transactionId);
                }}
                placeholder="ለምሳሌ፡ FT25312ABC99 ወይም BI91XY442"
                className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md font-mono uppercase tracking-wide"
              />
              {txChecking && (
                <p className="text-[11px] text-[#5C4E3D] mt-1">
                  Transaction ID በመፈተሽ ላይ...
                </p>
              )}
              {txCheckWarning && (
                <p className="text-[11px] text-[#8B1E1E] font-semibold mt-1 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{txCheckWarning}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-[#4A3E31]">
                የክፍያው Screenshot (ደረሰኝ ፎቶ) *
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {screenshotBusy
                      ? 'ምስሉን በማዘጋጀት ላይ...'
                      : screenshotDataUrl
                      ? 'Screenshot ቀይር'
                      : 'Screenshot ምስል ምረጥ'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleScreenshotChange(e)}
                    className="hidden"
                  />
                </label>
                {screenshotDataUrl && (
                  <button
                    type="button"
                    onClick={() => setScreenshotDataUrl('')}
                    className="text-xs text-[#8B1E1E] hover:underline cursor-pointer"
                  >
                    አጥፋ
                  </button>
                )}
              </div>
              {screenshotDataUrl ? (
                <div className="mt-2 inline-block border border-[#D4C29E] rounded-md p-1.5 bg-white">
                  <img
                    src={screenshotDataUrl}
                    alt="የክፍያ Screenshot ቅድመ እይታ"
                    className="max-h-44 w-auto object-contain rounded"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-[#5C4E3D]">
                  የባንክ ወይም የቴሌብር ክፍያ ማረጋገጫ Screenshot በግልጽ የሚታይ ፎቶ ይምረጡ።
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ተጨማሪ ማስታወሻ (አማራጭ)
                </label>
                <textarea
                  rows={3}
                  value={studentNote}
                  onChange={(e) => setStudentNote(e.target.value)}
                  maxLength={300}
                  placeholder="ለምሳሌ፡ የላከው ስም / ስልክ ወይም ተጨማሪ መግለጫ..."
                  className="w-full px-3 py-2 text-xs bg-[#FBF4E2]/60 border border-[#D4C29E] rounded-md"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || screenshotBusy || Boolean(txCheckWarning)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-55 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'በመላክ ላይ...' : 'የክፍያ ማስረጃውን ላክ'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Student Submitted Payment Proofs History */}
      {paymentSubmissions.length > 0 && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              <span>የተላኩ የክፍያ ማስረጃዎች ({paymentSubmissions.length})</span>
            </span>
            <span className="text-[11px] text-[#5C4E3D]">
              ሁኔታው ሲጸድቅ ከታች ይፋዊ PDF ደረሰኝ ይዘጋጃል
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FBF4E2]/60 text-[11px] uppercase text-[#5C4E3D] border-b border-[#DFCFAF]">
                <tr>
                  <th className="px-4 py-2.5">ወር / ዓመት</th>
                  <th className="px-4 py-2.5">Transaction ID</th>
                  <th className="px-4 py-2.5">መንገድ</th>
                  <th className="px-4 py-2.5 text-right">መጠን (ብር)</th>
                  <th className="px-4 py-2.5">ሁኔታ እና መልስ</th>
                  <th className="px-4 py-2.5 text-right">Screenshot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3C8]">
                {paymentSubmissions.map((sub) => {
                  const statusLabel =
                    sub.status === 'approved'
                      ? '✓ ጸድቋል'
                      : sub.status === 'rejected'
                      ? '✕ ውድቅ ተደርጓል'
                      : '◷ በመረጋገጥ ላይ';
                  const statusCls =
                    sub.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : sub.status === 'rejected'
                      ? 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/40'
                      : 'bg-amber-50 text-amber-800 border-amber-300';
                  return (
                    <tr key={sub.id} className="hover:bg-[#FBF4E2]/40">
                      <td className="px-4 py-3 font-medium text-[#1F1915]">
                        {sub.monthLabelAm}
                        <span className="block text-[11px] font-mono text-[#5C4E3D]">
                          {sub.academicYear}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#0B53A6] whitespace-nowrap">
                        {sub.transactionId}
                      </td>
                      <td className="px-4 py-3 text-[#5C4E3D] whitespace-nowrap">
                        {CHANNEL_LABELS[sub.paymentChannel]}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#1F1915] tabular-nums whitespace-nowrap">
                        {sub.amountEtb.toLocaleString()} ብር
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${statusCls}`}
                        >
                          {statusLabel}
                        </span>
                        {sub.reviewerNote && (
                          <span className="block text-[11px] text-[#4A3E31] mt-1">
                            {sub.reviewerNote}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewSubmission(sub)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>ይመልከቱ</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Approved Digital Receipts Table */}
      {contributions.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center">
          <Coins className="w-7 h-7 text-[#8B1E1E]/60 mx-auto mb-2" />
          <p className="text-sm font-bold text-[#1F1915]">
            እስካሁን የጸደቀ የመዋጮ ደረሰኝ የለም።
          </p>
          <p className="text-xs text-[#5C4E3D] mt-1">
            ከላይ የላኩት ክፍያ በፋይናንስ ክፍል ሲጸድቅ ወይም በጥሬ ገንዘብ ሲከፍሉ ኦፊሴላዊ PDF ደረሰኝዎ እዚህ ይዘጋጃል።
          </p>
        </div>
      ) : (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-center justify-between">
            <span className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
              <Receipt className="w-4 h-4" />
              <span>የጸደቁ የመዋጮ ደረሰኞች ({contributions.length})</span>
            </span>
            <span className="text-[11px] font-mono text-[#5C4E3D] tabular-nums">
              ወርሃዊ መዋጮ፡ {summary.duesCount} ጊዜ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#FBF4E2]/60 text-[11px] uppercase text-[#5C4E3D] border-b border-[#DFCFAF]">
                <tr>
                  <th className="px-4 py-2.5">ደረሰኝ ቁጥር</th>
                  <th className="px-4 py-2.5">ምድብ</th>
                  <th className="px-4 py-2.5">ወር / ዓላማ</th>
                  <th className="px-4 py-2.5">ዘዴ</th>
                  <th className="px-4 py-2.5">ቀን</th>
                  <th className="px-4 py-2.5 text-right">መጠን (ብር)</th>
                  <th className="px-4 py-2.5 text-right">ደረሰኝ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3C8]">
                {contributions.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FBF4E2]/40">
                    <td className="px-4 py-3 font-mono font-bold text-[#0B53A6] tabular-nums whitespace-nowrap">
                      {item.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-[#1F1915] font-medium">
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="px-4 py-3 text-[#4A3E31]">
                      {item.monthLabel}
                      {item.notes && (
                        <span className="block text-[11px] text-[#5C4E3D]">
                          {item.notes}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#5C4E3D] whitespace-nowrap">
                      {METHOD_LABELS[item.paymentMethod]}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5C4E3D] whitespace-nowrap">
                      {formatIsoToEthiopianAm(item.paidDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#1F1915] tabular-nums whitespace-nowrap">
                      {item.amountEtb.toLocaleString()} ብር
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={downloadingId === item.id}
                        onClick={() => void handleDownload(item)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-md text-[#0B53A6] hover:bg-[#F3E7C9] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {downloadingId === item.id ? 'በማውረድ...' : 'PDF ደረሰኝ'}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Screenshot Preview Lightbox */}
      {previewSubmission && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FFFDF7] border border-[#C9973E] rounded-xl max-w-xl w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <div>
                <h4 className="text-sm font-bold text-[#0B53A6]">
                  የክፍያ Screenshot · {previewSubmission.monthLabelAm}
                </h4>
                <p className="text-xs font-mono text-[#5C4E3D]">
                  Transaction ID: {previewSubmission.transactionId} ·{' '}
                  {previewSubmission.amountEtb.toLocaleString()} ብር
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSubmission(null)}
                className="p-1.5 rounded-md border border-[#D4C29E] text-[#3D3329] hover:bg-[#FBF4E2] cursor-pointer"
                aria-label="ዝጋ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#FBF4E2]/50 border border-[#DFCFAF] rounded-lg p-2 flex items-center justify-center max-h-[65vh] overflow-auto">
              <img
                src={previewSubmission.screenshotDataUrl}
                alt={`Screenshot for ${previewSubmission.transactionId}`}
                className="max-h-[60vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
