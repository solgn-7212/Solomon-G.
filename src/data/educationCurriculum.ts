import { useSyncExternalStore } from 'react';
import {
  AgeGroup,
  AnnualSubjectKey,
  ClassCurriculumDoc,
  ClassCurriculumSubject,
  ClassLevelKey,
  MarkSchemeComponent,
  OfficialSubjectKey,
  SubjectMarkScheme,
  SubjectScoresMap,
  Teaching,
  TeachingCategory,
} from '../types';

export interface AnnualSubjectDef {
  key: AnnualSubjectKey;
  code: string;
  labelAm: string;
  shortLabelAm: string;
  descriptionAm: string;
  maxScore: 100;
  teacherUid?: string;
  teacherName?: string;
}

export interface ClassLevelCurriculum {
  key: ClassLevelKey;
  code: string;
  labelAm: string;
  shortAm: string;
  subjects: AnnualSubjectDef[];
}

export const SUBJECT_CATALOG: Record<OfficialSubjectKey, AnnualSubjectDef> = {
  doctrine: {
    key: 'doctrine',
    code: '01',
    labelAm: 'ትምህርተ ሃይማኖት',
    shortLabelAm: 'ት/ሃይማኖት',
    descriptionAm: 'አምስቱ አዕማደ ምሥጢር፣ ጸሎተ ሃይማኖት እና የኦርቶዶክስ ተዋሕዶ መሠረተ እምነት',
    maxScore: 100,
  },
  bible_study: {
    key: 'bible_study',
    code: '02',
    labelAm: 'የመጽሐፍ ቅዱስ ጥናት',
    shortLabelAm: 'መ/ቅዱስ',
    descriptionAm: 'የብሉይ እና የሐዲስ ኪዳን መጻሕፍት ንባብና መሠረታዊ ጥናት',
    maxScore: 100,
  },
  church_history: {
    key: 'church_history',
    code: '03',
    labelAm: 'የቤተ ክርስቲያን ታሪክ',
    shortLabelAm: 'ቤ/ታሪክ',
    descriptionAm: 'የቅድስት ቤተ ክርስቲያን አመሠራረትና ታሪካዊ ጉዞ',
    maxScore: 100,
  },
  geez: {
    key: 'geez',
    code: '04',
    labelAm: 'ልሳነ ግእዝ',
    shortLabelAm: 'ል/ግእዝ',
    descriptionAm: 'መሠረታዊ የግእዝ ቋንቋ፣ ሰዋስው፣ ግሥ እና የቅዳሴ/ጸሎት ንባብ',
    maxScore: 100,
  },
  matthew_andemta: {
    key: 'matthew_andemta',
    code: '01',
    labelAm: 'የማቴዎስ ወንጌል አንድምታ',
    shortLabelAm: 'ማቴዎስ',
    descriptionAm: 'የቅዱስ ማቴዎስ ወንጌል ትርጓሜ እና አንድምታ',
    maxScore: 100,
  },
  ethiopian_church_history: {
    key: 'ethiopian_church_history',
    code: '02',
    labelAm: 'የቤተ ክርስቲያን ታሪክ በኢትዮጵያ',
    shortLabelAm: 'ታሪክ (ኢት)',
    descriptionAm: 'የኢትዮጵያ ኦርቶዶክስ ተዋሕዶ ቤተክርስቲያን ታሪክ ከጥንት እስከ ዘመናችን',
    maxScore: 100,
  },
  world_church_history: {
    key: 'world_church_history',
    code: '03',
    labelAm: 'የቤተ ክርስቲያን ታሪክ በዓለም መድረክ',
    shortLabelAm: 'ታሪክ (ዓለም)',
    descriptionAm: 'ዓለም አቀፋዊ የቤተ ክርስቲያን ታሪክና ጉባኤያት',
    maxScore: 100,
  },
  mysteries: {
    key: 'mysteries',
    code: '04',
    labelAm: 'ምስጢራተ ቤተክርስቲያን',
    shortLabelAm: 'ምስጢራት',
    descriptionAm: 'ሰባቱ ምስጢራተ ቤተክርስቲያን ትምህርትና ሥርዓት',
    maxScore: 100,
  },
  john_andemta_1: {
    key: 'john_andemta_1',
    code: '01',
    labelAm: 'የዮሐንስ ወንጌል አንድምታ ፩',
    shortLabelAm: 'ዮሐንስ ፩',
    descriptionAm: 'የቅዱስ ዮሐንስ ወንጌል አንድምታ ክፍል ፩',
    maxScore: 100,
  },
  john_andemta_2: {
    key: 'john_andemta_2',
    code: '01',
    labelAm: 'የዮሐንስ ወንጌል አንድምታ ፪',
    shortLabelAm: 'ዮሐንስ ፪',
    descriptionAm: 'የቅዱስ ዮሐንስ ወንጌል አንድምታ ክፍል ፪',
    maxScore: 100,
  },
  // Legacy subject keys retained only so any older records render gracefully
  scripture: {
    key: 'scripture',
    code: '02',
    labelAm: 'የመጽሐፍ ቅዱስ ጥናት',
    shortLabelAm: 'መ/ቅዱስ',
    descriptionAm: 'የብሉይ እና የሐዲስ ኪዳን መጻሕፍት ጥናት',
    maxScore: 100,
  },
  christian_ethics: {
    key: 'christian_ethics',
    code: '04',
    labelAm: 'ክርስቲያናዊ ሥነ ምግባር',
    shortLabelAm: 'ሥነ ምግባር',
    descriptionAm: 'ክርስቲያናዊ ሕይወት እና ሥነ ምግባር',
    maxScore: 100,
  },
  liturgy_geez: {
    key: 'liturgy_geez',
    code: '05',
    labelAm: 'ልሳነ ግእዝ',
    shortLabelAm: 'ል/ግእዝ',
    descriptionAm: 'መሠረታዊ ልሳነ ግእዝ እና ሥርዓት',
    maxScore: 100,
  },
};

