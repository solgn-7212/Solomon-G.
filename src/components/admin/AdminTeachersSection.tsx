import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  KeyRound,
  Plus,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  getSubjectLabel,
  OFFICIAL_CLASS_CURRICULA,
  SUBJECT_SUGGESTIONS,
  useClassCurricula,
} from '../../data/educationCurriculum';
import {
  adminResetTeacherPassword,
  adminResolvePinResetRequest,
  adminUpdateTeacherAccount,
  deleteTeacherAccount,
  deleteTeacherRecord,
  upsertTeacherRecord,
} from '../../services/firestoreService';
import {
  AnnualSubjectKey,
  ClassLevelKey,
  PinResetRequest,
  TeacherAccessRequest,
  TeacherAccount,
  TeacherAccountStatus,
  TeacherRecord,
  TeacherStatus,
} from '../../types';
import { WalkInTeacherModal } from './WalkInTeacherModal';

interface AdminTeachersSectionProps {
  user: User;
  teachers: TeacherRecord[];
  teacherAccounts?: TeacherAccount[];
  teacherAccessRequests: TeacherAccessRequest[];
  pinResetRequests?: PinResetRequest[];
  onOpenTeacherPortal: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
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

export function AdminTeachersSection({
  user,
  teachers,
  teacherAccounts = [],
  teacherAccessRequests,
  pinResetRequests = [],
  onOpenTeacherPortal,
  onNotice,
  onError,
}: AdminTeachersSectionProps) {
  const curricula = useClassCurricula();
  const [walkInTeacherOpen, setWalkInTeacherOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);

  // PIN reset requests state
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [resolvingPinId, setResolvingPinId] = useState<string | null>(null);

  // Phone-registered teacher management state
  const [phoneFilter] = useState<'all' | 'pending' | 'approved' | 'other'>('all');
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null);
  const [phoneEditStatus, setPhoneEditStatus] = useState<TeacherAccountStatus>('approved');
  const [phoneEditClasses, setPhoneEditClasses] = useState<ClassLevelKey[]>(['kedamay']);
  const [phoneEditSubjects, setPhoneEditSubjects] = useState<AnnualSubjectKey[]>([]);
  const [phoneEditSpec, setPhoneEditSpec] = useState('');
  const [phoneEditNotes, setPhoneEditNotes] = useState('');
  const [phoneEditRejectReason, setPhoneEditRejectReason] = useState('');
  const [rejectingPhoneId, setRejectingPhoneId] = useState<string | null>(null);
  const [rejectReasonDraft, setRejectReasonDraft] = useState('');
  const [resetPwdPhoneId, setResetPwdPhoneId] = useState<string | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [confirmDeletePhoneId, setConfirmDeletePhoneId] = useState<string | null>(null);

  const pendingRequests = useMemo(
    () => teacherAccessRequests.filter((r) => r.status === 'pending'),
    [teacherAccessRequests]
  );

  const pendingTeacherPinResets = useMemo(
    () => pinResetRequests.filter((r) => r.accountRole === 'teacher' && r.status === 'pending'),
    [pinResetRequests]
  );

  const activeCount = useMemo(
    () => teachers.filter((t) => t.status === 'active').length,
    [teachers]
  );

  const pendingPhoneTeachers = useMemo(
    () => teacherAccounts.filter((t) => t.status === 'pending'),
    [teacherAccounts]
  );

  const approvedPhoneTeachersCount = useMemo(
    () => teacherAccounts.filter((t) => t.status === 'approved').length,
    [teacherAccounts]
  );

  const filteredPhoneTeachers = useMemo(() => {
    const sorted = [...teacherAccounts].sort((a, b) => {
      const rank = (s: TeacherAccountStatus) =>
        s === 'pending' ? 0 : s === 'approved' ? 1 : s === 'inactive' ? 2 : 3;
      return rank(a.status) - rank(b.status);
    });
    if (phoneFilter === 'pending') return sorted.filter((t) => t.status === 'pending');
    if (phoneFilter === 'approved') return sorted.filter((t) => t.status === 'approved');
    if (phoneFilter === 'other') {
      return sorted.filter((t) => t.status === 'rejected' || t.status === 'inactive');
    }
    return sorted;
  }, [teacherAccounts, phoneFilter]);

