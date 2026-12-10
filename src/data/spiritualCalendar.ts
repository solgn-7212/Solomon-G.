export interface EthiopicDate {
  year: number;
  month: number; // 1..13 (13 = Pagume)
  day: number; // 1..30 (or 1..5/6 in Pagume)
  weekday: number; // 0 = Monday .. 6 = Sunday
}

export interface FastingPeriodInfo {
  id: string;
  nameAm: string;
  subtitleAm: string;
  descriptionAm: string;
  startMonth: number;
  startDay: number;
  endMonth: number;
  endDay: number;
  dateRangeAm: string;
  isActiveToday: boolean;
  isUpcoming: boolean;
  daysUntilStart: number | null;
}

export interface AnnualFeastInfo {
  id: string;
  nameAm: string;
  category: 'lord' | 'saint' | 'fast';
  month: number;
  day: number;
  dateLabelAm: string;
  descriptionAm: string;
  isToday: boolean;
  daysUntil: number;
}

export interface MonthlySaintEntry {
  day: number;
  titleAm: string;
  saintsAm: string;
  isMajor: boolean;
}

export const ETHIOPIC_MONTHS_AM: readonly string[] = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜን',
];

export const ETHIOPIC_WEEKDAYS_AM: readonly string[] = [
  'ሰኞ',
  'ማክሰኞ',
  'ረቡዕ',
  'ሐሙስ',
  'ዓርብ',
  'ቅዳሜ',
  'እሑድ',
];

export const ETHIOPIC_WEEKDAYS_SHORT_AM: readonly string[] = [
  'ሰኞ',
  'ማክ',
  'ረቡ',
  'ሐሙ',
  'ዓር',
  'ቅዳ',
  'እሑ',
];

export function isEthiopicLeapYear(ethYear: number): boolean {
  return ethYear % 4 === 3;
}

export function getEthiopicMonthDays(ethYear: number, ethMonth: number): number {
  if (ethMonth < 13) return 30;
  return isEthiopicLeapYear(ethYear) ? 6 : 5;
}

// Gregorian -> Julian Day Number (at noon)
export function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

const ETHIOPIC_JDN_OFFSET = 1723856;

export function ethiopicToJdn(year: number, month: number, day: number): number {
  return (
    ETHIOPIC_JDN_OFFSET +
    365 * year +
    Math.floor(year / 4) +
    30 * (month - 1) +
    day -
    1
  );
}

export function jdnToEthiopic(jdn: number): EthiopicDate {
  const r = (((jdn - ETHIOPIC_JDN_OFFSET) % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIC_JDN_OFFSET) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  const weekday = ((jdn % 7) + 7) % 7; // 0 = Monday .. 6 = Sunday
  return { year, month, day, weekday };
}

export function gregorianDateToEthiopic(date: Date): EthiopicDate {
  const jdn = gregorianToJdn(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jdnToEthiopic(jdn);
}

export function jdnToGregorianParts(jdn: number): { year: number; month: number; day: number } {
  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l1 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l1 + 1)) / 1461001);
  const l2 = l1 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l2) / 2447);
  const day = l2 - Math.floor((2447 * j) / 80);
  const l3 = Math.floor(j / 11);
  const month = j + 2 - 12 * l3;
  const year = 100 * (n - 49) + i + l3;
  return { year, month, day };
}

/**
 * Biweekly Distance Sunday anchor ("በ15 ቀን 1 ቀን እሑድ" — every 14 days / 2 weeks on Sunday).
 * 2026-11-29 is a Sunday; every JDN with (jdn - anchor) % 14 === 0 is a Distance Learning Sunday.
 */
export const DISTANCE_SUNDAY_ANCHOR_JDN = gregorianToJdn(2026, 11, 29);

export function isBiweeklyDistanceSundayJdn(jdn: number): boolean {
  return (((jdn - DISTANCE_SUNDAY_ANCHOR_JDN) % 14) + 14) % 14 === 0;
}