export const OFFICIAL_SUBJECT_KEYS: OfficialSubjectKey[] = [
  'doctrine',
  'bible_study',
  'church_history',
  'geez',
  'matthew_andemta',
  'ethiopian_church_history',
  'world_church_history',
  'mysteries',
  'john_andemta_1',
  'john_andemta_2',
];

export const ALL_VALID_SUBJECT_KEYS: AnnualSubjectKey[] = [
  ...OFFICIAL_SUBJECT_KEYS,
  'scripture',
  'christian_ethics',
  'liturgy_geez',
];

export const SUBJECT_SUGGESTIONS: AnnualSubjectDef[] = [
  ...OFFICIAL_SUBJECT_KEYS.map((key, idx) => ({
    ...SUBJECT_CATALOG[key],
    code: String(idx + 1).padStart(2, '0'),
  })),
  SUBJECT_CATALOG.christian_ethics,
];

export const ANNUAL_SUBJECTS: AnnualSubjectDef[] = SUBJECT_SUGGESTIONS;

export const ANNUAL_SUBJECT_KEYS: AnnualSubjectKey[] = ALL_VALID_SUBJECT_KEYS;

export const ACADEMIC_YEARS = ['2019 ዓ.ም.', '2018 ዓ.ም.', '2020 ዓ.ም.'] as const;

export const CLASS_LEVEL_KEYS: ClassLevelKey[] = ['kedamay', 'kaelay', 'salsay', 'rabay'];

export const CLASS_LEVEL_LABELS: Record<'all' | AgeGroup, string> = {
  all: 'ሁሉም ክፍሎች',
  kedamay: 'ቀዳማይ ክፍል',
  kaelay: 'ካዕላይ ክፍል',
  salsay: 'ሳልሣይ ክፍል',
  rabay: 'ራብዓይ ክፍል',
  // Graceful fallback labels for any older records
  children: 'ቀዳማይ ክፍል',
  youth: 'ካዕላይ ክፍል',
  adult: 'ሳልሣይ ክፍል',
};

