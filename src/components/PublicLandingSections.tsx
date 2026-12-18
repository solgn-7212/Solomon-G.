import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Image as ImageIcon,
  Mail,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEPT_WORKSPACE_CONFIGS,
  SEVEN_DEPARTMENT_KEYS,
} from '../data/departmentWorkspaces';
import { OFFICIAL_CLASS_CURRICULA } from '../data/educationCurriculum';
import { ASSETS, CURATED_GALLERY_ITEMS, UI_COPY } from '../data/translations';
import {
  ChurchEvent,
  ClassLevelKey,
  GalleryPhoto,
  GalleryPhotoCategory,
  PageRoute,
} from '../types';
import { EthiopianCrossMark } from './ManuscriptOrnaments';

interface DisplayGalleryItem {
  id: string;
  titleAm: string;
  captionAm: string;
  category: GalleryPhotoCategory;
  imageUrl: string;
  takenDate: string;
}

const GALLERY_CATEGORY_LABELS: Record<'all' | GalleryPhotoCategory, string> = {
  all: 'ሁሉም',
  gubae: 'ሳምንታዊ ጉባኤ',
  mezmur: 'መዝሙርና ዜማ',
  education: 'ትምህርትና ጥናት',
  feast: 'ክብረ በዓል',
  service: 'አገልግሎት',
};

interface GalleryShowcaseSectionProps {
  galleryPhotos: GalleryPhoto[];
  previewLimit?: number;
  onViewAll?: () => void;
}

