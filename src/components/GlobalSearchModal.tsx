import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  HelpCircle,
  Music,
  Search,
  X,
} from 'lucide-react';
import { CLASS_LEVEL_LABELS } from '../data/educationCurriculum';
import { getMezmurCategoryLabel } from '../data/mezmurCategories';
import {
  ChurchEvent,
  ClassTimetableEntry,
  Mezmur,
  PageRoute,
  SpiritualQuestion,
  Teaching,
} from '../types';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (page: PageRoute) => void;
  onSelectTeaching?: (teachingId: string) => void;
  onSelectMezmur?: (mezmurId: string) => void;
  events: ChurchEvent[];
  classTimetables: ClassTimetableEntry[];
  publicFaqQuestions: SpiritualQuestion[];
  teachings: Teaching[];
  mezmurs: Mezmur[];
  isApprovedStudent: boolean;
}

export function GlobalSearchModal({
  isOpen,
  onClose,
  onNavigate,
  onSelectTeaching,
  onSelectMezmur,
  events,
  classTimetables,
  publicFaqQuestions,
  teachings,
  mezmurs,
  isApprovedStudent,
}: GlobalSearchModalProps) {
  const [queryText, setQueryText] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQueryText('');
      setExpandedFaqId(null);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const q = queryText.trim().toLowerCase();

  const results = useMemo(() => {
    const matchStr = (s?: string) => Boolean(s && s.toLowerCase().includes(q));

    const matchedEvents = (q
      ? events.filter(
          (ev) =>
            matchStr(ev.titleAm) ||
            matchStr(ev.descriptionAm) ||
            matchStr(ev.locationAm) ||
            matchStr(ev.eventDate)
        )
      : events
    ).slice(0, 5);

    const matchedTimetables = (q
      ? classTimetables.filter(
          (tt) =>
            matchStr(tt.subjectLabel) ||
            matchStr(tt.teacherName) ||
            matchStr(tt.roomLabel) ||
            matchStr(CLASS_LEVEL_LABELS[tt.classLevel])
        )
      : classTimetables
    ).slice(0, 5);

    const matchedFaqs = (q
      ? publicFaqQuestions.filter(
          (qa) =>
            matchStr(qa.questionTitle) ||
            matchStr(qa.questionBody) ||
            matchStr(qa.answerBody)
        )
      : publicFaqQuestions
    ).slice(0, 5);

    const matchedTeachings = isApprovedStudent
      ? (q
          ? teachings.filter(
              (item) =>
                item.status !== 'draft' &&
                (matchStr(item.titleAm) ||
                  matchStr(item.summaryAm) ||
                  matchStr(item.authorName))
            )
          : teachings.filter((item) => item.status !== 'draft')
        ).slice(0, 5)
      : [];

    const matchedMezmurs = isApprovedStudent
      ? (q
          ? mezmurs.filter(
              (m) =>
                matchStr(m.titleAm) ||
                matchStr(m.lyricsAm) ||
                matchStr(m.seasonAm) ||
                matchStr(m.customCategoryAm) ||
                matchStr(getMezmurCategoryLabel(m, 'am'))
            )
          : mezmurs
        ).slice(0, 5)
      : [];

    return {
      matchedEvents,
      matchedTimetables,
      matchedFaqs,
      matchedTeachings,
      matchedMezmurs,
    };
  }, [
    q,
    events,
    classTimetables,
    publicFaqQuestions,
    teachings,
    mezmurs,
    isApprovedStudent,
  ]);

  if (!isOpen) return null;

  const totalMatches =
    results.matchedEvents.length +
    results.matchedTimetables.length +
    results.matchedFaqs.length +
    results.matchedTeachings.length +
    results.matchedMezmurs.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="የድረ-ገጹ ፍለጋ"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FFFDF7] border-2 border-[#143A6B] rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
      >
        {/* Search Input Header */}
        <div className="p-4 bg-[#143A6B] text-white flex items-center gap-3">
          <Search className="w-5 h-5 text-amber-200 shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="ትምህርቶችን፣ መዝሙራትን፣ ጉባኤያትን፣ የክፍል መርሐግብርን፣ ጥያቄዎችን ይፈልጉ..."
            className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder:text-white/65 focus:outline-none"
          />
          <button
            type="button"
            aria-label="ፍለጋውን ዝጋ"
            onClick={onClose}
            className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results Body */}
        <div className="p-4 sm:p-5 overflow-y-auto brana-scroll space-y-5 flex-1">
          {totalMatches === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Search className="w-7 h-7 text-[#143A6B]/45 mx-auto" />
              <p className="text-sm font-semibold text-[#1F1915]">
                በ«{queryText}» የተገኘ ውጤት የለም።
              </p>
              <p className="text-xs text-[#5C4E3D]">
                ሌላ ቃል ይሞክሩ ወይም የፍለጋ ሳጥኑን ባዶ ያድርጉ።
              </p>
            </div>
          ) : (
            <>
              {results.matchedEvents.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>መርሐግብራት እና ጉባኤያት</span>
                  </p>
                  <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-white">
                    {results.matchedEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          onNavigate('schedule');
                          onClose();
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FAF7F0] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1F1915] truncate">
                            {ev.titleAm}
                          </p>
                          <p className="text-xs text-[#5C4E3D] truncate">
                            <span className="font-mono tabular-nums">{ev.eventDate}</span> ·{' '}
                            {ev.locationAm}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#0B53A6] shrink-0">
                          መርሐግብር
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.matchedTimetables.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>የክፍል የጊዜ ሰሌዳ</span>
                  </p>
                  <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-white">
                    {results.matchedTimetables.map((tt) => (
                      <button
                        key={tt.id}
                        type="button"
                        onClick={() => {
                          onNavigate('schedule');
                          onClose();
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FAF7F0] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1F1915] truncate">
                            {CLASS_LEVEL_LABELS[tt.classLevel]} — {tt.subjectLabel}
                          </p>
                          <p className="text-xs text-[#5C4E3D] truncate">
                            {tt.startTime} – {tt.endTime} · መምህር {tt.teacherName}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#0B53A6] shrink-0">
                          ሰሌዳ
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.matchedFaqs.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>መንፈሳዊ ጥያቄና መልስ (FAQ)</span>
                  </p>
                  <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-white">
                    {results.matchedFaqs.map((qa) => {
                      const isExpanded = expandedFaqId === qa.id;
                      return (
                        <div key={qa.id} className="px-4 py-2.5 space-y-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFaqId((prev) => (prev === qa.id ? null : qa.id))
                            }
                            className="w-full text-left flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <span className="text-sm font-semibold text-[#143A6B]">
                              {qa.questionTitle}
                            </span>
                            <span className="text-xs text-[#8B1E1E] shrink-0">
                              {isExpanded ? 'ደብቅ' : 'መልስ አንብብ'}
                            </span>
                          </button>
                          {isExpanded && qa.answerBody && (
                            <p className="text-xs sm:text-sm text-[#2C241E] bg-[#FAF7F0] border border-[#DFCFAF] rounded p-3 leading-relaxed">
                              {qa.answerBody}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {results.matchedTeachings.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>መንፈሳዊ ትምህርቶች</span>
                  </p>
                  <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-white">
                    {results.matchedTeachings.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectTeaching?.(item.id);
                          onNavigate('teachings');
                          onClose();
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FAF7F0] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#143A6B] truncate">
                            {item.titleAm}
                          </p>
                          <p className="text-xs text-[#5C4E3D] truncate">
                            {item.authorName} · {item.publishedDate}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#0B53A6] shrink-0">
                          አንብብ
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.matchedMezmurs.length > 0 && (
                <section className="space-y-2">
                  <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5" />
                    <span>መዝሙራት</span>
                  </p>
                  <div className="border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF] bg-white">
                    {results.matchedMezmurs.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onSelectMezmur?.(m.id);
                          onNavigate('mezmurs');
                          onClose();
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FAF7F0] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#143A6B] truncate">
                            {m.titleAm}
                          </p>
                          <p className="text-xs text-[#5C4E3D] truncate">
                            {getMezmurCategoryLabel(m, 'am')}
                            {m.seasonAm && m.seasonAm.trim() !== getMezmurCategoryLabel(m, 'am')
                              ? ` · ${m.seasonAm}`
                              : m.composerAm
                              ? ` · ${m.composerAm}`
                              : ''}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#0B53A6] shrink-0">
                          ክፈት
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