const BASE_CLASS_DEFINITIONS: ReadonlyArray<Omit<ClassLevelCurriculum, 'subjects'>> = [
  { key: 'kedamay', code: '፩', labelAm: 'ቀዳማይ ክፍል', shortAm: 'ቀዳማይ' },
  { key: 'kaelay', code: '፪', labelAm: 'ካዕላይ ክፍል', shortAm: 'ካዕላይ' },
  { key: 'salsay', code: '፫', labelAm: 'ሳልሣይ ክፍል', shortAm: 'ሳልሣይ' },
  { key: 'rabay', code: '፬', labelAm: 'ራብዓይ ክፍል', shortAm: 'ራብዓይ' },
];

// Dynamic Firestore-backed curriculum store (starts with empty subjects per class until admin fills them)
let dynamicSubjectsByClass: Record<ClassLevelKey, AnnualSubjectDef[]> = {
  kedamay: [],
  kaelay: [],
  salsay: [],
  rabay: [],
};

const dynamicSubjectLookup: Record<string, AnnualSubjectDef> = {};
let curriculumLoadedFromDb = false;

export const OFFICIAL_CLASS_CURRICULA: ClassLevelCurriculum[] = BASE_CLASS_DEFINITIONS.map(
  (c) => ({
    ...c,
    subjects: [],
  })
);

let curriculumSnapshot: ClassLevelCurriculum[] = OFFICIAL_CLASS_CURRICULA;
const curriculumListeners = new Set<() => void>();

function rebuildCurriculumSnapshot() {
  for (const k of Object.keys(dynamicSubjectLookup)) {
    delete dynamicSubjectLookup[k];
  }
  const nextCurricula: ClassLevelCurriculum[] = BASE_CLASS_DEFINITIONS.map((base) => {
    const subjects = (dynamicSubjectsByClass[base.key] || []).map((s, idx) => ({
      ...s,
      code: s.code || String(idx + 1).padStart(2, '0'),
      maxScore: 100 as const,
    }));
    for (const subj of subjects) {
      if (!dynamicSubjectLookup[subj.key]) {
        dynamicSubjectLookup[subj.key] = subj;
      }
    }
    return {
      ...base,
      subjects,
    };
  });

  // Mutate OFFICIAL_CLASS_CURRICULA items' subjects in place as well so legacy readers see fresh data
  for (let i = 0; i < OFFICIAL_CLASS_CURRICULA.length; i += 1) {
    OFFICIAL_CLASS_CURRICULA[i].subjects = nextCurricula[i].subjects;
  }
  curriculumSnapshot = nextCurricula;
}

export function syncDynamicClassCurricula(
  docs: ClassCurriculumDoc[],
  loaded = true
): void {
  const next: Record<ClassLevelKey, AnnualSubjectDef[]> = {
    kedamay: [],
    kaelay: [],
    salsay: [],
    rabay: [],
  };

  for (const d of docs) {
    const cls = d.classLevel;
    if (!CLASS_LEVEL_KEYS.includes(cls)) continue;
    next[cls] = Array.isArray(d.subjects)
      ? d.subjects.map((s, idx) => ({
          key: s.key,
          code: s.code || String(idx + 1).padStart(2, '0'),
          labelAm: s.labelAm,
          shortLabelAm: s.shortLabelAm || makeShortSubjectLabel(s.labelAm),
          descriptionAm: s.descriptionAm || '',
          maxScore: 100 as const,
          ...(s.teacherUid ? { teacherUid: s.teacherUid } : {}),
          ...(s.teacherName ? { teacherName: s.teacherName } : {}),
        }))
      : [];
  }

  dynamicSubjectsByClass = next;
  curriculumLoadedFromDb = loaded;
  rebuildCurriculumSnapshot();
  for (const listener of curriculumListeners) {
    listener();
  }
}

export function isDynamicCurriculumLoaded(): boolean {
  return curriculumLoadedFromDb;
}

export function subscribeCurriculumUpdates(listener: () => void): () => void {
  curriculumListeners.add(listener);
  return () => {
    curriculumListeners.delete(listener);
  };
}

function getCurriculumSnapshot(): ClassLevelCurriculum[] {
  return curriculumSnapshot;
}

