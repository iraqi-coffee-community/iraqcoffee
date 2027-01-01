import {
  AdminAccessProfile,
  AdminPanelTab,
  AdminPermission,
  BrewMethod,
  Cafe,
  CafeRating,
  CommunityPost,
  Crop,
  CropRoastLevel,
  CropSuitableFor,
  JobPosting,
  Member,
  MemberLevel,
  PassportStamp,
  PersonalBean,
  PersonalBeanRecipe,
  Recipe,
  Roastery,
  Supplier,
  TastingJournalEntry,
  UsedListing,
  UserRoleMode,
} from '../types';
import { GLOSSARY_TERMS, GlossaryTerm } from './constants';
import { getBaghdadDateIso } from './dateUtils';

/**
 * Validates Iraqi mobile numbers: 11 digits starting with 07 (e.g. 07701234567).
 */
export function validateIraqiPhone(phone: string): { valid: boolean; error?: string; normalized: string } {
  const digits = phone.replace(/[\s\-()]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!digits) {
    return { valid: false, error: 'رقم الهاتف مطلوب لإكمال التسجيل.', normalized: '' };
  }
  if (!/^07\d{9}$/.test(digits)) {
    return {
      valid: false,
      error: 'يرجى إدخال رقم عراقي صحيح يبدأ بـ 07 ويتكون من 11 رقماً (مثال: 07701234567).',
      normalized: digits,
    };
  }
  return { valid: true, normalized: digits };
}

/**
 * Formats Iraqi Dinar prices like "18,000 د.ع".
 */
