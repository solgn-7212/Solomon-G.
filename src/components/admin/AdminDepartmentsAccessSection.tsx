import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Laptop,
  Lock,
  Phone,
  Shield,
  ShieldCheck,
  Trash2,
  Unlock,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../../data/departmentWorkspaces';
import { pickLang } from '../../data/translations';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase';
import {
  addDepartmentMember,
  adminResetAdminPhonePassword,
  approveClientAdminAccount,
  approveDeptAccessRequest,
  clearDepartmentPasscode,
  registerAdminWithPhone,
  rejectClientAdminAccount,
  rejectDeptAccessRequest,
  removeAdminPhoneAccount,
  removeAdminRecord,
  removeClientAdminDeviceSlot,
  removeDepartmentMember,
  setClientAdminAccountStatus,
  setDepartmentPasscode,
} from '../../services/firestoreService';
import {
  AdminAccount,
  AdminDeviceLock,
  AdminRecord,
  DepartmentLock,
  DepartmentMember,
  DeptAccessRequest,
  Language,
  OfficialDepartment,
} from '../../types';
import { getOrCreateDeviceId, MAX_ADMIN_DEVICES } from '../../utils/deviceLock';

interface AdminDepartmentsAccessSectionProps {
  lang: Language;
  user: User;
  admins: AdminRecord[];
  departmentMembers: DepartmentMember[];
  departmentLocks: DepartmentLock[];
  deptAccessRequests: DeptAccessRequest[];
  adminDeviceLock?: AdminDeviceLock | null;
  adminAccounts?: AdminAccount[];
  onRegisterAdminPhone?: (input: {
    fullName: string;
    baptismalName?: string;
    phone: string;
    password: string;
  }) => Promise<AdminAccount>;
  onRemoveAdminDevice?: (deviceId: string) => Promise<void>;
  onOpenDeptPortal: (dept: OfficialDepartment) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminDepartmentsAccessSection({
  lang,
  user,
  admins,
  departmentMembers,
  departmentLocks,
  deptAccessRequests,
  adminDeviceLock = null,
  adminAccounts = [],
  onRegisterAdminPhone,
  onRemoveAdminDevice,
  onOpenDeptPortal,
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
  const [saving, setSaving] = useState(false);

  const [newAdmFullName, setNewAdmFullName] = useState('');
  const [newAdmBaptismal, setNewAdmBaptismal] = useState('');
  const [newAdmPhone, setNewAdmPhone] = useState('');
  const [newAdmPassword, setNewAdmPassword] = useState('');
  const [resetPassDrafts, setResetPassDrafts] = useState<Record<string, string>>({});

  const currentDeviceId = getOrCreateDeviceId();
  const authorizedDevices = adminDeviceLock?.authorizedDevices ?? [];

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
          ሁሉንም ነገር የሚያይ <strong>1 ዋና አስተዳዳሪ (Super Admin)</strong> ብቻ ነው። የ7ቱ ክፍላት
          አገልጋዮች/አስተዳዳሪዎች በGoogle መለያቸው እና በክፍሉ ሚስጥራዊ ኮድ (Passcode) ወደ{' '}
          <strong>የራሳቸው ክፍል ብቻ</strong> ይገባሉ፤ አንዱ የአንዱን ክፍል Access ማድረግ አይችልም።
        </p>
      </div>

      {/* Single Super Admin Card */}
      <div className="bg-[#FBF4E2] border border-[#0B53A6]/40 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold text-[#8B1E1E]">
            ❖ 1 ዋና አስተዳዳሪ (Single Super Admin — ሁሉንም የሚያይ)
          </p>
          <p className="text-base font-bold text-[#0B53A6]">ዋናው የሰንበት ት/ቤት አስተዳዳሪ</p>
          <p className="text-xs font-mono text-[#1F1915]">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
        </div>
        <span className="text-xs font-semibold text-[#0B53A6] whitespace-nowrap shrink-0">
          ሁሉንም 7 ክፍላት የሚቆጣጠር ዋና አስተዳዳሪ
        </span>
      </div>

      {/* Strict 2-Device Limit Card */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FDF1D6]/75 border-b border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[#0B53A6]" />
            <h3 className="text-sm font-bold text-[#0B53A6]">
              ❖ የተፈቀዱ የአስተዳዳሪ መሣሪያዎች ({authorizedDevices.length}/{MAX_ADMIN_DEVICES})
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#8B1E1E]">
            ከ{MAX_ADMIN_DEVICES} መሣሪያ በላይ መክፈት ወይም መሥራት አይቻልም
          </span>
        </div>
        <div className="p-4 space-y-3">
          {authorizedDevices.length === 0 ? (
            <p className="text-xs text-[#5C4E3D]">ገና የተመዘገበ መሣሪያ የለም።</p>
          ) : (
            <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-lg bg-white">
              {authorizedDevices.map((dev, idx) => {
                const isCurrent = dev.deviceId === currentDeviceId;
                return (
                  <div
                    key={dev.deviceId}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-bold text-[#1F1915] flex items-center gap-2 flex-wrap">
                        <span>
                          መሣሪያ #{idx + 1} · {dev.label}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                            ይህ መሣሪያ
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-mono text-[#5C4E3D]">
                        የተመዘገበበት፡ {dev.registeredAt.slice(0, 16).replace('T', ' ')} · መጨረሻ የታየበት፡{' '}
                        {dev.lastSeenAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                    {onRemoveAdminDevice && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          try {
                            await onRemoveAdminDevice(dev.deviceId);
                            onNotice(
                              isCurrent
                                ? 'ይህ መሣሪያ ከአስተዳዳሪ ዝርዝር ወጥቷል።'
                                : `«${dev.label}» ከተፈቀዱ መሣሪያዎች ተወግዷል።`
                            );
                          } catch (err) {
                            onError(err instanceof Error ? err.message : 'መሣሪያውን ማስወገድ አልተቻለም።');
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isCurrent ? 'ውጣ እና አስወግድ' : 'መሣሪያውን አስወግድ'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Client Admin Management & Approval Queue (Super Admin Only) */}
      {(() => {
        const superAdminPhoneAccounts = adminAccounts.filter((a) => a.role !== 'client_admin');
        const clientAdminAccounts = adminAccounts.filter((a) => a.role === 'client_admin');
        return (
          <div className="space-y-6">
            <div className="bg-[#FFFDF7] border border-[#0B53A6]/35 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-[#EAF2FC] border-b border-[#0B53A6]/20 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#0B53A6] inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0B53A6]" />
                    <span>የClient አስተዳዳሪዎች ማጽደቂያ እና ቁጥጥር ({clientAdminAccounts.length})</span>
                  </h3>
                  <p className="text-xs text-[#4A3E31] mt-0.5">
                    በSMS OTP ተመዝግበው የቀረቡ Client አስተዳዳሪዎችን እዚህ ማጽደቅ፣ ውድቅ ማድረግ፣ ማገድ ወይም የመሣሪያ ገደብ ማስተካከል ይችላሉ።
                  </p>
                </div>
                <span className="text-xs font-bold text-[#8B1E1E]">
                  በመጠባበቅ ላይ፡ {clientAdminAccounts.filter((a) => a.status === 'pending').length}
                </span>
              </div>

              {clientAdminAccounts.length === 0 ? (
                <div className="p-4 text-xs text-[#5C4E3D]">
                  ገና የተመዘገበ Client አስተዳዳሪ የለም።
                </div>
              ) : (
                <div className="divide-y divide-[#DFCFAF] bg-white">
                  {clientAdminAccounts.map((acc) => {
                    const draftPass = resetPassDrafts[acc.id] || '';
                    const scopeLabel =
                      !acc.assignedScope || acc.assignedScope === 'all'
                        ? 'አጠቃላይ Client አስተዳዳሪ'
                        : DEPT_WORKSPACE_CONFIGS[acc.assignedScope]?.nameAm || acc.assignedScope;
                    const devList = Array.isArray(acc.authorizedDevices) ? acc.authorizedDevices : [];
                    return (
                      <div key={acc.id} className="p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <p className="font-bold text-sm text-[#1F1915] flex flex-wrap items-center gap-2">
                              <span>
                                {acc.fullName}
                                {acc.baptismalName ? ` (${acc.baptismalName})` : ''}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                                  acc.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : acc.status === 'pending'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-300'
                                    : 'bg-red-50 text-[#8B1E1E] border border-red-200'
                                }`}
                              >
                                {acc.status === 'approved'
                                  ? 'የጸደቀ (Active)'
                                  : acc.status === 'pending'
                                  ? 'ማጽደቂያ ይጠብቃል'
                                  : acc.status === 'rejected'
                                  ? 'ውድቅ የተደረገ'
                                  : 'የታገደ'}
                              </span>
                              {acc.phoneVerified && (
                                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#EAF2FC] text-[#0B53A6] border border-[#0B53A6]/20 rounded inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>OTP የተረጋገጠ</span>
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[11px] text-[#0B53A6]">
                              {acc.phone} · Google: {acc.googleEmail || acc.ownerEmail} · ዘርፍ: {scopeLabel} · መሣሪያ: {devList.length}/{MAX_ADMIN_DEVICES}
                            </p>
                            {acc.rejectionReason && acc.status === 'rejected' && (
                              <p className="text-[11px] text-[#8B1E1E]">ምክንያት፦ {acc.rejectionReason}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {acc.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setSaving(true);
                                    try {
                                      await approveClientAdminAccount(acc);
                                      onNotice(`${acc.fullName} እንደ Client Admin በተሳካ ሁኔታ ጸድቋል።`);
                                    } catch (err) {
                                      onError(err instanceof Error ? err.message : 'ማጽደቅ አልተቻለም።');
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="px-3 py-1.5 text-xs font-bold bg-emerald-700 text-white rounded hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>አጽድቅ</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setSaving(true);
                                    try {
                                      await rejectClientAdminAccount(acc, 'በዋና አስተዳዳሪ አልጸደቀም።');
                                      onNotice(`${acc.fullName} የClient Admin ጥያቄ ውድቅ ተደርጓል።`);
                                    } catch (err) {
                                      onError(err instanceof Error ? err.message : 'ውድቅ ማድረግ አልተቻለም።');
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="px-3 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>ውድቅ</span>
                                </button>
                              </>
                            )}
                            {acc.status === 'approved' && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={async () => {
                                  setSaving(true);
                                  try {
                                    await setClientAdminAccountStatus(acc, 'disabled');
                                    onNotice(`${acc.fullName} Client Admin መለያ ታግዷል።`);
                                  } catch (err) {
                                    onError(err instanceof Error ? err.message : 'ማገድ አልተቻለም።');
                                  } finally {
                                    setSaving(false);
                                  }
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-900 rounded hover:bg-amber-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>አግድ</span>
                              </button>
                            )}
                            {(acc.status === 'disabled' || acc.status === 'rejected') && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={async () => {
                                  setSaving(true);
                                  try {
                                    await setClientAdminAccountStatus(acc, 'approved');
                                    onNotice(`${acc.fullName} Client Admin መለያ እንደገና ጸድቋል።`);
                                  } catch (err) {
                                    onError(err instanceof Error ? err.message : 'ማንቃት አልተቻለም።');
                                  } finally {
                                    setSaving(false);
                                  }
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-300 text-emerald-800 rounded hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>አንቃ</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={saving}
                              onClick={async () => {
                                setSaving(true);
                                try {
                                  await removeAdminPhoneAccount(acc.id, acc.googleUid);
                                  onNotice(`${acc.fullName} Client Admin መለያ ተሰርዟል።`);
                                } catch (err) {
                                  onError(err instanceof Error ? err.message : 'መሰረዝ አልተቻለም።');
                                } finally {
                                  setSaving(false);
                                }
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 cursor-pointer"
                            >
                              ሰርዝ
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1E8D6]">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="password"
                              value={draftPass}
                              onChange={(e) =>
                                setResetPassDrafts((prev) => ({ ...prev, [acc.id]: e.target.value }))
                              }
                              placeholder="አዲስ የይለፍ ቃል..."
                              className="w-40 px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                            />
                            <button
                              type="button"
                              disabled={saving || draftPass.trim().length < 4}
                              onClick={async () => {
                                setSaving(true);
                                try {
                                  await adminResetAdminPhonePassword(acc.id, draftPass);
                                  setResetPassDrafts((prev) => ({ ...prev, [acc.id]: '' }));
                                  onNotice(`${acc.fullName} የይለፍ ቃል ተቀይሯል።`);
                                } catch (err) {
                                  onError(err instanceof Error ? err.message : 'የይለፍ ቃል መቀየር አልተቻለም።');
                                } finally {
                                  setSaving(false);
                                }
                              }}
                              className="px-2.5 py-1 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-50 cursor-pointer"
                            >
                              የይለፍ ቃል ቀይር
                            </button>
                          </div>

                          {devList.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {devList.map((dev, i) => (
                                <button
                                  key={dev.deviceId}
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setSaving(true);
                                    try {
                                      await removeClientAdminDeviceSlot(acc.id, dev.deviceId);
                                      onNotice(`${acc.fullName} መሣሪያ #${i + 1} (${dev.label}) ተወግዷል።`);
                                    } catch (err) {
                                      onError(err instanceof Error ? err.message : 'መሣሪያውን ማስወገድ አልተቻለም።');
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="px-2 py-1 text-[11px] bg-[#FDF2F2] border border-[#8B1E1E]/30 text-[#8B1E1E] rounded hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                                  title="ይህንን መሣሪያ አስወግድ"
                                >
                                  <Laptop className="w-3 h-3" />
                                  <span>{dev.label} ×</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Super Admin Phone Number Registration & Password Management */}
            <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFCFAF] pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#0B53A6] inline-flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#8B1E1E]" />
                    <span>የዋና አስተዳዳሪ (Super Admin) የስልክ መለያዎች ({superAdminPhoneAccounts.length})</span>
                  </h3>
                  <p className="text-xs text-[#5C4E3D] mt-0.5">
                    ዋናው አስተዳዳሪ በስልክ ቁጥር እና በይለፍ ቃል እንዲገባ እዚህ መመዝገብ ወይም የይለፍ ቃል መቀየር ይችላል።
                  </p>
                </div>
                <span className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  <span>ጥብቅ የ2 መሣሪያ ገደብ</span>
                </span>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSaving(true);
                  try {
                    const fn = onRegisterAdminPhone || registerAdminWithPhone;
                    await fn({
                      fullName: newAdmFullName,
                      baptismalName: newAdmBaptismal,
                      phone: newAdmPhone,
                      password: newAdmPassword,
                    });
                    setNewAdmFullName('');
                    setNewAdmBaptismal('');
                    setNewAdmPhone('');
                    setNewAdmPassword('');
                    onNotice('የዋና አስተዳዳሪ የስልክ መለያ በተሳካ ሁኔታ ተመዝግቧል።');
                  } catch (err) {
                    onError(err instanceof Error ? err.message : 'የአስተዳዳሪ ስልክ ምዝገባ አልተሳካም።');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#FBF4E2]/60 border border-[#DFCFAF] rounded-lg p-4"
              >
                <input
                  type="text"
                  required
                  placeholder="ሙሉ ስም *"
                  value={newAdmFullName}
                  onChange={(e) => setNewAdmFullName(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
                <input
                  type="text"
                  placeholder="የክርስትና ስም"
                  value={newAdmBaptismal}
                  onChange={(e) => setNewAdmBaptismal(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
                <input
                  type="tel"
                  required
                  placeholder="የስልክ ቁጥር (09...) *"
                  value={newAdmPhone}
                  onChange={(e) => setNewAdmPhone(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
                <input
                  type="password"
                  required
                  minLength={4}
                  placeholder="የይለፍ ቃል (ቢያንስ 4) *"
                  value={newAdmPassword}
                  onChange={(e) => setNewAdmPassword(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>በስልክ መዝግብ</span>
                </button>
              </form>

              {superAdminPhoneAccounts.length > 0 && (
                <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-lg bg-white">
                  {superAdminPhoneAccounts.map((acc) => {
                    const draftPass = resetPassDrafts[acc.id] || '';
                    return (
                      <div
                        key={acc.id}
                        className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-bold text-[#1F1915]">
                            {acc.fullName}{' '}
                            {acc.baptismalName && (
                              <span className="font-normal text-[#5C4E3D]">({acc.baptismalName})</span>
                            )}
                          </p>
                          <p className="font-mono text-[11px] text-[#0B53A6]">
                            {acc.phone} · መሣሪያዎች: {acc.authorizedDevices?.length ?? 0}/{MAX_ADMIN_DEVICES}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="password"
                            value={draftPass}
                            onChange={(e) =>
                              setResetPassDrafts((prev) => ({ ...prev, [acc.id]: e.target.value }))
                            }
                            placeholder="አዲስ የይለፍ ቃል (ቢያንስ 4)..."
                            className="w-44 px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                          />
                          <button
                            type="button"
                            disabled={saving || draftPass.trim().length < 4}
                            onClick={async () => {
                              setSaving(true);
                              try {
                                await adminResetAdminPhonePassword(acc.id, draftPass);
                                setResetPassDrafts((prev) => ({ ...prev, [acc.id]: '' }));
                                onNotice(`${acc.fullName} የይለፍ ቃል ተቀይሯል።`);
                              } catch (err) {
                                onError(err instanceof Error ? err.message : 'የይለፍ ቃል መቀየር አልተቻለም።');
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            የይለፍ ቃል ቀይር
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              try {
                                await removeAdminPhoneAccount(acc.id);
                                onNotice(`${acc.phone} የአስተዳዳሪ መለያ ተሰርዟል።`);
                              } catch (err) {
                                onError(err instanceof Error ? err.message : 'መለያውን መሰረዝ አልተቻለም።');
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded hover:bg-red-100/60 cursor-pointer whitespace-nowrap"
                          >
                            ሰርዝ
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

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
                  <div className="flex items-center gap-1.5">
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
    </div>
  );
}
