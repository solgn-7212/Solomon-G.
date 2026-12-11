import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Eye,
  FolderOpen,
  GraduationCap,
  LayoutList,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  doesTeachingBelongToSubject,
  getSubjectLabel,
  getSubjectsForClass,
  normalizeClassLevel,
  subjectToTeachingCategory,
  useClassCurricula,
} from '../../data/educationCurriculum';
import { AdminClassCurriculumCard } from './AdminClassCurriculumCard';
import { UI_COPY } from '../../data/translations';
import { createTeaching, deleteTeaching, updateTeaching } from '../../services/firestoreService';
import {
  AnnualSubjectKey,
  ClassLevelKey,
  Exam,
  ExamClassLevel,
  Language,
  TeacherAccount,
  TeacherRecord,
  Teaching,
  TeachingCategory,
  TeachingStatus,
} from '../../types';

interface AdminTeachingsSectionProps {
  lang: Language;
  user: User;
  teachings: Teaching[];
  exams?: Exam[];
  teachers?: TeacherRecord[];
  teacherAccounts?: TeacherAccount[];
  allowedClasses?: ClassLevelKey[];
  allowedSubjects?: AnnualSubjectKey[];
  hideCurriculumEditor?: boolean;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

type ViewMode = 'grouped' | 'table';
type StatusFilter = 'all' | TeachingStatus;

const TABLE_PAGE_SIZE = 12;

const CLASS_SORT_ORDER: Record<string, number> = {
  kedamay: 1,
  kaelay: 2,
  salsay: 3,
  rabay: 4,
  all: 5,
};

interface CourseGroup {
  key: string;
  classKey: 'all' | ClassLevelKey;
  classLabel: string;
  subjectKey?: AnnualSubjectKey;
  subjectLabel: string;
  items: Teaching[];
  draftCount: number;
}

export function AdminTeachingsSection({
  lang,
  user,
  teachings,
  exams = [],
  teachers = [],
  teacherAccounts = [],
  allowedClasses,
  allowedSubjects,
  hideCurriculumEditor = false,
  onNotice,
  onError,
}: AdminTeachingsSectionProps) {
  const t = UI_COPY[lang];
  const curricula = useClassCurricula();

  const visibleCurricula = useMemo(() => {
    if (!allowedClasses || allowedClasses.length === 0) return curricula;
    return curricula.filter((c) => allowedClasses.includes(c.key));
  }, [curricula, allowedClasses]);

  const isClassRestricted = Boolean(allowedClasses && allowedClasses.length > 0);

  const scopedTeachingsInput = useMemo(() => {
    if (!allowedClasses || allowedClasses.length === 0) return teachings;
    const allowedSet = new Set(allowedClasses);
    return teachings.filter((item) => {
      const lvl = item.classLevel || 'all';
      if (lvl === 'all') return false;
      return allowedSet.has(normalizeClassLevel(lvl));
    });
  }, [teachings, allowedClasses]);

  const [filterClass, setFilterClass] = useState<'all' | ClassLevelKey>(() =>
    allowedClasses && allowedClasses.length === 1 ? allowedClasses[0] : 'all'
  );
  const [filterSubject, setFilterSubject] = useState<'all' | AnnualSubjectKey>('all');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [tablePage, setTablePage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleAm, setTitleAm] = useState('');
  const [summaryAm, setSummaryAm] = useState('');
  const [bodyAm, setBodyAm] = useState('');
  const [category, setCategory] = useState<TeachingCategory>('doctrine');
  const [classLevel, setClassLevel] = useState<ExamClassLevel>(() =>
    allowedClasses && allowedClasses.length > 0 ? allowedClasses[0] : 'kedamay'
  );
  const [subject, setSubject] = useState<AnnualSubjectKey>('doctrine');
  const [lessonOrder, setLessonOrder] = useState<number>(1);
  const [status, setStatus] = useState<TeachingStatus>('published');
  const [linkedExamId, setLinkedExamId] = useState<string>('');
  const [authorName, setAuthorName] = useState('');
  const [minutes, setMinutes] = useState(5);
  const [publishedDate, setPublishedDate] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewTeaching, setPreviewTeaching] = useState<Teaching | null>(null);

  useEffect(() => {
    if (!allowedClasses || allowedClasses.length === 0) return;
    if (allowedClasses.length === 1) {
      if (filterClass !== allowedClasses[0]) setFilterClass(allowedClasses[0]);
    } else if (filterClass !== 'all' && !allowedClasses.includes(filterClass)) {
      setFilterClass(allowedClasses[0]);
    }
  }, [allowedClasses, filterClass]);

