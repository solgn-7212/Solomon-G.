import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Coins,
  Download,
  Eye,
  Package,
  Plus,
  Receipt,
  Save,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  approvePaymentSubmission,
  createMemberContribution,
  createSchoolExpense,
  deleteMemberContribution,
  deleteSchoolExpense,
  dispatchMonthlyDueReminders,
  rejectPaymentSubmission,
  saveMonthlyDuesConfig,
} from '../../services/firestoreService';
import {
  ClassLevelKey,
  ContributionCategory,
  ContributionPaymentMethod,
  ExpenseCategory,
  MemberContribution,
  MonthlyDuesConfig,
  PaymentSubmissionChannel,
  PaymentSubmissionStatus,
  PropertyItem,
  PropertyLoan,
  SchoolExpense,
  StudentAccount,
  StudentDirectoryEntry,
  StudentPaymentSubmission,
} from '../../types';
import {
  DEFAULT_MONTHLY_DUES_SETTINGS,
  formatEthiopianDateAm,
  formatIsoToEthiopianAm,
  getCurrentEthiopianMonthLabelAm,
  getEthiopianDateFromJsDate,
  getTodayIsoDate,
  isoDateToEthiopian,
} from '../../utils/ethiopianCalendar';
import { downloadContributionReceiptPdf } from '../../utils/pdfGenerator';
import { EthiopianDateInput } from '../EthiopianDateInput';
import { AdminPropertyLendingSection } from './AdminPropertyLendingSection';

export type FinanceSubTab =
  | 'contributions'
  | 'verifications'
  | 'expenses'
  | 'property'
  | 'summary';

interface AdminContributionsSectionProps {
  user: User;
  contributions: MemberContribution[];
  paymentSubmissions?: StudentPaymentSubmission[];
  expenses?: SchoolExpense[];
  propertyItems?: PropertyItem[];
  propertyLoans?: PropertyLoan[];
  studentAccounts: StudentAccount[];
  studentDirectory: StudentDirectoryEntry[];
  monthlyDuesConfig?: MonthlyDuesConfig | null;
  subTab?: FinanceSubTab;
  onSubTabChange?: (tab: FinanceSubTab) => void;
  preselectedStudentUid?: string | null;
  openContributionFormTick?: number;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const CATEGORY_LABELS: Record<ContributionCategory, string> = {
  monthly_dues: 'ወርሃዊ የአባልነት መዋጮ',
  charity_offering: 'የበጎ አድራጎት / ድጋፍ',
  feast_contribution: 'የበዓልና ጉባኤ መዋጮ',
  building_support: 'የልማት እና ህንጻ አስተዋጽኦ',
  other: 'ሌላ መንፈሳዊ አስተዋጽኦ',
};

const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  teaching_materials: 'የትምህርት ቁሳቁስ እና መጻሕፍት',
  feast_gubae: 'የበዓላትና ጉባኤ ዝግጅት',
  charity_aid: 'የበጎ አድራጎት እና የነዳያን ድጋፍ',
  mezmur_equipment: 'የመዝሙር እና የንዋየ ቅድሳት ዕቃዎች',
  maintenance_utility: 'ጥገና፣ መብራት፣ ውኃ እና ጽዳት',
  other: 'ሌላ የሰንበት ት/ቤት ወጪ',
};

const METHOD_LABELS: Record<ContributionPaymentMethod, string> = {
  cash: 'ጥሬ ገንዘብ (Cash)',
  telebirr: 'ቴሌብር (Telebirr)',
  bank_transfer: 'ባንክ ዝውውር',
  other: 'ሌላ',
};

const CHANNEL_LABELS: Record<PaymentSubmissionChannel, string> = {
  telebirr: 'ቴሌብር (Telebirr)',
  cbe_bank: 'የኢትዮጵያ ንግድ ባንክ (CBE)',
  cbe_birr: 'CBE Birr',
  abyssinia_bank: 'አቢሲኒያ ባንክ (BOA)',
  other: 'ሌላ ባንክ',
};