export function useClassCurricula(): ClassLevelCurriculum[] {
  return useSyncExternalStore(
    subscribeCurriculumUpdates,
    getCurriculumSnapshot,
    getCurriculumSnapshot
  );
}

// ============================================================================
// TEACHER-CUSTOMIZABLE /100 MARK LIST BREAKDOWN STORE (subjectMarkSchemes)
// ============================================================================

export interface MarkSchemePreset {
  id: string;
  labelAm: string;
  items: MarkSchemeComponent[];
}

export const DEFAULT_MARK_SCHEME_PRESETS: MarkSchemePreset[] = [
  {
    id: 'standard_5_parts',
    labelAm: 'መደበኛ (40% ማጠቃለያ + 20% ወርሐዊ + 25% የቃል/ቤት ሥራ + 10% ክዊዝ + 5% ተገኝነት)',
    items: [
      { id: 'final_exam', labelAm: 'ማጠቃለያ ፈተና (Final)', maxPoints: 40 },
      { id: 'monthly_exam', labelAm: 'ወርሐዊ ፈተና', maxPoints: 20 },
      { id: 'oral_homework', labelAm: 'የቃል ጥያቄና የቤት ሥራ', maxPoints: 25 },
      { id: 'quiz', labelAm: 'ክዊዝ (Quiz)', maxPoints: 10 },
      { id: 'attendance', labelAm: 'ተገኝነት (Attendance)', maxPoints: 5 },
    ],
  },
  {
    id: 'midterm_split',
    labelAm: 'አጋማሽ እና ወርሐዊ (40% ማጠቃለያ + 20% አጋማሽ + 15% ወርሐዊ + 15% የቤት ሥራ + 10% ተገኝነት)',
    items: [
      { id: 'final_exam', labelAm: 'ማጠቃለያ ፈተና (Final)', maxPoints: 40 },
      { id: 'mid_exam', labelAm: 'አጋማሽ ፈተና (Midterm)', maxPoints: 20 },
      { id: 'monthly_exam', labelAm: 'ወርሐዊ ፈተና', maxPoints: 15 },
      { id: 'assignment', labelAm: 'የቤት ሥራ / ልምምድ', maxPoints: 15 },
      { id: 'attendance', labelAm: 'ተገኝነት (Attendance)', maxPoints: 10 },
    ],
  },
  {
    id: 'simple_3_parts',
    labelAm: 'ቀላል ክፍፍል (50% ማጠቃለያ + 30% ተከታታይ ምዘና + 20% ክዊዝና ተገኝነት)',
    items: [
      { id: 'final_exam', labelAm: 'ማጠቃለያ ፈተና (Final)', maxPoints: 50 },
      { id: 'continuous', labelAm: 'ተከታታይ ምዘና (ወርሐዊ/የቤት ሥራ)', maxPoints: 30 },
      { id: 'quiz_attendance', labelAm: 'ክዊዝ እና ተገኝነት', maxPoints: 20 },
    ],
  },
];

export function makeMarkSchemeDocId(
  classLevel: AgeGroup,
  subjectKey: AnnualSubjectKey
): string {
  return `${normalizeClassLevel(classLevel)}__${subjectKey}`;
}

let markSchemeSnapshot: Record<string, SubjectMarkScheme> = {};
const markSchemeListeners = new Set<() => void>();

export function syncDynamicMarkSchemes(docs: SubjectMarkScheme[]): void {
  const next: Record<string, SubjectMarkScheme> = {};
  for (const d of docs) {
    if (!CLASS_LEVEL_KEYS.includes(d.classLevel)) continue;
    const docId = makeMarkSchemeDocId(d.classLevel, d.subjectKey);
    next[docId] = {
      ...d,
      id: d.id || docId,
      items: Array.isArray(d.items) ? d.items : [],
    };
  }
  markSchemeSnapshot = next;
  for (const listener of markSchemeListeners) {
    listener();
  }
}

export function subscribeMarkSchemeUpdates(listener: () => void): () => void {
  markSchemeListeners.add(listener);
  return () => {
    markSchemeListeners.delete(listener);
  };
}

