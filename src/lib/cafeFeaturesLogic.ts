import type { Cafe, CafeFeatureCode, CafeHours, CafeSmokingPolicy, Language } from '../types';

export type CafeFeatureCategoryKey =
  | 'place'
  | 'work_study'
  | 'coffee'
  | 'services'
  | 'entertainment';

export interface CafeFeatureDefinition {
  code: CafeFeatureCode;
  category: CafeFeatureCategoryKey;
  labels: Record<Language, string>;
}

export const CAFE_FEATURE_DEFINITIONS: readonly CafeFeatureDefinition[] = [
  // Place (8)
  { code: 'garden', category: 'place', labels: { ar: 'حديقة', ku: 'باخچە', en: 'Garden' } },
  { code: 'outdoor_seating', category: 'place', labels: { ar: 'جلسات خارجية', ku: 'دانیشتنی دەرەوە', en: 'Outdoor Seating' } },
  { code: 'parking', category: 'place', labels: { ar: 'موقف سيارات', ku: 'پارکینگی ئۆتۆمبێل', en: 'Parking' } },
  { code: 'family_section', category: 'place', labels: { ar: 'قسم عوائل', ku: 'بەشی خێزان', en: 'Family Section' } },
  { code: 'kids_area', category: 'place', labels: { ar: 'ألعاب أطفال', ku: 'یاری منداڵان', en: 'Kids Area' } },
  { code: 'private_rooms', category: 'place', labels: { ar: 'غرف خاصة', ku: 'ژووری تایبەت', en: 'Private Rooms' } },
  { code: 'prayer_room', category: 'place', labels: { ar: 'مصلى', ku: 'نوێژگە', en: 'Prayer Room' } },
  { code: 'wheelchair', category: 'place', labels: { ar: 'مناسب للكراسي المتحركة', ku: 'گونجاو بۆ کورسی کەمئەندامان', en: 'Wheelchair Accessible' } },
  // Study & Work (4)
  { code: 'wifi', category: 'work_study', labels: { ar: 'واي فاي', ku: 'وای فای', en: 'Wi-Fi' } },
  { code: 'power_outlets', category: 'work_study', labels: { ar: 'نقاط كهرباء', ku: 'پلاکی کارەبا', en: 'Power Outlets' } },
  { code: 'quiet_study', category: 'work_study', labels: { ar: 'مكان هادئ للدراسة', ku: 'شوێنی ئارام بۆ خوێندن', en: 'Quiet Study Area' } },
  { code: 'meeting_room', category: 'work_study', labels: { ar: 'غرفة اجتماعات', ku: 'ژووری کۆبوونەوە', en: 'Meeting Room' } },
  // Coffee (7)
  { code: 'specialty_coffee', category: 'coffee', labels: { ar: 'قهوة مختصة', ku: 'قاوەی تایبەت', en: 'Specialty Coffee' } },
  { code: 'v60', category: 'coffee', labels: { ar: 'تقطير V60', ku: 'V60 دڵۆپاندن', en: 'V60 Pour-Over' } },
  { code: 'espresso', category: 'coffee', labels: { ar: 'إسبريسو', ku: 'ئێسپرێسۆ', en: 'Espresso' } },
  { code: 'cold_brew', category: 'coffee', labels: { ar: 'كولد برو', ku: 'کۆڵد برۆ', en: 'Cold Brew' } },
  { code: 'decaf', category: 'coffee', labels: { ar: 'بدون كافيين', ku: 'بێ کافایین', en: 'Decaf' } },
  { code: 'plant_milk', category: 'coffee', labels: { ar: 'حليب نباتي', ku: 'شیری ڕووەکی', en: 'Plant Milk' } },
  { code: 'beans_retail', category: 'coffee', labels: { ar: 'يبيع بن', ku: 'فرۆشتنی دەنکە قاوە', en: 'Sells Coffee Beans' } },
  // Services (6)
  { code: 'food', category: 'services', labels: { ar: 'أكل', ku: 'خواردن', en: 'Food' } },
  { code: 'desserts', category: 'services', labels: { ar: 'حلويات', ku: 'شیرینی', en: 'Desserts' } },
  { code: 'delivery', category: 'services', labels: { ar: 'توصيل', ku: 'گەیاندن', en: 'Delivery' } },
  { code: 'drive_thru', category: 'services', labels: { ar: 'طلب من السيارة', ku: 'داواکردن لە ئۆتۆمبێلەوە', en: 'Drive-Thru' } },
  { code: 'card_payment', category: 'services', labels: { ar: 'دفع بالبطاقة', ku: 'پارەدان بە کارت', en: 'Card Payment' } },
  { code: 'reservation', category: 'services', labels: { ar: 'حجز', ku: 'حیجزکردن', en: 'Reservation' } },
  // Entertainment (3)
  { code: 'board_games', category: 'entertainment', labels: { ar: 'ألعاب طاولة', ku: 'یاری مێز', en: 'Board Games' } },
  { code: 'sports_screens', category: 'entertainment', labels: { ar: 'شاشات مباريات', ku: 'شاشەی یارییەکان', en: 'Sports Screens' } },
  { code: 'shisha', category: 'entertainment', labels: { ar: 'أركيلة', ku: 'نێرگەلە', en: 'Shisha' } },
] as const;