export function GalleryShowcaseSection({
  galleryPhotos,
  previewLimit,
  onViewAll,
}: GalleryShowcaseSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GalleryPhotoCategory>('all');
  const [lightboxItem, setLightboxItem] = useState<DisplayGalleryItem | null>(null);

  const mergedItems = useMemo<DisplayGalleryItem[]>(() => {
    const adminItems: DisplayGalleryItem[] = galleryPhotos.map((p) => ({
      id: p.id,
      titleAm: p.titleAm,
      captionAm: p.captionAm,
      category: p.category,
      imageUrl: p.imageUrl,
      takenDate: p.takenDate,
    }));
    const curated: DisplayGalleryItem[] = CURATED_GALLERY_ITEMS.map((item) => ({
      id: item.id,
      titleAm: item.titleAm,
      captionAm: item.captionAm,
      category: item.category,
      imageUrl: item.imageUrl,
      takenDate: item.takenDate,
    }));
    return [...adminItems, ...curated];
  }, [galleryPhotos]);

  const filteredItems = useMemo(() => {
    const byCat =
      selectedCategory === 'all'
        ? mergedItems
        : mergedItems.filter((item) => item.category === selectedCategory);
    return previewLimit ? byCat.slice(0, previewLimit) : byCat;
  }, [mergedItems, selectedCategory, previewLimit]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  const isHomepageMosaic = Boolean(previewLimit && filteredItems.length >= 3);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFCFAF] pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#8B1E1E]">
            የፎቶ እና የመንፈሳዊ አገልግሎት ማህደር
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#143A6B] tracking-tight text-balance">
            የሰንበት ት/ቤቱ ታሪካዊ እና ዕለታዊ ምስሎች
          </h2>
        </div>

        {previewLimit && onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-sm font-semibold text-[#143A6B] hover:text-[#8B1E1E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>ሙሉውን ማህደር ይመልከቱ</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {!previewLimit && (
        <div className="flex items-center gap-2 border-b border-[#DFCFAF] overflow-x-auto">
          {(['all', 'feast', 'mezmur', 'education', 'gubae', 'service'] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#143A6B] text-[#143A6B] font-semibold'
                    : 'border-transparent text-[#5C4E3D] hover:text-[#1F1915]'
                }`}
              >
                {GALLERY_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl p-10 text-center space-y-2">
          <ImageIcon className="w-7 h-7 text-[#143A6B]/50 mx-auto" />
          <p className="text-sm font-semibold text-[#1F1915]">
            በዚህ ምድብ የተጫነ ፎቶ የለም።
          </p>
        </div>
      ) : isHomepageMosaic ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
          {/* Lead Feature Frame */}
          {(() => {
            const lead = filteredItems[0];
            return (
              <button
                key={lead.id}
                type="button"
                onClick={() => setLightboxItem(lead)}
                className="group relative lg:col-span-6 lg:row-span-2 min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#DFCFAF] bg-[#143A6B] text-left cursor-pointer flex flex-col justify-end"
              >
                <img
                  src={lead.imageUrl}
                  alt={lead.titleAm}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0A1D38]/90 via-[#0A1D38]/35 to-transparent"
                />
                <div className="relative z-10 p-6 sm:p-7 space-y-1.5 text-white">
                  <p className="text-xs font-medium text-amber-200 tabular-nums">
                    {GALLERY_CATEGORY_LABELS[lead.category]}
                    {lead.takenDate ? ` · ${lead.takenDate}` : ''}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                    {lead.titleAm}
                  </h3>
                  {lead.captionAm && (
                    <p className="text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-2 max-w-lg">
                      {lead.captionAm}
                    </p>
                  )}
                </div>
              </button>
            );
          })()}

          {/* Secondary Mosaic Frames */}
          {filteredItems.slice(1, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group lg:col-span-3 text-left bg-[#FAF7F0] border border-[#DFCFAF] rounded-xl overflow-hidden hover:border-[#143A6B]/55 transition-colors flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] w-full bg-[#EFE5CE] overflow-hidden relative">
                <img
                  src={item.imageUrl}
                  alt={item.titleAm}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-4 space-y-1 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-[#6B5A45] tabular-nums">
                    <span className="text-[#8B1E1E] font-semibold">
                      {GALLERY_CATEGORY_LABELS[item.category]}
                    </span>
                    {item.takenDate ? ` · ${item.takenDate}` : ''}
                  </p>
                  <h3 className="text-sm sm:text-base font-bold text-[#143A6B] group-hover:text-[#0B53A6] line-clamp-2">
                    {item.titleAm}
                  </h3>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightboxItem(item)}
              className="group text-left bg-[#FFFDF7] border border-[#DFCFAF] rounded-xl overflow-hidden hover:border-[#143A6B]/55 transition-colors flex flex-col cursor-pointer"
            >
              <div className="aspect-[4/3] w-full bg-[#EFE5CE] overflow-hidden relative">
                <img
                  src={item.imageUrl}
                  alt={item.titleAm}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-4 space-y-1.5 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B5A45] tabular-nums">
                    <span className="text-[#8B1E1E] font-semibold">
                      {GALLERY_CATEGORY_LABELS[item.category]}
                    </span>
                    {item.takenDate && (
                      <span className="font-mono">{item.takenDate}</span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#143A6B] group-hover:text-[#0B53A6] line-clamp-1">
                    {item.titleAm}
                  </h3>
                  {item.captionAm && (
                    <p className="text-xs text-[#52473A] leading-relaxed line-clamp-2">
                      {item.captionAm}
                    </p>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.titleAm}
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-[#FFFDF7] border border-[#C9973E] rounded-xl overflow-hidden shadow-2xl"
          >
            <div className="px-4 sm:px-6 py-3 bg-[#143A6B] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-amber-200 font-semibold tabular-nums">
                  {GALLERY_CATEGORY_LABELS[lightboxItem.category]}
                  {lightboxItem.takenDate ? ` · ${lightboxItem.takenDate}` : ''}
                </p>
                <h3 className="text-base sm:text-lg font-bold truncate">
                  {lightboxItem.titleAm}
                </h3>
              </div>
              <button
                type="button"
                aria-label="ዝጋ"
                onClick={() => setLightboxItem(null)}
                className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.titleAm}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            {lightboxItem.captionAm && (
              <div className="p-4 sm:p-5 bg-[#FAF7F0] border-t border-[#DFCFAF]">
                <p className="text-sm text-[#2C241E] leading-relaxed">
                  {lightboxItem.captionAm}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface PublicLandingSectionsProps {
  events: ChurchEvent[];
  onNavigate: (page: PageRoute) => void;
  onOpenSearch: () => void;
  onOpenStudentGate: () => void;
  isApprovedStudent: boolean;
}

export function PublicLandingSections({
  events,
  onNavigate,
  onOpenSearch,
  onOpenStudentGate,
  isApprovedStudent,
}: PublicLandingSectionsProps) {
  const t = UI_COPY.am;
  const upcomingEvents = useMemo(() => events.slice(0, 4), [events]);
  const [selectedClassKey, setSelectedClassKey] = useState<ClassLevelKey>('kedamay');

  const activeCurriculum = useMemo(
    () =>
      OFFICIAL_CLASS_CURRICULA.find((c) => c.key === selectedClassKey) ||
      OFFICIAL_CLASS_CURRICULA[0],
    [selectedClassKey]
  );

  const portalServices = [
    {
      index: '01',
      kicker: 'የወላጅ እና የአሳዳጊ መድረክ',
      title: 'የወላጅ መከታተያ',
      description:
        'የልጅዎን የሳምንታዊ ክፍል ተገኝነት፣ የዓመቱን የትምህርት ውጤት (/100) እና የምስክር ወረቀቶች በስልክ ቁጥር በቀጥታ ይከታተሉ።',
      cta: 'ወደ ወላጅ መከታተያ ሂድ',
      route: 'parent' as const,
      icon: <UserCheck className="w-4 h-4 text-[#143A6B]" />,
    },
    {
      index: '02',
      kicker: 'አዲስ አባል',
      title: 'አባልነት ምዝገባ',
      description:
        'በቀዳማይ–ራብዓይ ክፍሎች ለመማርና በሰባቱ የአገልግሎት ክፍላት ለመሳተፍ የምዝገባ ቅጹን ይሙሉ።',
      cta: 'አሁን ይመዝገቡ',
      route: 'register' as const,
      icon: <UserPlus className="w-4 h-4 text-[#143A6B]" />,
    },
    {
      index: '03',
      kicker: 'የኢትዮጵያ ቤተክርስቲያን ቀን መቁጠሪያ',
      title: 'ባሕረ ሐሳብ እና በዓላት',
      description:
        'ወርሃዊ የግዕዝ እና የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያን በዓላትንና አጽዋማትን ይመልከቱ።',
      cta: 'ቀን መቁጠሪያ ክፈት',
      route: 'calendar' as const,
      icon: <Calendar className="w-4 h-4 text-[#143A6B]" />,
    },
    {
      index: '04',
      kicker: 'ቀጥተኛ ግንኙነት',
      title: 'ያግኙን (መልእክት)',
      description:
        'ለሰንበት ት/ቤቱ አስተዳደር ጥያቄ፣ አስተያየት ወይም መንፈሳዊ ሀሳብ በቀጥታ ይላኩ።',
      cta: 'መልእክት ይላኩ',
      route: 'contact' as const,
      icon: <Mail className="w-4 h-4 text-[#143A6B]" />,
    },
  ];

  return (
    <div className="flex flex-col">
      {/* =====================================================================
          BAND 1: ASYMMETRIC PORTAL DIRECTORY (LEFT) + UPCOMING GUBAE (RIGHT)
         ===================================================================== */}
      <section className="bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5DEC9] pb-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-[#8B1E1E]">
                የጎብኚዎች፣ የወላጆች እና የአባላት ፈጣን መዳረሻ
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#143A6B] tracking-tight text-balance">
                የሰንበት ትምህርት ቤቱ ዋና ዋና ዲጂታል አገልግሎቶች
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              className="px-5 py-2.5 text-sm font-semibold bg-[#FBF9F5] border border-[#D4C29E] text-[#143A6B] rounded-lg hover:border-[#143A6B] hover:bg-[#F3E7C9]/60 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4 text-[#8B1E1E]" />
              <span>ትምህርቶችንና መርሐግብሮችን ይፈልጉ</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left (7 cols): Clean Editorial Service Rows (No cluttered card boxes) */}
            <div className="lg:col-span-7 divide-y divide-[#E5DEC9] border-b border-[#E5DEC9]">
              {portalServices.map((item) => (
                <button
                  key={item.index}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="group w-full text-left py-6 px-3 -mx-3 rounded-xl hover:bg-[#FBF9F5] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                    <span className="font-mono text-sm font-bold text-[#8B1E1E] tabular-nums pt-0.5 shrink-0">
                      {item.index}
                    </span>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2">
                        {item.icon}
                        <span className="text-xs font-semibold text-[#5C4E3D]">
                          {item.kicker}
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#143A6B] group-hover:text-[#0B53A6] transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-sm sm:text-[15px] text-[#3D3329] leading-relaxed max-w-xl">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143A6B] group-hover:text-[#8B1E1E] whitespace-nowrap shrink-0 pl-8 sm:pl-0">
                    <span>{item.cta}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              ))}
            </div>

            {/* Right (5 cols): Upcoming Events & Gubae Agenda Panel */}
            <aside className="lg:col-span-5 bg-[#FBF9F5] border border-[#E5DEC9] rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex items-end justify-between gap-3 border-b border-[#E5DEC9] pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#8B1E1E]">{t.schedule.kicker}</p>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#143A6B] tracking-tight">
                    መጪ ጉባኤያት እና መርሐግብራት
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('schedule')}
                  className="text-xs sm:text-sm font-semibold text-[#143A6B] hover:text-[#8B1E1E] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span>ሁሉንም</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {upcomingEvents.length === 0 ? (
                <div className="bg-white border border-[#E5DEC9] rounded-xl p-6 space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#8B1E1E] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>ዘወትር እሑድ 2:00 – 5:30 ሰዓት</span>
                    </p>
                    <h4 className="text-lg font-bold text-[#143A6B]">
                      ሳምንታዊ መርሐግብር እና የክፍላት የጊዜ ሰሌዳ
                    </h4>
                    <p className="text-sm text-[#3D3329] leading-relaxed">
                      የሳምንቱን የቅዳሜና እሑድ ትምህርት ሰሌዳ እንዲሁም የአገልግሎት ምደባን በቀጥታ መመልከት ይችላሉ።
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('schedule')}
                    className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    ወደ መርሐግብር ገጽ ሂድ
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E5DEC9]">
                  {upcomingEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`py-4 first:pt-0 last:pb-0 space-y-1.5 ${
                        ev.isHighlighted ? 'px-3 -mx-3 rounded-lg bg-[#FDF1D6]/55' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#8B1E1E]">
                          {t.schedule[ev.eventType]}
                          {ev.isHighlighted ? ' · ልዩ ማስታወቂያ' : ''}
                        </span>
                        <span className="font-mono font-bold text-[#143A6B] tabular-nums">
                          {ev.eventDate}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-[#1C1917]">{ev.titleAm}</h4>
                      <p className="text-sm text-[#4A3E31] line-clamp-2 leading-relaxed">
                        {ev.descriptionAm}
                      </p>
                      <p className="text-xs text-[#6B5A45] pt-0.5 tabular-nums">
                        {ev.timeLabelAm} · {ev.locationAm}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 2: INTERACTIVE CURRICULUM EXPLORER (HORIZONTAL TABS + SYLLABUS SHEET)
         ===================================================================== */}
      <section className="bg-[#FBF9F5] border-t border-[#E5DEC9] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#8B1E1E]">
                ወጥ የሰንበት ት/ቤቶች አንድነት ሥርዓተ ትምህርት
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#143A6B] tracking-tight text-balance">
                አራቱ የትምህርት እርከኖች (ቀዳማይ – ራብዓይ)
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(isApprovedStudent ? 'teachings' : 'register')}
              className="text-sm font-semibold text-[#143A6B] hover:text-[#8B1E1E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>{isApprovedStudent ? 'ወደ ክፍል ትምህርቶች' : 'በክፍልዎ ለመመዝገብ'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Horizontal Segmented Level Selector */}
          <div
            role="tablist"
            aria-label="የትምህርት እርከኖች"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 bg-[#EFE8D8] rounded-xl"
          >
            {OFFICIAL_CLASS_CURRICULA.map((lvl, idx) => {
              const active = lvl.key === selectedClassKey;
              return (
                <button
                  key={lvl.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedClassKey(lvl.key)}
                  className={`px-4 py-3 rounded-lg text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    active
                      ? 'bg-[#143A6B] text-white shadow-xs'
                      : 'bg-transparent text-[#2C241E] hover:bg-white/70'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                        active ? 'text-amber-200' : 'text-[#8B1E1E]'
                      }`}
                    >
                      0{idx + 1}.
                    </span>
                    <span className="text-sm sm:text-base font-bold truncate">
                      {lvl.labelAm}
                    </span>
                  </span>
                  <span
                    className={`hidden sm:inline font-mono text-xs tabular-nums whitespace-nowrap shrink-0 ${
                      active ? 'text-white/85' : 'text-[#5C4E3D]'
                    }`}
                  >
                    {lvl.subjects.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clean Syllabus Canvas */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-4 space-y-5 lg:border-r lg:border-[#E5DEC9] lg:pr-8">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#8B1E1E] font-mono tabular-nums">
                  ክፍል {activeCurriculum.code} · {activeCurriculum.subjects.length} መደበኛ ትምህርቶች
                </p>
                <h3 className="text-2xl font-bold text-[#143A6B] leading-snug">
                  {activeCurriculum.labelAm} ሥርዓተ ትምህርት
                </h3>
                <p className="text-sm text-[#4A3E31] leading-relaxed">
                  መደበኛ ትምህርት ዘወትር ቅዳሜና እሑድ የሚሰጥ ሲሆን፣ የርቀት እና የኦንላይን ትምህርት መርሐ ግብሮች በቅርቡ ይጀመራሉ።
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  isApprovedStudent ? onNavigate('teachings') : onNavigate('register')
                }
                className="w-full sm:w-auto px-5 py-3 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>{isApprovedStudent ? 'ትምህርቱን ክፈት' : 'በዚህ ክፍል ይመዝገቡ'}</span>
              </button>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y divide-[#E5DEC9] sm:divide-y-0">
              {activeCurriculum.subjects.map((subj, idx) => (
                <div
                  key={subj.key}
                  className="py-4 sm:border-b sm:border-[#E5DEC9] flex items-baseline gap-3.5"
                >
                  <span className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums shrink-0">
                    0{idx + 1}
                  </span>
                  <span className="text-base font-medium text-[#1C1917] leading-snug">
                    {subj.labelAm}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 3: SEVEN SERVICE DEPARTMENTS (BALANCED 3-COLUMN GRID)
         ===================================================================== */}
      <section className="bg-white border-t border-[#E5DEC9] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DEC9] pb-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-[#8B1E1E]">{t.heritage.kicker}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#143A6B] tracking-tight text-balance">
                {t.structure.sevenDeptsTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="text-sm font-semibold text-[#8B1E1E] hover:text-[#143A6B] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>{t.structure.joinDeptBtn}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {SEVEN_DEPARTMENT_KEYS.map((deptKey) => {
              const cfg = DEPT_WORKSPACE_CONFIGS[deptKey];
              return (
                <div
                  key={deptKey}
                  className="bg-[#FBF9F5] border border-[#E5DEC9] rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <span className="font-mono text-xs font-bold text-[#8B1E1E] tabular-nums block">
                      ክፍል {cfg.code}
                    </span>
                    <h3 className="text-lg font-bold text-[#143A6B] leading-snug">
                      {cfg.nameAm}
                    </h3>
                    <p className="text-sm text-[#3D3329] leading-relaxed">
                      {cfg.dutiesAm[0]}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Balanced 2-Column Span Invitation Tile Completing the 3x3 Grid */}
            <div className="md:col-span-2 bg-[#143A6B] text-white rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-lg">
                <p className="text-xs font-semibold text-amber-200">
                  በሰንበት ትምህርት ቤቱ አገልግሎት ይሳተፉ
                </p>
                <h3 className="text-xl sm:text-2xl font-bold leading-snug">
                  ከሰባቱ የአገልግሎት ክፍላት በአንዱ ተመድበው ቤተክርስቲያንን ያገልግሉ
                </h3>
                <p className="text-sm text-white/85 leading-relaxed">
                  እያንዳንዱ ተማሪ በትምህርት እርከኑ ጎን ለጎን በመረጠው የሥራ ክፍል በመደበኛነት ማገልገል ይችላል።
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-6 py-3 text-sm font-semibold bg-[#FBF4E2] text-[#143A6B] rounded-lg hover:bg-white inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>ለአገልግሎት ይመዝገቡ</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 4: WARM PARCHMENT INSTITUTIONAL CLOSING INVITATION
         ===================================================================== */}
      <section className="bg-[#F4ECE0] text-[#1C1917] border-t border-[#DFCFAF] py-14 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#8B1E1E]">
                <EthiopianCrossMark className="w-4 h-4 shrink-0" />
                <span>የደብረ ታቦር ቅዱስ ሚካኤል ሰንበት ትምህርት ቤት</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#143A6B] leading-snug text-balance">
                መንፈሳዊ ትምህርቶችን፣ የክፍል ውጤትን እና ጉባኤያትን በአንድ ቦታ ይከታተሉ
              </h2>
              <p className="text-sm text-[#4A3E31] inline-flex items-start sm:items-center gap-2 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#143A6B] shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  የተማሪዎች ፈተናዎች፣ የግል መረጃ እና ውጤቶች በተፈቀደላቸው ተማሪዎችና ወላጆች ብቻ የሚታዩ ናቸው።
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {!isApprovedStudent && (
                <button
                  type="button"
                  onClick={onOpenStudentGate}
                  className="px-6 py-3.5 text-sm font-semibold bg-[#143A6B] text-white rounded-lg hover:bg-[#0F2D54] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors shadow-xs"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>የተማሪ መግቢያ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-6 py-3.5 text-sm font-semibold bg-white hover:bg-[#FFFDF7] text-[#143A6B] border border-[#C9973E] rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[#8B1E1E]" />
                <span>አባልነት ምዝገባ</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
