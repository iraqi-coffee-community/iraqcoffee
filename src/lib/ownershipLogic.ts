import { isValidIraqCoords } from '../config/mapConfig';
import {
  Cafe,
  CafeType,
  IraqiGovernorate,
  OwnershipClaim,
  PlaceEntityType,
  PlaceOwnershipStatus,
  Roastery,
  Supplier,
  SupplierCategory,
} from '../types';
import { CAFE_TYPES, IRAQI_GOVERNORATES, SUPPLIER_CATEGORIES } from './constants';

export interface OwnablePlaceLike {
  id: string;
  name: string;
  ownerUid?: string | null;
  ownerMemberId?: string | null;
  addedByAdminUid?: string;
  ownership?: PlaceOwnershipStatus;
  managers?: string[];
}

export function getPlaceOwnerUid(place: OwnablePlaceLike | null | undefined): string | null {
  if (!place) return null;
  const uid = place.ownerUid !== undefined ? place.ownerUid : place.ownerMemberId;
  if (!uid || typeof uid !== 'string' || !uid.trim()) return null;
  return uid.trim();
}

export function getEffectivePlaceOwnership(
  place: OwnablePlaceLike | null | undefined,
  claims?: OwnershipClaim[],
  entityType?: PlaceEntityType
): PlaceOwnershipStatus {
  if (!place) return 'unclaimed';
  const ownerUid = getPlaceOwnerUid(place);
  const hasExplicitNullOwner =
    (place.ownerUid === null || place.ownerMemberId === null) && !ownerUid;
  if (place.ownership === 'claimed') {
    // Public API responses intentionally omit ownerUid/ownerMemberId and precompute ownership on the server.
    // Trust `ownership === 'claimed'` unless an explicit null owner is present on a full Firestore record.
    return hasExplicitNullOwner ? 'unclaimed' : 'claimed';
  }
  if (place.ownership === 'claim_pending') return 'claim_pending';
  if (place.ownership === 'unclaimed') {
    if (
      claims &&
      entityType &&
      claims.some(
        (c) =>
          c.entityType === entityType &&
          c.entityId === place.id &&
          (c.status === 'pending' || c.status === 'info_requested')
      )
    ) {
      return 'claim_pending';
    }
    return 'unclaimed';
  }
  // Legacy documents without explicit `ownership` field:
  // If they have a real ownerUid (and weren't explicitly marked admin-unclaimed), treat as claimed; otherwise unclaimed.
  if (ownerUid) return 'claimed';
  if (
    claims &&
    entityType &&
    claims.some(
      (c) =>
        c.entityType === entityType &&
        c.entityId === place.id &&
        (c.status === 'pending' || c.status === 'info_requested')
    )
  ) {
    return 'claim_pending';
  }
  return 'unclaimed';
}

/**
 * Claim button ("هل هذا مكانك؟ استلم إدارته") must ONLY appear on strictly unclaimed places.
 */
export function canShowPlaceClaimButton(
  place: OwnablePlaceLike | null | undefined,
  claims?: OwnershipClaim[],
  entityType?: PlaceEntityType,
  currentUid?: string | null
): boolean {
  if (!place) return false;
  if (getEffectivePlaceOwnership(place, claims, entityType) !== 'unclaimed') {
    return false;
  }
  if (
    currentUid &&
    claims &&
    entityType &&
    claims.some(
      (c) =>
        c.entityType === entityType &&
        c.entityId === place.id &&
        c.applicantUid === currentUid &&
        (c.status === 'pending' || c.status === 'info_requested')
    )
  ) {
    return false;
  }
  return true;
}

export function isPlaceOwner(place: OwnablePlaceLike | null | undefined, uid?: string | null): boolean {
  if (!place || !uid) return false;
  const ownership = getEffectivePlaceOwnership(place);
  if (ownership !== 'claimed') return false;
  return getPlaceOwnerUid(place) === uid;
}

export function isPlaceManager(place: OwnablePlaceLike | null | undefined, uid?: string | null): boolean {
  if (!place || !uid) return false;
  if (getEffectivePlaceOwnership(place) !== 'claimed') return false;
  return Array.isArray(place.managers) && place.managers.includes(uid);
}

export function isPlaceOwnerOrManager(place: OwnablePlaceLike | null | undefined, uid?: string | null): boolean {
  return isPlaceOwner(place, uid) || isPlaceManager(place, uid);
}

