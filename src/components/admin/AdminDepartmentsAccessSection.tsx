import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
} from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../../data/departmentWorkspaces';
import { pickLang } from '../../data/translations';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  addDepartmentMember,
  adminResetDepartmentAccountPassword,
  adminUpdateDepartmentAccountStatus,
  approveDeptAccessRequest,
  clearDepartmentPasscode,
  deleteDepartmentAccount,
  rejectDeptAccessRequest,
  removeAdminRecord,
  removeDepartmentMember,
  setDepartmentPasscode,
} from '../../services/firestoreService';
import {
  AdminRecord,
  DepartmentAccount,
  DepartmentLock,
  DepartmentMember,
  DeptAccessRequest,
  Language,
  OfficialDepartment,
  RegistrationAccessCode,
} from '../../types';

interface AdminDepartmentsAccessSectionProps {
  lang: Language;
  user: User;
  admins: AdminRecord[];
  departmentMembers: DepartmentMember[];
  departmentAccounts?: DepartmentAccount[];
  accessCodes?: RegistrationAccessCode[];
  departmentLocks: DepartmentLock[];
  deptAccessRequests: DeptAccessRequest[];
  onOpenDeptPortal: (dept: OfficialDepartment) => void;
  onGoToAccessCodes?: (dept?: OfficialDepartment) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminDepartmentsAccessSection({
  lang,
  user,
  admins,
  departmentMembers,
  departmentAccounts = [],
  accessCodes = [],
  departmentLocks,
  deptAccessRequests,
  onOpenDeptPortal,
  onGoToAccessCodes,
  onNotice,
  onError,
}: AdminDepartmentsAccessSectionProps) {
  const [deptMemberUid, setDeptMemberUid] = useState('');
  const [deptMemberEmail, setDeptMemberEmail] = useState('');
  const [deptMemberName, setDeptMemberName] = useState('');
  const [deptMemberDept, setDeptMemberDept] = useState<OfficialDepartment>('education_training');
  const [deptMemberRole, setDeptMemberRole] = useState('');
  const [passcodeDrafts, setPasscodeDrafts] = useState<Partial<Record<OfficialDepartment, string>>>(
    {}
  );
  const [copiedDeptLink, setCopiedDeptLink] = useState<OfficialDepartment | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [resetPwTarget, setResetPwTarget] = useState<DepartmentAccount | null>(null);
  const [resetPwValue, setResetPwValue] = useState('');
  const [saving, setSaving] = useState(false);

  const pendingDeptRequests = deptAccessRequests.filter((r) => r.status === 'pending');

  const handleAddDeptMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = deptMemberUid.trim();
    const otherAssignment = departmentMembers.find(
      (dm) => dm.uid === cleanUid && dm.department !== deptMemberDept
    );
    if (otherAssignment) {
      const otherName = DEPT_WORKSPACE_CONFIGS[otherAssignment.department].nameAm;
      onError(
        `ጥብቅ ክልከላ፦ ይህ አገልጋይ (${otherAssignment.displayName}) ቀድሞ በ«${otherName}» ተመድቧል። አንዱ የአንዱን ክፍል እንዳያገኝ መጀመሪያ ከቀድሞው ክፍል ያስወግዱት ወይም ሌላ የGoogle መለያ ይጠቀሙ።`
      );
      return;
    }

    setSaving(true);
    try {
      await addDepartmentMember(user.uid, {
        uid: cleanUid,
        email: deptMemberEmail,
        displayName: deptMemberName,
        department: deptMemberDept,
        roleTitle: deptMemberRole || 'የክፍል አስተዳዳሪ',
      });
      setDeptMemberUid('');
      setDeptMemberEmail('');
      setDeptMemberName('');
      setDeptMemberRole('');
      onNotice(
        `ለ«${DEPT_WORKSPACE_CONFIGS[deptMemberDept].nameAm}» የክፍል አገልጋይ/አስተዳዳሪ መዳረሻ ተሰጥቷል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የክፍል አገልጋይ መመደብ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveAccessReq = async (req: DeptAccessRequest) => {
    const otherAssignment = departmentMembers.find(
      (dm) => dm.uid === req.uid && dm.department !== req.department
    );
    if (otherAssignment) {
      onError(
        `ይህ ተጠቃሚ ቀድሞ በ«${DEPT_WORKSPACE_CONFIGS[otherAssignment.department].nameAm}» ተመድቧል። ጥብቅ ክልከላ ስላለ ከሌላ ክፍል ጋር አይቀላቀልም።`
      );
      return;
    }
    setSaving(true);
    try {
      await approveDeptAccessRequest(user.uid, req);
      onNotice(
        `${req.displayName} ወደ «${DEPT_WORKSPACE_CONFIGS[req.department].nameAm}» በተሳካ ሁኔታ ጸድቀዋል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ጥያቄውን ማጽደቅ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDeptPasscode = async (dept: OfficialDepartment) => {
    const raw = (passcodeDrafts[dept] || '').trim();
    if (raw.length < 4) {
      onError('የክፍሉ የምስጢር ኮድ ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    setSaving(true);
    try {
      await setDepartmentPasscode(user.uid, dept, raw);
      setPasscodeDrafts((prev) => ({ ...prev, [dept]: '' }));
      onNotice(
        `የ«${DEPT_WORKSPACE_CONFIGS[dept].nameAm}» ጥብቅ የመግቢያ ሚስጥራዊ ኮድ (Passcode) ተቀምጧል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የምስጢር ኮዱን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleClearDeptPasscode = async (dept: OfficialDepartment) => {
    setSaving(true);
    try {
      await clearDepartmentPasscode(dept);
      onNotice(`የ«${DEPT_WORKSPACE_CONFIGS[dept].nameAm}» የምስጢር ኮድ መቆለፊያ ተነስቷል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መቆለፊያውን ማንሳት አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyDeptLink = async (dept: OfficialDepartment) => {
    const url = `${window.location.origin}${window.location.pathname}#/dept/${dept}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedDeptLink(dept);
      setTimeout(() => setCopiedDeptLink(null), 2000);
    } catch {
      setCopiedDeptLink(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DFCFAF] pb-4">
        <h2 className="text-xl font-bold text-[#0B53A6]">
          ❖ 1 ዋና አስተዳዳሪ እና የ7ቱ ክፍላት ጥብቅ መዳረሻ (Strict Isolation)
        </h2>
        <p className="text-xs text-[#4A3E31] mt-1 leading-relaxed">
          ሁሉንም ነገር የሚያይ <strong>1 ዋና አስተዳዳሪ</strong> ብቻ ነው። የ7ቱ ክፍላት አገልጋዮች/አስተዳዳሪዎች
          በGoogle መለያቸው እና በክፍሉ ሚስጥራዊ ኮድ (Passcode) ወደ <strong>የራሳቸው ክፍል ብቻ</strong> ይገባሉ፤
          አንዱ የአንዱን ክፍል Access ማድረግ አይችልም።
        </p>
      </div>

      {/* Single Primary Admin Card */}
      <div className="bg-[#FBF4E2] border border-[#0B53A6]/40 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ ዋና አስተዳዳሪ (ሁሉንም የሚያይ)
          </p>
          <p className="text-base font-bold text-[#0B53A6]">ዋናው የሰንበት ት/ቤት አስተዳዳሪ</p>
          <p className="text-xs font-mono text-[#1F1915]">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#0B53A6] whitespace-nowrap">
            ሁሉንም 7 ክፍላት የሚቆጣጠር አስተዳዳሪ
          </span>
          {onGoToAccessCodes && (
            <button
              type="button"
              onClick={() => onGoToAccessCodes()}
              className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>የክፍል መግቢያ ኮድ ፍጠር</span>
            </button>
          )}
        </div>
      </div>

      {/* Registered Isolated Department Accounts (Username + Password) */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FDF1D6]/75 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#143A6B] inline-flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#8B1E1E]" />
              <span>❖ በኮድ የተመዘገቡ የ7ቱ ክፍላት አካውንቶች ({departmentAccounts.length})</span>
            </h3>
            <p className="text-[11px] text-[#5C4E3D] mt-0.5">
              እያንዳንዱ መለያ በተሰጠው የክፍል ኮድ ተመዝግቦ በUsername እና Password ወደ የራሱ ክፍል ብቻ ይገባል።
            </p>
          </div>
          {onGoToAccessCodes && (
            <button
              type="button"
              onClick={() => onGoToAccessCodes()}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#FBF4E2] inline-flex items-center gap-1 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>ኮዶችን አስተዳድር</span>
            </button>
          )}
        </div>

        {departmentAccounts.length === 0 ? (
          <div className="p-5 text-xs text-[#5C4E3D]">
            ገና በክፍል መግቢያ ኮድ የተመዘገበ የክፍል አገልጋይ የለም። በ«የመግቢያ ኮዶች» ክፍል ለእያንዳንዱ ክፍል ኮድ ፈጥረው ይስጧቸው።
          </div>
        ) : (
          <div className="divide-y divide-[#DFCFAF]">
            {departmentAccounts.map((acc) => {
              const deptCfg = DEPT_WORKSPACE_CONFIGS[acc.department];
              const delKey = `deptAcc-${acc.id}`;
              return (
                <div
                  key={acc.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1F1915]">{acc.fullName}</span>
                      <span className="text-xs font-mono font-bold text-[#143A6B] bg-[#EBF2FA] px-2 py-0.5 rounded">
                        @{acc.username}
                      </span>
                      <span className="text-xs font-semibold text-[#8B1E1E]">
                        {deptCfg ? `${deptCfg.code} · ${deptCfg.nameAm}` : acc.department}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                          acc.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-700/25'
                            : 'bg-red-50 text-[#8B1E1E] border border-[#8B1E1E]/25'
                        }`}
                      >
                        {acc.status === 'approved' ? 'ንቁ (Approved)' : 'ታግዷል (Suspended)'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C4E3D]">
                      ድርሻ፦ {acc.roleTitle}
                      {acc.phone ? ` · ስልክ፦ ${acc.phone}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true);
                        try {
                          const next = acc.status === 'approved' ? 'suspended' : 'approved';
                          await adminUpdateDepartmentAccountStatus(acc.id, next);
                          onNotice(
                            next === 'suspended'
                              ? `የ${acc.fullName} መለያ ታግዷል።`
                              : `የ${acc.fullName} መለያ እንደገና ጸድቋል።`
                          );
                        } catch (err) {
                          onError(err instanceof Error ? err.message : 'ሁኔታውን መቀየር አልተቻለም።');
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        acc.status === 'approved'
                          ? 'bg-amber-50 border-amber-700/30 text-amber-900 hover:bg-amber-100'
                          : 'bg-emerald-50 border-emerald-700/30 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      {acc.status === 'approved' ? (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>አግድ</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>ፍቀድ</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setResetPwTarget(acc);
                        setResetPwValue('');
                      }}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>የይለፍ ቃል ቀይር</span>
                    </button>

                    {confirmDeleteKey === delKey ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              await deleteDepartmentAccount(acc.id);
                              setConfirmDeleteKey(null);
                              onNotice(`የ${acc.fullName} መለያ ተሰርዟል።`);
                            } catch (err) {
                              onError(err instanceof Error ? err.message : 'መሰረዝ አልተቻለም።');
                            } finally {
                              setSaving(false);
                            }
                          }}
                          className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                        >
                          አዎ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(null)}
                          className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] rounded cursor-pointer"
                        >
                          ተው
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(delKey)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ሰርዝ</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Department Access Requests Queue */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FDF1D6]/75 border-b border-[#DFCFAF] flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#8B1E1E]">
            ❖ የክፍል መግቢያ ፍቃድ ጥያቄዎች ({pendingDeptRequests.length})
          </h3>
          <span className="text-xs text-[#5C4E3D]">አዲስ የክፍል አስተዳዳሪ ሲጠይቅ በ1 ጠቅታ እዚህ ያጽድቁ</span>
        </div>
        {pendingDeptRequests.length === 0 ? (
          <div className="p-4 text-xs text-[#5C4E3D]">በመጠባበቅ ላይ ያለ የክፍል መግቢያ ጥያቄ የለም።</div>
        ) : (
          <div className="divide-y divide-[#DFCFAF]">
            {pendingDeptRequests.map((req) => {
              const deptCfg = DEPT_WORKSPACE_CONFIGS[req.department];
              return (
                <div
                  key={req.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-[#1F1915]">
                      {req.displayName}{' '}
                      <span className="text-xs font-semibold text-[#0B53A6]">
                        → {deptCfg.code} · {deptCfg.nameAm}
                      </span>
                    </p>
                    <p className="text-xs font-mono text-[#5C4E3D]">
                      {req.email} · UID: {req.uid}
                    </p>
                    {req.note && (
                      <p className="text-xs text-[#4A3E31] bg-[#FBF4E2] px-2.5 py-1 rounded border border-[#DFCFAF]">
                        {req.note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleApproveAccessReq(req)}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                    >
                      ፍቃድ ስጥ (Approve)
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => rejectDeptAccessRequest(req.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 cursor-pointer whitespace-nowrap"
                    >
                      አትቀበል
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Manual Assign Department Admin Form */}
      <form
        onSubmit={handleAddDeptMember}
        className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-6 space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-[#0B53A6]">
            ❖ የክፍል አስተዳዳሪ/አገልጋይ በUID መድብ (አንዱ የአንዱን Access አያደርግም)
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            እያንዳንዱ አገልጋይ ለተመደበበት 1 ክፍል ብቻ እንዲገባ በDatabase (Firestore Rules) ታስሯል።
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={deptMemberDept}
            onChange={(e) => setDeptMemberDept(e.target.value as OfficialDepartment)}
            className="px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
          >
            {SEVEN_DEPARTMENT_KEYS.map((deptKey) => (
              <option key={deptKey} value={deptKey}>
                {DEPT_WORKSPACE_CONFIGS[deptKey].code} · {DEPT_WORKSPACE_CONFIGS[deptKey].nameAm}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="የተጠቃሚ መለያ (UID) *"
            value={deptMemberUid}
            onChange={(e) => setDeptMemberUid(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md font-mono text-[#1F1915]"
          />
          <input
            type="email"
            required
            placeholder="ኢሜይል አድራሻ *"
            value={deptMemberEmail}
            onChange={(e) => setDeptMemberEmail(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
          />
          <input
            type="text"
            required
            placeholder="ሙሉ ስም *"
            value={deptMemberName}
            onChange={(e) => setDeptMemberName(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
          />
          <input
            type="text"
            placeholder="የኃላፊነት ድርሻ (ለምሳሌ፡ የክፍሉ ሰብሳቢ / ጸሐፊ)"
            value={deptMemberRole}
            onChange={(e) => setDeptMemberRole(e.target.value)}
            className="px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] md:col-span-2"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md cursor-pointer"
        >
          {pickLang(lang, 'የክፍል ፍቃድ ስጥ', 'Assign to Department')}
        </button>
      </form>

      {/* 7 Strict Department Access & Passcode Cards */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-[#8B1E1E]">
          ❖ የ7ቱ ክፍላት ጥብቅ መግቢያ ቁልፍ (Passcode) እና የአስተዳዳሪዎች ዝርዝር
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {SEVEN_DEPARTMENT_KEYS.map((deptKey) => {
            const deptCfg = DEPT_WORKSPACE_CONFIGS[deptKey];
            const members = departmentMembers.filter((m) => m.department === deptKey);
            const deptCodeUsers = departmentAccounts.filter((a) => a.department === deptKey);
            const activeDeptCodes = accessCodes.filter(
              (c) => c.role === 'department' && c.department === deptKey && c.status === 'active'
            );
            const lock = departmentLocks.find((l) => l.department === deptKey);
            const draft = passcodeDrafts[deptKey] || '';

            return (
              <div
                key={deptKey}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#DFCFAF] pb-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums">
                      ❖ ክፍል {deptCfg.code}
                    </p>
                    <h4 className="text-base font-bold text-[#0B53A6]">{deptCfg.nameAm}</h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onGoToAccessCodes && (
                      <button
                        type="button"
                        onClick={() => onGoToAccessCodes(deptKey)}
                        className="px-2.5 py-1 text-xs font-medium bg-[#EBF2FA] border border-[#143A6B]/30 rounded text-[#143A6B] hover:bg-[#dce8f6] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>ኮድ ({activeDeptCodes.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyDeptLink(deptKey)}
                      className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      {copiedDeptLink === deptKey ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>ተቀድቷል</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>ሊንክ ቅዳ</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDeptPortal(deptKey)}
                      className="px-2.5 py-1 text-xs font-medium bg-[#0B53A6] text-white rounded hover:bg-[#09458B] cursor-pointer whitespace-nowrap"
                    >
                      ክፈት
                    </button>
                  </div>
                </div>

                <div className="text-xs text-[#5C4E3D] flex flex-wrap items-center gap-3">
                  <span>በኮድ የተመዘገቡ አካውንቶች፦ <strong>{deptCodeUsers.length}</strong></span>
                  <span>ንቁ የክፍል ኮዶች፦ <strong>{activeDeptCodes.length}</strong></span>
                </div>

                {/* Strict Department Secret Passcode Control */}
                <div className="bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-md p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1F1915] inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#8B1E1E]" />
                      <span>የክፍሉ የጥብቅ መግቢያ ሚስጥራዊ ኮድ (Passcode)</span>
                    </span>
                    <span
                      className={`text-[11px] font-bold whitespace-nowrap ${
                        lock ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      {lock ? 'ጥብቅ ኮድ ንቁ' : 'ኮድ አልተቀመጠም'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      value={draft}
                      onChange={(e) =>
                        setPasscodeDrafts((prev) => ({
                          ...prev,
                          [deptKey]: e.target.value,
                        }))
                      }
                      placeholder={
                        lock
                          ? 'አዲስ የምስጢር ኮድ ለመቀየር (ቢያንስ 4)...'
                          : 'የክፍሉን ሚስጥራዊ ኮድ ያዘጋጁ (ቢያንስ 4)...'
                      }
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                    />
                    <button
                      type="button"
                      disabled={saving || draft.trim().length < 4}
                      onClick={() => handleSaveDeptPasscode(deptKey)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Lock className="w-3 h-3" />
                      <span>{lock ? 'ቀይር' : 'አስቀምጥ'}</span>
                    </button>
                    {lock && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleClearDeptPasscode(deptKey)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>አንሳ</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Assigned Staff List */}
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#5C4E3D]">
                    የክፍሉ የተመደቡ አገልጋዮች ({members.length})
                  </p>
                  {members.length === 0 ? (
                    <p className="text-xs text-[#7D6C57] italic">ለዚህ ክፍል ገና የተመደበ አገልጋይ የለም።</p>
                  ) : (
                    <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded bg-[#FFFDF7]">
                      {members.map((dm) => {
                        const delKey = `deptMember-${dm.id}`;
                        return (
                          <div
                            key={dm.id}
                            className="p-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1F1915] truncate">
                                {dm.displayName}{' '}
                                <span className="font-normal text-[#5C4E3D]">({dm.roleTitle})</span>
                              </p>
                              <p className="text-[11px] font-mono text-[#5C4E3D] truncate">
                                {dm.email}
                              </p>
                            </div>
                            {confirmDeleteKey === delKey ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await removeDepartmentMember(dm.id);
                                    setConfirmDeleteKey(null);
                                    onNotice('አገልጋዩ ከክፍሉ ተወግዷል።');
                                  }}
                                  className="px-2 py-1 text-[11px] bg-[#8B1E1E] text-white rounded cursor-pointer"
                                >
                                  አዎ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 text-[11px] bg-[#FBF4E2] border border-[#D4C29E] rounded cursor-pointer"
                                >
                                  ተው
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(delKey)}
                                className="px-2 py-1 text-[11px] bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 cursor-pointer shrink-0"
                              >
                                አስወግድ
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {admins.length > 0 && (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 space-y-2">
          <p className="text-xs font-bold text-[#5C4E3D]">
            ❖ የቀድሞ የAdmin መዝገብ ({admins.length}) — የ1 ዋና አስተዳዳሪ ፖሊሲ ስለነቃ ሌሎች በየክፍላቸው ብቻ ይመደባሉ
          </p>
          {admins.map((adm) => (
            <div key={adm.id} className="flex items-center justify-between text-xs py-1">
              <span className="font-mono text-[#4A3E31]">
                {adm.displayName} · {adm.email}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await removeAdminRecord(adm.id);
                  onNotice('መዝገቡ ተሰርዟል።');
                }}
                className="px-2 py-1 bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded cursor-pointer"
              >
                አስወግድ
              </button>
            </div>
          ))}
        </div>
      )}
      {resetPwTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await adminResetDepartmentAccountPassword(resetPwTarget.id, resetPwValue);
                onNotice(
                  `የ${resetPwTarget.fullName} (@${resetPwTarget.username}) የይለፍ ቃል ተቀይሯል።`
                );
                setResetPwTarget(null);
                setResetPwValue('');
              } catch (err) {
                onError(err instanceof Error ? err.message : 'የይለፍ ቃል መቀየር አልተቻለም።');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-5 max-w-sm w-full space-y-4 shadow-lg"
          >
            <div>
              <h4 className="text-base font-bold text-[#143A6B]">የክፍል አካውንት የይለፍ ቃል ቀይር</h4>
              <p className="text-xs text-[#5C4E3D] mt-1">
                {resetPwTarget.fullName} (@{resetPwTarget.username})
              </p>
            </div>
            <input
              type="text"
              required
              minLength={4}
              maxLength={64}
              value={resetPwValue}
              onChange={(e) => setResetPwValue(e.target.value)}
              placeholder="አዲስ የይለፍ ቃል (ቢያንስ 4)..."
              className="w-full h-10 px-3 text-sm bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetPwTarget(null);
                  setResetPwValue('');
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-lg cursor-pointer"
              >
                ተው
              </button>
              <button
                type="submit"
                disabled={saving || resetPwValue.trim().length < 4}
                className="px-4 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'በማስቀመጥ ላይ...' : 'አዲሱን አስቀምጥ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