export function formatIQD(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${rounded.toLocaleString('en-US')} د.ع`;
}

/**
 * Formats sequential member number as IQC-000001.
 */
export function formatMemberNumber(sequence: number): string {
  const safe = Math.max(1, Math.floor(sequence));
  return `IQC-${String(safe).padStart(6, '0')}`;
}

/**
 * Computes member level and progress from points.
 * مبتدئ (0-99) → متمرس (100-299) → محترف (300-699) → خبير (700+)
 */
export function getLevelFromPoints(points: number): {
  level: MemberLevel;
  nextLevel?: MemberLevel;
  nextThreshold?: number;
  progressPct: number;
} {
  const p = Math.max(0, points);
  if (p < 100) {
    return { level: 'مبتدئ', nextLevel: 'متمرس', nextThreshold: 100, progressPct: Math.round((p / 100) * 100) };
  }
  if (p < 300) {
    return { level: 'متمرس', nextLevel: 'محترف', nextThreshold: 300, progressPct: Math.round(((p - 100) / 200) * 100) };
  }
  if (p < 700) {
    return { level: 'محترف', nextLevel: 'خبير', nextThreshold: 700, progressPct: Math.round(((p - 300) / 400) * 100) };
  }
  return { level: 'خبير', progressPct: 100 };
}

export function isMemberPremium(member: Member, referenceDate = new Date()): boolean {
  if (!member.premiumUntil) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(member.premiumUntil)) {
    return member.premiumUntil >= getBaghdadDateIso(referenceDate);
  }
  const expiry = new Date(member.premiumUntil);
  return !Number.isNaN(expiry.getTime()) && expiry >= referenceDate;
}

/**
 * Privacy rule: phone numbers are ONLY visible to the member themselves or admins.
 */
export function canViewMemberPhone(
  roleMode: UserRoleMode,
  viewerId: string | null,
  targetMemberId: string
): boolean {
  if (roleMode === 'admin') return true;
  if (roleMode === 'member' && viewerId && viewerId === targetMemberId) return true;
  return false;
}

/**
 * Computes average of a single CafeRating across coffee, service, place.
 */
export function getRatingAverage(rating: CafeRating): number {
  return (rating.coffee + rating.service + rating.place) / 3;
}

/**
 * Filters out admin-hidden ratings so they never affect public displays or rankings.
 */
export function getVisibleCafeRatings(ratings: CafeRating[]): CafeRating[] {
  return ratings.filter((r) => !r.hidden);
}

/**
 * Counts distinct members among visible ratings (one rating per member per cafe).
 */
export function countDistinctRaters(ratings: CafeRating[]): number {
  const unique = new Set<string>();
  for (const r of getVisibleCafeRatings(ratings)) {
    if (r.memberId) unique.add(r.memberId);
  }
  return unique.size;
}

/**
 * Per-axis breakdown (coffee, service, place) + overall average for cafe header display.
 */
export function computeCafeRatingBreakdown(ratings: CafeRating[]): {
  count: number;
  uniqueRaters: number;
  overallAvg: number;
  coffeeAvg: number;
  serviceAvg: number;
  placeAvg: number;
  latestRatedAt: string;
} {
  const visible = getVisibleCafeRatings(ratings);
  const count = visible.length;
  if (count === 0) {
    return {
      count: 0,
      uniqueRaters: 0,
      overallAvg: 0,
      coffeeAvg: 0,
      serviceAvg: 0,
      placeAvg: 0,
      latestRatedAt: '',
    };
  }
  let coffeeSum = 0;
  let serviceSum = 0;
  let placeSum = 0;
  let latestRatedAt = '';
  const unique = new Set<string>();
  for (const r of visible) {
    coffeeSum += r.coffee;
    serviceSum += r.service;
    placeSum += r.place;
    if (r.memberId) unique.add(r.memberId);
    const ts = r.updatedAt || r.createdAt || '';
    if (ts > latestRatedAt) latestRatedAt = ts;
  }
  const coffeeAvg = coffeeSum / count;
  const serviceAvg = serviceSum / count;
  const placeAvg = placeSum / count;
  const overallAvg = (coffeeAvg + serviceAvg + placeAvg) / 3;
  return {
    count,
    uniqueRaters: unique.size,
    overallAvg: Number(overallAvg.toFixed(2)),
    coffeeAvg: Number(coffeeAvg.toFixed(2)),
    serviceAvg: Number(serviceAvg.toFixed(2)),
    placeAvg: Number(placeAvg.toFixed(2)),
    latestRatedAt,
  };
}

/**
 * Fair Bayesian weighted score for Top 10 cafes:
 * WR = (v / (v + m)) * R + (m / (v + m)) * C
 * Automatically ignores admin-hidden ratings.
 */
export function computeCafeWeightedScore(
  ratings: CafeRating[],
  globalMean = 4.0,
  minVotes = 3
): { rawAverage: number; weightedScore: number; count: number; uniqueRaters: number; latestRatedAt: string } {
  const visible = getVisibleCafeRatings(ratings);
  const v = visible.length;
  if (v === 0) {
    return { rawAverage: 0, weightedScore: 0, count: 0, uniqueRaters: 0, latestRatedAt: '' };
  }
  const unique = new Set<string>();
  let latestRatedAt = '';
  const sum = visible.reduce((acc, r) => {
    if (r.memberId) unique.add(r.memberId);
    const ts = r.updatedAt || r.createdAt || '';
    if (ts > latestRatedAt) latestRatedAt = ts;
    return acc + getRatingAverage(r);
  }, 0);
  const R = sum / v;
  const weighted = (v / (v + minVotes)) * R + (minVotes / (v + minVotes)) * globalMean;
  return {
    rawAverage: Number(R.toFixed(2)),
    weightedScore: Number(weighted.toFixed(2)),
    count: v,
    uniqueRaters: unique.size,
    latestRatedAt,
  };
}

export interface RankedCafeEntry {
  cafe: Cafe;
  rank: number;
  weightedScore: number;
  rawAverage: number;
  count: number;
  uniqueRaters: number;
  latestRatedAt: string;
}

/**
 * Computes Top 10 cafes (all Iraq or filtered by governorate) strictly from verified visit-stamped member ratings (12.د):
 * - Approved cafes only
 * - Only visible ratings backed by a valid visit stamp (`hasVisitStamp === true` or active in `verifiedStampKeySet`, excluding revoked)
 * - Minimum 3 visible stamped ratings from distinct members
 * - Sorted by: (1) weightedScore desc, (2) rating count desc, (3) most recently rated desc
 */
export function computeTop10Cafes(
  cafes: Cafe[],
  governorate?: string,
  minUniqueRaters = 3,
  options?: {
    verifiedStampKeys?: Set<string>;
    revokedStampKeys?: Set<string>;
  }
): RankedCafeEntry[] {
  const eligible = cafes
    .filter((c) => {
      if (c.status && c.status !== 'approved') return false;
      if (governorate && governorate !== 'الكل' && c.governorate !== governorate) return false;
      return true;
    })
    .map((cafe) => {
      const stampedRatings = cafe.ratings.filter((r) => {
        if (r.hidden) return false;
        const key = `${cafe.id}_${r.memberId}`;
        if (options?.revokedStampKeys?.has(key)) return false;
        if (r.hasVisitStamp === true || r.verifiedVisit === true) return true;
        if (options?.verifiedStampKeys?.has(key)) return true;
        return false;
      });
      const score = computeCafeWeightedScore(stampedRatings);
      return { cafe, ...score };
    })
    .filter((entry) => entry.uniqueRaters >= minUniqueRaters);

  eligible.sort((a, b) => {
    if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
    if (b.count !== a.count) return b.count - a.count;
    return b.latestRatedAt.localeCompare(a.latestRatedAt);
  });

  return eligible.slice(0, 10).map((entry, idx) => ({
    cafe: entry.cafe,
    rank: idx + 1,
    weightedScore: entry.weightedScore,
    rawAverage: entry.rawAverage,
    count: entry.count,
    uniqueRaters: entry.uniqueRaters,
    latestRatedAt: entry.latestRatedAt,
  }));
}

/**
 * Returns true if a cafe offer's validUntil date (YYYY-MM-DD) has passed or is missing.
 */
export function isCafeOfferExpired(
  validUntil?: string,
  todayIso: string = getBaghdadDateIso()
): boolean {
  if (!validUntil || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return true;
  return validUntil < todayIso;
}

/**
 * Rule 10ج.ب: Cafes can publish up to 5 active offers for free (never gated behind a subscription).
 */
export const CAFE_FREE_MAX_ACTIVE_OFFERS = 5;

/**
 * Returns only active (non-expired) offers for a cafe.
 */
export function getActiveCafeOffers<T extends { validUntil?: string }>(
  offers: T[] | undefined,
  todayIso: string = getBaghdadDateIso()
): T[] {
  return (offers || []).filter((o) => !isCafeOfferExpired(o.validUntil, todayIso));
}

/**
 * Brew Ratio Calculator: calculates missing water or coffee dose.
 */
export function calculateBrewRatio(input: {
  coffeeGrams: number;
  ratio: number;
  waterMl?: number;
  solveFor: 'water' | 'coffee';
}): { coffeeGrams: number; waterMl: number; ratio: number } {
  const safeRatio = Math.max(1, input.ratio || 16);
  if (input.solveFor === 'water') {
    const coffee = Math.max(1, input.coffeeGrams || 15);
    return {
      coffeeGrams: Number(coffee.toFixed(1)),
      waterMl: Math.round(coffee * safeRatio),
      ratio: Number(safeRatio.toFixed(1)),
    };
  }
  const water = Math.max(15, input.waterMl || 240);
  return {
    coffeeGrams: Number((water / safeRatio).toFixed(1)),
    waterMl: Math.round(water),
    ratio: Number(safeRatio.toFixed(1)),
  };
}

/**
 * Cup Cost & Suggested Menu Price calculator (IQD).
 */
export function calculateCupCost(input: {
  beanPricePerKgIQD: number;
  doseGrams: number;
  milkCostIQD: number;
  cupPackagingCostIQD: number;
  overheadCostIQD: number;
  targetMarginPct: number;
}): {
  coffeeCostIQD: number;
  totalCostIQD: number;
  suggestedPriceIQD: number;
  grossProfitIQD: number;
} {
  const coffeeCostIQD = Math.round((Math.max(0, input.beanPricePerKgIQD) / 1000) * Math.max(0, input.doseGrams));
  const totalCostIQD = Math.round(
    coffeeCostIQD +
      Math.max(0, input.milkCostIQD) +
      Math.max(0, input.cupPackagingCostIQD) +
      Math.max(0, input.overheadCostIQD)
  );
  const clampedMargin = Math.min(85, Math.max(10, input.targetMarginPct));
  const rawSuggested = totalCostIQD / (1 - clampedMargin / 100);
  // Round to nearest 250 IQD (Iraqi cash denomination)
  const suggestedPriceIQD = Math.ceil(rawSuggested / 250) * 250;
  return {
    coffeeCostIQD,
    totalCostIQD,
    suggestedPriceIQD,
    grossProfitIQD: Math.max(0, suggestedPriceIQD - totalCostIQD),
  };
}

/**
 * Espresso Dial-in Helper: returns practical Arabic recommendation.
 */
export function diagnoseEspresso(input: {
  doseGrams: number;
  yieldGrams: number;
  timeSec: number;
  taste: 'حامض' | 'مر' | 'متوازن' | 'خفيف';
}): { ratioText: string; summary: string; actions: string[] } {
  const ratio = input.doseGrams > 0 ? input.yieldGrams / input.doseGrams : 2;
  const ratioText = `1:${ratio.toFixed(2)}`;
  const actions: string[] = [];
  let summary = '';

  if (input.taste === 'متوازن' && input.timeSec >= 24 && input.timeSec <= 34) {
    summary = 'معايرة ممتازة! الاستخلاص ضمن النطاق المثالي.';
    actions.push('سجّل هذا الإعداد في وصفاتك أو دفتر محاصيلك.');
    actions.push('راقب رطوبة الجو وتاريخ التحميص عند تكرار الشوت غداً.');
    return { ratioText, summary, actions };
  }

  if (input.taste === 'حامض' || input.timeSec < 23) {
    summary = 'استخلاص ناقص (Under-extracted) — يحتاج إبطاء أو زيادة استخلاص.';
    actions.push('نعّم درجة الطحنة خطوة أو خطوتين لإطالة الوقت نحو 27–31 ثانية.');
    if (ratio < 2) {
      actions.push('ارفع كمية الاستخلاص إلى نسبة 1:2 أو 1:2.2 لإبراز الحلاوة.');
    }
    actions.push('ارفع حرارة الغلاية بمقدار 1°C إذا كان التحميص فاتحاً.');
  } else if (input.taste === 'مر' || input.timeSec > 36) {
    summary = 'استخلاص زائد (Over-extracted) — القهوة تتعرض للماء أكثر من اللازم.';
    actions.push('خشّن درجة الطحنة تدريجياً لتقليل زمن الاستخلاص نحو 26–30 ثانية.');
    if (ratio > 2.2) {
      actions.push('قلّل كمية الناتج إلى 1:1.8 أو 1:2 لتقليل المرارة.');
    }
    actions.push('تأكد من توزيع البن بـ WDT وتجنب الكبس المائل.');
  } else {
    summary = 'الكوب يميل للخفة — جرب زيادة التركيز.';
    actions.push('قلّل نسبة الماء إلى 1:1.8 أو زد الجرعة بمقدار 0.5 غرام.');
    actions.push('تأكد أن البن طازج ومضى على تحميصه بين 7 و35 يوماً.');
  }

  return { ratioText, summary, actions };
}

/**
 * Used market visibility: public sees only approved & sold listings;
 * sellers also see their own pending/rejected listings; admins see everything.
 */
export function filterVisibleMarketListings(
  listings: UsedListing[],
  roleMode: UserRoleMode,
  viewerId: string | null,
  blockedIds: string[]
): UsedListing[] {
  return listings.filter((item) => {
    if (blockedIds.includes(item.sellerId)) return false;
    if (roleMode === 'admin') return true;
    if (item.status === 'approved' || item.status === 'sold') return true;
    if (roleMode === 'member' && viewerId && item.sellerId === viewerId) return true;
    return false;
  });
}

export interface GlobalSearchResults {
  crops: Crop[];
  recipes: Recipe[];
  members: Member[];
  cafes: Cafe[];
  jobs: JobPosting[];
  posts: CommunityPost[];
  glossary: GlossaryTerm[];
}

export function runGlobalSearch(
  query: string,
  data: {
    crops: Crop[];
    recipes: Recipe[];
    members: Member[];
    cafes: Cafe[];
    jobs: JobPosting[];
    posts: CommunityPost[];
  },
  roleMode: UserRoleMode,
  blockedIds: string[]
): GlobalSearchResults {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { crops: [], recipes: [], members: [], cafes: [], jobs: [], posts: [], glossary: [] };
  }
  const canViewRestricted = roleMode !== 'guest';

  return {
    crops: data.crops.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.origin || '').toLowerCase().includes(q) ||
        (c.region || '').toLowerCase().includes(q) ||
        (c.producer || '').toLowerCase().includes(q) ||
        (c.process || '').toLowerCase().includes(q) ||
        (c.variety || '').toLowerCase().includes(q) ||
        (c.suitableFor || '').toLowerCase().includes(q) ||
        formatCropSuitableForLabel(c.suitableFor).toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        (c.tastingNotes || []).some((n) => n.toLowerCase().includes(q))
    ),
    recipes: data.recipes.filter(
      (r) =>
        !blockedIds.includes(r.authorId) &&
        (r.title.toLowerCase().includes(q) ||
          r.method.toLowerCase().includes(q) ||
          (r.customCoffeeName ?? '').toLowerCase().includes(q))
    ),
    members: canViewRestricted
      ? data.members.filter(
          (m) =>
            !blockedIds.includes(m.id) &&
            (m.fullName.toLowerCase().includes(q) ||
              m.workplace.toLowerCase().includes(q) ||
              m.governorate.toLowerCase().includes(q) ||
              m.category.toLowerCase().includes(q) ||
              m.memberNumber.toLowerCase().includes(q))
        )
      : [],
    cafes: data.cafes.filter(
      (c) =>
        (!c.status || c.status === 'approved') &&
        (c.name.toLowerCase().includes(q) ||
          c.governorate.toLowerCase().includes(q) ||
          c.neighborhood.toLowerCase().includes(q))
    ),
    jobs: canViewRestricted
      ? data.jobs.filter(
          (j) =>
            j.status !== 'draft' &&
            !blockedIds.includes(j.authorId) &&
            (j.title.toLowerCase().includes(q) ||
              j.placeName.toLowerCase().includes(q) ||
              j.governorate.toLowerCase().includes(q))
        )
      : [],
    posts: canViewRestricted
      ? data.posts.filter(
          (p) => !blockedIds.includes(p.authorId) && p.content.toLowerCase().includes(q)
        )
      : [],
    glossary: GLOSSARY_TERMS.filter(
      (g) =>
        g.termAr.toLowerCase().includes(q) ||
        g.termEn.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q)
    ),
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function generateMembersCsv(members: Member[]): string {
  const headers = ['رقم العضوية', 'الاسم الكامل', 'الفئة', 'المحافظة', 'مكان العمل', 'رقم الهاتف', 'موافقة التواصل', 'موثق', 'مميز حتى'];
  const rows = members.map((m) => [
    m.memberNumber,
    m.fullName,
    m.category,
    m.governorate,
    m.workplace || '-',
    m.phone,
    m.consentTonBonContact ? 'نعم' : 'لا',
    m.verified ? 'نعم' : 'لا',
    m.premiumUntil || '-',
  ]);
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function generateMembersExcelTsv(members: Member[]): string {
  const headers = ['رقم العضوية', 'الاسم الكامل', 'الفئة', 'المحافظة', 'مكان العمل', 'رقم الهاتف', 'موافقة التواصل'];
  const rows = members.map((m) => [
    m.memberNumber,
    m.fullName,
    m.category,
    m.governorate,
    m.workplace || '-',
    m.phone,
    m.consentTonBonContact ? 'نعم' : 'لا',
  ]);
  return [headers, ...rows].map((r) => r.join('\t')).join('\n');
}

/**
 * Classifies any brew method as either Espresso or Filter/Brewing for Grinder Guide filtering.
 */
export function getBrewCategory(method: BrewMethod | string): 'إسبريسو' | 'فلتر' {
  return method === 'Espresso' || method.includes('إسبريسو') ? 'إسبريسو' : 'فلتر';
}

/**
 * Normalizes a PersonalBean so legacy single-recipe beans seamlessly return an array of recipes.
 */
export function getBeanRecipes(bean: PersonalBean): PersonalBeanRecipe[] {
  if (bean.recipes && bean.recipes.length > 0) {
    return bean.recipes;
  }
  return [
    {
      id: `${bean.id}-default`,
      method: bean.method,
      grindSetting: bean.grindSetting,
      rating: bean.rating,
      notes: bean.notes,
      createdAt: bean.createdAt,
    },
  ];
}

export interface GuidedPourStage {
  label: string;
  startSec: number;
  endSec: number;
  targetWaterMl: number;
  tip: string;
}

/**
 * Builds an automatic extraction timeline based on brew method, dose, and total water/yield.
 */
export function buildBrewPourStages(input: {
  method: string;
  coffeeGrams: number;
  waterMl: number;
}): GuidedPourStage[] {
  const isEspresso = getBrewCategory(input.method) === 'إسبريسو';
  if (isEspresso) {
    return [
      {
        label: 'الترطيب المسبق (Pre-infusion)',
        startSec: 0,
        endSec: 7,
        targetWaterMl: Math.round(input.waterMl * 0.1),
        tip: 'بداية ترطيب قرص البن ونزول أول قطرات.',
      },
      {
        label: 'الاستخلاص الرئيسي (Extraction)',
        startSec: 7,
        endSec: 25,
        targetWaterMl: Math.round(input.waterMl * 0.85),
        tip: 'انسياب متجانس بلون العسل البندقي.',
      },
      {
        label: 'إنهاء الشوت (Finish)',
        startSec: 25,
        endSec: 32,
        targetWaterMl: Math.round(input.waterMl),
        tip: `أوقف الاستخلاص عند الوصول إلى ${Math.round(input.waterMl)} غرام.`,
      },
    ];
  }

  const bloom = Math.min(Math.round(input.coffeeGrams * 2.5), Math.round(input.waterMl * 0.3));
  const rem = Math.max(0, input.waterMl - bloom);
  const pour1Target = bloom + Math.round(rem * 0.5);
  return [
    {
      label: 'الترطيب (Bloom)',
      startSec: 0,
      endSec: 45,
      targetWaterMl: bloom,
      tip: `صب ${bloom} مل ببطء لترطيب كامل البن وخروج الغازات.`,
    },
    {
      label: 'الصبّة الأولى',
      startSec: 45,
      endSec: 95,
      targetWaterMl: pour1Target,
      tip: `صب دائري هادئ حتى يصل الميزان إلى ${pour1Target} مل.`,
    },
    {
      label: 'الصبّة النهائية',
      startSec: 95,
      endSec: 140,
      targetWaterMl: Math.round(input.waterMl),
      tip: `أكمل الصب حتى ${Math.round(input.waterMl)} مل مع تدويرة لطيفة.`,
    },
    {
      label: 'التصفية النهائية (Drawdown)',
      startSec: 140,
      endSec: 185,
      targetWaterMl: Math.round(input.waterMl),
      tip: 'انتظر اكتمال نزول القهوة واستمتع بكوبك.',
    },
  ];
}

/**
 * Computes how many unique members have tried/visited a cafe across passport stamps,
 * ratings, and cafe tasting journal entries.
 */
export function computeCafeTriedMembersCount(
  cafe: Cafe,
  passportStamps: PassportStamp[],
  journalEntries: TastingJournalEntry[]
): {
  uniqueMembersCount: number;
  stampsCount: number;
  ratingsCount: number;
  journalCount: number;
} {
  const uniqueIds = new Set<string>();
  const cafeStamps = passportStamps.filter((s) => s.targetType === 'cafe' && s.targetId === cafe.id);
  const cafeJournals = journalEntries.filter((j) => j.cafeId === cafe.id);

  for (const r of cafe.ratings) uniqueIds.add(r.memberId);
  for (const s of cafeStamps) uniqueIds.add(s.ownerId);
  for (const j of cafeJournals) uniqueIds.add(j.memberId);

  return {
    uniqueMembersCount: uniqueIds.size,
    stampsCount: cafeStamps.length,
    ratingsCount: cafe.ratings.length,
    journalCount: cafeJournals.length,
  };
}

/**
 * Calculates the 3-month (90 days) free trial end date in ISO YYYY-MM-DD format.
 */
export function calculateSupplierTrialEndDate(fromIso?: string): string {
  const baseIso = fromIso && /^\d{4}-\d{2}-\d{2}$/.test(fromIso) ? fromIso : getBaghdadDateIso();
  const base = new Date(`${baseIso}T00:00:00Z`);
  const end = new Date(base.getTime() + 90 * 24 * 60 * 60 * 1000);
  return end.toISOString().slice(0, 10);
}

export interface SubscribablePlaceLike {
  id: string;
  name: string;
  ownerUid?: string | null;
  ownerMemberId?: string | null;
  ownership?: 'unclaimed' | 'claim_pending' | 'claimed';
  isOfficialSponsor?: boolean;
  claimedAt?: string;
  monthlyPlanIQD?: number;
  subscriptionStatus?: 'unclaimed' | 'trial' | 'active' | 'expired' | 'exempt';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  subscriptionLabel?: string;
  reminder14SentFor?: string;
  reminder3SentFor?: string;
  createdAt?: string;
}

export interface PlaceSubscriptionInfo {
  status: 'unclaimed' | 'trial' | 'active' | 'expired' | 'exempt';
  daysRemaining: number;
  expiryDate?: string;
  label: string;
  isExempt: boolean;
  canAddContent: boolean;
  reminderMilestone: '14d' | '3d' | null;
}

/**
 * Rule 10و: Subscription exemption MUST NEVER rely on place name or hardcoded IDs.
 * It relies strictly on persisted `subscriptionStatus === 'exempt'` or `isOfficialSponsor === true`
 * (both editable by Super Admin ONLY).
 */
export function isSubscriptionExemptPlace(
  _entityType: 'supplier' | 'roastery',
  place: Pick<SubscribablePlaceLike, 'isOfficialSponsor' | 'subscriptionStatus'>
): boolean {
  return place.subscriptionStatus === 'exempt' || place.isOfficialSponsor === true;
}

/**
 * Rule 10ز: Canonical Firestore document ID for TonBon Roastery.
 */
export const TONBON_ROASTERY_DOC_ID = 'r_1798585257671_unss';

export interface TonBonPinStatus {
  roasteryDocId: string;
  roasteryFound: boolean;
  roasteryNeedsPin: boolean;
  roasteryMissingFields: string[];
  supplierDocId: string | null;
  supplierFound: boolean;
  supplierNeedsPin: boolean;
  supplierMissingFields: string[];
  needsPin: boolean;
}

/**
 * Rule 10ز: Inspects the raw stored Firestore fields on TonBon's two documents
 * (identified strictly by document ID) to determine whether the Super Admin
 * "تثبيت سجلي طن بن" button should appear.
 */
export function evaluateTonBonPinStatus(
  roasteries: Pick<
    Roastery,
    'id' | 'storedOwnership' | 'storedSubscriptionStatus' | 'storedIsOfficialSponsor'
  >[],
  suppliers: Pick<Supplier, 'id' | 'storedOwnership' | 'storedSubscriptionStatus'>[],
  supplierDocId?: string | null
): TonBonPinStatus {
  const roastery = roasteries.find((r) => r.id === TONBON_ROASTERY_DOC_ID) || null;
  const roasteryMissingFields: string[] = [];
  if (roastery) {
    if (roastery.storedOwnership !== 'claimed') roasteryMissingFields.push('ownership = "claimed"');
    if (roastery.storedSubscriptionStatus !== 'exempt') roasteryMissingFields.push('subscriptionStatus = "exempt"');
    if (roastery.storedIsOfficialSponsor !== true) roasteryMissingFields.push('isOfficialSponsor = true');
  }
  const roasteryNeedsPin = roasteryMissingFields.length > 0;

  const normalizedSupplierId = supplierDocId && supplierDocId.trim() ? supplierDocId.trim() : null;
  const supplier = normalizedSupplierId
    ? suppliers.find((s) => s.id === normalizedSupplierId) || null
    : null;
  const supplierMissingFields: string[] = [];
  if (supplier) {
    if (supplier.storedOwnership !== 'claimed') supplierMissingFields.push('ownership = "claimed"');
    if (supplier.storedSubscriptionStatus !== 'exempt') supplierMissingFields.push('subscriptionStatus = "exempt"');
  }
  const supplierNeedsPin = supplierMissingFields.length > 0;

  return {
    roasteryDocId: TONBON_ROASTERY_DOC_ID,
    roasteryFound: Boolean(roastery),
    roasteryNeedsPin,
    roasteryMissingFields,
    supplierDocId: supplier ? supplier.id : normalizedSupplierId,
    supplierFound: Boolean(supplier),
    supplierNeedsPin,
    supplierMissingFields,
    needsPin: roasteryNeedsPin || supplierNeedsPin,
  };
}

/**
 * Returns true only when a crop has a genuine uploaded photo (never the legacy generic red-bag asset).
 */
export function hasRealCropPhoto(photo?: string | null): boolean {
  if (!photo) return false;
  const trimmed = photo.trim();
  if (!trimmed) return false;
  if (trimmed.includes('specialty_crop_bag')) return false;
  return true;
}

/**
 * Returns true only when a roastery has a genuine cover photo.
 */
export function hasRealRoasteryCover(coverImage?: string | null): boolean {
  if (!coverImage) return false;
  const trimmed = coverImage.trim();
  return trimmed.length > 0;
}

/**
 * Computes which reminder milestone (14 days or 3 days before expiry) should fire
 * for an active or trial subscription (Rule 10ج.ط).
 */
export function computeSubscriptionReminderMilestone(
  status: PlaceSubscriptionInfo['status'],
  daysRemaining: number,
  expiryDate: string | undefined,
  reminder14SentFor?: string,
  reminder3SentFor?: string
): '14d' | '3d' | null {
  if ((status !== 'trial' && status !== 'active') || !expiryDate) return null;
  if (daysRemaining >= 0 && daysRemaining <= 3) {
    return reminder3SentFor === expiryDate ? null : '3d';
  }
  if (daysRemaining > 3 && daysRemaining <= 14) {
    return reminder14SentFor === expiryDate ? null : '14d';
  }
  return null;
}

export interface SubscriptionReminderRecipient {
  recipientId: string;
  isPlaceSide: boolean;
}

/**
 * Resolves recipients for automatic 14d/3d subscription expiry reminders (Rule 10ج.ط):
 * - Admin viewer: notifies place owner (if any) + all admins.
 * - Owner viewer: notifies owner (self) + all admins.
 * - Manager-only viewer (not owner, not admin): notifies manager (self) + all admins ONLY
 *   (never the place owner; the owner receives it when they or an admin open the app).
 */
export function resolveSubscriptionReminderRecipients(params: {
  viewerUid: string;
  ownerUid: string | null;
  isAdminForType: boolean;
  isOwnerOrManager: boolean;
  adminRecipientIds: Iterable<string>;
}): SubscriptionReminderRecipient[] {
  const { viewerUid, ownerUid, isAdminForType, isOwnerOrManager, adminRecipientIds } = params;
  if (!isAdminForType && !isOwnerOrManager) return [];

  const isViewerOwner = Boolean(ownerUid && ownerUid === viewerUid);
  const isViewerManagerOnly = !isAdminForType && !isViewerOwner && isOwnerOrManager;

  const map = new Map<string, boolean>();
  for (const aid of adminRecipientIds) {
    if (aid) map.set(aid, false);
  }

  if (isAdminForType || isViewerOwner) {
    if (ownerUid) {
      map.set(ownerUid, true);
    }
  } else if (isViewerManagerOnly && viewerUid) {
    map.set(viewerUid, true);
  }

  return Array.from(map.entries()).map(([recipientId, isPlaceSide]) => ({
    recipientId,
    isPlaceSide,
  }));
}

/**
 * Unified subscription evaluator for BOTH Suppliers and Roasteries (Rules 10ج.و–10ج.ل):
 * - Official sponsor ("محمصة طن بن" & "محمصة طن بن – توريد الجملة") -> permanently exempt
 * - Unclaimed admin-added places -> visible without subscription; 3-month trial starts only on claim
 * - Trial / Active -> tracks remaining days and 14d/3d expiry reminders
 * - Expired -> page & existing data remain visible; adding NEW crops/posts is paused until renewal
 */
export function getPlaceSubscriptionInfo(
  entityType: 'supplier' | 'roastery',
  place: SubscribablePlaceLike,
  todayIso: string = getBaghdadDateIso()
): PlaceSubscriptionInfo {
  if (isSubscriptionExemptPlace(entityType, place)) {
    return {
      status: 'exempt',
      daysRemaining: 9999,
      label: 'معفى من الاشتراك (الراعي الرسمي)',
      isExempt: true,
      canAddContent: true,
      reminderMilestone: null,
    };
  }

  const ownerId = place.ownerUid !== undefined ? place.ownerUid : place.ownerMemberId;
  const isUnclaimed =
    place.ownership === 'unclaimed' ||
    place.ownership === 'claim_pending' ||
    (!ownerId && place.subscriptionStatus !== 'active' && place.subscriptionStatus !== 'expired');

  if (isUnclaimed && place.subscriptionStatus !== 'active') {
    return {
      status: 'unclaimed',
      daysRemaining: 90,
      label: 'بلا اشتراك حالياً — تبدأ فترة الـ 3 أشهر المجانية عند استلام المالك',
      isExempt: false,
      canAddContent: true,
      reminderMilestone: null,
    };
  }

  const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
  const status = place.subscriptionStatus || 'trial';

  if (status === 'active') {
    const expiry = place.subscriptionEndsAt;
    const days = expiry ? Math.ceil((new Date(`${expiry}T00:00:00Z`).getTime() - todayMs) / 86400000) : 30;
    if (expiry && days < 0) {
      return {
        status: 'expired',
        daysRemaining: 0,
        expiryDate: expiry,
        label: 'انتهى الاشتراك — بانتظار التجديد',
        isExempt: false,
        canAddContent: false,
        reminderMilestone: null,
      };
    }
    const safeDays = Math.max(0, days);
    const feeText =
      place.monthlyPlanIQD && place.monthlyPlanIQD > 0
        ? `${formatIQD(place.monthlyPlanIQD)} ${place.subscriptionLabel || 'شهرياً'}`
        : place.subscriptionLabel || 'مفعّل';
    return {
      status: 'active',
      daysRemaining: safeDays,
      expiryDate: expiry,
      label: `اشتراك مفعّل (${feeText})`,
      isExempt: false,
      canAddContent: true,
      reminderMilestone: computeSubscriptionReminderMilestone(
        'active',
        safeDays,
        expiry,
        place.reminder14SentFor,
        place.reminder3SentFor
      ),
    };
  }

  if (status === 'expired') {
    return {
      status: 'expired',
      daysRemaining: 0,
      expiryDate: place.subscriptionEndsAt || place.trialEndsAt,
      label: 'انتهت فترة الاشتراك — تتوقف إضافة المحتوى الجديد فقط حتى التفعيل',
      isExempt: false,
      canAddContent: false,
      reminderMilestone: null,
    };
  }

  // If self-registered and still pending admin approval without a trialEndsAt yet, countdown has not started (10ج.ز)
  const trialEnd =
    place.trialEndsAt || calculateSupplierTrialEndDate(place.claimedAt || place.createdAt);
  const days = Math.ceil((new Date(`${trialEnd}T00:00:00Z`).getTime() - todayMs) / 86400000);
  if (days < 0) {
    return {
      status: 'expired',
      daysRemaining: 0,
      expiryDate: trialEnd,
      label: 'انتهت فترة الـ 3 أشهر المجانية — بانتظار تحديد الاشتراك',
      isExempt: false,
      canAddContent: false,
      reminderMilestone: null,
    };
  }
  return {
    status: 'trial',
    daysRemaining: days,
    expiryDate: trialEnd,
    label: `فترة مجانية (3 أشهر) — متبقي ${days} يوم`,
    isExempt: false,
    canAddContent: true,
    reminderMilestone: computeSubscriptionReminderMilestone(
      'trial',
      days,
      trialEnd,
      place.reminder14SentFor,
      place.reminder3SentFor
    ),
  };
}

/**
 * Evaluates a supplier's trial/subscription status and remaining days (thin wrapper over unified evaluator).
 */
export function getSupplierSubscriptionInfo(
  supplier: Supplier,
  todayIso: string = getBaghdadDateIso()
): PlaceSubscriptionInfo {
  return getPlaceSubscriptionInfo('supplier', supplier, todayIso);
}

/**
 * Evaluates a roastery's trial/subscription status and remaining days.
 */
export function getRoasterySubscriptionInfo(
  roastery: Roastery,
  todayIso: string = getBaghdadDateIso()
): PlaceSubscriptionInfo {
  return getPlaceSubscriptionInfo('roastery', roastery, todayIso);
}

/**
 * Great-circle Haversine distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.asin(Math.min(1, Math.sqrt(h)))).toFixed(1));
}

/**
 * Converts a validated local Iraqi phone (07XXXXXXXXX) into E.164 (+9647XXXXXXXXX)
 * for Firebase Phone Authentication.
 */
export function formatIraqiPhoneE164(localPhone: string): string {
  const check = validateIraqiPhone(localPhone);
  if (!check.valid) return '';
  return `+964${check.normalized.slice(1)}`;
}

/**
 * Returns true if an event's ISO date (YYYY-MM-DD) has already passed.
 */
export function isEventExpired(
  dateIso: string,
  todayIso: string = getBaghdadDateIso()
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  return dateIso < todayIso;
}

/**
 * Filters out expired events and sorts upcoming events chronologically.
 */
export function getUpcomingEvents<T extends { date: string; status?: 'draft' | 'published' }>(
  events: T[],
  todayIso: string = getBaghdadDateIso()
): T[] {
  return events
    .filter((ev) => ev.status !== 'draft' && !isEventExpired(ev.date, todayIso))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Returns true if a contest is closed either manually (`active === false`)
 * or automatically because its deadline (YYYY-MM-DD) has passed.
 */
export function isContestClosed(
  contest: { active: boolean; deadline: string },
  todayIso: string = getBaghdadDateIso()
): boolean {
  if (!contest.active) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(contest.deadline) && contest.deadline < todayIso) {
    return true;
  }
  return false;
}

/**
 * Exhaustive list of granular delegated moderator permissions.
 */
export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'manage_cafes',
  'manage_market',
  'manage_suppliers',
  'manage_roasteries',
  'manage_content',
  'manage_members',
  'manage_consultations_reports',
];

export const ADMIN_PERMISSION_META: Record<
  AdminPermission,
  { label: string; description: string }
> = {
  manage_cafes: {
    label: 'إدارة الكافيهات',
    description: 'قبول الكافيهات الجديدة، وتعديل وحذف الكافيهات الحالية وعروضها',
  },
  manage_market: {
    label: 'إدارة سوق المستعمل',
    description: 'قبول ورفض وتعديل وحذف إعلانات الأجهزة والمعدات المستعملة',
  },
  manage_suppliers: {
    label: 'إدارة المجهّزين واشتراكاتهم',
    description: 'قبول المجهّزين، تعديل بياناتهم، التحكم بالاشتراك، وحذفهم',
  },
  manage_roasteries: {
    label: 'إدارة المحامص والمحاصيل',
    description: 'قبول المحامص، تعديل وحذف المحامص والمحاصيل وتحديث توفرها',
  },
  manage_content: {
    label: 'إدارة المحتوى والفعاليات',
    description: 'إنشاء وتعديل وحذف الفعاليات، المسابقات، الدروس، المنشورات، الوصفات، والوظائف',
  },
  manage_members: {
    label: 'إدارة الأعضاء والتوثيق',
    description: 'توثيق الأعضاء، تعديل النقاط، العضوية المميزة، وتصدير جدول الأعضاء',
  },
  manage_consultations_reports: {
    label: 'الاستشارات والبلاغات والعضوية المميزة',
    description: 'مراجعة طلبات استشارات الكافيهات، معالجة البلاغات، وقبول طلبات الدفع',
  },
};

export const EMPTY_ADMIN_PROFILE: AdminAccessProfile = {
  isSuperAdmin: false,
  isAdmin: false,
  role: 'none',
  permissions: [],
};

/**
 * Checks whether an admin/moderator profile grants a specific permission.
 * Super admins implicitly hold all permissions.
 */
export function hasAdminPermission(
  profile: AdminAccessProfile | null | undefined,
  permission: AdminPermission
): boolean {
  if (!profile || !profile.isAdmin) return false;
  if (profile.isSuperAdmin) return true;
  return profile.permissions.includes(permission);
}

/**
 * Returns true if the user can enter the Admin Panel (Super Admin or Moderator with >= 1 permission).
 */
export function canAccessAdminPanel(profile: AdminAccessProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.isSuperAdmin) return true;
  return profile.role === 'moderator' && profile.permissions.length > 0;
}

/**
 * Computes which Admin Panel tabs are visible to the given admin/moderator profile.
 */
export function getAllowedAdminTabs(profile: AdminAccessProfile | null | undefined): AdminPanelTab[] {
  if (!canAccessAdminPanel(profile) || !profile) return [];
  const tabs: AdminPanelTab[] = [];

  const hasRequestsPerm =
    profile.isSuperAdmin ||
    hasAdminPermission(profile, 'manage_cafes') ||
    hasAdminPermission(profile, 'manage_market') ||
    hasAdminPermission(profile, 'manage_suppliers') ||
    hasAdminPermission(profile, 'manage_roasteries') ||
    hasAdminPermission(profile, 'manage_consultations_reports');

  const hasManagePerm =
    profile.isSuperAdmin ||
    hasAdminPermission(profile, 'manage_cafes') ||
    hasAdminPermission(profile, 'manage_market') ||
    hasAdminPermission(profile, 'manage_suppliers') ||
    hasAdminPermission(profile, 'manage_roasteries') ||
    hasAdminPermission(profile, 'manage_content');

  const hasClaimsPerm =
    profile.isSuperAdmin ||
    hasAdminPermission(profile, 'manage_cafes') ||
    hasAdminPermission(profile, 'manage_suppliers') ||
    hasAdminPermission(profile, 'manage_roasteries');

  if (hasRequestsPerm) tabs.push('requests');
  if (hasClaimsPerm) tabs.push('claims');
  if (hasManagePerm) tabs.push('manage');
  if (hasAdminPermission(profile, 'manage_members')) tabs.push('members');
  if (
    profile.isSuperAdmin ||
    hasAdminPermission(profile, 'manage_roasteries') ||
    hasAdminPermission(profile, 'manage_content')
  ) {
    tabs.push('tonbon');
  }
  if (profile.isSuperAdmin) tabs.push('staff');

  return tabs;
}

export const CROP_ROAST_LEVELS: CropRoastLevel[] = [
  'فاتح',
  'متوسط فاتح',
  'متوسط',
  'متوسط غامق',
  'غامق',
];

export const CROP_SUITABLE_FOR_OPTIONS: CropSuitableFor[] = ['فلتر', 'إسبريسو', 'أومني'];

export const CROP_MAX_EXTRA_PHOTOS = 4;
export const CROP_MAX_TOTAL_PHOTOS = 5;

/**
 * Displays the stored suitableFor value to visitors:
 * keeps stored value 'أومني' unchanged in Firestore while showing 'فلتر وإسبريسو'.
 */
export function formatCropSuitableForLabel(value?: CropSuitableFor | '' | null): string {
  if (!value) return '';
  if (value === 'أومني') return 'فلتر وإسبريسو';
  return value;
}

/**
 * Formats an optional numeric cupScore (0–100, decimals allowed) without trailing zeros.
 * Returns '' when empty/invalid.
 */
export function formatCropCupScore(score?: number | null): string {
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) return '';
  const rounded = Math.round(score * 100) / 100;
  return String(rounded);
}

/**
 * Splits a comma-separated (Arabic or English comma / middle dot) tasting notes string
 * into trimmed, deduplicated notes (max 10). Returns undefined when empty.
 */
export function parseTastingNotesInput(input: string): string[] | undefined {
  const parts = input
    .split(/[,،·;؛]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const unique = Array.from(new Set(parts)).slice(0, 10);
  return unique.length > 0 ? unique : undefined;
}

/**
 * Strictly validates that an optional URL begins with `https://` and parses as a valid URL.
 */
export function isValidHttpsUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!/^https:\/\/.+/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Sanitizes additional crop photos (max 4, strictly https:// URLs, deduplicated, excluding main photo).
 */
export function sanitizeCropPhotosList(
  photos?: readonly string[] | null,
  excludeMainPhoto?: string
): string[] {
  if (!Array.isArray(photos)) return [];
  const main = (excludeMainPhoto || '').trim();
  const seen = new Set<string>(main ? [main] : []);
  const out: string[] = [];
  for (const raw of photos) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, 2048);
    if (!isValidHttpsUrl(trimmed) || !hasRealCropPhoto(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= CROP_MAX_EXTRA_PHOTOS) break;
  }
  return out;
}

/**
 * Returns the ordered full-resolution image gallery for a crop (`[photo, ...photos]`).
 */
export function getCropGalleryImages(crop: Pick<Crop, 'photo' | 'photos'>): string[] {
  const items: string[] = [];
  const seen = new Set<string>();
  if (hasRealCropPhoto(crop.photo)) {
    const main = crop.photo!.trim();
    items.push(main);
    seen.add(main);
  }
  for (const extra of sanitizeCropPhotosList(crop.photos, items[0])) {
    if (!seen.has(extra)) {
      seen.add(extra);
      items.push(extra);
    }
  }
  return items;
}

/**
 * Moves a photo earlier ('prev') or later ('next') in the ordered gallery list.
 */
export function moveCropGalleryItem(
  items: readonly string[],
  index: number,
  direction: 'prev' | 'next'
): string[] {
  const nextIndex = direction === 'prev' ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || nextIndex < 0 || nextIndex >= items.length) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, moved);
  return copy;
}