export function getNextBiweeklyDistanceSundayInfo(now: Date = new Date()): {
  daysUntil: number;
  targetJdn: number;
  targetEth: EthiopicDate;
  targetIsoDate: string;
} {
  const todayJdn = gregorianToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const rem = (((todayJdn - DISTANCE_SUNDAY_ANCHOR_JDN) % 14) + 14) % 14;
  const daysUntil = rem === 0 ? 0 : 14 - rem;
  const targetJdn = todayJdn + daysUntil;
  const g = jdnToGregorianParts(targetJdn);
  const targetIsoDate = `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
  return {
    daysUntil,
    targetJdn,
    targetEth: jdnToEthiopic(targetJdn),
    targetIsoDate,
  };
}

export function formatEthiopicDateAm(eth: EthiopicDate, includeWeekday = true): string {
  const monthName = ETHIOPIC_MONTHS_AM[eth.month - 1] || '';
  const base = `${monthName} ${eth.day}፣ ${eth.year} ዓ.ም.`;
  if (!includeWeekday) return base;
  const wd = ETHIOPIC_WEEKDAYS_AM[eth.weekday] || '';
  return `${wd} · ${base}`;
}

export function formatEthiopicMonthDayAm(month: number, day: number): string {
  const monthName = ETHIOPIC_MONTHS_AM[month - 1] || '';
  return `${monthName} ${day}`;
}

function addDaysInEthYear(
  ethYear: number,
  month: number,
  day: number,
  offsetDays: number
): { year: number; month: number; day: number } {
  const jdn = ethiopicToJdn(ethYear, month, day) + offsetDays;
  const next = jdnToEthiopic(jdn);
  return { year: next.year, month: next.month, day: next.day };
}

function isEthiopicDateInRange(
  ethYear: number,
  target: { month: number; day: number },
  start: { month: number; day: number },
  end: { month: number; day: number }
): boolean {
  const tJdn = ethiopicToJdn(ethYear, target.month, target.day);
  const sJdn = ethiopicToJdn(ethYear, start.month, start.day);
  const eJdn = ethiopicToJdn(ethYear, end.month, end.day);
  return tJdn >= sJdn && tJdn <= eJdn;
}

// Compute Bahire Hasab movable feasts for a given Ethiopian Year
export function computeBahireHasab(ethYear: number) {
  const ameteAlem = 5500 + ethYear;
  const wember = ((ameteAlem % 19) - 1 + 19) % 19;
  const abekte = (wember * 11) % 30;
  const metqi = abekte === 0 ? 30 : 30 - abekte;

  const metqiMonth = metqi > 14 ? 1 : 2; // 1 = Meskerem, 2 = Tikimt
  const metqiJdn = ethiopicToJdn(ethYear, metqiMonth, metqi);
  const metqiWeekday = ((metqiJdn % 7) + 7) % 7; // 0=Mon..6=Sun

  // EOTC Tewsak of weekdays: Mon=6, Tue=5, Wed=4, Thu=3, Fri=2, Sat=8, Sun=7
  const tewsakByWeekday = [6, 5, 4, 3, 2, 8, 7];
  const tewsak = tewsakByWeekday[metqiWeekday] ?? 7;

  const rawMebaja = metqi + tewsak;
  let ninevehMonth = metqiMonth === 1 ? 5 : 6; // Tir (5) or Yekatit (6)
  let ninevehDay = rawMebaja;
  if (rawMebaja > 30) {
    ninevehDay = rawMebaja - 30;
    ninevehMonth += 1;
  }

  const nineveh = { month: ninevehMonth, day: ninevehDay };
  const abiyTsomStart = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 14);
  const debreZeit = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 41);
  const hosaena = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 62);
  const siklet = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 67);
  const abiyTsomEnd = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 68);
  const tinsae = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 69);
  const erget = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 108);
  const peraklitos = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 118);
  const tsomeHawaryatStart = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 119);
  const ninevehEnd = addDaysInEthYear(ethYear, nineveh.month, nineveh.day, 2);

  return {
    nineveh,
    ninevehEnd,
    abiyTsomStart,
    debreZeit,
    hosaena,
    siklet,
    abiyTsomEnd,
    tinsae,
    erget,
    peraklitos,
    tsomeHawaryatStart,
  };
}

// Traditional Monthly Ethiopian Orthodox Commemorations (Days 1..30 of every month)
export const MONTHLY_SAINTS_CYCLE: readonly MonthlySaintEntry[] = [
  { day: 1, titleAm: 'ልደታ ለማርያም እና ነቢዩ ኤልያስ', saintsAm: 'ቅድስት ድንግል ማርያም (ልደታ)፣ ቅዱስ ራጉኤል፣ ነቢዩ ኤልያስ', isMajor: true },
  { day: 2, titleAm: 'ቅዱስ ታዴዎስ ሐዋርያ እና ቅዱስ አባ ጉባ', saintsAm: 'ቅዱስ ታዴዎስ ሐዋርያ፣ አባ ጉባ ከዘጠኙ ቅዱሳን', isMajor: false },
  { day: 3, titleAm: 'በዓታ ለማርያም', saintsAm: 'እመቤታችን ቅድስት ድንግል ማርያም (በዓታ)፣ ቅዱስ ፋኑኤል', isMajor: true },
  { day: 4, titleAm: 'ቅዱስ ዮሐንስ ወልደ ነጐድጓድ', saintsAm: 'ሐዋርያውና ወንጌላዊው ቅዱስ ዮሐንስ', isMajor: false },
  { day: 5, titleAm: 'አቡነ ገብረ መንፈስ ቅዱስ (አቦ)', saintsAm: 'ጻድቁ አቡነ ገብረ መንፈስ ቅዱስ፣ ቅዱስ ጴጥሮስ እና ጳውሎስ', isMajor: true },
  { day: 6, titleAm: 'ቅድስት አርሴማ እና ቁስቋም ማርያም', saintsAm: 'ሰማዕቷ ቅድስት አርሴማ፣ እመቤታችን (ቁስቋም)', isMajor: false },
  { day: 7, titleAm: 'ቅድስት ሥላሴ', saintsAm: 'በዓለ ቅድስት ሥላሴ (አብ ወወልድ ወመንፈስ ቅዱስ)', isMajor: true },
  { day: 8, titleAm: 'ኪሩቤል (አርባዕቱ እንስሳ) እና ቅዱስ ማቴዎስ', saintsAm: 'አርባዕቱ እንስሳ፣ አባ ኪሮስ፣ ቅዱስ ማቴዎስ', isMajor: false },
  { day: 9, titleAm: 'ቅዱስ ቶማስ እና ሰላሳ ስምንቱ ዓመት ጻድቅ', saintsAm: 'ቅዱስ ቶማስ ሐዋርያ፣ 318ቱ ሊቃውንተ ኒቅያ', isMajor: false },
  { day: 10, titleAm: 'በዓለ መስቀል', saintsAm: 'ክብረ መስቀሉ ለእግዚእነ ኢየሱስ ክርስቶስ', isMajor: false },
  { day: 11, titleAm: 'ቅዱስ ያሬድ እና ቅዱስ ፋሲለደስ', saintsAm: 'ማኅሌታይ ቅዱስ ያሬድ፣ ሰማዕቱ ቅዱስ ፋሲለደስ', isMajor: false },
  { day: 12, titleAm: 'ቅዱስ ሚካኤል ሊቀ መላእክት', saintsAm: 'መልአከ ሰላም ቅዱስ ሚካኤል (የደብረ ታቦር ቅዱስ ሚካኤል በዓል)', isMajor: true },
  { day: 13, titleAm: 'እግዚአብሔር አብ እና ቅዱስ ሩፋኤል', saintsAm: 'እግዚአብሔር አብ፣ መልአኩ ቅዱስ ሩፋኤል', isMajor: false },
  { day: 14, titleAm: 'አቡነ አረጋዊ እና አባ ገብረ ክርስቶስ', saintsAm: 'ጻድቁ አቡነ አረጋዊ፣ ገብረ ክርስቶስ መርዓዊ', isMajor: true },
  { day: 15, titleAm: 'ቅዱስ ቂርቆስ እና ቅድስት እየሉጣ', saintsAm: 'ሕጻኑ ሰማዕት ቅዱስ ቂርቆስና እናቱ ቅድስት እየሉጣ', isMajor: false },
  { day: 16, titleAm: 'ኪዳነ ምሕረት', saintsAm: 'እመቤታችን ቅድስት ድንግል ማርያም (ኪዳነ ምሕረት)', isMajor: true },
  { day: 17, titleAm: 'ቅዱስ እስጢፋኖስ ቀዳሜ ሰማዕት', saintsAm: 'ሊቀ ዲያቆናት ቅዱስ እስጢፋኖስ፣ አባ ገሪማ', isMajor: false },
  { day: 18, titleAm: 'ቅዱስ ፊልጶስ እና አቡነ ኤዎስጣቴዎስ', saintsAm: 'ሐዋርያው ፊልጶስ፣ አቡነ ኤዎስጣቴዎስ', isMajor: false },
  { day: 19, titleAm: 'ቅዱስ ገብርኤል ሊቀ መላእክት', saintsAm: 'ብሥራታዊው ሊቀ መላእክት ቅዱስ ገብርኤል', isMajor: true },
  { day: 20, titleAm: 'ሕንጸተ ቤተ ክርስቲያን እና ነቢዩ ኤልሳዕ', saintsAm: 'ቅድስት ሐናና ኢያቄም፣ ነቢዩ ኤልሳዕ', isMajor: false },
  { day: 21, titleAm: 'እመቤታችን ቅድስት ድንግል ማርያም', saintsAm: 'የእመቤታችን የቅድስት ድንግል ማርያም ዓቢይ ወርኃዊ በዓል', isMajor: true },
  { day: 22, titleAm: 'ቅዱስ ዑራኤል እና ቅዱስ ሉቃስ', saintsAm: 'ሊቀ መላእክት ቅዱስ ዑራኤል፣ ቅዱስ ደቅስዮስ', isMajor: false },
  { day: 23, titleAm: 'ቅዱስ ጊዮርጊስ ሊቀ ሰማዕታት', saintsAm: 'ኮከበ ሰማዕታት ቅዱስ ጊዮርጊስ', isMajor: true },
  { day: 24, titleAm: 'አቡነ ተክለ ሃይማኖት', saintsAm: 'ሐዲስ ሐዋርያ አቡነ ተክለ ሃይማኖት፣ ፳፬ቱ ካህናተ ሰማይ', isMajor: true },
  { day: 25, titleAm: 'ቅዱስ መርቆሬዎስ ሰማዕት', saintsAm: 'መስተጋድል ሰማዕት ቅዱስ መርቆሬዎስ', isMajor: false },
  { day: 26, titleAm: 'ቅዱስ ዮሴፍ እና አቡነ ሀብተ ማርያም', saintsAm: 'ጻድቁ ቅዱስ ዮሴፍ፣ አቡነ ሀብተ ማርያም', isMajor: false },
  { day: 27, titleAm: 'መድኃኔዓለም ክርስቶስ', saintsAm: 'በዓለ መድኃኔዓለም (የዓለም መድኃኒት ኢየሱስ ክርስቶስ)', isMajor: true },
  { day: 28, titleAm: 'አማኑኤል እና አብርሃም ይስሐቅ ያዕቆብ', saintsAm: 'በዓለ አማኑኤል፣ አበው አብርሃም ይስሐቅና ያዕቆብ', isMajor: false },
  { day: 29, titleAm: 'በዓለ ወልድ (እግዚአብሔር ወልድ)', saintsAm: 'በዓለ ጽንሰቱ፣ ልደቱና ትንሣኤው ለእግዚእነ', isMajor: true },
  { day: 30, titleAm: 'ቅዱስ ማርቆስ ወንጌላዊ', saintsAm: 'ሰማዕቱና ወንጌላዊው ቅዱስ ማርቆስ', isMajor: false },
];

export function getFastingPeriodsForYear(
  ethYear: number,
  today: EthiopicDate
): FastingPeriodInfo[] {
  const bh = computeBahireHasab(ethYear);
  const todayJdn = ethiopicToJdn(today.year, today.month, today.day);

  const specs: Array<{
    id: string;
    nameAm: string;
    subtitleAm: string;
    descriptionAm: string;
    start: { month: number; day: number };
    end: { month: number; day: number };
  }> = [
    {
      id: 'tsome_nebiyat',
      nameAm: 'ጾመ ነቢያት (የገና ጾም)',
      subtitleAm: '43 ቀናት · ከኅዳር 15 እስከ ታኅሣሥ 28',
      descriptionAm: 'ነቢያት የመሢሑን መምጣት በመጠባበቅ የጾሙት፤ በልደት በዓል የሚፈታ የበረከት ጾም።',
      start: { month: 3, day: 15 },
      end: { month: 4, day: 28 },
    },
    {
      id: 'tsome_gehad_tahsas',
      nameAm: 'ጾመ ገሃድ (ዋዜማ ልደትና ጥምቀት)',
      subtitleAm: 'ታኅሣሥ 28 እና ጥር 10',
      descriptionAm: 'ከልደት እና ከጥምቀት በዓላት በፊት የሚጾም የዝግጅትና የመንጻት ጾም።',
      start: { month: 5, day: 10 },
      end: { month: 5, day: 10 },
    },
    {
      id: 'tsome_nineveh',
      nameAm: 'ጾመ ነነዌ',
      subtitleAm: `3 ቀናት · ከ${formatEthiopicMonthDayAm(bh.nineveh.month, bh.nineveh.day)} እስከ ${formatEthiopicMonthDayAm(bh.ninevehEnd.month, bh.ninevehEnd.day)}`,
      descriptionAm: 'የነነዌ ሰዎች በነቢዩ ዮናስ ስብከት ንስሐ ገብተው ምሕረት ያገኙበት የ3 ቀን ጾም።',
      start: bh.nineveh,
      end: bh.ninevehEnd,
    },
    {
      id: 'abiy_tsom',
      nameAm: 'ዓቢይ ጾም (ሁዳዴ)',
      subtitleAm: `55 ቀናት · ከ${formatEthiopicMonthDayAm(bh.abiyTsomStart.month, bh.abiyTsomStart.day)} እስከ ${formatEthiopicMonthDayAm(bh.abiyTsomEnd.month, bh.abiyTsomEnd.day)}`,
      descriptionAm: 'ጌታችን መድኃኒታችን ኢየሱስ ክርስቶስ በገዳመ ቆሮንቶስ የጾመው ታላቅ የንስሐና የጸሎት ጾም።',
      start: bh.abiyTsomStart,
      end: bh.abiyTsomEnd,
    },
    {
      id: 'tsome_hawaryat',
      nameAm: 'ጾመ ሐዋርያት (የሰኔ ጾም)',
      subtitleAm: `ከ${formatEthiopicMonthDayAm(bh.tsomeHawaryatStart.month, bh.tsomeHawaryatStart.day)} እስከ ሐምሌ 4`,
      descriptionAm: 'ቅዱሳን ሐዋርያት መንፈስ ቅዱስን ተቀብለው ወደ ወንጌል አገልግሎት ከመውጣታቸው በፊት የጾሙት ጾም።',
      start: bh.tsomeHawaryatStart,
      end: { month: 11, day: 4 },
    },
    {
      id: 'tsome_filseta',
      nameAm: 'ጾመ ፍልሰታ ለማርያም',
      subtitleAm: '15 ቀናት · ከነሐሴ 1 እስከ ነሐሴ 15',
      descriptionAm: 'ሐዋርያት የእመቤታችንን ዕርገት ለማየት በሱባኤ የጾሙት የእመቤታችን የበረከት ጾም።',
      start: { month: 12, day: 1 },
      end: { month: 12, day: 15 },
    },
  ];

  return specs.map((sp) => {
    const startJdn = ethiopicToJdn(ethYear, sp.start.month, sp.start.day);
    const isActiveToday = isEthiopicDateInRange(ethYear, today, sp.start, sp.end);
    const diff = startJdn - todayJdn;
    return {
      id: sp.id,
      nameAm: sp.nameAm,
      subtitleAm: sp.subtitleAm,
      descriptionAm: sp.descriptionAm,
      startMonth: sp.start.month,
      startDay: sp.start.day,
      endMonth: sp.end.month,
      endDay: sp.end.day,
      dateRangeAm:
        sp.start.month === sp.end.month && sp.start.day === sp.end.day
          ? formatEthiopicMonthDayAm(sp.start.month, sp.start.day)
          : `${formatEthiopicMonthDayAm(sp.start.month, sp.start.day)} – ${formatEthiopicMonthDayAm(sp.end.month, sp.end.day)}`,
      isActiveToday,
      isUpcoming: !isActiveToday && diff > 0,
      daysUntilStart: diff > 0 ? diff : null,
    };
  });
}

export function getAnnualFeastsForYear(
  ethYear: number,
  today: EthiopicDate
): AnnualFeastInfo[] {
  const bh = computeBahireHasab(ethYear);
  const todayJdn = ethiopicToJdn(today.year, today.month, today.day);
  const yearDays = isEthiopicLeapYear(ethYear) ? 366 : 365;

  const list: Array<{
    id: string;
    nameAm: string;
    category: 'lord' | 'saint' | 'fast';
    month: number;
    day: number;
    descriptionAm: string;
  }> = [
    {
      id: 'enkutatash',
      nameAm: 'ቅዱስ ዮሐንስ (እንቁጣጣሽ)',
      category: 'saint',
      month: 1,
      day: 1,
      descriptionAm: 'የኢትዮጵያ ዘመን መለወጫ እና የመጥምቀ መለኮት ቅዱስ ዮሐንስ በዓል።',
    },
    {
      id: 'meskel',
      nameAm: 'በዓለ መስቀል',
      category: 'lord',
      month: 1,
      day: 17,
      descriptionAm: 'የጌታችን ክቡር መስቀል የተገለጠበት ታላቅ የደመራና የበረከት በዓል።',
    },
    {
      id: 'hidar_mikael',
      nameAm: 'ኅዳር ሚካኤል (ዓመታዊ ክብረ በዓል)',
      category: 'saint',
      month: 3,
      day: 12,
      descriptionAm: 'ሊቀ መላእክት ቅዱስ ሚካኤል ለቅዱሳን የረዳበት ዓቢይ ዓመታዊ የአጥቢያችን በዓል።',
    },
    {
      id: 'hidar_tsiyon',
      nameAm: 'ኅዳር ጽዮን (አክሱም ጽዮን)',
      category: 'saint',
      month: 3,
      day: 21,
      descriptionAm: 'የእመቤታችን ቅድስት ድንግል ማርያም እና የጽላተ ጽዮን መታሰቢያ በዓል።',
    },
    {
      id: 'gena',
      nameAm: 'በዓለ ልደት (ገና)',
      category: 'lord',
      month: 4,
      day: 29,
      descriptionAm: 'የጌታችንና የመድኃኒታችን የኢየሱስ ክርስቶስ የልደት በዓል።',
    },
    {
      id: 'timket',
      nameAm: 'በዓለ ጥምቀት (ከተራና ጥምቀት)',
      category: 'lord',
      month: 5,
      day: 11,
      descriptionAm: 'ጌታችን በዮርዳኖስ ባሕር ተጠምቆ ምሥጢረ ሥላሴ የተገለጠበት በዓል።',
    },
    {
      id: 'yohannes_tsom_nineveh',
      nameAm: 'የካቲት ኪዳነ ምሕረት',
      category: 'saint',
      month: 6,
      day: 16,
      descriptionAm: 'እመቤታችን ከልጇ ከወዳጇ የምሕረት ቃል ኪዳን የተቀበለችበት ዓመታዊ በዓል።',
    },
    {
      id: 'hosaena',
      nameAm: 'በዓለ ሆሣዕና',
      category: 'lord',
      month: bh.hosaena.month,
      day: bh.hosaena.day,
      descriptionAm: 'ጌታችን በክብር ወደ ኢየሩሳሌም የገባበት የዘንባባ እሑድ በዓል።',
    },
    {
      id: 'siklet',
      nameAm: 'ስቅለት (ዓርብ ስቅለት)',
      category: 'lord',
      month: bh.siklet.month,
      day: bh.siklet.day,
      descriptionAm: 'ጌታችን ስለ ዓለም ድኅነት በመስቀል ላይ የተሰቀለበት የሰሙነ ሕማማት መደምደሚያ።',
    },
    {
      id: 'tinsae',
      nameAm: 'በዓለ ትንሣኤ (ፋሲካ)',
      category: 'lord',
      month: bh.tinsae.month,
      day: bh.tinsae.day,
      descriptionAm: 'ክርስቶስ ሞትን ድል አድርጎ የተነሣበት የበዓላት ሁሉ በኩር።',
    },
    {
      id: 'erget',
      nameAm: 'በዓለ ዕርገት',
      category: 'lord',
      month: bh.erget.month,
      day: bh.erget.day,
      descriptionAm: 'ጌታችን ከትንሣኤው በኋላ በ40ኛው ቀን ወደ ሰማይ ያረገበት ዓቢይ በዓል።',
    },
    {
      id: 'peraklitos',
      nameAm: 'በዓለ ጰራቅሊጦስ',
      category: 'lord',
      month: bh.peraklitos.month,
      day: bh.peraklitos.day,
      descriptionAm: 'መንፈስ ቅዱስ ለሐዋርያት የወረደበት በዓለ ሃምሳ።',
    },
    {
      id: 'sene_mikael',
      nameAm: 'ሰኔ ሚካኤል',
      category: 'saint',
      month: 10,
      day: 12,
      descriptionAm: 'ሊቀ መላእክት ቅዱስ ሚካኤል ለበሃምትና ለአፎምያ የታደገበት ዓመታዊ በዓል።',
    },
    {
      id: 'hamle_gabriel',
      nameAm: 'ሐምሌ ገብርኤል',
      category: 'saint',
      month: 11,
      day: 19,
      descriptionAm: 'ሊቀ መላእክት ቅዱስ ገብርኤል ሕጻኑን ቅዱስ ቂርቆስንና ቅድስት እየሉጣን ያዳነበት በዓል።',
    },
    {
      id: 'debre_tabor',
      nameAm: 'በዓለ ደብረ ታቦር (ቡሄ)',
      category: 'lord',
      month: 12,
      day: 13,
      descriptionAm: 'ጌታችን በደብረ ታቦር ተራራ ብርሃነ መለኮቱን የገለጠበት የአጥቢያችን ስያሜ በዓል።',
    },
    {
      id: 'filseta_assumption',
      nameAm: 'ፍልሰታ / ዕርገተ ማርያም',
      category: 'saint',
      month: 12,
      day: 16,
      descriptionAm: 'የእመቤታችን ቅድስት ድንግል ማርያም ሥጋዋ ወደ ሰማይ ያረገበት ታላቅ የምስጋና በዓል።',
    },
  ];

  return list.map((feast) => {
    const fJdn = ethiopicToJdn(ethYear, feast.month, feast.day);
    let diff = fJdn - todayJdn;
    if (diff < 0) diff += yearDays;
    const isToday = today.month === feast.month && today.day === feast.day;
    return {
      ...feast,
      dateLabelAm: formatEthiopicMonthDayAm(feast.month, feast.day),
      isToday,
      daysUntil: isToday ? 0 : diff,
    };
  });
}

export function getDayCommemoration(
  ethYear: number,
  ethMonth: number,
  ethDay: number,
  today: EthiopicDate
) {
  const jdn = ethiopicToJdn(ethYear, ethMonth, ethDay);
  const weekday = ((jdn % 7) + 7) % 7; // 0=Mon..6=Sun
  const isToday =
    today.year === ethYear && today.month === ethMonth && today.day === ethDay;
  const saint = MONTHLY_SAINTS_CYCLE.find((s) => s.day === ethDay) || null;
  const target = { month: ethMonth, day: ethDay };
  const fasts = getFastingPeriodsForYear(ethYear, today).filter((f) =>
    isEthiopicDateInRange(
      ethYear,
      target,
      { month: f.startMonth, day: f.startDay },
      { month: f.endMonth, day: f.endDay }
    )
  );
  const annualFeasts = getAnnualFeastsForYear(ethYear, today).filter(
    (fe) => fe.month === ethMonth && fe.day === ethDay
  );
  const isWeeklyFast =
    (weekday === 2 || weekday === 4) && // Wed or Fri
    !isInFastingFreeFiftyDays(ethYear, ethMonth, ethDay);

  const isDistanceSunday = isBiweeklyDistanceSundayJdn(jdn);

  return {
    weekday,
    weekdayAm: ETHIOPIC_WEEKDAYS_AM[weekday] || '',
    isToday,
    isDistanceSunday,
    saint,
    fasts,
    annualFeasts,
    isWeeklyFast,
    isFastingDay: fasts.length > 0 || isWeeklyFast,
  };
}

// Between Tinsae (Easter) and Peraklitos (Pentecost) — 50 days of joy without Wednesday/Friday fasting
function isInFastingFreeFiftyDays(
  ethYear: number,
  ethMonth: number,
  ethDay: number
): boolean {
  const bh = computeBahireHasab(ethYear);
  return isEthiopicDateInRange(ethYear, { month: ethMonth, day: ethDay }, bh.tinsae, bh.peraklitos);
}
