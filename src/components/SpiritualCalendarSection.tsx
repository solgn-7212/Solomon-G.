import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Sparkles, Sun } from 'lucide-react';
import {
  ETHIOPIC_MONTHS_AM,
  ETHIOPIC_WEEKDAYS_SHORT_AM,
  ethiopicToJdn,
  formatEthiopicDateAm,
  getAnnualFeastsForYear,
  getDayCommemoration,
  getEthiopicMonthDays,
  getFastingPeriodsForYear,
  gregorianDateToEthiopic,
  MONTHLY_SAINTS_CYCLE,
} from '../data/spiritualCalendar';
import { EthiopianCrossMark, ManuscriptFiligreeDivider } from './ManuscriptOrnaments';

type CalendarViewTab = 'month' | 'fasts' | 'feasts';

const GEEZ_DAY_NUMERALS: readonly string[] = [
  '፩', '፪', '፫', '፬', '፭', '፮', '፯', '፰', '፱', '፲',
  '፲፩', '፲፪', '፲፫', '፲፬', '፲፭', '፲፮', '፲፯', '፲፰', '፲፱', '፳',
  '፳፩', '፳፪', '፳፫', '፳፬', '፳፭', '፳፮', '፳፯', '፳፰', '፳፱', '፴',
];

interface SpiritualCalendarSectionProps {
  compact?: boolean;
}