/**
 * Promotes the photo at `index` to become the main photo (index 0), keeping other photos in order.
 */
export function setCropGalleryMainItem(items: readonly string[], index: number): string[] {
  if (index <= 0 || index >= items.length) return [...items];
  const copy = [...items];
  const [chosen] = copy.splice(index, 1);
  return [chosen, ...copy];
}

/**
 * Removes the photo at `index`; if index 0 (main photo) is removed, the next photo becomes main.
 */
export function removeCropGalleryItem(items: readonly string[], index: number): string[] {
  if (index < 0 || index >= items.length) return [...items];
  return items.filter((_, i) => i !== index);
}

/**
 * Splits a unified ordered photo array `[main, ...extras]` back into `{ photo, photoThumb, photos }`.
 */
export function splitCropPhotoItems(
  items: readonly string[],
  thumbMap?: Record<string, string>
): { photo: string; photoThumb: string; photos: string[] } {
  const cleanAll = items
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => hasRealCropPhoto(u))
    .slice(0, CROP_MAX_TOTAL_PHOTOS);
  if (cleanAll.length === 0) {
    return { photo: '', photoThumb: '', photos: [] };
  }
  const main = cleanAll[0];
  const mainThumb = thumbMap && thumbMap[main] ? thumbMap[main] : '';
  const extras = sanitizeCropPhotosList(cleanAll.slice(1), main);
  return { photo: main, photoThumb: mainThumb, photos: extras };
}