export function canManagePlace(
  place: OwnablePlaceLike | null | undefined,
  uid: string | null | undefined,
  hasAdminPermission: boolean
): boolean {
  if (hasAdminPermission) return true;
  return isPlaceOwnerOrManager(place, uid);
}

export function canManagePlaceManagers(
  place: OwnablePlaceLike | null | undefined,
  uid: string | null | undefined,
  hasAdminPermission: boolean
): boolean {
  if (hasAdminPermission) return true;
  return isPlaceOwner(place, uid);
}

/**
 * Only the actual claimed Owner or listed Managers are barred from rating their cafe.
 * An Admin who merely added an unclaimed cafe (`addedByAdminUid`) is NOT barred from rating it.
 */
export function canMemberRateCafe(
  cafe: Cafe,
  memberUid?: string | null
): { allowed: boolean; reason?: string } {
  if (!memberUid) return { allowed: false, reason: 'سجّل دخولك أولاً لتقييم الكافيه.' };
  if (isPlaceOwner(cafe, memberUid)) {
    return { allowed: false, reason: 'لا يمكن لمالك الكافيه تقييم كافيهه الخاص.' };
  }
  if (isPlaceManager(cafe, memberUid)) {
    return { allowed: false, reason: 'لا يمكن لمدير الكافيه تقييم الكافيه الذي يديره.' };
  }
  return { allowed: true };
}

/**
 * Visitor-facing ownership badge text:
 * - Claimed by owner -> "يديرها المالك"
 * - Otherwise -> "أضافته إدارة المجتمع"
 */
export function getPlaceOwnershipVisitorLabel(place: OwnablePlaceLike | null | undefined): {
  claimed: boolean;
  label: string;
} {
  const claimed = getEffectivePlaceOwnership(place) === 'claimed';
  return {
    claimed,
    label: claimed ? 'يديرها المالك' : 'أضافته إدارة المجتمع',
  };
}

/**
 * Merges CDN-cached public places (which omit ownerUid & managers) with Firestore records
 * fetched for the signed-in owner/manager/admin, preserving public sub-collections (ratings, offers, posts).
 */
export function mergePublicAndMemberRoasteries(
  publicRoasteries: Roastery[],
  memberRoasteries: Roastery[]
): Roastery[] {
  const map = new Map<string, Roastery>();
  for (const r of publicRoasteries) map.set(r.id, r);
  for (const fresh of memberRoasteries) map.set(fresh.id, fresh);
  return Array.from(map.values());
}

export function mergePublicAndMemberCafes(
  publicCafes: Cafe[],
  memberCafes: Cafe[],
  privatePhones: Record<string, string> = {}
): Cafe[] {
  const pubById = new Map(publicCafes.map((c) => [c.id, c]));
  const map = new Map<string, Cafe>();
  for (const c of publicCafes) map.set(c.id, c);
  for (const fresh of memberCafes) {
    const pubMatch = pubById.get(fresh.id);
    map.set(fresh.id, {
      ...fresh,
      ratings: pubMatch ? pubMatch.ratings : fresh.ratings,
      offers: pubMatch ? pubMatch.offers : fresh.offers,
    });
  }
  return Array.from(map.values()).map((c) =>
    privatePhones[c.id] ? { ...c, ownerPhone: privatePhones[c.id] } : c
  );
}

export function mergePublicAndMemberSuppliers(
  publicSuppliers: Supplier[],
  memberSuppliers: Supplier[],
  privatePhones: Record<string, string> = {}
): Supplier[] {
  const pubById = new Map(publicSuppliers.map((s) => [s.id, s]));
  const map = new Map<string, Supplier>();
  for (const s of publicSuppliers) map.set(s.id, s);
  for (const fresh of memberSuppliers) {
    const pubMatch = pubById.get(fresh.id);
    map.set(fresh.id, {
      ...fresh,
      posts: pubMatch ? pubMatch.posts : fresh.posts,
    });
  }
  return Array.from(map.values()).map((s) =>
    privatePhones[s.id] ? { ...s, ownerPhone: privatePhones[s.id] } : s
  );
}

/**
 * Rule 7.ك: Existing admin-added records become unclaimed EXCEPT:
 * - "محمصة طن بن" (roastery)
 * - "محمصة طن بن – توريد الجملة" (supplier)
 * which keep their existing owner account.
 */
