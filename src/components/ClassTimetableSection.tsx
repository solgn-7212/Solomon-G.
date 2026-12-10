import React, { useMemo, useState } from 'react';
import {
  Clock,
  Edit3,
  MapPin,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  CLASS_LEVEL_LABELS,
  OFFICIAL_CLASS_CURRICULA,
} from '../data/educationCurriculum';
import {
  createClassTimetableEntry,
  deleteClassTimetableEntry,
  updateClassTimetableEntry,
} from '../services/firestoreService';
import {
  ClassLevelKey,
  ClassTimetableEntry,
  TimetableDayType,
} from '../types';
import { formatFirestoreUserError } from '../utils/validation';

interface ClassTimetableSectionProps {
  entries: ClassTimetableEntry[];
  canEdit?: boolean;
  authorUid?: string;
  authorName?: string;
  defaultClassLevel?: ClassLevelKey;
  allowedClasses?: ClassLevelKey[];
  compact?: boolean;
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
}

const DAY_TYPE_GROUPS: Array<{
  key: TimetableDayType;
  labelAm: string;
  subtitleAm: string;
}> = [
  {
    key: 'saturday',
    labelAm: 'ቅዳሜ · መደበኛ ትምህርት',
    subtitleAm: 'ለመደበኛ ቅዳሜና እሑድ ተማሪዎች',
  },
  {
    key: 'sunday',
    labelAm: 'እሑድ · መደበኛ ትምህርት',
    subtitleAm: 'ለመደበኛ ቅዳሜና እሑድ ተማሪዎች',
  },
  {
    key: 'distance_sunday',
    labelAm: 'የርቀት መርሐ ግብር · Coming Soon (በቅርቡ ይጀመራል)',
    subtitleAm: 'በ15 ቀን እሑድ የሚሰጠው የርቀት ትምህርት በቅርቡ ይጀመራል',
  },
];