export interface CropFormDraft {
  name: string;
  origin: string;
  region: string;
  producer?: string;
  process: string;
  variety: string;
  altitude: string;
  tastingNotesText: string;
  roastLevel: CropRoastLevel | '';
  suitableFor: CropSuitableFor | '';
  cupScore?: string;
  weightGrams: string;
  priceIQD: string;
  description: string;
  photo: string;
  photoThumb?: string;
  photos?: string[];
  purchaseUrl?: string;
  status?: 'draft' | 'published';
  available: boolean;
}

/**
 * Converts a CropFormDraft into a clean Crop payload with ZERO default values:
 * any empty field is undefined. Furthermore, Phase 4 fields (`producer`, `cupScore`, `photos`)
 * are OMITTED as object keys when empty (and only explicitly cleared with `undefined` on edit
 * if `initialCrop` previously stored a value for that field), preserving 100% compatibility
 * with previously deployed Firestore rules before the new rules are published.
 */
export function buildCleanCropPayload(
  roasteryId: string,
  draft: CropFormDraft,
  initialCrop?: Crop
): Omit<Crop, 'id'> {
  const cleanStr = (val: string | undefined, maxLen: number): string | undefined => {
    const trimmed = (val || '').trim().slice(0, maxLen);
    return trimmed.length > 0 ? trimmed : undefined;
  };

  const parsedWeight = draft.weightGrams.trim() !== '' ? Number(draft.weightGrams.trim()) : NaN;
  const weightGrams =
    Number.isFinite(parsedWeight) && parsedWeight >= 1 && parsedWeight <= 50000
      ? Math.round(parsedWeight)
      : undefined;

  const parsedPrice = draft.priceIQD.trim() !== '' ? Number(draft.priceIQD.trim()) : NaN;
  const priceIQD =
    Number.isFinite(parsedPrice) && parsedPrice >= 0 && parsedPrice <= 10000000
      ? Math.round(parsedPrice)
      : undefined;

  const rawCupScore = (draft.cupScore || '').trim();
  const parsedCupScore = rawCupScore !== '' ? Number(rawCupScore) : NaN;
  const cupScore =
    Number.isFinite(parsedCupScore) && parsedCupScore >= 0 && parsedCupScore <= 100
      ? Math.round(parsedCupScore * 100) / 100
      : undefined;

  const roastLevel = CROP_ROAST_LEVELS.includes(draft.roastLevel as CropRoastLevel)
    ? (draft.roastLevel as CropRoastLevel)
    : undefined;

  const suitableFor = CROP_SUITABLE_FOR_OPTIONS.includes(draft.suitableFor as CropSuitableFor)
    ? (draft.suitableFor as CropSuitableFor)
    : undefined;

  const cleanPurchaseUrl =
    draft.purchaseUrl && isValidHttpsUrl(draft.purchaseUrl)
      ? draft.purchaseUrl.trim().slice(0, 500)
      : undefined;

  const mainPhoto = hasRealCropPhoto(draft.photo) ? draft.photo.trim() : undefined;
  const extraPhotos = sanitizeCropPhotosList(draft.photos, mainPhoto);
  const producer = cleanStr(draft.producer, 120);

  const payload: Omit<Crop, 'id'> = {
    roasteryId,
    name: draft.name.trim().slice(0, 120),
    origin: cleanStr(draft.origin, 80),
    region: cleanStr(draft.region, 80),
    process: cleanStr(draft.process, 80),
    variety: cleanStr(draft.variety, 80),
    altitude: cleanStr(draft.altitude, 60),
    roastLevel,
    suitableFor,
    tastingNotes: parseTastingNotesInput(draft.tastingNotesText),
    weightGrams,
    priceIQD,
    description: cleanStr(draft.description, 1000),
    photo: mainPhoto,
    photoThumb:
      mainPhoto && draft.photoThumb && draft.photoThumb.trim()
        ? draft.photoThumb.trim()
        : undefined,
    purchaseUrl: cleanPurchaseUrl,
    status: draft.status === 'draft' ? 'draft' : 'published',
    available: draft.available,
  };

  if (producer !== undefined) {
    payload.producer = producer;
  } else if (initialCrop?.producer) {
    payload.producer = undefined;
  }

  if (cupScore !== undefined) {
    payload.cupScore = cupScore;
  } else if (initialCrop?.cupScore !== undefined) {
    payload.cupScore = undefined;
  }

  if (extraPhotos.length > 0) {
    payload.photos = extraPhotos;
  } else if (initialCrop?.photos && initialCrop.photos.length > 0) {
    payload.photos = undefined;
  }

  return payload;
}