export function isTonBonPreservedOwnership(
  entityType: PlaceEntityType,
  place: Pick<OwnablePlaceLike, 'id' | 'name'>
): boolean {
  const normalized = (place.name || '').trim().toLowerCase();
  if (entityType === 'roastery') {
    return (
      place.id === 'r-tonbon' ||
      normalized === 'محمصة طن بن' ||
      normalized.includes('محمصة طن بن') ||
      normalized.includes('tonbon')
    );
  }
  if (entityType === 'supplier') {
    return (
      normalized.includes('محمصة طن بن') &&
      (normalized.includes('الجملة') || normalized.includes('توريد') || normalized.includes('جملة'))
    );
  }
  return false;
}

/**
 * Finds related branches for a cafe (either child branches of this main cafe, or parent + sibling branches).
 */
export function getRelatedCafeBranches(
  cafe: Cafe,
  allCafes: Cafe[]
): { parentCafe: Cafe | null; siblingBranches: Cafe[] } {
  const approved = allCafes.filter((c) => !c.status || c.status === 'approved');
  const rootId = cafe.parentCafeId || cafe.id;
  const parentCafe = cafe.parentCafeId
    ? approved.find((c) => c.id === cafe.parentCafeId) || null
    : null;
  const siblingBranches = approved.filter(
    (c) => c.id !== cafe.id && (c.parentCafeId === rootId || c.id === rootId)
  );
  return { parentCafe, siblingBranches };
}

// ============================================================================
// RFC-4180 CSV Parsing & Validation for Bulk Admin Import (Cafes / Suppliers / Roasteries)
// ============================================================================

export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);
  return rows;
}

export interface CsvImportCafeRow {
  rowNumber: number;
  valid: boolean;
  error?: string;
  data?: Omit<Cafe, 'id' | 'ratings' | 'offers'>;
}

export interface CsvImportSupplierRow {
  rowNumber: number;
  valid: boolean;
  error?: string;
  data?: Omit<Supplier, 'id' | 'posts' | 'createdAt'>;
}

export interface CsvImportRoasteryRow {
  rowNumber: number;
  valid: boolean;
  error?: string;
  data?: Omit<Roastery, 'id' | 'createdAt'>;
}

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function matchGovernorate(val: string): IraqiGovernorate | null {
  const clean = val.trim();
  if (!clean) return null;
  const exact = IRAQI_GOVERNORATES.find((g) => g === clean);
  if (exact) return exact;
  // Common spelling variations
  const normalized = clean.replace(/^محافظة\s+/, '').trim();
  return IRAQI_GOVERNORATES.find((g) => g === normalized) || null;
}