function getMarkSchemeSnapshot(): Record<string, SubjectMarkScheme> {
  return markSchemeSnapshot;
}

export function useSubjectMarkSchemes(): Record<string, SubjectMarkScheme> {
  return useSyncExternalStore(
    subscribeMarkSchemeUpdates,
    getMarkSchemeSnapshot,
    getMarkSchemeSnapshot
  );
}

export function getSubjectMarkScheme(
  classLevel: AgeGroup,
  subjectKey: AnnualSubjectKey,
  map: Record<string, SubjectMarkScheme> = markSchemeSnapshot
): SubjectMarkScheme | undefined {
  return map[makeMarkSchemeDocId(classLevel, subjectKey)];
}

export function computeComponentTotalScore(
  items: MarkSchemeComponent[],
  values: Record<string, number> | undefined
): number {
  if (!items || items.length === 0) return 0;
  let sum = 0;
  for (const item of items) {
    const raw = Number(values?.[item.id] ?? 0);
    if (Number.isFinite(raw)) {
      const clamped = Math.min(item.maxPoints, Math.max(0, raw));
      sum += clamped;
    }
  }
  return clampScore100(sum);
}

export function isValidSubjectKeyFormat(key: unknown): key is string {
  return (
    typeof key === 'string' &&
    key.length >= 2 &&
    key.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(key)
  );
}

export function makeShortSubjectLabel(labelAm: string): string {
  const clean = labelAm.trim().replace(/\s+/g, ' ');
  if (clean.length <= 16) return clean;
  return `${clean.slice(0, 14).trim()}…`;
}

