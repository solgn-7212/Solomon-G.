import React, { useMemo, useState } from 'react';
import { CalendarDays, Edit3, Plus, Search, Trash2, Users } from 'lucide-react';
import {
  ClassLevelKey,
  ServiceDutyRole,
  ServiceRosterEntry,
  TimetableDayType,
} from '../types';
import { CLASS_LEVEL_KEYS, CLASS_LEVEL_LABELS } from '../data/educationCurriculum';
import {
  createServiceRosterEntry,
  deleteServiceRosterEntry,
  updateServiceRosterEntry,
} from '../services/firestoreService';
import { formatIsoToEthiopianAm, getTodayIsoDate } from '../utils/ethiopianCalendar';
import { EthiopianDateInput } from './EthiopianDateInput';

interface ServiceRosterSectionProps {
  rosters: ServiceRosterEntry[];
  canEdit?: boolean;
  authorId?: string;
  authorName?: string;
  studentClassLevel?: ClassLevelKey;
  allowedClasses?: ClassLevelKey[];
  compact?: boolean;
}

const DUTY_ROLE_LABELS: Record<ServiceDutyRole, string> = {
  mezmur_choir: 'መዝሙር / ዘማሪ',
  scripture_reader: 'ንባብ / ምስባክ',
  hospitality: 'መስተንግዶ / አቀባበል',
  prayer_lead: 'ጸሎት / ሰዓታት መሪ',
  cleanup_setup: 'ጽዳት እና አዳራሽ ዝግጅት',
  other: 'ሌላ አገልግሎት',
};

const DAY_TYPE_LABELS: Record<TimetableDayType, string> = {
  saturday: 'ቅዳሜ',
  sunday: 'እሑድ',
  distance_sunday: 'የርቀት እሑድ — Coming Soon (በቅርቡ)',
};

function getNextSundayIso(): string {
  const now = new Date();
  const diff = (7 - now.getDay()) % 7 || 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff)
    .toISOString()
    .slice(0, 10);
}

