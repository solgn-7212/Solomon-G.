import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Image, Plus, Trash2 } from 'lucide-react';
import { CURATED_GALLERY_ITEMS } from '../../data/translations';
import { createGalleryPhoto, deleteGalleryPhoto } from '../../services/firestoreService';
import { GalleryPhoto, GalleryPhotoCategory } from '../../types';

interface AdminGallerySectionProps {
  user: User;
  photos: GalleryPhoto[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const CATEGORY_LABELS: Record<GalleryPhotoCategory, string> = {
  gubae: 'ሳምንታዊ ጉባኤ',
  mezmur: 'መዝሙር እና ኪነ ጥበብ',
  education: 'ትምህርት እና ስልጠና',
  feast: 'ክብረ በዓል',
  service: 'አገልግሎት',
};

export function AdminGallerySection({
  user,
  photos,
  onNotice,
  onError,
}: AdminGallerySectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [titleAm, setTitleAm] = useState('');
  const [captionAm, setCaptionAm] = useState('');
  const [category, setCategory] = useState<GalleryPhotoCategory>('gubae');
  const [imageUrl, setImageUrl] = useState('');
  const [takenDate, setTakenDate] = useState('2019 ዓ.ም.');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createGalleryPhoto(user.uid, {
        titleAm,
        captionAm,
        category,
        imageUrl,
        takenDate,
      });
      setTitleAm('');
      setCaptionAm('');
      setImageUrl('');
      setFormOpen(false);
      onNotice('ፎቶው በድረ-ገጹ የፎቶ ማህደር ላይ ተጨምሯል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ፎቶውን ማስቀመጥ አልተቻለም።');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteGalleryPhoto(id);
      setConfirmDeleteId(null);
      onNotice('ፎቶው ከማህደር ተሰርዟል።');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ፎቶውን ማጥፋት አልተቻለም።');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFCFAF] pb-3">
        <div>
          <h3 className="text-base font-bold text-[#143A6B]">
            ❖ የሰንበት ት/ቤት የፎቶ ማህደር (Gallery)
          </h3>
          <p className="text-xs text-[#52473A] mt-0.5 tabular-nums">
            {CURATED_GALLERY_ITEMS.length} ቋሚ ፎቶዎች + {photos.length} የተጨመሩ ፎቶዎች
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="px-4 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-md hover:bg-[#0F2D54] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>አዲስ ፎቶ ጨምር</span>
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#143A6B] mb-1">
                የፎቶው ርዕስ *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                placeholder="ለምሳሌ፡ የጥምቀት ክብረ በዓል መዝሙር"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#143A6B] mb-1">
                ምድብ *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GalleryPhotoCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md"
              >
                {(Object.keys(CATEGORY_LABELS) as GalleryPhotoCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#143A6B] mb-1">
                የፎቶ አገናኝ / Image URL (https://...) *
              </label>
              <input
                type="url"
                required
                maxLength={600}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://.../photo.jpg"
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">ቀን / ዓ.ም.</label>
              <input
                type="text"
                maxLength={32}
                value={takenDate}
                onChange={(e) => setTakenDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#4A3E31] mb-1">
                መግለጫ (አማራጭ)
              </label>
              <input
                type="text"
                maxLength={400}
                value={captionAm}
                onChange={(e) => setCaptionAm(e.target.value)}
                placeholder="ስለ ፎቶው አጭር መግለጫ..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#D4C29E] rounded-md"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-[#143A6B] text-white rounded-md cursor-pointer"
            >
              {saving ? 'በማስቀመጥ ላይ...' : 'አስቀምጥ'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs bg-[#FAF7F0] border border-[#D4C29E] rounded-md cursor-pointer"
            >
              ተው
            </button>
          </div>
        </form>
      )}

      {photos.length === 0 ? (
        <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-lg p-6 text-center text-xs text-[#52473A]">
          ተጨማሪ የመስመር ላይ ፎቶዎች ገና አልተጨመሩም፤ ነባር የሰንበት ት/ቤቱ ቋሚ ፎቶዎች ግን በድረ-ገጹ ላይ በነባሪነት ይታያሉ።
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#EFE7D6] relative overflow-hidden">
                <img
                  src={photo.imageUrl}
                  alt={photo.titleAm}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#8B1E1E]">
                    {CATEGORY_LABELS[photo.category]} · {photo.takenDate}
                  </p>
                  <p className="text-sm font-bold text-[#143A6B] mt-0.5">{photo.titleAm}</p>
                  {photo.captionAm && (
                    <p className="text-xs text-[#52473A] line-clamp-2 mt-0.5">{photo.captionAm}</p>
                  )}
                </div>
                <div className="flex justify-end pt-1">
                  {confirmDeleteId === photo.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(photo.id)}
                        className="px-2.5 py-1 text-xs bg-[#8B1E1E] text-white rounded cursor-pointer"
                      >
                        አጥፋ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 text-xs bg-[#FAF7F0] border border-[#DFCFAF] rounded cursor-pointer"
                      >
                        ተው
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(photo.id)}
                      className="px-2.5 py-1 text-xs text-[#8B1E1E] border border-[#8B1E1E]/30 rounded hover:bg-[#FDF2F2] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ሰርዝ</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-[#DFCFAF] pt-4">
        <p className="text-xs font-semibold text-[#52473A] mb-2 inline-flex items-center gap-1.5">
          <Image className="w-3.5 h-3.5 text-[#143A6B]" />
          <span>ነባር የተመረጡ የሰንበት ት/ቤቱ ቋሚ ፎቶዎች ({CURATED_GALLERY_ITEMS.length})</span>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {CURATED_GALLERY_ITEMS.map((item) => (
            <div key={item.id} className="border border-[#DFCFAF] rounded overflow-hidden bg-white">
              <div className="aspect-[4/3] bg-[#EFE7D6]">
                <img
                  src={item.imageUrl}
                  alt={item.titleAm}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="p-1.5 text-[11px] font-medium text-[#1F1915] line-clamp-1">
                {item.titleAm}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
