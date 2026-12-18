import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link as LinkIcon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { DEPT_WORKSPACE_CONFIGS, SEVEN_DEPARTMENT_KEYS } from '../../data/departmentWorkspaces';
import {
  createRegistrationAccessCode,
  deleteRegistrationAccessCode,
  updateRegistrationAccessCodeStatus,
} from '../../services/firestoreService';
import {
  AccessCodeRole,
  OfficialDepartment,
  RegistrationAccessCode,
} from '../../types';
import { generateReadableAccessCode } from '../../utils/validation';

interface AdminAccessCodesSectionProps {
  user: User;
  accessCodes: RegistrationAccessCode[];
  defaultRole?: AccessCodeRole;
  defaultDepartment?: OfficialDepartment;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const ROLE_LABELS: Record<AccessCodeRole, string> = {
  department: 'የ7ቱ ክፍላት አገልጋይ/አስተዳዳሪ',
  teacher: 'መምህር',
  student: 'ተማሪ',
  parent: 'ወላጅ',
};

const ROLE_BADGE_STYLES: Record<AccessCodeRole, string> = {
  department: 'bg-[#EBF2FA] text-[#143A6B] border-[#143A6B]/30',
  teacher: 'bg-[#FDF1D6] text-[#7A4B00] border-[#C9973E]/50',
  student: 'bg-emerald-50 text-emerald-900 border-emerald-700/30',
  parent: 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/30',
};

function getPortalHashForCode(role: AccessCodeRole, department: OfficialDepartment | ''): string {
  if (role === 'department' && department) return `#/dept/${department}`;
  if (role === 'teacher') return '#/teacher';
  if (role === 'parent') return '#/parent';
  return '#/register';
}

export function AdminAccessCodesSection({
  user,
  accessCodes,
  defaultRole = 'department',
  defaultDepartment = 'education_training',
  onNotice,
  onError,
}: AdminAccessCodesSectionProps) {
  const [role, setRole] = useState<AccessCodeRole>(defaultRole);
  const [department, setDepartment] = useState<OfficialDepartment>(defaultDepartment);
  const [label, setLabel] = useState('');
  const [maxUses, setMaxUses] = useState<number>(1);
  const [autoApprove, setAutoApprove] = useState<boolean>(true);
  const [customCode, setCustomCode] = useState('');

  const [roleFilter, setRoleFilter] = useState<'all' | AccessCodeRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [newlyCreated, setNewlyCreated] = useState<RegistrationAccessCode | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleRoleChange = (nextRole: AccessCodeRole) => {
    setRole(nextRole);
    setCustomCode('');
    if (nextRole === 'department' || nextRole === 'parent') {
      setAutoApprove(true);
      setMaxUses(nextRole === 'department' ? 1 : 5);
    } else if (nextRole === 'teacher') {
      setAutoApprove(true);
      setMaxUses(5);
    } else {
      setAutoApprove(false);
      setMaxUses(50);
    }
  };

  const handleCopyText = async (text: string, id: string, isLink = false) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isLink) {
        setCopiedLinkId(id);
        setTimeout(() => setCopiedLinkId(null), 2000);
      } else {
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
      }
    } catch {
      onError('ወደ ቅንጥብ ሰሌዳ (Clipboard) መቅዳት አልተቻለም።');
    }
  };

  const getFullPortalUrl = (r: AccessCodeRole, dept: OfficialDepartment | '') => {
    const hash = getPortalHashForCode(r, dept);
    if (typeof window === 'undefined') return hash;
    return `${window.location.origin}${window.location.pathname}${hash}`;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createRegistrationAccessCode(user.uid, {
        role,
        department: role === 'department' ? department : '',
        customCode: customCode.trim() || undefined,
        label:
          label.trim() ||
          (role === 'department'
            ? `${DEPT_WORKSPACE_CONFIGS[department].nameAm} መግቢያ ኮድ`
            : `${ROLE_LABELS[role]} መመዝገቢያ ኮድ`),
        maxUses,
        autoApprove: role === 'department' || role === 'parent' ? true : autoApprove,
      });
      setNewlyCreated(created);
      setCustomCode('');
      setLabel('');
      onNotice(
        `አዲስ የ${ROLE_LABELS[role]} መግቢያ ኮድ (${created.codeDisplay}) በተሳካ ሁኔታ ተፈጥሯል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የመግቢያ ኮዱን መፍጠር አልተቻለም።');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (code: RegistrationAccessCode) => {
    setBusy(true);
    try {
      const nextStatus =
        code.status === 'revoked'
          ? code.usedCount >= code.maxUses
            ? 'exhausted'
            : 'active'
          : 'revoked';
      await updateRegistrationAccessCodeStatus(code.id, { status: nextStatus });
      onNotice(
        nextStatus === 'revoked'
          ? `ኮድ ${code.codeDisplay} ታግዷል።`
          : `ኮድ ${code.codeDisplay} እንደገና እንዲሰራ ተፈቅዷል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የኮዱን ሁኔታ መቀየር አልተቻለም።');
    } finally {
      setBusy(false);
    }
  };

  const handleAddUses = async (code: RegistrationAccessCode, addCount = 5) => {
    setBusy(true);
    try {
      const nextMax = Math.min(5000, code.maxUses + addCount);
      await updateRegistrationAccessCodeStatus(code.id, {
        maxUses: nextMax,
        status: code.usedCount < nextMax && code.status === 'exhausted' ? 'active' : code.status,
      });
      onNotice(`የ${code.codeDisplay} የመጠቀሚያ ገደብ ወደ ${nextMax} ከፍ ብሏል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የመጠቀሚያ ገደቡን ማሻሻል አልተቻለም።');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (code: RegistrationAccessCode) => {
    setBusy(true);
    try {
      await deleteRegistrationAccessCode(code.id);
      if (newlyCreated?.id === code.id) setNewlyCreated(null);
      setConfirmDeleteId(null);
      onNotice(`ኮድ ${code.codeDisplay} ተሰርዟል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ኮዱን መሰረዝ አልተቻለም።');
    } finally {
      setBusy(false);
    }
  };

  const stats = useMemo(() => {
    let active = 0;
    let deptCount = 0;
    let totalUses = 0;
    for (const c of accessCodes) {
      if (c.status === 'active' && c.usedCount < c.maxUses) active += 1;
      if (c.role === 'department' && c.status === 'active') deptCount += 1;
      totalUses += c.usedCount || 0;
    }
    return { active, deptCount, totalUses };
  }, [accessCodes]);

  const filteredCodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessCodes.filter((c) => {
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (!q) return true;
      const deptName = c.department ? DEPT_WORKSPACE_CONFIGS[c.department]?.nameAm || '' : '';
      return (
        c.codeDisplay.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        deptName.toLowerCase().includes(q) ||
        ROLE_LABELS[c.role].toLowerCase().includes(q)
      );
    });
  }, [accessCodes, roleFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-[#DFCFAF] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#143A6B] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#8B1E1E]" />
            <span>❖ የነፃ ምዝገባ እና የክፍል መግቢያ ኮዶች (Access Codes)</span>
          </h2>
          <p className="text-xs text-[#4A3E31] mt-1 leading-relaxed">
            ያለ SMS OTP ወጪ ለ7ቱ ክፍላት፣ ለመምህራን፣ ለተማሪዎች እና ለወላጆች ትክክለኛ የመግቢያ ኮድ ይፍጠሩ።
            ተጠቃሚው ኮዱን አስገብቶ ሲያልፍ የተጠቃሚ ስም (Username) እና የይለፍ ቃል (Password) መዝግቦ በዚያው ይገባል።
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-700/25 text-emerald-900 font-semibold tabular-nums">
            ንቁ ኮዶች፦ {stats.active}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-[#EBF2FA] border border-[#143A6B]/25 text-[#143A6B] font-semibold tabular-nums">
            የክፍላት ኮዶች፦ {stats.deptCount}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-[#FBF4E2] border border-[#D4C29E] text-[#5C4E3D] font-semibold tabular-nums">
            ጠቅላላ አጠቃቀም፦ {stats.totalUses}
          </span>
        </div>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleCreate}
        className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#8B1E1E]">
            ❖ አዲስ የመግቢያ ኮድ አዘጋጅ
          </h3>
          <span className="text-[11px] text-[#5C4E3D]">
            እያንዳንዱ ኮድ በSHA-256 ተመስጥሮ በተመረጠው ሚና/ክፍል ብቻ ይሰራል
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#143A6B]">
              የኮዱ ባለቤት ሚና *
            </label>
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as AccessCodeRole)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
            >
              <option value="department">❖ የ7ቱ ክፍላት አገልጋይ/አስተዳዳሪ</option>
              <option value="teacher">መምህር (Teacher)</option>
              <option value="student">ተማሪ (Student)</option>
              <option value="parent">ወላጅ (Parent)</option>
            </select>
          </div>

          {role === 'department' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#143A6B]">
                የሚገባበት ክፍል (1 ብቻ) *
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as OfficialDepartment)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
              >
                {SEVEN_DEPARTMENT_KEYS.map((deptKey) => (
                  <option key={deptKey} value={deptKey}>
                    {DEPT_WORKSPACE_CONFIGS[deptKey].code} · {DEPT_WORKSPACE_CONFIGS[deptKey].nameAm}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#143A6B]">
              የኮዱ መለያ / ማስታወሻ
            </label>
            <input
              type="text"
              maxLength={100}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                role === 'department'
                  ? `ለምሳሌ፦ ${DEPT_WORKSPACE_CONFIGS[department].nameAm} 2019`
                  : 'ለምሳሌ፦ የ2019 ዓ.ም አዲስ ምዝገባ'
              }
              className="w-full h-10 px-3 text-sm bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#143A6B]">
              የመጠቀሚያ ብዛት (Max Uses)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={5000}
                required
                value={maxUses}
                onChange={(e) => setMaxUses(Math.max(1, Math.min(5000, Number(e.target.value) || 1)))}
                className="w-24 h-10 px-3 text-sm font-mono bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
              />
              {[1, 10, 50, 200].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMaxUses(preset)}
                  className={`px-2 py-2 text-xs font-mono rounded-md border cursor-pointer ${
                    maxUses === preset
                      ? 'bg-[#143A6B] text-white border-[#143A6B]'
                      : 'bg-white text-[#4A3E31] border-[#D4C29E] hover:bg-[#FBF4E2]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#143A6B]">
              የኮድ ጽሑፍ (ባዶ ከተዉት በራሱ ትክክለኛ ኮድ ይፈጥራል)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={40}
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                placeholder="ለምሳሌ፦ DTKM-EDU-8421-9304 (አማራጭ)"
                className="flex-1 h-10 px-3 text-sm font-mono bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
              />
              <button
                type="button"
                onClick={() =>
                  setCustomCode(
                    generateReadableAccessCode(
                      role,
                      role === 'department' ? department : undefined
                    )
                  )
                }
                className="h-10 px-3 text-xs font-semibold bg-white border border-[#D4C29E] rounded-lg text-[#143A6B] hover:bg-[#FBF4E2] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>ኮድ አመንጭ</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {(role === 'student' || role === 'teacher') ? (
              <label className="inline-flex items-center gap-2 text-xs text-[#1F1915] bg-white border border-[#D4C29E] rounded-lg px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApprove}
                  onChange={(e) => setAutoApprove(e.target.checked)}
                  className="accent-[#143A6B] w-4 h-4"
                />
                <span>
                  በዚህ ኮድ የተመዘገቡ ወዲያውኑ ይጽደቁ (Auto-Approve)
                </span>
              </label>
            ) : (
              <div className="text-xs text-[#5C4E3D] bg-white border border-[#DFCFAF] rounded-lg px-3 py-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  {role === 'department'
                    ? 'በክፍል ኮድ የተመዘገቡ ወደ የራሳቸው ክፍል ብቻ ይገባሉ'
                    : 'ወላጆች ከኮዱ ጋር የልጃቸውን መረጃ አረጋግጠው ይገባሉ'}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-10 px-5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{busy ? 'በመፍጠር ላይ...' : 'የመግቢያ ኮድ ፍጠር'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Newly Created Highlight */}
      {newlyCreated && (
        <div className="bg-emerald-50 border border-emerald-700/35 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>አዲስ የተዘጋጀ የመግቢያ ኮድ — ለተጠቃሚው ይስጡ</span>
            </div>
            <span className="text-xs font-semibold text-emerald-800">
              {ROLE_LABELS[newlyCreated.role]}
              {newlyCreated.department
                ? ` · ${DEPT_WORKSPACE_CONFIGS[newlyCreated.department]?.nameAm}`
                : ''}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 bg-white border border-emerald-700/30 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
              <span className="font-mono text-lg sm:text-xl font-bold tracking-wider text-[#143A6B] select-all">
                {newlyCreated.codeDisplay}
              </span>
              <button
                type="button"
                onClick={() => handleCopyText(newlyCreated.codeDisplay, `new-${newlyCreated.id}`)}
                className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedId === `new-${newlyCreated.id}` ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>ተቀድቷል</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>ኮዱን ቅዳ</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  getFullPortalUrl(newlyCreated.role, newlyCreated.department),
                  `new-link-${newlyCreated.id}`,
                  true
                )
              }
              className="px-4 py-3 text-xs font-semibold bg-white border border-emerald-700/35 text-emerald-900 rounded-lg hover:bg-emerald-100/50 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedLinkId === `new-link-${newlyCreated.id}` ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" />
                  <span>ሊንኩ ተቀድቷል</span>
                </>
              ) : (
                <>
                  <LinkIcon className="w-4 h-4" />
                  <span>የመግቢያ ሊንክ ቅዳ</span>
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-emerald-900">
            ተጠቃሚው ወደ <strong>{getPortalHashForCode(newlyCreated.role, newlyCreated.department)}</strong> ገብቶ ይህን ኮድ ሲያስገባ በቀጥታ የምዝገባ ፎርሙ ይከፈትለታል፤ ከዚያም በተጠቃሚ ስሙ (Username) እና የይለፍ ቃሉ ይገባል።
          </p>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `ሁሉም (${accessCodes.length})` },
              {
                id: 'department',
                label: `7ቱ ክፍላት (${accessCodes.filter((c) => c.role === 'department').length})`,
              },
              {
                id: 'teacher',
                label: `መምህራን (${accessCodes.filter((c) => c.role === 'teacher').length})`,
              },
              {
                id: 'student',
                label: `ተማሪዎች (${accessCodes.filter((c) => c.role === 'student').length})`,
              },
              {
                id: 'parent',
                label: `ወላጆች (${accessCodes.filter((c) => c.role === 'parent').length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                roleFilter === f.id
                  ? 'bg-[#143A6B] text-white border-[#143A6B]'
                  : 'bg-[#FFFDF7] text-[#4A3E31] border-[#DFCFAF] hover:bg-[#FBF4E2]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#706252] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ኮድ፣ ክፍል ወይም መለያ ፈልግ..."
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-[#D4C29E] rounded-lg text-[#1F1915]"
          />
        </div>
      </div>

      {/* Codes List */}
      {filteredCodes.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-[#DFCFAF] rounded-xl bg-[#FAF7F0] text-xs text-[#5C4E3D]">
          እስካሁን በዚህ ማጣሪያ ውስጥ የተፈጠረ የመግቢያ ኮድ የለም። ከላይ ካለው ቅጽ አዲስ ኮድ ይፍጠሩ።
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCodes.map((code) => {
            const isExhausted = code.status === 'exhausted' || code.usedCount >= code.maxUses;
            const isRevoked = code.status === 'revoked';
            const deptName = code.department
              ? DEPT_WORKSPACE_CONFIGS[code.department]?.nameAm || code.department
              : '';

            return (
              <div
                key={code.id}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold rounded border ${ROLE_BADGE_STYLES[code.role]}`}
                    >
                      {ROLE_LABELS[code.role]}
                    </span>
                    {deptName && (
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-[#FBF4E2] border border-[#D4C29E] text-[#143A6B]">
                        {DEPT_WORKSPACE_CONFIGS[code.department as OfficialDepartment]?.code} · {deptName}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                        isRevoked
                          ? 'bg-red-50 text-[#8B1E1E] border border-[#8B1E1E]/30'
                          : isExhausted
                          ? 'bg-amber-50 text-amber-900 border border-amber-700/30'
                          : 'bg-emerald-50 text-emerald-900 border border-emerald-700/30'
                      }`}
                    >
                      {isRevoked ? 'ታግዷል (Revoked)' : isExhausted ? 'አልቋል (Exhausted)' : 'ንቁ (Active)'}
                    </span>
                    {(code.role === 'student' || code.role === 'teacher') && (
                      <span className="text-[11px] text-[#5C4E3D] font-medium">
                        {code.autoApprove ? '✓ ራስ-ሰር ማጽደቅ (Auto-Approve)' : '◷ የአስተዳዳሪ ማጽደቂያ ይጠብቃል'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-base font-bold text-[#143A6B] tracking-wide select-all">
                      {code.codeDisplay}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(code.codeDisplay, code.id)}
                      className="px-2 py-1 text-[11px] font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded text-[#1F1915] hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === code.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>ተቀድቷል</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>ቅዳ</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          getFullPortalUrl(code.role, code.department),
                          code.id,
                          true
                        )
                      }
                      className="px-2 py-1 text-[11px] font-semibold bg-white border border-[#DFCFAF] rounded text-[#143A6B] hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedLinkId === code.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>ሊንኩ ተቀድቷል</span>
                        </>
                      ) : (
                        <>
                          <LinkIcon className="w-3 h-3" />
                          <span>ሊንክ ቅዳ</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4E3D]">
                    {code.label && <span>መለያ፦ <strong>{code.label}</strong></span>}
                    <span className="font-mono tabular-nums">
                      አጠቃቀም፦ <strong>{code.usedCount}</strong> / {code.maxUses}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAddUses(code, 5)}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#FAF7F0] border border-[#D4C29E] rounded-lg text-[#143A6B] hover:bg-[#F3E7C9] cursor-pointer whitespace-nowrap"
                  >
                    +5 ብዛት ጨምር
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleStatus(code)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      isRevoked
                        ? 'bg-emerald-50 border-emerald-700/30 text-emerald-900 hover:bg-emerald-100'
                        : 'bg-amber-50 border-amber-700/30 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{isRevoked ? 'ፍቀድ (Reactivate)' : 'አግድ (Revoke)'}</span>
                  </button>

                  {confirmDeleteId === code.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(code)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg cursor-pointer"
                      >
                        አዎ ሰርዝ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] rounded-lg cursor-pointer"
                      >
                        ተው
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(code.id)}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/30 text-[#8B1E1E] rounded-lg hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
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
  );
}
