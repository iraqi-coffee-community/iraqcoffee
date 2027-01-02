import { decodeFirestoreDocument, getFirestoreRestBaseUrl } from './firebaseAuthRest.js';

export const PUBLIC_API_CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=86400';

export interface PublicApiResponse {
  status: (code: number) => PublicApiResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

export interface PublicApiRequest {
  method?: string;
}

interface FirestoreFieldFilter {
  field: { fieldPath: string };
  op: 'EQUAL' | 'GREATER_THAN' | 'GREATER_THAN_OR_EQUAL' | 'IN';
  value: Record<string, unknown>;
}

/**
 * Executes an anonymous public Firestore REST `runQuery` matching `firestore.rules` `allow list` constraints,
 * automatically paginating in batches of `pageSize` (default 500) until the end of the collection so large
 * collections (e.g. cafes, cafe_ratings) are never truncated.
 * Uses only built-in single-field indexes (`__name__` for EQUAL/IN, `[fieldPath, __name__]` for range ops).
 * ZERO Admin SDK, ZERO secrets, ZERO private collections.
 */
export async function runPublicFirestoreQuery(
  collectionId: string,
  fieldFilter: FirestoreFieldFilter,
  pageSize = 500,
  fetchImpl: typeof fetch = fetch,
  maxPages = 50
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `${getFirestoreRestBaseUrl()}:runQuery`;
  const effectivePageSize = Math.max(1, Math.floor(pageSize));
  const effectiveMaxPages = Math.max(1, Math.floor(maxPages));
  const isRangeOp =
    fieldFilter.op === 'GREATER_THAN' || fieldFilter.op === 'GREATER_THAN_OR_EQUAL';
  const orderBy = isRangeOp
    ? [
        { field: { fieldPath: fieldFilter.field.fieldPath }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
      ]
    : [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }];

  const docs: Array<{ id: string; data: Record<string, unknown> }> = [];
  const seenIds = new Set<string>();
  let cursorValues: Array<Record<string, unknown>> | null = null;
  let lastCursorName: string | null = null;

  for (let page = 0; page < effectiveMaxPages; page++) {
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId }],
      where: { fieldFilter },
      orderBy,
      limit: effectivePageSize,
    };
    if (cursorValues) {
      structuredQuery.startAt = {
        values: cursorValues,
        before: false,
      };
    }

    const resp = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ structuredQuery }),
    });

    if (!resp.ok) {
      throw new Error(`FIRESTORE_REST_${resp.status}`);
    }

    const rows = (await resp.json()) as Array<{
      document?: { name?: string; fields?: Record<string, unknown> };
    }>;

    let pageDocsCount = 0;
    let lastDoc: { name?: string; fields?: Record<string, unknown> } | null = null;

    for (const row of rows) {
      if (row.document) {
        pageDocsCount++;
        lastDoc = row.document;
        const decoded = decodeFirestoreDocument(row.document);
        if (decoded && decoded.id && !seenIds.has(decoded.id)) {
          seenIds.add(decoded.id);
          docs.push(decoded);
        }
      }
    }

    if (pageDocsCount < effectivePageSize) break;
    if (!lastDoc || typeof lastDoc.name !== 'string' || !lastDoc.name) break;
    if (lastDoc.name === lastCursorName) break;

    if (isRangeOp) {
      const rawFieldVal = lastDoc.fields?.[fieldFilter.field.fieldPath] as
        | Record<string, unknown>
        | undefined;
      if (!rawFieldVal) break;
      cursorValues = [rawFieldVal, { referenceValue: lastDoc.name }];
    } else {
      cursorValues = [{ referenceValue: lastDoc.name }];
    }
    lastCursorName = lastDoc.name;
  }

  return docs;
}

