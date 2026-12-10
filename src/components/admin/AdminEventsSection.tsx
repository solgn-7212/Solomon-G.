import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { pickLang, UI_COPY } from '../../data/translations';
import { createEvent, deleteEvent, updateEvent } from '../../services/firestoreService';
import { ChurchEvent, EventType, Language } from '../../types';

interface AdminEventsSectionProps {
  lang: Language;
  user: User;
  events: ChurchEvent[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

export function AdminEventsSection({
  lang,
  user,
  events,
  onNotice,
  onError,
}: AdminEventsSectionProps) {
  const t = UI_COPY[lang];
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleAm, setTitleAm] = useState('');
  const [descAm, setDescAm] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [timeAm, setTimeAm] = useState('');
  const [locationAm, setLocationAm] = useState('');
  const [eventType, setEventType] = useState<EventType>('gubae');
  const [highlighted, setHighlighted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openNew = () => {
    setEditingId(null);
    setTitleAm('');
    setDescAm('');
    setEventDate('');
    setTimeAm('');
    setLocationAm('ደብረ ታቦር ቅዱስ ሚካኤል አውደ ምሕረት');
    setEventType('gubae');
    setHighlighted(false);
    setFormOpen(true);
  };

  const openEdit = (item: ChurchEvent) => {
    setEditingId(item.id);
    setTitleAm(item.titleAm);
    setDescAm(item.descriptionAm);
    setEventDate(item.eventDate);
    setTimeAm(item.timeLabelAm);
    setLocationAm(item.locationAm);
    setEventType(item.eventType);
    setHighlighted(item.isHighlighted);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        titleAm,
        titleEn: titleAm,
        descriptionAm: descAm,
        descriptionEn: descAm,
        eventDate,
        timeLabelAm: timeAm,
        timeLabelEn: timeAm,
        locationAm,
        locationEn: locationAm,
        eventType,
        isHighlighted: highlighted,
      };
      if (editingId) {
        await updateEvent(editingId, payload);
      } else {
        await createEvent(user.uid, payload);
      }
      setFormOpen(false);
      onNotice(pickLang(lang, 'መርሐግብሩ ተቀምጧል።', 'Event saved successfully.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መርሐግብሩን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteEvent(id);
      setConfirmDeleteId(null);
      onNotice('መርሐግብሩ ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'መርሐግብሩን ማጥፋት አልተቻለም።');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFCFAF] pb-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B53A6]">❖ {t.admin.tabs.events}</h2>
          <p className="text-xs text-[#5C4E3D] mt-0.5 tabular-nums">
            ሳምንታዊ ጉባኤያት፣ ክብረ በዓላት እና ማስታወቂያዎች · {events.length} መርሐግብራት
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.admin.createNew}</span>
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 sm:p-6 space-y-4"
        >
          <h3 className="text-base font-bold text-[#8B1E1E] pb-3 border-b border-[#DFCFAF]">
            {editingId ? t.admin.edit : t.admin.createNew}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ርዕስ *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">መግለጫ *</label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={2000}
                value={descAm}
                onChange={(e) => setDescAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ሰዓት *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={timeAm}
                onChange={(e) => setTimeAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ቦታ *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={locationAm}
                onChange={(e) => setLocationAm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ቀን *</label>
              <input
                type="text"
                required
                minLength={4}
                maxLength={40}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FFFDF7] border border-[#D4C29E] rounded-md text-[#1F1915]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ዓይነት</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
                className="w-full px-3 py-2 text-sm border border-[#D4C29E] rounded-md bg-[#FFFDF7] text-[#1F1915]"
              >
                <option value="gubae">{t.schedule.gubae}</option>
                <option value="feast">{t.schedule.feast}</option>
                <option value="pilgrimage">{t.schedule.pilgrimage}</option>
                <option value="notice">{t.schedule.notice}</option>
              </select>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#4A3E31] cursor-pointer">
            <input
              type="checkbox"
              checked={highlighted}
              onChange={(e) => setHighlighted(e.target.checked)}
              className="accent-[#0B53A6]"
            />
            <span>ልዩ ማስታወቂያ አድርግ</span>
          </label>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium bg-[#0B53A6] text-white rounded-md cursor-pointer"
            >
              {t.admin.save}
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

      <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF]">
        {events.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C4E3D]">
            ገና የገባ መርሐግብር የለም። ከላይ «{t.admin.createNew}» የሚለውን ተጭነው አዲስ መርሐግብር ይጨምሩ።
          </div>
        ) : (
          events.map((item) => {
            const isStarter = item.id.startsWith('starter-');
            return (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FBF4E2]/35 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#5C4E3D] mb-0.5 tabular-nums">
                    {t.schedule[item.eventType]} · {item.eventDate}
                  </p>
                  <p className="text-sm font-semibold text-[#1F1915] truncate">
                    {pickLang(lang, item.titleAm, item.titleEn)}
                  </p>
                </div>
                {isStarter ? (
                  <span className="text-xs text-[#7D6C57]">
                    {pickLang(lang, 'መነሻ ናሙና', 'Starter preview')}
                  </span>
                ) : confirmDeleteId === item.id ? (
                  <div className="flex items-center gap-2 shrink-0">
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
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="px-3 py-1.5 text-xs bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] rounded hover:bg-[#F3E7C9] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.admin.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="px-3 py-1.5 text-xs bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded text-[#8B1E1E] hover:bg-red-100/60 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.admin.delete}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