export function ClassTimetableSection({
  entries,
  canEdit = false,
  authorUid = '',
  authorName = 'መምህር',
  defaultClassLevel = 'kedamay',
  allowedClasses,
  compact = false,
  onNotice,
  onError,
}: ClassTimetableSectionProps) {
  const classOptions = useMemo(() => {
    if (!allowedClasses || allowedClasses.length === 0) {
      return OFFICIAL_CLASS_CURRICULA;
    }
    const filtered = OFFICIAL_CLASS_CURRICULA.filter((c) => allowedClasses.includes(c.key));
    return filtered.length > 0 ? filtered : OFFICIAL_CLASS_CURRICULA;
  }, [allowedClasses]);

  const [selectedClass, setSelectedClass] = useState<ClassLevelKey>(
    classOptions.some((c) => c.key === defaultClassLevel)
      ? defaultClassLevel
      : classOptions[0].key
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dayType, setDayType] = useState<TimetableDayType>('saturday');
  const [startTime, setStartTime] = useState('11:00');
  const [endTime, setEndTime] = useState('12:30');
  const [subjectLabel, setSubjectLabel] = useState('');
  const [teacherName, setTeacherName] = useState(authorName || '');
  const [roomLabel, setRoomLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const classEntries = useMemo(() => {
    return entries
      .filter((e) => e.classLevel === selectedClass)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [entries, selectedClass]);

  const openCreateForm = (presetDay: TimetableDayType = 'saturday') => {
    setEditingId(null);
    setDayType(presetDay);
    setStartTime('11:00');
    setEndTime('12:30');
    setSubjectLabel('');
    setTeacherName(authorName || '');
    setRoomLabel('');
    setNotes('');
    setLocalError(null);
    setFormOpen(true);
  };

  const openEditForm = (entry: ClassTimetableEntry) => {
    setEditingId(entry.id);
    setSelectedClass(entry.classLevel);
    setDayType(entry.dayType);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setSubjectLabel(entry.subjectLabel);
    setTeacherName(entry.teacherName || '');
    setRoomLabel(entry.roomLabel || '');
    setNotes(entry.notes || '');
    setLocalError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !authorUid) return;
    setLocalError(null);
    setSaving(true);
    try {
      const payload = {
        classLevel: selectedClass,
        dayType,
        startTime,
        endTime,
        subjectLabel,
        teacherName,
        roomLabel,
        notes,
      };
      if (editingId) {
        await updateClassTimetableEntry(editingId, payload);
        onNotice?.('የክፍለ-ጊዜ መርሐ ግብሩ ተዘምኗል።');
      } else {
        await createClassTimetableEntry(authorUid, authorName, payload);
        onNotice?.('አዲስ የክፍለ-ጊዜ ሰዓት ወደ ሰንጠረዡ ተጨምሯል።');
      }
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      const msg = formatFirestoreUserError(err, 'የሰዓት ሰንጠረዡን ማስቀመጥ አልተቻለም።');
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await deleteClassTimetableEntry(id);
      setConfirmDeleteId(null);
      onNotice?.('የክፍለ-ጊዜው ሰዓት ተሰርዟል።');
    } catch (err) {
      const msg = formatFirestoreUserError(err, 'የክፍለ-ጊዜውን ሰዓት መሰረዝ አልተቻለም።');
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Class Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className={`${compact ? 'text-base' : 'text-lg'} font-bold text-[#143A6B]`}>
            ሳምንታዊ የየክፍሉ የትምህርት ሰዓት ሰንጠረዥ
          </h3>
          <p className="text-xs text-[#5C4E3D] mt-0.5">
            ቅዳሜ እና እሑድ መደበኛ ትምህርት (የርቀት መርሐ ግብር፡ Coming Soon / በቅርቡ)።
          </p>
        </div>
        {canEdit && authorUid && (
          <button
            type="button"
            onClick={() => openCreateForm('saturday')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#8B1E1E] text-white rounded-lg hover:bg-[#731818] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>አዲስ ክፍለ-ጊዜ ጨምር</span>
          </button>
        )}
      </div>

      {/* Single-Class Tabs (No mixed all-class table) */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl">
        {classOptions.map((cls) => {
          const active = selectedClass === cls.key;
          const count = entries.filter((e) => e.classLevel === cls.key).length;
          return (
            <button
              key={cls.key}
              type="button"
              onClick={() => setSelectedClass(cls.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#143A6B] text-white'
                  : 'text-[#3D3329] hover:bg-white'
              }`}
            >
              {cls.code} · {cls.labelAm} ({count})
            </button>
          );
        })}
      </div>

      {/* Add / Edit Timetable Entry Form */}
      {canEdit && formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FAF7F0] border border-[#143A6B]/30 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#143A6B]">
              {editingId ? 'ክፍለ-ጊዜ አስተካክል' : `ለ${CLASS_LEVEL_LABELS[selectedClass]} አዲስ ክፍለ-ጊዜ ጨምር`}
            </h4>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs text-[#5C4E3D] hover:text-[#1F1915] cursor-pointer"
            >
              ዝጋ
            </button>
          </div>

          {localError && (
            <div className="p-2.5 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 text-[#8B1E1E] rounded-lg">
              {localError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">ቀን *</label>
              <select
                value={dayType}
                onChange={(e) => setDayType(e.target.value as TimetableDayType)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
              >
                <option value="saturday">ቅዳሜ (መደበኛ)</option>
                <option value="sunday">እሑድ (መደበኛ)</option>
                <option value="distance_sunday" disabled={!editingId && dayType !== 'distance_sunday'}>
                  የርቀት እሑድ — Coming Soon (በቅርቡ ይጀመራል)
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">መጀመሪያ ሰዓት *</label>
              <input
                type="text"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="11:00"
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">መጨረሻ ሰዓት *</label>
              <input
                type="text"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="12:30"
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">የትምህርት ዓይነት *</label>
              <input
                type="text"
                required
                value={subjectLabel}
                onChange={(e) => setSubjectLabel(e.target.value)}
                placeholder="ለምሳሌ፡ ትምህርተ ሃይማኖት"
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">የመምህሩ ስም</label>
              <input
                type="text"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="መ/ር ..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#3D3329] mb-1">መማሪያ ክፍል / አዳራሽ</label>
              <input
                type="text"
                value={roomLabel}
                onChange={(e) => setRoomLabel(e.target.value)}
                placeholder="ለምሳሌ፡ አዳራሽ 1 / ቅጽረ ቤተክርስቲያን"
                className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D3329] mb-1">ማስታወሻ (አማራጭ)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ተማሪዎች ይዘውት መምጣት ያለባቸው መጽሐፍ ወይም ዝግጅት..."
              className="w-full px-3 py-2 text-xs bg-white border border-[#D4C29E] rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#DFCFAF] rounded-lg text-[#52473A] cursor-pointer"
            >
              ተወው
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'በማስቀመጥ ላይ...' : editingId ? 'ለውጡን አስቀምጥ' : 'ሰዓቱን መዝግብ'}
            </button>
          </div>
        </form>
      )}

      {/* Day Groups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {DAY_TYPE_GROUPS.map((group) => {
          const dayItems = classEntries.filter((e) => e.dayType === group.key);
          return (
            <div
              key={group.key}
              className="bg-white border border-[#DFCFAF] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 bg-[#FAF7F0] border-b border-[#DFCFAF] flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-[#143A6B]">{group.labelAm}</h4>
                  <p className="text-[11px] text-[#5C4E3D]">{group.subtitleAm}</p>
                </div>
                {canEdit && authorUid && (
                  <button
                    type="button"
                    onClick={() => openCreateForm(group.key)}
                    title="በዚህ ቀን ክፍለ-ጊዜ ጨምር"
                    className="p-1.5 rounded-lg bg-white border border-[#DFCFAF] text-[#8B1E1E] hover:bg-[#FDF2F2] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {dayItems.length === 0 ? (
                <div className="p-5 text-center text-xs text-[#706252] my-auto">
                  ለ{group.labelAm} ገና የተመዘገበ ክፍለ-ጊዜ የለም።
                </div>
              ) : (
                <div className="divide-y divide-[#DFCFAF]">
                  {dayItems.map((item) => (
                    <div key={item.id} className="p-3.5 space-y-1.5 hover:bg-[#FAF7F0]/50">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#8B1E1E] tabular-nums">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {item.startTime} – {item.endTime}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-[#1F1915]">{item.subjectLabel}</p>
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              title="አስተካክል"
                              className="p-1.5 text-[#143A6B] hover:bg-[#FAF7F0] rounded cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === item.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDelete(item.id)}
                                  className="px-2 py-0.5 text-[11px] font-semibold bg-[#8B1E1E] text-white rounded cursor-pointer"
                                >
                                  አረጋግጥ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 text-[11px] text-[#5C4E3D] cursor-pointer"
                                >
                                  ተወው
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title="ሰርዝ"
                                className="p-1.5 text-[#706252] hover:text-[#8B1E1E] rounded cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C4E3D]">
                        {item.teacherName && (
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-[#143A6B]" />
                            <span>{item.teacherName}</span>
                          </span>
                        )}
                        {item.roomLabel && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#8B1E1E]" />
                            <span>{item.roomLabel}</span>
                          </span>
                        )}
                      </div>

                      {item.notes && (
                        <p className="text-[11px] text-[#4A3E31] pt-0.5">{item.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