  const handleResolveTeacherPinReset = async (req: PinResetRequest) => {
    const newPin = (pinInputs[req.id] || '').trim();
    if (newPin.length < 4) {
      onError('አዲሱ የይለፍ ቃል (PIN) ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    setResolvingPinId(req.id);
    try {
      await adminResetTeacherPassword(`tea_${req.phoneKey}`, newPin);
      await adminResolvePinResetRequest(req.id, 'resolved', user.uid, 'PIN ተቀይሯል');
      setPinInputs((prev) => {
        const next = { ...prev };
        delete next[req.id];
        return next;
      });
      onNotice(`የመምህር ${req.requesterName} (${req.phone}) PIN ተቀይሮ ጥያቄው ተዘግቷል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የይለፍ ቃሉን መቀየር አልተቻለም።');
    } finally {
      setResolvingPinId(null);
    }
  };

  const handleDismissTeacherPinReset = async (req: PinResetRequest) => {
    setResolvingPinId(req.id);
    try {
      await adminResolvePinResetRequest(req.id, 'dismissed', user.uid, 'ተሰርዟል');
      onNotice(`የ${req.requesterName} የPIN ጥያቄ ተዘግቷል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ጥያቄውን መዝጋት አልተቻለም።');
    } finally {
      setResolvingPinId(null);
    }
  };

  const handleToggleStatus = async (t: TeacherRecord) => {
    const nextStatus: TeacherStatus = t.status === 'active' ? 'inactive' : 'active';
    setSaving(true);
    try {
      await upsertTeacherRecord(user.uid, {
        uid: t.uid,
        email: t.email,
        displayName: t.displayName,
        baptismalName: t.baptismalName,
        phone: t.phone,
        specialization: t.specialization,
        assignedClasses: t.assignedClasses,
        assignedSubjects: t.assignedSubjects,
        status: nextStatus,
      });
      onNotice(
        nextStatus === 'active'
          ? `መምህር ${t.displayName} መዳረሻቸው ተመልሷል።`
          : `መምህር ${t.displayName} ለጊዜው ታግደዋል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ሁኔታውን መቀየር አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTeacher = async (t: TeacherRecord) => {
    setSaving(true);
    try {
      await deleteTeacherRecord(t.uid);
      setConfirmDeleteUid(null);
      onNotice(`መምህር ${t.displayName} ከመምህራን ዝርዝር ተወግደዋል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መምህሩን ማስወገድ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  // --- Phone-registered teacher handlers ---
  const openPhoneEdit = (acc: TeacherAccount) => {
    setEditingPhoneId(acc.id);
    setRejectingPhoneId(null);
    setResetPwdPhoneId(null);
    setPhoneEditStatus(acc.status);
    setPhoneEditClasses(acc.assignedClasses.length > 0 ? acc.assignedClasses : ['kedamay']);
    setPhoneEditSubjects(acc.assignedSubjects || []);
    setPhoneEditSpec(acc.specialization || '');
    setPhoneEditNotes(acc.notes || '');
    setPhoneEditRejectReason(acc.rejectionReason || '');
  };

  const togglePhoneEditClass = (cls: ClassLevelKey) => {
    setPhoneEditClasses((prev) => {
      if (prev.includes(cls)) {
        return prev.length > 1 ? prev.filter((c) => c !== cls) : prev;
      }
      return [...prev, cls];
    });
  };

  const togglePhoneEditSubject = (subj: AnnualSubjectKey) => {
    setPhoneEditSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleSavePhoneTeacher = async (acc: TeacherAccount) => {
    setSaving(true);
    try {
      await adminUpdateTeacherAccount(acc.id, {
        status: phoneEditStatus,
        assignedClasses: phoneEditClasses,
        assignedSubjects: phoneEditSubjects,
        specialization: phoneEditSpec,
        notes: phoneEditNotes,
        rejectionReason: phoneEditStatus === 'rejected' ? phoneEditRejectReason : '',
      });
      setEditingPhoneId(null);
      onNotice(`የመምህር ${acc.fullName} ምደባ እና ሁኔታ ተዘምኗል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የመምህሩን መረጃ ማዘመን አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickApprovePhoneTeacher = async (acc: TeacherAccount) => {
    setSaving(true);
    try {
      await adminUpdateTeacherAccount(acc.id, {
        status: 'approved',
        assignedClasses: acc.assignedClasses.length > 0 ? acc.assignedClasses : ['kedamay'],
        assignedSubjects: acc.assignedSubjects || [],
        specialization: acc.specialization || '',
        notes: acc.notes || '',
        rejectionReason: '',
      });
      setRejectingPhoneId(null);
      setEditingPhoneId(null);
      onNotice(`መምህር ${acc.fullName} በ/#/teacher በስልክ ቁጥራቸው እንዲገቡ ጸድቀዋል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መምህሩን ማጽደቅ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRejectPhoneTeacher = async (acc: TeacherAccount) => {
    setSaving(true);
    try {
      await adminUpdateTeacherAccount(acc.id, {
        status: 'rejected',
        assignedClasses: acc.assignedClasses.length > 0 ? acc.assignedClasses : ['kedamay'],
        assignedSubjects: acc.assignedSubjects || [],
        specialization: acc.specialization || '',
        notes: acc.notes || '',
        rejectionReason:
          rejectReasonDraft.trim() || 'ምዝገባው በዋና አስተዳዳሪ ውድቅ ተደርጓል። መረጃዎን አስተካክለው በድጋሚ ይላኩ።',
      });
      setRejectingPhoneId(null);
      setRejectReasonDraft('');
      onNotice(`የ${acc.fullName} የመምህርነት ምዝገባ ውድቅ ተደርጓል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ምዝገባውን ውድቅ ማድረግ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePhoneTeacherStatus = async (acc: TeacherAccount) => {
    const nextStatus: TeacherAccountStatus = acc.status === 'approved' ? 'inactive' : 'approved';
    setSaving(true);
    try {
      await adminUpdateTeacherAccount(acc.id, {
        status: nextStatus,
        assignedClasses: acc.assignedClasses.length > 0 ? acc.assignedClasses : ['kedamay'],
        assignedSubjects: acc.assignedSubjects || [],
        specialization: acc.specialization || '',
        notes: acc.notes || '',
        rejectionReason: '',
      });
      onNotice(
        nextStatus === 'approved'
          ? `መምህር ${acc.fullName} መዳረሻቸው ተመልሷል።`
          : `መምህር ${acc.fullName} ለጊዜው ታግደዋል።`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የመምህሩን ሁኔታ መቀየር አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPhonePassword = async (acc: TeacherAccount) => {
    if (resetPwdValue.trim().length < 4) {
      onError('አዲሱ የይለፍ ቃል ቢያንስ 4 ፊደላት ወይም ቁጥሮች መሆን አለበት።');
      return;
    }
    setSaving(true);
    try {
      await adminResetTeacherPassword(acc.id, resetPwdValue);
      setResetPwdPhoneId(null);
      setResetPwdValue('');
      onNotice(`የመምህር ${acc.fullName} የይለፍ ቃል በተሳካ ሁኔታ ተቀይሯል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'የይለፍ ቃሉን መቀየር አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhoneTeacher = async (acc: TeacherAccount) => {
    setSaving(true);
    try {
      await deleteTeacherAccount(acc.id);
      setConfirmDeletePhoneId(null);
      onNotice(`መምህር ${acc.fullName} ከበስልክ የተመዘገቡ መምህራን ዝርዝር ተሰርዘዋል።`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መምህሩን መሰረዝ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Teacher Portal Actions */}
      <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-end gap-4">
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTeacherPortal}
            className="px-3.5 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>የመምህራን መድረክ ክፈት</span>
          </button>
          <button
            type="button"
            onClick={() => setWalkInTeacherOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#731818] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>አዲስ መምህር ጨምር</span>
          </button>
        </div>
      </div>

      {/* Pending Teacher PIN Reset Requests */}
      {pendingTeacherPinResets.length > 0 && (
        <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#8B1E1E]">
              <KeyRound className="w-4 h-4 shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold">
                የመምህራን የይለፍ ቃል (PIN) ዳግም ማስጀመሪያ ጥያቄዎች ({pendingTeacherPinResets.length})
              </h4>
            </div>
          </div>
          <div className="space-y-2">
            {pendingTeacherPinResets.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-[#DFCFAF] rounded-lg p-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#1F1915]">
                    {req.requesterName}{' '}
                    <span className="font-mono text-[#143A6B]">({req.phone})</span>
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
                    onClick={() => handleResolveTeacherPinReset(req)}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] disabled:opacity-50 cursor-pointer"
                  >
                    {resolvingPinId === req.id ? 'በመቀየር ላይ...' : 'PIN ቀይርና አጽዳ'}
                  </button>
                  <button
                    type="button"
                    disabled={resolvingPinId === req.id}
                    onClick={() => handleDismissTeacherPinReset(req)}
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

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-3.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ጠቅላላ መምህራን</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#143A6B] mt-0.5">
            {teachers.length + teacherAccounts.length}
          </p>
          <p className="text-[10px] text-[#706252] mt-0.5">
            በስልክ: {teacherAccounts.length} · በGoogle: {teachers.length}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-3.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ንቁ (Active / Approved)</p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
            {activeCount + approvedPhoneTeachersCount}
          </p>
          <p className="text-[10px] text-[#706252] mt-0.5">
            በስልክ: {approvedPhoneTeachersCount} · በGoogle: {activeCount}
          </p>
        </div>
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-3.5">
          <p className="text-[11px] font-semibold text-[#5C4E3D]">ፍቃድ የሚጠብቁ (Pending)</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#8B1E1E] mt-0.5">
            {pendingRequests.length + pendingPhoneTeachers.length}
          </p>
          <p className="text-[10px] text-[#706252] mt-0.5">
            በስልክ: {pendingPhoneTeachers.length} · በGoogle: {pendingRequests.length}
          </p>
        </div>
      </div>

      {/* Phone-Registered Teachers Queue & Roster */}
      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl overflow-hidden">

        {filteredPhoneTeachers.length === 0 ? (
          <div className="p-5 text-xs text-[#5C4E3D]">
            {teacherAccounts.length === 0
              ? 'እስካሁን በስልክ ቁጥር የተመዘገበ መምህር የለም። መምህራን /#/teacher ገብተው «አዲስ መምህር ምዝገባ» የሚለውን በመምረጥ መመዝገብ ይችላሉ።'
              : 'በዚህ ማጣሪያ ውስጥ የተመዘገበ መምህር የለም።'}
          </div>
        ) : (
          <div className="divide-y divide-[#DFCFAF]">
            {filteredPhoneTeachers.map((acc) => {
              const isEditing = editingPhoneId === acc.id;
              const isRejecting = rejectingPhoneId === acc.id;
              const isResettingPwd = resetPwdPhoneId === acc.id;

              const statusBadge =
                acc.status === 'approved'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : acc.status === 'pending'
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/30';

              const statusLabel =
                acc.status === 'approved'
                  ? '● የጸደቀ መምህር'
                  : acc.status === 'pending'
                    ? '⏳ ፍቃድ የሚጠብቅ'
                    : acc.status === 'rejected'
                      ? '✕ ውድቅ የተደረገ'
                      : '○ የታገደ';

              return (
                <div key={acc.id} className="p-4 sm:p-5 space-y-3 bg-white hover:bg-[#FAF7F0]/40">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#1A1612]">{acc.fullName}</span>
                        {acc.baptismalName && (
                          <span className="text-xs text-[#5C4E3D]">({acc.baptismalName})</span>
                        )}
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${statusBadge}`}>
                          {statusLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A3E31]">
                        <span className="font-mono font-semibold text-[#143A6B]">{acc.phone}</span>
                        <span>· {acc.gender === 'male' ? 'ወንድ' : 'ሴት'}</span>
                        <span>· {acc.age} ዓመት</span>
                        <span>· ልምድ: {acc.experienceYears} ዓመት</span>
                        {acc.email && <span className="font-mono">· {acc.email}</span>}
                      </div>

                      <div className="text-xs text-[#4A3E31] space-y-0.5">
                        <p>
                          <span className="font-semibold text-[#143A6B]">የትምህርት ደረጃ:</span>{' '}
                          {acc.educationLevel}
                          {acc.specialization ? ` · ${acc.specialization}` : ''}
                        </p>
                        {acc.previousServiceChurch && (
                          <p>
                            <span className="font-semibold text-[#5C4E3D]">ቀደምት የአገልግሎት ቦታ:</span>{' '}
                            {acc.previousServiceChurch}
                          </p>
                        )}
                        {acc.address && (
                          <p>
                            <span className="font-semibold text-[#5C4E3D]">አድራሻ:</span> {acc.address}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                        <span className="font-semibold text-[#8B1E1E]">ክፍሎች:</span>
                        {acc.assignedClasses.map((cls) => (
                          <span
                            key={cls}
                            className="px-2 py-0.5 font-semibold bg-[#FAF7F0] border border-[#DFCFAF] rounded text-[#143A6B]"
                          >
                            {CLASS_LEVEL_LABELS[cls]}
                          </span>
                        ))}
                        {acc.assignedSubjects.length > 0 && (
                          <>
                            <span className="font-semibold text-[#143A6B] ml-1">ትምህርቶች:</span>
                            {acc.assignedSubjects.map((subj) => (
                              <span
                                key={subj}
                                className="px-2 py-0.5 bg-white border border-[#DFCFAF] rounded text-[#52473A]"
                              >
                                {getSubjectLabel(subj)}
                              </span>
                            ))}
                          </>
                        )}
                      </div>

                      {acc.notes && (
                        <p className="text-xs text-[#4A3E31] bg-[#FBF4E2] px-2.5 py-1.5 rounded border border-[#DFCFAF] mt-1">
                          <span className="font-semibold">ማስታወሻ/መግለጫ:</span> {acc.notes}
                        </p>
                      )}

                      {acc.status === 'rejected' && acc.rejectionReason && (
                        <p className="text-xs text-[#8B1E1E] bg-[#FDF2F2] px-2.5 py-1.5 rounded border border-[#8B1E1E]/30 mt-1">
                          <span className="font-semibold">ውድቅ የተደረገበት ምክንያት:</span>{' '}
                          {acc.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {acc.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleQuickApprovePhoneTeacher(acc)}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>አጽድቅ (Approve)</span>
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              setRejectingPhoneId(isRejecting ? null : acc.id);
                              setRejectReasonDraft('');
                              setEditingPhoneId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-lg hover:bg-red-100/60 cursor-pointer whitespace-nowrap"
                          >
                            አትቀበል
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingPhoneId(null) : openPhoneEdit(acc))}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#143A6B] hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'ዝጋ' : 'ምደባ አስተካክል'}</span>
                      </button>

                      {(acc.status === 'approved' || acc.status === 'inactive') && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleTogglePhoneTeacherStatus(acc)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {acc.status === 'approved' ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-[#8B1E1E]" />
                              <span>አግድ</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                              <span>መልስ</span>
                            </>
                          )}
                        </button>
                      )}

                      {acc.status === 'rejected' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleQuickApprovePhoneTeacher(acc)}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>አጽድቅ</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setResetPwdPhoneId(isResettingPwd ? null : acc.id);
                          setResetPwdValue('');
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-[#143A6B]" />
                        <span>ይለፍ ቃል</span>
                      </button>

                      {confirmDeletePhoneId === acc.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeletePhoneTeacher(acc)}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg cursor-pointer"
                          >
                            አረጋግጥ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePhoneId(null)}
                            className="px-2 py-1.5 text-xs text-[#52473A] cursor-pointer"
                          >
                            ተወው
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePhoneId(acc.id)}
                          title="መምህሩን ሰርዝ"
                          className="p-1.5 text-[#706252] hover:text-[#8B1E1E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quick Reject Reason Box */}
                  {isRejecting && (
                    <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-lg p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={rejectReasonDraft}
                        onChange={(e) => setRejectReasonDraft(e.target.value)}
                        placeholder="ውድቅ የተደረገበትን ምክንያት ይጻፉ (ለመምህሩ ይታያል)..."
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#8B1E1E]/35 rounded-md text-[#1F1915]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleConfirmRejectPhoneTeacher(acc)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#8B1E1E] text-white rounded-md hover:bg-[#731818] cursor-pointer"
                        >
                          ውድቅ ማድረጉን አረጋግጥ
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingPhoneId(null)}
                          className="px-2.5 py-1.5 text-xs text-[#52473A] cursor-pointer"
                        >
                          ተወው
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Password Reset Inline Box */}
                  {isResettingPwd && (
                    <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="password"
                        value={resetPwdValue}
                        onChange={(e) => setResetPwdValue(e.target.value)}
                        placeholder="አዲስ የይለፍ ቃል (ቢያንስ 4 ፊደላት/ቁጥሮች)"
                        className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleResetPhonePassword(acc)}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] cursor-pointer"
                        >
                          የይለፍ ቃል ቀይር
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetPwdPhoneId(null);
                            setResetPwdValue('');
                          }}
                          className="px-2.5 py-1.5 text-xs text-[#52473A] cursor-pointer"
                        >
                          ተወው
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Edit Assignment & Status Box */}
                  {isEditing && (
                    <div className="bg-[#FAF7F0] border border-[#143A6B]/40 rounded-xl p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[#3D3329] mb-1">
                            የትምህርት ዝግጅት / መደበኛ ድርሻ
                          </label>
                          <input
                            type="text"
                            value={phoneEditSpec}
                            onChange={(e) => setPhoneEditSpec(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[#3D3329] mb-1">
                            ሁኔታ (Status)
                          </label>
                          <select
                            value={phoneEditStatus}
                            onChange={(e) =>
                              setPhoneEditStatus(e.target.value as TeacherAccountStatus)
                            }
                            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                          >
                            <option value="approved">የጸደቀ (Approved)</option>
                            <option value="pending">ፍቃድ የሚጠብቅ (Pending)</option>
                            <option value="inactive">ለጊዜው የታገደ (Inactive)</option>
                            <option value="rejected">ውድቅ የተደረገ (Rejected)</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-[#3D3329]">
                          የተመደቡባቸው ክፍሎች *
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {OFFICIAL_CLASS_CURRICULA.map((cls) => {
                            const selected = phoneEditClasses.includes(cls.key);
                            return (
                              <button
                                key={cls.key}
                                type="button"
                                onClick={() => togglePhoneEditClass(cls.key)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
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
                        <label className="block text-xs font-bold text-[#3D3329]">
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
                            return Array.from(new Set([...base, ...phoneEditSubjects]));
                          })().map((subjKey) => {
                            const selected = phoneEditSubjects.includes(subjKey);
                            return (
                              <button
                                key={subjKey}
                                type="button"
                                onClick={() => togglePhoneEditSubject(subjKey)}
                                className={`px-2 py-1 text-xs rounded-md border cursor-pointer ${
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

                      <div>
                        <label className="block text-xs font-bold text-[#3D3329] mb-1">
                          ማስታወሻ
                        </label>
                        <input
                          type="text"
                          value={phoneEditNotes}
                          onChange={(e) => setPhoneEditNotes(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
                        />
                      </div>

                      {phoneEditStatus === 'rejected' && (
                        <div>
                          <label className="block text-xs font-bold text-[#8B1E1E] mb-1">
                            ውድቅ የተደረገበት ምክንያት
                          </label>
                          <input
                            type="text"
                            value={phoneEditRejectReason}
                            onChange={(e) => setPhoneEditRejectReason(e.target.value)}
                            placeholder="ለመምህሩ የሚታይ ምክንያት..."
                            className="w-full px-3 py-1.5 text-xs bg-white border border-[#8B1E1E]/40 rounded-md text-[#1F1915]"
                          />
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingPhoneId(null)}
                          className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer"
                        >
                          ተወው
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSavePhoneTeacher(acc)}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] disabled:opacity-50 cursor-pointer"
                        >
                          {saving ? 'በማስቀመጥ ላይ...' : 'ለውጡን አስቀምጥ'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assigned Teachers Directory */}
      <div className="bg-white border border-[#DFCFAF] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FAF7F0] border-b border-[#DFCFAF] flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#143A6B] flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <span>የተመዘገቡ መምህራን ዝርዝር ({teachers.length})</span>
          </h4>
        </div>

        {teachers.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#5C4E3D] space-y-2">
            <p>እስካሁን የተመደበ መምህር የለም።</p>
            <p>
              «አዲስ መምህር ጨምር» የሚለውን ይጠቀሙ ወይም መምህራን በ <code>/#/teacher</code> ገብተው እንዲጠይቁ ያድርጉ።
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#DFCFAF]">
            {teachers.map((t) => (
              <div
                key={t.uid}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FAF7F0]/50"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#1A1612]">{t.displayName}</span>
                    {t.baptismalName && (
                      <span className="text-xs text-[#5C4E3D]">({t.baptismalName})</span>
                    )}
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                        t.status === 'active'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-[#FDF2F2] text-[#8B1E1E] border-[#8B1E1E]/30'
                      }`}
                    >
                      {t.status === 'active' ? '● ንቁ መምህር' : '○ የታገደ'}
                    </span>
                  </div>

                  <p className="text-xs font-mono text-[#5C4E3D] break-all">
                    {t.email}
                    {t.phone ? ` · ${t.phone}` : ''} · UID: {t.uid}
                  </p>

                  {t.specialization && (
                    <p className="text-xs text-[#4A3E31]">{t.specialization}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                    {t.assignedClasses.map((cls) => (
                      <span
                        key={cls}
                        className="px-2 py-0.5 font-semibold bg-[#FAF7F0] border border-[#DFCFAF] rounded text-[#143A6B]"
                      >
                        {CLASS_LEVEL_LABELS[cls]}
                      </span>
                    ))}
                    {t.assignedSubjects.map((subj) => (
                      <span
                        key={subj}
                        className="px-2 py-0.5 bg-white border border-[#DFCFAF] rounded text-[#52473A]"
                      >
                        {getSubjectLabel(subj)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleStatus(t)}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] hover:bg-[#FAF7F0] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {t.status === 'active' ? (
                      <>
                        <UserX className="w-3.5 h-3.5 text-[#8B1E1E]" />
                        <span>አግድ</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                        <span>መልስ</span>
                      </>
                    )}
                  </button>

                  {confirmDeleteUid === t.uid ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDeleteTeacher(t)}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg cursor-pointer"
                      >
                        አረጋግጥ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUid(null)}
                        className="px-2 py-1.5 text-xs text-[#52473A] cursor-pointer"
                      >
                        ተወው
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUid(t.uid)}
                      title="መምህሩን አስወግድ"
                      className="p-1.5 text-[#706252] hover:text-[#8B1E1E] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {walkInTeacherOpen && (
        <WalkInTeacherModal
          onClose={() => setWalkInTeacherOpen(false)}
          onCreated={(created) => {
            onNotice(`መምህር ${created.fullName} (${created.phone}) በቀጥታ ተመዝግበው ጸድቀዋል።`);
          }}
        />
      )}
    </div>
  );
}