function normalizeLabelForMatch(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function deterministicSubjectHash(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function resolveSubjectKeyFromLabel(
  labelAm: string,
  existingSubjects: AnnualSubjectDef[] = []
): AnnualSubjectKey {
  const norm = normalizeLabelForMatch(labelAm);
  const existingMatch = existingSubjects.find(
    (s) => normalizeLabelForMatch(s.labelAm) === norm
  );
  if (existingMatch) return existingMatch.key;

  for (const officialKey of OFFICIAL_SUBJECT_KEYS) {
    if (normalizeLabelForMatch(SUBJECT_CATALOG[officialKey].labelAm) === norm) {
      return officialKey;
    }
  }
  if (normalizeLabelForMatch(SUBJECT_CATALOG.christian_ethics.labelAm) === norm) {
    return 'christian_ethics';
  }

  for (const dyn of Object.values(dynamicSubjectLookup)) {
    if (normalizeLabelForMatch(dyn.labelAm) === norm) {
      return dyn.key;
    }
  }

  return `subj_${deterministicSubjectHash(norm)}`;
}

export function createCustomSubjectDef(
  input: {
    labelAm: string;
    descriptionAm?: string;
    key?: AnnualSubjectKey;
    code?: string;
    teacherUid?: string;
    teacherName?: string;
  },
  existingSubjects: AnnualSubjectDef[] = []
): ClassCurriculumSubject {
  const cleanLabel = input.labelAm.trim().replace(/\s+/g, ' ');
  const key =
    input.key && isValidSubjectKeyFormat(input.key)
      ? input.key
      : resolveSubjectKeyFromLabel(cleanLabel, existingSubjects);
  const catalogMatch = SUBJECT_CATALOG[key as OfficialSubjectKey];
  const cleanDesc =
    (input.descriptionAm || '').trim() ||
    catalogMatch?.descriptionAm ||
    `${cleanLabel} — በአስተዳዳሪ የተመደበ የክፍል ትምህርት`;
  const cleanTeacherUid = (input.teacherUid || '').trim();
  const cleanTeacherName = (input.teacherName || '').trim().replace(/\s+/g, ' ');
  return {
    key,
    code: input.code || String(existingSubjects.length + 1).padStart(2, '0'),
    labelAm: cleanLabel,
    shortLabelAm: catalogMatch?.shortLabelAm || makeShortSubjectLabel(cleanLabel),
    descriptionAm: cleanDesc,
    maxScore: 100,
    ...(cleanTeacherUid ? { teacherUid: cleanTeacherUid } : {}),
    ...(cleanTeacherName ? { teacherName: cleanTeacherName } : {}),
  };
}

export function normalizeClassLevel(level: AgeGroup | 'all'): ClassLevelKey {
  if (level === 'kedamay' || level === 'children') return 'kedamay';
  if (level === 'kaelay' || level === 'youth') return 'kaelay';
  if (level === 'salsay' || level === 'adult') return 'salsay';
  if (level === 'rabay') return 'rabay';
  return 'kedamay';
}

export function getClassCurriculum(
  classLevel: AgeGroup
): ClassLevelCurriculum {
  const normalized = normalizeClassLevel(classLevel);
  return (
    curriculumSnapshot.find((c) => c.key === normalized) || curriculumSnapshot[0]
  );
}

export function getSubjectsForClass(
  classLevel: 'all' | AgeGroup
): AnnualSubjectDef[] {
  if (classLevel === 'all') {
    const seen = new Set<string>();
    const list: AnnualSubjectDef[] = [];
    for (const cls of curriculumSnapshot) {
      for (const subj of cls.subjects) {
        if (!seen.has(subj.key)) {
          seen.add(subj.key);
          list.push(subj);
        }
      }
    }
    return list;
  }
  const normalized = normalizeClassLevel(classLevel);
  return curriculumSnapshot.find((c) => c.key === normalized)?.subjects || [];
}

export function getSubjectDef(key: AnnualSubjectKey): AnnualSubjectDef | undefined {
  return dynamicSubjectLookup[key] || SUBJECT_CATALOG[key as OfficialSubjectKey];
}

export function getSubjectLabel(key: AnnualSubjectKey): string {
  return (
    dynamicSubjectLookup[key]?.labelAm ||
    SUBJECT_CATALOG[key as OfficialSubjectKey]?.labelAm ||
    key
  );
}

export function getSubjectShortLabel(key: AnnualSubjectKey): string {
  return (
    dynamicSubjectLookup[key]?.shortLabelAm ||
    SUBJECT_CATALOG[key as OfficialSubjectKey]?.shortLabelAm ||
    key
  );
}

export function subjectToTeachingCategory(
  subject: AnnualSubjectKey
): TeachingCategory {
  if (
    subject === 'bible_study' ||
    subject === 'matthew_andemta' ||
    subject === 'john_andemta_1' ||
    subject === 'john_andemta_2' ||
    subject === 'scripture'
  ) {
    return 'scripture';
  }
  if (
    subject === 'church_history' ||
    subject === 'ethiopian_church_history' ||
    subject === 'world_church_history'
  ) {
    return 'history';
  }
  if (subject === 'christian_ethics') {
    return 'christian_life';
  }
  const label = getSubjectLabel(subject);
  if (
    label.includes('መጽሐፍ ቅዱስ') ||
    label.includes('ወንጌል') ||
    label.includes('አንድምታ')
  ) {
    return 'scripture';
  }
  if (label.includes('ታሪክ')) {
    return 'history';
  }
  if (label.includes('ሥነ ምግባር')) {
    return 'christian_life';
  }
  return 'doctrine';
}

export function doesTeachingBelongToSubject(
  item: Pick<Teaching, 'subject' | 'category' | 'titleAm' | 'summaryAm'>,
  subjectKey: AnnualSubjectKey
): boolean {
  if (item.subject) {
    if (item.subject === subjectKey) return true;
    if (item.subject === 'scripture' && subjectKey === 'bible_study') return true;
    if (item.subject === 'liturgy_geez' && subjectKey === 'geez') return true;
    return false;
  }

  const hay = `${item.titleAm} ${item.summaryAm}`.toLowerCase();
  if (subjectKey === 'geez' || subjectKey === 'liturgy_geez') {
    return hay.includes('ግእዝ') || hay.includes('ግዕዝ') || hay.includes('ልሳነ');
  }
  if (subjectKey === 'doctrine') {
    if (hay.includes('ግእዝ') || hay.includes('ግዕዝ')) return false;
    return item.category === 'doctrine' || item.category === 'christian_life';
  }
  if (subjectKey === 'bible_study' || subjectKey === 'scripture') {
    return item.category === 'scripture';
  }
  if (subjectKey === 'church_history') {
    return item.category === 'history';
  }
  if (subjectKey === 'matthew_andemta') {
    return hay.includes('ማቴዎስ') || item.category === 'scripture';
  }
  if (subjectKey === 'ethiopian_church_history') {
    return hay.includes('ኢትዮጵያ') || item.category === 'history';
  }
  if (subjectKey === 'world_church_history') {
    return hay.includes('ዓለም') || item.category === 'history';
  }
  if (subjectKey === 'mysteries') {
    return (
      hay.includes('ምስጢር') ||
      hay.includes('ምሥጢር') ||
      item.category === 'doctrine'
    );
  }
  if (subjectKey === 'john_andemta_1' || subjectKey === 'john_andemta_2') {
    return hay.includes('ዮሐንስ') || item.category === 'scripture';
  }
  const label = getSubjectLabel(subjectKey).toLowerCase();
  if (label && label !== subjectKey.toLowerCase() && hay.includes(label)) {
    return true;
  }
  return false;
}

export function createEmptySubjectScores(
  classLevel: AgeGroup = 'kedamay'
): SubjectScoresMap {
  const subjects = getSubjectsForClass(classLevel);
  const scores: SubjectScoresMap = {};
  for (const subj of subjects) {
    scores[subj.key] = 0;
  }
  return scores;
}

export function clampScore100(value: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, Math.round(num * 10) / 10));
}