export type CropSortBy = 'newest' | 'price_asc' | 'price_desc';

export const CROP_PROCESS_GROUPS = [
  'طبيعية/مجففة',
  'مغسولة',
  'عسلية',
  'لاهوائية',
  'تخمير مشترك',
  'منزوعة الكافيين',
  'أخرى',
] as const;

export type CropProcessGroup = (typeof CROP_PROCESS_GROUPS)[number];

const CROP_PROCESS_GROUP_SET = new Set<string>(CROP_PROCESS_GROUPS);

function normalizeCropProcessText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

/**
 * Classifies a crop's raw `process` text into one or more filter groups.
 * Used for filtering ONLY — never modifies stored or displayed `crop.process` text.
 * A single crop can match multiple groups (e.g. "مجففة لاهوائية" -> ['طبيعية/مجففة', 'لاهوائية']).
 */
export function getCropProcessGroups(process?: string | null): CropProcessGroup[] {
  if (!process) return [];
  const norm = normalizeCropProcessText(process);
  if (!norm) return [];

  const groups: CropProcessGroup[] = [];

  if (/طبيعي|مجفف|تجفيف|جاف|ناشرال|ناتشورال|ناتشرال|\bnatural\b|\bdry\b|sun[\s-]*dried/i.test(norm)) {
    groups.push('طبيعية/مجففة');
  }
  if (/مغسول|غسيل|غسل|واشد|\bwashed\b|wet[\s-]*process/i.test(norm)) {
    groups.push('مغسولة');
  }
  if (/عسل|هوني|\bhoney\b|pulped[\s-]*natural/i.test(norm)) {
    groups.push('عسلية');
  }
  if (/لا\s*هوائ|نقع\s*كربون|تخمير\s*كربون|كربون[ي]?|انيروب|انايروب|anaerobic|carbonic|\bcm\b/i.test(norm)) {
    groups.push('لاهوائية');
  }
  if (
    /مشترك|تخمير\s+مع|مستخلص|منقوع|منكه|معطر|كو[\s-]*فيرمنت|مخمر[ه]?\s+مع|تخمير\s*(?:بال|ب)?فواك|cherry\s*madness|co[\s-]?ferment|\binfused\b|flavou?red/i.test(
      norm
    )
  ) {
    groups.push('تخمير مشترك');
  }
  if (
    /منزوع|ديكاف|كافيين|قصب\s*السكر|المياه\s*السويسري|الماء\s*السويسري|decaf|swiss\s*water|sugar\s*cane|ethyl\s*acetate|\bea\b/i.test(
      norm
    )
  ) {
    groups.push('منزوعة الكافيين');
  }

  if (groups.length === 0) {
    groups.push('أخرى');
  }

  return groups;
}