export function SpiritualCalendarSection({ compact = false }: SpiritualCalendarSectionProps) {
  const todayGregorian = useMemo(() => new Date(), []);
  const todayEth = useMemo(() => gregorianDateToEthiopic(todayGregorian), [todayGregorian]);

  const [viewYear, setViewYear] = useState(todayEth.year);
  const [viewMonth, setViewMonth] = useState(todayEth.month);
  const [selectedDay, setSelectedDay] = useState(todayEth.day);
  const [activeTab, setActiveTab] = useState<CalendarViewTab>('month');

  const todayCommemoration = useMemo(
    () => getDayCommemoration(todayEth.year, todayEth.month, todayEth.day, todayEth),
    [todayEth]
  );

  const fastingPeriods = useMemo(
    () => getFastingPeriodsForYear(viewYear, todayEth),
    [viewYear, todayEth]
  );

  const annualFeasts = useMemo(
    () =>
      getAnnualFeastsForYear(viewYear, todayEth).sort((a, b) => a.daysUntil - b.daysUntil),
    [viewYear, todayEth]
  );

  const monthDaysCount = useMemo(
    () => getEthiopicMonthDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Leading empty cells for Ethiopian month grid (weekday 0=Mon .. 6=Sun)
  const firstDayWeekday = useMemo(() => {
    const jdn = ethiopicToJdn(viewYear, viewMonth, 1);
    return ((jdn % 7) + 7) % 7;
  }, [viewYear, viewMonth]);

  const clampedSelectedDay = Math.min(selectedDay, monthDaysCount);
  const selectedDayInfo = useMemo(
    () => getDayCommemoration(viewYear, viewMonth, clampedSelectedDay, todayEth),
    [viewYear, viewMonth, clampedSelectedDay, todayEth]
  );

  const isViewingTodayMonth = viewYear === todayEth.year && viewMonth === todayEth.month;

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(13);
      setSelectedDay(1);
    } else {
      setViewMonth((m) => m - 1);
      setSelectedDay(1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 13) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
      setSelectedDay(1);
    } else {
      setViewMonth((m) => m + 1);
      setSelectedDay(1);
    }
  };

  const jumpToToday = () => {
    setViewYear(todayEth.year);
    setViewMonth(todayEth.month);
    setSelectedDay(todayEth.day);
  };

  const activeFastToday = fastingPeriods.find((f) => f.isActiveToday) || null;
  const nextUpcomingFast =
    fastingPeriods
      .filter((f) => f.isUpcoming && f.daysUntilStart !== null)
      .sort((a, b) => (a.daysUntilStart ?? 999) - (b.daysUntilStart ?? 999))[0] || null;

  return (
    <section
      aria-label="የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ መንፈሳዊ የቀን መቁጠሪያ"
      className={compact ? 'p-5 sm:p-7 md:p-8 space-y-6' : 'max-w-6xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-8 sm:py-12'}
    >
      <div
        className={
          compact
            ? 'space-y-6'
            : 'hareg-frame rounded-xl shadow-2xl border-2 border-[#7A5328]'
        }
      >
        <div
          className={
            compact
              ? 'space-y-6'
              : 'rounded-[4px] border-2 border-[#6B4620] bg-[#F4E6C3] overflow-hidden'
          }
        >
        {!compact && (
          <div className="px-5 sm:px-8 py-4 bg-[#0B53A6] text-white flex flex-wrap items-center justify-between gap-3 border-b border-[#073B7A]">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="w-4 h-4 text-amber-200 shrink-0" />
              <span className="text-xs sm:text-sm font-bold truncate">
                ❖ የኢ/ኦ/ተ/ቤ/ክ አጽዋማት እና ዓመታዊ በዓላት ❖
              </span>
            </div>
            <span className="text-xs font-mono tabular-nums text-amber-200 whitespace-nowrap shrink-0">
              ዛሬ · {formatEthiopicDateAm(todayEth)}
            </span>
          </div>
        )}

        <div className={compact ? 'space-y-6' : 'brana-page p-4 sm:p-6 md:p-8 space-y-6'}>
          {/* Section Header + Today Status Bar */}
          <div className="border-b border-[#DFCFAF] pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[#8B1E1E]">
                ❖ ባሕረ ሐሳብ እና የቅዱሳን መታሰቢያ ❖
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B53A6] flex items-center gap-2.5">
                <span>መንፈሳዊ የቀን መቁጠሪያ</span>
                <EthiopianCrossMark className="w-6 h-6 shrink-0" />
              </h2>
              <ManuscriptFiligreeDivider compact className="max-w-xs" />
              <p className="text-xs sm:text-sm text-[#4A3E31] max-w-2xl leading-relaxed">
                የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያን ዓበይት የአዋጅ አጽዋማት፣ ዓመታዊ በዓላት እና ወርኃዊ የቅዱሳን መታሰቢያ ዕለታት።
              </p>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="flex items-center gap-1 p-1 bg-[#FBF4E2] border border-[#DFCFAF] rounded-lg self-start lg:self-auto">
              {(
                [
                  { id: 'month', label: 'ወርኃዊ መቁጠሪያ' },
                  { id: 'fasts', label: 'ሰባቱ አጽዋማት' },
                  { id: 'feasts', label: 'ዓመታዊ በዓላት' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#0B53A6] text-white shadow-xs'
                        : 'text-[#4A3E31] hover:text-[#1F1915]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* TODAY VISUAL SPOTLIGHT BANNER */}
          <div className="rounded-lg border-2 border-[#0B53A6]/35 bg-[#FFFDF7] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#8B1E1E]">
                <Sun className="w-4 h-4 text-[#0B53A6] shrink-0" />
                <span>ዛሬ (TODAY)</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#5C4E3D] font-normal">
                  {todayGregorian.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <p className="text-lg sm:text-xl font-bold text-[#0B53A6] tabular-nums">
                {formatEthiopicDateAm(todayEth)}
              </p>
              {(todayCommemoration.weekday === 5 || todayCommemoration.weekday === 6) && (
                <p className="text-xs font-bold text-emerald-800">
                  ❖ የሰንበት ት/ቤት የትምህርት ቀን ({todayCommemoration.weekdayAm})
                </p>
              )}
              {todayCommemoration.isDistanceSunday && (
                <p className="text-xs font-bold text-amber-800">
                  ❖ የርቀት ትምህርት እሑድ — Coming Soon (በቅርቡ ይጀመራል)
                </p>
              )}
              {todayCommemoration.annualFeasts.length > 0 && (
                <p className="text-xs font-bold text-[#8B1E1E]">
                  ★ {todayCommemoration.annualFeasts.map((f) => f.nameAm).join(' · ')}
                </p>
              )}
            </div>

            <div className="md:col-span-4 space-y-1 border-t md:border-t-0 md:border-l border-[#DFCFAF] pt-3 md:pt-0 md:pl-5">
              <p className="text-xs font-bold text-[#5C4E3D]">የዛሬው የቅዱሳን መታሰቢያ</p>
              <p className="text-sm font-bold text-[#1F1915]">
                {todayCommemoration.saint?.titleAm || 'ዕለተ ጳጉሜን'}
              </p>
              <p className="text-xs text-[#5C4E3D] line-clamp-1">
                {todayCommemoration.saint?.saintsAm || 'ዕለተ ምስጋናና ጸሎት'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-1 border-t md:border-t-0 md:border-l border-[#DFCFAF] pt-3 md:pt-0 md:pl-5">
              <p className="text-xs font-bold text-[#5C4E3D]">የጾም ሁኔታ</p>
              {activeFastToday ? (
                <>
                  <p className="text-sm font-bold text-[#8B1E1E]">{activeFastToday.nameAm}</p>
                  <p className="text-xs text-[#4A3E31]">{activeFastToday.dateRangeAm}</p>
                </>
              ) : todayCommemoration.isWeeklyFast ? (
                <>
                  <p className="text-sm font-bold text-[#8B1E1E]">ጾመ ድኅነት (ረቡዕ/ዓርብ)</p>
                  <p className="text-xs text-[#4A3E31]">ሳምንታዊ የቤተክርስቲያን ጾም</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-emerald-800">የፍስክ ዕለት (ከጾም ውጭ)</p>
                  {nextUpcomingFast && (
                    <p className="text-xs text-[#5C4E3D] tabular-nums">
                      ቀጣይ ጾም፡ {nextUpcomingFast.nameAm.split(' ')[0]} ({nextUpcomingFast.daysUntilStart} ቀን ቀረው)
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* TAB 1: INTERACTIVE ETHIOPIAN MONTH CALENDAR + DAY DETAIL */}
          {activeTab === 'month' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Month Grid (Left 7 cols) */}
              <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFCFAF]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={goPrevMonth}
                      aria-label="ቀዳሚ ወር"
                      className="p-2 rounded-md bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h3 className="text-base sm:text-lg font-bold text-[#0B53A6] min-w-[140px] text-center tabular-nums">
                      {ETHIOPIC_MONTHS_AM[viewMonth - 1]} {viewYear} ዓ.ም.
                    </h3>
                    <button
                      type="button"
                      onClick={goNextMonth}
                      aria-label="ቀጣይ ወር"
                      className="p-2 rounded-md bg-[#FBF4E2] border border-[#D4C29E] text-[#1F1915] hover:bg-[#F3E7C9] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {(!isViewingTodayMonth || clampedSelectedDay !== todayEth.day) && (
                    <button
                      type="button"
                      onClick={jumpToToday}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0B53A6] text-white rounded-md hover:bg-[#09458B] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      ወደ ዛሬ ተመለስ
                    </button>
                  )}
                </div>

                {/* Weekday Headers */}
                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] sm:text-xs font-bold text-[#5C4E3D]">
                  {ETHIOPIC_WEEKDAYS_SHORT_AM.map((wd, wdIdx) => {
                    const isWeekendHeader = wdIdx === 5 || wdIdx === 6;
                    return (
                      <div
                        key={wd}
                        className={`py-1.5 rounded ${
                          isWeekendHeader
                            ? 'bg-emerald-700 text-white shadow-xs'
                            : ''
                        }`}
                        title={isWeekendHeader ? 'የሰንበት ት/ቤት የትምህርት ቀን' : undefined}
                      >
                        {wd}
                      </div>
                    );
                  })}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: firstDayWeekday }).map((_, idx) => (
                    <div key={`empty-${idx}`} className="h-14 sm:h-16" aria-hidden="true" />
                  ))}

                  {Array.from({ length: monthDaysCount }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const info = getDayCommemoration(viewYear, viewMonth, dayNum, todayEth);
                    const isSelected = dayNum === clampedSelectedDay;
                    const hasAnnualFeast = info.annualFeasts.length > 0;
                    const isWeekendClassDay = info.weekday === 5 || info.weekday === 6;
                    const isDistanceSunday = info.isDistanceSunday;
                    const geezDay = GEEZ_DAY_NUMERALS[dayNum - 1] || String(dayNum);

                    return (
                      <button
                        key={dayNum}
                        type="button"
                        onClick={() => setSelectedDay(dayNum)}
                        className={`relative h-14 sm:h-16 p-1.5 sm:p-2 rounded-md border text-left transition-colors flex flex-col justify-between cursor-pointer ${
                          info.isToday
                            ? isSelected
                              ? 'bg-[#0B53A6] text-white border-[#073B7A] ring-2 ring-[#8B1E1E] ring-offset-1'
                              : 'bg-[#0B53A6]/12 text-[#0B53A6] border-2 border-[#0B53A6]'
                            : isSelected
                            ? isDistanceSunday
                              ? 'bg-amber-100 text-amber-950 border-2 border-[#8B1E1E]'
                              : isWeekendClassDay
                              ? 'bg-emerald-100 text-emerald-950 border-2 border-[#8B1E1E]'
                              : 'bg-[#FDF1D6] text-[#1F1915] border-2 border-[#8B1E1E]'
                            : hasAnnualFeast
                            ? isDistanceSunday
                              ? 'bg-amber-50 text-[#1F1915] border-2 border-amber-600 hover:bg-amber-100'
                              : isWeekendClassDay
                              ? 'bg-[#FDF2F2] text-[#1F1915] border-2 border-emerald-600 hover:bg-[#FBE6E6]'
                              : 'bg-[#FDF2F2] text-[#1F1915] border-[#8B1E1E]/40 hover:bg-[#FBE6E6]'
                            : isDistanceSunday
                            ? 'bg-amber-100/85 text-amber-950 border-2 border-amber-500 hover:bg-amber-200/80'
                            : isWeekendClassDay
                            ? 'bg-emerald-50 text-emerald-950 border-emerald-400 hover:bg-emerald-100/80'
                            : 'bg-[#FFFDF7] text-[#1F1915] border-[#DFCFAF] hover:bg-[#FBF4E2]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1 w-full">
                          <span className="text-base sm:text-lg font-bold leading-none tracking-tight">
                            {geezDay}
                          </span>
                          <div className="flex flex-col items-end gap-0.5 shrink-0">
                            <span
                              className={`font-mono text-[9px] sm:text-[10px] font-semibold tabular-nums leading-none ${
                                info.isToday && isSelected
                                  ? 'text-white/80'
                                  : isDistanceSunday
                                  ? 'text-amber-900'
                                  : isWeekendClassDay
                                  ? 'text-emerald-800'
                                  : 'text-[#6D5B47]'
                              }`}
                            >
                              {dayNum}
                            </span>
                            {info.isToday ? (
                              <span
                                className={`text-[9px] font-bold leading-none ${
                                  isSelected ? 'text-amber-200' : 'text-[#8B1E1E]'
                                }`}
                              >
                                ዛሬ
                              </span>
                            ) : hasAnnualFeast ? (
                              <span className="text-[9px] leading-none text-[#8B1E1E]">★</span>
                            ) : null}
                          </div>
                        </div>
                        {isDistanceSunday ? (
                          <span
                            className={`text-[9px] font-bold leading-none truncate ${
                              info.isToday && isSelected ? 'text-amber-200' : 'text-amber-900'
                            }`}
                          >
                            ርቀት·Coming Soon
                          </span>
                        ) : (
                          isWeekendClassDay && (
                            <span
                              className={`text-[9px] font-bold leading-none truncate ${
                                info.isToday && isSelected
                                  ? 'text-emerald-200'
                                  : 'text-emerald-800'
                              }`}
                            >
                              ትምህርት
                            </span>
                          )
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Color Key Legend */}
                <div className="pt-2 border-t border-[#DFCFAF] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#4A3E31]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900">
                    <span className="w-3 h-3 rounded-xs bg-emerald-100 border border-emerald-600 inline-block" />
                    <span>ቅዳሜ እና እሑድ · መደበኛ ትምህርት</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                    <span className="w-3 h-3 rounded-xs bg-amber-100 border-2 border-amber-500 inline-block" />
                    <span>የርቀት ትምህርት (በ15 ቀን እሑድ) — Coming Soon (በቅርቡ ይጀመራል)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-[#0B53A6] inline-block" />
                    <span>ዛሬ</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-[#FDF2F2] border border-[#8B1E1E]/50 inline-block" />
                    <span>★ ዓመታዊ በዓል</span>
                  </span>
                </div>
              </div>

              {/* Selected Day Spiritual Detail Panel (Right 5 cols) */}
              <div className="lg:col-span-5 bg-[#FBF4E2]/80 border border-[#DFCFAF] rounded-lg p-5 sm:p-6 space-y-4">
                <div className="border-b border-[#DFCFAF] pb-3 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#8B1E1E]">
                      {selectedDayInfo.isToday ? '❖ የዛሬው ዕለት መንፈሳዊ መግለጫ ❖' : '❖ የተመረጠው ዕለት መግለጫ ❖'}
                    </span>
                    {selectedDayInfo.isToday && (
                      <span className="font-bold text-[#0B53A6]">ዛሬ (TODAY)</span>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-[#0B53A6] tabular-nums">
                    {selectedDayInfo.weekdayAm} · {ETHIOPIC_MONTHS_AM[viewMonth - 1]} {clampedSelectedDay}፣{' '}
                    {viewYear} ዓ.ም.
                  </h3>
                </div>

                {(selectedDayInfo.weekday === 5 || selectedDayInfo.weekday === 6) && (
                  <div className="bg-emerald-50 border border-emerald-400 rounded-md p-3.5 space-y-1">
                    <p className="text-xs font-bold text-emerald-900">
                      ❖ የሰንበት ት/ቤት መደበኛ ትምህርት ቀን ({selectedDayInfo.weekdayAm})
                    </p>
                    <p className="text-xs text-emerald-950/90 leading-relaxed">
                      ቅዳሜ እና እሑድ የሰንበት ት/ቤት ተማሪዎች መደበኛ ትምህርት የሚማሩበት ዕለት ነው። ዋዜማው ከምሽቱ 11 ሰዓት (5:00 PM) ጀምሮ ማሳሰቢያ ይላካል።
                    </p>
                  </div>
                )}

                {selectedDayInfo.isDistanceSunday && (
                  <div className="bg-amber-50 border border-amber-500 rounded-md p-3.5 space-y-1">
                    <p className="text-xs font-bold text-amber-900">
                      ❖ የርቀት ትምህርት እሑድ — Coming Soon (በቅርቡ ይጀመራል)
                    </p>
                    <p className="text-xs text-amber-950/90 leading-relaxed">
                      የርቀት ትምህርት መርሐ ግብር በቅርቡ ይጀመራል (Coming Soon)። ሲጀመር በየ15 ቀኑ እሑድ ትምህርት ይሰጣል።
                    </p>
                  </div>
                )}

                {selectedDayInfo.annualFeasts.length > 0 && (
                  <div className="bg-[#FDF2F2] border border-[#8B1E1E]/35 rounded-md p-3.5 space-y-1.5">
                    <p className="text-xs font-bold text-[#8B1E1E] inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ዓመታዊ ክብረ በዓል</span>
                    </p>
                    {selectedDayInfo.annualFeasts.map((feast) => (
                      <div key={feast.id} className="space-y-0.5">
                        <p className="text-sm font-bold text-[#1F1915]">{feast.nameAm}</p>
                        <p className="text-xs text-[#4A3E31] leading-relaxed">
                          {feast.descriptionAm}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#5C4E3D]">ወርኃዊ የቅዱሳን መታሰቢያ</p>
                  <p className="text-base font-bold text-[#1F1915]">
                    {selectedDayInfo.saint?.titleAm || 'የጳጉሜን ዕለት'}
                  </p>
                  <p className="text-xs sm:text-sm text-[#3D3329] leading-relaxed">
                    {selectedDayInfo.saint?.saintsAm ||
                      'ጳጉሜን በጸሎት፣ በምስጋናና ለአዲሱ ዓመት በንስሐ መዘጋጃ ወቅት ነው።'}
                  </p>
                </div>

                <div className="border-t border-[#DFCFAF] pt-3 space-y-1.5">
                  <p className="text-xs font-bold text-[#5C4E3D]">የጾም እና የሥርዓት መረጃ</p>
                  {selectedDayInfo.fasts.length > 0 ? (
                    selectedDayInfo.fasts.map((f) => (
                      <div key={f.id} className="bg-[#FFFDF7] border border-[#D4C29E] rounded-md p-3">
                        <p className="text-sm font-bold text-[#8B1E1E]">{f.nameAm}</p>
                        <p className="text-xs text-[#4A3E31] mt-0.5">{f.subtitleAm}</p>
                      </div>
                    ))
                  ) : selectedDayInfo.isWeeklyFast ? (
                    <div className="bg-[#FFFDF7] border border-[#D4C29E] rounded-md p-3">
                      <p className="text-sm font-bold text-[#8B1E1E]">ጾመ ድኅነት (ረቡዕ እና ዓርብ)</p>
                      <p className="text-xs text-[#4A3E31] mt-0.5">
                        ጌታችን የተያዘበት ረቡዕ እና የተሰቀለበት ዓርብ በመሆናቸው በጾም ይታሰባሉ።
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-emerald-800 font-semibold">
                      የፍስክ ዕለት — በሰላምና በምስጋና የሚከበር ዕለት።
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MAJOR ETHIOPIAN ORTHODOX FASTING PERIODS */}
          {activeTab === 'fasts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4E3D]">
                <span>
                  የ{viewYear} ዓ.ም. ዋና ዋና የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያን አጽዋማት
                </span>
                <span className="font-mono tabular-nums text-[#0B53A6] font-semibold">
                  በባሕረ ሐሳብ ስሌት የተሰላ
                </span>
              </div>

              <div className="bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF]">
                {fastingPeriods.map((fast, idx) => (
                  <div
                    key={fast.id}
                    className={`p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start ${
                      fast.isActiveToday ? 'bg-[#FDF1D6]/75' : ''
                    }`}
                  >
                    <div className="md:col-span-3 space-y-1">
                      <p className="font-mono text-xs font-bold text-[#0B53A6] tabular-nums">
                        {fast.dateRangeAm}
                      </p>
                      <p className="text-xs font-semibold">
                        {fast.isActiveToday ? (
                          <span className="text-[#8B1E1E]">❖ ዛሬ በመጾም ላይ</span>
                        ) : fast.daysUntilStart !== null ? (
                          <span className="text-[#5C4E3D] tabular-nums">
                            ከ{fast.daysUntilStart} ቀናት በኋላ
                          </span>
                        ) : (
                          <span className="text-[#7D6C57]">በዚህ ዓመት አልፏል / ቀጣይ ዙር</span>
                        )}
                      </p>
                    </div>

                    <div className="md:col-span-9 space-y-1">
                      <div className="text-xs text-[#5C4E3D] flex flex-wrap items-center gap-2">
                        <span className="font-mono tabular-nums font-bold text-[#8B1E1E]">
                          0{idx + 1}.
                        </span>
                        <span>{fast.subtitleAm}</span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-[#1F1915]">
                        {fast.nameAm}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                        {fast.descriptionAm}
                      </p>
                    </div>
                  </div>
                ))}

                {/* 7th Canonical Fast: Tsome Dihnet (Wednesdays & Fridays) */}
                <div
                  className={`p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start ${
                    todayCommemoration.isWeeklyFast ? 'bg-[#FDF1D6]/75' : ''
                  }`}
                >
                  <div className="md:col-span-3 space-y-1">
                    <p className="font-mono text-xs font-bold text-[#0B53A6]">
                      ዘወትር ረቡዕ እና ዓርብ
                    </p>
                    <p className="text-xs font-semibold">
                      {todayCommemoration.isWeeklyFast ? (
                        <span className="text-[#8B1E1E]">❖ ዛሬ የጾም ዕለት ነው</span>
                      ) : (
                        <span className="text-[#5C4E3D]">ሳምንታዊ የአዋጅ ጾም</span>
                      )}
                    </p>
                  </div>
                  <div className="md:col-span-9 space-y-1">
                    <div className="text-xs text-[#5C4E3D] flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums font-bold text-[#8B1E1E]">
                        07.
                      </span>
                      <span>ከበዓለ ትንሣኤ እስከ ጰራቅሊጦስ ካሉት 50 ቀናት በስተቀር</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-[#1F1915]">
                      ጾመ ድኅነት (ረቡዕ እና ዓርብ)
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A3E31] leading-relaxed">
                      ጌታችን በረቡዕ ዕለት ምክረ ሞት ስለተመከረበት እና በዓርብ ዕለት ስለተሰቀለ ለድኅነተ ዓለም የሚጾም ቋሚ ሳምንታዊ ጾም።
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ANNUAL SAINT FEAST DAYS & MONTHLY SAINTS */}
          {activeTab === 'feasts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF]">
                <div className="px-5 py-3.5 bg-[#FBF4E2]/80 border-b border-[#DFCFAF]">
                  <h3 className="text-sm font-bold text-[#8B1E1E]">
                    ❖ ዓመታዊ በዓላት እና የቅዱሳን ክብረ በዓላት ({viewYear} ዓ.ም.)
                  </h3>
                </div>
                {annualFeasts.map((feast) => (
                  <div
                    key={feast.id}
                    className={`p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3 ${
                      feast.isToday ? 'bg-[#FDF1D6]/85' : ''
                    }`}
                  >
                    <div className="space-y-1 flex-1 min-w-[220px]">
                      <div className="text-xs text-[#5C4E3D] flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#0B53A6] tabular-nums">
                          {feast.dateLabelAm}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {feast.category === 'lord' ? 'ዓቢይ የጌታ በዓል' : 'የቅዱሳን ክብረ በዓል'}
                        </span>
                        {feast.isToday && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#8B1E1E]">❖ ዛሬ (TODAY)</span>
                          </>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-[#1F1915]">{feast.nameAm}</h4>
                      <p className="text-xs text-[#4A3E31] leading-relaxed">
                        {feast.descriptionAm}
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#5C4E3D] shrink-0">
                      {feast.isToday ? 'ዛሬ' : `በ${feast.daysUntil} ቀን`}
                    </span>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 bg-[#FFFDF7] border border-[#DFCFAF] rounded-lg divide-y divide-[#DFCFAF]">
                <div className="px-5 py-3.5 bg-[#FBF4E2]/80 border-b border-[#DFCFAF]">
                  <h3 className="text-sm font-bold text-[#0B53A6]">
                    ❖ ወርኃዊ የቅዱሳን መታሰቢያ (ከ1–30)
                  </h3>
                </div>
                <div className="max-h-[540px] overflow-y-auto brana-scroll divide-y divide-[#DFCFAF]">
                  {MONTHLY_SAINTS_CYCLE.map((entry) => {
                    const isTodayDay = entry.day === todayEth.day;
                    return (
                      <div
                        key={entry.day}
                        className={`px-4 py-3 flex items-start gap-3 ${
                          isTodayDay ? 'bg-[#0B53A6]/10' : ''
                        }`}
                      >
                        <span
                          className={`font-mono text-xs font-bold tabular-nums w-6 shrink-0 pt-0.5 ${
                            isTodayDay ? 'text-[#0B53A6]' : 'text-[#8B1E1E]'
                          }`}
                        >
                          {entry.day}.
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-[#1F1915]">
                            {entry.titleAm}
                            {isTodayDay && (
                              <span className="text-[#8B1E1E] font-bold ml-2 text-xs">
                                (ዛሬ)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#5C4E3D]">{entry.saintsAm}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </section>
  );
}