export function computeScoreOutOf100(
  rawScore: number,
  totalPoints: number
): number {
  if (!Number.isFinite(totalPoints) || totalPoints <= 0) return 0;
  const scaled = (Math.max(0, rawScore) / totalPoints) * 100;
  return Math.min(100, Math.max(0, Math.round(scaled)));
}

export function computeAnnualSummary(
  scores: SubjectScoresMap,
  classLevel: AgeGroup = 'kedamay'
) {
  const classSubjects = getSubjectsForClass(classLevel);
  const effectiveKeys: AnnualSubjectKey[] =
    classSubjects.length > 0
      ? classSubjects.map((s) => s.key)
      : (Object.keys(scores || {}).filter(
          (k) => typeof scores[k as AnnualSubjectKey] === 'number'
        ) as AnnualSubjectKey[]);

  if (effectiveKeys.length === 0) {
    return {
      totalScore: 0,
      maxTotalScore: 0,
      subjectCount: 0,
      averageOutOf100: 0,
      passedSubjects: 0,
      isPassing: false,
    };
  }

  const values = effectiveKeys.map((k) => clampScore100(scores[k] ?? 0));
  const totalScore = Math.round(values.reduce((acc, v) => acc + v, 0) * 10) / 10;
  const subjectCount = effectiveKeys.length;
  const maxTotalScore = subjectCount * 100;
  const averageOutOf100 = Math.round((totalScore / subjectCount) * 10) / 10;
  const passedSubjects = values.filter((v) => v >= 50).length;
  const isPassing = averageOutOf100 >= 50;
  return {
    totalScore,
    maxTotalScore,
    subjectCount,
    averageOutOf100,
    passedSubjects,
    isPassing,
  };
}

export function getGradeStatusLabel(averageOutOf100: number): {
  labelAm: string;
  tone: 'emerald' | 'blue' | 'amber' | 'red';
} {
  if (averageOutOf100 >= 85) {
    return { labelAm: 'በከፍተኛ ብልጫ አልፏል', tone: 'emerald' };
  }
  if (averageOutOf100 >= 65) {
    return { labelAm: 'በጥሩ ውጤት አልፏል', tone: 'blue' };
  }
  if (averageOutOf100 >= 50) {
    return { labelAm: 'አልፏል', tone: 'amber' };
  }
  return { labelAm: 'ማሻሻያ / ድጋሚ', tone: 'red' };
}