  const classCounts = useMemo(() => {
    const counts: Record<ClassLevelKey, number> = {
      kedamay: 0,
      kaelay: 0,
      salsay: 0,
      rabay: 0,
    };
    for (const item of scopedTeachingsInput) {
      const lvl = item.classLevel || 'all';
      if (lvl === 'all') continue;
      const normalized = normalizeClassLevel(lvl);
      counts[normalized] = (counts[normalized] || 0) + 1;
    }
    return counts;
  }, [scopedTeachingsInput]);

  const availableSubjectsForFilter = useMemo(() => {
    const baseList =
      filterClass !== 'all'
        ? visibleCurricula.find((c) => c.key === filterClass)?.subjects || []
        : (() => {
            const seen = new Set<AnnualSubjectKey>();
            const list: { key: AnnualSubjectKey; labelAm: string }[] = [];
            for (const cls of visibleCurricula) {
              for (const subj of cls.subjects) {
                if (!seen.has(subj.key)) {
                  seen.add(subj.key);
                  list.push({ key: subj.key, labelAm: subj.labelAm });
                }
              }
            }
            return list;
          })();
    if (allowedSubjects && allowedSubjects.length > 0) {
      const matched = baseList.filter((s) => allowedSubjects.includes(s.key));
      if (matched.length > 0) return matched;
    }
    return baseList;
  }, [visibleCurricula, filterClass, allowedSubjects]);

  // Reset subject filter if switching class makes it irrelevant
  useEffect(() => {
    if (
      filterSubject !== 'all' &&
      !availableSubjectsForFilter.some((s) => s.key === filterSubject)
    ) {
      setFilterSubject('all');
    }
  }, [availableSubjectsForFilter, filterSubject]);

  const examById = useMemo(() => {
    const map = new Map<string, Exam>();
    for (const ex of exams) map.set(ex.id, ex);
    return map;
  }, [exams]);

