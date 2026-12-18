import React, { useEffect, useMemo, useState } from 'react';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  KeyRound,
  Landmark,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS, normalizeClassLevel } from '../../data/educationCurriculum';
import { pickLang, UI_COPY } from '../../data/translations';
import {
  adminBatchApproveStudents,
  adminBatchPromoteStudents,
  adminResetStudentPassword,
  adminResolvePinResetRequest,
  adminUpdateRegistration,
  adminUpdateStudentAccount,
  deleteRegistration,
  deleteStudentAccount,
  fetchAllStudentAccountsForActivity,
  fetchStudentAccountsPage,
  saveRegistrationPaymentConfig,
  StudentRegistryStats,
} from '../../services/firestoreService';
import {
  AgeGroup,
  ClassLevelKey,
  Language,
  MemberRegistration,
  PinResetRequest,
  RegistrationPaymentConfig,
  RegistrationStatus,
  StudentAccount,
  StudentAccountStatus,
  StudentDelegate,
  StudentDirectoryEntry,
  StudentStudyMode,
} from '../../types';
import {
  formatDateTimeToEthiopianAm,
  getTodayIsoDate,
} from '../../utils/ethiopianCalendar';
import {
  CLASS_LEVEL_AGE_RULES,
  evaluateStudentClassEligibility,
  formatFirestoreUserError,
} from '../../utils/validation';
import { AdminStudentIdCardStudio } from '../AdminStudentIdCardStudio';
import { StudentDelegatesManager } from '../StudentDelegatesManager';
import { WalkInStudentModal } from './WalkInStudentModal';

export type StudentRecordsSubTab =
  | 'directory'
  | 'activity'
  | 'delegates'
  | 'promotion'
  | 'archive'
  | 'id_cards';

function formatActivityDateTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return 'ገና አልገቡም';
  return formatDateTimeToEthiopianAm(ms, { includeTime: true, emptyLabel: 'ገና አልገቡም' });
}

function formatActivityRelative(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 180) return 'አሁን ንቁ';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `ከ${diffMin} ደቂቃ በፊት`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `ከ${diffHr} ሰዓት በፊት`;
  const diffDay = Math.floor(diffHr / 24);
  return `ከ${diffDay} ቀን በፊት`;
}

function formatHoursMinutes(totalSeconds?: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  if (sec === 0) return '0 ሰዓት 0 ደቂቃ';
  if (sec < 60) return `0 ሰዓት 0 ደቂቃ (${sec} ሰከንድ)`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  return `${hours} ሰዓት ${mins} ደቂቃ`;
}

interface AdminStudentRecordsSectionProps {
  lang: Language;
  isAuthorized: boolean;
  adminUid?: string;
  adminDisplayName?: string;
  registrations: MemberRegistration[];
  studentAccounts: StudentAccount[];
  studentDirectory?: StudentDirectoryEntry[];
  studentDelegates?: StudentDelegate[];
  pinResetRequests?: PinResetRequest[];
  registryStats: StudentRegistryStats;
  registrationPaymentConfig?: RegistrationPaymentConfig | null;
  subTab: StudentRecordsSubTab;
  onSubTabChange: (tab: StudentRecordsSubTab) => void;
  idCardFocusStudent: StudentAccount | null;
  onSetIdCardFocusStudent: (student: StudentAccount | null) => void;
  onOpenDossier: (student: StudentAccount, startInEdit?: boolean) => void;
  externalRefreshTick?: number;
  externalOpenWalkInTick?: number;
  onRefreshCounts: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const REG_PAGE_SIZE = 50;

export function AdminStudentRecordsSection({
  lang,
  isAuthorized,
  adminUid = '',
  adminDisplayName = 'ዋና አስተዳዳሪ',
  registrations,
  studentAccounts,
  studentDirectory = [],
  studentDelegates = [],
  pinResetRequests = [],
  registryStats,
  registrationPaymentConfig = null,
  subTab,
  onSubTabChange,
  idCardFocusStudent,
  onSetIdCardFocusStudent,
  onOpenDossier,
  externalRefreshTick = 0,
  externalOpenWalkInTick = 0,
  onRefreshCounts,
  onNotice,
  onError,
}: AdminStudentRecordsSectionProps) {
  const t = UI_COPY[lang];

  const activeDelegateMap = useMemo(() => {
    const map = new Map<string, StudentDelegate>();
    for (const del of studentDelegates) {
      if (del.status === 'active') {
        map.set(del.studentUid, del);
      }
    }
    return map;
  }, [studentDelegates]);

  const [regStatusFilter, setRegStatusFilter] = useState<'all' | StudentAccountStatus>('all');
  const [regClassFilter, setRegClassFilter] = useState<ClassLevelKey>('kedamay');
  const [regStudyModeFilter, setRegStudyModeFilter] = useState<'all' | StudentStudyMode>('all');
  const [regSearch, setRegSearch] = useState('');
  const [debouncedRegSearch, setDebouncedRegSearch] = useState('');
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [resolvingPinId, setResolvingPinId] = useState<string | null>(null);

  const [pagedAccounts, setPagedAccounts] = useState<StudentAccount[]>([]);
  const [regPageIndex, setRegPageIndex] = useState(0);
  const [regPageCursors, setRegPageCursors] = useState<
    (QueryDocumentSnapshot<DocumentData> | null)[]
  >([null]);
  const [regNextCursor, setRegNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(
    null
  );
  const [regHasMore, setRegHasMore] = useState(false);
  const [loadingAccountsPage, setLoadingAccountsPage] = useState(false);
  const [isExactPhoneLookup, setIsExactPhoneLookup] = useState(false);
  const [accountsReloadTick, setAccountsReloadTick] = useState(0);
  const [legacyRegPage, setLegacyRegPage] = useState(0);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchApproving, setBatchApproving] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Promotion & Archive states
  const [promoSourceClass, setPromoSourceClass] = useState<ClassLevelKey>('kedamay');
  const [promoTarget, setPromoTarget] = useState<ClassLevelKey | 'archived'>('kaelay');
  const [promoSelectedIds, setPromoSelectedIds] = useState<string[]>([]);
  const [promotingBusy, setPromotingBusy] = useState(false);
  const [archivedAccounts, setArchivedAccounts] = useState<StudentAccount[]>([]);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // Student Website Activity & Time-Spent states
  const [activityAccounts, setActivityAccounts] = useState<StudentAccount[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityReloadTick, setActivityReloadTick] = useState(0);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityClassFilter, setActivityClassFilter] = useState<'all' | ClassLevelKey>('all');
  const [activityPresenceFilter, setActivityPresenceFilter] = useState<
    'all' | 'logged_in' | 'never'
  >('all');
  const [activitySort, setActivitySort] = useState<
    'last_active' | 'most_time' | 'first_login' | 'name'
  >('last_active');

  // Registration payment account config state
  const [paymentConfigOpen, setPaymentConfigOpen] = useState<boolean>(
    () => !registrationPaymentConfig?.accountNumber
  );
  const [payBankName, setPayBankName] = useState(
    registrationPaymentConfig?.bankOrChannelName || 'የኢትዮጵያ ንግድ ባንክ (CBE)'
  );
  const [payAccountNumber, setPayAccountNumber] = useState(
    registrationPaymentConfig?.accountNumber || ''
  );
  const [payAccountHolder, setPayAccountHolder] = useState(
    registrationPaymentConfig?.accountHolderName || 'ደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት'
  );
  const [paySecondaryChannel, setPaySecondaryChannel] = useState(
    registrationPaymentConfig?.secondaryChannelName || ''
  );
  const [paySecondaryAccount, setPaySecondaryAccount] = useState(
    registrationPaymentConfig?.secondaryAccountNumber || ''
  );
  const [payFeeEtb, setPayFeeEtb] = useState<string>(
    registrationPaymentConfig?.feeAmountEtb !== undefined
      ? String(registrationPaymentConfig.feeAmountEtb)
      : '50'
  );
  const [payNote, setPayNote] = useState(registrationPaymentConfig?.note || '');
  const [payEnabled, setPayEnabled] = useState<boolean>(
    registrationPaymentConfig?.isEnabled ?? true
  );
  const [savingPayConfig, setSavingPayConfig] = useState(false);

