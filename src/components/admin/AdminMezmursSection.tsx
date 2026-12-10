import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit3,
  Eye,
  FolderOpen,
  LayoutList,
  Music,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import {
  getMezmurCategoryLabel,
  getMezmurFilterToken,
  loadSavedCustomMezmurCategories,
  PRIMARY_MEZMUR_CATEGORIES,
  saveCustomMezmurCategory,
} from '../../data/mezmurCategories';
import { UI_COPY } from '../../data/translations';
import { createMezmur, deleteMezmur, updateMezmur } from '../../services/firestoreService';
import { Language, Mezmur, MezmurCategory } from '../../types';
import { MediaEmbedPlayer } from '../MediaEmbedPlayer';

interface AdminMezmursSectionProps {
  lang: Language;
  user: User;
  mezmurs: Mezmur[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

type ViewMode = 'grouped' | 'table';
const TABLE_PAGE_SIZE = 15;

interface MezmurGroup {
  token: string;
  label: string;
  items: Mezmur[];
}

export function AdminMezmursSection({
  lang,
  user,
  mezmurs,
  onNotice,
  onError,
}: AdminMezmursSectionProps) {
  const t = UI_COPY[lang];
  const [filterToken, setFilterToken] = useState<'all' | string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [tablePage, setTablePage] = useState(1);

  const [savedCustomCategories, setSavedCustomCategories] = useState<string[]>(() =>
    loadSavedCustomMezmurCategories()
  );
  const [addingCustomCat, setAddingCustomCat] = useState(false);
  const [newCustomCatInput, setNewCustomCatInput] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [showAdvancedFields, setShowAdvancedFields] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedToken, setSelectedToken] = useState<string>('amlak');
  const [titleAm, setTitleAm] = useState('');
  const [seasonAm, setSeasonAm] = useState('');
  const [lyricsAm, setLyricsAm] = useState('');
  const [composerAm, setComposerAm] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewMezmur, setPreviewMezmur] = useState<Mezmur | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Merge custom categories from Firestore items + localStorage
  const allCustomCategoryLabels = useMemo(() => {
    const set = new Set<string>(savedCustomCategories);
    for (const item of mezmurs) {
      if (item.category === 'custom' && item.customCategoryAm?.trim()) {
        set.add(item.customCategoryAm.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'am'));
  }, [mezmurs, savedCustomCategories]);

  // All selectable category options (13 built-in + any custom categories)
  const allCategoryOptions = useMemo(() => {
    const base = PRIMARY_MEZMUR_CATEGORIES.map((c) => ({
      token: c.key as string,
      labelAm: c.labelAm,
    }));
    const custom = allCustomCategoryLabels.map((label) => ({
      token: `custom::${label}`,
      labelAm: label,
    }));
    return [...base, ...custom];
  }, [allCustomCategoryLabels]);

  const tokenCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of mezmurs) {
      const token = getMezmurFilterToken(item);
      map.set(token, (map.get(token) || 0) + 1);
    }
    return map;
  }, [mezmurs]);

  const populatedCategories = useMemo(() => {
    return allCategoryOptions.filter((opt) => (tokenCounts.get(opt.token) || 0) > 0);
  }, [allCategoryOptions, tokenCounts]);

  const filteredMezmurs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mezmurs.filter((item) => {
      const token = getMezmurFilterToken(item);
      if (filterToken !== 'all' && token !== filterToken) return false;
      if (!q) return true;
      const catLabel = getMezmurCategoryLabel(item, lang).toLowerCase();
      return (
        item.titleAm.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.lyricsAm.toLowerCase().includes(q) ||
        item.seasonAm.toLowerCase().includes(q) ||
        item.composerAm.toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [mezmurs, filterToken, searchQuery, lang]);

  const groupedMezmurs = useMemo<MezmurGroup[]>(() => {
    const map = new Map<string, MezmurGroup>();
    const orderIndex = new Map<string, number>();
    allCategoryOptions.forEach((opt, idx) => orderIndex.set(opt.token, idx));

    for (const item of filteredMezmurs) {
      const token = getMezmurFilterToken(item);
      const label = getMezmurCategoryLabel(item, lang);
      let grp = map.get(token);
      if (!grp) {
        grp = { token, label, items: [] };
        map.set(token, grp);
      }
      grp.items.push(item);
    }

    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      const idxA = orderIndex.get(a.token) ?? 999;
      const idxB = orderIndex.get(b.token) ?? 999;
      if (idxA !== idxB) return idxA - idxB;
      return a.label.localeCompare(b.label, 'am');
    });
    return groups;
  }, [filteredMezmurs, allCategoryOptions, lang]);

  // Auto-expand neatly when <= 2 categories or searching; otherwise keep only first expanded
  useEffect(() => {
    if (groupedMezmurs.length === 0) return;
    setExpandedGroups((prev) => {
      const next: Record<string, boolean> = {};
      const autoExpandAll = searchQuery.trim().length > 0 || groupedMezmurs.length <= 2;
      groupedMezmurs.forEach((g, idx) => {
        if (autoExpandAll) {
          next[g.token] = true;
        } else if (g.token in prev) {
          next[g.token] = prev[g.token];
        } else {
          next[g.token] = idx === 0;
        }
      });
      return next;
    });
  }, [groupedMezmurs, searchQuery]);

  useEffect(() => {
    setTablePage(1);
  }, [filterToken, searchQuery, viewMode]);

  const allExpanded =
    groupedMezmurs.length > 0 && groupedMezmurs.every((g) => Boolean(expandedGroups[g.token]));

  const toggleAllGroups = () => {
    const target = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const g of groupedMezmurs) {
      next[g.token] = target;
    }
    setExpandedGroups(next);
  };

  const totalTablePages = Math.max(1, Math.ceil(filteredMezmurs.length / TABLE_PAGE_SIZE));
  const safeTablePage = Math.min(tablePage, totalTablePages);
  const tableStartIndex = (safeTablePage - 1) * TABLE_PAGE_SIZE;
  const pagedMezmurs = useMemo(
    () => filteredMezmurs.slice(tableStartIndex, tableStartIndex + TABLE_PAGE_SIZE),
    [filteredMezmurs, tableStartIndex]
  );

  const hasActiveFilter = filterToken !== 'all' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setFilterToken('all');
    setSearchQuery('');
  };

  const labelForToken = (token: string) => {
    if (token.startsWith('custom::')) return token.slice('custom::'.length);
    return allCategoryOptions.find((o) => o.token === token)?.labelAm || token;
  };

  const openNew = (presetToken?: string) => {
    const initialToken =
      presetToken || (filterToken !== 'all' ? filterToken : 'amlak');
    setEditingId(null);
    setTitleAm('');
    setSelectedToken(initialToken);
    setSeasonAm(labelForToken(initialToken));
    setLyricsAm('');
    setComposerAm('የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን');
    setAudioUrl('');
    setVideoUrl('');
    setAddingCustomCat(false);
    setNewCustomCatInput('');
    setShowAdvancedFields(false);
    setFormOpen(true);
  };

  const openEdit = (item: Mezmur) => {
    setPreviewMezmur(null);
    setEditingId(item.id);
    setTitleAm(item.titleAm);
    setSeasonAm(item.seasonAm);
    setSelectedToken(getMezmurFilterToken(item));
    setLyricsAm(item.lyricsAm);
    setComposerAm(item.composerAm);
    setAudioUrl(item.audioUrl || '');
    setVideoUrl(item.videoUrl || '');
    setAddingCustomCat(false);
    setNewCustomCatInput('');
    setShowAdvancedFields(Boolean(item.audioUrl || item.videoUrl));
    setFormOpen(true);
  };

  const handleAddCustomCategory = () => {
    const clean = newCustomCatInput.trim();
    if (clean.length < 2) {
      onError('የምድቡ ስም ቢያንስ 2 ፊደላት መሆን አለበት።');
      return;
    }
    const updated = saveCustomMezmurCategory(clean);
    setSavedCustomCategories(updated);
    const token = `custom::${clean}`;
    setSelectedToken(token);
    if (!editingId) {
      setSeasonAm(clean);
    }
    setNewCustomCatInput('');
    setAddingCustomCat(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isCustom = selectedToken.startsWith('custom::');
      const resolvedCategory: MezmurCategory = isCustom
        ? 'custom'
        : (selectedToken as MezmurCategory);
      const customCategoryAm = isCustom ? selectedToken.slice('custom::'.length) : '';
      const defaultSeason = labelForToken(selectedToken);
      const cleanSeason = seasonAm.trim() || defaultSeason;
      const cleanComposer = composerAm.trim() || 'የደብረ ታቦር ቅዱስ ሚካኤል መዘምራን';

      const payload = {
        titleAm,
        titleEn: titleAm,
        seasonAm: cleanSeason,
        seasonEn: cleanSeason,
        category: resolvedCategory,
        customCategoryAm,
        lyricsAm,
        lyricsEn: lyricsAm,
        composerAm: cleanComposer,
        composerEn: cleanComposer,
        audioUrl: audioUrl.trim(),
        videoUrl: videoUrl.trim(),
      };
      if (editingId) {
        await updateMezmur(editingId, payload);
      } else {
        await createMezmur(user.uid, payload);
      }
      setFormOpen(false);
      onNotice('መዝሙሩ በትክክል ተቀምጧል፤ በድረ-ገጹ ላይ በየምድቡ እየታየ ነው።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መዝሙሩን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMezmur(id);
      setConfirmDeleteId(null);
      if (previewMezmur?.id === id) setPreviewMezmur(null);
      onNotice('መዝሙሩ ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መዝሙሩን ማጥፋት አልተቻለም።');
    }
  };

  const handleCopyLyrics = async (item: Mezmur) => {
    try {
      await navigator.clipboard.writeText(`${item.titleAm}\n\n${item.lyricsAm}`);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3.5">
        <div>
          <h2 className="text-xl font-bold text-[#0B53A6]">{t.admin.tabs.mezmurs}</h2>
          <p className="text-xs text-[#5C4E3D] mt-0.5 tabular-nums">
            ጠቅላላ {mezmurs.length} መዝሙራት · {populatedCategories.length} ምድቦች
            {hasActiveFilter ? ` · የተገኙ ${filteredMezmurs.length}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openNew()}
          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>አዲስ መዝሙር በጽሑፍ አስገባ</span>
        </button>
      </div>

      {/* Lightweight Filter & Search Toolbar */}
      <div className="space-y-2.5 bg-[#FBF4E2]/70 border border-[#DFCFAF] rounded-lg p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#7D6C57] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="መዝሙር በርዕስ፣ በግጥም ወይም በምድብ ይፈልጉ..."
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
            aria-label="በምድብ አጣራ"
            value={filterToken}
            onChange={(e) => setFilterToken(e.target.value)}
            className="h-9 px-3 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md max-w-[240px]"
          >
            <option value="all">ሁሉም ምድቦች ({mezmurs.length})</option>
            {allCategoryOptions.map((opt) => (
              <option key={opt.token} value={opt.token}>
                {opt.labelAm} ({tokenCounts.get(opt.token) || 0})
              </option>
            ))}
          </select>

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
              <span>በምድብ</span>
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

          {viewMode === 'grouped' && groupedMezmurs.length > 1 && (
            <button
              type="button"
              onClick={toggleAllGroups}
              className="h-9 px-3 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#143A6B] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {allExpanded ? (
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

        {/* Populated Category Quick Chips (Only non-empty categories so toolbar stays tidy) */}
        {populatedCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => setFilterToken('all')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                filterToken === 'all'
                  ? 'bg-[#0B53A6] text-white'
                  : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
              }`}
            >
              ሁሉም ({mezmurs.length})
            </button>
            {populatedCategories.map((opt) => {
              const count = tokenCounts.get(opt.token) || 0;
              const active = filterToken === opt.token;
              return (
                <button
                  key={opt.token}
                  type="button"
                  onClick={() => setFilterToken(opt.token)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#0B53A6] text-white'
                      : 'bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9]'
                  }`}
                >
                  {opt.labelAm} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Mezmur Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DFCFAF]">
            <h3 className="text-base font-bold text-[#8B1E1E]">
              {editingId ? 'መዝሙሩን አስተካክል' : 'አዲስ መዝሙር በጽሑፍ አስገባ'}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Category Selector + (+) Custom Category Button */}
            <div>
              <label className="block text-xs font-semibold text-[#0B53A6] mb-1">
                1. የመዝሙሩ ክፍል / ምድብ *
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={selectedToken}
                  onChange={(e) => {
                    const nextToken = e.target.value;
                    setSelectedToken(nextToken);
                    if (!editingId) setSeasonAm(labelForToken(nextToken));
                  }}
                  className="flex-1 min-w-0 px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
                >
                  {allCategoryOptions.map((opt) => (
                    <option key={opt.token} value={opt.token}>
                      {opt.labelAm}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setAddingCustomCat((prev) => !prev)}
                  title="ሌላ አዲስ ምድብ ጨምር"
                  className="px-3 py-2 text-xs sm:text-sm font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded-md hover:bg-[#0B53A6] hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">ሌላ</span>
                </button>
              </div>

              {addingCustomCat && (
                <div className="mt-2 p-2.5 bg-[#FBF4E2] border border-[#D4C29E] rounded-md flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newCustomCatInput}
                    onChange={(e) => setNewCustomCatInput(e.target.value)}
                    placeholder="አዲስ ምድብ (ለምሳሌ፡ የሐዋርያት መዝሙሮች)"
                    maxLength={80}
                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs sm:text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded text-[#1F1915]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomCategory}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded hover:bg-[#09458B] cursor-pointer"
                  >
                    ጨምር
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCustomCat(false);
                      setNewCustomCatInput('');
                    }}
                    className="px-2.5 py-1.5 text-xs bg-[#FFFDF7] border border-[#D4C29E] text-[#5C4E3D] rounded cursor-pointer"
                  >
                    ተው
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                2. የመዝሙሩ ርዕስ *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                placeholder="ለምሳሌ፡ ቅዱስ ሚካኤል መልአከ ሰላም"
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#4A3E31] mb-1">
                3. የመዝሙሩ ግጥም (በጽሑፍ) *
              </label>
              <textarea
                rows={6}
                required
                minLength={10}
                maxLength={8000}
                placeholder="የመዝሙሩን ስንኞች በጽሑፍ እዚህ ያስገቡ..."
                value={lyricsAm}
                onChange={(e) => setLyricsAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915] leading-relaxed"
              />
            </div>
          </div>

          {/* Collapsible Optional Fields */}
          <div className="border border-[#DFCFAF] rounded-md bg-[#FBF4E2]/45">
            <button
              type="button"
              onClick={() => setShowAdvancedFields((prev) => !prev)}
              className="w-full px-3.5 py-2 text-xs font-semibold text-[#0B53A6] flex items-center justify-between cursor-pointer hover:bg-[#FBF4E2]/80 rounded-md"
            >
              <span>ተጨማሪ ዝርዝሮች (በዓል/ወቅት፣ መዘምራን፣ ድምጽ/ቪዲዮ አገናኝ)</span>
              {showAdvancedFields ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showAdvancedFields && (
              <div className="p-3.5 pt-2 border-t border-[#DFCFAF] grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">በዓል / ወቅት</label>
                  <input
                    type="text"
                    minLength={2}
                    maxLength={100}
                    value={seasonAm}
                    onChange={(e) => setSeasonAm(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">ደራሲ / መዘምራን</label>
                  <input
                    type="text"
                    minLength={2}
                    maxLength={120}
                    value={composerAm}
                    onChange={(e) => setComposerAm(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የድምጽ መዝሙር / Audio URL (አማራጭ፣ https://...)
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    placeholder="https://.../mezmur.mp3"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                    የቪዲዮ መዝሙር / YouTube URL (አማራጭ፣ https://...)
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
      {filteredMezmurs.length === 0 ? (
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-8 text-center text-sm text-[#5C4E3D] space-y-2.5">
          <Music className="w-8 h-8 text-[#0B53A6]/45 mx-auto" />
          <p>
            {mezmurs.length === 0
              ? 'ገና የገባ መዝሙር የለም። ከላይ «አዲስ መዝሙር በጽሑፍ አስገባ» የሚለውን ተጭነው ይጨምሩ።'
              : 'በዚህ ምድብ ወይም ፍለጋ የተገኘ መዝሙር የለም።'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-1.5 text-xs font-semibold bg-[#FBF4E2] border border-[#D4C29E] text-[#0B53A6] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
            >
              ሁሉንም መዝሙራት አሳይ
            </button>
          )}
        </div>
      ) : viewMode === 'grouped' ? (
        /* LIGHTWEIGHT GROUPED BY CATEGORY VIEW */
        <div className="space-y-2.5">
          {groupedMezmurs.map((group) => {
            const isExpanded = Boolean(expandedGroups[group.token]);
            return (
              <div
                key={group.token}
                className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden"
              >
                <div className="px-3.5 py-2.5 bg-[#FBF4E2]/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((prev) => ({
                        ...prev,
                        [group.token]: !prev[group.token],
                      }))
                    }
                    aria-expanded={isExpanded}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer group"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-[#143A6B] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#5C4E3D] shrink-0" />
                    )}
                    <span className="text-sm font-bold text-[#143A6B] group-hover:underline truncate">
                      {group.label}
                    </span>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs font-mono text-[#5C4E3D] tabular-nums whitespace-nowrap">
                      {group.items.length} መዝሙር
                    </span>
                    <button
                      type="button"
                      onClick={() => openNew(group.token)}
                      title={`በ${group.label} ላይ አዲስ መዝሙር ጨምር`}
                      className="px-2.5 py-1 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#0B53A6] rounded hover:bg-[#0B53A6] hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">ጨምር</span>
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-[#DFCFAF] divide-y divide-[#DFCFAF]/75">
                    {group.items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="px-3.5 py-2 sm:px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 hover:bg-[#FBF4E2]/35 transition-colors"
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-3">
                          <span className="font-mono text-xs font-semibold text-[#8B1E1E]/80 tabular-nums w-7 shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2">
                            <button
                              type="button"
                              onClick={() => setPreviewMezmur(item)}
                              className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] truncate max-w-full cursor-pointer"
                              title={item.titleAm}
                            >
                              {item.titleAm}
                            </button>
                            {item.seasonAm && item.seasonAm !== group.label && (
                              <span className="text-[11px] text-[#6B5A45] truncate">
                                · {item.seasonAm}
                              </span>
                            )}
                            {item.audioUrl && (
                              <Volume2
                                className="w-3.5 h-3.5 text-[#0B53A6] inline shrink-0"
                                aria-label="የድምጽ መዝሙር አለው"
                              />
                            )}
                            {item.videoUrl && (
                              <Video
                                className="w-3.5 h-3.5 text-[#8B1E1E] inline shrink-0"
                                aria-label="የቪዲዮ መዝሙር አለው"
                              />
                            )}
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
                              onClick={() => setPreviewMezmur(item)}
                              title="ግጥሙን አንብብ"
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
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* PAGINATED COMPACT TABLE VIEW */
        <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FBF4E2] border-b border-[#DFCFAF] text-[11px] font-bold text-[#5C4E3D]">
                  <th className="py-2.5 pl-4 pr-2 w-12">#</th>
                  <th className="py-2.5 px-3">የመዝሙሩ ርዕስ</th>
                  <th className="py-2.5 px-3 w-48">ምድብ</th>
                  <th className="py-2.5 px-3 w-40">በዓል / ወቅት</th>
                  <th className="py-2.5 pl-3 pr-4 w-44 text-right">እርምጃ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFCFAF]/80">
                {pagedMezmurs.map((item, idx) => {
                  const rowNum = tableStartIndex + idx + 1;
                  const catLabel = getMezmurCategoryLabel(item, lang);
                  return (
                    <tr key={item.id} className="hover:bg-[#FBF4E2]/40 transition-colors">
                      <td className="py-2.5 pl-4 pr-2 text-xs font-mono text-[#7D6C57] tabular-nums align-middle">
                        {rowNum}
                      </td>
                      <td className="py-2.5 px-3 align-middle max-w-sm">
                        <button
                          type="button"
                          onClick={() => setPreviewMezmur(item)}
                          className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] line-clamp-1 cursor-pointer"
                          title={item.titleAm}
                        >
                          {item.titleAm}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-[#0B53A6] whitespace-nowrap align-middle">
                        {catLabel}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#5C4E3D] truncate max-w-[160px] align-middle">
                        {item.seasonAm}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 align-middle">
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
                              onClick={() => setPreviewMezmur(item)}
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

          <div className="md:hidden divide-y divide-[#DFCFAF]">
            {pagedMezmurs.map((item, idx) => {
              const rowNum = tableStartIndex + idx + 1;
              return (
                <div key={item.id} className="p-3.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMezmur(item)}
                    className="text-left text-sm font-semibold text-[#1F1915] hover:text-[#0B53A6] leading-snug cursor-pointer"
                  >
                    <span className="font-mono text-xs text-[#7D6C57] mr-1.5">{rowNum}.</span>
                    {item.titleAm}
                  </button>
                  <p className="text-[11px] text-[#5C4E3D]">
                    <span className="font-semibold text-[#0B53A6]">
                      {getMezmurCategoryLabel(item, lang)}
                    </span>{' '}
                    · {item.seasonAm}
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
                        onClick={() => setPreviewMezmur(item)}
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
                ከ {tableStartIndex + 1}–{Math.min(tableStartIndex + TABLE_PAGE_SIZE, filteredMezmurs.length)} (ከ{' '}
                {filteredMezmurs.length})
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

      {/* Quick Lyrics Reader Modal */}
      {previewMezmur && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setPreviewMezmur(null)}
        >
          <div
            className="bg-[#FFFDF7] border-2 border-[#C9973E] rounded-xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#FBF4E2] border-b border-[#DFCFAF] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#8B1E1E]">
                  {getMezmurCategoryLabel(previewMezmur, lang)}
                  {previewMezmur.seasonAm ? ` · ${previewMezmur.seasonAm}` : ''}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-[#0B53A6] leading-snug mt-0.5">
                  {previewMezmur.titleAm}
                </h3>
                <p className="text-xs text-[#5C4E3D] mt-0.5">{previewMezmur.composerAm}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMezmur(null)}
                aria-label="ዝጋ"
                className="p-1 text-[#5C4E3D] hover:text-[#8B1E1E] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto brana-scroll space-y-4">
              <div className="whitespace-pre-wrap text-sm sm:text-[15px] leading-relaxed text-[#1F1915]">
                {previewMezmur.lyricsAm}
              </div>
              {(previewMezmur.audioUrl || previewMezmur.videoUrl) && (
                <MediaEmbedPlayer
                  audioUrl={previewMezmur.audioUrl}
                  videoUrl={previewMezmur.videoUrl}
                  title={previewMezmur.titleAm}
                />
              )}
            </div>

            <div className="px-5 py-3 bg-[#FBF4E2]/80 border-t border-[#DFCFAF] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleCopyLyrics(previewMezmur)}
                className="px-3 py-1.5 text-xs font-semibold bg-[#FFFDF7] border border-[#D4C29E] text-[#1F1915] rounded-md hover:bg-[#F3E7C9] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === previewMezmur.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{t.mezmurs.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.mezmurs.copyLyrics}</span>
                  </>
                )}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(previewMezmur)}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{t.admin.edit}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMezmur(null)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#FFFDF7] border border-[#D4C29E] text-[#5C4E3D] rounded-md hover:bg-[#F3E7C9] cursor-pointer"
                >
                  ዝጋ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