function parseOptionalCoordPair(latStr: string, lngStr: string): { lat?: number; lng?: number; invalid?: boolean } {
  const a = latStr.trim();
  const b = lngStr.trim();
  if (!a && !b) return {};
  const lat = Number(a);
  const lng = Number(b);
  if (!isValidIraqCoords(lat, lng)) return { invalid: true };
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

export function parsePlacesCsv(
  entityType: PlaceEntityType,
  csvText: string
): (CsvImportCafeRow | CsvImportSupplierRow | CsvImportRoasteryRow)[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map(normalizeHeader);
  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.some((a) => h === normalizeHeader(a)));

  const nameIdx = findCol(['name', 'الاسم', 'اسمالمكان', 'اسمالكافيه', 'اسمالمجهز', 'اسمالمحمصة']);
  const govIdx = findCol(['governorate', 'city', 'المحافظة', 'المدينة']);
  const neighborhoodIdx = findCol(['neighborhood', 'area', 'المنطقة', 'الحي']);
  const addressIdx = findCol(['address', 'العنوان']);
  const aboutIdx = findCol(['about', 'description', 'نبذة', 'الوصف']);
  const specialtyIdx = findCol(['specialty', 'التخصص', 'المشروبات']);
  const cafeTypeIdx = findCol(['cafetype', 'type', 'نوعالمكان', 'النوع']);
  const categoryIdx = findCol(['category', 'الفئة', 'التصنيف']);
  const phoneIdx = findCol(['publicphone', 'phone', 'contact', 'الهاتف', 'رقمالهاتف', 'التواصل']);
  const instaIdx = findCol(['instagram', 'انستغرام', 'إنستغرام']);
  const latIdx = findCol(['lat', 'latitude', 'خطالعرض']);
  const lngIdx = findCol(['lng', 'lon', 'longitude', 'خطالطول']);

  const cell = (row: string[], idx: number): string => (idx >= 0 && idx < row.length ? row[idx].trim() : '');

  const results: (CsvImportCafeRow | CsvImportSupplierRow | CsvImportRoasteryRow)[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const row = matrix[i];
    const rowNumber = i + 1;
    const name = cell(row, nameIdx);
    const gov = matchGovernorate(cell(row, govIdx));
    const about = cell(row, aboutIdx);
    const phone = cell(row, phoneIdx);
    const insta = cell(row, instaIdx);
    const coords = parseOptionalCoordPair(cell(row, latIdx), cell(row, lngIdx));

    if (name.length < 2) {
      results.push({ rowNumber, valid: false, error: 'الاسم مطلوب (حرفان على الأقل)' });
      continue;
    }
    if (!gov) {
      results.push({
        rowNumber,
        valid: false,
        error: `المحافظة غير معروفة: «${cell(row, govIdx) || 'فارغ'}»`,
      });
      continue;
    }
    if (coords.invalid) {
      results.push({ rowNumber, valid: false, error: 'الإحداثيات خارج حدود العراق أو غير صالحة' });
      continue;
    }

    if (entityType === 'cafe') {
      const neighborhood = cell(row, neighborhoodIdx) || cell(row, addressIdx);
      const rawCafeType = cell(row, cafeTypeIdx);
      const matchedCafeType = CAFE_TYPES.find((ct) => ct === rawCafeType) as CafeType | undefined;
      results.push({
        rowNumber,
        valid: true,
        data: {
          name: name.slice(0, 120),
          governorate: gov,
          neighborhood: neighborhood.slice(0, 120),
          about: about.slice(0, 1000),
          specialty: cell(row, specialtyIdx).slice(0, 140),
          cafeType: matchedCafeType,
          publicPhone: phone ? phone.slice(0, 30) : undefined,
          instagram: insta ? insta.slice(0, 120) : undefined,
          lat: coords.lat,
          lng: coords.lng,
          ownerMemberId: null,
          ownership: 'unclaimed',
          managers: [],
        },
      });
    } else if (entityType === 'supplier') {
      const rawCat = cell(row, categoryIdx);
      const matchedCat = (SUPPLIER_CATEGORIES.find((c) => c === rawCat) || 'بن ومحاصيل') as SupplierCategory;
      results.push({
        rowNumber,
        valid: true,
        data: {
          name: name.slice(0, 120),
          category: matchedCat,
          governorate: gov,
          address: (cell(row, addressIdx) || cell(row, neighborhoodIdx)).slice(0, 200) || undefined,
          about: about.slice(0, 1000),
          contact: phone.slice(0, 140),
          lat: coords.lat,
          lng: coords.lng,
          monthlyPlanIQD: 50000,
          subscriptionStatus: 'unclaimed',
          ownerMemberId: null,
          ownership: 'unclaimed',
          managers: [],
          status: 'draft',
        },
      });
    } else {
      results.push({
        rowNumber,
        valid: true,
        data: {
          name: name.slice(0, 120),
          city: gov,
          about: about.slice(0, 1000),
          phone: phone.slice(0, 30),
          instagram: insta.slice(0, 120),
          address: (cell(row, addressIdx) || cell(row, neighborhoodIdx)).slice(0, 200),
          lat: coords.lat,
          lng: coords.lng,
          logoText: name.slice(0, 8),
          ownerUid: null,
          ownership: 'unclaimed',
          managers: [],
          monthlyPlanIQD: 0,
          subscriptionStatus: 'unclaimed',
          status: 'draft',
        },
      });
    }
  }

  return results;
}

export function generatePlacesCsvTemplate(entityType: PlaceEntityType): string {
  if (entityType === 'cafe') {
    return (
      '\uFEFF' +
      [
        'name,governorate,neighborhood,cafeType,specialty,about,publicPhone,instagram,lat,lng',
        '"كافيه مثال","بغداد","المنصور","كافيه مختص","V60 وإسبريسو","قهوة مختصة في قلب المنصور","07700000000","@example.iq","33.3152","44.3661"',
      ].join('\n')
    );
  }
  if (entityType === 'supplier') {
    return (
      '\uFEFF' +
      [
        'name,category,governorate,address,about,contact,lat,lng',
        '"مجهّز مثال","مكائن ومعدات","أربيل","شارع 100","توريد مكائن الإسبريسو وقطع الغيار","07500000000","36.1911","44.0092"',
      ].join('\n')
    );
  }
  return (
    '\uFEFF' +
    [
      'name,city,address,about,phone,instagram,lat,lng',
      '"محمصة مثال","البصرة","العشار","تحميص قهوة مختصة على دفعات صغيرة","07710000000","@roaster.iq","30.5085","47.7804"',
    ].join('\n')
  );
}