export const CAFE_FEATURE_CATEGORY_ORDER: readonly CafeFeatureCategoryKey[] = [
  'place',
  'work_study',
  'coffee',
  'services',
  'entertainment',
] as const;

export const CAFE_FEATURE_CATEGORY_LABELS: Record<CafeFeatureCategoryKey, Record<Language, string>> = {
  place: { ar: 'المكان', ku: 'شوێن', en: 'Place' },
  work_study: { ar: 'الدراسة والعمل', ku: 'خوێندن و کار', en: 'Study & Work' },
  coffee: { ar: 'القهوة', ku: 'قاوە', en: 'Coffee' },
  services: { ar: 'الخدمات', ku: 'خزمەتگوزارییەکان', en: 'Services' },
  entertainment: { ar: 'الترفيه', ku: 'کاتبەسەربردن', en: 'Entertainment' },
};

export const CAFE_FEATURE_CODE_SET: ReadonlySet<string> = new Set(
  CAFE_FEATURE_DEFINITIONS.map((d) => d.code)
);

export const CAFE_SMOKING_OPTIONS: readonly {
  value: CafeSmokingPolicy;
  labels: Record<Language, string>;
}[] = [
  { value: 'none', labels: { ar: 'ممنوع التدخين', ku: 'جگەرەکێشان قەدەغەیە', en: 'No Smoking' } },
  { value: 'outdoor', labels: { ar: 'التدخين بالخارج فقط', ku: 'تەنها لە دەرەوە', en: 'Outdoor Only' } },
  { value: 'separate', labels: { ar: 'قسم منفصل للتدخين', ku: 'بەشی جیاواز بۆ جگەرەکێشان', en: 'Separate Smoking Area' } },
  { value: 'allowed', labels: { ar: 'التدخين مسموح', ku: 'جگەرەکێشان ڕێگەپێدراوە', en: 'Smoking Allowed' } },
] as const;

export const CAFE_SMOKING_SET: ReadonlySet<string> = new Set([
  'none',
  'outdoor',
  'separate',
  'allowed',
]);

/** Weekday labels ordered Saturday (0) -> Friday (6), matching firestore.rules hours[0..6]. */
export const CAFE_WEEKDAY_LABELS: readonly Record<Language, string>[] = [
  { ar: 'السبت', ku: 'شەممە', en: 'Saturday' },
  { ar: 'الأحد', ku: 'یەکشەممە', en: 'Sunday' },
  { ar: 'الاثنين', ku: 'دووشەممە', en: 'Monday' },
  { ar: 'الثلاثاء', ku: 'سێشەممە', en: 'Tuesday' },
  { ar: 'الأربعاء', ku: 'چوارشەممە', en: 'Wednesday' },
  { ar: 'الخميس', ku: 'پێنجشەممە', en: 'Thursday' },
  { ar: 'الجمعة', ku: 'هەینی', en: 'Friday' },
] as const;