  const filteredTeachings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedTeachingsInput
      .filter((item) => {
        if (filterClass !== 'all') {
          const lvl = item.classLevel || 'all';
          if (lvl !== 'all' && normalizeClassLevel(lvl) !== filterClass) return false;
        }
        if (filterSubject !== 'all' && !doesTeachingBelongToSubject(item, filterSubject)) {
          return false;
        }
        if (filterStatus !== 'all') {
          const itemStatus: TeachingStatus = item.status === 'draft' ? 'draft' : 'published';
          if (itemStatus !== filterStatus) return false;
        }
        if (!q) return true;
        const subjLabel = item.subject ? getSubjectLabel(item.subject) : t.teachings[item.category];
        const clsLabel = CLASS_LEVEL_LABELS[item.classLevel || 'all'] || '';
        return (
          item.titleAm.toLowerCase().includes(q) ||
          item.titleEn.toLowerCase().includes(q) ||
          item.summaryAm.toLowerCase().includes(q) ||
          item.bodyAm.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q) ||
          subjLabel.toLowerCase().includes(q) ||
          clsLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const clsDiff =
          (CLASS_SORT_ORDER[a.classLevel ? (a.classLevel === 'all' ? 'all' : normalizeClassLevel(a.classLevel)) : 'all'] ?? 99) -
          (CLASS_SORT_ORDER[b.classLevel ? (b.classLevel === 'all' ? 'all' : normalizeClassLevel(b.classLevel)) : 'all'] ?? 99);
        if (clsDiff !== 0) return clsDiff;
        return (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999);
      });
  }, [scopedTeachingsInput, filterClass, filterSubject, filterStatus, searchQuery, t.teachings]);

  // Group filtered teachings by (Class · Subject/Course) so 100+ lessons stay compact & scannable
  const courseGroups = useMemo<CourseGroup[]>(() => {
    const groupMap = new Map<string, CourseGroup>();
    for (const item of filteredTeachings) {
      const clsKey: 'all' | ClassLevelKey =
        item.classLevel && item.classLevel !== 'all'
          ? normalizeClassLevel(item.classLevel)
          : 'all';
      const subjKey = item.subject;
      const subjSlug = subjKey || `cat_${item.category}`;
      const groupKey = `${clsKey}::${subjSlug}`;
      const classLabel = CLASS_LEVEL_LABELS[clsKey];
      const subjectLabel = subjKey ? getSubjectLabel(subjKey) : t.teachings[item.category];

      let group = groupMap.get(groupKey);
      if (!group) {
        group = {
          key: groupKey,
          classKey: clsKey,
          classLabel,
          subjectKey: subjKey,
          subjectLabel,
          items: [],
          draftCount: 0,
        };
        groupMap.set(groupKey, group);
      }
      group.items.push(item);
      if (item.status === 'draft') {
        group.draftCount += 1;
      }
    }

    const groups = Array.from(groupMap.values());
    for (const g of groups) {
      g.items.sort((a, b) => (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999));
    }
    groups.sort((a, b) => {
      const clsDiff = (CLASS_SORT_ORDER[a.classKey] ?? 99) - (CLASS_SORT_ORDER[b.classKey] ?? 99);
      if (clsDiff !== 0) return clsDiff;
      return a.subjectLabel.localeCompare(b.subjectLabel, 'am');
    });
    return groups;
  }, [filteredTeachings, t.teachings]);

  // Keep accordion state sensible: auto-expand first group or search results, keep large lists tidy
  useEffect(() => {
    if (courseGroups.length === 0) return;
    setExpandedGroups((prev) => {
      const next: Record<string, boolean> = {};
      const autoExpandAll = searchQuery.trim().length > 0 || courseGroups.length <= 2;
      courseGroups.forEach((g, idx) => {
        if (autoExpandAll) {
          next[g.key] = true;
        } else if (g.key in prev) {
          next[g.key] = prev[g.key];
        } else {
          next[g.key] = idx === 0;
        }
      });
      return next;
    });
  }, [courseGroups, searchQuery]);

  useEffect(() => {
    setTablePage(1);
  }, [filterClass, filterSubject, filterStatus, searchQuery, viewMode]);

  const allGroupsExpanded =
    courseGroups.length > 0 && courseGroups.every((g) => Boolean(expandedGroups[g.key]));

  const toggleAllGroups = () => {
    const target = !allGroupsExpanded;
    const next: Record<string, boolean> = {};
    for (const g of courseGroups) {
      next[g.key] = target;
    }
    setExpandedGroups(next);
  };

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalTablePages = Math.max(1, Math.ceil(filteredTeachings.length / TABLE_PAGE_SIZE));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const tableStartIndex = (safeTablePage - 1) * TABLE_PAGE_SIZE;
  const pagedTeachings = useMemo(
    () => filteredTeachings.slice(tableStartIndex, tableStartIndex + TABLE_PAGE_SIZE),
    [filteredTeachings, tableStartIndex]
  );

  const hasActiveFilter =
    (!isClassRestricted && filterClass !== 'all') ||
    (isClassRestricted &&
      allowedClasses &&
      allowedClasses.length > 1 &&
      filterClass !== 'all') ||
    filterSubject !== 'all' ||
    filterStatus !== 'all' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setFilterClass(allowedClasses && allowedClasses.length === 1 ? allowedClasses[0] : 'all');
    setFilterSubject('all');
    setFilterStatus('all');
    setSearchQuery('');
  };

  const computeNextLessonOrder = (targetCls: ExamClassLevel, targetSubj: AnnualSubjectKey) => {
    const matching = scopedTeachingsInput.filter(
      (item) =>
        (item.classLevel || 'all') === targetCls &&
        (item.subject || '') === targetSubj
    );
    const maxOrder = matching.reduce(
      (max, item) => Math.max(max, item.lessonOrder || 0),
      0
    );
    return Math.min(999, maxOrder + 1);
  };

  const openNew = (presetClass?: ExamClassLevel, presetSubject?: AnnualSubjectKey) => {
    setEditingId(null);
    setTitleAm('');
    setSummaryAm('');
    setBodyAm('');
    const fallbackAllowedClass: ExamClassLevel =
      allowedClasses && allowedClasses.length > 0 ? allowedClasses[0] : 'kedamay';
    const targetClass: ExamClassLevel =
      presetClass ?? (filterClass !== 'all' ? filterClass : fallbackAllowedClass);
    const classSubjects = getSubjectsForClass(targetClass);
    const validPresetSubject = presetSubject || undefined;
    const filterSubj =
      filterSubject !== 'all' && classSubjects.some((s) => s.key === filterSubject)
        ? filterSubject
        : undefined;
    const defaultSubject = validPresetSubject || filterSubj || classSubjects[0]?.key || 'doctrine';

    setClassLevel(targetClass);
    setSubject(defaultSubject);
    setCategory(subjectToTeachingCategory(defaultSubject));
    setLessonOrder(computeNextLessonOrder(targetClass, defaultSubject));
    setStatus('published');
    setLinkedExamId('');
    setAuthorName(user.displayName || 'የትምህርት እና ስልጠና ክፍል');
    setMinutes(5);
    setPublishedDate('2019 ዓ.ም.');
    setAudioUrl('');
    setVideoUrl('');
    setFeatured(false);
    setShowAdvancedFields(false);
    setFormOpen(true);
  };

  const openEdit = (item: Teaching) => {
    setPreviewTeaching(null);
    setEditingId(item.id);
    setTitleAm(item.titleAm);
    setSummaryAm(item.summaryAm);
    setBodyAm(item.bodyAm);
    const targetClass = item.classLevel || 'all';
    const classSubjects = getSubjectsForClass(targetClass);
    const resolvedSubject =
      item.subject && classSubjects.some((s) => s.key === item.subject)
        ? item.subject
        : classSubjects[0]?.key || 'doctrine';
    setClassLevel(targetClass);
    setSubject(resolvedSubject);
    setCategory(item.category);
    setLessonOrder(item.lessonOrder && item.lessonOrder >= 1 ? item.lessonOrder : 1);
    setStatus(item.status === 'draft' ? 'draft' : 'published');
    setLinkedExamId(item.linkedExamId || '');
    setAuthorName(item.authorName);
    setMinutes(item.readingMinutes);
    setPublishedDate(item.publishedDate);
    setAudioUrl(item.audioUrl || '');
    setVideoUrl(item.videoUrl || '');
    setFeatured(item.featured);
    setShowAdvancedFields(
      Boolean(item.linkedExamId || item.audioUrl || item.videoUrl)
    );
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanBody = bodyAm.trim();
      const derivedSummary = summaryAm.trim() || cleanBody.slice(0, 160);
      const cleanAuthor = authorName.trim() || user.displayName || 'የትምህርት ክፍል';
      const cleanDate = publishedDate.trim() || '2019 ዓ.ም.';
      const payload = {
        titleAm,
        titleEn: titleAm,
        summaryAm: derivedSummary,
        summaryEn: derivedSummary,
        bodyAm: cleanBody,
        bodyEn: cleanBody,
        category,
        classLevel,
        subject,
        lessonOrder,
        status,
        linkedDocumentId: '',
        linkedExamId,
        authorName: cleanAuthor,
        readingMinutes: minutes,
        publishedDate: cleanDate,
        featured,
        audioUrl: audioUrl.trim(),
        videoUrl: videoUrl.trim(),
      };
      if (editingId) {
        await updateTeaching(editingId, payload);
      } else {
        await createTeaching(user.uid, payload);
      }

      setFormOpen(false);
      onNotice(
        status === 'draft'
          ? 'ትምህርቱ እንደ ረቂቅ (Draft) ተቀምጧል፤ እስኪታተም ድረስ ለተማሪዎች አይታይም።'
          : 'ትምህርቱ በትክክል ተቀምጧል፤ በሞባይል አፑ እና በድረ-ገጹ ላይ በየክፍሉ እየታየ ነው።'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ትምህርቱን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteTeaching(id);
      setConfirmDeleteId(null);
      if (previewTeaching?.id === id) setPreviewTeaching(null);
      onNotice('ትምህርቱ ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ትምህርቱን ማጥፋት አልተቻለም።');
    }
  };

  const previewExam = previewTeaching?.linkedExamId
    ? examById.get(previewTeaching.linkedExamId)
    : undefined;

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3.5">
        <div>
          <h2 className="text-xl font-bold text-[#0B53A6]">መንፈሳዊ ትምህርቶች</h2>
          <p className="text-xs text-[#5C4E3D] mt-0.5 tabular-nums">
            ጠቅላላ {scopedTeachingsInput.length} ትምህርቶች · {courseGroups.length} ኮርሶች
            {hasActiveFilter ? ` · የተገኙ ${filteredTeachings.length}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNew()}
          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>አዲስ ትምህርት በጽሑፍ አስገባ</span>
        </button>
      </div>

      {/* Admin Class Subject Manager (hidden for assigned teachers so school-wide curriculum stays Admin-only) */}
      {!hideCurriculumEditor && !isClassRestricted && (
        <AdminClassCurriculumCard
          user={user}
          initialClass={filterClass === 'all' ? 'kedamay' : filterClass}
          defaultExpanded
          teachers={teachers}
          teacherAccounts={teacherAccounts}
          onNotice={onNotice}
          onError={onError}
        />
      )}

      {/* Filter & Organization Toolbar */}
      <div className="space-y-2.5 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3">
        {/* Row 1: Class Filter Tabs + View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(!isClassRestricted || (allowedClasses && allowedClasses.length > 1)) && (
              <button
                type="button"
                onClick={() => setFilterClass('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  filterClass === 'all'
                    ? 'bg-[#0B53A6] text-white'
                    : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                }`}
              >
                {isClassRestricted
                  ? `የተመደቡ ክፍሎች (${scopedTeachingsInput.length})`
                  : `ሁሉም ክፍሎች (${scopedTeachingsInput.length})`}
              </button>
            )}
            {visibleCurricula.map((cls) => {
              const count = classCounts[cls.key] || 0;
              const isActive = filterClass === cls.key;
              const isEmpty = count === 0;
              return (
                <button
                  key={cls.key}
                  type="button"
                  onClick={() => setFilterClass(cls.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    isActive
                      ? 'bg-[#0B53A6] text-white'
                      : isEmpty
                      ? 'bg-[#FDF2F2] border border-[#8B1E1E]/40 text-[#8B1E1E] hover:bg-red-100/70'
                      : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                  }`}
                >
                  {cls.labelAm} ({count})
                </button>
              );
            })}
          </div>

          {/* Segmented View Toggle: Course Folders vs Compact Table */}
          <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4EFE4] border border-[#DFCFAF] rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                viewMode === 'grouped'
                  ? 'bg-[#FFFDF7] text-[#143A6B] shadow-2xs'
                  : 'text-[#5C4E3D] hover:text-[#1F1915]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>በኮርስ</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#FFFDF7] text-[#143A6B] shadow-2xs'
                  : 'text-[#5C4E3D] hover:text-[#1F1915]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>ሰንጠረዥ</span>
            </button>
          </div>
        </div>

        {/* Row 2: Search + Subject Course Dropdown + Status + Expand/Collapse */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="በርዕስ፣ በኮርስ ወይም በጸሐፊ ይፈልጉ..."
              className="w-full h-9 pl-9 pr-8 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] focus:border-[#0B53A6] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ፍለጋን አጥፋ"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7D6C57] hover:text-[#8B1E1E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="በኮርስ / የትምህርት ዓይነት አጣራ"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value as 'all' | AnnualSubjectKey)}
            className="h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md max-w-[240px]"
          >
            <option value="all">ሁሉም የትምህርት ዓይነቶች</option>
            {availableSubjectsForFilter.map((subj) => (
              <option key={subj.key} value={subj.key}>
                {subj.labelAm}
              </option>
            ))}
          </select>

          <select
            aria-label="በሁኔታ አጣራ"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as StatusFilter)}
            className="h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md"
          >
            <option value="all">ሁሉም ሁኔታ</option>
            <option value="published">የታተሙ</option>
            <option value="draft">ረቂቅ (Draft)</option>
          </select>

          {viewMode === 'grouped' && courseGroups.length > 1 && (
            <button
              type="button"
              onClick={toggleAllGroups}
              className="h-9 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {allGroupsExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>ሁሉንም ዝጋ</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>ሁሉንም ክፈት</span>
                </>
              )}
            </button>
          )}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#8B1E1E] rounded-md hover:bg-[#FDF2F2] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>አጽዳ</span>
            </button>
          )}
        </div>
      </div>

      {/* Add/Edit Teaching Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DFCFAF]">
            <h3 className="text-base font-bold text-[#8B1E1E]">
              {editingId ? 'ትምህርቱን አስተካክል' : 'አዲስ ትምህርት በጽሑፍ አስገባ'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="ቅጹን ዝጋ"
              className="p-1 text-[#5C4E3D] hover:text-[#8B1E1E] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                1. የተማሪዎች ክፍል *
              </label>
              <select
                value={classLevel === 'all' ? 'all' : normalizeClassLevel(classLevel)}
                onChange={(e) => {
                  const nextClass = e.target.value as ExamClassLevel;
                  setClassLevel(nextClass);
                  const nextSubjects = getSubjectsForClass(nextClass);
                  if (!nextSubjects.some((s) => s.key === subject)) {
                    const fallbackSubj = nextSubjects[0]?.key || 'doctrine';
                    setSubject(fallbackSubj);
                    setCategory(subjectToTeachingCategory(fallbackSubj));
                    if (!editingId) {
                      setLessonOrder(computeNextLessonOrder(nextClass, fallbackSubj));
                    }
                  } else if (!editingId) {
                    setLessonOrder(computeNextLessonOrder(nextClass, subject));
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
              >
                {visibleCurricula.map((cls) => (
                  <option key={cls.key} value={cls.key}>
                    {cls.labelAm}
                  </option>
                ))}
                {!isClassRestricted && <option value="all">{CLASS_LEVEL_LABELS.all}</option>}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                2. የትምህርቱ ዓይነት (ኮርስ) *
              </label>
              <select
                value={subject}
                onChange={(e) => {
                  const nextSubj = e.target.value as AnnualSubjectKey;
                  setSubject(nextSubj);
                  setCategory(subjectToTeachingCategory(nextSubj));
                  if (!editingId) {
                    setLessonOrder(computeNextLessonOrder(classLevel, nextSubj));
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
              >
                {getSubjectsForClass(classLevel).length === 0 ? (
                  <>
                    <option value={subject}>
                      {getSubjectLabel(subject)} (ለዚህ ክፍል ገና ትምህርት አልተመደበም)
                    </option>
                  </>
                ) : (
                  <>
                    {getSubjectsForClass(classLevel).map((subj) => (
                      <option key={subj.key} value={subj.key}>
                        {subj.labelAm}
                      </option>
                    ))}
                    {!getSubjectsForClass(classLevel).some((s) => s.key === subject) && (
                      <option value={subject}>{getSubjectLabel(subject)}</option>
                    )}
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                3. የትምህርቱ ርዕስ *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                placeholder="ለምሳሌ፡ የማቴዎስ 4ኛ ምዕራፍ"
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                ምዕራፍ / ቅደም ተከተል (Order)
              </label>
              <input
                type="number"
                min={1}
                max={999}
                value={lessonOrder}
                onChange={(e) =>
                  setLessonOrder(Math.max(1, Math.min(999, Number(e.target.value) || 1)))
                }
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                ሁኔታ (Status)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TeachingStatus)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              >
                <option value="published">የታተመ (ለተማሪ ይታያል)</option>
                <option value="draft">ረቂቅ / Draft (ለተማሪ አይታይም)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
              4. ሙሉ የትምህርት ጽሑፍ *
            </label>
            <textarea
              rows={6}
              required
              minLength={10}
              maxLength={12000}
              placeholder="ሙሉውን ትምህርት በጽሑፍ እዚህ ያስገቡ..."
              value={bodyAm}
              onChange={(e) => setBodyAm(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] leading-relaxed"
            />
          </div>

          {/* Collapsible Optional Fields */}
          <div className="border border-[#DFCFAF] rounded-md bg-[#FBF4E2]/45">
            <button
              type="button"
              onClick={() => setShowAdvancedFields((prev) => !prev)}
              className="w-full px-3.5 py-2 text-xs font-semibold text-[#0B53A6] flex items-center justify-between cursor-pointer hover:bg-[#FBF4E2]/80 rounded-md"
            >
              <span>ተጨማሪ አማራጮች (ማጠቃለያ፣ ጸሐፊ፣ PDF፣ ፈተና፣ ድምጽ/ቪዲዮ)</span>
              {showAdvancedFields ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showAdvancedFields && (
              <div className="p-3.5 pt-2 border-t border-[#DFCFAF] space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    ማጠቃለያ (ባዶ ከተዉት ከጽሑፉ መጀመሪያ ይወሰዳል)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={summaryAm}
                    onChange={(e) => setSummaryAm(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                      ጸሐፊ / መምህር
                    </label>
                    <input
                      type="text"
                      minLength={2}
                      maxLength={100}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3E31] mb-1">ቀን</label>
                    <input
                      type="text"
                      minLength={4}
                      maxLength={32}
                      value={publishedDate}
                      onChange={(e) => setPublishedDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    ተያያዥ ፈተና (አማራጭ)
                  </label>
                  <select
                    value={linkedExamId}
                    onChange={(e) => setLinkedExamId(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  >
                    <option value="">የተያያዘ ፈተና የለም</option>
                    {exams.map((examItem) => (
                      <option key={examItem.id} value={examItem.id}>
                        {examItem.title} ({CLASS_LEVEL_LABELS[examItem.classLevel || 'all']})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                      የድምጽ ትምህርት አገናኝ (Audio URL)
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="https://.../audio.mp3"
                      value={audioUrl}
                      onChange={(e) => setAudioUrl(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                      የቪዲዮ ትምህርት አገናኝ (YouTube / MP4)
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="https://youtube.com/watch?v=..."
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#4A3E31] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="accent-[#0B53A6]"
                  />
                  <span>በዋናው ገጽ ላይ ቅድሚያ ይታይ</span>
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'በማስቀመጥ ላይ...' : t.admin.save}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-sm bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] rounded-md cursor-pointer"
            >
              {t.admin.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {filteredTeachings.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D] space-y-2.5">
          <BookOpen className="w-8 h-8 text-[#0B53A6]/45 mx-auto" />
          <p>
            {teachings.length === 0
              ? 'ገና የገባ ትምህርት የለም። ከላይ «አዲስ ትምህርት በጽሑፍ አስገባ» የሚለውን ተጭነው ይጨምሩ።'
              : 'በዚህ ማጣሪያ ወይም ፍለጋ የገባ ትምህርት የለም።'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
            >
              ሁሉንም ትምህርቶች አሳይ
            </button>
          )}
        </div>
      ) : viewMode === 'grouped' ? (
        /* GROUPED BY COURSE (CLASS + SUBJECT ACCORDIONS) — COMPACT EVEN WITH 100+ LESSONS */
        <div className="space-y-2.5">
          {courseGroups.map((group) => {
            const isExpanded = Boolean(expandedGroups[group.key]);
            return (
              <div
                key={group.key}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden"
              >
                {/* Course Group Accordion Header */}
                <div className="px-3.5 py-2.5 bg-[#FBF4E2]/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={isExpanded}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#143A6B] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#5C4E3D] shrink-0" />
                    )}
                    <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-xs font-bold text-[#8B1E1E] whitespace-nowrap">
                        {group.classLabel}
                      </span>
                      <span aria-hidden="true" className="text-[#C4B28E]">
                        ·
                      </span>
                      <span className="text-sm font-bold text-[#143A6B] group-hover:underline truncate">
                        {group.subjectLabel}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs font-mono text-[#5C4E3D] tabular-nums whitespace-nowrap">
                      {group.items.length} ትምህርት
                      {group.draftCount > 0 ? ` (${group.draftCount} ረቂቅ)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => openNew(group.classKey, group.subjectKey)}
                      title={`በ${group.subjectLabel} ላይ አዲስ ምዕራፍ ጨምር`}
                      className="px-2.5 py-1 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#0B53A6] hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">ምዕራፍ ጨምር</span>
                    </button>
                  </div>
                </div>

                {/* Chapters Inside Course Group */}
                {isExpanded && (
                  <div className="border-t border-[#DFCFAF] divide-y divide-[#DFCFAF]/75">
                    {group.items.map((item) => {
                      const linkedExam = item.linkedExamId
                        ? examById.get(item.linkedExamId)
                        : undefined;
                      return (
                        <div
                          key={item.id}
                          className="px-3.5 py-2.5 sm:px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 hover:bg-[#FBF4E2]/35 transition-colors"
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-3">
                            <span className="font-mono text-xs font-bold text-[#0B53A6] tabular-nums w-16 shrink-0">
                              {item.lessonOrder ? `ምዕራፍ ${item.lessonOrder}` : '—'}
                            </span>
                            <div className="min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => setPreviewTeaching(item)}
                                className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] truncate block max-w-full cursor-pointer"
                                title={item.titleAm}
                              >
                                {item.titleAm}
                              </button>
                              <p className="text-[11px] text-[#6B5A45] flex flex-wrap items-center gap-x-1.5 mt-0.5 tabular-nums">
                                <span>{item.authorName}</span>
                                <span aria-hidden="true">·</span>
                                <span>{item.publishedDate}</span>
                                {item.status === 'draft' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-bold text-[#8B1E1E]">ረቂቅ (Draft)</span>
                                  </>
                                )}
                                {linkedExam && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-0.5 font-medium text-[#8B1E1E]">
                                      <GraduationCap className="w-3 h-3" />
                                      <span>ፈተና</span>
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs text-[#8B1E1E]">ይጥፋ?</span>
                              <button
                                type="button"
                                onClick={() => handleDelete(item.id)}
                                className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                              >
                                {t.admin.confirmYes}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                              >
                                {t.admin.cancel}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewTeaching(item)}
                                title="አንብብ"
                                className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#0B53A6]" />
                                <span className="hidden md:inline">አንብብ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                title={t.admin.edit}
                                className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">{t.admin.edit}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title={t.admin.delete}
                                className="px-2 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* COMPACT PAGINATED TABLE VIEW */
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#5C4E3D]">
                  <th className="py-2.5 pl-4 pr-2 w-12">#</th>
                  <th className="py-2.5 px-2 w-20">ምዕራፍ</th>
                  <th className="py-2.5 px-3">የትምህርቱ ርዕስ</th>
                  <th className="py-2.5 px-3 w-48">ክፍል እና ኮርስ</th>
                  <th className="py-2.5 px-3 w-24">ሁኔታ</th>
                  <th className="py-2.5 pl-3 pr-4 w-44 text-right">እርምጃ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFCFAF]/80">
                {pagedTeachings.map((item, idx) => {
                  const rowNum = tableStartIndex + idx + 1;
                  const clsLabel =
                    CLASS_LEVEL_LABELS[
                      item.classLevel && item.classLevel !== 'all'
                        ? normalizeClassLevel(item.classLevel)
                        : 'all'
                    ];
                  const subjLabel = item.subject
                    ? getSubjectLabel(item.subject)
                    : t.teachings[item.category];
                  return (
                    <tr key={item.id} className="hover:bg-[#FBF4E2]/40 transition-colors">
                      <td className="py-2.5 pl-4 pr-2 text-xs font-mono text-[#7D6C57] tabular-nums align-top">
                        {rowNum}
                      </td>
                      <td className="py-2.5 px-2 text-xs font-mono font-bold text-[#0B53A6] tabular-nums whitespace-nowrap align-top">
                        {item.lessonOrder ? `ምዕ. ${item.lessonOrder}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 align-top max-w-sm">
                        <button
                          type="button"
                          onClick={() => setPreviewTeaching(item)}
                          className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] line-clamp-1 cursor-pointer"
                          title={item.titleAm}
                        >
                          {item.titleAm}
                        </button>
                        <p className="text-[11px] text-[#6B5A45] truncate mt-0.5 tabular-nums">
                          {item.authorName} · {item.publishedDate}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <p className="text-xs font-semibold text-[#8B1E1E] whitespace-nowrap">
                          {clsLabel}
                        </p>
                        <p className="text-[11px] text-[#0B53A6] truncate max-w-[180px]">
                          {subjLabel}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-xs whitespace-nowrap align-top">
                        {item.status === 'draft' ? (
                          <span className="font-bold text-[#8B1E1E]">ረቂቅ</span>
                        ) : (
                          <span className="font-semibold text-emerald-800">የታተመ</span>
                        )}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 align-top">
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-xs text-[#8B1E1E]">ይጥፋ?</span>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="px-2 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                            >
                              {t.admin.confirmYes}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                            >
                              {t.admin.cancel}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewTeaching(item)}
                              title="አንብብ"
                              className="px-2 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#0B53A6]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              title={t.admin.edit}
                              className="px-2 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title={t.admin.delete}
                              className="px-2 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact List */}
          <div className="md:hidden divide-y divide-[#DFCFAF]">
            {pagedTeachings.map((item, idx) => {
              const rowNum = tableStartIndex + idx + 1;
              return (
                <div key={item.id} className="p-3.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewTeaching(item)}
                    className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] leading-snug cursor-pointer"
                  >
                    <span className="font-mono text-xs text-[#7D6C57] mr-1.5">{rowNum}.</span>
                    {item.titleAm}
                  </button>
                  <p className="text-[11px] text-[#5C4E3D] tabular-nums">
                    <span className="font-semibold text-[#8B1E1E]">
                      {CLASS_LEVEL_LABELS[item.classLevel || 'all']}
                    </span>{' '}
                    ·{' '}
                    <span className="font-semibold text-[#0B53A6]">
                      {item.subject ? getSubjectLabel(item.subject) : t.teachings[item.category]}
                    </span>
                    {item.lessonOrder ? ` · ምዕራፍ ${item.lessonOrder}` : ''}
                  </p>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-xs text-[#8B1E1E]">{t.admin.confirmDelete}</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                      >
                        {t.admin.confirmYes}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded cursor-pointer"
                      >
                        {t.admin.cancel}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewTeaching(item)}
                        className="px-2.5 py-1 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#0B53A6]" />
                        <span>አንብብ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="px-2.5 py-1 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.admin.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="px-2.5 py-1 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {totalTablePages > 1 && (
            <div className="px-4 py-2.5 bg-[#FBF4E2]/70 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D] tabular-nums">
              <span>
                ከ {tableStartIndex + 1}–{Math.min(tableStartIndex + TABLE_PAGE_SIZE, filteredTeachings.length)} (ከ{' '}
                {filteredTeachings.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeTablePage <= 1}
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>ቀዳሚ</span>
                </button>
                <span className="px-2 font-semibold text-[#1F1915]">
                  {safeTablePage} / {totalTablePages}
                </span>
                <button
                  type="button"
                  disabled={safeTablePage >= totalTablePages}
                  onClick={() => setTablePage((p) => Math.min(totalTablePages, p + 1))}
                  className="px-2.5 py-1 bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>ቀጣይ</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Teaching Reader Modal */}
      {previewTeaching && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPreviewTeaching(null)}
        >
          <div
            className="bg-[#FFFDF7] border-2 border-[#C9973E] rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#8B1E1E] tabular-nums">
                  {CLASS_LEVEL_LABELS[previewTeaching.classLevel || 'all']} ·{' '}
                  {previewTeaching.subject
                    ? getSubjectLabel(previewTeaching.subject)
                    : t.teachings[previewTeaching.category]}
                  {previewTeaching.lessonOrder ? ` · ምዕራፍ ${previewTeaching.lessonOrder}` : ''}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-[#0B53A6] leading-snug mt-0.5">
                  {previewTeaching.titleAm}
                </h3>
                <p className="text-xs text-[#5C4E3D] mt-0.5">
                  መምህር፡ {previewTeaching.authorName} · {previewTeaching.publishedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTeaching(null)}
                aria-label="ዝጋ"
                className="p-1 text-[#5C4E3D] hover:text-[#8B1E1E] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto brana-scroll space-y-4">
              {previewTeaching.summaryAm && (
                <div className="bg-[#FBF4E2]/75 border border-[#DFCFAF] rounded-md p-3 text-xs sm:text-sm text-[#3D3329] leading-relaxed">
                  <span className="font-bold text-[#8B1E1E] mr-1">ማጠቃለያ፡</span>
                  {previewTeaching.summaryAm}
                </div>
              )}
              <div className="whitespace-pre-wrap text-sm sm:text-[15px] leading-relaxed text-[#1F1915]">
                {previewTeaching.bodyAm}
              </div>
              {previewExam && (
                <div className="border-t border-[#DFCFAF] pt-3 flex flex-wrap gap-3 text-xs text-[#5C4E3D]">
                  <span className="inline-flex items-center gap-1 text-[#8B1E1E] font-medium">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>ተያያዥ ፈተና፡ {previewExam.title}</span>
                  </span>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-[#FBF4E2]/80 border-t border-[#DFCFAF] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => openEdit(previewTeaching)}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{t.admin.edit}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewTeaching(null)}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] text-[#5C4E3D] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
              >
                ዝጋ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
