import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  GraduationCap,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  createCustomSubjectDef,
  SUBJECT_SUGGESTIONS,
  useClassCurricula,
} from '../../data/educationCurriculum';
import {
  adminUpdateTeacherAccount,
  saveClassCurriculum,
  upsertTeacherRecord,
} from '../../services/firestoreService';
import {
  AnnualSubjectKey,
  ClassCurriculumSubject,
  ClassLevelKey,
  TeacherAccount,
  TeacherRecord,
} from '../../types';

interface AdminClassCurriculumCardProps {
  user: User;
  initialClass?: ClassLevelKey;
  defaultExpanded?: boolean;
  teachers?: TeacherRecord[];
  teacherAccounts?: TeacherAccount[];
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

type AssignableTeacherOption =
  | {
      uid: string;
      name: string;
      meta: string;
      kind: 'phone';
      record: TeacherAccount;
    }
  | {
      uid: string;
      name: string;
      meta: string;
      kind: 'google';
      record: TeacherRecord;
    };

const ETH_NUMS = ['፩', '፪', '፫', '፬', '፭', '፮', '፯', '፰', '፱', '፲'];

export function AdminClassCurriculumCard({
  user,
  initialClass = 'kedamay',
  defaultExpanded = true,
  teachers = [],
  teacherAccounts = [],
  onNotice,
  onError,
}: AdminClassCurriculumCardProps) {
  const curricula = useClassCurricula();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeClass, setActiveClass] = useState<ClassLevelKey>(initialClass);
  const [newLabel, setNewLabel] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTeacherUid, setNewTeacherUid] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingKey, setEditingKey] = useState<AnnualSubjectKey | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTeacherUid, setEditTeacherUid] = useState('');

  const assignableTeachers = useMemo<AssignableTeacherOption[]>(() => {
    const list: AssignableTeacherOption[] = [];
    for (const acc of teacherAccounts) {
      if (acc.status !== 'approved') continue;
      list.push({
        uid: acc.id,
        name: acc.fullName,
        meta: acc.specialization || acc.baptismalName || acc.phone,
        kind: 'phone',
        record: acc,
      });
    }
    for (const rec of teachers) {
      if (rec.status !== 'active') continue;
      list.push({
        uid: rec.uid,
        name: rec.displayName,
        meta: rec.specialization || rec.baptismalName || rec.email,
        kind: 'google',
        record: rec,
      });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [teacherAccounts, teachers]);

  const assignableTeacherMap = useMemo(() => {
    const map = new Map<string, AssignableTeacherOption>();
    for (const item of assignableTeachers) {
      map.set(item.uid, item);
    }
    return map;
  }, [assignableTeachers]);

  const activeCurriculum = useMemo(
    () => curricula.find((c) => c.key === activeClass) || curricula[0],
    [curricula, activeClass]
  );

  const currentSubjects: ClassCurriculumSubject[] = useMemo(
    () =>
      activeCurriculum.subjects.map((s, idx) => ({
        key: s.key,
        code: String(idx + 1).padStart(2, '0'),
        labelAm: s.labelAm,
        shortLabelAm: s.shortLabelAm,
        descriptionAm: s.descriptionAm || '',
        maxScore: 100 as const,
        ...(s.teacherUid ? { teacherUid: s.teacherUid } : {}),
        ...(s.teacherName ? { teacherName: s.teacherName } : {}),
      })),
    [activeCurriculum.subjects]
  );

  const availableSuggestions = useMemo(() => {
    const existingKeys = new Set(currentSubjects.map((s) => s.key));
    const existingLabels = new Set(
      currentSubjects.map((s) => s.labelAm.trim().toLowerCase())
    );
    return SUBJECT_SUGGESTIONS.filter(
      (sug) =>
        !existingKeys.has(sug.key) &&
        !existingLabels.has(sug.labelAm.trim().toLowerCase())
    );
  }, [currentSubjects]);

  const totalConfiguredSubjects = useMemo(
    () => curricula.reduce((sum, c) => sum + c.subjects.length, 0),
    [curricula]
  );

  const syncTeacherAssignment = async (
    teacherUid: string,
    subjectKey: AnnualSubjectKey
  ): Promise<{ warning?: string }> => {
    const entry = assignableTeacherMap.get(teacherUid);
    if (!entry) return {};
    try {
      if (entry.kind === 'phone') {
        const acc = entry.record;
        const nextClasses = Array.from(
          new Set([...(acc.assignedClasses || []), activeClass])
        );
        const nextSubjects = Array.from(
          new Set([...(acc.assignedSubjects || []), subjectKey])
        );
        await adminUpdateTeacherAccount(acc.id, {
          status: acc.status,
          assignedClasses: nextClasses,
          assignedSubjects: nextSubjects,
          specialization:
            acc.specialization && acc.specialization.trim().length >= 2
              ? acc.specialization
              : 'አጠቃላይ ትምህርት',
          notes: acc.notes || '',
          rejectionReason: acc.rejectionReason || '',
        });
      } else {
        const rec = entry.record;
        const nextClasses = Array.from(
          new Set([...(rec.assignedClasses || []), activeClass])
        );
        const nextSubjects = Array.from(
          new Set([...(rec.assignedSubjects || []), subjectKey])
        );
        await upsertTeacherRecord(user.uid, {
          uid: rec.uid,
          email: rec.email,
          displayName: rec.displayName,
          baptismalName: rec.baptismalName,
          phone: rec.phone,
          specialization: rec.specialization,
          assignedClasses: nextClasses,
          assignedSubjects: nextSubjects,
          status: rec.status,
        });
      }
      return {};
    } catch (err) {
      return {
        warning:
          err instanceof Error
            ? err.message
            : 'የመምህሩን መለያ በክፍሉና በትምህርቱ ማዘመን አልተቻለም።',
      };
    }
  };

  const persistSubjects = async (
    nextList: ClassCurriculumSubject[],
    successMessage: string,
    teacherToSync?: { uid: string; subjectKey: AnnualSubjectKey }
  ): Promise<boolean> => {
    const reindexed = nextList.map((s, idx) => ({
      ...s,
      code: String(idx + 1).padStart(2, '0'),
      maxScore: 100 as const,
    }));
    setSaving(true);
    try {
      await saveClassCurriculum(
        activeClass,
        reindexed,
        user.uid,
        user.displayName || user.email || 'ዋና አስተዳዳሪ'
      );
      if (teacherToSync?.uid) {
        const syncRes = await syncTeacherAssignment(
          teacherToSync.uid,
          teacherToSync.subjectKey
        );
        onNotice?.(successMessage);
        if (syncRes.warning) {
          onError?.(
            `ትምህርቱ ተመዝግቧል፤ ነገር ግን የመምህሩን መለያ ማዘመን አልተቻለም፡ ${syncRes.warning}`
          );
        }
      } else {
        onNotice?.(successMessage);
      }
      return true;
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : 'የክፍሉን ትምህርቶች ማስቀመጥ አልተቻለም።'
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      onError?.('እባክዎ የትምህርቱን ስም (ቢያንስ 2 ፊደላት) ያስገቡ።');
      return;
    }
    if (currentSubjects.length >= 20) {
      onError?.('በአንድ ክፍል ውስጥ ከ20 በላይ ትምህርቶች መጨመር አይቻልም።');
      return;
    }

    const selectedTeacher = newTeacherUid
      ? assignableTeacherMap.get(newTeacherUid)
      : undefined;

    const candidate = createCustomSubjectDef(
      {
        labelAm: trimmed,
        descriptionAm: newDescription,
        ...(selectedTeacher
          ? { teacherUid: selectedTeacher.uid, teacherName: selectedTeacher.name }
          : {}),
      },
      currentSubjects
    );
    const duplicate = currentSubjects.some(
      (s) =>
        s.key === candidate.key ||
        s.labelAm.trim().toLowerCase() === candidate.labelAm.trim().toLowerCase()
    );
    if (duplicate) {
      onError?.(`«${candidate.labelAm}» በ${activeCurriculum.labelAm} ውስጥ ቀድሞ ተመዝግቧል።`);
      return;
    }

    const teacherSuffix = selectedTeacher
      ? ` እና መምህር ${selectedTeacher.name} ተመድበዋል።`
      : ' — በዚህ ክፍል የተመዘገቡ ተማሪዎች ሁሉ ወዲያውኑ ያዩታል።';

    const ok = await persistSubjects(
      [...currentSubjects, candidate],
      `«${candidate.labelAm}» ለ${activeCurriculum.labelAm} ተመዝግቧል${teacherSuffix}`,
      selectedTeacher
        ? { uid: selectedTeacher.uid, subjectKey: candidate.key }
        : undefined
    );
    if (ok) {
      setNewLabel('');
      setNewDescription('');
      setNewTeacherUid('');
    }
  };

  const handleQuickAddSuggestion = async (sug: (typeof SUBJECT_SUGGESTIONS)[number]) => {
    if (currentSubjects.length >= 20 || saving) return;
    const selectedTeacher = newTeacherUid
      ? assignableTeacherMap.get(newTeacherUid)
      : undefined;
    const candidate = createCustomSubjectDef(
      {
        key: sug.key,
        labelAm: sug.labelAm,
        descriptionAm: sug.descriptionAm,
        ...(selectedTeacher
          ? { teacherUid: selectedTeacher.uid, teacherName: selectedTeacher.name }
          : {}),
      },
      currentSubjects
    );
    const teacherSuffix = selectedTeacher
      ? ` እና መምህር ${selectedTeacher.name} ተመድበዋል።`
      : '።';
    const ok = await persistSubjects(
      [...currentSubjects, candidate],
      `«${candidate.labelAm}» ለ${activeCurriculum.labelAm} ተጨምሯል${teacherSuffix}`,
      selectedTeacher
        ? { uid: selectedTeacher.uid, subjectKey: candidate.key }
        : undefined
    );
    if (ok && selectedTeacher) {
      setNewTeacherUid('');
    }
  };

  const handleRemoveSubject = async (subj: ClassCurriculumSubject) => {
    const next = currentSubjects.filter((s) => s.key !== subj.key);
    await persistSubjects(
      next,
      `«${subj.labelAm}» ከ${activeCurriculum.labelAm} ተወግዷል።`
    );
  };

  const handleMoveSubject = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= currentSubjects.length) return;
    const copy = [...currentSubjects];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await persistSubjects(
      copy,
      `የ${activeCurriculum.labelAm} የትምህርት ቅደም ተከተል ተስተካክሏል።`
    );
  };

  const startEdit = (subj: ClassCurriculumSubject) => {
    setEditingKey(subj.key);
    setEditLabel(subj.labelAm);
    setEditDescription(subj.descriptionAm);
    setEditTeacherUid(subj.teacherUid || '');
  };

  const handleSaveEdit = async (subj: ClassCurriculumSubject) => {
    const trimmed = editLabel.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2) {
      onError?.('የትምህርቱ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
      return;
    }

    const selectedTeacher = editTeacherUid
      ? assignableTeacherMap.get(editTeacherUid)
      : undefined;
    const preservedUnknownTeacher =
      editTeacherUid &&
      !selectedTeacher &&
      subj.teacherUid === editTeacherUid &&
      subj.teacherName
        ? { teacherUid: subj.teacherUid, teacherName: subj.teacherName }
        : null;

    const next = currentSubjects.map((s) => {
      if (s.key !== subj.key) return s;
      const updated: ClassCurriculumSubject = {
        key: s.key,
        code: s.code,
        labelAm: trimmed,
        shortLabelAm:
          trimmed.length <= 16 ? trimmed : `${trimmed.slice(0, 14).trim()}…`,
        descriptionAm:
          editDescription.trim() ||
          `${trimmed} — በአስተዳዳሪ የተመደበ የክፍል ትምህርት`,
        maxScore: 100,
      };
      if (selectedTeacher) {
        updated.teacherUid = selectedTeacher.uid;
        updated.teacherName = selectedTeacher.name;
      } else if (preservedUnknownTeacher) {
        updated.teacherUid = preservedUnknownTeacher.teacherUid;
        updated.teacherName = preservedUnknownTeacher.teacherName;
      }
      return updated;
    });

    const ok = await persistSubjects(
      next,
      selectedTeacher
        ? `«${trimmed}» ተዘምኗል፤ መምህር ${selectedTeacher.name} ተመድበዋል።`
        : `«${trimmed}» ተዘምኗል።`,
      selectedTeacher
        ? { uid: selectedTeacher.uid, subjectKey: subj.key }
        : undefined
    );
    if (ok) {
      setEditingKey(null);
    }
  };

  return (
    <section className="bg-[#FFFDF7] border-2 border-[#0B53A6]/25 rounded-lg overflow-hidden shadow-xs">
      <div className="bg-[#FBF4E2] border-b border-[#DFCFAF] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-[#0B53A6] text-white flex items-center justify-center shrink-0 mt-0.5">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#0B53A6]">
              ❖ የየክፍሉ የትምህርት ዓይነቶች እና የመምህራን ምደባ (Class Subjects) ❖
            </h3>
            <p className="text-xs text-[#5C4E3D] mt-0.5 leading-relaxed">
              እያንዳንዱ ክፍል (ቀዳማይ–ራብዓይ) ምን ምን እንደሚማር እና ማን እንደሚያስተምር እዚህ ያስገቡ። እዚህ ሲጨምሩ ለተማሪዎችና ለተመደበው መምህር ወዲያውኑ ይደርሳል።
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span className="font-mono tabular-nums text-[#8B1E1E]">
            {totalConfiguredSubjects} ትምህርቶች
          </span>
          {expanded ? (
            <>
              <span>ዝጋ</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              <span>ክፈት እና አስተካክል</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Class selector tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {curricula.map((cls) => {
              const isSelected = cls.key === activeClass;
              return (
                <button
                  key={cls.key}
                  type="button"
                  onClick={() => {
                    setActiveClass(cls.key);
                    setEditingKey(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#0B53A6] text-white border-[#0B53A6]'
                      : 'bg-[#FBF4E2] text-[#3D3329] border-[#DFCFAF] hover:bg-[#F3E7C9]'
                  }`}
                >
                  <span>
                    {cls.code}. {cls.labelAm}
                  </span>
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : cls.subjects.length === 0
                        ? 'bg-[#8B1E1E]/10 text-[#8B1E1E]'
                        : 'bg-[#0B53A6]/10 text-[#0B53A6]'
                    }`}
                  >
                    {cls.subjects.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Current subjects assigned to selected class */}
          <div className="border border-[#DFCFAF] rounded-md bg-[#FBF4E2]/45 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#8B1E1E]">
                ለ{activeCurriculum.labelAm} የተመደቡ ትምህርቶች ({currentSubjects.length})
              </p>
              {currentSubjects.length > 0 && (
                <span className="text-[11px] text-[#065F46] font-semibold">
                  ✓ በ{activeCurriculum.labelAm} የተመዘገቡ ተማሪዎች እነዚህን ትምህርቶች ያያሉ
                </span>
              )}
            </div>

            {currentSubjects.length === 0 ? (
              <div className="bg-[#FFFDF7] border border-dashed border-[#D4C29E] rounded-md p-4 text-center space-y-1">
                <BookOpen className="w-5 h-5 text-[#8B1E1E]/70 mx-auto" />
                <p className="text-xs font-semibold text-[#1F1915]">
                  ለ{activeCurriculum.labelAm} ገና የትምህርት ዓይነት አልተሞላም።
                </p>
                <p className="text-[11px] text-[#5C4E3D]">
                  ከታች የትምህርቱን ስም (ለምሳሌ «ትምህርተ ሃይማኖት») እና የሚያስተምረውን መምህር መርጠው ሲጨምሩ ለተማሪዎችና ለመምህሩ ወዲያውኑ ይመደባል።
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#DFCFAF] border border-[#DFCFAF] rounded-md bg-[#FFFDF7] overflow-hidden">
                {currentSubjects.map((subj, idx) => {
                  const isEditing = editingKey === subj.key;
                  const numLabel = ETH_NUMS[idx] || String(idx + 1);
                  const hasUnknownExistingTeacher =
                    Boolean(subj.teacherUid) &&
                    !assignableTeacherMap.has(subj.teacherUid || '') &&
                    Boolean(subj.teacherName);
                  return (
                    <div
                      key={subj.key}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      {isEditing ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={editLabel}
                            maxLength={120}
                            onChange={(e) => setEditLabel(e.target.value)}
                            placeholder="የትምህርቱ ስም"
                            className="px-2.5 py-1.5 text-xs bg-white border border-[#0B53A6] rounded text-[#1F1915]"
                          />
                          <input
                            type="text"
                            value={editDescription}
                            maxLength={400}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="አጭር መግለጫ (አማራጭ)"
                            className="px-2.5 py-1.5 text-xs bg-white border border-[#D4C29E] rounded text-[#1F1915]"
                          />
                          <select
                            aria-label="የሚያስተምረው መምህር"
                            value={editTeacherUid}
                            onChange={(e) => setEditTeacherUid(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-white border border-[#D4C29E] rounded text-[#1F1915]"
                          >
                            <option value="">— መምህር አልተመደበም —</option>
                            {hasUnknownExistingTeacher && subj.teacherUid && (
                              <option value={subj.teacherUid}>
                                {subj.teacherName}
                              </option>
                            )}
                            {assignableTeachers.map((t) => (
                              <option key={t.uid} value={t.uid}>
                                {t.name} ({t.meta})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs sm:text-sm font-bold text-[#1F1915]">
                              <span className="font-mono text-[#0B53A6] mr-1.5">
                                {numLabel}.
                              </span>
                              {subj.labelAm}
                            </p>
                            {subj.teacherName ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B53A6]/8 border border-[#0B53A6]/20 text-[11px] font-semibold text-[#0B53A6]">
                                <UserCheck className="w-3 h-3 shrink-0" />
                                <span>መምህር፡ {subj.teacherName}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#FBF4E2] border border-[#DFCFAF] text-[11px] text-[#7D6C57]">
                                መምህር አልተመደበም
                              </span>
                            )}
                          </div>
                          {subj.descriptionAm && (
                            <p className="text-[11px] text-[#5C4E3D] mt-0.5 line-clamp-1">
                              {subj.descriptionAm}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleSaveEdit(subj)}
                              className="px-2.5 py-1 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>አስቀምጥ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#DFCFAF] rounded text-[#3D3329] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={saving || idx === 0}
                              onClick={() => void handleMoveSubject(idx, -1)}
                              title="ወደ ላይ"
                              className="p-1.5 text-[#4A3E31] hover:text-[#0B53A6] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving || idx === currentSubjects.length - 1}
                              onClick={() => void handleMoveSubject(idx, 1)}
                              title="ወደ ታች"
                              className="p-1.5 text-[#4A3E31] hover:text-[#0B53A6] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => startEdit(subj)}
                              title="አስተካክል"
                              className="p-1.5 text-[#0B53A6] hover:bg-[#0B53A6]/10 rounded cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleRemoveSubject(subj)}
                              title="አስወግድ"
                              className="p-1.5 text-[#8B1E1E] hover:bg-[#8B1E1E]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add custom subject form with immediate teacher assignment */}
          <form
            onSubmit={handleAddSubject}
            className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                ለ{activeCurriculum.labelAm} አዲስ የትምህርት ዓይነት ጨምር *
              </label>
              <input
                type="text"
                minLength={2}
                maxLength={120}
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="ለምሳሌ፡ ትምህርተ ሃይማኖት"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                አጭር መግለጫ (አማራጭ)
              </label>
              <input
                type="text"
                maxLength={400}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="ለምሳሌ፡ አምስቱ አዕማደ ምሥጢር"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-[#8B1E1E] mb-1">
                የሚያስተምረው መምህር (አማራጭ)
              </label>
              <select
                aria-label="የሚያስተምረው መምህር"
                value={newTeacherUid}
                onChange={(e) => setNewTeacherUid(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md text-[#1F1915]"
              >
                <option value="">
                  {assignableTeachers.length === 0
                    ? '— የጸደቁ መምህራን የሉም —'
                    : '— መምህር ይምረጡ —'}
                </option>
                {assignableTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.name} ({t.meta})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving || newLabel.trim().length < 2}
                className="w-full px-3.5 py-2 text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{saving ? 'በመጨመር...' : 'ጨምር'}</span>
              </button>
            </div>
          </form>

          {/* Optional quick-add suggestions */}
          {availableSuggestions.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#5C4E3D]">
                ፈጣን ምርጫዎች (ከላይ መምህር መርጠው ወይም በቀጥታ በአንድ ንኪት ለመጨመር)፡
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availableSuggestions.slice(0, 8).map((sug) => (
                  <button
                    key={sug.key}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickAddSuggestion(sug)}
                    className="px-2.5 py-1 text-xs font-medium bg-[#FBF4E2] border border-[#DFCFAF] rounded-md text-[#3D3329] hover:border-[#0B53A6] hover:text-[#0B53A6] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{sug.labelAm}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