function asOptionalString(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim().length > 0 ? val : undefined;
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asOptionalNumber(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

function asDateIso(val: unknown): string {
  if (typeof val === 'string' && val.length >= 10) return val.slice(0, 10);
  return '';
}

export function resolvePublicOwnership(
  d: Record<string, unknown>
): 'unclaimed' | 'claim_pending' | 'claimed' {
  const rawOwner =
    typeof d.ownerUid === 'string' && d.ownerUid.trim().length > 0
      ? d.ownerUid.trim()
      : typeof d.ownerMemberId === 'string' && d.ownerMemberId.trim().length > 0
      ? d.ownerMemberId.trim()
      : '';
  const hasRealOwner = rawOwner.length > 0;
  const rawOwnership = d.ownership;
  if (
    hasRealOwner &&
    (rawOwnership === 'claimed' ||
      rawOwnership === undefined ||
      rawOwnership === null ||
      rawOwnership === '')
  ) {
    return 'claimed';
  }
  if (rawOwnership === 'claim_pending') {
    return 'claim_pending';
  }
  return 'unclaimed';
}

/**
 * STRICT PUBLIC ALLOWLIST SERIALIZERS
 * Every serializer explicitly enumerates ONLY safe public fields.
 * Private fields (`ownerPhone`, `email`, `proofImage`, `qrToken`, `ownerUid`, `managers`,
 * `addedByAdminUid`, `userLat`, `userLng`, `reminder14SentFor`, `reminder3SentFor`, etc.)
 * are NEVER emitted.
 */

export function serializePublicCafe(
  id: string,
  d: Record<string, unknown>,
  ratings: Array<Record<string, unknown>> = [],
  offers: Array<Record<string, unknown>> = []
): Record<string, unknown> | null {
  if (d.status !== 'approved') return null;
  const out: Record<string, unknown> = {
    id,
    name: asString(d.name),
    governorate: asString(d.governorate),
    neighborhood: asString(d.neighborhood),
    about: asString(d.about),
    specialty: asString(d.specialty),
    ownership: resolvePublicOwnership(d),
    status: 'approved',
    ratings,
    offers,
  };
  const cafeType = asOptionalString(d.cafeType);
  if (cafeType) out.cafeType = cafeType;
  const publicPhone = asOptionalString(d.publicPhone);
  if (publicPhone) out.publicPhone = publicPhone;
  const parentCafeId = asOptionalString(d.parentCafeId);
  if (parentCafeId) out.parentCafeId = parentCafeId;
  const photo = asOptionalString(d.photo);
  if (photo) out.photo = photo;
  const photoThumb = asOptionalString(d.photoThumb);
  if (photoThumb) out.photoThumb = photoThumb;
  const instagram = asOptionalString(d.instagram);
  if (instagram) out.instagram = instagram;
  const lat = asOptionalNumber(d.lat);
  const lng = asOptionalNumber(d.lng);
  if (lat !== undefined && lng !== undefined) {
    out.lat = lat;
    out.lng = lng;
  }
  const features = sanitizePublicCafeFeatures(d.features);
  if (features.length > 0) out.features = features;
  const smoking = sanitizePublicCafeSmoking(d.smoking);
  if (smoking) out.smoking = smoking;
  const hours = sanitizePublicCafeHours(d.hours);
  if (hours) out.hours = hours;
  const createdAt = asDateIso(d.createdAt);
  if (createdAt) out.createdAt = createdAt;
  return out;
}

const PUBLIC_CAFE_FEATURE_ALLOWLIST = new Set([
  'garden', 'outdoor_seating', 'parking', 'family_section', 'kids_area', 'private_rooms', 'prayer_room', 'wheelchair',
  'wifi', 'power_outlets', 'quiet_study', 'meeting_room',
  'specialty_coffee', 'v60', 'espresso', 'cold_brew', 'decaf', 'plant_milk', 'beans_retail',
  'food', 'desserts', 'delivery', 'drive_thru', 'card_payment', 'reservation',
  'board_games', 'sports_screens', 'shisha',
]);

const PUBLIC_CAFE_SMOKING_ALLOWLIST = new Set(['none', 'outdoor', 'separate', 'allowed']);
const PUBLIC_HOURS_DAY_REGEX =
  /^(|closed|24h|([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9])$/;

function sanitizePublicCafeFeatures(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!PUBLIC_CAFE_FEATURE_ALLOWLIST.has(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 30) break;
  }
  return out;
}

function sanitizePublicCafeSmoking(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return PUBLIC_CAFE_SMOKING_ALLOWLIST.has(trimmed) ? trimmed : undefined;
}

function sanitizePublicCafeHours(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw) || raw.length !== 7) return undefined;
  const out: string[] = [];
  let hasAny = false;
  for (const item of raw) {
    if (typeof item !== 'string' || !PUBLIC_HOURS_DAY_REGEX.test(item)) return undefined;
    if (item !== '') hasAny = true;
    out.push(item);
  }
  return hasAny ? out : undefined;
}