export const ServiceRosterSection: React.FC<ServiceRosterSectionProps> = ({
  rosters,
  canEdit = false,
  authorId = '',
  authorName = 'አስተዳዳሪ',
  studentClassLevel,
  allowedClasses,
  compact = false,
}) => {
  const isClassRestricted = Boolean(allowedClasses && allowedClasses.length > 0);
  const visibleClasses: ClassLevelKey[] = useMemo(
    () =>
      allowedClasses && allowedClasses.length > 0
        ? CLASS_LEVEL_KEYS.filter((c) => allowedClasses.includes(c))
        : CLASS_LEVEL_KEYS,
    [allowedClasses]
  );

  const [roleFilter, setRoleFilter] = useState<'all' | ServiceDutyRole>('all');
  const [classFilter, setClassFilter] = useState<'all' | ClassLevelKey>(
    studentClassLevel || (visibleClasses.length === 1 ? visibleClasses[0] : 'all')
  );
  const [showPast, setShowPast] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Editor state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dutyDate, setDutyDate] = useState<string>(() => getNextSundayIso());
  const [dayType, setDayType] = useState<TimetableDayType>('sunday');
  const [classLevel, setClassLevel] = useState<ClassLevelKey | 'all'>(
    isClassRestricted ? visibleClasses[0] || 'kedamay' : 'all'
  );
  const [dutyRole, setDutyRole] = useState<ServiceDutyRole>('mezmur_choir');
  const [dutyTitle, setDutyTitle] = useState('');
  const [assignedNames, setAssignedNames] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const todayIso = getTodayIsoDate();

  const filteredRosters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allowedSet = isClassRestricted ? new Set(visibleClasses) : null;
    return [...rosters]
      .filter((r) => {
        if (allowedSet) {
          if (r.classLevel === 'all' || !allowedSet.has(r.classLevel)) return false;
        }
        if (!showPast && r.dutyDate < todayIso) return false;
        if (roleFilter !== 'all' && r.dutyRole !== roleFilter) return false;
        if (classFilter !== 'all' && r.classLevel !== 'all' && r.classLevel !== classFilter) {
          return false;
        }
        if (q) {
          const ethDateStr = formatIsoToEthiopianAm(r.dutyDate, { includeWeekday: true });
          const hay = `${r.dutyTitle} ${r.assignedNames} ${r.notes} ${r.dutyDate} ${ethDateStr}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.dutyDate.localeCompare(b.dutyDate));
  }, [rosters, isClassRestricted, visibleClasses, showPast, todayIso, roleFilter, classFilter, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setDutyDate(getNextSundayIso());
    setDayType('sunday');
    setClassLevel(isClassRestricted ? visibleClasses[0] || 'kedamay' : 'all');
    setDutyRole('mezmur_choir');
    setDutyTitle('');
    setAssignedNames('');
    setNotes('');
  };

  const startEdit = (entry: ServiceRosterEntry) => {
    setEditingId(entry.id);
    setDutyDate(entry.dutyDate);
    setDayType(entry.dayType);
    setClassLevel(entry.classLevel);
    setDutyRole(entry.dutyRole);
    setDutyTitle(entry.dutyTitle);
    setAssignedNames(entry.assignedNames);
    setNotes(entry.notes || '');
    setShowForm(true);
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      if (editingId) {
        await updateServiceRosterEntry(editingId, {
          dutyDate,
          dayType,
          classLevel,
          dutyRole,
          dutyTitle,
          assignedNames,
          notes,
        });
        setFeedback({ kind: 'ok', text: 'የአገልግሎት ተረኛ መደብ ተስተካክሏል።' });
      } else {
        await createServiceRosterEntry(authorId, authorName, {
          dutyDate,
          dayType,
          classLevel,
          dutyRole,
          dutyTitle,
          assignedNames,
          notes,
        });
        setFeedback({ kind: 'ok', text: 'አዲስ የአገልግሎት ተረኛ መደብ ተመዝግቧል።' });
      }
      resetForm();
      setShowForm(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'የተረኛ መደቡን ማስቀመጥ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      await deleteServiceRosterEntry(id);
      setConfirmDeleteId(null);
      setFeedback({ kind: 'ok', text: 'የአገልግሎት ተረኛ መዝገቡ ተሰርዟል።' });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'መዝገቡን መሰረዝ አልተቻለም።',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`bg-white border border-[#DFCFAF] rounded-2xl ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3
            className={`${
              compact ? 'text-base' : 'text-base sm:text-lg'
            } font-bold text-[#143A6B] flex items-center gap-2`}
          >
            <Users className="w-5 h-5 text-[#8B1E1E]" />
            ሳምንታዊ የአገልግሎት እና የተረኞች መደብ (Weekly Service Roster)
          </h3>
          <p className="text-xs text-[#6E5D48] mt-1">
            መዘምራን፣ አንባቢያን፣ መስተንግዶ፣ ጸሎት መሪዎች እና የአዳራሽ ዝግጅት ተረኞች ሳምንታዊ ዝርዝር።
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
                setShowForm(false);
              } else {
                setShowForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#143A6B] text-white text-xs font-bold hover:bg-[#0F2C52] transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'ቅጹን ዝጋ' : 'አዲስ ተረኛ መድብ'}
          </button>
        )}
      </div>

      {canEdit && showForm && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-xl bg-[#FAF7F0] border border-[#DFCFAF] space-y-3"
        >
          <div className="text-xs font-bold text-[#8B1E1E]">
            {editingId ? 'የተረኛ መደብ ማስተካከያ' : 'አዲስ ሳምንታዊ የተረኛ መደብ መመዝገቢያ'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                የአገልግሎት ቀን (በኢ.ዘ.)
              </label>
              <EthiopianDateInput
                value={dutyDate}
                onChange={setDutyDate}
                compact
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                የቀኑ ዓይነት
              </label>
              <select
                value={dayType}
                onChange={(e) => setDayType(e.target.value as TimetableDayType)}
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              >
                <option value="saturday">{DAY_TYPE_LABELS.saturday}</option>
                <option value="sunday">{DAY_TYPE_LABELS.sunday}</option>
                <option value="distance_sunday" disabled={dayType !== 'distance_sunday'}>
                  {DAY_TYPE_LABELS.distance_sunday}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                ክፍል
              </label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value as ClassLevelKey | 'all')}
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              >
                {!isClassRestricted && <option value="all">ሁሉም ክፍሎች (ጠቅላላ)</option>}
                {visibleClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {CLASS_LEVEL_LABELS[cls]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                የአገልግሎት ዘርፍ
              </label>
              <select
                value={dutyRole}
                onChange={(e) => setDutyRole(e.target.value as ServiceDutyRole)}
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              >
                {Object.entries(DUTY_ROLE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                የአገልግሎቱ ርዕስ / ዝርዝር ተግባር
              </label>
              <input
                type="text"
                value={dutyTitle}
                onChange={(e) => setDutyTitle(e.target.value)}
                required
                maxLength={140}
                placeholder="ምሳሌ፡ የጠዋት ጸሎትና መዝሙር አቅራቢዎች"
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
                የተመደቡ አገልጋዮች / ተማሪዎች ስም
              </label>
              <input
                type="text"
                value={assignedNames}
                onChange={(e) => setAssignedNames(e.target.value)}
                required
                maxLength={300}
                placeholder="ምሳሌ፡ ዲ/ን አብርሃም ተስፋዬ፣ እኅተ ማርያም ጌታቸው..."
                className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A3E31] mb-1">
              ተጨማሪ ማስታወሻ (አማራጭ)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={300}
              placeholder="ምሳሌ፡ ከሰዓት 12:30 ቀደም ብለው አዳራሽ ይገኙ።"
              className="w-full px-3 py-2 rounded-lg border border-[#DFCFAF] bg-white text-xs"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-3.5 py-2 rounded-lg border border-[#DFCFAF] text-xs font-bold text-[#4A3E31] cursor-pointer"
            >
              ሰርዝ
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#143A6B] text-white text-xs font-bold hover:bg-[#0F2C52] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'በማስቀመጥ ላይ...' : editingId ? 'ማስተካከያ አስቀምጥ' : 'ተረኛ መዝግብ'}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold border ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-[#8B1E1E]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDE2CB]">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | ServiceDutyRole)}
            className="px-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
          >
            <option value="all">ሁሉም የአገልግሎት ዘርፎች</option>
            {Object.entries(DUTY_ROLE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevelKey)}
            className="px-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-[#FAF7F0] text-xs font-bold text-[#143A6B]"
          >
            {(!isClassRestricted || visibleClasses.length > 1) && (
              <option value="all">ሁሉም ክፍሎች</option>
            )}
            {visibleClasses.map((cls) => (
              <option key={cls} value={cls}>
                {CLASS_LEVEL_LABELS[cls]}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A3E31] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showPast}
              onChange={(e) => setShowPast(e.target.checked)}
              className="rounded border-[#DFCFAF]"
            />
            ያለፉትንም አሳይ
          </label>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#6E5D48] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="በስም ወይም በአገልግሎት ፈልግ..."
            className="pl-8 pr-3 py-1.5 rounded-lg border border-[#DFCFAF] bg-white text-xs w-44 sm:w-52"
          />
        </div>
      </div>

      {filteredRosters.length === 0 ? (
        <div className="py-8 text-center text-xs sm:text-sm text-[#6E5D48]">
          ለመጪው ሳምንታት የተመደበ የአገልግሎት ዝርዝር ገና የለም።
        </div>
      ) : (
        <div className="divide-y divide-[#EDE2CB]">
          {filteredRosters.map((item) => {
            const isPast = item.dutyDate < todayIso;
            return (
              <div
                key={item.id}
                className={`py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  isPast ? 'opacity-75' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5D48]">
                    <span className="inline-flex items-center gap-1 font-mono font-bold text-[#8B1E1E] tabular-nums">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {formatIsoToEthiopianAm(item.dutyDate, { includeWeekday: true })}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#143A6B]">
                      {DAY_TYPE_LABELS[item.dayType] || item.dayType}
                    </span>
                    <span>·</span>
                    <span>{DUTY_ROLE_LABELS[item.dutyRole] || item.dutyRole}</span>
                    <span>·</span>
                    <span>
                      {item.classLevel === 'all'
                        ? 'ሁሉም ክፍሎች'
                        : CLASS_LEVEL_LABELS[item.classLevel]}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#1F1915]">{item.dutyTitle}</div>
                  <div className="text-xs sm:text-sm text-[#3D3329]">
                    <span className="font-semibold text-[#143A6B]">ተረኞች፡ </span>
                    {item.assignedNames}
                  </div>
                  {item.notes && (
                    <div className="text-xs text-[#6E5D48]">ማስታወሻ፡ {item.notes}</div>
                  )}
                </div>

                {canEdit && (
                  <div className="shrink-0 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="አስተካክል"
                      className="p-2 rounded-lg border border-[#DFCFAF] text-[#143A6B] hover:bg-[#FAF7F0] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDelete(item.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#8B1E1E] text-white text-xs font-bold cursor-pointer"
                        >
                          አረጋግጥ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DFCFAF] text-xs font-semibold cursor-pointer"
                        >
                          ተው
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="ሰርዝ"
                        className="p-2 rounded-lg border border-[#DFCFAF] text-[#8B1E1E] hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