export interface CropFilterOptions {
  suitableFor?: CropSuitableFor | '';
  origin?: string;
  process?: string;
  availableOnly?: boolean;
  sortBy?: CropSortBy;
}

/**
 * Filters and sorts crops for Crops & Roastery views:
 * - Filters by suitableFor ('فلتر' and 'إسبريسو' also include 'أومني' crops), origin, grouped process, and availableOnly
 * - ALWAYS orders available crops (`available !== false`) before sold-out crops (`available === false`)
 * - Within each availability group, sorts by 'newest', 'price_asc', or 'price_desc'
 */
export function filterAndSortCrops(
  crops: readonly Crop[],
  options: CropFilterOptions = {}
): Crop[] {
  const {
    suitableFor = '',
    origin = '',
    process = '',
    availableOnly = false,
    sortBy = 'newest',
  } = options;

  const normOrigin = origin.trim();
  const normProcess = process.trim();
  const isGroupedProcessFilter = normProcess !== '' && CROP_PROCESS_GROUP_SET.has(normProcess);

  const filtered = crops.filter((crop) => {
    if (availableOnly && crop.available === false) return false;
    if (suitableFor) {
      if (suitableFor === 'فلتر') {
        if (crop.suitableFor !== 'فلتر' && crop.suitableFor !== 'أومني') return false;
      } else if (suitableFor === 'إسبريسو') {
        if (crop.suitableFor !== 'إسبريسو' && crop.suitableFor !== 'أومني') return false;
      } else if (crop.suitableFor !== suitableFor) {
        return false;
      }
    }
    if (normOrigin && (crop.origin || '').trim() !== normOrigin) return false;
    if (normProcess) {
      if (isGroupedProcessFilter) {
        if (!getCropProcessGroups(crop.process).includes(normProcess as CropProcessGroup)) return false;
      } else if ((crop.process || '').trim() !== normProcess) {
        return false;
      }
    }
    return true;
  });

  // Preserve original index for deterministic tie-breaking
  const indexed = filtered.map((crop, index) => ({ crop, index }));

  indexed.sort((a, b) => {
    const aAvail = a.crop.available !== false ? 1 : 0;
    const bAvail = b.crop.available !== false ? 1 : 0;
    if (aAvail !== bAvail) return bAvail - aAvail;

    if (sortBy === 'price_asc' || sortBy === 'price_desc') {
      const aHasPrice = typeof a.crop.priceIQD === 'number' && Number.isFinite(a.crop.priceIQD);
      const bHasPrice = typeof b.crop.priceIQD === 'number' && Number.isFinite(b.crop.priceIQD);
      if (aHasPrice !== bHasPrice) return aHasPrice ? -1 : 1;
      if (aHasPrice && bHasPrice && a.crop.priceIQD !== b.crop.priceIQD) {
        return sortBy === 'price_asc'
          ? (a.crop.priceIQD as number) - (b.crop.priceIQD as number)
          : (b.crop.priceIQD as number) - (a.crop.priceIQD as number);
      }
    } else {
      // newest
      const aDate = a.crop.createdAt || '';
      const bDate = b.crop.createdAt || '';
      if (aDate !== bDate) {
        if (!aDate) return 1;
        if (!bDate) return -1;
        return bDate.localeCompare(aDate);
      }
    }

    return a.index - b.index;
  });

  return indexed.map((entry) => entry.crop);
}

/**
 * Sorts roasteries so official sponsors (`isOfficialSponsor === true`) always appear first (Rule 10و: no name checks).
 */
export function sortRoasteriesSponsorFirst(roasteries: Roastery[]): Roastery[] {
  return [...roasteries].sort((a, b) => {
    const aSponsor = a.isOfficialSponsor === true ? 1 : 0;
    const bSponsor = b.isOfficialSponsor === true ? 1 : 0;
    return bSponsor - aSponsor;
  });
}