export function serializePublicCafeRating(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  if (d.hidden === true) return null;
  const cafeId = asOptionalString(d.cafeId);
  if (!cafeId) return null;
  const out: Record<string, unknown> = {
    id,
    cafeId,
    memberId: asString(d.memberUid),
    coffee: Number(d.coffee) || 0,
    service: Number(d.service) || 0,
    place: Number(d.place) || 0,
    hasVisitStamp: d.hasVisitStamp === true,
    verifiedVisit: d.verifiedVisit === true,
    createdAt: asDateIso(d.createdAt),
  };
  const authorName = asOptionalString(d.authorName);
  if (authorName) out.authorName = authorName;
  const authorGovernorate = asOptionalString(d.authorGovernorate);
  if (authorGovernorate) out.authorGovernorate = authorGovernorate;
  const note = asOptionalString(d.note);
  if (note) out.note = note;
  const ownerReply = asOptionalString(d.ownerReply);
  if (ownerReply) out.ownerReply = ownerReply;
  const ownerReplyAt = asOptionalString(d.ownerReplyAt);
  if (ownerReplyAt) out.ownerReplyAt = ownerReplyAt;
  const updatedAt = asDateIso(d.updatedAt);
  if (updatedAt) out.updatedAt = updatedAt;
  return out;
}

export function serializePublicCafeOffer(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  const cafeId = asOptionalString(d.cafeId);
  const title = asOptionalString(d.title);
  if (!cafeId || !title) return null;
  const out: Record<string, unknown> = {
    id,
    cafeId,
    title,
    details: asString(d.details),
    memberCardRequired: d.memberCardRequired === true,
    validUntil: asString(d.validUntil),
    createdAt: asDateIso(d.createdAt),
  };
  const discountLabel = asOptionalString(d.discountLabel);
  if (discountLabel) out.discountLabel = discountLabel;
  return out;
}

export function serializePublicRoastery(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  if (d.status !== 'approved') return null;
  const onlineOnly = d.onlineOnly === true;
  const out: Record<string, unknown> = {
    id,
    name: asString(d.name),
    city: asString(d.city),
    about: asString(d.about),
    phone: asString(d.phone),
    instagram: asString(d.instagram),
    address: asString(d.address),
    logoText: asString(d.logoText),
    onlineOnly,
    isOfficialSponsor: d.isOfficialSponsor === true,
    ownership: resolvePublicOwnership(d),
    status: 'approved',
    createdAt: asDateIso(d.createdAt),
  };
  const logoImage = asOptionalString(d.logoImage);
  if (logoImage) out.logoImage = logoImage;
  const coverImage = asOptionalString(d.coverImage);
  if (coverImage) out.coverImage = coverImage;
  if (!onlineOnly) {
    const lat = asOptionalNumber(d.lat);
    const lng = asOptionalNumber(d.lng);
    if (lat !== undefined && lng !== undefined) {
      out.lat = lat;
      out.lng = lng;
    }
  }
  return out;
}

export function serializePublicCrop(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  // Never leak draft crops publicly
  if (d.status === 'draft') return null;
  const roasteryId = asOptionalString(d.roasteryId);
  const name = asOptionalString(d.name);
  if (!roasteryId || !name) return null;

  const out: Record<string, unknown> = {
    id,
    roasteryId,
    name,
    available: d.available !== false,
    status: 'published',
  };
  const optionalStrings = [
    'origin',
    'region',
    'producer',
    'process',
    'variety',
    'roastLevel',
    'suitableFor',
    'description',
    'photo',
    'photoThumb',
  ] as const;
  for (const key of optionalStrings) {
    const v = asOptionalString(d[key]);
    if (v) out[key] = key === 'producer' ? v.slice(0, 120) : v;
  }
  if (typeof d.altitude === 'string' && d.altitude.trim()) {
    out.altitude = d.altitude.trim();
  } else if (typeof d.altitude === 'number' && Number.isFinite(d.altitude)) {
    out.altitude = String(d.altitude);
  }
  if (Array.isArray(d.tastingNotes)) {
    const notes = d.tastingNotes.filter((n): n is string => typeof n === 'string' && n.trim().length > 0);
    if (notes.length > 0) out.tastingNotes = notes;
  }
  const cupScore = asOptionalNumber(d.cupScore);
  if (cupScore !== undefined && cupScore >= 0 && cupScore <= 100) {
    out.cupScore = Math.round(cupScore * 100) / 100;
  }
  const priceIQD = asOptionalNumber(d.priceIQD);
  if (priceIQD !== undefined) out.priceIQD = priceIQD;
  const weightGrams = asOptionalNumber(d.weightGrams);
  if (weightGrams !== undefined) out.weightGrams = weightGrams;
  if (Array.isArray(d.photos)) {
    const photos = d.photos
      .filter((u): u is string => typeof u === 'string' && /^https:\/\/.+/i.test(u.trim()))
      .map((u) => u.trim().slice(0, 2048))
      .slice(0, 4);
    if (photos.length > 0) out.photos = photos;
  }
  const purchaseUrl = asOptionalString(d.purchaseUrl);
  if (purchaseUrl && /^https:\/\/.+/i.test(purchaseUrl)) {
    out.purchaseUrl = purchaseUrl;
  }
  const createdAt = asOptionalString(d.createdAt);
  if (createdAt) out.createdAt = createdAt;
  return out;
}