export const EMPTY_CAFE_HOURS: CafeHours = ['', '', '', '', '', '', ''];

/** Exact regex matching firestore.rules v10 `isValidHoursDay`. */
export const HOURS_DAY_REGEX =
  /^(|closed|24h|([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9])$/;

export function isValidHoursDayValue(value: unknown): value is string {
  return typeof value === 'string' && HOURS_DAY_REGEX.test(value);
}

/**
 * Sanitizes features list: strips unknown codes, deduplicates preserving order, max 30.
 */
export function sanitizeCafeFeatures(raw: unknown): CafeFeatureCode[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<CafeFeatureCode>();
  const out: CafeFeatureCode[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!CAFE_FEATURE_CODE_SET.has(trimmed)) continue;
    const code = trimmed as CafeFeatureCode;
    if (seen.has(code)) continue;
    seen.add(code);
    out.push(code);
    if (out.length >= 30) break;
  }
  return out;
}

/**
 * Sanitizes smoking policy: returns valid policy or undefined (never invents 'none').
 */
export function sanitizeCafeSmoking(raw: unknown): CafeSmokingPolicy | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (CAFE_SMOKING_SET.has(trimmed)) return trimmed as CafeSmokingPolicy;
  return undefined;
}

/**
 * Sanitizes 7-day hours array (Saturday..Friday).
 * Rejects/ignores any array whose length != 7 or where any element fails HOURS_DAY_REGEX.
 * Returns undefined if invalid or if all 7 days are empty.
 */
export function sanitizeCafeHours(raw: unknown): CafeHours | undefined {
  if (!Array.isArray(raw) || raw.length !== 7) return undefined;
  const cleaned: string[] = [];
  let hasAny = false;
  for (const entry of raw) {
    if (!isValidHoursDayValue(entry)) return undefined;
    if (entry !== '') hasAny = true;
    cleaned.push(entry);
  }
  if (!hasAny) return undefined;
  return cleaned as CafeHours;
}

export function hasAnyCafeHours(hours?: CafeHours | null): hours is CafeHours {
  if (!hours || hours.length !== 7) return false;
  return hours.some((day) => day !== '' && isValidHoursDayValue(day));
}

export function hasAnyCafeFeaturesInfo(
  cafe: Pick<Cafe, 'features' | 'smoking' | 'hours'> | null | undefined
): boolean {
  if (!cafe) return false;
  if (Array.isArray(cafe.features) && cafe.features.length > 0) return true;
  if (cafe.smoking && CAFE_SMOKING_SET.has(cafe.smoking)) return true;
  if (hasAnyCafeHours(cafe.hours)) return true;
  return false;
}

export function getCafeFeatureLabel(code: CafeFeatureCode, lang: Language = 'ar'): string {
  const found = CAFE_FEATURE_DEFINITIONS.find((d) => d.code === code);
  return found ? found.labels[lang] || found.labels.ar : code;
}

export function getCafeSmokingLabel(policy: CafeSmokingPolicy, lang: Language = 'ar'): string {
  const found = CAFE_SMOKING_OPTIONS.find((o) => o.value === policy);
  return found ? found.labels[lang] || found.labels.ar : policy;
}

export function formatHoursDayDisplay(
  dayValue: string,
  lang: Language = 'ar'
): string {
  if (!dayValue) {
    return lang === 'en' ? 'Not set' : lang === 'ku' ? 'دیاری نەکراوە' : 'غير محدد';
  }
  if (dayValue === 'closed') {
    return lang === 'en' ? 'Closed' : lang === 'ku' ? 'داخراوە' : 'مغلق';
  }
  if (dayValue === '24h') {
    return lang === 'en' ? 'Open 24h' : lang === 'ku' ? '٢٤ کاتژمێر کراوەیە' : 'مفتوح 24 ساعة';
  }
  return dayValue.replace('-', ' – ');
}