export function AdminContributionsSection({
  user,
  contributions,
  paymentSubmissions = [],
  expenses = [],
  propertyItems = [],
  propertyLoans = [],
  studentAccounts,
  studentDirectory,
  monthlyDuesConfig = null,
  subTab,
  onSubTabChange,
  preselectedStudentUid = null,
  openContributionFormTick = 0,
  onNotice,
  onError,
}: AdminContributionsSectionProps) {
  const [internalSubTab, setInternalSubTab] = useState<FinanceSubTab>('contributions');
  const activeSubTab = subTab ?? internalSubTab;
  const setActiveSubTab = (next: FinanceSubTab) => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };

  // Contribution state
  const [formOpen, setFormOpen] = useState(false);
  const [studentUid, setStudentUid] = useState('');
  const [category, setCategory] = useState<ContributionCategory>('monthly_dues');
  const [monthLabel, setMonthLabel] = useState(() => getCurrentEthiopianMonthLabelAm());
  const [amountEtb, setAmountEtb] = useState(100);
  const [paymentMethod, setPaymentMethod] = useState<ContributionPaymentMethod>('cash');
  const [paidDate, setPaidDate] = useState(() => getTodayIsoDate());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ContributionCategory>('all');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Expense state
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseCategory, setExpenseCategory] =
    useState<ExpenseCategory>('teaching_materials');
  const [expenseAmountEtb, setExpenseAmountEtb] = useState(500);
  const [expenseMethod, setExpenseMethod] = useState<ContributionPaymentMethod>('cash');
  const [expenseDate, setExpenseDate] = useState(() => getTodayIsoDate());
  const [expenseNotes, setExpenseNotes] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseSearchQuery, setExpenseSearchQuery] = useState('');
  const [expenseCatFilter, setExpenseCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

  // Payment Verification state
  const [verifStatusFilter, setVerifStatusFilter] = useState<'all' | PaymentSubmissionStatus>(
    'all'
  );
  const [verifSearchQuery, setVerifSearchQuery] = useState('');
  const [reviewerNotes, setReviewerNotes] = useState<Record<string, string>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [previewSubmission, setPreviewSubmission] =
    useState<StudentPaymentSubmission | null>(null);

  // Monthly Dues Schedule & 5-Day Advance Reminder State
  const [duesAmount, setDuesAmount] = useState<number>(
    monthlyDuesConfig?.monthlyAmountEtb ?? DEFAULT_MONTHLY_DUES_SETTINGS.monthlyAmountEtb
  );
  const [duesDay, setDuesDay] = useState<number>(
    monthlyDuesConfig?.dueDayOfMonth ?? DEFAULT_MONTHLY_DUES_SETTINGS.dueDayOfMonth
  );
  const [duesLeadDays, setDuesLeadDays] = useState<number>(
    monthlyDuesConfig?.reminderDaysBefore ?? DEFAULT_MONTHLY_DUES_SETTINGS.reminderDaysBefore
  );
  const [duesNote, setDuesNote] = useState<string>(monthlyDuesConfig?.note ?? '');
  const [savingDuesConfig, setSavingDuesConfig] = useState(false);
  const [dispatchingReminders, setDispatchingReminders] = useState(false);

  useEffect(() => {
    if (!monthlyDuesConfig) return;
    setDuesAmount(monthlyDuesConfig.monthlyAmountEtb);
    setDuesDay(monthlyDuesConfig.dueDayOfMonth);
    setDuesLeadDays(monthlyDuesConfig.reminderDaysBefore);
    setDuesNote(monthlyDuesConfig.note || '');
  }, [monthlyDuesConfig]);

  useEffect(() => {
    if (preselectedStudentUid) {
      setStudentUid(preselectedStudentUid);
    }
    if (openContributionFormTick > 0) {
      setFormOpen(true);
    }
  }, [preselectedStudentUid, openContributionFormTick]);

  const approvedMembers = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; fullName: string; baptismalName: string; classLevel: ClassLevelKey }
    >();
    for (const d of studentDirectory) {
      if (d.status !== 'approved') continue;
      map.set(d.studentUid, {
        uid: d.studentUid,
        fullName: d.fullName,
        baptismalName: d.baptismalName || '',
        classLevel: normalizeClassLevel(d.classLevel),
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

  const stats = useMemo(() => {
    const totalEtb = contributions.reduce((s, c) => s + (c.amountEtb || 0), 0);
    const duesEtb = contributions
      .filter((c) => c.category === 'monthly_dues')
      .reduce((s, c) => s + (c.amountEtb || 0), 0);
    const digitalEtb = contributions
      .filter((c) => c.paymentMethod === 'telebirr' || c.paymentMethod === 'bank_transfer')
      .reduce((s, c) => s + (c.amountEtb || 0), 0);
    return { totalEtb, duesEtb, digitalEtb, count: contributions.length };
  }, [contributions]);

  const expenseStats = useMemo(() => {
    const totalEtb = expenses.reduce((s, e) => s + (e.amountEtb || 0), 0);
    const teachingGearEtb = expenses
      .filter((e) => e.category === 'teaching_materials' || e.category === 'mezmur_equipment')
      .reduce((s, e) => s + (e.amountEtb || 0), 0);
    const charityFeastEtb = expenses
      .filter((e) => e.category === 'charity_aid' || e.category === 'feast_gubae')
      .reduce((s, e) => s + (e.amountEtb || 0), 0);
    return { totalEtb, teachingGearEtb, charityFeastEtb, count: expenses.length };
  }, [expenses]);

  const filteredContributions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contributions.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.receiptNumber.toLowerCase().includes(q) ||
        c.monthLabel.toLowerCase().includes(q)
      );
    });
  }, [contributions, catFilter, searchQuery]);

  const filteredExpenses = useMemo(() => {
    const q = expenseSearchQuery.trim().toLowerCase();
    return expenses.filter((e) => {
      if (expenseCatFilter !== 'all' && e.category !== expenseCatFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.voucherNumber.toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    });
  }, [expenses, expenseCatFilter, expenseSearchQuery]);

  const paymentStats = useMemo(() => {
    const pending = paymentSubmissions.filter((p) => p.status === 'pending');
    const approved = paymentSubmissions.filter((p) => p.status === 'approved');
    const rejected = paymentSubmissions.filter((p) => p.status === 'rejected');
    const approvedEtb = approved.reduce((s, p) => s + (p.amountEtb || 0), 0);
    return {
      pendingCount: pending.length,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      approvedEtb,
    };
  }, [paymentSubmissions]);

  const submissionsByTxKey = useMemo(() => {
    const map = new Map<string, StudentPaymentSubmission[]>();
    for (const item of paymentSubmissions) {
      const list = map.get(item.txKey) ?? [];
      list.push(item);
      map.set(item.txKey, list);
    }
    return map;
  }, [paymentSubmissions]);

  const filteredPaymentSubmissions = useMemo(() => {
    const q = verifSearchQuery.trim().toLowerCase();
    return paymentSubmissions
      .filter((p) => {
        if (verifStatusFilter !== 'all' && p.status !== verifStatusFilter) return false;
        if (!q) return true;
        return (
          p.studentName.toLowerCase().includes(q) ||
          p.transactionId.toLowerCase().includes(q) ||
          p.txKey.toLowerCase().includes(q) ||
          p.monthLabelAm.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order = { pending: 0, approved: 1, rejected: 2 };
        return order[a.status] - order[b.status];
      });
  }, [paymentSubmissions, verifStatusFilter, verifSearchQuery]);

  const summaryReport = useMemo(() => {
    const totalIncome = stats.totalEtb;
    const totalExpense = expenseStats.totalEtb;
    const netBalance = totalIncome - totalExpense;

    const incomeByCat = (Object.keys(CATEGORY_LABELS) as ContributionCategory[]).map((key) => {
      const amount = contributions
        .filter((c) => c.category === key)
        .reduce((s, c) => s + (c.amountEtb || 0), 0);
      return {
        key,
        label: CATEGORY_LABELS[key],
        amount,
        pct: totalIncome > 0 ? Math.round((amount / totalIncome) * 100) : 0,
      };
    });

    const expenseByCat = (Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((key) => {
      const amount = expenses
        .filter((e) => e.category === key)
        .reduce((s, e) => s + (e.amountEtb || 0), 0);
      return {
        key,
        label: EXPENSE_CATEGORY_LABELS[key],
        amount,
        pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
      };
    });

    const monthMap = new Map<
      string,
      { monthKey: string; month: string; income: number; expense: number; receipts: number; vouchers: number }
    >();

    const toEthMonthKeyAndLabel = (isoDate?: string): { key: string; label: string } => {
      const eth = isoDateToEthiopian(isoDate);
      if (!eth) return { key: '0000-00', label: 'ያልተገለጸ' };
      return {
        key: `${eth.year}-${String(eth.month).padStart(2, '0')}`,
        label: `${eth.monthName} ${eth.year} ዓ.ም.`,
      };
    };

    for (const c of contributions) {
      const { key, label } = toEthMonthKeyAndLabel(c.paidDate);
      const entry = monthMap.get(key) ?? {
        monthKey: key,
        month: label,
        income: 0,
        expense: 0,
        receipts: 0,
        vouchers: 0,
      };
      entry.income += c.amountEtb || 0;
      entry.receipts += 1;
      monthMap.set(key, entry);
    }

    for (const ex of expenses) {
      const { key, label } = toEthMonthKeyAndLabel(ex.expenseDate);
      const entry = monthMap.get(key) ?? {
        monthKey: key,
        month: label,
        income: 0,
        expense: 0,
        receipts: 0,
        vouchers: 0,
      };
      entry.expense += ex.amountEtb || 0;
      entry.vouchers += 1;
      monthMap.set(key, entry);
    }

    const monthlyRows = Array.from(monthMap.values()).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    );

    return {
      totalIncome,
      totalExpense,
      netBalance,
      incomeByCat,
      expenseByCat,
      monthlyRows,
    };
  }, [contributions, expenses, stats.totalEtb, expenseStats.totalEtb]);

  const handleRecordContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    const member = approvedMembers.find((m) => m.uid === studentUid);
    if (!member) {
      onError?.('እባክዎ አባል / ተማሪ ይምረጡ።');
      return;
    }
    setSaving(true);
    try {
      const seq = String(contributions.length + 1).padStart(4, '0');
      const tail = String(Date.now()).slice(-3);
      const receiptNumber = `DTKM-REC-${seq}${tail}`;
      await createMemberContribution(user.uid, {
        receiptNumber,
        studentUid: member.uid,
        studentName: member.fullName,
        baptismalName: member.baptismalName,
        classLevel: member.classLevel,
        category,
        monthLabel,
        amountEtb,
        paymentMethod,
        paidDate,
        notes,
        recordedByName: user.displayName || user.email || 'የንብረትና ሂሳብ ክፍል',
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
      });
      setNotes('');
      setFormOpen(false);
      onNotice?.(
        `ለ${member.fullName} የ${amountEtb.toLocaleString()} ብር መዋጮ ተመዝግቦ ደረሰኝ (${receiptNumber}) ተዘጋጅቷል።`
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'መዋጮውን መመዝገብ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle.trim()) {
      onError?.('እባክዎ የወጪውን መግለጫ / ርዕስ ያስገቡ።');
      return;
    }
    setSavingExpense(true);
    try {
      const seq = String(expenses.length + 1).padStart(4, '0');
      const tail = String(Date.now()).slice(-3);
      const voucherNumber = `DTKM-EXP-${seq}${tail}`;
      await createSchoolExpense(user.uid, {
        voucherNumber,
        title: expenseTitle.trim(),
        category: expenseCategory,
        amountEtb: expenseAmountEtb,
        paymentMethod: expenseMethod,
        expenseDate,
        notes: expenseNotes.trim(),
        recordedByName: user.displayName || user.email || 'የንብረትና ሂሳብ ክፍል',
        staffEmails: [user.email || '', BOOTSTRAPPED_ADMIN_EMAIL].filter(Boolean),
      });
      setExpenseTitle('');
      setExpenseNotes('');
      setExpenseFormOpen(false);
      onNotice?.(
        `የ«${expenseTitle.trim()}» ${expenseAmountEtb.toLocaleString()} ብር ወጪ በሰነድ ቁጥር (${voucherNumber}) ተመዝግቧል።`
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ወጪውን መመዝገብ አልተቻለም።');
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDownloadReceipt = async (item: MemberContribution) => {
    setDownloadingId(item.id);
    try {
      await downloadContributionReceiptPdf(item);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ደረሰኙን ማውረድ አልተቻለም።');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveDuesConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDuesConfig(true);
    try {
      await saveMonthlyDuesConfig({
        monthlyAmountEtb: Number(duesAmount),
        dueDayOfMonth: Number(duesDay),
        reminderDaysBefore: Number(duesLeadDays),
        note: duesNote.trim(),
        updatedByUid: user.uid,
        updatedByName: user.displayName || user.email || 'የፋይናንስ ክፍል',
      });
      onNotice?.(
        `የወርሃዊ ክፍያ ቀን ቅንብር (${duesAmount} ብር · በየወሩ ${duesDay} ቀን · ከ${duesLeadDays} ቀን በፊት ማሳሰቢያ) ተቀምጧል።`
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ቅንብሩን ማስቀመጥ አልተቻለም።');
    } finally {
      setSavingDuesConfig(false);
    }
  };

  const handleDispatchDueReminders = async () => {
    setDispatchingReminders(true);
    try {
      const effectiveCfg: MonthlyDuesConfig = {
        id: 'monthlyDues',
        monthlyAmountEtb: Number(duesAmount) || DEFAULT_MONTHLY_DUES_SETTINGS.monthlyAmountEtb,
        dueDayOfMonth: Number(duesDay) || DEFAULT_MONTHLY_DUES_SETTINGS.dueDayOfMonth,
        reminderDaysBefore: Number(duesLeadDays) || DEFAULT_MONTHLY_DUES_SETTINGS.reminderDaysBefore,
        note: duesNote.trim(),
        updatedByUid: user.uid,
        updatedByName: user.displayName || user.email || 'የፋይናንስ ክፍል',
      };
      const result = await dispatchMonthlyDueReminders({
        senderUid: user.uid,
        senderName: user.displayName || 'የፋይናንስ ክፍል',
        students: studentAccounts,
        contributions,
        paymentSubmissions,
        config: effectiveCfg,
      });
      onNotice?.(
        `የወርሃዊ ክፍያ ማሳሰቢያ ተልኳል፦ ${result.sentCount} ተማሪዎች/ወላጆች ተልኮላቸዋል (${result.alreadyPaidCount} ቀድመው ከፍለዋል፣ ${result.skippedCount} ከ${effectiveCfg.reminderDaysBefore} ቀን መስኮት ውጭ ናቸው)።`
      );
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'ማሳሰቢያ መላክ አልተቻለም።');
    } finally {
      setDispatchingReminders(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 3-Tab Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Finance Sections"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'contributions'}
            onClick={() => setActiveSubTab('contributions')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'contributions'
                ? 'bg-[#143A6B] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>የአባላት መዋጮ (ገቢ)</span>
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {contributions.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'verifications'}
            onClick={() => setActiveSubTab('verifications')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'verifications'
                ? 'bg-[#8B1E1E] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>የተማሪ ክፍያ ማረጋገጫ</span>
            <span
              className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                paymentStats.pendingCount > 0 && activeSubTab !== 'verifications'
                  ? 'bg-[#8B1E1E] text-white'
                  : 'opacity-85'
              }`}
            >
              {paymentStats.pendingCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'expenses'}
            onClick={() => setActiveSubTab('expenses')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'expenses'
                ? 'bg-[#143A6B] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <TrendingDown className="w-3.5 h-3.5" />
            <span>የት/ቤት ወጪዎች (ወጪ)</span>
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {expenses.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'property'}
            onClick={() => setActiveSubTab('property')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'property'
                ? 'bg-[#143A6B] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>ንብረት እና መጻሕፍት (ውሰት)</span>
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {propertyItems.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'summary'}
            onClick={() => setActiveSubTab('summary')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeSubTab === 'summary'
                ? 'bg-[#143A6B] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>የገቢ እና ወጪ ሪፖርት</span>
          </button>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#5C4E3D] bg-[#FBF4E2] border border-[#DFCFAF] rounded-md px-3 py-1.5">
          ቀሪ ሂሳብ፦{' '}
          <span
            className={`font-bold ${
              summaryReport.netBalance >= 0 ? 'text-emerald-700' : 'text-[#8B1E1E]'
            }`}
          >
            {summaryReport.netBalance.toLocaleString()} ብር
          </span>
        </div>
      </div>

      {/* TAB 1: MEMBER CONTRIBUTIONS (INCOME) */}
      {activeSubTab === 'contributions' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ጠቅላላ የተሰበሰበ ገቢ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0B53A6] mt-1">
                {stats.totalEtb.toLocaleString()} <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ወርሃዊ የአባልነት መዋጮ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {stats.duesEtb.toLocaleString()} <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">በቴሌብር / ባንክ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1">
                {stats.digitalEtb.toLocaleString()} <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የተቆረጡ ደረሰኞች</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#1F1915] mt-1">
                {stats.count}
              </p>
            </div>
          </div>

          {/* Monthly Dues Schedule & 5-Day Advance Notification Card */}
          <div className="bg-[#FBF4E2]/70 border border-[#C9973E]/60 rounded-lg p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#8B1E1E] flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#8B1E1E]" />
                  <span>ወርሃዊ የክፍያ ቀን እና የ5 ቀን ቅድመ-ማሳሰቢያ</span>
                </h3>
                <p className="text-xs text-[#5C4E3D] mt-0.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#0B53A6]" />
                  <span>
                    የዛሬ ቀን (ኢትዮጵያዊ)፦{' '}
                    <strong className="text-[#1F1915]">
                      {formatEthiopianDateAm(getEthiopianDateFromJsDate(new Date()))}
                    </strong>{' '}
                    — መክፈያ ቀኑ ሊደርስ {duesLeadDays} ቀን ሲቀር ለተማሪውና ለወላጁ ራስ-ሰር ማሳሰቢያ ይታያል።
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={dispatchingReminders}
                onClick={handleDispatchDueReminders}
                className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#731818] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>
                  {dispatchingReminders
                    ? 'በመላክ ላይ...'
                    : `ከ${duesLeadDays} ቀን በፊት ማሳሰቢያ ላክ`}
                </span>
              </button>
            </div>

            <form
              onSubmit={handleSaveDuesConfig}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ወርሃዊ መዋጮ (ብር)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={duesAmount}
                  onChange={(e) => setDuesAmount(Number(e.target.value))}
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  የወሩ መክፈያ ቀን (1–30)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={duesDay}
                  onChange={(e) => setDuesDay(Number(e.target.value))}
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ቅድመ-ማሳሰቢያ (ቀናት በፊት)
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={duesLeadDays}
                  onChange={(e) => setDuesLeadDays(Number(e.target.value))}
                  className="w-full h-9 px-3 text-xs font-mono tabular-nums bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                  ተጨማሪ ማስታወሻ (አማራጭ)
                </label>
                <input
                  type="text"
                  value={duesNote}
                  onChange={(e) => setDuesNote(e.target.value)}
                  placeholder="ለምሳሌ፡ በቴሌብር ወይም በንግድ ባንክ"
                  className="w-full h-9 px-3 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={savingDuesConfig}
                  className="w-full h-9 px-4 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingDuesConfig ? 'በማስቀመጥ...' : 'ቅንብር አስቀምጥ'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Main Ledger & Record Form */}
          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B53A6] flex items-center gap-2">
                  <Coins className="w-4 h-4 text-[#8B1E1E]" />
                  <span>የአባላት ወርሃዊ መዋጮ እና ዲጂታል ደረሰኝ መዝገብ</span>
                </h3>
                <p className="text-xs text-[#5C4E3D] mt-0.5">
                  የአባላትን ወርሃዊ መዋጮ፣ የበዓልና የልማት አስተዋጽኦ በመመዝገብ ኦፊሴላዊ የPDF ደረሰኝ ያዘጋጁ።
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen((v) => !v)}
                className="px-3.5 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{formOpen ? 'ቅጹን ዝጋ' : 'አዲስ መዋጮ መዝግብ'}</span>
              </button>
            </div>

            {formOpen && (
              <form
                onSubmit={handleRecordContribution}
                className="bg-[#FBF4E2]/80 border border-[#C9973E]/50 rounded-lg p-4 space-y-3"
              >
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ❖ አዲስ የክፍያ መቀበያ እና ደረሰኝ መዝገብ
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      ከፋይ (አባል / ተማሪ) *
                    </label>
                    <select
                      value={studentUid}
                      onChange={(e) => setStudentUid(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    >
                      <option value="">-- አባል ይምረጡ --</option>
                      {approvedMembers.map((m) => (
                        <option key={m.uid} value={m.uid}>
                          {m.fullName} ({CLASS_LEVEL_LABELS[m.classLevel]})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የመዋጮ ዓይነት
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ContributionCategory)}
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    >
                      {(Object.keys(CATEGORY_LABELS) as ContributionCategory[]).map((k) => (
                        <option key={k} value={k}>
                          {CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የወሩ / የምክንያቱ መግለጫ *
                    </label>
                    <input
                      type="text"
                      required
                      value={monthLabel}
                      onChange={(e) => setMonthLabel(e.target.value)}
                      placeholder="ለምሳሌ፡ ኅዳር 2019 ዓ.ም."
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የብር መጠን (ETB) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={amountEtb}
                      onChange={(e) => setAmountEtb(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የክፍያ መንገድ
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as ContributionPaymentMethod)
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    >
                      {(Object.keys(METHOD_LABELS) as ContributionPaymentMethod[]).map((k) => (
                        <option key={k} value={k}>
                          {METHOD_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የክፍያ ቀን (በኢ.ዘ.) *
                    </label>
                    <EthiopianDateInput
                      value={paidDate}
                      onChange={setPaidDate}
                      compact
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="ተጨማሪ ማስታወሻ ወይም የባንክ ማጣቀሻ ቁጥር (አማራጭ)"
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{saving ? 'በመመዝገብ ላይ...' : 'መዝግብና ደረሰኝ ፍጠር'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="በስም፣ በደረሰኝ ቁጥር ወይም በወር ፈልግ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
                />
              </div>
              <select
                value={catFilter}
                onChange={(e) =>
                  setCatFilter(e.target.value as 'all' | ContributionCategory)
                }
                className="px-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
              >
                <option value="all">ሁሉም የመዋጮ ዓይነቶች</option>
                {(Object.keys(CATEGORY_LABELS) as ContributionCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            {/* Contributions Table */}
            {filteredContributions.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] text-center py-8">
                ገና ምንም የመዋጮ መዝገብ አልተመዘገበም።
              </p>
            ) : (
              <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                      <th className="py-2.5 px-3">ደረሰኝ ቁጥር</th>
                      <th className="py-2.5 px-3">አባል / ተማሪ</th>
                      <th className="py-2.5 px-3">ዓይነት እና ወር</th>
                      <th className="py-2.5 px-3 text-right">መጠን (ብር)</th>
                      <th className="py-2.5 px-3">ቀን</th>
                      <th className="py-2.5 px-3 text-right">ደረሰኝ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFCFAF]">
                    {filteredContributions.map((c) => (
                      <tr key={c.id} className="hover:bg-[#FBF4E2]/50">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#8B1E1E] whitespace-nowrap">
                          {c.receiptNumber}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                          {c.studentName}
                          <span className="block text-[11px] font-normal text-[#5C4E3D]">
                            {CLASS_LEVEL_LABELS[c.classLevel]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#3D3329]">
                          <span className="font-semibold text-[#0B53A6]">
                            {CATEGORY_LABELS[c.category]}
                          </span>
                          <span className="block text-[11px] text-[#5C4E3D]">
                            {c.monthLabel} · {METHOD_LABELS[c.paymentMethod]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                          {c.amountEtb.toLocaleString()} ብር
                        </td>
                        <td className="py-2.5 px-3 text-[#5C4E3D] whitespace-nowrap">
                          {formatIsoToEthiopianAm(c.paidDate)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={downloadingId === c.id}
                              onClick={() => handleDownloadReceipt(c)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>{downloadingId === c.id ? '...' : 'PDF'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === c.id}
                              onClick={async () => {
                                setDeletingId(c.id);
                                try {
                                  await deleteMemberContribution(c.id);
                                  onNotice?.('መዝገቡ ተሰርዟል።');
                                } catch (err) {
                                  onError?.(
                                    err instanceof Error ? err.message : 'መሰረዝ አልተቻለም።'
                                  );
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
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
      )}

      {/* TAB 1B: STUDENT SELF-PAYMENT VERIFICATION QUEUE */}
      {activeSubTab === 'verifications' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ማረጋገጫ የሚጠብቁ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1">
                {paymentStats.pendingCount}
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የጸደቁ ክፍያዎች</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {paymentStats.approvedCount}
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ውድቅ የተደረጉ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#5C4E3D] mt-1">
                {paymentStats.rejectedCount}
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">በኦንላይን የተረጋገጠ ገቢ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0B53A6] mt-1">
                {paymentStats.approvedEtb.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-5">
            <div className="border-b border-[#DFCFAF] pb-3">
              <h3 className="text-base font-bold text-[#0B53A6] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#8B1E1E]" />
                <span>በተማሪዎች የተላኩ የባንክ / ቴሌብር ክፍያ ማረጋገጫዎች</span>
              </h3>
              <p className="text-xs text-[#5C4E3D] mt-0.5">
                ገንዘቡ አካውንት ውስጥ መግባቱን በScreenshot እና በTransaction ID አረጋግጠው Approve ወይም Reject ያድርጉ።
                ሲጸድቅ ደረሰኝ በራስ-ሰር ይቆረጣል፣ ለተማሪውም መልእክት ይላካል።
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={verifSearchQuery}
                  onChange={(e) => setVerifSearchQuery(e.target.value)}
                  placeholder="በተማሪ ስም፣ Transaction ID ወይም ወር ፈልግ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
                />
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE4] border border-[#DFCFAF] rounded-md">
                {(
                  [
                    { id: 'all', label: 'ሁሉም' },
                    { id: 'pending', label: 'በመጠባበቅ ላይ' },
                    { id: 'approved', label: 'የጸደቁ' },
                    { id: 'rejected', label: 'ውድቅ' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setVerifStatusFilter(tab.id)}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                      verifStatusFilter === tab.id
                        ? 'bg-[#143A6B] text-white'
                        : 'text-[#4A3E31] hover:text-[#1A1612]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredPaymentSubmissions.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] text-center py-8">
                በተመረጠው ማጣሪያ የተላከ የክፍያ ማስረጃ የለም።
              </p>
            ) : (
              <div className="space-y-4">
                {filteredPaymentSubmissions.map((sub) => {
                  const matchingTx = submissionsByTxKey.get(sub.txKey) || [];
                  const otherMatching = matchingTx.filter((m) => m.id !== sub.id);
                  const alreadyApprovedElsewhere = otherMatching.find(
                    (m) => m.status === 'approved'
                  );
                  const hasDuplicateConflict = otherMatching.length > 0;
                  const noteDraft = reviewerNotes[sub.id] ?? '';
                  const isBusy = verifyingId === sub.id;

                  return (
                    <div
                      key={sub.id}
                      className={`border rounded-lg p-4 space-y-3 ${
                        sub.status === 'pending'
                          ? 'bg-[#FBF4E2]/60 border-[#C9973E]'
                          : sub.status === 'approved'
                          ? 'bg-emerald-50/40 border-emerald-300'
                          : 'bg-[#FDF2F2]/60 border-[#8B1E1E]/30'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="flex items-start gap-4 flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => setPreviewSubmission(sub)}
                            className="shrink-0 w-24 h-28 border border-[#D4C29E] rounded-md bg-white overflow-hidden relative group cursor-pointer"
                            title="Screenshot አጉልተው ይመልከቱ"
                          >
                            <img
                              src={sub.screenshotDataUrl}
                              alt={`Receipt for ${sub.transactionId}`}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-[10px] py-0.5 flex items-center justify-center gap-1">
                              <Eye className="w-3 h-3" />
                              <span>አሳይ</span>
                            </span>
                          </button>

                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#1F1915]">
                                {sub.studentName}
                              </span>
                              {sub.baptismalName && (
                                <span className="text-xs text-[#5C4E3D]">
                                  (ክርስትና፡ {sub.baptismalName})
                                </span>
                              )}
                              <span className="px-2 py-0.5 text-[11px] font-semibold bg-white border border-[#D4C29E] rounded text-[#0B53A6]">
                                {CLASS_LEVEL_LABELS[normalizeClassLevel(sub.classLevel)]}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[11px] font-bold rounded border ${
                                  sub.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : sub.status === 'rejected'
                                    ? 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/40'
                                    : 'bg-amber-100 text-amber-900 border-amber-300'
                                }`}
                              >
                                {sub.status === 'approved'
                                  ? '✓ ጸድቋል'
                                  : sub.status === 'rejected'
                                  ? '✕ ውድቅ ተደርጓል'
                                  : '◷ በመጠባበቅ ላይ'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                              <div>
                                <span className="text-[11px] text-[#5C4E3D] block">
                                  ወር እና ዓመት
                                </span>
                                <span className="font-semibold text-[#1F1915]">
                                  {sub.monthLabelAm}
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-[#5C4E3D] block">
                                  የብር መጠን
                                </span>
                                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                                  {sub.amountEtb.toLocaleString()} ብር
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-[#5C4E3D] block">
                                  አካውንት / መንገድ
                                </span>
                                <span className="font-medium text-[#1F1915]">
                                  {CHANNEL_LABELS[sub.paymentChannel]}
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-[#5C4E3D] block">
                                  Transaction ID
                                </span>
                                <span className="font-mono font-bold text-[#0B53A6] break-all">
                                  {sub.transactionId}
                                </span>
                              </div>
                            </div>

                            {sub.studentNote && (
                              <p className="text-xs text-[#4A3E31] bg-white/80 border border-[#DFCFAF] rounded px-2.5 py-1.5">
                                <strong>የተማሪ ማስታወሻ፡</strong> {sub.studentNote}
                              </p>
                            )}

                            {hasDuplicateConflict && (
                              <div className="bg-[#FDF2F2] border border-[#8B1E1E]/40 text-[#8B1E1E] rounded px-3 py-2 text-xs font-semibold flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                  {alreadyApprovedElsewhere
                                    ? `ይህ Transaction ID (${sub.txKey}) አስቀድሞ በ${alreadyApprovedElsewhere.studentName} ስም ጸድቆ ደረሰኝ ተቆርጧል፤ ስለዚህ በድጋሚ ሊጸድቅ አይችልም!`
                                    : `ማስጠንቀቂያ፡ ተመሳሳይ Transaction ID (${sub.txKey}) በሌላ ተማሪ (${otherMatching
                                        .map((m) => m.studentName)
                                        .join('፣ ')}) ላይም ተገኝቷል።`}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {sub.status === 'pending' ? (
                          <div className="lg:w-80 space-y-2.5 shrink-0">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) =>
                                setReviewerNotes((prev) => ({
                                  ...prev,
                                  [sub.id]: e.target.value,
                                }))
                              }
                              placeholder="ማስታወሻ / ውድቅ ከሆነ ምክንያት ይጻፉ..."
                              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded-md"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy || Boolean(alreadyApprovedElsewhere)}
                                onClick={async () => {
                                  setVerifyingId(sub.id);
                                  try {
                                    const res = await approvePaymentSubmission({
                                      submission: sub,
                                      reviewerUid: user.uid,
                                      reviewerName:
                                        user.displayName || user.email || 'የንብረትና ሂሳብ ክፍል',
                                      reviewerNote: noteDraft.trim(),
                                      staffEmails: [
                                        user.email || '',
                                        BOOTSTRAPPED_ADMIN_EMAIL,
                                      ].filter(Boolean),
                                      existingContributionsCount: contributions.length,
                                    });
                                    onNotice?.(
                                      `የ${sub.studentName} ክፍያ (${sub.amountEtb.toLocaleString()} ብር · TX: ${sub.transactionId}) ተረጋግጦ ጸድቋል። ደረሰኝ ${res.receiptNumber} ተቆርጦ ለተማሪው መልእክት ተልኳል።`
                                    );
                                  } catch (err) {
                                    onError?.(
                                      err instanceof Error
                                        ? err.message
                                        : 'ክፍያውን ማጽደቅ አልተቻለም።'
                                    );
                                  } finally {
                                    setVerifyingId(null);
                                  }
                                }}
                                className="flex-1 px-3 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {isBusy ? 'በማጽደቅ ላይ...' : 'ገንዘቡ ገብቷል · አጽድቅ'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  if (!noteDraft.trim()) {
                                    onError?.(
                                      'እባክዎ ውድቅ የተደረገበትን ምክንያት በማስታወሻው ሳጥን ውስጥ ይጻፉ (ለምሳሌ፡ ገንዘቡ አልገባም / Screenshot ግልጽ አይደለም)።'
                                    );
                                    return;
                                  }
                                  setVerifyingId(sub.id);
                                  try {
                                    await rejectPaymentSubmission({
                                      submission: sub,
                                      reviewerUid: user.uid,
                                      reviewerName:
                                        user.displayName || user.email || 'የንብረትና ሂሳብ ክፍል',
                                      reviewerNote: noteDraft.trim(),
                                      staffEmails: [
                                        user.email || '',
                                        BOOTSTRAPPED_ADMIN_EMAIL,
                                      ].filter(Boolean),
                                    });
                                    onNotice?.(
                                      `የ${sub.studentName} ክፍያ (TX: ${sub.transactionId}) ውድቅ ተደርጎ ለተማሪው ማሳወቂያ ተልኳል።`
                                    );
                                  } catch (err) {
                                    onError?.(
                                      err instanceof Error
                                        ? err.message
                                        : 'ክፍያውን ውድቅ ማድረግ አልተቻለም።'
                                    );
                                  } finally {
                                    setVerifyingId(null);
                                  }
                                }}
                                className="px-3 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#721717] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>ውድቅ አድርግ</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="lg:w-64 text-xs text-[#4A3E31] bg-white/80 border border-[#DFCFAF] rounded-md p-3 space-y-1 shrink-0">
                            <p className="font-semibold text-[#1F1915]">
                              ገምጋሚ፡ {sub.reviewedByName || 'የፋይናንስ ክፍል'}
                            </p>
                            {sub.reviewerNote && (
                              <p className="text-[11px]">ማስታወሻ፡ {sub.reviewerNote}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUNDAY SCHOOL EXPENSES (EXPENDITURES) */}
      {activeSubTab === 'expenses' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">ጠቅላላ የት/ቤት ወጪ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1">
                {expenseStats.totalEtb.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የትምህርትና መዝሙር ዕቃ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#0B53A6] mt-1">
                {expenseStats.teachingGearEtb.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">በጎ አድራጎትና ጉባኤ</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#9A3412] mt-1">
                {expenseStats.charityFeastEtb.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
            </div>
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">የወጪ ሰነዶች (Vouchers)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#1F1915] mt-1">
                {expenseStats.count}
              </p>
            </div>
          </div>

          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#8B1E1E] flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-[#8B1E1E]" />
                  <span>የሰንበት ት/ቤት ወጪዎች መዝገብ</span>
                </h3>
                <p className="text-xs text-[#5C4E3D] mt-0.5">
                  ለትምህርት ቁሳቁስ፣ ለበዓል ዝግጅት፣ ለበጎ አድራጎት፣ ለመዝሙር ዕቃዎች እና ለጥገና የወጡ ወጪዎችን ይመዝግቡ።
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpenseFormOpen((v) => !v)}
                className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#721717] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{expenseFormOpen ? 'ቅጹን ዝጋ' : 'አዲስ ወጪ መዝግብ'}</span>
              </button>
            </div>

            {expenseFormOpen && (
              <form
                onSubmit={handleRecordExpense}
                className="bg-[#FBF4E2]/80 border border-[#C9973E]/50 rounded-lg p-4 space-y-3"
              >
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ❖ አዲስ የሰንበት ት/ቤት ወጪ መዝገብ (Expense Voucher)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 lg:col-span-1">
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የወጪው መግለጫ / ርዕስ *
                    </label>
                    <input
                      type="text"
                      required
                      value={expenseTitle}
                      onChange={(e) => setExpenseTitle(e.target.value)}
                      placeholder="ለምሳሌ፡ የግዕዝ መጻሕፍት ግዢ"
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የወጪ ዘርፍ *
                    </label>
                    <select
                      value={expenseCategory}
                      onChange={(e) => setExpenseCategory(e.target.value as ExpenseCategory)}
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    >
                      {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((k) => (
                        <option key={k} value={k}>
                          {EXPENSE_CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የብር መጠን (ETB) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.01"
                      required
                      value={expenseAmountEtb}
                      onChange={(e) => setExpenseAmountEtb(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      የክፍያ መንገድ
                    </label>
                    <select
                      value={expenseMethod}
                      onChange={(e) =>
                        setExpenseMethod(e.target.value as ContributionPaymentMethod)
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                    >
                      {(Object.keys(METHOD_LABELS) as ContributionPaymentMethod[]).map((k) => (
                        <option key={k} value={k}>
                          {METHOD_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                      ወጪ የተደረገበት ቀን (በኢ.ዘ.) *
                    </label>
                    <EthiopianDateInput
                      value={expenseDate}
                      onChange={setExpenseDate}
                      compact
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={expenseNotes}
                    onChange={(e) => setExpenseNotes(e.target.value)}
                    placeholder="ተጨማሪ ማብራሪያ ወይም የደረሰኝ ማጣቀሻ (አማራጭ)"
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded-md"
                  />
                  <button
                    type="submit"
                    disabled={savingExpense}
                    className="px-4 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#721717] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>{savingExpense ? 'በመመዝገብ ላይ...' : 'ወጪውን መዝግብ'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-[#7A6A56] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={expenseSearchQuery}
                  onChange={(e) => setExpenseSearchQuery(e.target.value)}
                  placeholder="በርዕስ፣ በሰነድ ቁጥር ወይም በማስታወሻ ፈልግ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
                />
              </div>
              <select
                value={expenseCatFilter}
                onChange={(e) => setExpenseCatFilter(e.target.value as 'all' | ExpenseCategory)}
                className="px-3 py-1.5 text-xs bg-[#FBF4E2]/70 border border-[#D4C29E] rounded-md"
              >
                <option value="all">ሁሉም የወጪ ዘርፎች</option>
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {EXPENSE_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            {filteredExpenses.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] text-center py-8">
                ገና ምንም የት/ቤት ወጪ አልተመዘገበም።
              </p>
            ) : (
              <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                      <th className="py-2.5 px-3">ሰነድ ቁጥር</th>
                      <th className="py-2.5 px-3">ርዕስ እና ማስታወሻ</th>
                      <th className="py-2.5 px-3">የወጪ ዘርፍ</th>
                      <th className="py-2.5 px-3 text-right">መጠን (ብር)</th>
                      <th className="py-2.5 px-3">ቀን</th>
                      <th className="py-2.5 px-3 text-right">እርምጃ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFCFAF]">
                    {filteredExpenses.map((ex) => (
                      <tr key={ex.id} className="hover:bg-[#FBF4E2]/50">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#8B1E1E] whitespace-nowrap">
                          {ex.voucherNumber}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                          {ex.title}
                          {ex.notes && (
                            <span className="block text-[11px] font-normal text-[#5C4E3D]">
                              {ex.notes}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#3D3329]">
                          <span className="font-semibold text-[#143A6B]">
                            {EXPENSE_CATEGORY_LABELS[ex.category]}
                          </span>
                          <span className="block text-[11px] text-[#5C4E3D]">
                            {METHOD_LABELS[ex.paymentMethod]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#8B1E1E] whitespace-nowrap">
                          {ex.amountEtb.toLocaleString()} ብር
                        </td>
                        <td className="py-2.5 px-3 text-[#5C4E3D] whitespace-nowrap">
                          {formatIsoToEthiopianAm(ex.expenseDate)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={deletingExpenseId === ex.id}
                            onClick={async () => {
                              setDeletingExpenseId(ex.id);
                              try {
                                await deleteSchoolExpense(ex.id);
                                onNotice?.('የወጪ መዝገቡ ተሰርዟል።');
                              } catch (err) {
                                onError?.(
                                  err instanceof Error ? err.message : 'ወጪውን መሰረዝ አልተቻለም።'
                                );
                              } finally {
                                setDeletingExpenseId(null);
                              }
                            }}
                            className="p-1.5 text-[#8B1E1E] hover:bg-red-50 rounded cursor-pointer"
                            title="ሰርዝ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: INCOME VS EXPENSE SUMMARY REPORT */}
      {activeSubTab === 'summary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C4E3D]">
                <span>ጠቅላላ ገቢ (መዋጮ)</span>
                <TrendingUp className="w-4 h-4 text-emerald-700" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
                {summaryReport.totalIncome.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
              <p className="text-[11px] text-[#706252] mt-1 font-mono tabular-nums">
                ከ {contributions.length} ደረሰኞች
              </p>
            </div>

            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C4E3D]">
                <span>ጠቅላላ ወጪ (ት/ቤት)</span>
                <TrendingDown className="w-4 h-4 text-[#8B1E1E]" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-1.5">
                {summaryReport.totalExpense.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
              <p className="text-[11px] text-[#706252] mt-1 font-mono tabular-nums">
                ከ {expenses.length} የወጪ ሰነዶች
              </p>
            </div>

            <div className="bg-[#FBF4E2] border border-[#C9973E] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C4E3D]">
                <span>የተጣራ ቀሪ ሂሳብ</span>
                <Scale className="w-4 h-4 text-[#143A6B]" />
              </div>
              <p
                className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
                  summaryReport.netBalance >= 0 ? 'text-[#143A6B]' : 'text-[#8B1E1E]'
                }`}
              >
                {summaryReport.netBalance.toLocaleString()}{' '}
                <span className="text-xs font-normal">ብር</span>
              </p>
              <p className="text-[11px] text-[#5C4E3D] mt-1">
                {summaryReport.netBalance >= 0 ? '✓ ሂሳቡ በትርፍ ላይ ነው' : '⚠ ወጪ ከገቢ በልጧል'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Income Breakdown */}
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-3">
              <h4 className="text-sm font-bold text-[#143A6B] flex items-center gap-2 border-b border-[#DFCFAF] pb-2">
                <BarChart3 className="w-4 h-4 text-emerald-700" />
                <span>የገቢ ክፍፍል በዓይነት</span>
              </h4>
              <div className="space-y-3">
                {summaryReport.incomeByCat.map((row) => (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1F1915]">{row.label}</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                        {row.amount.toLocaleString()} ብር ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#F4EFE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Expense Breakdown */}
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-3">
              <h4 className="text-sm font-bold text-[#8B1E1E] flex items-center gap-2 border-b border-[#DFCFAF] pb-2">
                <BarChart3 className="w-4 h-4 text-[#8B1E1E]" />
                <span>የወጪ ክፍፍል በዘርፍ</span>
              </h4>
              <div className="space-y-3">
                {summaryReport.expenseByCat.map((row) => (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1F1915]">{row.label}</span>
                      <span className="font-mono tabular-nums font-bold text-[#8B1E1E]">
                        {row.amount.toLocaleString()} ብር ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#F4EFE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#8B1E1E] rounded-full transition-all"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Monthly Income vs Expense Table */}
          <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-3">
            <h4 className="text-sm font-bold text-[#143A6B]">
              ወርሃዊ የገቢ እና ወጪ ንጽጽር ሰንጠረዥ
            </h4>
            {summaryReport.monthlyRows.length === 0 ? (
              <p className="text-xs text-[#5C4E3D] text-center py-6">
                እስካሁን ወርሃዊ የገቢ ወይም የወጪ መረጃ የለም።
              </p>
            ) : (
              <div className="border border-[#DFCFAF] rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#8B1E1E]">
                      <th className="py-2.5 px-3">ወር (በኢ.ዘ.)</th>
                      <th className="py-2.5 px-3 text-right">ደረሰኞች</th>
                      <th className="py-2.5 px-3 text-right">ገቢ (ብር)</th>
                      <th className="py-2.5 px-3 text-right">የወጪ ሰነዶች</th>
                      <th className="py-2.5 px-3 text-right">ወጪ (ብር)</th>
                      <th className="py-2.5 px-3 text-right">ወርሃዊ ቀሪ (ብር)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFCFAF]">
                    {summaryReport.monthlyRows.map((row) => {
                      const net = row.income - row.expense;
                      return (
                        <tr key={row.monthKey} className="hover:bg-[#FBF4E2]/50">
                          <td className="py-2.5 px-3 font-bold text-[#143A6B] whitespace-nowrap">
                            {row.month}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5C4E3D]">
                            {row.receipts}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                            {row.income.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5C4E3D]">
                            {row.vouchers}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#8B1E1E]">
                            {row.expense.toLocaleString()}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                              net >= 0 ? 'text-[#143A6B]' : 'text-[#8B1E1E]'
                            }`}
                          >
                            {net.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'property' && (
        <AdminPropertyLendingSection
          items={propertyItems}
          loans={propertyLoans}
          students={studentDirectory}
          staffUid={user.uid}
          staffName={user.displayName || 'የንብረት ክፍል'}
          staffEmails={[user.email || BOOTSTRAPPED_ADMIN_EMAIL]}
        />
      )}

      {/* Screenshot Preview Modal */}
      {previewSubmission && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FFFDF7] border border-[#C9973E] rounded-xl max-w-2xl w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
              <div>
                <h4 className="text-sm font-bold text-[#0B53A6]">
                  {previewSubmission.studentName} · {previewSubmission.monthLabelAm}
                </h4>
                <p className="text-xs font-mono text-[#5C4E3D]">
                  TX: {previewSubmission.transactionId} ·{' '}
                  {previewSubmission.amountEtb.toLocaleString()} ብር ·{' '}
                  {CHANNEL_LABELS[previewSubmission.paymentChannel]}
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
            <div className="bg-[#FBF4E2]/60 border border-[#DFCFAF] rounded-lg p-2 flex items-center justify-center max-h-[70vh] overflow-auto">
              <img
                src={previewSubmission.screenshotDataUrl}
                alt={`Screenshot for ${previewSubmission.transactionId}`}
                className="max-h-[65vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