export function serializePublicSupplier(
  id: string,
  d: Record<string, unknown>,
  posts: Array<Record<string, unknown>> = []
): Record<string, unknown> | null {
  if (d.status !== 'approved') return null;
  const out: Record<string, unknown> = {
    id,
    name: asString(d.name),
    category: asString(d.category),
    governorate: asString(d.governorate),
    about: asString(d.about),
    contact: asString(d.contact),
    ownership: resolvePublicOwnership(d),
    monthlyPlanIQD: Number(d.monthlyPlanIQD) || 0,
    status: 'approved',
    posts,
    createdAt: asDateIso(d.createdAt),
  };
  const address = asOptionalString(d.address);
  if (address) out.address = address;
  const lat = asOptionalNumber(d.lat);
  const lng = asOptionalNumber(d.lng);
  if (lat !== undefined && lng !== undefined) {
    out.lat = lat;
    out.lng = lng;
  }
  return out;
}

export function serializePublicSupplierPost(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  const supplierId = asOptionalString(d.supplierId);
  const title = asOptionalString(d.title);
  if (!supplierId || !title) return null;
  const out: Record<string, unknown> = {
    id,
    supplierId,
    type: asString(d.type, 'عرض خاص'),
    title,
    details: asString(d.details),
    createdAt: asDateIso(d.createdAt),
  };
  const priceIQD = asOptionalNumber(d.priceIQD);
  if (priceIQD !== undefined) out.priceIQD = priceIQD;
  return out;
}

export function serializePublicRecipe(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  const title = asOptionalString(d.title);
  if (!title) return null;
  const out: Record<string, unknown> = {
    id,
    authorId: asString(d.authorUid),
    authorName: asString(d.authorName),
    title,
    method: asString(d.method),
    doseGrams: Number(d.doseGrams) || 0,
    waterMl: Number(d.waterMl) || 0,
    tempC: Number(d.tempC) || 0,
    timeDisplay: asString(d.timeDisplay),
    grinderId: asString(d.grinderId),
    grindSetting: asString(d.grindSetting),
    steps: Array.isArray(d.steps)
      ? d.steps.filter((s): s is string => typeof s === 'string')
      : [],
    createdAt: asDateIso(d.createdAt),
  };
  const cropId = asOptionalString(d.cropId);
  if (cropId) out.cropId = cropId;
  const customCoffeeName = asOptionalString(d.customCoffeeName);
  if (customCoffeeName) out.customCoffeeName = customCoffeeName;
  const customGrinderName = asOptionalString(d.customGrinderName);
  if (customGrinderName) out.customGrinderName = customGrinderName;
  const yieldGrams = asOptionalNumber(d.yieldGrams);
  if (yieldGrams !== undefined) out.yieldGrams = yieldGrams;
  const yieldGramsMax = asOptionalNumber(d.yieldGramsMax);
  if (yieldGramsMax !== undefined && (yieldGrams === undefined || yieldGramsMax >= yieldGrams)) {
    out.yieldGramsMax = yieldGramsMax;
  }
  const photo = asOptionalString(d.photo);
  if (photo) out.photo = photo;
  const photoThumb = asOptionalString(d.photoThumb);
  if (photoThumb) out.photoThumb = photoThumb;
  return out;
}

const PUBLIC_GRINDER_RANGE_KEYS = [
  'espresso',
  'moka',
  'aeropress',
  'pour_over',
  'chemex',
  'french_press',
  'cold_brew',
] as const;