function parseTimeRangeMinutes(value: string): { startMin: number; endMin: number } | null {
  const m = /^([01][0-9]|2[0-3]):([0-5][0-9])-([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(value);
  if (!m) return null;
  const startMin = Number(m[1]) * 60 + Number(m[2]);
  const endMin = Number(m[3]) * 60 + Number(m[4]);
  return { startMin, endMin };
}

const WEEKDAY_SHORT_TO_INDEX: Record<string, number> = {
  Sat: 0,
  Sun: 1,
  Mon: 2,
  Tue: 3,
  Wed: 4,
  Thu: 5,
  Fri: 6,
};

/**
 * Extracts Baghdad (Asia/Baghdad, UTC+3) weekday index (0=Sat..6=Fri) and minutes since midnight (0..1439).
 */
export function getBaghdadClockParts(now: Date = new Date()): {
  dayIndex: number;
  minutesSinceMidnight: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Baghdad',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const weekdayStr = parts.find((p) => p.type === 'weekday')?.value || 'Sat';
    const hourStr = parts.find((p) => p.type === 'hour')?.value || '00';
    const minuteStr = parts.find((p) => p.type === 'minute')?.value || '00';
    const hour = Number(hourStr) % 24;
    const minute = Number(minuteStr) % 60;
    return {
      dayIndex: WEEKDAY_SHORT_TO_INDEX[weekdayStr] ?? 0,
      minutesSinceMidnight: hour * 60 + minute,
    };
  } catch {
    // Deterministic fallback: Asia/Baghdad is fixed UTC+3 (no DST)
    const baghdadMs = now.getTime() + 3 * 60 * 60 * 1000;
    const d = new Date(baghdadMs);
    // JS getUTCDay(): 0=Sun..6=Sat -> convert to 0=Sat, 1=Sun..6=Fri
    const dayIndex = (d.getUTCDay() + 1) % 7;
    return {
      dayIndex,
      minutesSinceMidnight: d.getUTCHours() * 60 + d.getUTCMinutes(),
    };
  }
}

export interface CafeOpenStatus {
  status: 'open' | 'closed' | 'unknown';
  isOpen: boolean;
  todayIndex: number;
  todayHours: string;
}

/**
 * Computes whether a cafe is currently open in Asia/Baghdad time.
 * Supports overnight shifts (e.g. 08:00-01:00 -> 00:30 follows previous day's schedule).
 * Cafes without defined hours return status='unknown' and isOpen=false.
 */
export function getCafeOpenStatus(
  hours?: CafeHours | null,
  now: Date = new Date()
): CafeOpenStatus {
  const { dayIndex, minutesSinceMidnight } = getBaghdadClockParts(now);
  if (!hasAnyCafeHours(hours)) {
    return { status: 'unknown', isOpen: false, todayIndex: dayIndex, todayHours: '' };
  }

  const todayVal = hours[dayIndex] || '';
  const prevIdx = (dayIndex + 6) % 7;
  const prevVal = hours[prevIdx] || '';

  // 1. Check previous day's overnight shift crossing midnight (e.g. 08:00-01:00 at 00:30)
  const prevRange = parseTimeRangeMinutes(prevVal);
  if (prevRange && prevRange.endMin < prevRange.startMin && minutesSinceMidnight < prevRange.endMin) {
    return { status: 'open', isOpen: true, todayIndex: dayIndex, todayHours: todayVal };
  }

  // 2. Check today's schedule
  if (todayVal === '24h') {
    return { status: 'open', isOpen: true, todayIndex: dayIndex, todayHours: todayVal };
  }
  if (todayVal === 'closed') {
    return { status: 'closed', isOpen: false, todayIndex: dayIndex, todayHours: todayVal };
  }
  if (!todayVal) {
    return { status: 'unknown', isOpen: false, todayIndex: dayIndex, todayHours: '' };
  }

  const todayRange = parseTimeRangeMinutes(todayVal);
  if (!todayRange) {
    return { status: 'unknown', isOpen: false, todayIndex: dayIndex, todayHours: todayVal };
  }

  if (todayRange.endMin > todayRange.startMin) {
    const isOpen =
      minutesSinceMidnight >= todayRange.startMin && minutesSinceMidnight < todayRange.endMin;
    return {
      status: isOpen ? 'open' : 'closed',
      isOpen,
      todayIndex: dayIndex,
      todayHours: todayVal,
    };
  }

  if (todayRange.endMin < todayRange.startMin) {
    // Overnight shift starting today (e.g. 08:00-01:00 -> open from 08:00 until 23:59 today)
    const isOpen = minutesSinceMidnight >= todayRange.startMin;
    return {
      status: isOpen ? 'open' : 'closed',
      isOpen,
      todayIndex: dayIndex,
      todayHours: todayVal,
    };
  }

  // start === end (e.g. 00:00-00:00) is not open unless explicitly '24h'
  return { status: 'closed', isOpen: false, todayIndex: dayIndex, todayHours: todayVal };
}

/**
 * Arabic + English search normalization:
 * - Removes Arabic diacritics/tashkeel & tatweel
 * - Normalizes أ / إ / آ / ٱ -> ا
 * - Normalizes ة -> ه
 * - Normalizes ى -> ي
 * - Lowercases Latin letters & collapses whitespace
 */
export function normalizeCafeSearchText(input: string): string {
  return (input || '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesCafeSearch(
  cafe: Pick<Cafe, 'name' | 'neighborhood' | 'governorate'>,
  rawQuery: string
): boolean {
  const q = normalizeCafeSearchText(rawQuery);
  if (!q) return true;
  const tokens = q.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = normalizeCafeSearchText(
    `${cafe.name || ''} ${cafe.neighborhood || ''} ${cafe.governorate || ''}`
  );
  return tokens.every((tok) => haystack.includes(tok));
}

export interface CafeFilterCriteria {
  query: string;
  features: CafeFeatureCode[];
  noSmokingOnly: boolean;
  openNowOnly: boolean;
}

export const EMPTY_CAFE_FILTER_CRITERIA: CafeFilterCriteria = {
  query: '',
  features: [],
  noSmokingOnly: false,
  openNowOnly: false,
};

export function hasActiveCafeFilters(criteria: CafeFilterCriteria): boolean {
  return (
    criteria.query.trim().length > 0 ||
    criteria.features.length > 0 ||
    criteria.noSmokingOnly ||
    criteria.openNowOnly
  );
}

export function countActiveCafeFilterChips(criteria: CafeFilterCriteria): number {
  return (
    criteria.features.length +
    (criteria.noSmokingOnly ? 1 : 0) +
    (criteria.openNowOnly ? 1 : 0)
  );
}

/**
 * Client-side multi-filter evaluation (zero Firestore reads):
 * - All selected features must be present (AND)
 * - noSmokingOnly requires smoking === 'none' strictly
 * - openNowOnly requires getCafeOpenStatus(cafe.hours, now).isOpen === true
 */
export function filterCafesByCriteria<T extends Pick<Cafe, 'name' | 'neighborhood' | 'governorate' | 'features' | 'smoking' | 'hours'>>(
  cafes: readonly T[],
  criteria: CafeFilterCriteria,
  now: Date = new Date()
): T[] {
  const normalizedQuery = normalizeCafeSearchText(criteria.query);
  const queryTokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
  return cafes.filter((cafe) => {
    if (queryTokens.length > 0) {
      const haystack = normalizeCafeSearchText(
        `${cafe.name || ''} ${cafe.neighborhood || ''} ${cafe.governorate || ''}`
      );
      for (const tok of queryTokens) {
        if (!haystack.includes(tok)) return false;
      }
    }

    if (criteria.openNowOnly && !getCafeOpenStatus(cafe.hours, now).isOpen) {
      return false;
    }

    if (criteria.noSmokingOnly && cafe.smoking !== 'none') {
      return false;
    }

    if (criteria.features.length > 0) {
      const cafeFeats = Array.isArray(cafe.features) ? cafe.features : [];
      for (const reqFeature of criteria.features) {
        if (!cafeFeats.includes(reqFeature)) return false;
      }
    }

    return true;
  });
}

export interface CafeFilterOptionCounts {
  features: Record<CafeFeatureCode, number>;
  noSmoking: number;
  openNow: number;
}

/**
 * Computes live match counts for each filter option within the given cafe set
 * (e.g. cafes already narrowed by governorate and search query).
 */
export function computeCafeFilterOptionCounts<
  T extends Pick<Cafe, 'name' | 'neighborhood' | 'governorate' | 'features' | 'smoking' | 'hours'>
>(cafes: readonly T[], criteria: CafeFilterCriteria, now: Date = new Date()): CafeFilterOptionCounts {
  const searchFiltered = criteria.query.trim()
    ? cafes.filter((c) => matchesCafeSearch(c, criteria.query))
    : cafes;

  const featuresCounts = {} as Record<CafeFeatureCode, number>;
  for (const def of CAFE_FEATURE_DEFINITIONS) {
    const nextFeatures = criteria.features.includes(def.code)
      ? criteria.features
      : [...criteria.features, def.code];
    featuresCounts[def.code] = filterCafesByCriteria(
      searchFiltered,
      { ...criteria, query: '', features: nextFeatures },
      now
    ).length;
  }

  const noSmoking = filterCafesByCriteria(
    searchFiltered,
    { ...criteria, query: '', noSmokingOnly: true },
    now
  ).length;

  const openNow = filterCafesByCriteria(
    searchFiltered,
    { ...criteria, query: '', openNowOnly: true },
    now
  ).length;

  return {
    features: featuresCounts,
    noSmoking,
    openNow,
  };
}

/**
 * Quick filter buttons shown above the cafes list (scrollable row).
 */
export type QuickFilterItem =
  | { kind: 'open_now' }
  | { kind: 'no_smoking' }
  | { kind: 'feature'; code: CafeFeatureCode };

export const CAFE_QUICK_FILTERS: readonly QuickFilterItem[] = [
  { kind: 'open_now' },
  { kind: 'feature', code: 'specialty_coffee' },
  { kind: 'feature', code: 'v60' },
  { kind: 'feature', code: 'parking' },
  { kind: 'feature', code: 'kids_area' },
  { kind: 'feature', code: 'family_section' },
  { kind: 'feature', code: 'garden' },
  { kind: 'no_smoking' },
] as const;

/**
 * Parses URL search params (?f=parking,v60&q=...&open=1&nosmoke=1) into CafeFilterCriteria.
 * Silently ignores any unknown feature codes.
 */
export function parseCafeFiltersFromSearch(search: string): CafeFilterCriteria {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const q = (params.get('q') || '').slice(0, 120);
  const rawFeatures = (params.get('f') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const features = sanitizeCafeFeatures(rawFeatures);
  const openNowOnly = params.get('open') === '1' || params.get('open') === 'true';
  const noSmokingOnly = params.get('nosmoke') === '1' || params.get('nosmoke') === 'true';
  return {
    query: q,
    features,
    noSmokingOnly,
    openNowOnly,
  };
}

/**
 * Serializes CafeFilterCriteria into a shareable URL query string (without leading '?').
 */
export function buildCafeFiltersSearch(criteria: CafeFilterCriteria): string {
  const params = new URLSearchParams();
  const cleanFeatures = sanitizeCafeFeatures(criteria.features);
  if (cleanFeatures.length > 0) {
    params.set('f', cleanFeatures.join(','));
  }
  if (criteria.openNowOnly) {
    params.set('open', '1');
  }
  if (criteria.noSmokingOnly) {
    params.set('nosmoke', '1');
  }
  const cleanQ = criteria.query.trim().slice(0, 120);
  if (cleanQ) {
    params.set('q', cleanQ);
  }
  return params.toString();
}
