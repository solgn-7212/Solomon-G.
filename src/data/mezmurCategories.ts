import { Language, Mezmur, MezmurCategory } from '../types';

export interface MezmurCategoryDef {
  key: Exclude<MezmurCategory, 'kidus_mikael' | 'custom'>;
  labelAm: string;
  labelEn: string;
}

export const PRIMARY_MEZMUR_CATEGORIES: MezmurCategoryDef[] = [
  { key: 'amlak', labelAm: 'ለአምላክ የሚዘመሩ', labelEn: 'Hymns to God' },
  { key: 'melaekt', labelAm: 'የመላእክት መዝሙሮች', labelEn: 'Hymns of the Angels' },
  { key: 'emebetachin', labelAm: 'የእመቤታችን መዝሙሮች', labelEn: 'Hymns of St. Mary' },
  { key: 'semaetat', labelAm: 'የሰማዕታት መዝሙሮች', labelEn: 'Hymns of the Martyrs' },
  { key: 'tsadkan', labelAm: 'የጻድቃን መዝሙሮች', labelEn: 'Hymns of the Righteous' },
  { key: 'nebiyat', labelAm: 'የነቢያት መዝሙሮች', labelEn: 'Hymns of the Prophets' },
  { key: 'misgana', labelAm: 'የምስጋና መዝሙሮች', labelEn: 'Thanksgiving Hymns' },
  { key: 'timket', labelAm: 'የጥምቀት መዝሙሮች', labelEn: 'Epiphany (Timket) Hymns' },
  { key: 'nisiha', labelAm: 'የንስሐ መዝሙሮች', labelEn: 'Repentance Hymns' },
  { key: 'gena', labelAm: 'የገና መዝሙሮች', labelEn: 'Nativity (Gena) Hymns' },
  { key: 'tinsae', labelAm: 'የትንሣኤ መዝሙሮች', labelEn: 'Resurrection (Tinsae) Hymns' },
  { key: 'tsom', labelAm: 'የጾም መዝሙሮች', labelEn: 'Lenten Hymns' },
  { key: 'yezewetir', labelAm: 'የዘወትር መዝሙሮች', labelEn: 'Daily Praise Hymns' },
];

export const ALL_MEZMUR_CATEGORIES: MezmurCategory[] = [
  'amlak',
  'melaekt',
  'emebetachin',
  'semaetat',
  'tsadkan',
  'nebiyat',
  'misgana',
  'timket',
  'nisiha',
  'gena',
  'tinsae',
  'kidus_mikael',
  'tsom',
  'yezewetir',
  'custom',
];

export const CUSTOM_MEZMUR_CAT_STORAGE_KEY = 'dtkm_custom_mezmur_categories_v1';

export function loadSavedCustomMezmurCategories(): string[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_MEZMUR_CAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length >= 2)
      .map((x) => x.trim());
  } catch {
    return [];
  }
}

export function saveCustomMezmurCategory(label: string): string[] {
  const clean = label.trim().slice(0, 80);
  if (clean.length < 2) return loadSavedCustomMezmurCategories();
  const existing = loadSavedCustomMezmurCategories();
  const merged = Array.from(new Set([...existing, clean]));
  try {
    window.localStorage.setItem(CUSTOM_MEZMUR_CAT_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
}

/**
 * Normalizes legacy category keys so existing St. Michael hymns (`kidus_mikael`)
 * integrate seamlessly into `melaekt` (የመላእክት መዝሙሮች).
 */
export function normalizeMezmurCategory(
  category: MezmurCategory
): Exclude<MezmurCategory, 'kidus_mikael'> {
  if (category === 'kidus_mikael') return 'melaekt';
  return category;
}

/**
 * Returns a stable token for grouping/filtering:
 * - built-in categories -> normalized key (e.g. 'melaekt', 'amlak')
 * - custom categories -> 'custom::Label'
 */
export function getMezmurFilterToken(
  item: Pick<Mezmur, 'category' | 'customCategoryAm'>
): string {
  if (item.category === 'custom') {
    const customLabel = (item.customCategoryAm || '').trim();
    return customLabel ? `custom::${customLabel}` : 'custom::ሌላ ምድብ';
  }
  return normalizeMezmurCategory(item.category);
}

export function getMezmurCategoryLabel(
  item: Pick<Mezmur, 'category' | 'customCategoryAm'>,
  lang: Language = 'am'
): string {
  if (item.category === 'custom') {
    const custom = (item.customCategoryAm || '').trim();
    return custom || (lang === 'en' ? 'Other' : 'ሌላ ምድብ');
  }
  const normalized = normalizeMezmurCategory(item.category);
  const found = PRIMARY_MEZMUR_CATEGORIES.find((c) => c.key === normalized);
  if (found) return lang === 'en' ? found.labelEn : found.labelAm;
  return item.category;
}

export function getMezmurCategoryLabelByKey(
  category: MezmurCategory,
  lang: Language = 'am',
  customLabel?: string
): string {
  return getMezmurCategoryLabel({ category, customCategoryAm: customLabel }, lang);
}