export function serializePublicGrinder(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  const name = asOptionalString(d.name);
  const brand = asOptionalString(d.brand);
  if (!name || !brand) return null;
  const out: Record<string, unknown> = {
    id,
    name,
    brand,
    type: asString(d.type),
    addedByMemberId: asString(d.addedByMemberId),
  };
  const photo = asOptionalString(d.photo);
  if (photo) out.photo = photo;
  const photoThumb = asOptionalString(d.photoThumb);
  if (photoThumb) out.photoThumb = photoThumb;
  const unit = asOptionalString(d.unit);
  if (unit) out.unit = unit.slice(0, 40);
  const clicksPerRotation = asOptionalString(d.clicksPerRotation);
  if (clicksPerRotation) out.clicksPerRotation = clicksPerRotation.slice(0, 30);
  const note = asOptionalString(d.note);
  if (note) out.note = note.slice(0, 500);
  const sourceType = asOptionalString(d.sourceType);
  if (sourceType) out.sourceType = sourceType.slice(0, 60);
  const sourceUrl = asOptionalString(d.sourceUrl);
  if (sourceUrl && /^https:\/\/.+/i.test(sourceUrl)) {
    out.sourceUrl = sourceUrl.slice(0, 500);
  }
  if (d.ranges && typeof d.ranges === 'object' && !Array.isArray(d.ranges)) {
    const rawRanges = d.ranges as Record<string, unknown>;
    const cleanRanges: Record<string, { min?: string; max?: string }> = {};
    for (const key of PUBLIC_GRINDER_RANGE_KEYS) {
      const entry = rawRanges[key];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const e = entry as Record<string, unknown>;
      const min = asOptionalString(e.min)?.slice(0, 30);
      const max = asOptionalString(e.max)?.slice(0, 30);
      if (min || max) {
        cleanRanges[key] = {
          ...(min ? { min } : {}),
          ...(max ? { max } : {}),
        };
      }
    }
    if (Object.keys(cleanRanges).length > 0) {
      out.ranges = cleanRanges;
    }
  }
  return out;
}

const PUBLIC_LESSON_LEVEL_ORDER: Record<string, number> = {
  'مبتدئ': 0,
  'متمرس': 1,
  'محترف': 2,
  'خبير': 3,
};

export function serializePublicLesson(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  if (d.status === 'draft') return null;
  const title = asOptionalString(d.title);
  if (!title) return null;
  const body = Array.isArray(d.body)
    ? d.body.filter((line): line is string => typeof line === 'string' && line.trim().length > 0).slice(0, 60)
    : [];
  const out: Record<string, unknown> = {
    id,
    title,
    level: asString(d.level, 'مبتدئ'),
    durationMin: Math.max(1, Math.min(180, Number(d.durationMin) || 5)),
    instructor: asString(d.instructor),
    summary: asString(d.summary),
    body,
    status: 'published',
  };
  const photo = asOptionalString(d.photo);
  if (photo && /^https:\/\/.+/i.test(photo)) out.photo = photo;
  const photoThumb = asOptionalString(d.photoThumb);
  if (photoThumb && /^https:\/\/.+/i.test(photoThumb)) out.photoThumb = photoThumb;
  const videoUrl = asOptionalString(d.videoUrl);
  if (
    videoUrl &&
    /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|instagram\.com)\/.+/i.test(videoUrl)
  ) {
    out.videoUrl = videoUrl;
  }
  return out;
}

export function sortSerializedPublicLessons(
  items: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  return [...items].sort((a, b) => {
    const rankA = PUBLIC_LESSON_LEVEL_ORDER[String(a.level || '')] ?? 99;
    const rankB = PUBLIC_LESSON_LEVEL_ORDER[String(b.level || '')] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return String(a.title || '').localeCompare(String(b.title || ''), 'ar');
  });
}