  // Pending cross-class payment & eligibility verification state
  const [verifyPaymentConfirmed, setVerifyPaymentConfirmed] = useState<Record<string, boolean>>({});
  const [verifyEligibilityConfirmed, setVerifyEligibilityConfirmed] = useState<
    Record<string, boolean>
  >({});
  const [draftClassByStudent, setDraftClassByStudent] = useState<Record<string, ClassLevelKey>>({});
  const [rejectingStudentId, setRejectingStudentId] = useState<string | null>(null);
  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [verifyingBusyId, setVerifyingBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!registrationPaymentConfig) return;
    setPayBankName(registrationPaymentConfig.bankOrChannelName || '');
    setPayAccountNumber(registrationPaymentConfig.accountNumber || '');
    setPayAccountHolder(registrationPaymentConfig.accountHolderName || '');
    setPaySecondaryChannel(registrationPaymentConfig.secondaryChannelName || '');
    setPaySecondaryAccount(registrationPaymentConfig.secondaryAccountNumber || '');
    setPayFeeEtb(String(registrationPaymentConfig.feeAmountEtb ?? 0));
    setPayNote(registrationPaymentConfig.note || '');
    setPayEnabled(registrationPaymentConfig.isEnabled ?? true);
  }, [registrationPaymentConfig]);

  const pendingVerificationStudents = useMemo(() => {
    const toMs = (val: StudentAccount['createdAt']): number => {
      if (!val) return 0;
      if (typeof val === 'string') {
        const parsed = Date.parse(val);
        return Number.isFinite(parsed) ? parsed : 0;
      }
      if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
        return (val as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    return studentAccounts
      .filter((s) => s.status === 'pending' || s.status === 'reviewed')
      .sort((a, b) => {
        const aHasTx = a.registrationTxId ? 1 : 0;
        const bHasTx = b.registrationTxId ? 1 : 0;
        if (aHasTx !== bHasTx) return bHasTx - aHasTx;
        return toMs(b.createdAt) - toMs(a.createdAt);
      });
  }, [studentAccounts]);

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthorized) return;
    const feeParsed = Number(payFeeEtb);

    setSavingPayConfig(true);
    try {
      await saveRegistrationPaymentConfig({
        bankOrChannelName: payBankName.trim(),
        accountNumber: payAccountNumber.trim(),
        accountHolderName: payAccountHolder.trim(),
        secondaryChannelName: paySecondaryChannel.trim(),
        secondaryAccountNumber: paySecondaryAccount.trim(),
        feeAmountEtb: Number.isFinite(feeParsed) ? feeParsed : -1,
        note: payNote.trim(),
        isEnabled: payEnabled,
        updatedByUid: adminUid,
        updatedByName: adminDisplayName,
      });
      setPaymentConfigOpen(false);
      onNotice(
        'የምዝገባ ክፍያ አካውንት ቁጥር እና የክፍያ መጠን ተቀምጧል። አዲስ ተማሪዎች ሲመዘገቡ ፊት ለፊት ይታያቸዋል።'
      );
    } catch (err) {
      onError(formatFirestoreUserError(err, 'የምዝገባ ክፍያ አካውንቱን ማስቀመጥ አልተቻለም።'));
    } finally {
      setSavingPayConfig(false);
    }
  };

  const handleVerifyAndApprovePending = async (acc: StudentAccount) => {
    const chosenClass = draftClassByStudent[acc.id] ?? normalizeClassLevel(acc.ageGroup);
    const eligibility = evaluateStudentClassEligibility(acc.age, chosenClass);

    if (acc.registrationTxId && !verifyPaymentConfirmed[acc.id]) {
      onError(
        `እባክዎ መጀመሪያ በTransaction ID (${acc.registrationTxId}) ብሩ መግባቱን የሚያረጋግጠውን ሳጥን ይምረጡ።`
      );
      return;
    }
    if (!eligibility.isEligible && !verifyEligibilityConfirmed[acc.id]) {
      onError(
        `የተማሪው ዕድሜ (${acc.age ?? '—'} ዓመት) ለ«${CLASS_LEVEL_LABELS[chosenClass]}» መመዘኛ ስለማይመጥን ክፍሉን ወደ ትክክለኛው ይቀይሩ ወይም የብቃት ማረጋገጫውን ሳጥን ይምረጡ።`
      );
      return;
    }

    setVerifyingBusyId(acc.id);
    try {
      await adminUpdateStudentAccount(acc.id, {
        status: 'approved',
        department: acc.department,
        ageGroup: chosenClass,
        notes: acc.notes,
        rejectionReason: '',
      });
      setPagedAccounts((prev) =>
        prev.map((row) =>
          row.id === acc.id
            ? { ...row, status: 'approved', ageGroup: chosenClass, rejectionReason: '' }
            : row
        )
      );
      setRejectingStudentId(null);
      onRefreshCounts();
      onNotice(
        `የተማሪ ${acc.fullName} (${acc.phone}) ክፍያ እና የ${CLASS_LEVEL_LABELS[chosenClass]} ብቃት ተረጋግጦ ምዝገባው ጸድቋል።`
      );
    } catch (err) {
      onError(formatFirestoreUserError(err, 'ምዝገባውን ማጽደቅ አልተቻለም።'));
    } finally {
      setVerifyingBusyId(null);
    }
  };

  const handleRejectPending = async (acc: StudentAccount) => {
    const reason = (
      rejectReasonMap[acc.id] ||
      'በተሰጠው Transaction ID ክፍያው አልተገኘም ወይም ለተመረጠው ክፍል ብቁ አይደለም።'
    ).trim();
    const chosenClass = draftClassByStudent[acc.id] ?? normalizeClassLevel(acc.ageGroup);

    setVerifyingBusyId(acc.id);
    try {
      await adminUpdateStudentAccount(acc.id, {
        status: 'rejected',
        department: acc.department,
        ageGroup: chosenClass,
        notes: acc.notes,
        rejectionReason: reason,
      });
      setPagedAccounts((prev) =>
        prev.map((row) =>
          row.id === acc.id
            ? { ...row, status: 'rejected', ageGroup: chosenClass, rejectionReason: reason }
            : row
        )
      );
      setRejectingStudentId(null);
      onRefreshCounts();
      onNotice(`የተማሪ ${acc.fullName} ምዝገባ ከምክንያት ጋር ውድቅ ተደርጓል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'ምዝገባውን ውድቅ ማድረግ አልተቻለም።'));
    } finally {
      setVerifyingBusyId(null);
    }
  };

  useEffect(() => {
    if (externalOpenWalkInTick > 0) {
      setWalkInOpen(true);
    }
  }, [externalOpenWalkInTick]);

  // Suggest logical next class when promotion source changes
  useEffect(() => {
    if (promoSourceClass === 'kedamay') setPromoTarget('kaelay');
    else if (promoSourceClass === 'kaelay') setPromoTarget('salsay');
    else if (promoSourceClass === 'salsay') setPromoTarget('rabay');
    else setPromoTarget('archived');
    setPromoSelectedIds([]);
  }, [promoSourceClass]);

  useEffect(() => {
    if (!isAuthorized || subTab !== 'archive') return;
    let cancelled = false;
    setLoadingArchive(true);
    fetchStudentAccountsPage({
      pageSize: 100,
      statusFilter: 'archived',
    })
      .then((res) => {
        if (!cancelled) setArchivedAccounts(res.items);
      })
      .catch(() => {
        if (!cancelled) {
          setArchivedAccounts(studentAccounts.filter((s) => s.status === 'archived'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingArchive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthorized, subTab, accountsReloadTick, studentAccounts]);

  useEffect(() => {
    if (!isAuthorized || subTab !== 'activity') return;
    let cancelled = false;
    setLoadingActivity(true);
    fetchAllStudentAccountsForActivity(500)
      .then((items) => {
        if (!cancelled) setActivityAccounts(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setActivityAccounts(studentAccounts);
          onError(formatFirestoreUserError(err, 'የተማሪዎችን የቆይታ ሪፖርት ማምጣት አልተቻለም።'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingActivity(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthorized, subTab, activityReloadTick]);

  const mergedActivityAccounts = useMemo(() => {
    const map = new Map<string, StudentAccount>();
    for (const acc of activityAccounts) {
      map.set(acc.id, acc);
    }
    for (const liveAcc of studentAccounts) {
      map.set(liveAcc.id, liveAcc);
    }
    return Array.from(map.values()).filter((acc) => acc.status !== 'rejected' && acc.status !== 'archived');
  }, [activityAccounts, studentAccounts]);

  const activityStats = useMemo(() => {
    const nowMs = Date.now();
    let loggedInCount = 0;
    let activeTodayCount = 0;
    let onlineNowCount = 0;
    let totalSeconds = 0;
    for (const acc of mergedActivityAccounts) {
      const lastSeen = acc.lastActiveAtMs || acc.lastLoginAtMs || 0;
      const firstSeen = acc.firstLoginAtMs || acc.lastLoginAtMs || 0;
      if (firstSeen > 0 || lastSeen > 0 || (acc.totalActiveSeconds || 0) > 0) {
        loggedInCount += 1;
      }
      if (lastSeen > 0 && nowMs - lastSeen <= 24 * 3600 * 1000) {
        activeTodayCount += 1;
      }
      if (lastSeen > 0 && nowMs - lastSeen <= 3 * 60 * 1000) {
        onlineNowCount += 1;
      }
      totalSeconds += acc.totalActiveSeconds || 0;
    }
    return {
      totalCount: mergedActivityAccounts.length,
      loggedInCount,
      neverCount: Math.max(0, mergedActivityAccounts.length - loggedInCount),
      activeTodayCount,
      onlineNowCount,
      totalSeconds,
    };
  }, [mergedActivityAccounts]);

  const filteredActivityAccounts = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    const list = mergedActivityAccounts.filter((acc) => {
      if (activityClassFilter !== 'all' && normalizeClassLevel(acc.ageGroup) !== activityClassFilter) {
        return false;
      }
      const hasLogged = Boolean(
        acc.firstLoginAtMs || acc.lastLoginAtMs || acc.lastActiveAtMs || (acc.totalActiveSeconds || 0) > 0
      );
      if (activityPresenceFilter === 'logged_in' && !hasLogged) return false;
      if (activityPresenceFilter === 'never' && hasLogged) return false;
      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q) ||
        acc.phoneKey.includes(q) ||
        acc.baptismalName.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const aLast = a.lastActiveAtMs || a.lastLoginAtMs || 0;
      const bLast = b.lastActiveAtMs || b.lastLoginAtMs || 0;
      const aTime = a.totalActiveSeconds || 0;
      const bTime = b.totalActiveSeconds || 0;
      const aFirst = a.firstLoginAtMs || a.lastLoginAtMs || 0;
      const bFirst = b.firstLoginAtMs || b.lastLoginAtMs || 0;

      if (activitySort === 'most_time') {
        if (bTime !== aTime) return bTime - aTime;
        return bLast - aLast;
      }
      if (activitySort === 'first_login') {
        if (bFirst !== aFirst) return bFirst - aFirst;
        return a.fullName.localeCompare(b.fullName, 'am');
      }
      if (activitySort === 'name') {
        return a.fullName.localeCompare(b.fullName, 'am');
      }
      // default 'last_active'
      if (bLast !== aLast) return bLast - aLast;
      if (bTime !== aTime) return bTime - aTime;
      return a.fullName.localeCompare(b.fullName, 'am');
    });

    return list;
  }, [
    mergedActivityAccounts,
    activitySearch,
    activityClassFilter,
    activityPresenceFilter,
    activitySort,
  ]);

  const handleExportActivityCsv = () => {
    const csvCell = (val: string | number | undefined | null) => {
      const str = val === undefined || val === null ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      'ተ.ቁ',
      'የተማሪው ሙሉ ስም',
      'ስልክ ቁጥር',
      'ክፍል',
      'መጀመሪያ የገቡበት ሰዓት',
      'ለመጨረሻ ጊዜ የገቡበት / የታዩበት',
      'ያሳለፉት ሰዓት እና ደቂቃ',
      'ጠቅላላ ደቂቃ',
      'የገቡበት ብዛት',
    ];
    const rows = filteredActivityAccounts.map((acc, idx) => {
      const firstMs = acc.firstLoginAtMs || acc.lastLoginAtMs;
      const lastMs = acc.lastActiveAtMs || acc.lastLoginAtMs;
      const totalSec = acc.totalActiveSeconds || 0;
      return [
        csvCell(idx + 1),
        csvCell(acc.fullName),
        csvCell(acc.phone),
        csvCell(CLASS_LEVEL_LABELS[normalizeClassLevel(acc.ageGroup)]),
        csvCell(formatActivityDateTime(firstMs)),
        csvCell(formatActivityDateTime(lastMs)),
        csvCell(formatHoursMinutes(totalSec)),
        csvCell(Math.floor(totalSec / 60)),
        csvCell(acc.loginCount || (firstMs ? 1 : 0)),
      ].join(',');
    });
    const csvContent = `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DTKM_Student_Activity_${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotice(`የ${filteredActivityAccounts.length} ተማሪዎች የቆይታ ሪፖርት በCSV ወርዷል።`);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedRegSearch(regSearch);
    }, 280);
    return () => clearTimeout(timer);
  }, [regSearch]);

  useEffect(() => {
    setRegPageIndex(0);
    setRegPageCursors([null]);
    setRegNextCursor(null);
    setLegacyRegPage(0);
    setSelectedIds([]);
  }, [regStatusFilter, regClassFilter, regStudyModeFilter, debouncedRegSearch]);

  useEffect(() => {
    if (!isAuthorized || subTab !== 'directory') return;
    let cancelled = false;
    setLoadingAccountsPage(true);
    fetchStudentAccountsPage({
      pageSize: REG_PAGE_SIZE,
      cursor: regPageCursors[regPageIndex] ?? null,
      statusFilter: regStatusFilter,
      classFilter: regClassFilter,
      studyModeFilter: regStudyModeFilter,
      searchQuery: debouncedRegSearch,
    })
      .then((res) => {
        if (cancelled) return;
        setPagedAccounts(res.items);
        setRegNextCursor(res.lastDoc);
        setRegHasMore(res.hasMore);
        setIsExactPhoneLookup(Boolean(res.isExactLookup));
      })
      .catch((err) => {
        if (!cancelled) {
          setPagedAccounts([]);
          setRegHasMore(false);
          onError(formatFirestoreUserError(err, 'የተማሪዎችን መዝገብ ከዳታቤዝ ማምጣት አልተቻለም።'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAccountsPage(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    isAuthorized,
    subTab,
    regPageIndex,
    regPageCursors,
    regStatusFilter,
    regClassFilter,
    regStudyModeFilter,
    debouncedRegSearch,
    accountsReloadTick,
    externalRefreshTick,
  ]);

  // Keep pagedAccounts synced when parent studentAccounts changes
  useEffect(() => {
    if (studentAccounts.length === 0) return;
    const byId = new Map(studentAccounts.map((s) => [s.id, s]));
    setPagedAccounts((prev) => prev.map((row) => byId.get(row.id) ?? row));
  }, [studentAccounts]);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (regStatusFilter !== 'all' && r.status !== regStatusFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.baptismalName.toLowerCase().includes(q)
      );
    });
  }, [registrations, regStatusFilter, regSearch]);

  const legacyTotalPages = Math.max(1, Math.ceil(filteredRegistrations.length / REG_PAGE_SIZE));
  const pagedLegacyRegistrations = useMemo(() => {
    const safePage = Math.min(legacyRegPage, legacyTotalPages - 1);
    const start = safePage * REG_PAGE_SIZE;
    return filteredRegistrations.slice(start, start + REG_PAGE_SIZE);
  }, [filteredRegistrations, legacyRegPage, legacyTotalPages]);

  const handleDeleteAccount = async (id: string) => {
    try {
      await deleteStudentAccount(id);
      setPagedAccounts((prev) => prev.filter((item) => item.id !== id));
      setAccountsReloadTick((tick) => tick + 1);
      onRefreshCounts();
      setConfirmDeleteKey(null);
      onNotice(pickLang(lang, 'የተማሪው መዝገብ ተሰርዟል።', 'Student record deleted.'));
    } catch (err) {
      onError(formatFirestoreUserError(err, 'መዝገቡን ማጥፋት አልተቻለም።'));
    }
  };

  const handleDeleteLegacy = async (id: string) => {
    try {
      await deleteRegistration(id);
      onRefreshCounts();
      setConfirmDeleteKey(null);
      onNotice(pickLang(lang, 'መዝገቡ ተሰርዟል።', 'Record deleted.'));
    } catch (err) {
      onError(formatFirestoreUserError(err, 'መዝገቡን ማጥፋት አልተቻለም።'));
    }
  };

  const pendingOnPage = useMemo(
    () => pagedAccounts.filter((a) => a.status !== 'approved'),
    [pagedAccounts]
  );

  const allPendingSelected =
    pendingOnPage.length > 0 && pendingOnPage.every((a) => selectedIds.includes(a.id));

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllPending = () => {
    if (allPendingSelected) {
      const pendingSet = new Set(pendingOnPage.map((a) => a.id));
      setSelectedIds((prev) => prev.filter((id) => !pendingSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      pendingOnPage.forEach((a) => next.add(a.id));
      setSelectedIds(Array.from(next));
    }
  };

  const handleBatchApprove = async () => {
    if (batchApproving || selectedIds.length === 0) return;
    const targets = pagedAccounts.filter(
      (a) => selectedIds.includes(a.id) && a.status !== 'approved'
    );
    if (targets.length === 0) return;
    setBatchApproving(true);
    try {
      const count = await adminBatchApproveStudents(targets);
      const targetIdSet = new Set(targets.map((tItem) => tItem.id));
      setPagedAccounts((prev) =>
        prev.map((row) =>
          targetIdSet.has(row.id) ? { ...row, status: 'approved', rejectionReason: '' } : row
        )
      );
      setSelectedIds([]);
      setAccountsReloadTick((tick) => tick + 1);
      onRefreshCounts();
      onNotice(`${count} ተማሪዎች በአንድ ጊዜ ጸድቀዋል!`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'በጅምላ ማጽደቅ አልተቻለም።'));
    } finally {
      setBatchApproving(false);
    }
  };

  const pendingStudentPinResets = useMemo(
    () => pinResetRequests.filter((r) => r.accountRole === 'student' && r.status === 'pending'),
    [pinResetRequests]
  );

  const handleResolveStudentPinReset = async (req: PinResetRequest) => {
    const newPin = (pinInputs[req.id] || '').trim();
    if (newPin.length < 4) {
      onError('አዲሱ የይለፍ ቃል (PIN) ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    setResolvingPinId(req.id);
    try {
      await adminResetStudentPassword(`stu_${req.phoneKey}`, newPin);
      await adminResolvePinResetRequest(req.id, 'resolved', adminUid || 'admin', 'PIN ተቀይሯል');
      setPinInputs((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
      onNotice(`የተማሪ ${req.requesterName} (${req.phone}) PIN ተቀይሮ ጥያቄው ተዘግቷል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'የይለፍ ቃሉን መቀየር አልተቻለም።'));
    } finally {
      setResolvingPinId(null);
    }
  };

  const handleDismissStudentPinReset = async (req: PinResetRequest) => {
    setResolvingPinId(req.id);
    try {
      await adminResolvePinResetRequest(req.id, 'dismissed', adminUid || 'admin', 'ተሰርዟል');
      onNotice(`የ${req.requesterName} የPIN ጥያቄ ተዘግቷል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'ጥያቄውን መዝጋት አልተቻለም።'));
    } finally {
      setResolvingPinId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const res = await fetchStudentAccountsPage({
        pageSize: 500,
        cursor: null,
        statusFilter: regStatusFilter,
        classFilter: regClassFilter,
        studyModeFilter: regStudyModeFilter,
        searchQuery: debouncedRegSearch,
      });

      const csvCell = (val: string | number | boolean | undefined | null) => {
        const str = val === undefined || val === null ? '' : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      };

      const headers = [
        'መለያ (ID)',
        'ሙሉ ስም',
        'የክርስትና ስም',
        'ስልክ ቁጥር',
        'ጾታ',
        'ዕድሜ',
        'የትምህርት ክፍል',
        'የትምህርት መርሐ ግብር',
        'ሁኔታ',
        'ኢሜይል',
        'ክፍለ ከተማ',
        'ወረዳ',
        'የንስሐ አባት',
        'የአደጋ ጊዜ ተጠሪ',
        'የተጠሪ ስልክ',
        'ማስታወሻ',
        'መጀመሪያ የገቡበት',
        'ለመጨረሻ የታዩበት',
        'ያሳለፉት ሰዓት እና ደቂቃ',
      ];

      const rows = res.items.map((acc) => {
        const p = acc.profile;
        const genderLabel =
          acc.gender === 'male' ? 'ወንድ' : acc.gender === 'female' ? 'ሴት' : '';
        const studyModeLabel =
          acc.studyMode === 'distance' ? 'የርቀት (በ15 ቀን እሑድ)' : 'መደበኛ (ቅዳሜና እሑድ)';
        const statusLabel =
          acc.status === 'approved'
            ? 'የጸደቀ'
            : acc.status === 'reviewed'
            ? 'በመታየት ላይ'
            : acc.status === 'rejected'
            ? 'ውድቅ የተደረገ'
            : 'በመጠባበቅ ላይ';
        return [
          csvCell(acc.id),
          csvCell(acc.fullName),
          csvCell(acc.baptismalName),
          csvCell(acc.phone),
          csvCell(genderLabel),
          csvCell(typeof acc.age === 'number' ? acc.age : ''),
          csvCell(CLASS_LEVEL_LABELS[normalizeClassLevel(acc.ageGroup)]),
          csvCell(studyModeLabel),
          csvCell(statusLabel),
          csvCell(p?.email || ''),
          csvCell(p?.subCity || ''),
          csvCell(p?.woreda || ''),
          csvCell(p?.confessorName || ''),
          csvCell(p?.emergencyName || ''),
          csvCell(p?.emergencyPhone || ''),
          csvCell(acc.notes || ''),
          csvCell(formatActivityDateTime(acc.firstLoginAtMs || acc.lastLoginAtMs)),
          csvCell(formatActivityDateTime(acc.lastActiveAtMs || acc.lastLoginAtMs)),
          csvCell(formatHoursMinutes(acc.totalActiveSeconds)),
        ].join(',');
      });

      const csvContent = `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const dateStr = getTodayIsoDate();
      const link = document.createElement('a');
      link.href = url;
      link.download = `DTKM_Students_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotice(`${res.items.length} የተማሪ መዛግብት በCSV (Excel) ወርደዋል።`);
    } catch (err) {
      onError(formatFirestoreUserError(err, 'መዝገቡን በCSV ማውረድ አልተቻለም።'));
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Segmented View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-end gap-4 border-b border-[#DFCFAF] pb-4 print:hidden">

        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4E5C2]/70 border border-[#DFCFAF] rounded-lg self-start"
          role="tablist"
          aria-label="Student Records Views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'directory'}
            onClick={() => onSubTabChange('directory')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'directory'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>የአባላት መዝገብ</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'activity'}
            onClick={() => onSubTabChange('activity')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'activity'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>የቆይታ ሪፖርት</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'delegates'}
            onClick={() => onSubTabChange('delegates')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'delegates'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>የክፍል ተጠሪዎች</span>
            {activeDelegateMap.size > 0 && (
              <span className="font-mono text-xs tabular-nums opacity-90">
                ({activeDelegateMap.size})
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'promotion'}
            onClick={() => onSubTabChange('promotion')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'promotion'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>ክፍል ማሳደግ</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'archive'}
            onClick={() => onSubTabChange('archive')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'archive'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>የተመረቁ / ማህደር</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'id_cards'}
            onClick={() => onSubTabChange('id_cards')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'id_cards'
                ? 'bg-[#0B53A6] text-white shadow-xs'
                : 'text-[#52473A] hover:text-[#1A1612]'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>መታወቂያ ካርድ (ID)</span>
          </button>
        </div>
      </div>

      {/* Sub-view 1: Student Accounts Directory & Legacy Registrations */}
      {subTab === 'directory' && (
        <div className="space-y-4">
          {/* Registration Payment Account Configuration (Shown upfront to new students) */}
          <div className="bg-[#FFFDF7] border border-[#C9973E]/70 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-[#FBF4E2] border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#0B53A6] text-[#F6E9CB] flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-[#1A1612]">
                    የምዝገባ ክፍያ አካውንት ቅንብር (ለተማሪዎች ፊት ለፊት የሚታይ)
                  </h4>
                  <p className="text-[11px] sm:text-xs text-[#5C4E3D] truncate">
                    {registrationPaymentConfig?.accountNumber ? (
                      <>
                        <span className="font-semibold text-[#0B53A6]">
                          {registrationPaymentConfig.bankOrChannelName}
                        </span>
                        {' · '}
                        <span className="font-mono font-bold text-[#1A1612]">
                          {registrationPaymentConfig.accountNumber}
                        </span>
                        {' · '}
                        <span className="font-bold text-[#8B1E1E]">
                          {registrationPaymentConfig.feeAmountEtb} ብር
                        </span>
                        {' · '}
                        <span>
                          {registrationPaymentConfig.isEnabled ? 'ክፍት (ንቁ)' : 'ተዘግቷል'}
                        </span>
                      </>
                    ) : (
                      <span className="text-[#8B1E1E] font-semibold">
                        የምዝገባ ክፍያ አካውንት ቁጥር ገና አልተቀመጠም — ተማሪዎች በTransaction ID እንዲከፍሉ ያስገቡ።
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentConfigOpen((prev) => !prev)}
                className="h-8 px-3 text-xs font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{paymentConfigOpen ? 'ቅንብሩን ዝጋ' : 'አካውንት አዘጋጅ / ቀይር'}</span>
              </button>
            </div>

            {paymentConfigOpen && (
              <form onSubmit={handleSavePaymentConfig} className="p-4 space-y-3 bg-[#FFFDF7]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      ዋና ባንክ ወይም የክፍያ መንገድ <span className="text-[#8B1E1E]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={payBankName}
                      onChange={(e) => setPayBankName(e.target.value)}
                      placeholder="ለምሳሌ፡ የኢትዮጵያ ንግድ ባንክ (CBE)"
                      className="w-full h-9 px-3 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      አካውንት ቁጥር / ስልክ <span className="text-[#8B1E1E]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={payAccountNumber}
                      onChange={(e) => setPayAccountNumber(e.target.value)}
                      placeholder="ለምሳሌ፡ 1000123456789"
                      className="w-full h-9 px-3 text-xs sm:text-sm font-mono bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      የአካውንቱ ባለቤት ስም <span className="text-[#8B1E1E]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={payAccountHolder}
                      onChange={(e) => setPayAccountHolder(e.target.value)}
                      placeholder="ለምሳሌ፡ ደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ት/ቤት"
                      className="w-full h-9 px-3 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      ተጨማሪ የክፍያ መንገድ (አማራጭ)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={paySecondaryChannel}
                      onChange={(e) => setPaySecondaryChannel(e.target.value)}
                      placeholder="ለምሳሌ፡ ቴሌብር (Telebirr)"
                      className="w-full h-9 px-3 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      ተጨማሪ አካውንት / ስልክ (አማራጭ)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={paySecondaryAccount}
                      onChange={(e) => setPaySecondaryAccount(e.target.value)}
                      placeholder="ለምሳሌ፡ 0912345678"
                      className="w-full h-9 px-3 text-xs sm:text-sm font-mono bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      የምዝገባ ክፍያ መጠን (በብር) <span className="text-[#8B1E1E]">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step={1}
                      required
                      value={payFeeEtb}
                      onChange={(e) => setPayFeeEtb(e.target.value)}
                      className="w-full h-9 px-3 text-xs sm:text-sm font-mono bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-bold text-[#3D3329] mb-1">
                      ለተመዝጋቢው የሚታይ መመሪያ (አማራጭ)
                    </label>
                    <input
                      type="text"
                      maxLength={280}
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="ለምሳሌ፡ ክፍያ ከፈጸሙ በኋላ ከባንክ የተላከውን Transaction ID ያስገቡ።"
                      className="w-full h-9 px-3 text-xs sm:text-sm bg-white border border-[#D4C29E] rounded-lg focus:border-[#0B53A6] focus:outline-none"
                    />
                  </div>
                  <label className="sm:col-span-3 h-9 px-3 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg inline-flex items-center gap-2 text-xs font-semibold text-[#1A1612] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={payEnabled}
                      onChange={(e) => setPayEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#0B53A6]"
                    />
                    <span>በTransaction ID ምዝገባ ክፍት ይሁን</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingPayConfig}
                    className="sm:col-span-2 h-9 px-4 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingPayConfig ? 'በማስቀመጥ...' : 'አካውንቱን አስቀምጥ'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Cross-Class Pending Payment & Class Eligibility Verification Queue */}
          {pendingVerificationStudents.length > 0 && (
            <div className="bg-[#FFFDF7] border-2 border-[#8B1E1E]/45 rounded-xl overflow-hidden shadow-xs">
              <div className="px-4 py-3 bg-[#8B1E1E] text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F6E9CB] shrink-0" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold">
                      ክፍያ (Transaction ID) እና የክፍል ብቃት ማረጋገጫ የሚጠብቁ አዲስ ተማሪዎች (
                      {pendingVerificationStudents.length})
                    </h4>
                    <p className="text-[11px] text-[#F6E9CB]/90">
                      ብሩ መግባቱን እና የተማሪው ዕድሜ ለተመረጠው ክፍል ብቁ መሆኑን አረጋግጠው ያጽድቁ ወይም ክፍሉን ያስተካክሉ።
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 text-[11px] font-bold bg-white/15 border border-white/25 rounded-md font-mono tabular-nums">
                  በመጠባበቅ ላይ፡ {pendingVerificationStudents.length}
                </span>
              </div>

              <div className="divide-y divide-[#DFCFAF] max-h-[540px] overflow-y-auto">
                {pendingVerificationStudents.map((acc) => {
                  const chosenClass =
                    draftClassByStudent[acc.id] ?? normalizeClassLevel(acc.ageGroup);
                  const eligibility = evaluateStudentClassEligibility(acc.age, chosenClass);
                  const txPaid = Boolean(verifyPaymentConfirmed[acc.id]);
                  const eligOk = Boolean(verifyEligibilityConfirmed[acc.id]);
                  const isBusy = verifyingBusyId === acc.id;
                  const isRejectOpen = rejectingStudentId === acc.id;

                  return (
                    <div key={acc.id} className="p-3.5 sm:p-4 bg-[#FFFDF7] space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                        {/* Student Info + Payment Proof + Age/Class Eligibility */}
                        <div className="space-y-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenDossier(acc, false)}
                              className="text-sm font-bold text-[#0B53A6] hover:underline cursor-pointer"
                            >
                              {acc.fullName}
                            </button>
                            <span className="font-mono text-xs font-semibold text-[#3D3329] bg-[#FBF4E2] px-2 py-0.5 rounded border border-[#DFCFAF]">
                              {acc.phone}
                            </span>
                            {typeof acc.age === 'number' && (
                              <span className="text-xs font-bold text-[#1A1612] bg-[#F3E7C9] px-2 py-0.5 rounded border border-[#D4C29E]">
                                ዕድሜ፡ {acc.age} ዓመት
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-[#5C4E3D]">
                              {acc.baptismalName ? `ክርስትና፡ ${acc.baptismalName}` : ''}
                            </span>
                          </div>

                          {/* Transaction ID & Payment Proof Box */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {acc.registrationTxId ? (
                              <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#0B53A6]/30 text-[#0B53A6]">
                                <span className="font-semibold">Transaction ID:</span>
                                <span className="font-mono font-bold text-[#1A1612] select-all">
                                  {acc.registrationTxId}
                                </span>
                                {acc.registrationPaymentChannel && (
                                  <span className="text-[#4A3E31]">
                                    · {acc.registrationPaymentChannel}
                                  </span>
                                )}
                                {typeof acc.registrationFeeEtb === 'number' && (
                                  <span className="font-bold text-[#8B1E1E]">
                                    · {acc.registrationFeeEtb} ብር
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded bg-[#FBF4E2] border border-[#DFCFAF] text-[#5C4E3D]">
                                {acc.accessCodeId
                                  ? 'በአስተዳደር ኮድ የተመዘገበ'
                                  : 'ያለ Transaction ID የተመዘገበ'}
                              </span>
                            )}

                            {/* Class Age Eligibility Badge */}
                            <div
                              className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                                eligibility.isEligible
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-amber-50 border-amber-300 text-amber-900'
                              }`}
                            >
                              {eligibility.isEligible ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                              )}
                              <span>{eligibility.messageAm}</span>
                              {!eligibility.isEligible && eligibility.recommendedClass && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftClassByStudent((prev) => ({
                                      ...prev,
                                      [acc.id]: eligibility.recommendedClass!,
                                    }))
                                  }
                                  className="ml-1 px-2 py-0.5 text-[11px] font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded cursor-pointer"
                                >
                                  ወደ {eligibility.recommendedLabelAm} ቀይር
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Admin Two-Step Verification Checkboxes */}
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs">
                            {acc.registrationTxId && (
                              <label className="inline-flex items-center gap-2 font-semibold text-[#1A1612] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={txPaid}
                                  onChange={(e) =>
                                    setVerifyPaymentConfirmed((prev) => ({
                                      ...prev,
                                      [acc.id]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                                />
                                <span>
                                  በTransaction ID (<span className="font-mono">{acc.registrationTxId}</span>) ብሩ መግባቱን አረጋግጫለሁ
                                </span>
                              </label>
                            )}

                            <label className="inline-flex items-center gap-2 font-semibold text-[#1A1612] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={eligOk}
                                onChange={(e) =>
                                  setVerifyEligibilityConfirmed((prev) => ({
                                    ...prev,
                                    [acc.id]: e.target.checked,
                                  }))
                                }
                                className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                              />
                              <span>
                                ለ«{CLASS_LEVEL_LABELS[chosenClass]}» ({CLASS_LEVEL_AGE_RULES[chosenClass].ageRangeAm}) ብቁ መሆኑን አረጋግጫለሁ
                              </span>
                            </label>
                          </div>
                        </div>

                        {/* Class Selector & Verify Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            aria-label="የተማሪ ክፍል ምርጫ"
                            value={chosenClass}
                            disabled={isBusy}
                            onChange={(e) =>
                              setDraftClassByStudent((prev) => ({
                                ...prev,
                                [acc.id]: e.target.value as ClassLevelKey,
                              }))
                            }
                            className="h-9 px-2.5 text-xs font-semibold border border-[#D4C29E] rounded-lg bg-white text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                          >
                            <option value="kedamay">{t.register.ageOptions.kedamay}</option>
                            <option value="kaelay">{t.register.ageOptions.kaelay}</option>
                            <option value="salsay">{t.register.ageOptions.salsay}</option>
                            <option value="rabay">{t.register.ageOptions.rabay}</option>
                          </select>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onOpenDossier(acc, false)}
                            className="h-9 px-3 text-xs font-semibold bg-[#FBF4E2] hover:bg-[#F3E5C2] text-[#0B53A6] border border-[#C9973E] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>ማኅደር</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleVerifyAndApprovePending(acc)}
                            className="h-9 px-3.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {isBusy
                                ? 'በማጽደቅ...'
                                : acc.registrationTxId
                                ? 'ብሩ ገብቷል እና ብቁ ነው — አጽድቅ'
                                : 'ብቁ ነው — አጽድቅ'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setRejectingStudentId((prev) => (prev === acc.id ? null : acc.id))
                            }
                            className="h-9 px-3 text-xs font-semibold bg-[#FDF2F2] hover:bg-red-100 text-[#8B1E1E] border border-[#8B1E1E]/35 rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>ውድቅ አድርግ</span>
                          </button>
                        </div>
                      </div>

                      {isRejectOpen && (
                        <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={400}
                            value={rejectReasonMap[acc.id] ?? ''}
                            onChange={(e) =>
                              setRejectReasonMap((prev) => ({ ...prev, [acc.id]: e.target.value }))
                            }
                            placeholder="ምክንያት (ለምሳሌ፡ የTransaction ID ክፍያ አልተገኘም ወይም ለክፍሉ ብቁ አይደለም)..."
                            className="flex-1 min-w-[240px] h-9 px-3 text-xs bg-white border border-[#8B1E1E]/40 rounded-lg focus:outline-none focus:border-[#8B1E1E]"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRejectPending(acc)}
                            className="h-9 px-3.5 text-xs font-bold bg-[#8B1E1E] hover:bg-[#6E1717] text-white rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            ውድቅ አድርግ እና አስቀምጥ
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingStudentId(null)}
                            className="h-9 px-3 text-xs bg-[#FBF4E2] border border-[#D4C29E] rounded-lg cursor-pointer"
                          >
                            ተው
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dedicated Class-Only Selector Buttons (Never mix all classes together) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['kedamay', 'kaelay', 'salsay', 'rabay'] as ClassLevelKey[]).map((cls) => {
              const active = regClassFilter === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setRegClassFilter(cls)}
                  className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#0B53A6] text-white border-[#0B53A6] shadow-xs'
                      : 'bg-[#FFFDF7] text-[#1A1612] border-[#DFCFAF] hover:bg-[#FBF4E2]'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-bold truncate">
                    {CLASS_LEVEL_LABELS[cls]}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-xs font-mono font-bold rounded-md tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FBF4E2] text-[#0B53A6] border border-[#DFCFAF]'
                    }`}
                  >
                    {registryStats.byClass[cls]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Single Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl p-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-[#706252] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="ሙሉ ስም መጀመሪያ፣ ስልክ (09...) ወይም stu_..."
                className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'ሁሉም' },
                    { id: 'regular', label: 'መደበኛ' },
                    { id: 'distance', label: 'የርቀት (Coming Soon)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRegStudyModeFilter(opt.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      regStudyModeFilter === opt.id
                        ? 'bg-[#0B53A6] text-white'
                        : 'text-[#4A3E31] hover:bg-[#FAF7F0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Status Filter"
                value={regStatusFilter}
                onChange={(e) => setRegStatusFilter(e.target.value as 'all' | StudentAccountStatus)}
                className="h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              >
                <option value="all">{t.teachings.all}</option>
                <option value="pending">{t.register.statusLabels.pending}</option>
                <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                <option value="approved">{t.register.statusLabels.approved}</option>
                <option value="rejected">ውድቅ የተደረገ</option>
                <option value="archived">በማህደር (ተመርቋል)</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  setAccountsReloadTick((tick) => tick + 1);
                  onRefreshCounts();
                }}
                disabled={loadingAccountsPage}
                title="መዝገቡን አድስ"
                className="h-9 w-9 inline-flex items-center justify-center bg-[#FFFDF7] border border-[#DFCFAF] text-[#0B53A6] hover:bg-[#EDE6D6] rounded-lg cursor-pointer disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loadingAccountsPage ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setWalkInOpen(true)}
                className="h-9 px-3.5 text-xs font-semibold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>አዲስ ተማሪ መዝግብ</span>
              </button>

              <button
                type="button"
                disabled={exportingCsv}
                onClick={() => void handleExportCsv()}
                className="h-9 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] hover:bg-[#EDE6D6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55 transition-colors"
              >
                <Download className="w-4 h-4 text-[#0B53A6]" />
                <span>{exportingCsv ? 'በማውረድ ላይ...' : 'CSV አውርድ'}</span>
              </button>
            </div>
          </div>

          {/* Pending Student PIN Reset Requests */}
          {pendingStudentPinResets.length > 0 && (
            <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-[#8B1E1E]">
                <KeyRound className="w-4 h-4 shrink-0" />
                <h4 className="text-xs sm:text-sm font-bold">
                  የተማሪዎች የይለፍ ቃል (PIN) ዳግም ማስጀመሪያ ጥያቄዎች ({pendingStudentPinResets.length})
                </h4>
              </div>
              <div className="space-y-2">
                {pendingStudentPinResets.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white border border-[#DFCFAF] rounded-lg p-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#1F1915]">
                        {req.requesterName}{' '}
                        <span className="font-mono text-[#0B53A6]">({req.phone})</span>
                      </p>
                      {req.note && <p className="text-[11px] text-[#5C4E3D]">{req.note}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <input
                        type="text"
                        value={pinInputs[req.id] || ''}
                        onChange={(e) =>
                          setPinInputs((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="አዲስ PIN (ቢያንስ 4)..."
                        className="px-2.5 py-1.5 text-xs bg-[#FAF7F0] border border-[#D4C29E] rounded-md w-40 font-mono"
                      />
                      <button
                        type="button"
                        disabled={resolvingPinId === req.id}
                        onClick={() => handleResolveStudentPinReset(req)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 cursor-pointer"
                      >
                        {resolvingPinId === req.id ? 'በመቀየር ላይ...' : 'PIN ቀይርና አጽዳ'}
                      </button>
                      <button
                        type="button"
                        disabled={resolvingPinId === req.id}
                        onClick={() => handleDismissStudentPinReset(req)}
                        className="px-2.5 py-1.5 text-xs text-[#5C4E3D] hover:text-[#8B1E1E] cursor-pointer"
                      >
                        ዝጋ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#DFCFAF] overflow-hidden">
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">ጠቅላላ ተማሪዎች</p>
              <p className="text-xl font-bold font-mono text-[#1A1612] tabular-nums mt-0.5">
                {registryStats.total}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">የጸደቁ አባላት</p>
              <p className="text-xl font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                {registryStats.approved}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">ማጽደቂያ የሚጠብቁ</p>
              <p className="text-xl font-bold font-mono text-[#8B1E1E] tabular-nums mt-0.5">
                {registryStats.pending}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">የጾታ ስብጥር</p>
              <p className="text-sm font-bold font-mono text-[#0B53A6] tabular-nums mt-1.5">
                ወንድ {registryStats.male} · ሴት {registryStats.female}
              </p>
            </div>
          </div>

          {/* Student Accounts Directory Table */}
          <div className="space-y-2.5">
            {selectedIds.length > 0 && (
              <div className="bg-[#FDF1D6] border border-[#C9973E] rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-bold text-[#1F1915]">
                  ❖ {selectedIds.length} ያልጸደቁ ተማሪዎች ተመርጠዋል
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={batchApproving}
                    onClick={() => void handleBatchApprove()}
                    className="px-3.5 py-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {batchApproving
                        ? 'በማጽደቅ ላይ...'
                        : `የተመረጡትን አጽድቅ (${selectedIds.length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#3D3329] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
                  >
                    ምርጫ አጽዳ
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D]">
              <span className="font-bold text-[#8B1E1E]">
                {isExactPhoneLookup
                  ? `ቀጥታ ፍለጋ፡ ${pagedAccounts.length}`
                  : `በዚህ ገጽ ${pagedAccounts.length} / ጠቅላላ ${registryStats.total.toLocaleString()}`}
              </span>
              <span>
                {loadingAccountsPage
                  ? 'ከዳታቤዝ በመጫን ላይ...'
                  : 'ሙሉ ባለ ፮ ክፍል መረጃውን ለማየት «ማኅደር» የሚለውን ይጫኑ'}
              </span>
            </div>

            {loadingAccountsPage && pagedAccounts.length === 0 ? (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
                የተማሪዎች መዝገብ ከዳታቤዝ በመጫን ላይ ነው...
              </div>
            ) : pagedAccounts.length === 0 ? (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
                በተመረጠው ማጣሪያ የተመዘገበ ተማሪ የለም። (በስም መጀመሪያ ወይም በስልክ ቁጥር 09... ይሞክሩ)
              </div>
            ) : (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#4A3E31]">
                        <th className="py-2.5 px-2.5 text-center w-10">
                          <input
                            type="checkbox"
                            aria-label="ሁሉንም ያልጸደቁ ምረጥ"
                            title="በገጹ ያሉ ያልጸደቁ ተማሪዎችን ሁሉ ምረጥ"
                            disabled={pendingOnPage.length === 0}
                            checked={allPendingSelected}
                            onChange={toggleSelectAllPending}
                            className="w-4 h-4 accent-[#0B53A6] cursor-pointer disabled:opacity-40"
                          />
                        </th>
                        <th className="py-2.5 px-3 text-center w-12">#</th>
                        <th className="py-2.5 px-3">ተማሪ እና ጉርድ ፎቶ</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">ስልክ ቁጥር</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">ጾታ / ዕድሜ</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">የትምህርት ክፍል</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">ሁኔታ</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">ማኅደር / እርምጃ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFCFAF]/80 text-sm">
                      {pagedAccounts.map((acc, idx) => {
                        const delKey = `studentAcc-${acc.id}`;
                        const p = acc.profile;
                        const rowNum = regPageIndex * REG_PAGE_SIZE + idx + 1;
                        const isSelectable = acc.status !== 'approved';
                        const isSelected = selectedIds.includes(acc.id);
                        return (
                          <tr
                            key={acc.id}
                            className={`transition-colors align-middle ${
                              isSelected ? 'bg-[#FDF1D6]/60' : 'hover:bg-[#FBF4E2]/45'
                            }`}
                          >
                            <td className="py-2.5 px-2.5 text-center">
                              {isSelectable ? (
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${acc.fullName}`}
                                  checked={isSelected}
                                  onChange={() => toggleSelectRow(acc.id)}
                                  className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                                />
                              ) : (
                                <span className="text-xs text-emerald-700 font-bold" title="ጸድቋል">
                                  ✓
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center text-xs text-[#7D6C57] font-mono tabular-nums">
                              {rowNum}
                            </td>
                            <td className="py-2.5 px-3 min-w-[235px]">
                              <div className="flex items-center gap-3">
                                {p?.photoDataUrl ? (
                                  <img
                                    src={p.photoDataUrl}
                                    alt={acc.fullName}
                                    className="w-9 aspect-[3/4] object-cover rounded border border-[#C9973E] bg-[#FBF4E2] shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 aspect-[3/4] rounded border border-[#D4C29E] bg-[#FBF4E2] flex items-center justify-center text-[#8B7A63] shrink-0">
                                    <UserIcon className="w-4 h-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onOpenDossier(acc)}
                                      className="font-semibold text-[#1F1915] hover:text-[#0B53A6] text-left leading-snug cursor-pointer"
                                    >
                                      {acc.fullName}
                                    </button>
                                    {activeDelegateMap.get(acc.id) && (
                                      <span
                                        title={activeDelegateMap.get(acc.id)?.titleAm}
                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded bg-blue-50 text-[#0B53A6] border border-blue-200"
                                      >
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>ተጠሪ</span>
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#5C4E3D] mt-0.5 truncate">
                                    {acc.baptismalName ? `ክርስትና፡ ${acc.baptismalName}` : 'ክርስትና፡ —'}
                                    {p?.confessorName ? ` · ንስሐ አባት፡ ${p.confessorName}` : ''}
                                    {acc.studyMode === 'distance' ? ' · ' : ''}
                                    {acc.studyMode === 'distance' && (
                                      <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300">
                                        የርቀት (Coming Soon)
                                      </span>
                                    )}
                                  </p>
                                  {acc.registrationTxId && (
                                    <p className="text-[11px] font-mono text-[#0B53A6] mt-0.5 truncate max-w-[260px]">
                                      TX: {acc.registrationTxId}
                                      {typeof acc.registrationFeeEtb === 'number'
                                        ? ` (${acc.registrationFeeEtb} ብር)`
                                        : ''}
                                    </p>
                                  )}
                                  {acc.status === 'rejected' && acc.rejectionReason && (
                                    <p className="text-[11px] text-[#8B1E1E] mt-0.5 truncate max-w-[260px]">
                                      ምክንያት፡ {acc.rejectionReason}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap font-mono text-xs sm:text-sm font-semibold text-[#0B53A6] tabular-nums">
                              {acc.phone}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#3D3329] tabular-nums">
                              {acc.gender || typeof acc.age === 'number' ? (
                                <div>
                                  <span>
                                    {acc.gender === 'male'
                                      ? 'ወንድ'
                                      : acc.gender === 'female'
                                      ? 'ሴት'
                                      : '—'}
                                    {typeof acc.age === 'number' ? ` · ${acc.age} ዓመት` : ''}
                                  </span>
                                  {acc.status !== 'approved' &&
                                    typeof acc.age === 'number' &&
                                    !evaluateStudentClassEligibility(acc.age, acc.ageGroup).isEligible && (
                                      <p className="text-[10px] font-bold text-amber-800 mt-0.5">
                                        ⚠ ከክፍል ዕድሜ ውጭ
                                      </p>
                                    )}
                                </div>
                              ) : (
                                <span className="text-[#8B7A63]">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <select
                                aria-label="Class Level"
                                value={normalizeClassLevel(acc.ageGroup)}
                                onChange={async (e) => {
                                  const prevAgeGroup = acc.ageGroup;
                                  const nextAgeGroup = e.target.value as AgeGroup;
                                  setPagedAccounts((prev) =>
                                    prev.map((row) =>
                                      row.id === acc.id ? { ...row, ageGroup: nextAgeGroup } : row
                                    )
                                  );
                                  try {
                                    await adminUpdateStudentAccount(acc.id, {
                                      status: acc.status,
                                      department: acc.department,
                                      ageGroup: nextAgeGroup,
                                      notes: acc.notes,
                                    });
                                    onRefreshCounts();
                                  } catch (err) {
                                    setPagedAccounts((prev) =>
                                      prev.map((row) =>
                                        row.id === acc.id ? { ...row, ageGroup: prevAgeGroup } : row
                                      )
                                    );
                                    onError(
                                      formatFirestoreUserError(err, 'የትምህርት ክፍሉን ማዘመን አልተቻለም።')
                                    );
                                  }
                                }}
                                className="h-8 px-2.5 text-xs border border-[#D4C29E] rounded bg-[#FFFDF7] text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
                              >
                                <option value="kedamay">{t.register.ageOptions.kedamay}</option>
                                <option value="kaelay">{t.register.ageOptions.kaelay}</option>
                                <option value="salsay">{t.register.ageOptions.salsay}</option>
                                <option value="rabay">{t.register.ageOptions.rabay}</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <select
                                aria-label="Status"
                                value={acc.status}
                                onChange={async (e) => {
                                  const prevStatus = acc.status;
                                  const nextStatus = e.target.value as StudentAccountStatus;
                                  setPagedAccounts((prev) =>
                                    prev.map((row) =>
                                      row.id === acc.id ? { ...row, status: nextStatus } : row
                                    )
                                  );
                                  try {
                                    await adminUpdateStudentAccount(acc.id, {
                                      status: nextStatus,
                                      department: acc.department,
                                      ageGroup: acc.ageGroup,
                                      notes: acc.notes,
                                    });
                                    onRefreshCounts();
                                  } catch (err) {
                                    setPagedAccounts((prev) =>
                                      prev.map((row) =>
                                        row.id === acc.id ? { ...row, status: prevStatus } : row
                                      )
                                    );
                                    onError(
                                      formatFirestoreUserError(err, 'የተማሪውን ሁኔታ ማዘመን አልተቻለም።')
                                    );
                                  }
                                }}
                                className={`h-8 px-2.5 text-xs font-semibold border border-[#D4C29E] rounded bg-[#FFFDF7] focus:border-[#0B53A6] focus:outline-none ${
                                  acc.status === 'approved'
                                    ? 'text-emerald-800'
                                    : acc.status === 'reviewed'
                                    ? 'text-[#0B53A6]'
                                    : acc.status === 'rejected'
                                    ? 'text-[#8B1E1E]'
                                    : 'text-[#9A3412]'
                                }`}
                              >
                                <option value="pending">{t.register.statusLabels.pending}</option>
                                <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                                <option value="approved">{t.register.statusLabels.approved}</option>
                                <option value="rejected">ውድቅ የተደረገ</option>
                                <option value="archived">በማህደር (ተመርቋል)</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenDossier(acc, false)}
                                  className="h-8 px-2.5 text-xs font-medium bg-[#FBF4E2] hover:bg-[#F3E5C2] text-[#0B53A6] border border-[#C9973E] rounded inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                                  title="ሙሉ ማኅደር ይክፈቱ"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>ማኅደር</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onOpenDossier(acc, true)}
                                  className="h-8 px-2.5 text-xs font-medium bg-[#FFFDF7] hover:bg-emerald-50 text-emerald-800 border border-emerald-600/50 rounded inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                                  title="የተማሪውን መረጃ አስተካክል ወይም የቀረውን ሙላ"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>አስተካክል</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    onSetIdCardFocusStudent(acc);
                                    onSubTabChange('id_cards');
                                  }}
                                  className="h-8 px-2.5 text-xs font-medium bg-[#FFFDF7] hover:bg-[#F3E5C2] text-[#8B1E1E] border border-[#C9973E] rounded inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                                  title="የተማሪ መታወቂያ (ID & QR) አዘጋጅ"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>መታወቂያ</span>
                                </button>

                                {acc.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        setPagedAccounts((prev) =>
                                          prev.map((row) =>
                                            row.id === acc.id ? { ...row, status: 'approved' } : row
                                          )
                                        );
                                        await adminUpdateStudentAccount(acc.id, {
                                          status: 'approved',
                                          department: acc.department,
                                          ageGroup: acc.ageGroup,
                                          notes: acc.notes,
                                        });
                                        onRefreshCounts();
                                        onNotice(
                                          `የተማሪ ${acc.fullName} (${acc.phone}) ምዝገባ ጸድቋል! የእንኳን ደህና መጡ ማንቂያ በተማሪው ፖርታል ውስጥ ተልኳል።`
                                        );
                                      } catch (err) {
                                        onError(
                                          formatFirestoreUserError(err, 'ማጽደቅ አልተቻለም።')
                                        );
                                      }
                                    }}
                                    className="h-8 px-2.5 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>አጽድቅ</span>
                                  </button>
                                )}

                                {confirmDeleteKey === delKey ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteAccount(acc.id)}
                                      className="h-8 px-2 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                    >
                                      {t.admin.confirmYes}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="h-8 px-2 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                    >
                                      {t.admin.cancel}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(delKey)}
                                    className="h-8 w-8 inline-flex items-center justify-center bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                                    title={t.admin.delete}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!isExactPhoneLookup && (regPageIndex > 0 || regHasMore) && (
                  <div className="px-4 py-3 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-mono tabular-nums text-[#4A3E31]">
                      ገጽ {regPageIndex + 1} · {regPageIndex * REG_PAGE_SIZE + 1}–
                      {regPageIndex * REG_PAGE_SIZE + pagedAccounts.length} (ከ{' '}
                      {registryStats.total.toLocaleString()} ተማሪዎች)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={regPageIndex === 0 || loadingAccountsPage}
                        onClick={() => setRegPageIndex((p) => Math.max(0, p - 1))}
                        className="px-3 py-1.5 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>ቀዳሚ ገጽ</span>
                      </button>
                      <button
                        type="button"
                        disabled={!regHasMore || !regNextCursor || loadingAccountsPage}
                        onClick={() => {
                          if (!regNextCursor) return;
                          const nextIdx = regPageIndex + 1;
                          setRegPageCursors((prev) => {
                            const copy = [...prev];
                            copy[nextIdx] = regNextCursor;
                            return copy;
                          });
                          setRegPageIndex(nextIdx);
                        }}
                        className="px-3 py-1.5 font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>ቀጣይ ገጽ</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Legacy Member Registrations Table (if any) */}
          {filteredRegistrations.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h3 className="text-sm font-bold text-[#8B1E1E]">
                ❖ ቀደም ሲል የተላኩ የአባልነት ምዝገባዎች ({filteredRegistrations.length})
              </h3>
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#4A3E31]">
                        <th className="py-2.5 px-3.5 text-center w-11">#</th>
                        <th className="py-2.5 px-3.5">ሙሉ ስም</th>
                        <th className="py-2.5 px-3.5 whitespace-nowrap">ስልክ / ኢሜይል</th>
                        <th className="py-2.5 px-3.5 whitespace-nowrap">የትምህርት ክፍል</th>
                        <th className="py-2.5 px-3.5 whitespace-nowrap">ሁኔታ</th>
                        <th className="py-2.5 px-3.5 text-right whitespace-nowrap">እርምጃ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFCFAF]/80 text-sm">
                      {pagedLegacyRegistrations.map((reg, idx) => {
                        const delKey = `reg-${reg.id}`;
                        const rowNum = legacyRegPage * REG_PAGE_SIZE + idx + 1;
                        return (
                          <tr
                            key={reg.id}
                            className="hover:bg-[#FBF4E2]/45 transition-colors align-middle"
                          >
                            <td className="py-2.5 px-3.5 text-center text-xs text-[#7D6C57] font-mono tabular-nums">
                              {rowNum}
                            </td>
                            <td className="py-2.5 px-3.5 min-w-[180px]">
                              <p className="font-semibold text-[#1F1915]">{reg.fullName}</p>
                              {reg.baptismalName && (
                                <p className="text-xs text-[#5C4E3D] mt-0.5">
                                  የክርስትና ስም፡ {reg.baptismalName}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap text-xs text-[#3D3329]">
                              <span className="font-mono tabular-nums font-semibold text-[#0B53A6]">
                                {reg.phone}
                              </span>
                              {reg.email && (
                                <span className="block text-[#5C4E3D] mt-0.5">{reg.email}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap text-xs text-[#3D3329]">
                              {t.register.ageOptions[reg.ageGroup]}
                            </td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap">
                              <select
                                aria-label="Status"
                                value={reg.status}
                                onChange={(e) =>
                                  adminUpdateRegistration(reg.id, {
                                    status: e.target.value as RegistrationStatus,
                                    department: reg.department,
                                    notes: reg.notes,
                                  })
                                }
                                className={`h-8 px-2.5 text-xs font-semibold border border-[#D4C29E] rounded bg-[#FFFDF7] focus:border-[#0B53A6] focus:outline-none ${
                                  reg.status === 'approved'
                                    ? 'text-emerald-800'
                                    : reg.status === 'reviewed'
                                    ? 'text-[#0B53A6]'
                                    : 'text-[#9A3412]'
                                }`}
                              >
                                <option value="pending">{t.register.statusLabels.pending}</option>
                                <option value="reviewed">{t.register.statusLabels.reviewed}</option>
                                <option value="approved">{t.register.statusLabels.approved}</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-3.5 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                {reg.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adminUpdateRegistration(reg.id, {
                                        status: 'approved',
                                        department: reg.department,
                                        notes: reg.notes,
                                      })
                                    }
                                    className="h-8 px-2.5 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{pickLang(lang, 'አጽድቅ', 'Approve')}</span>
                                  </button>
                                )}

                                {confirmDeleteKey === delKey ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLegacy(reg.id)}
                                      className="h-8 px-2.5 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                                    >
                                      {t.admin.confirmYes}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="h-8 px-2.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                                    >
                                      {t.admin.cancel}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(delKey)}
                                    className="h-8 w-8 inline-flex items-center justify-center bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer"
                                    title={t.admin.delete}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {legacyTotalPages > 1 && (
                  <div className="px-4 py-3 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="font-mono tabular-nums text-[#4A3E31]">
                      ገጽ {legacyRegPage + 1} / {legacyTotalPages} ({filteredRegistrations.length} መዝገቦች)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={legacyRegPage === 0}
                        onClick={() => setLegacyRegPage((p) => Math.max(0, p - 1))}
                        className="px-3 py-1.5 font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>ቀዳሚ ገጽ</span>
                      </button>
                      <button
                        type="button"
                        disabled={legacyRegPage >= legacyTotalPages - 1}
                        onClick={() =>
                          setLegacyRegPage((p) => Math.min(legacyTotalPages - 1, p + 1))
                        }
                        className="px-3 py-1.5 font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>ቀጣይ ገጽ</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 1B: Class Level Batch Promotion */}
      {subTab === 'promotion' && (() => {
        const eligibleStudents = studentAccounts.filter(
          (acc) =>
            acc.status === 'approved' && normalizeClassLevel(acc.ageGroup) === promoSourceClass
        );
        const allEligibleSelected =
          eligibleStudents.length > 0 &&
          eligibleStudents.every((s) => promoSelectedIds.includes(s.id));

        return (
          <div className="space-y-5">
            <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B53A6] flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#8B1E1E]" />
                    <span>ዓመታዊ የክፍል ዝውውር እና ምረቃ (Class Promotion)</span>
                  </h3>
                  <p className="text-xs text-[#5C4E3D] mt-0.5">
                    የትምህርት ዘመኑን ያጠናቀቁ ተማሪዎችን በቡድን ወደ ቀጣዩ ክፍል (ቀዳማይ → ካዕላይ → ሳልሣይ → ራብዓይ → ማህደር) ያሳድጉ።
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                    አሁን ያሉበት ክፍል (Source Class)
                  </label>
                  <select
                    value={promoSourceClass}
                    onChange={(e) => setPromoSourceClass(e.target.value as ClassLevelKey)}
                    className="w-full h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg"
                  >
                    {(['kedamay', 'kaelay', 'salsay', 'rabay'] as ClassLevelKey[]).map((cls) => (
                      <option key={cls} value={cls}>
                        {CLASS_LEVEL_LABELS[cls]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#4A3E31] mb-1">
                    የሚዛወሩበት ክፍል / ሁኔታ (Promote To)
                  </label>
                  <select
                    value={promoTarget}
                    onChange={(e) =>
                      setPromoTarget(e.target.value as ClassLevelKey | 'archived')
                    }
                    className="w-full h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg font-semibold text-[#0B53A6]"
                  >
                    {(['kedamay', 'kaelay', 'salsay', 'rabay'] as ClassLevelKey[]).map((cls) => (
                      <option key={cls} value={cls}>
                        {CLASS_LEVEL_LABELS[cls]}
                      </option>
                    ))}
                    <option value="archived">ተመርቀዋል — ወደ ማህደር (Archive) አዛውር</option>
                  </select>
                </div>

                <div>
                  <button
                    type="button"
                    disabled={promotingBusy || promoSelectedIds.length === 0}
                    onClick={async () => {
                      const targets = eligibleStudents.filter((s) =>
                        promoSelectedIds.includes(s.id)
                      );
                      if (targets.length === 0) return;
                      setPromotingBusy(true);
                      try {
                        const count = await adminBatchPromoteStudents(targets, promoTarget);
                        setPromoSelectedIds([]);
                        setAccountsReloadTick((tck) => tck + 1);
                        onRefreshCounts();
                        onNotice(
                          promoTarget === 'archived'
                            ? `${count} ተማሪዎች ተመርቀው ወደ ማህደር ተዛውረዋል።`
                            : `${count} ተማሪዎች ወደ ${CLASS_LEVEL_LABELS[promoTarget]} ተዛውረዋል።`
                        );
                      } catch (err) {
                        onError(
                          formatFirestoreUserError(err, 'ተማሪዎችን ማሳደግ አልተቻለም።')
                        );
                      } finally {
                        setPromotingBusy(false);
                      }
                    }}
                    className="w-full h-9 px-4 text-xs font-bold bg-[#0B53A6] hover:bg-[#09458B] text-white rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>
                      {promotingBusy
                        ? 'በማዛወር ላይ...'
                        : `የተመረጡትን (${promoSelectedIds.length}) አሳድግ`}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {eligibleStudents.length === 0 ? (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
                በ{CLASS_LEVEL_LABELS[promoSourceClass]} ውስጥ የጸደቀ ንቁ ተማሪ የለም።
              </div>
            ) : (
              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#4A3E31]">
                        <th className="py-2.5 px-3 text-center w-10">
                          <input
                            type="checkbox"
                            checked={allEligibleSelected}
                            onChange={() => {
                              if (allEligibleSelected) {
                                setPromoSelectedIds([]);
                              } else {
                                setPromoSelectedIds(eligibleStudents.map((s) => s.id));
                              }
                            }}
                            className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                          />
                        </th>
                        <th className="py-2.5 px-3">ሙሉ ስም</th>
                        <th className="py-2.5 px-3">የክርስትና ስም</th>
                        <th className="py-2.5 px-3">ስልክ</th>
                        <th className="py-2.5 px-3">አሁን ያለበት ክፍል</th>
                        <th className="py-2.5 px-3 text-right">ማኅደር</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFCFAF]/80">
                      {eligibleStudents.map((stu) => {
                        const checked = promoSelectedIds.includes(stu.id);
                        return (
                          <tr
                            key={stu.id}
                            className={checked ? 'bg-[#FDF1D6]/60' : 'hover:bg-[#FBF4E2]/45'}
                          >
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setPromoSelectedIds((prev) =>
                                    prev.includes(stu.id)
                                      ? prev.filter((id) => id !== stu.id)
                                      : [...prev, stu.id]
                                  )
                                }
                                className="w-4 h-4 accent-[#0B53A6] cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                              {stu.fullName}
                            </td>
                            <td className="py-2.5 px-3 text-[#5C4E3D]">
                              {stu.baptismalName || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-xs text-[#0B53A6]">
                              {stu.phone}
                            </td>
                            <td className="py-2.5 px-3 text-xs text-[#3D3329]">
                              {CLASS_LEVEL_LABELS[normalizeClassLevel(stu.ageGroup)]}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => onOpenDossier(stu, false)}
                                className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#C9973E] text-[#0B53A6] rounded hover:bg-[#F3E5C2] cursor-pointer"
                              >
                                ማኅደር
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
          </div>
        );
      })()}

      {/* Sub-view 1C: Graduated / Passed-Out Archive */}
      {subTab === 'archive' && (
        <div className="space-y-4">
          <div className="bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B53A6] flex items-center gap-1.5">
                <Archive className="w-4 h-4 text-[#8B1E1E]" />
                <span>የተመረቁ እና በማህደር የተቀመጡ ተማሪዎች ({archivedAccounts.length})</span>
              </h3>
              <p className="text-xs text-[#5C4E3D] mt-0.5">
                ትምህርታቸውን ያጠናቀቁ ወይም በማህደር የተቀመጡ አባላት ዝርዝር፤ አስፈላጊ ሲሆን «ወደ ንቁ መልስ» በመጫን መመለስ ይቻላል።
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAccountsReloadTick((tck) => tck + 1)}
              className="h-8 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] text-[#0B53A6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingArchive ? 'animate-spin' : ''}`} />
              <span>አድስ</span>
            </button>
          </div>

          {loadingArchive && archivedAccounts.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
              በማህደር የተቀመጡ ተማሪዎችን በመጫን ላይ...
            </div>
          ) : archivedAccounts.length === 0 ? (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D]">
              ገና ወደ ማህደር የተዛወረ ተማሪ የለም። ከ«የአባላት መዝገብ» ወይም «ክፍል ማሳደግ» ውስጥ ተማሪዎችን ወደ ማህደር ማዛወር ይችላሉ።
            </div>
          ) : (
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-xs font-bold text-[#4A3E31]">
                      <th className="py-2.5 px-3">ሙሉ ስም</th>
                      <th className="py-2.5 px-3">የክርስትና ስም</th>
                      <th className="py-2.5 px-3">ስልክ</th>
                      <th className="py-2.5 px-3">የነበሩበት ክፍል</th>
                      <th className="py-2.5 px-3 text-right">እርምጃ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFCFAF]/80">
                    {archivedAccounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-[#FBF4E2]/45">
                        <td className="py-2.5 px-3 font-semibold text-[#1F1915]">
                          {acc.fullName}
                        </td>
                        <td className="py-2.5 px-3 text-[#5C4E3D]">
                          {acc.baptismalName || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-[#0B53A6]">
                          {acc.phone}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#3D3329]">
                          {CLASS_LEVEL_LABELS[normalizeClassLevel(acc.ageGroup)]}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenDossier(acc, false)}
                              className="h-8 px-2.5 text-xs font-medium bg-[#FBF4E2] border border-[#C9973E] text-[#0B53A6] rounded hover:bg-[#F3E5C2] cursor-pointer"
                            >
                              ማኅደር
                            </button>
                            <button
                              type="button"
                              disabled={restoringId === acc.id}
                              onClick={async () => {
                                setRestoringId(acc.id);
                                try {
                                  await adminUpdateStudentAccount(acc.id, {
                                    status: 'approved',
                                    department: acc.department,
                                    ageGroup: acc.ageGroup,
                                    notes: acc.notes,
                                  });
                                  setArchivedAccounts((prev) =>
                                    prev.filter((item) => item.id !== acc.id)
                                  );
                                  onRefreshCounts();
                                  onNotice(`ተማሪ ${acc.fullName} ወደ ንቁ አባላት ተመልሷል።`);
                                } catch (err) {
                                  onError(
                                    formatFirestoreUserError(err, 'መመለስ አልተቻለም።')
                                  );
                                } finally {
                                  setRestoringId(null);
                                }
                              }}
                              className="h-8 px-2.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>{restoringId === acc.id ? '...' : 'ወደ ንቁ መልስ'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 1E: Student Website Login & Time-Spent Activity Report */}
      {subTab === 'activity' && (
        <div className="space-y-4">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#DFCFAF] overflow-hidden">
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">ወደ ድረ-ገጹ የገቡ ተማሪዎች</p>
              <p className="text-xl font-bold font-mono text-[#0B53A6] tabular-nums mt-0.5">
                {activityStats.loggedInCount}
                <span className="text-xs font-normal text-[#706252] ml-1.5">
                  / {activityStats.totalCount}
                </span>
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">በ24 ሰዓት ውስጥ የገቡ</p>
              <p className="text-xl font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
                {activityStats.activeTodayCount}
                {activityStats.onlineNowCount > 0 && (
                  <span className="text-xs font-semibold text-emerald-600 ml-2">
                    ({activityStats.onlineNowCount} አሁን ንቁ)
                  </span>
                )}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">ጠቅላላ የቆይታ ጊዜ</p>
              <p className="text-base sm:text-lg font-bold text-[#1A1612] tabular-nums mt-0.5">
                {formatHoursMinutes(activityStats.totalSeconds)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium text-[#706252]">ገና ያልገቡ ተማሪዎች</p>
              <p className="text-xl font-bold font-mono text-[#8B1E1E] tabular-nums mt-0.5">
                {activityStats.neverCount}
              </p>
            </div>
          </div>

          {/* Filter & Sort Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FBF4E2] border border-[#DFCFAF] rounded-xl p-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-[#706252] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="በተማሪ ስም ወይም ስልክ (09...) ይፈልጉ..."
                className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Class Filter"
                value={activityClassFilter}
                onChange={(e) =>
                  setActivityClassFilter(e.target.value as 'all' | ClassLevelKey)
                }
                className="h-9 px-2.5 text-xs bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              >
                <option value="all">ሁሉም ክፍሎች</option>
                <option value="kedamay">{CLASS_LEVEL_LABELS.kedamay}</option>
                <option value="kaelay">{CLASS_LEVEL_LABELS.kaelay}</option>
                <option value="salsay">{CLASS_LEVEL_LABELS.salsay}</option>
                <option value="rabay">{CLASS_LEVEL_LABELS.rabay}</option>
              </select>

              <select
                aria-label="Activity Presence Filter"
                value={activityPresenceFilter}
                onChange={(e) =>
                  setActivityPresenceFilter(
                    e.target.value as 'all' | 'logged_in' | 'never'
                  )
                }
                className="h-9 px-2.5 text-xs bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              >
                <option value="all">ሁሉም ተማሪዎች</option>
                <option value="logged_in">የገቡ ብቻ</option>
                <option value="never">ገና ያልገቡ</option>
              </select>

              <select
                aria-label="Sort Activity"
                value={activitySort}
                onChange={(e) =>
                  setActivitySort(
                    e.target.value as 'last_active' | 'most_time' | 'first_login' | 'name'
                  )
                }
                className="h-9 px-2.5 text-xs bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] rounded-lg focus:border-[#0B53A6] focus:outline-none"
              >
                <option value="last_active">ቅደም ተከተል፡ ለመጨረሻ የታዩ</option>
                <option value="most_time">ቅደም ተከተል፡ ብዙ ሰዓት የቆዩ</option>
                <option value="first_login">ቅደም ተከተል፡ መጀመሪያ የገቡ</option>
                <option value="name">ቅደም ተከተል፡ በስም (ሀ-ፐ)</option>
              </select>

              <button
                type="button"
                onClick={() => setActivityReloadTick((tck) => tck + 1)}
                disabled={loadingActivity}
                title="ሪፖርቱን አድስ"
                className="h-9 w-9 inline-flex items-center justify-center bg-[#FFFDF7] border border-[#DFCFAF] text-[#0B53A6] hover:bg-[#EDE6D6] rounded-lg cursor-pointer disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loadingActivity ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleExportActivityCsv}
                disabled={filteredActivityAccounts.length === 0}
                className="h-9 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#DFCFAF] text-[#1A1612] hover:bg-[#EDE6D6] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
              >
                <Download className="w-4 h-4 text-[#0B53A6]" />
                <span>የቆይታ CSV አውርድ</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[#5C4E3D]">
            ማሳሰቢያ፡ የተማሪዎች መግቢያ ሰዓት እና በድረ-ገጹ ላይ ያሳለፉት ሰዓት/ደቂቃ ተማሪው በስልክ ቁጥሩ ከገባበት ጊዜ ጀምሮ በራስ-ሰር ይመዘገባል።
          </p>

          {/* Activity Report Table */}
          <div className="bg-white border border-[#DFCFAF] rounded-xl overflow-hidden">
            {loadingActivity && filteredActivityAccounts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5C4E3D]">
                የተማሪዎች የቆይታ ሪፖርት በመጫን ላይ...
              </div>
            ) : filteredActivityAccounts.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5C4E3D]">
                በተመረጠው ማጣሪያ የተገኘ ተማሪ የለም።
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF7F0] text-[11px] uppercase tracking-wide text-[#706252] border-b border-[#DFCFAF]">
                    <tr>
                      <th className="py-2.5 px-3 w-10">#</th>
                      <th className="py-2.5 px-3">የተማሪው ስም</th>
                      <th className="py-2.5 px-3">ስልክ ቁጥር</th>
                      <th className="py-2.5 px-3">መጀመሪያ የገቡበት ሰዓት</th>
                      <th className="py-2.5 px-3">ለመጨረሻ ጊዜ የገቡበት / የታዩበት</th>
                      <th className="py-2.5 px-3 text-right">ያሳለፉት ሰዓት እና ደቂቃ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D6]">
                    {filteredActivityAccounts.map((acc, idx) => {
                      const firstMs = acc.firstLoginAtMs || acc.lastLoginAtMs;
                      const lastMs = acc.lastActiveAtMs || acc.lastLoginAtMs;
                      const isOnlineNow =
                        Boolean(lastMs) && Date.now() - (lastMs || 0) <= 3 * 60 * 1000;
                      const totalSec = acc.totalActiveSeconds || 0;
                      const visits = acc.loginCount || (firstMs ? 1 : 0);
                      return (
                        <tr key={acc.id} className="hover:bg-[#FAF7F0]/70 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-xs text-[#706252] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2 min-w-[180px]">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isOnlineNow
                                    ? 'bg-emerald-500 ring-2 ring-emerald-200'
                                    : lastMs
                                    ? 'bg-[#C9973E]'
                                    : 'bg-[#D4C29E]'
                                }`}
                                title={
                                  isOnlineNow
                                    ? 'አሁን ድረ-ገጹ ላይ ናቸው'
                                    : lastMs
                                    ? 'ገብተው ያውቃሉ'
                                    : 'ገና አልገቡም'
                                }
                              />
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenDossier(acc, false)}
                                  className="font-semibold text-[#1F1915] hover:text-[#0B53A6] text-left cursor-pointer leading-snug"
                                >
                                  {acc.fullName}
                                </button>
                                <p className="text-[11px] text-[#706252]">
                                  {CLASS_LEVEL_LABELS[normalizeClassLevel(acc.ageGroup)]}
                                  {acc.baptismalName ? ` · ${acc.baptismalName}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs sm:text-sm font-semibold text-[#0B53A6] whitespace-nowrap tabular-nums">
                            {acc.phone}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs text-[#3D3329] tabular-nums">
                            {firstMs ? (
                              <span>{formatActivityDateTime(firstMs)}</span>
                            ) : (
                              <span className="text-[#8B7A63]">ገና አልገቡም</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-xs tabular-nums">
                            {lastMs ? (
                              <div>
                                <p className="font-medium text-[#1F1915]">
                                  {formatActivityDateTime(lastMs)}
                                </p>
                                <p className="text-[11px] text-[#706252]">
                                  <span
                                    className={
                                      isOnlineNow ? 'text-emerald-700 font-semibold' : ''
                                    }
                                  >
                                    {formatActivityRelative(lastMs)}
                                  </span>
                                  {visits > 0 ? ` · ${visits} ጊዜ ገብተዋል` : ''}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[#8B7A63]">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold border ${
                                totalSec >= 60
                                  ? 'bg-[#FBF4E2] text-[#8B1E1E] border-[#DFCFAF]'
                                  : totalSec > 0
                                  ? 'bg-[#FAF7F0] text-[#3D3329] border-[#E8DFC8]'
                                  : 'bg-[#FAF7F0] text-[#8B7A63] border-[#EDE6D6]'
                              }`}
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{formatHoursMinutes(totalSec)}</span>
                            </span>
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

      {/* Sub-view 1D: Class Delegates / Monitors */}
      {subTab === 'delegates' && (
        <StudentDelegatesManager
          delegates={studentDelegates}
          studentDirectory={studentDirectory}
          assignerUid={adminUid}
          assignerName={adminDisplayName}
        />
      )}

      {/* Sub-view 2: Printable ID Cards & QR Studio */}
      {subTab === 'id_cards' && (
        <AdminStudentIdCardStudio
          initialFocusedStudent={idCardFocusStudent}
          onClearFocusedStudent={() => onSetIdCardFocusStudent(null)}
          onOpenDossier={onOpenDossier}
        />
      )}

      {walkInOpen && (
        <WalkInStudentModal
          onClose={() => setWalkInOpen(false)}
          onCreated={(stu) => {
            setAccountsReloadTick((tick) => tick + 1);
            onRefreshCounts();
            onNotice(
              `በአካል የመጣ ተማሪ ${stu.fullName} (${stu.phone}) በቀጥታ ጸድቆ ተመዝግቧል።`
            );
          }}
        />
      )}
    </div>
  );
}