export function serializePublicEvent(
  id: string,
  d: Record<string, unknown>,
  rsvpCount?: number
): Record<string, unknown> | null {
  if (d.status === 'draft') return null;
  const title = asOptionalString(d.title);
  const date = asOptionalString(d.date);
  if (!title || !date) return null;
  const storedCount = asOptionalNumber(d.attendeesCount);
  const attendeesCount =
    typeof rsvpCount === 'number' && Number.isFinite(rsvpCount)
      ? Math.max(0, Math.round(rsvpCount), storedCount ? Math.round(storedCount) : 0)
      : storedCount !== undefined && storedCount >= 0
      ? Math.round(storedCount)
      : 0;
  const startTime = asOptionalString(d.startTime);
  const endTime = asOptionalString(d.endTime);
  const time =
    asOptionalString(d.time) || (startTime && endTime ? `${startTime} – ${endTime}` : startTime || '');

  const out: Record<string, unknown> = {
    id,
    title,
    date,
    time,
    governorate: asString(d.governorate, 'بغداد'),
    location: asString(d.location),
    description: asString(d.description),
    status: 'published',
    // Strictly omit member UIDs; return aggregate count only
    attendeeIds: [],
    attendeesCount,
  };
  if (startTime) out.startTime = startTime;
  if (endTime) out.endTime = endTime;
  const lat = asOptionalNumber(d.lat);
  const lng = asOptionalNumber(d.lng);
  if (lat !== undefined && lng !== undefined) {
    out.lat = lat;
    out.lng = lng;
  }
  const priceIQD = asOptionalNumber(d.priceIQD);
  if (priceIQD !== undefined && priceIQD >= 0) out.priceIQD = Math.round(priceIQD);
  const capacity = asOptionalNumber(d.capacity);
  if (capacity !== undefined && capacity > 0) out.capacity = Math.round(capacity);
  const registrationUrl = asOptionalString(d.registrationUrl);
  if (registrationUrl && /^https:\/\/.+/i.test(registrationUrl)) {
    out.registrationUrl = registrationUrl;
  }
  const photo = asOptionalString(d.photo);
  if (photo && /^https:\/\/.+/i.test(photo)) out.photo = photo;
  const photoThumb = asOptionalString(d.photoThumb);
  if (photoThumb && /^https:\/\/.+/i.test(photoThumb)) out.photoThumb = photoThumb;
  return out;
}

export function serializePublicContestEntry(
  id: string,
  d: Record<string, unknown>,
  votesCount?: number
): Record<string, unknown> | null {
  const contestId = asOptionalString(d.contestId);
  const title = asOptionalString(d.title);
  if (!contestId || !title) return null;
  const storedVotes = asOptionalNumber(d.votesCount);
  const finalVotes =
    typeof votesCount === 'number' && Number.isFinite(votesCount)
      ? Math.max(0, Math.round(votesCount), storedVotes ? Math.round(storedVotes) : 0)
      : storedVotes !== undefined && storedVotes >= 0
      ? Math.round(storedVotes)
      : 0;
  const out: Record<string, unknown> = {
    id,
    contestId,
    // Strictly omit voter UIDs and member UIDs publicly
    memberId: '',
    title,
    note: asString(d.note),
    voterIds: [],
    votesCount: finalVotes,
  };
  const photo = asOptionalString(d.photo);
  if (photo) out.photo = photo;
  return out;
}

export function serializePublicContest(
  id: string,
  d: Record<string, unknown>,
  entries: Array<Record<string, unknown>> = []
): Record<string, unknown> | null {
  if (d.status === 'draft') return null;
  const title = asOptionalString(d.title);
  const deadline = asOptionalString(d.deadline);
  if (!title || !deadline) return null;
  const out: Record<string, unknown> = {
    id,
    title,
    category: asString(d.category, 'لاتيه آرت'),
    prize: asString(d.prize),
    deadline,
    description: asString(d.description),
    active: d.active !== false,
    status: 'published',
    entries,
  };
  const startDate = asOptionalString(d.startDate);
  if (startDate) out.startDate = startDate;
  const rules = asOptionalString(d.rules);
  if (rules) out.rules = rules;
  const bannerImage = asOptionalString(d.bannerImage);
  if (bannerImage && /^https:\/\/.+/i.test(bannerImage)) out.bannerImage = bannerImage;
  const bannerThumb = asOptionalString(d.bannerThumb);
  if (bannerThumb && /^https:\/\/.+/i.test(bannerThumb)) out.bannerThumb = bannerThumb;
  return out;
}

export function serializePublicMarketListing(
  id: string,
  d: Record<string, unknown>
): Record<string, unknown> | null {
  const status = d.status;
  if (status !== 'approved' && status !== 'sold') return null;
  const title = asOptionalString(d.title);
  if (!title) return null;
  const photos = Array.isArray(d.photos)
    ? d.photos.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 6)
    : [];
  return {
    id,
    // Omit sellerUid from public cache; signed-in seller's own listings hydrate sellerId privately
    sellerId: '',
    title,
    description: asString(d.description),
    priceIQD: Number(d.priceIQD) || 0,
    governorate: asString(d.governorate, 'بغداد'),
    photos,
    // Omit seller phone from unauthenticated public cache; signed-in members hydrate it privately
    contact: '',
    status,
    createdAt: asDateIso(d.createdAt),
  };
}
