import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  Query,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  QuerySnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { isValidIraqCoords } from '../config/mapConfig';
import { EXPERT_SPECIALTIES } from '../lib/constants';
import { getBaghdadDateIso, parseToDate, toBaghdadTimestampIso } from '../lib/dateUtils';
import {
  ALL_ADMIN_PERMISSIONS,
  canAccessAdminPanel,
  EMPTY_ADMIN_PROFILE,
  formatMemberNumber,
  hasAdminPermission,
} from '../lib/coffeeLogic';
import { sortLessonsByLevel } from '../lib/contentLogic';
import {
  chunkIds,
  extractTrulyDeletedIds,
  parseFirestoreTimestampMs,
} from '../lib/communitySyncLogic';
import {
  buildCafeTeamAcceptPatch,
  buildCafeTeamDeclinePatch,
  buildCafeTeamDocId,
  buildCafeTeamInvitePayload,
  buildCafeTeamRolePatch,
  normalizeCafeTeamRole,
  normalizeCafeTeamStatus,
  sortCafeTeamMembers,
} from '../lib/cafeTeamLogic';
import { buildSavedCafePayload } from '../lib/favoritesLogic';
import {
  sanitizeCafeFeatures,
  sanitizeCafeHours,
  sanitizeCafeSmoking,
} from '../lib/cafeFeaturesLogic';
import {
  buildCafeMenuWritePayload,
  CAFE_MENU_CONFLICT_ERROR_CODE,
  CAFE_MENU_RESYNC_OWN_SENTINEL,
  hasCafeMenuConflict,
  sanitizeCafeMenuForRead,
} from '../lib/cafeMenuLogic';
import {
  buildOpsAttendanceDocId,
  buildOpsLogDocId,
  buildOpsShiftDocId,
  MS_PER_DAY,
  OPS_TRIAL_DAYS,
} from '../lib/cafeOpsLogic';
import {
  ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS,
  LEGACY_IMAGE_MIGRATION_LIST_FILTERS,
  type LegacyImageMigrationCollection,
} from '../lib/legacyImageMigrationConfig';
import { paginateBatchedDocs } from '../lib/firestorePagination';
import {
  AdminAccessProfile,
  AdminPermission,
  AdminRole,
  AdminStaffRecord,
  AppConfig,
  BrewMethod,
  Cafe,
  CafeFeatureCode,
  CafeHours,
  CafeMenu,
  CafeMenuItem,
  CafeMenuSection,
  CafeOffer,
  CafeOpsAttendance,
  CafeOpsConfig,
  CafeOpsLog,
  CafeOpsLogType,
  CafeOpsShift,
  CafeOpsStaffNote,
  CafePlan,
  CafeRating,
  CafeSmokingPolicy,
  CafeTeamMember,
  CafeTeamRole,
  CafeType,
  CommunityPost,
  ConsultationRequest,
  Contest,
  ContestEntry,
  Crop,
  CropRoastLevel,
  CropSuitableFor,
  EventItem,
  ExpertAnswer,
  ExpertQuestion,
  ExpertRequest,
  ExpertSpecialty,
  Grinder,
  GrinderRanges,
  GrinderType,
  IraqiGovernorate,
  JobPosting,
  Lesson,
  Member,
  MemberCategory,
  MemberLevel,
  NotificationItem,
  OwnershipClaim,
  PassportStamp,
  PersonalBean,
  PersonalBeanRecipe,
  PlaceAuditLog,
  PlaceOwnershipStatus,
  PlaceQrCodeRecord,
  PlaceSubscriptionStatus,
  PostComment,
  PremiumPaymentRequest,
  PrivateRecipe,
  Recipe,
  ReportItem,
  Roastery,
  SalaryEntry,
  SavedCafeEntry,
  ScreenRoute,
  Supplier,
  SupplierCategory,
  SupplierPost,
  SupplierPostType,
  TastingJournalEntry,
  UsedListing,
  VisitVerificationMethod,
  VisitVerificationRecord,
} from '../types';
import {
  buildPlaceQrDocId,
  buildVisitStampDocId,
  buildVisitVerificationDocId,
  computeBaghdadDayKey,
  generateSecureQrToken,
  VisitTargetType,
} from '../lib/visitCheckInLogic';
import { mapOwnershipClaimDoc, mapPlaceAuditLogDoc } from './ownershipSync';
import { SEED_CONFIG } from './seed';

const OWNER_ADMIN_EMAIL = 'coffeano.iq@gmail.com';

const sanitizeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;

/**
 * Date-only formatter strictly in Asia/Baghdad timezone (fixes UTC midnight rollover).
 */
const toIsoDate = (val: unknown): string => {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return val.trim();
  }
  const d = parseToDate(val);
  return getBaghdadDateIso(d || new Date());
};

/**
 * Full timestamp string preserving exact clock time for relative Baghdad time ("قبل ساعتين").
 */
const toTimestampIso = (val: unknown): string => toBaghdadTimestampIso(val);

const stripUndefined = <T extends Record<string, unknown>>(obj: T): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
};

// Keep phone matching Firestore rule `^07[3-9][0-9]{8}$`
const normalizePhoneForRule = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('9647') && digits.length === 13) return `0${digits.slice(3)}`;
  if (digits.startsWith('07') && digits.length === 11) return digits;
  return digits.slice(0, 15);
};

// Converts an ISO date YYYY-MM-DD into a Firestore Timestamp at end-of-day Asia/Baghdad (+03:00)
const isoDateToBaghdadExpiryTimestamp = (iso?: string): Timestamp | undefined => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return undefined;
  const parsed = new Date(`${iso.trim()}T23:59:59+03:00`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return Timestamp.fromDate(parsed);
};

// ============================================================================
// Authentication (Google Sign-In + Real Firebase Phone Auth + Custom Claims)
// ============================================================================

let activeRecaptcha: RecaptchaVerifier | null = null;

export function clearPhoneRecaptcha(): void {
  if (activeRecaptcha) {
    try {
      activeRecaptcha.clear();
    } catch {
      // ignore cleanup errors
    }
    activeRecaptcha = null;
  }
}

export async function signInWithGoogleFirebase(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function sendPhoneOtpFirebase(
  phoneE164: string,
  containerId = 'iqc-recaptcha-container'
): Promise<ConfirmationResult> {
  clearPhoneRecaptcha();
  const containerEl = document.getElementById(containerId);
  if (!containerEl) {
    throw new Error('لم يتم العثور على عنصر التحقق الأمني (reCAPTCHA). أعد المحاولة.');
  }
  activeRecaptcha = new RecaptchaVerifier(auth, containerEl, {
    size: 'invisible',
  });
  await activeRecaptcha.render();
  return signInWithPhoneNumber(auth, phoneE164, activeRecaptcha);
}

export async function confirmPhoneOtpFirebase(
  confirmation: ConfirmationResult,
  smsCode: string
): Promise<User> {
  const cred = await confirmation.confirm(smsCode.trim());
  clearPhoneRecaptcha();
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  clearPhoneRecaptcha();
  await signOut(auth);
}

/**
 * Resolves granular admin/moderator profile from Firebase Custom Claims (`admin: true`),
 * verified owner email, and `admins/{uid}` document matching firestore.rules.
 */
export async function resolveAdminProfile(user: User): Promise<AdminAccessProfile> {
  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.claims?.admin === true) {
      return {
        isSuperAdmin: true,
        isAdmin: true,
        role: 'super_admin',
        permissions: [...ALL_ADMIN_PERMISSIONS],
      };
    }
  } catch {
    // continue to fallback checks
  }
  if (user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL) {
    return {
      isSuperAdmin: true,
      isAdmin: true,
      role: 'super_admin',
      permissions: [...ALL_ADMIN_PERMISSIONS],
    };
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      const d = adminSnap.data();
      const role = d.role as AdminRole | undefined;
      if (!role || role === 'super_admin') {
        if (user.emailVerified) {
          return {
            isSuperAdmin: true,
            isAdmin: true,
            role: 'super_admin',
            permissions: [...ALL_ADMIN_PERMISSIONS],
          };
        }
      }
      if (role === 'moderator' && Array.isArray(d.permissions)) {
        const validPerms = d.permissions.filter((p): p is AdminPermission =>
          ALL_ADMIN_PERMISSIONS.includes(p as AdminPermission)
        );
        if (validPerms.length > 0) {
          return {
            isSuperAdmin: false,
            isAdmin: true,
            role: 'moderator',
            permissions: validPerms,
          };
        }
      }
    }
  } catch {
    // non-admin or offline
  }
  return EMPTY_ADMIN_PROFILE;
}

// ============================================================================
// Firestore Full Data Hydration (Public + Authenticated)
// ============================================================================

export interface PublicDirectoryPayload {
  roasteries: Roastery[];
  crops: Crop[];
  grinders: Grinder[];
  recipes: Recipe[];
  marketListings: UsedListing[];
  cafes: Cafe[];
  suppliers: Supplier[];
  events: EventItem[];
  contests: Contest[];
  lessons: Lesson[];
  config: AppConfig;
}

export interface AuthenticatedPayload {
  members: Member[];
  ownMemberExists: boolean;
  blockedUserIds: string[];
  posts: CommunityPost[];
  questions: ExpertQuestion[];
  jobs: JobPosting[];
  salaries: SalaryEntry[];
  consultations: ConsultationRequest[];
  personalBeans: PersonalBean[];
  privateRecipes: PrivateRecipe[];
  passportStamps: PassportStamp[];
  journalEntries: TastingJournalEntry[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  premiumRequests: PremiumPaymentRequest[];
  expertRequests: ExpertRequest[];
  ownershipClaims: OwnershipClaim[];
  placeAuditLogs: PlaceAuditLog[];
  visitVerifications: VisitVerificationRecord[];
  // Additional non-approved or private-enriched records visible to owner/admin
  extraRoasteries: Roastery[];
  extraMarketListings: UsedListing[];
  extraCafes: Cafe[];
  extraSuppliers: Supplier[];
  draftCrops: Crop[];
  adminEvents?: EventItem[];
  adminContests?: Contest[];
  adminLessons?: Lesson[];
  userEventRsvpIds: string[];
  userContestVoteEntryIds: string[];
  postsHasMore: boolean;
  postsNextCursor: QueryDocumentSnapshot<DocumentData> | null;
  notificationsHasMore: boolean;
  notificationsNextCursor: QueryDocumentSnapshot<DocumentData> | null;
  auditLogsHasMore: boolean;
  auditLogsNextCursor: QueryDocumentSnapshot<DocumentData> | null;
  cafePrivatePhones: Record<string, string>;
  supplierPrivatePhones: Record<string, string>;
  adminStaff: AdminStaffRecord[];
  adminHeavyLoaded: boolean;
  communityDetailsLoaded: boolean;
}

export interface AdminHeavyPayload {
  cafePrivatePhones: Record<string, string>;
  supplierPrivatePhones: Record<string, string>;
  placeAuditLogs: PlaceAuditLog[];
  auditLogsHasMore: boolean;
  auditLogsNextCursor: QueryDocumentSnapshot<DocumentData> | null;
  visitVerifications: VisitVerificationRecord[];
  ownServerlessStamps: PassportStamp[];
}

const mapRoastery = (id: string, d: Record<string, unknown>): Roastery => {
  const name = String(d.name || '');
  const storedIsOfficialSponsor = typeof d.isOfficialSponsor === 'boolean' ? d.isOfficialSponsor : undefined;
  const isOfficialSponsor = d.isOfficialSponsor === true;
  const ownerUid = typeof d.ownerUid === 'string' && d.ownerUid.trim() ? d.ownerUid.trim() : null;
  const storedOwnership =
    d.ownership === 'unclaimed' || d.ownership === 'claim_pending' || d.ownership === 'claimed'
      ? (d.ownership as PlaceOwnershipStatus)
      : undefined;
  const ownership: PlaceOwnershipStatus =
    storedOwnership ?? (ownerUid ? 'claimed' : 'unclaimed');
  const storedSubscriptionStatus =
    d.subscriptionStatus === 'unclaimed' ||
    d.subscriptionStatus === 'trial' ||
    d.subscriptionStatus === 'active' ||
    d.subscriptionStatus === 'expired' ||
    d.subscriptionStatus === 'exempt'
      ? (d.subscriptionStatus as PlaceSubscriptionStatus)
      : undefined;
  const defaultSub: PlaceSubscriptionStatus =
    isOfficialSponsor ? 'exempt' : ownership === 'claimed' ? 'trial' : 'unclaimed';
  const lat = typeof d.lat === 'number' && Number.isFinite(d.lat) ? d.lat : undefined;
  const lng = typeof d.lng === 'number' && Number.isFinite(d.lng) ? d.lng : undefined;
  const proposedLat =
    typeof d.proposedLat === 'number' && Number.isFinite(d.proposedLat) ? d.proposedLat : undefined;
  const proposedLng =
    typeof d.proposedLng === 'number' && Number.isFinite(d.proposedLng) ? d.proposedLng : undefined;
  return {
    id,
    name,
    city: (d.city || 'بغداد') as IraqiGovernorate,
    about: String(d.about || ''),
    phone: String(d.phone || ''),
    instagram: String(d.instagram || ''),
    address: String(d.address || ''),
    lat: isValidIraqCoords(lat, lng) ? lat : undefined,
    lng: isValidIraqCoords(lat, lng) ? lng : undefined,
    proposedLat: isValidIraqCoords(proposedLat, proposedLng) ? proposedLat : undefined,
    proposedLng: isValidIraqCoords(proposedLat, proposedLng) ? proposedLng : undefined,
    proposedLocationAt: d.proposedLocationAt ? String(d.proposedLocationAt) : undefined,
    logoText: String(d.logoText || name.slice(0, 2)),
    logoImage: d.logoImage ? String(d.logoImage) : undefined,
    coverImage: d.coverImage ? String(d.coverImage) : undefined,
    onlineOnly: d.onlineOnly === true,
    isOfficialSponsor,
    ownerUid,
    addedByAdminUid: d.addedByAdminUid ? String(d.addedByAdminUid) : undefined,
    ownership,
    managers: Array.isArray(d.managers) ? d.managers.map(String).slice(0, 3) : [],
    claimedAt: d.claimedAt ? String(d.claimedAt) : undefined,
    monthlyPlanIQD: typeof d.monthlyPlanIQD === 'number' ? d.monthlyPlanIQD : 0,
    subscriptionStatus: storedSubscriptionStatus ?? defaultSub,
    trialEndsAt: d.trialEndsAt ? String(d.trialEndsAt) : undefined,
    subscriptionEndsAt: d.subscriptionEndsAt ? String(d.subscriptionEndsAt) : undefined,
    subscriptionLabel: d.subscriptionLabel ? String(d.subscriptionLabel) : undefined,
    reminder14SentFor: d.reminder14SentFor ? String(d.reminder14SentFor) : undefined,
    reminder3SentFor: d.reminder3SentFor ? String(d.reminder3SentFor) : undefined,
    storedOwnership,
    storedSubscriptionStatus,
    storedIsOfficialSponsor,
    status: (d.status || 'approved') as Roastery['status'],
    createdAt: toIsoDate(d.createdAt),
  };
};

const mapCrop = (id: string, d: Record<string, unknown>): Crop => {
  const cleanOptStr = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };
  const notes = Array.isArray(d.tastingNotes)
    ? d.tastingNotes.map((n) => String(n).trim()).filter(Boolean)
    : [];
  const priceIQD =
    typeof d.priceIQD === 'number' && Number.isFinite(d.priceIQD) && d.priceIQD >= 0
      ? d.priceIQD
      : undefined;
  const weightGrams =
    typeof d.weightGrams === 'number' && Number.isFinite(d.weightGrams) && d.weightGrams > 0
      ? d.weightGrams
      : undefined;
  const altitude =
    typeof d.altitude === 'number' && Number.isFinite(d.altitude)
      ? `${d.altitude} م`
      : cleanOptStr(d.altitude);
  const cupScore =
    typeof d.cupScore === 'number' && Number.isFinite(d.cupScore) && d.cupScore >= 0 && d.cupScore <= 100
      ? Math.round(d.cupScore * 100) / 100
      : undefined;
  const rawPhoto = cleanOptStr(d.photo);
  const photo = rawPhoto && !rawPhoto.includes('specialty_crop_bag') ? rawPhoto : undefined;
  const photoThumb = photo ? cleanOptStr(d.photoThumb) : undefined;
  const photos = Array.isArray(d.photos)
    ? d.photos
        .map((u) => (typeof u === 'string' ? u.trim().slice(0, 2048) : ''))
        .filter((u) => /^https:\/\/.+/i.test(u) && !u.includes('specialty_crop_bag') && u !== photo)
        .slice(0, 4)
    : [];
  const rawPurchaseUrl = cleanOptStr(d.purchaseUrl);
  const purchaseUrl =
    rawPurchaseUrl && /^https:\/\/.+/i.test(rawPurchaseUrl) ? rawPurchaseUrl : undefined;
  const createdAt = d.createdAt ? toTimestampIso(d.createdAt) : undefined;
  return {
    id,
    roasteryId: String(d.roasteryId || ''),
    name: String(d.name || ''),
    origin: cleanOptStr(d.origin),
    region: cleanOptStr(d.region),
    producer: cleanOptStr(d.producer),
    process: cleanOptStr(d.process),
    variety: cleanOptStr(d.variety),
    altitude,
    roastLevel: cleanOptStr(d.roastLevel) as CropRoastLevel | undefined,
    suitableFor: cleanOptStr(d.suitableFor) as CropSuitableFor | undefined,
    tastingNotes: notes.length > 0 ? notes : undefined,
    cupScore,
    priceIQD,
    weightGrams,
    description: cleanOptStr(d.description),
    photo,
    photoThumb,
    photos: photos.length > 0 ? photos : undefined,
    purchaseUrl,
    status: d.status === 'draft' ? 'draft' : 'published',
    available: d.available !== false,
    createdAt: createdAt || undefined,
  };
};

const GRINDER_RANGE_KEYS_LIST = [
  'espresso',
  'moka',
  'aeropress',
  'pour_over',
  'chemex',
  'french_press',
  'cold_brew',
] as const;

function sanitizeGrinderRangesForCloud(ranges?: GrinderRanges): GrinderRanges | undefined {
  if (!ranges || typeof ranges !== 'object') return undefined;
  const out: GrinderRanges = {};
  for (const key of GRINDER_RANGE_KEYS_LIST) {
    const entry = ranges[key];
    if (!entry || typeof entry !== 'object') continue;
    const min = typeof entry.min === 'string' ? entry.min.trim().slice(0, 30) : '';
    const max = typeof entry.max === 'string' ? entry.max.trim().slice(0, 30) : '';
    if (min || max) {
      out[key] = {
        ...(min ? { min } : {}),
        ...(max ? { max } : {}),
      };
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

const mapGrinder = (id: string, d: Record<string, unknown>): Grinder => {
  const ranges = sanitizeGrinderRangesForCloud(d.ranges as GrinderRanges | undefined);
  return {
    id,
    name: String(d.name || ''),
    brand: String(d.brand || ''),
    type: (d.type || 'يدوية') as GrinderType,
    photo: typeof d.photo === 'string' && d.photo.trim() ? d.photo.trim() : undefined,
    photoThumb: typeof d.photoThumb === 'string' && d.photoThumb.trim() ? d.photoThumb.trim() : undefined,
    addedByMemberId: String(d.addedByMemberId || ''),
    unit: typeof d.unit === 'string' && d.unit.trim() ? d.unit.trim() : undefined,
    clicksPerRotation:
      typeof d.clicksPerRotation === 'string' && d.clicksPerRotation.trim()
        ? d.clicksPerRotation.trim()
        : undefined,
    ranges,
    note: typeof d.note === 'string' && d.note.trim() ? d.note.trim() : undefined,
    sourceType: typeof d.sourceType === 'string' && d.sourceType.trim() ? d.sourceType.trim() : undefined,
    sourceUrl: typeof d.sourceUrl === 'string' && d.sourceUrl.trim() ? d.sourceUrl.trim() : undefined,
  };
};

const mapRecipe = (id: string, d: Record<string, unknown>): Recipe => ({
  id,
  authorId: String(d.authorUid || ''),
  authorName: d.authorName ? String(d.authorName) : undefined,
  title: String(d.title || ''),
  cropId: d.cropId ? String(d.cropId) : undefined,
  customCoffeeName: d.customCoffeeName ? String(d.customCoffeeName) : undefined,
  method: (d.method || 'V60') as BrewMethod,
  doseGrams: Number(d.doseGrams || 16),
  yieldGrams: typeof d.yieldGrams === 'number' ? d.yieldGrams : undefined,
  yieldGramsMax: typeof d.yieldGramsMax === 'number' ? d.yieldGramsMax : undefined,
  waterMl: Number(d.waterMl || 250),
  tempC: Number(d.tempC || 92),
  timeDisplay: String(d.timeDisplay || '2:45'),
  grinderId: String(d.grinderId || ''),
  customGrinderName: d.customGrinderName ? String(d.customGrinderName) : undefined,
  grindSetting: String(d.grindSetting || ''),
  steps: Array.isArray(d.steps) ? d.steps.map(String) : [],
  photo: d.photo ? String(d.photo) : undefined,
  photoThumb: d.photoThumb ? String(d.photoThumb) : undefined,
  createdAt: toIsoDate(d.createdAt),
});

const mapPrivateRecipe = (id: string, d: Record<string, unknown>, fallbackUid: string): PrivateRecipe => ({
  id,
  ownerId: String(d.ownerUid || fallbackUid),
  title: String(d.title || ''),
  cropId: d.cropId ? String(d.cropId) : undefined,
  customCoffeeName: d.customCoffeeName ? String(d.customCoffeeName) : undefined,
  method: (d.method || 'V60') as BrewMethod,
  doseGrams: Number(d.doseGrams || 16),
  yieldGrams: typeof d.yieldGrams === 'number' ? d.yieldGrams : undefined,
  yieldGramsMax: typeof d.yieldGramsMax === 'number' ? d.yieldGramsMax : undefined,
  waterMl: Number(d.waterMl || 250),
  tempC: Number(d.tempC || 92),
  timeDisplay: String(d.timeDisplay || '2:45'),
  grinderId: d.grinderId ? String(d.grinderId) : undefined,
  customGrinderName: d.customGrinderName ? String(d.customGrinderName) : undefined,
  grindSetting: String(d.grindSetting || ''),
  steps: Array.isArray(d.steps) ? d.steps.map(String) : [],
  notes: d.notes ? String(d.notes) : undefined,
  rating: typeof d.rating === 'number' ? d.rating : undefined,
  createdAt: toIsoDate(d.createdAt),
  updatedAt: d.updatedAt ? toIsoDate(d.updatedAt) : undefined,
});

const mapMarketListing = (id: string, d: Record<string, unknown>): UsedListing => ({
  id,
  sellerId: String(d.sellerUid || ''),
  title: String(d.title || ''),
  description: String(d.description || ''),
  priceIQD: Number(d.priceIQD || 0),
  governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
  photos: Array.isArray(d.photos) ? d.photos.map(String) : [],
  contact: String(d.contact || ''),
  status: (d.status || 'pending') as UsedListing['status'],
  createdAt: toIsoDate(d.createdAt),
  updatedAt: toIsoDate(d.updatedAt || d.createdAt),
});

const mapCafeBase = (id: string, d: Record<string, unknown>): Cafe => {
  const ownerUid = typeof d.ownerUid === 'string' && d.ownerUid.trim() ? d.ownerUid.trim() : null;
  const ownership =
    d.ownership === 'unclaimed' || d.ownership === 'claim_pending' || d.ownership === 'claimed'
      ? (d.ownership as PlaceOwnershipStatus)
      : ownerUid
      ? 'claimed'
      : 'unclaimed';
  const rawCafeType = typeof d.cafeType === 'string' ? d.cafeType.trim() : '';
  const cafeType: CafeType | undefined =
    rawCafeType === 'كافيه مختص' || rawCafeType === 'كافيه وحلويات' || rawCafeType === 'محمصة وبار'
      ? rawCafeType
      : undefined;
  const plan: CafePlan = d.plan === 'premium' ? 'premium' : 'free';
  return {
    id,
    name: String(d.name || ''),
    governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
    neighborhood: String(d.neighborhood || ''),
    about: String(d.about || ''),
    specialty: String(d.specialty || ''),
    cafeType,
    plan,
    publicPhone: d.publicPhone ? String(d.publicPhone) : undefined,
    parentCafeId: d.parentCafeId ? String(d.parentCafeId) : undefined,
    photo: d.photo ? String(d.photo) : undefined,
    photoThumb: d.photoThumb ? String(d.photoThumb) : undefined,
    status: (d.status || 'approved') as NonNullable<Cafe['status']>,
    ownerMemberId: ownerUid,
    addedByAdminUid: d.addedByAdminUid ? String(d.addedByAdminUid) : undefined,
    ownership,
    managers: Array.isArray(d.managers) ? d.managers.map(String).slice(0, 3) : [],
    instagram: d.instagram ? String(d.instagram) : undefined,
    lat: typeof d.lat === 'number' && Number.isFinite(d.lat) ? d.lat : undefined,
    lng: typeof d.lng === 'number' && Number.isFinite(d.lng) ? d.lng : undefined,
    proposedLat: typeof d.proposedLat === 'number' && Number.isFinite(d.proposedLat) ? d.proposedLat : undefined,
    proposedLng: typeof d.proposedLng === 'number' && Number.isFinite(d.proposedLng) ? d.proposedLng : undefined,
    proposedLocationAt: d.proposedLocationAt ? String(d.proposedLocationAt) : undefined,
    features: (() => {
      const f = sanitizeCafeFeatures(d.features);
      return f.length > 0 ? f : undefined;
    })(),
    smoking: sanitizeCafeSmoking(d.smoking),
    hours: sanitizeCafeHours(d.hours),
    ratings: [],
    offers: [],
    createdAt: toIsoDate(d.createdAt),
  };
};

const mapSupplierBase = (id: string, d: Record<string, unknown>): Supplier => {
  const name = String(d.name || '');
  const ownerUid = typeof d.ownerUid === 'string' && d.ownerUid.trim() ? d.ownerUid.trim() : null;
  const storedOwnership =
    d.ownership === 'unclaimed' || d.ownership === 'claim_pending' || d.ownership === 'claimed'
      ? (d.ownership as PlaceOwnershipStatus)
      : undefined;
  const ownership: PlaceOwnershipStatus =
    storedOwnership ?? (ownerUid ? 'claimed' : 'unclaimed');
  const storedSubscriptionStatus =
    d.subscriptionStatus === 'unclaimed' ||
    d.subscriptionStatus === 'trial' ||
    d.subscriptionStatus === 'active' ||
    d.subscriptionStatus === 'expired' ||
    d.subscriptionStatus === 'exempt'
      ? (d.subscriptionStatus as PlaceSubscriptionStatus)
      : undefined;
  const defaultSub: PlaceSubscriptionStatus =
    ownership === 'claimed' ? 'trial' : 'unclaimed';
  return {
    id,
    name,
    category: (d.category || 'بن ومحاصيل') as SupplierCategory,
    governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
    address: d.address ? String(d.address) : undefined,
    about: String(d.about || ''),
    contact: String(d.contact || ''),
    ownerMemberId: ownerUid,
    addedByAdminUid: d.addedByAdminUid ? String(d.addedByAdminUid) : undefined,
    ownership,
    managers: Array.isArray(d.managers) ? d.managers.map(String).slice(0, 3) : [],
    claimedAt: d.claimedAt ? String(d.claimedAt) : undefined,
    lat: typeof d.lat === 'number' && Number.isFinite(d.lat) ? d.lat : undefined,
    lng: typeof d.lng === 'number' && Number.isFinite(d.lng) ? d.lng : undefined,
    proposedLat: typeof d.proposedLat === 'number' && Number.isFinite(d.proposedLat) ? d.proposedLat : undefined,
    proposedLng: typeof d.proposedLng === 'number' && Number.isFinite(d.proposedLng) ? d.proposedLng : undefined,
    proposedLocationAt: d.proposedLocationAt ? String(d.proposedLocationAt) : undefined,
    monthlyPlanIQD: Number(d.monthlyPlanIQD || 0),
    subscriptionStatus: storedSubscriptionStatus ?? defaultSub,
    trialEndsAt: d.trialEndsAt ? String(d.trialEndsAt) : undefined,
    subscriptionEndsAt: d.subscriptionEndsAt ? String(d.subscriptionEndsAt) : undefined,
    subscriptionLabel: d.subscriptionLabel ? String(d.subscriptionLabel) : undefined,
    reminder14SentFor: d.reminder14SentFor ? String(d.reminder14SentFor) : undefined,
    reminder3SentFor: d.reminder3SentFor ? String(d.reminder3SentFor) : undefined,
    storedOwnership,
    storedSubscriptionStatus,
    posts: [],
    status: (d.status || 'approved') as Supplier['status'],
    createdAt: toIsoDate(d.createdAt),
  };
};

/**
 * Paginates across the entire `cafe_ratings` collection in batches of 500
 * so Top 10 rankings and cafe averages never suffer from the old 400-doc cap.
 */
async function fetchAllCafeRatingsDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(
            collection(db, 'cafe_ratings'),
            where('coffee', '>=', 1),
            orderBy('coffee'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(batchSize)
          )
        : query(
            collection(db, 'cafe_ratings'),
            where('coffee', '>=', 1),
            orderBy('coffee'),
            orderBy(documentId()),
            limit(batchSize)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    500,
    40
  );
}

/**
 * Paginates across ALL `cafes` documents for admins in batches of 200 ordered by `documentId()` only.
 */
async function fetchAllAdminCafesDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(collection(db, 'cafes'), orderBy(documentId()), startAfter(cursor), limit(batchSize))
        : query(collection(db, 'cafes'), orderBy(documentId()), limit(batchSize));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    200,
    50
  );
}

/**
 * Paginates across ALL `cafes_private` documents for admins in batches of 200 ordered by `documentId()` only.
 */
async function fetchAllAdminCafesPrivateDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(collection(db, 'cafes_private'), orderBy(documentId()), startAfter(cursor), limit(batchSize))
        : query(collection(db, 'cafes_private'), orderBy(documentId()), limit(batchSize));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    200,
    50
  );
}

/**
 * Public fallback pagination for approved `cafes` in batches of 200 keeping `where('status', '==', 'approved')`.
 */
async function fetchAllPublicCafesDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(
            collection(db, 'cafes'),
            where('status', '==', 'approved'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(batchSize)
          )
        : query(
            collection(db, 'cafes'),
            where('status', '==', 'approved'),
            orderBy(documentId()),
            limit(batchSize)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    200,
    50
  );
}

/**
 * Public fallback pagination for `crops` in batches of 200 keeping `where('name', '>', '')`.
 */
async function fetchAllPublicCropsDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(
            collection(db, 'crops'),
            where('name', '>', ''),
            orderBy('name'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(batchSize)
          )
        : query(
            collection(db, 'crops'),
            where('name', '>', ''),
            orderBy('name'),
            orderBy(documentId()),
            limit(batchSize)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    200,
    50
  );
}

/**
 * Public fallback pagination for `grinders` in batches of 100 keeping `where('type', 'in', ...)`.
 */
async function fetchAllPublicGrindersDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(
            collection(db, 'grinders'),
            where('type', 'in', ['يدوية', 'كهربائية', 'تجارية']),
            orderBy(documentId()),
            startAfter(cursor),
            limit(batchSize)
          )
        : query(
            collection(db, 'grinders'),
            where('type', 'in', ['يدوية', 'كهربائية', 'تجارية']),
            orderBy(documentId()),
            limit(batchSize)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    100,
    50
  );
}

/**
 * Public fallback pagination for `recipes` in batches of 200 keeping `where('doseGrams', '>', 0)`.
 */
async function fetchAllPublicRecipesDocs(): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, batchSize) => {
      const q: Query<DocumentData> = cursor
        ? query(
            collection(db, 'recipes'),
            where('doseGrams', '>', 0),
            orderBy('doseGrams'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(batchSize)
          )
        : query(
            collection(db, 'recipes'),
            where('doseGrams', '>', 0),
            orderBy('doseGrams'),
            orderBy(documentId()),
            limit(batchSize)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    200,
    50
  );
}

/**
 * Paginated fetch of the signed-in owner's private recipes ("دفتري") in batches of 100.
 * Returns [] silently if `private_recipes` rules are not yet deployed so the live app keeps working.
 */
async function fetchAllOwnPrivateRecipesDocs(
  uid: string
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  try {
    return await paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
      async (cursor, batchSize) => {
        const q: Query<DocumentData> = cursor
          ? query(
              collection(db, 'private_recipes'),
              where('ownerUid', '==', uid),
              orderBy(documentId()),
              startAfter(cursor),
              limit(batchSize)
            )
          : query(
              collection(db, 'private_recipes'),
              where('ownerUid', '==', uid),
              orderBy(documentId()),
              limit(batchSize)
            );
        const snap: QuerySnapshot<DocumentData> = await getDocs(q);
        return snap.docs;
      },
      100,
      30
    );
  } catch {
    return [];
  }
}

function mapEventDoc(
  id: string,
  d: Record<string, unknown>,
  attendeeIds: string[] = []
): EventItem {
  const startTime = typeof d.startTime === 'string' && d.startTime.trim() ? d.startTime.trim() : undefined;
  const endTime = typeof d.endTime === 'string' && d.endTime.trim() ? d.endTime.trim() : undefined;
  const rawTime = typeof d.time === 'string' ? d.time : '';
  const derivedTime = rawTime || (startTime && endTime ? `${startTime} – ${endTime}` : startTime || '');
  const storedCount =
    typeof d.attendeesCount === 'number' && Number.isFinite(d.attendeesCount) && d.attendeesCount >= 0
      ? Math.round(d.attendeesCount)
      : undefined;
  const attendeesCount =
    storedCount !== undefined ? Math.max(storedCount, attendeeIds.length) : attendeeIds.length;
  return {
    id,
    title: String(d.title || ''),
    date: String(d.date || ''),
    time: derivedTime,
    startTime,
    endTime,
    governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
    location: String(d.location || ''),
    lat: typeof d.lat === 'number' && Number.isFinite(d.lat) ? d.lat : undefined,
    lng: typeof d.lng === 'number' && Number.isFinite(d.lng) ? d.lng : undefined,
    priceIQD: typeof d.priceIQD === 'number' && Number.isFinite(d.priceIQD) ? d.priceIQD : undefined,
    capacity: typeof d.capacity === 'number' && Number.isFinite(d.capacity) && d.capacity > 0 ? d.capacity : undefined,
    registrationUrl:
      typeof d.registrationUrl === 'string' && d.registrationUrl.trim() ? d.registrationUrl.trim() : undefined,
    photo: typeof d.photo === 'string' && d.photo.trim() ? d.photo.trim() : undefined,
    photoThumb: typeof d.photoThumb === 'string' && d.photoThumb.trim() ? d.photoThumb.trim() : undefined,
    description: String(d.description || ''),
    status: d.status === 'draft' ? 'draft' : 'published',
    attendeeIds,
    attendeesCount,
  };
}

function mapContestDoc(
  id: string,
  d: Record<string, unknown>,
  entries: ContestEntry[] = []
): Contest {
  return {
    id,
    title: String(d.title || ''),
    category: (d.category || 'لاتيه آرت') as Contest['category'],
    prize: String(d.prize || ''),
    startDate: typeof d.startDate === 'string' && d.startDate.trim() ? d.startDate.trim() : undefined,
    deadline: String(d.deadline || ''),
    description: String(d.description || ''),
    rules: typeof d.rules === 'string' && d.rules.trim() ? d.rules.trim() : undefined,
    bannerImage: typeof d.bannerImage === 'string' && d.bannerImage.trim() ? d.bannerImage.trim() : undefined,
    bannerThumb: typeof d.bannerThumb === 'string' && d.bannerThumb.trim() ? d.bannerThumb.trim() : undefined,
    active: d.active !== false,
    status: d.status === 'draft' ? 'draft' : 'published',
    entries,
  };
}

function mapLessonDoc(id: string, d: Record<string, unknown>): Lesson {
  return {
    id,
    title: String(d.title || ''),
    level: (d.level || 'مبتدئ') as MemberLevel,
    durationMin: Number(d.durationMin || 5),
    instructor: String(d.instructor || ''),
    summary: String(d.summary || ''),
    body: Array.isArray(d.body) ? d.body.map(String) : [],
    photo: typeof d.photo === 'string' && d.photo.trim() ? d.photo.trim() : undefined,
    photoThumb: typeof d.photoThumb === 'string' && d.photoThumb.trim() ? d.photoThumb.trim() : undefined,
    videoUrl: typeof d.videoUrl === 'string' && d.videoUrl.trim() ? d.videoUrl.trim() : undefined,
    status: d.status === 'draft' ? 'draft' : 'published',
  };
}

/**
 * Fetches published docs from `events`, `contests`, or `lessons` in paginated batches
 * using single-field `where('status', '==', 'published')` + `orderBy(documentId())` (zero composite index).
 * Automatically falls back to the pre-Phase-6 legacy single-field query if rules aren't deployed yet.
 */
async function fetchPublicEditorialDocs(
  collectionName: 'events' | 'contests' | 'lessons',
  legacyField: 'date' | 'deadline' | 'durationMin',
  legacyMinValue: string | number
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  try {
    return await paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
      async (cursor, batchSize) => {
        const q: Query<DocumentData> = cursor
          ? query(
              collection(db, collectionName),
              where('status', '==', 'published'),
              orderBy(documentId()),
              startAfter(cursor),
              limit(batchSize)
            )
          : query(
              collection(db, collectionName),
              where('status', '==', 'published'),
              orderBy(documentId()),
              limit(batchSize)
            );
        const snap: QuerySnapshot<DocumentData> = await getDocs(q);
        return snap.docs;
      },
      100,
      20
    );
  } catch {
    try {
      const legacySnap = await getDocs(
        query(collection(db, collectionName), where(legacyField, '>=', legacyMinValue), limit(100))
      );
      return legacySnap.docs.filter((docSnap) => docSnap.data().status !== 'draft');
    } catch {
      return [];
    }
  }
}

/**
 * Admin-only paginated fetch of ALL `events`, `contests`, or `lessons` (including drafts).
 */
async function fetchAllAdminEditorialDocs(
  collectionName: 'events' | 'contests' | 'lessons'
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  try {
    return await paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
      async (cursor, batchSize) => {
        const q: Query<DocumentData> = cursor
          ? query(collection(db, collectionName), orderBy(documentId()), startAfter(cursor), limit(batchSize))
          : query(collection(db, collectionName), orderBy(documentId()), limit(batchSize));
        const snap: QuerySnapshot<DocumentData> = await getDocs(q);
        return snap.docs;
      },
      100,
      20
    );
  } catch {
    return [];
  }
}

/**
 * Generic batched pagination by `documentId()` (zero composite indexes, never truncates).
 */
async function fetchAllDocsById(
  collectionName: string,
  batchSize = 200,
  maxBatches = 50
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, size) => {
      const q: Query<DocumentData> = cursor
        ? query(collection(db, collectionName), orderBy(documentId()), startAfter(cursor), limit(size))
        : query(collection(db, collectionName), orderBy(documentId()), limit(size));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    batchSize,
    maxBatches
  );
}

/**
 * Generic batched pagination with a single `where(...)` constraint.
 * When `rangeField` is provided (for `>`, `>=`, `<`, `<=`), orders by `[rangeField, documentId()]`
 * using Firestore's built-in single-field index (zero composite indexes).
 */
async function fetchAllFilteredDocs(
  collectionName: string,
  filterConstraint: QueryConstraint,
  rangeField?: string,
  batchSize = 200,
  maxBatches = 50
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  return paginateBatchedDocs<QueryDocumentSnapshot<DocumentData>>(
    async (cursor, size) => {
      const orderConstraints = rangeField
        ? [orderBy(rangeField), orderBy(documentId())]
        : [orderBy(documentId())];
      const q: Query<DocumentData> = cursor
        ? query(collection(db, collectionName), filterConstraint, ...orderConstraints, startAfter(cursor), limit(size))
        : query(collection(db, collectionName), filterConstraint, ...orderConstraints, limit(size));
      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      return snap.docs;
    },
    batchSize,
    maxBatches
  );
}

export interface PaginatedFeedPage {
  docs: QueryDocumentSnapshot<DocumentData>[];
  hasMore: boolean;
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
}

/**
 * Fetches a single page of newest documents ordered by `createdAt desc`, with automatic fallback
 * to a pre-deploy single-field query if rules/indexes are not yet deployed.
 */
async function fetchNewestFeedPage(
  collectionName: string,
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null,
  options?: {
    whereConstraint?: QueryConstraint;
    fallbackConstraint?: QueryConstraint;
    fallbackOrderField?: string;
  }
): Promise<PaginatedFeedPage> {
  const fetchSize = Math.max(1, pageSize) + 1;
  try {
    const parts: QueryConstraint[] = [];
    if (options?.whereConstraint) parts.push(options.whereConstraint);
    parts.push(orderBy('createdAt', 'desc'));
    if (cursor) parts.push(startAfter(cursor));
    parts.push(limit(fetchSize));
    const snap = await getDocs(query(collection(db, collectionName), ...parts));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      docs,
      hasMore,
      nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch {
    try {
      const parts: QueryConstraint[] = [];
      if (options?.fallbackConstraint) {
        parts.push(options.fallbackConstraint);
      } else if (options?.whereConstraint) {
        parts.push(options.whereConstraint);
      }
      if (options?.fallbackOrderField) {
        parts.push(orderBy(options.fallbackOrderField));
      }
      parts.push(orderBy(documentId()));
      if (cursor) parts.push(startAfter(cursor));
      parts.push(limit(fetchSize));
      const snap = await getDocs(query(collection(db, collectionName), ...parts));
      const hasMore = snap.docs.length > pageSize;
      const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      return {
        docs,
        hasMore,
        nextCursor: hasMore && docs.length > 0 ? docs[docs.length - 1] : null,
      };
    } catch {
      return { docs: [], hasMore: false, nextCursor: null };
    }
  }
}

/**
 * Fetches all comments and likes strictly for the given post IDs using
 * `where('postId', 'in', chunk)` in chunks of 30 (Firestore `in` limit).
 */
export async function fetchPostInteractionsForIds(postIds: readonly string[]): Promise<{
  commentsByPost: Map<string, PostComment[]>;
  likesByPost: Map<string, string[]>;
}> {
  const commentsByPost = new Map<string, PostComment[]>();
  const likesByPost = new Map<string, string[]>();
  const chunks = chunkIds(postIds, 30);
  if (chunks.length === 0) return { commentsByPost, likesByPost };

  const chunkResults = await Promise.all(
    chunks.map(async (chunk) => {
      const [commentsSnap, likesSnap] = await Promise.all([
        getDocs(query(collection(db, 'post_comments'), where('postId', 'in', chunk))).catch(() => null),
        getDocs(query(collection(db, 'post_likes'), where('postId', 'in', chunk))).catch(() => null),
      ]);
      return { commentsSnap, likesSnap };
    })
  );

  for (const { commentsSnap, likesSnap } of chunkResults) {
    commentsSnap?.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const postId = String(d.postId || '');
      if (!postId) return;
      const arr = commentsByPost.get(postId) || [];
      arr.push({
        id: docSnap.id,
        authorId: String(d.authorUid || ''),
        content: String(d.content || ''),
        createdAt: toTimestampIso(d.createdAt),
      });
      commentsByPost.set(postId, arr);
    });
    likesSnap?.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const postId = String(d.postId || '');
      const userUid = String(d.userUid || '');
      if (!postId || !userUid) return;
      const arr = likesByPost.get(postId) || [];
      if (!arr.includes(userUid)) arr.push(userUid);
      likesByPost.set(postId, arr);
    });
  }

  commentsByPost.forEach((arr, postId) => {
    commentsByPost.set(
      postId,
      arr.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    );
  });

  return { commentsByPost, likesByPost };
}

/**
 * Fetches all expert answers strictly for the given question IDs using
 * `where('questionId', 'in', chunk)` in chunks of 30.
 */
export async function fetchQuestionAnswersForIds(
  questionIds: readonly string[]
): Promise<Map<string, ExpertAnswer[]>> {
  const answersByQuestion = new Map<string, ExpertAnswer[]>();
  const chunks = chunkIds(questionIds, 30);
  if (chunks.length === 0) return answersByQuestion;

  const snaps = await Promise.all(
    chunks.map((chunk) =>
      getDocs(query(collection(db, 'question_answers'), where('questionId', 'in', chunk))).catch(() => null)
    )
  );

  for (const snap of snaps) {
    snap?.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const qId = String(d.questionId || '');
      if (!qId) return;
      const arr = answersByQuestion.get(qId) || [];
      arr.push({
        id: docSnap.id,
        expertId: String(d.expertUid || ''),
        content: String(d.content || ''),
        createdAt: toTimestampIso(d.createdAt),
        updatedAt: d.updatedAt ? toTimestampIso(d.updatedAt) : undefined,
      });
      answersByQuestion.set(qId, arr);
    });
  }

  answersByQuestion.forEach((arr, qId) => {
    answersByQuestion.set(
      qId,
      arr.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    );
  });

  return answersByQuestion;
}

export async function fetchMorePostsPage(
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  pageSize = 20
): Promise<{
  posts: CommunityPost[];
  hasMore: boolean;
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
}> {
  const page = await fetchNewestFeedPage('posts', pageSize, cursor);
  const postIds = page.docs.map((docSnap) => docSnap.id);
  const { commentsByPost, likesByPost } = await fetchPostInteractionsForIds(postIds);
  const posts: CommunityPost[] = page.docs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      authorId: String(d.authorUid || ''),
      content: String(d.content || ''),
      photo: d.photo ? String(d.photo) : undefined,
      likes: likesByPost.get(docSnap.id) || [],
      comments: commentsByPost.get(docSnap.id) || [],
      createdAt: toTimestampIso(d.createdAt),
    };
  });
  return { posts, hasMore: page.hasMore, nextCursor: page.nextCursor };
}

export async function fetchMoreNotificationsPage(
  uid: string,
  adminProfile: AdminAccessProfile,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  pageSize = 30
): Promise<{
  notifications: NotificationItem[];
  hasMore: boolean;
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
}> {
  const canAnyAdmin = canAccessAdminPanel(adminProfile);
  const page = await fetchNewestFeedPage('notifications', pageSize, cursor, {
    whereConstraint: canAnyAdmin ? undefined : where('recipientUid', '==', uid),
    fallbackConstraint: canAnyAdmin ? undefined : where('recipientUid', '==', uid),
  });
  const notifications: NotificationItem[] = page.docs.map((docSnap) => {
    const d = docSnap.data();
    const targetName = d.targetRouteName ? String(d.targetRouteName) : undefined;
    return {
      id: docSnap.id,
      recipientId: String(d.recipientUid || ''),
      type: (d.type || 'system') as NotificationItem['type'],
      title: String(d.title || ''),
      body: String(d.body || ''),
      read: Boolean(d.read),
      targetScreen: targetName ? ({ name: targetName } as ScreenRoute) : undefined,
      createdAt: toTimestampIso(d.createdAt),
    };
  });
  return { notifications, hasMore: page.hasMore, nextCursor: page.nextCursor };
}

export async function fetchMorePlaceAuditLogsPage(
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  pageSize = 40
): Promise<{
  logs: PlaceAuditLog[];
  hasMore: boolean;
  nextCursor: QueryDocumentSnapshot<DocumentData> | null;
}> {
  const page = await fetchNewestFeedPage('place_audit_logs', pageSize, cursor);
  const logs: PlaceAuditLog[] = page.docs.map((docSnap) =>
    mapPlaceAuditLogDoc(docSnap.id, docSnap.data())
  );
  return { logs, hasMore: page.hasMore, nextCursor: page.nextCursor };
}

export async function fetchCachedPublicEndpoint<T>(endpoint: string): Promise<T[] | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const resp = await fetch(endpoint, { method: 'GET' });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { ok?: boolean; items?: T[] };
    if (json && json.ok === true && Array.isArray(json.items)) {
      return json.items;
    }
    return null;
  } catch {
    return null;
  }
}

export interface PrefetchedPublicApiPromises {
  roasteries?: Promise<Roastery[] | null>;
  crops?: Promise<Crop[] | null>;
  grinders?: Promise<Grinder[] | null>;
  recipes?: Promise<Recipe[] | null>;
  cafes?: Promise<Cafe[] | null>;
  suppliers?: Promise<Supplier[] | null>;
  lessons?: Promise<Lesson[] | null>;
  events?: Promise<EventItem[] | null>;
  contests?: Promise<Contest[] | null>;
  market?: Promise<UsedListing[] | null>;
}

export async function fetchPublicDirectoryData(options?: {
  bypassPublicApiCache?: boolean;
  prefetchedPublicApi?: PrefetchedPublicApiPromises;
}): Promise<PublicDirectoryPayload> {
  const bypass = options?.bypassPublicApiCache === true;
  const pre = options?.prefetchedPublicApi;

  // Fetch all 10 public collections via CDN-cached /api/public/* routes first,
  // reusing already-in-flight progressive boot fetches when available,
  // with automatic per-collection batched Firestore fallback if any API route fails.
  const [
    apiRoasteries,
    apiCrops,
    apiGrinders,
    apiRecipes,
    apiCafes,
    apiSuppliers,
    apiLessons,
    apiEvents,
    apiContests,
    apiMarket,
  ] = bypass
    ? [null, null, null, null, null, null, null, null, null, null]
    : await Promise.all([
        pre?.roasteries ?? fetchCachedPublicEndpoint<Roastery>('/api/public/roasteries'),
        pre?.crops ?? fetchCachedPublicEndpoint<Crop>('/api/public/crops'),
        pre?.grinders ?? fetchCachedPublicEndpoint<Grinder>('/api/public/grinders'),
        pre?.recipes ?? fetchCachedPublicEndpoint<Recipe>('/api/public/recipes'),
        pre?.cafes ?? fetchCachedPublicEndpoint<Cafe>('/api/public/cafes'),
        pre?.suppliers ?? fetchCachedPublicEndpoint<Supplier>('/api/public/suppliers'),
        pre?.lessons ?? fetchCachedPublicEndpoint<Lesson>('/api/public/lessons'),
        pre?.events ?? fetchCachedPublicEndpoint<EventItem>('/api/public/events'),
        pre?.contests ?? fetchCachedPublicEndpoint<Contest>('/api/public/contests'),
        pre?.market ?? fetchCachedPublicEndpoint<UsedListing>('/api/public/market'),
      ]);

  const [
    roasteriesDocs,
    cropsDocs,
    grindersDocs,
    recipesDocs,
    marketDocs,
    cafesDocs,
    cafeRatingsDocs,
    cafeOffersDocs,
    suppliersDocs,
    supplierPostsDocs,
    eventsDocs,
    eventRsvpsDocs,
    contestsDocs,
    contestEntriesDocs,
    contestVotesDocs,
    lessonsDocs,
    configSnap,
  ] = await Promise.all([
    apiRoasteries
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('roasteries', where('status', '==', 'approved'), undefined, 150),
    apiCrops ? Promise.resolve(null) : fetchAllPublicCropsDocs(),
    apiGrinders ? Promise.resolve(null) : fetchAllPublicGrindersDocs(),
    apiRecipes ? Promise.resolve(null) : fetchAllPublicRecipesDocs(),
    apiMarket
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('market_listings', where('status', 'in', ['approved', 'sold']), undefined, 150),
    apiCafes ? Promise.resolve(null) : fetchAllPublicCafesDocs(),
    apiCafes ? Promise.resolve(null) : fetchAllCafeRatingsDocs(),
    apiCafes
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('cafe_offers', where('title', '>', ''), 'title', 200),
    apiSuppliers
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('suppliers', where('status', '==', 'approved'), undefined, 150),
    apiSuppliers
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('supplier_posts', where('title', '>', ''), 'title', 200),
    apiEvents ? Promise.resolve(null) : fetchPublicEditorialDocs('events', 'date', '2000-01-01'),
    // event_rsvps is private to owner+admin after Phase 7 rules deploy; catch cleanly for pre/post compatibility
    apiEvents
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('event_rsvps', where('userUid', '>', ''), 'userUid', 250).catch(() => []),
    apiContests ? Promise.resolve(null) : fetchPublicEditorialDocs('contests', 'deadline', '2000-01-01'),
    apiContests
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('contest_entries', where('title', '>', ''), 'title', 200),
    // contest_votes is private to owner+admin after Phase 7 rules deploy; catch cleanly for pre/post compatibility
    apiContests
      ? Promise.resolve(null)
      : fetchAllFilteredDocs('contest_votes', where('voterUid', '>', ''), 'voterUid', 250).catch(() => []),
    apiLessons ? Promise.resolve(null) : fetchPublicEditorialDocs('lessons', 'durationMin', 1),
    getDoc(doc(db, 'app_config', 'main')).catch(() => null),
  ]);

  let cafes: Cafe[];
  if (apiCafes) {
    cafes = apiCafes;
  } else {
    const ratingsByCafe = new Map<string, CafeRating[]>();
    (cafeRatingsDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const cafeId = String(d.cafeId || '');
      if (!cafeId) return;
      const item: CafeRating = {
        id: docSnap.id,
        cafeId,
        memberId: String(d.memberUid || ''),
        authorName: d.authorName ? String(d.authorName) : undefined,
        authorGovernorate: d.authorGovernorate ? String(d.authorGovernorate) : undefined,
        coffee: Number(d.coffee || 5),
        service: Number(d.service || 5),
        place: Number(d.place || 5),
        note: d.note ? String(d.note) : undefined,
        ownerReply: d.ownerReply ? String(d.ownerReply) : undefined,
        ownerReplyAt: d.ownerReplyAt ? String(d.ownerReplyAt) : undefined,
        hidden: Boolean(d.hidden),
        stampId: d.stampId ? String(d.stampId) : undefined,
        hasVisitStamp: d.hasVisitStamp === true,
        verifiedVisit: d.verifiedVisit === true,
        createdAt: toTimestampIso(d.createdAt),
        updatedAt: d.updatedAt ? toTimestampIso(d.updatedAt) : toTimestampIso(d.createdAt),
      };
      const arr = ratingsByCafe.get(cafeId) || [];
      arr.push(item);
      ratingsByCafe.set(cafeId, arr);
    });

    const offersByCafe = new Map<string, CafeOffer[]>();
    (cafeOffersDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const cafeId = String(d.cafeId || '');
      if (!cafeId) return;
      const item: CafeOffer = {
        id: docSnap.id,
        title: String(d.title || ''),
        details: String(d.details || ''),
        discountLabel: d.discountLabel ? String(d.discountLabel) : undefined,
        memberCardRequired: d.memberCardRequired !== false,
        validUntil: d.validUntil ? String(d.validUntil) : undefined,
        createdAt: toIsoDate(d.createdAt),
      };
      const arr = offersByCafe.get(cafeId) || [];
      arr.push(item);
      offersByCafe.set(cafeId, arr);
    });

    cafes = (cafesDocs || []).map((docSnap) => {
      const base = mapCafeBase(docSnap.id, docSnap.data());
      return {
        ...base,
        ratings: ratingsByCafe.get(docSnap.id) || [],
        offers: offersByCafe.get(docSnap.id) || [],
      };
    });
  }

  let suppliers: Supplier[];
  if (apiSuppliers) {
    suppliers = apiSuppliers;
  } else {
    const postsBySupplier = new Map<string, SupplierPost[]>();
    (supplierPostsDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const supplierId = String(d.supplierId || '');
      if (!supplierId) return;
      const item: SupplierPost = {
        id: docSnap.id,
        type: (d.type || 'عرض خاص') as SupplierPostType,
        title: String(d.title || ''),
        details: String(d.details || ''),
        priceIQD: typeof d.priceIQD === 'number' ? d.priceIQD : undefined,
        createdAt: toIsoDate(d.createdAt),
      };
      const arr = postsBySupplier.get(supplierId) || [];
      arr.push(item);
      postsBySupplier.set(supplierId, arr);
    });

    suppliers = (suppliersDocs || []).map((docSnap) => {
      const base = mapSupplierBase(docSnap.id, docSnap.data());
      return {
        ...base,
        posts: postsBySupplier.get(docSnap.id) || [],
      };
    });
  }

  let events: EventItem[];
  if (apiEvents) {
    events = apiEvents;
  } else {
    const rsvpsByEvent = new Map<string, string[]>();
    (eventRsvpsDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const evId = String(d.eventId || '');
      const uId = String(d.userUid || '');
      if (!evId || !uId) return;
      const arr = rsvpsByEvent.get(evId) || [];
      if (!arr.includes(uId)) arr.push(uId);
      rsvpsByEvent.set(evId, arr);
    });

    events = (eventsDocs || []).map((docSnap) =>
      mapEventDoc(docSnap.id, docSnap.data(), rsvpsByEvent.get(docSnap.id) || [])
    );
  }

  let contests: Contest[];
  if (apiContests) {
    contests = apiContests;
  } else {
    const votesByEntry = new Map<string, string[]>();
    (contestVotesDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const entryId = String(d.entryId || '');
      const voterUid = String(d.voterUid || '');
      if (!entryId || !voterUid) return;
      const arr = votesByEntry.get(entryId) || [];
      if (!arr.includes(voterUid)) arr.push(voterUid);
      votesByEntry.set(entryId, arr);
    });

    const entriesByContest = new Map<string, ContestEntry[]>();
    (contestEntriesDocs || []).forEach((docSnap) => {
      const d = docSnap.data();
      const contestId = String(d.contestId || '');
      if (!contestId) return;
      const voters = votesByEntry.get(docSnap.id) || [];
      const storedVotes =
        typeof d.votesCount === 'number' && Number.isFinite(d.votesCount) && d.votesCount >= 0
          ? Math.round(d.votesCount)
          : 0;
      const item: ContestEntry = {
        id: docSnap.id,
        memberId: String(d.memberUid || ''),
        title: String(d.title || ''),
        note: String(d.note || ''),
        photo: d.photo ? String(d.photo) : undefined,
        voterIds: voters,
        votesCount: Math.max(storedVotes, voters.length),
      };
      const arr = entriesByContest.get(contestId) || [];
      arr.push(item);
      entriesByContest.set(contestId, arr);
    });

    contests = (contestsDocs || []).map((docSnap) =>
      mapContestDoc(docSnap.id, docSnap.data(), entriesByContest.get(docSnap.id) || [])
    );
  }

  const lessons: Lesson[] = sortLessonsByLevel(
    apiLessons || (lessonsDocs || []).map((docSnap) => mapLessonDoc(docSnap.id, docSnap.data()))
  );

  const cfgData = configSnap && configSnap.exists() ? configSnap.data() : null;
  const config: AppConfig = {
    baristaOfTheWeekId: cfgData?.baristaOfTheWeekId ? String(cfgData.baristaOfTheWeekId) : '',
    baristaOfTheWeekNote: cfgData?.baristaOfTheWeekNote ? String(cfgData.baristaOfTheWeekNote) : '',
    nextMemberSeq: SEED_CONFIG.nextMemberSeq,
    paymentEnabled: Boolean(cfgData?.paymentEnabled),
    paymentAccountLabel: cfgData?.paymentAccountLabel ? String(cfgData.paymentAccountLabel) : '',
  };

  return {
    roasteries: apiRoasteries || (roasteriesDocs || []).map((d) => mapRoastery(d.id, d.data())),
    crops: apiCrops || (cropsDocs || []).map((d) => mapCrop(d.id, d.data())),
    grinders: apiGrinders || (grindersDocs || []).map((d) => mapGrinder(d.id, d.data())),
    recipes: apiRecipes || (recipesDocs || []).map((d) => mapRecipe(d.id, d.data())),
    marketListings: apiMarket || (marketDocs || []).map((d) => mapMarketListing(d.id, d.data())),
    cafes,
    suppliers,
    events,
    contests,
    lessons,
    config,
  };
}

/**
 * Fetches all places owned or managed by a regular (non-admin) signed-in member directly from Firestore,
 * so ownerUid and managers are hydrated even when the main directory came from CDN-cached /api/public/*.
 * If the compound managers query fails (e.g. missing composite index), automatically falls back to a
 * single-field approved query (which requires no composite index) and filters for owner/manager client-side.
 */
async function fetchMemberOwnedAndManagedPlaceDocs(
  collectionName: 'roasteries' | 'cafes' | 'suppliers',
  uid: string,
  fallbackLimit: number
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  let ownerFailed = false;
  let managerFailed = false;

  const [ownedSnap, managedSnap] = await Promise.all([
    getDocs(query(collection(db, collectionName), where('ownerUid', '==', uid), limit(50))).catch(() => {
      ownerFailed = true;
      return null;
    }),
    getDocs(
      query(
        collection(db, collectionName),
        where('status', '==', 'approved'),
        where('managers', 'array-contains', uid),
        limit(50)
      )
    ).catch(() => {
      managerFailed = true;
      return null;
    }),
  ]);

  const byId = new Map<string, QueryDocumentSnapshot<DocumentData>>();
  for (const d of ownedSnap?.docs || []) byId.set(d.id, d);
  for (const d of managedSnap?.docs || []) byId.set(d.id, d);

  if (ownerFailed || managerFailed) {
    const approvedDocs =
      collectionName === 'cafes'
        ? await fetchAllPublicCafesDocs().catch(() => [])
        : await getDocs(
            query(collection(db, collectionName), where('status', '==', 'approved'), limit(fallbackLimit))
          )
            .then((s) => s.docs)
            .catch(() => []);
    for (const d of approvedDocs) {
      const data = d.data();
      const isOwner = typeof data.ownerUid === 'string' && data.ownerUid.trim() === uid;
      const isManager = Array.isArray(data.managers) && data.managers.map(String).includes(uid);
      if (isOwner || isManager) {
        byId.set(d.id, d);
      }
    }
  }

  return Array.from(byId.values());
}

function mapServerlessVisitStampDoc(
  docSnap: QueryDocumentSnapshot<DocumentData>,
  fallbackUid: string
): PassportStamp {
  const d = docSnap.data();
  const isQr = d.qrVerified === true;
  return {
    id: docSnap.id,
    ownerId: String(d.uid || fallbackUid),
    targetType: (d.targetType === 'roastery' ? 'roastery' : 'cafe') as 'cafe' | 'roastery',
    targetId: String(d.placeId || ''),
    targetName: String(d.placeName || ''),
    governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
    stampedAt: toTimestampIso(d.stampedAt),
    verifiedMethod: isQr ? 'qr_gps' : 'gps',
    qrVerified: isQr,
    distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
    accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
    revoked: d.revoked === true,
    revokedAt: d.revokedAt ? String(d.revokedAt) : undefined,
    revokedByUid: d.revokedByUid ? String(d.revokedByUid) : undefined,
    dayKey: typeof d.dayKey === 'number' ? d.dayKey : undefined,
  };
}

function mergeVisitVerificationsWithStamps(
  visitVerificationDocs: QueryDocumentSnapshot<DocumentData>[],
  serverlessVisitStamps: PassportStamp[]
): VisitVerificationRecord[] {
  const verMap = new Map<string, VisitVerificationRecord>();
  for (const docSnap of visitVerificationDocs) {
    const d = docSnap.data();
    verMap.set(docSnap.id, {
      id: docSnap.id,
      memberUid: String(d.memberUid || ''),
      memberName: d.memberName ? String(d.memberName) : undefined,
      targetType: (d.targetType === 'roastery' ? 'roastery' : 'cafe') as 'cafe' | 'roastery',
      targetId: String(d.targetId || ''),
      targetName: String(d.targetName || ''),
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      visitCount: typeof d.visitCount === 'number' ? d.visitCount : 0,
      hasVerifiedVisit: d.hasVerifiedVisit === true,
      hasQrVerifiedVisit: d.hasQrVerifiedVisit === true,
      lastStampedAt: String(d.lastStampedAt || toTimestampIso(d.updatedAt)),
      latestStampId: d.latestStampId ? String(d.latestStampId) : undefined,
    });
  }

  for (const stamp of serverlessVisitStamps) {
    if (stamp.revoked) continue;
    const verId = buildVisitVerificationDocId(stamp.targetType, stamp.targetId, stamp.ownerId);
    const prev = verMap.get(verId);
    if (!prev) {
      verMap.set(verId, {
        id: verId,
        memberUid: stamp.ownerId,
        targetType: stamp.targetType,
        targetId: stamp.targetId,
        targetName: stamp.targetName,
        governorate: stamp.governorate,
        visitCount: 1,
        hasVerifiedVisit: true,
        hasQrVerifiedVisit: stamp.qrVerified === true,
        lastStampedAt: stamp.stampedAt,
        latestStampId: stamp.id,
      });
    } else {
      const preferNewStamp =
        (stamp.qrVerified && !prev.hasQrVerifiedVisit) ||
        stamp.stampedAt >= prev.lastStampedAt ||
        !prev.latestStampId;
      verMap.set(verId, {
        ...prev,
        visitCount: prev.visitCount + 1,
        hasVerifiedVisit: true,
        hasQrVerifiedVisit: prev.hasQrVerifiedVisit || stamp.qrVerified === true,
        lastStampedAt: stamp.stampedAt > prev.lastStampedAt ? stamp.stampedAt : prev.lastStampedAt,
        latestStampId: preferNewStamp ? stamp.id : prev.latestStampId,
      });
    }
  }
  return Array.from(verMap.values());
}

/**
 * Lazy-loaded heavy admin collections (`cafes_private`, `suppliers_private`, `place_audit_logs`,
 * global `visit_verifications`, and global `visit_stamps`).
 * Fetched ONLY when an authorized admin opens the Admin panel — never on regular app boot.
 */
export async function fetchAdminHeavyData(
  uid: string,
  adminProfile: AdminAccessProfile
): Promise<AdminHeavyPayload> {
  const canCafes = hasAdminPermission(adminProfile, 'manage_cafes');
  const canSuppliers = hasAdminPermission(adminProfile, 'manage_suppliers');
  const canRoasteries = hasAdminPermission(adminProfile, 'manage_roasteries');
  const canAnyAdmin = canAccessAdminPanel(adminProfile);

  const [
    cafesPrivDocs,
    suppliersPrivDocs,
    placeAuditLogsPage,
    visitVerificationsDocs,
    visitStampsDocs,
  ] = await Promise.all([
    canCafes ? fetchAllAdminCafesPrivateDocs().catch(() => []) : Promise.resolve([]),
    canSuppliers ? fetchAllDocsById('suppliers_private', 200).catch(() => []) : Promise.resolve([]),
    canAnyAdmin
      ? fetchNewestFeedPage('place_audit_logs', 40)
      : Promise.resolve({ docs: [], hasMore: false, nextCursor: null }),
    canCafes || canRoasteries
      ? fetchAllDocsById('visit_verifications', 200).catch(() => [])
      : Promise.resolve([]),
    canCafes || canRoasteries
      ? fetchAllDocsById('visit_stamps', 200).catch(() => [])
      : Promise.resolve([]),
  ]);

  const cafePrivatePhones: Record<string, string> = {};
  for (const d of cafesPrivDocs) {
    const phone = d.data().ownerPhone;
    if (phone) cafePrivatePhones[d.id] = String(phone);
  }

  const supplierPrivatePhones: Record<string, string> = {};
  for (const d of suppliersPrivDocs) {
    const phone = d.data().ownerPhone;
    if (phone) supplierPrivatePhones[d.id] = String(phone);
  }

  const placeAuditLogs: PlaceAuditLog[] = placeAuditLogsPage.docs.map((docSnap) =>
    mapPlaceAuditLogDoc(docSnap.id, docSnap.data())
  );

  const serverlessVisitStamps = visitStampsDocs.map((docSnap) =>
    mapServerlessVisitStampDoc(docSnap, uid)
  );
  const visitVerifications = mergeVisitVerificationsWithStamps(
    visitVerificationsDocs,
    serverlessVisitStamps
  );
  const ownServerlessStamps = serverlessVisitStamps.filter((s) => s.ownerId === uid);

  return {
    cafePrivatePhones,
    supplierPrivatePhones,
    placeAuditLogs,
    auditLogsHasMore: placeAuditLogsPage.hasMore,
    auditLogsNextCursor: placeAuditLogsPage.nextCursor,
    visitVerifications,
    ownServerlessStamps,
  };
}

export async function fetchAuthenticatedData(
  uid: string,
  adminProfile: AdminAccessProfile,
  options?: {
    includeAdminHeavyData?: boolean;
    includeCommunityDetails?: boolean;
  }
): Promise<AuthenticatedPayload> {
  const canMembers = hasAdminPermission(adminProfile, 'manage_members');
  const canCafes = hasAdminPermission(adminProfile, 'manage_cafes');
  const canSuppliers = hasAdminPermission(adminProfile, 'manage_suppliers');
  const canMarket = hasAdminPermission(adminProfile, 'manage_market');
  const canRoasteries = hasAdminPermission(adminProfile, 'manage_roasteries');
  const canContent = hasAdminPermission(adminProfile, 'manage_content');
  const canConsultReports = hasAdminPermission(adminProfile, 'manage_consultations_reports');
  const canAnyAdmin = canAccessAdminPanel(adminProfile);
  const includeAdminHeavyData = options?.includeAdminHeavyData === true && canAnyAdmin;
  const includeCommunityDetails = options?.includeCommunityDetails === true;

  const [
    membersPubDocs,
    ownPrivSnap,
    allPrivDocs,
    personalBeansDocs,
    privateRecipesDocs,
    passportDocs,
    journalDocs,
    notificationsPage,
    postsPage,
    questionsPage,
    jobsDocs,
    salariesDocs,
    consultationsDocs,
    premiumReqDocs,
    reportsDocs,
    extraRoasteriesDocs,
    extraMarketDocs,
    extraCafesDocs,
    extraSuppliersDocs,
    cafesPrivDocs,
    suppliersPrivDocs,
    adminsDocs,
    expertRequestsDocs,
    ownershipClaimsDocs,
    placeAuditLogsPage,
    visitVerificationsDocs,
    visitStampsDocs,
    draftCropsDocs,
    adminEventsDocs,
    adminContestsDocs,
    adminLessonsDocs,
    ownEventRsvpsDocs,
    ownContestVotesDocs,
  ] = await Promise.all([
    fetchAllFilteredDocs('members_public', where('points', '>=', 0), 'points', 200),
    getDoc(doc(db, 'members_private', uid)).catch(() => null),
    canMembers ? fetchAllDocsById('members_private', 200).catch(() => []) : Promise.resolve([]),
    fetchAllFilteredDocs(
      `members_private/${uid}/personal_beans`,
      where('ownerUid', '==', uid),
      undefined,
      100
    ).catch(() => []),
    fetchAllOwnPrivateRecipesDocs(uid),
    fetchAllFilteredDocs(
      `members_private/${uid}/passport_stamps`,
      where('ownerUid', '==', uid),
      undefined,
      150
    ).catch(() => []),
    fetchAllFilteredDocs(
      `members_private/${uid}/tasting_journals`,
      where('ownerUid', '==', uid),
      undefined,
      150
    ).catch(() => []),
    fetchNewestFeedPage('notifications', 30, null, {
      whereConstraint: canAnyAdmin ? undefined : where('recipientUid', '==', uid),
      fallbackConstraint: canAnyAdmin ? undefined : where('recipientUid', '==', uid),
    }),
    fetchNewestFeedPage('posts', 25, null),
    fetchNewestFeedPage('questions', 50, null),
    fetchAllFilteredDocs('jobs', where('type', 'in', ['opening', 'shift']), undefined, 150).catch(() => []),
    fetchAllFilteredDocs('salaries', where('monthlyIQD', '>=', 50000), 'monthlyIQD', 200).catch(() => []),
    canConsultReports
      ? fetchAllDocsById('consultations', 150).catch(() => [])
      : fetchAllFilteredDocs('consultations', where('memberUid', '==', uid), undefined, 100).catch(() => []),
    canConsultReports
      ? fetchAllDocsById('premium_requests', 150).catch(() => [])
      : fetchAllFilteredDocs('premium_requests', where('memberUid', '==', uid), undefined, 100).catch(() => []),
    canConsultReports
      ? fetchAllDocsById('reports', 150).catch(() => [])
      : fetchAllFilteredDocs('reports', where('reporterUid', '==', uid), undefined, 100).catch(() => []),
    canRoasteries
      ? fetchAllDocsById('roasteries', 150)
      : fetchMemberOwnedAndManagedPlaceDocs('roasteries', uid, 150),
    canMarket
      ? fetchAllDocsById('market_listings', 200)
      : Promise.all([
          fetchAllFilteredDocs('market_listings', where('status', 'in', ['approved', 'sold']), undefined, 150).catch(() => []),
          fetchAllFilteredDocs('market_listings', where('sellerUid', '==', uid), undefined, 100).catch(() => []),
        ]).then(([approvedDocs, ownDocs]) => {
          const merged = new Map<string, QueryDocumentSnapshot<DocumentData>>();
          for (const d of approvedDocs) merged.set(d.id, d);
          for (const d of ownDocs) merged.set(d.id, d);
          return Array.from(merged.values());
        }),
    canCafes
      ? fetchAllAdminCafesDocs()
      : fetchMemberOwnedAndManagedPlaceDocs('cafes', uid, 250),
    canSuppliers
      ? fetchAllDocsById('suppliers', 150)
      : fetchMemberOwnedAndManagedPlaceDocs('suppliers', uid, 200),
    includeAdminHeavyData && canCafes ? fetchAllAdminCafesPrivateDocs() : Promise.resolve([]),
    includeAdminHeavyData && canSuppliers
      ? fetchAllDocsById('suppliers_private', 200).catch(() => [])
      : Promise.resolve([]),
    adminProfile.isSuperAdmin ? fetchAllDocsById('admins', 100).catch(() => []) : Promise.resolve([]),
    adminProfile.isSuperAdmin
      ? fetchAllDocsById('expert_requests', 150).catch(() => [])
      : fetchAllFilteredDocs('expert_requests', where('memberUid', '==', uid), undefined, 50).catch(() => []),
    canCafes || canSuppliers || canRoasteries
      ? fetchAllDocsById('ownership_claims', 200).catch(() => [])
      : fetchAllFilteredDocs('ownership_claims', where('applicantUid', '==', uid), undefined, 100).catch(() => []),
    includeAdminHeavyData && canAnyAdmin
      ? fetchNewestFeedPage('place_audit_logs', 40)
      : Promise.resolve({ docs: [], hasMore: false, nextCursor: null }),
    includeAdminHeavyData && (canCafes || canRoasteries)
      ? fetchAllDocsById('visit_verifications', 200).catch(() => [])
      : fetchAllFilteredDocs('visit_verifications', where('memberUid', '==', uid), undefined, 150).catch(() => []),
    includeAdminHeavyData && (canCafes || canRoasteries)
      ? fetchAllDocsById('visit_stamps', 200).catch(() => [])
      : fetchAllFilteredDocs('visit_stamps', where('uid', '==', uid), undefined, 150).catch(() => []),
    canRoasteries
      ? fetchAllDocsById('crop_drafts', 200).catch(() => [])
      : fetchAllFilteredDocs('crop_drafts', where('authorUid', '==', uid), undefined, 100).catch(() => []),
    canContent ? fetchAllAdminEditorialDocs('events') : Promise.resolve(null),
    canContent ? fetchAllAdminEditorialDocs('contests') : Promise.resolve(null),
    canContent ? fetchAllAdminEditorialDocs('lessons') : Promise.resolve(null),
    fetchAllFilteredDocs('event_rsvps', where('userUid', '==', uid), undefined, 150).catch(() => []),
    fetchAllFilteredDocs('contest_votes', where('voterUid', '==', uid), undefined, 200).catch(() => []),
  ]);

  const privByUid = new Map<string, Record<string, unknown>>();
  if (ownPrivSnap && ownPrivSnap.exists()) {
    privByUid.set(uid, ownPrivSnap.data());
  }
  allPrivDocs.forEach((d) => privByUid.set(d.id, d.data()));

  let ownMemberExists = false;
  const members: Member[] = membersPubDocs.map((docSnap) => {
    const pub = docSnap.data();
    const priv = privByUid.get(docSnap.id);
    if (docSnap.id === uid) ownMemberExists = true;
    const memberNumber = String(pub.memberNumber || 'IQC-000000');
    // Rule 6ب: Expert status strictly depends on explicit `isExpert == true`, never on memberNumber
    const isExpert = pub.isExpert === true;
    const expertSpecialties = Array.isArray(pub.expertSpecialties)
      ? pub.expertSpecialties.filter((s: unknown): s is ExpertSpecialty =>
          EXPERT_SPECIALTIES.includes(s as ExpertSpecialty)
        )
      : undefined;
    return {
      id: docSnap.id,
      memberNumber,
      fullName: String(pub.fullName || ''),
      category: (pub.category || 'محب للقهوة') as MemberCategory,
      governorate: (pub.governorate || 'بغداد') as IraqiGovernorate,
      workplace: String(pub.workplace || ''),
      bio: String(pub.bio || ''),
      phone: priv?.phone ? String(priv.phone) : '',
      email: priv?.email ? String(priv.email) : undefined,
      consentTonBonContact: priv ? Boolean(priv.consentTonBonContact) : false,
      photo: pub.photo ? String(pub.photo) : undefined,
      portfolioPhotos: Array.isArray(pub.portfolioPhotos) ? pub.portfolioPhotos.map(String) : [],
      lookingForWork: Boolean(pub.lookingForWork),
      gearList: Array.isArray(pub.gearList) ? pub.gearList.map(String) : [],
      points: Number(pub.points || 0),
      verified: Boolean(pub.verified),
      premiumUntil: pub.premiumUntil ? String(pub.premiumUntil) : undefined,
      isAdmin: docSnap.id === uid ? canAnyAdmin : undefined,
      isExpert,
      expertSpecialties: expertSpecialties && expertSpecialties.length > 0 ? expertSpecialties : undefined,
      createdAt: toIsoDate(pub.createdAt),
    };
  });

  const ownPrivData = privByUid.get(uid);
  const blockedUserIds = Array.isArray(ownPrivData?.blockedUserIds)
    ? (ownPrivData.blockedUserIds as unknown[]).map(String)
    : [];

  const [{ commentsByPost, likesByPost }, answersByQuestion] = includeCommunityDetails
    ? await Promise.all([
        fetchPostInteractionsForIds(postsPage.docs.map((d) => d.id)),
        fetchQuestionAnswersForIds(questionsPage.docs.map((d) => d.id)),
      ])
    : [
        {
          commentsByPost: new Map<string, PostComment[]>(),
          likesByPost: new Map<string, string[]>(),
        },
        new Map<string, ExpertAnswer[]>(),
      ];

  const posts: CommunityPost[] = postsPage.docs
    .map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        authorId: String(d.authorUid || ''),
        content: String(d.content || ''),
        photo: d.photo ? String(d.photo) : undefined,
        likes: likesByPost.get(docSnap.id) || [],
        comments: (commentsByPost.get(docSnap.id) || []).slice().sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        ),
        createdAt: toTimestampIso(d.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const questions: ExpertQuestion[] = questionsPage.docs
    .map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        authorId: String(d.authorUid || ''),
        title: String(d.title || ''),
        details: String(d.details || ''),
        bestAnswerId: d.bestAnswerId ? String(d.bestAnswerId) : undefined,
        answers: answersByQuestion.get(docSnap.id) || [],
        createdAt: toTimestampIso(d.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const jobs: JobPosting[] = jobsDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      authorId: String(d.authorUid || ''),
      cafeId: d.cafeId ? String(d.cafeId) : undefined,
      type: (d.type || 'opening') as JobPosting['type'],
      title: String(d.title || ''),
      placeName: String(d.placeName || ''),
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      salaryText: String(d.salaryText || ''),
      shiftDate: d.shiftDate ? String(d.shiftDate) : undefined,
      description: String(d.description || ''),
      contact: String(d.contact || ''),
      status: d.status === 'draft' ? 'draft' : 'published',
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const salaries: SalaryEntry[] = salariesDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      role: String(d.role || ''),
      monthlyIQD: Number(d.monthlyIQD || 0),
      experienceYears: Number(d.experienceYears || 0),
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const consultations: ConsultationRequest[] = consultationsDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      memberId: String(d.memberUid || ''),
      applicantName: String(d.applicantName || ''),
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      budgetRange: String(d.budgetRange || ''),
      concept: String(d.concept || ''),
      phone: String(d.phone || ''),
      status: (d.status || 'pending') as ConsultationRequest['status'],
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const personalBeans: PersonalBean[] = personalBeansDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      ownerId: String(d.ownerUid || uid),
      beanName: String(d.beanName || ''),
      roasteryName: String(d.roasteryName || ''),
      grindSetting: String(d.grindSetting || ''),
      method: (d.method || 'V60') as BrewMethod,
      rating: Number(d.rating || 4),
      notes: String(d.notes || ''),
      recipes: Array.isArray(d.recipes) ? (d.recipes as PersonalBeanRecipe[]) : undefined,
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const privateRecipes: PrivateRecipe[] = (privateRecipesDocs || [])
    .map((docSnap) => mapPrivateRecipe(docSnap.id, docSnap.data(), uid))
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));

  const legacyPassportStamps: PassportStamp[] = passportDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      ownerId: String(d.ownerUid || uid),
      targetType: (d.targetType || 'cafe') as 'cafe' | 'roastery',
      targetId: String(d.targetId || ''),
      targetName: String(d.targetName || ''),
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      stampedAt: String(d.stampedAt || toTimestampIso(d.createdAt)),
      verifiedMethod:
        d.verifiedMethod === 'qr_gps' || d.verifiedMethod === 'gps'
          ? (d.verifiedMethod as VisitVerificationMethod)
          : undefined,
      qrVerified: d.qrVerified === true,
      distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
      accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
      revoked: d.revoked === true,
      revokedAt: d.revokedAt ? String(d.revokedAt) : undefined,
      revokedByUid: d.revokedByUid ? String(d.revokedByUid) : undefined,
    };
  });

  const serverlessVisitStamps: PassportStamp[] = visitStampsDocs.map((docSnap) =>
    mapServerlessVisitStampDoc(docSnap, uid)
  );

  const ownServerlessStamps = serverlessVisitStamps.filter((s) => s.ownerId === uid);
  const stampsMap = new Map<string, PassportStamp>();
  for (const s of legacyPassportStamps) stampsMap.set(s.id, s);
  for (const s of ownServerlessStamps) stampsMap.set(s.id, s);
  const passportStamps: PassportStamp[] = Array.from(stampsMap.values());

  const journalEntries: TastingJournalEntry[] = journalDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      memberId: String(d.ownerUid || uid),
      cafeId: d.cafeId ? String(d.cafeId) : undefined,
      cafeName: d.cafeName ? String(d.cafeName) : undefined,
      coffeeName: String(d.coffeeName || ''),
      roasterName: String(d.roasterName || ''),
      method: (d.method || 'V60') as BrewMethod,
      acidity: Number(d.acidity || 3),
      sweetness: Number(d.sweetness || 3),
      body: Number(d.body || 3),
      overall: Number(d.overall || 3),
      notes: String(d.notes || ''),
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const notifications: NotificationItem[] = notificationsPage.docs
    .map((docSnap) => {
      const d = docSnap.data();
      const targetName = d.targetRouteName ? String(d.targetRouteName) : undefined;
      return {
        id: docSnap.id,
        recipientId: String(d.recipientUid || ''),
        type: (d.type || 'system') as NotificationItem['type'],
        title: String(d.title || ''),
        body: String(d.body || ''),
        read: Boolean(d.read),
        targetScreen: targetName ? ({ name: targetName } as ScreenRoute) : undefined,
        createdAt: toTimestampIso(d.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const reports: ReportItem[] = reportsDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      reporterId: String(d.reporterUid || ''),
      targetType: (d.targetType || 'post') as ReportItem['targetType'],
      targetId: String(d.targetId || ''),
      targetLabel: String(d.targetLabel || ''),
      reason: String(d.reason || ''),
      status: (d.status || 'pending') as ReportItem['status'],
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const premiumRequests: PremiumPaymentRequest[] = premiumReqDocs.map((docSnap) => {
    const d = docSnap.data();
    return {
      id: docSnap.id,
      memberId: String(d.memberUid || ''),
      paymentMethod: (d.paymentMethod || 'تحويل ماستركارد') as PremiumPaymentRequest['paymentMethod'],
      referenceCode: String(d.reference || ''),
      governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
      amountIQD: Number(d.amountIQD || 25000),
      status: (d.status || 'pending') as PremiumPaymentRequest['status'],
      createdAt: toIsoDate(d.createdAt),
    };
  });

  const cafePrivatePhones: Record<string, string> = {};
  (cafesPrivDocs || []).forEach((d) => {
    const phone = d.data().ownerPhone;
    if (phone) cafePrivatePhones[d.id] = String(phone);
  });

  const supplierPrivatePhones: Record<string, string> = {};
  suppliersPrivDocs.forEach((d) => {
    const phone = d.data().ownerPhone;
    if (phone) supplierPrivatePhones[d.id] = String(phone);
  });

  const adminStaff: AdminStaffRecord[] = adminsDocs.map((docSnap) => {
    const d = docSnap.data();
    const role: AdminRole = d.role === 'moderator' ? 'moderator' : 'super_admin';
    const perms = Array.isArray(d.permissions)
      ? d.permissions.filter((p: unknown): p is AdminPermission =>
          ALL_ADMIN_PERMISSIONS.includes(p as AdminPermission)
        )
      : role === 'super_admin'
      ? [...ALL_ADMIN_PERMISSIONS]
      : [];
    return {
      uid: docSnap.id,
      email: String(d.email || ''),
      displayName: String(d.displayName || d.email || docSnap.id),
      role,
      permissions: perms,
      grantedAt: toIsoDate(d.grantedAt),
      grantedByUid: d.grantedByUid ? String(d.grantedByUid) : undefined,
    };
  });

  const expertRequests: ExpertRequest[] = expertRequestsDocs.map((docSnap) => {
    const d = docSnap.data();
    const specs = Array.isArray(d.specialties)
      ? d.specialties.filter((s: unknown): s is ExpertSpecialty =>
          EXPERT_SPECIALTIES.includes(s as ExpertSpecialty)
        )
      : [];
    return {
      id: docSnap.id,
      memberId: String(d.memberUid || ''),
      memberName: String(d.memberName || ''),
      memberNumber: String(d.memberNumber || ''),
      specialties: specs,
      certificates: String(d.certificates || ''),
      experience: String(d.experience || ''),
      status: (d.status || 'pending') as ExpertRequest['status'],
      adminNote: d.adminNote ? String(d.adminNote) : undefined,
      createdAt: toTimestampIso(d.createdAt),
      updatedAt: d.updatedAt ? toTimestampIso(d.updatedAt) : undefined,
    };
  });

  const ownershipClaims: OwnershipClaim[] = ownershipClaimsDocs.map((docSnap) =>
    mapOwnershipClaimDoc(docSnap.id, docSnap.data())
  );

  const placeAuditLogs: PlaceAuditLog[] = placeAuditLogsPage.docs.map((docSnap) =>
    mapPlaceAuditLogDoc(docSnap.id, docSnap.data())
  );

  const visitVerifications: VisitVerificationRecord[] = mergeVisitVerificationsWithStamps(
    visitVerificationsDocs,
    serverlessVisitStamps
  );

  const extraRoasteries = extraRoasteriesDocs.map((d) => mapRoastery(d.id, d.data()));
  const extraCafes = extraCafesDocs.map((d) => mapCafeBase(d.id, d.data()));
  const extraSuppliers = extraSuppliersDocs.map((d) => mapSupplierBase(d.id, d.data()));

  // Also fetch crop drafts belonging to any roastery owned/managed by this member
  const draftCropMap = new Map<string, Crop>();
  for (const d of draftCropsDocs) {
    draftCropMap.set(d.id, { ...mapCrop(d.id, d.data()), status: 'draft' });
  }
  if (!canRoasteries && extraRoasteries.length > 0) {
    const ownedRoasteryIds = extraRoasteries
      .filter((r) => r.ownerUid === uid || (r.managers || []).includes(uid))
      .map((r) => r.id)
      .slice(0, 10);
    if (ownedRoasteryIds.length > 0) {
      const roasteryDraftDocs = await Promise.all(
        ownedRoasteryIds.map((rid) =>
          fetchAllFilteredDocs('crop_drafts', where('roasteryId', '==', rid), undefined, 100).catch(() => [])
        )
      );
      for (const docsList of roasteryDraftDocs) {
        for (const d of docsList) {
          draftCropMap.set(d.id, { ...mapCrop(d.id, d.data()), status: 'draft' });
        }
      }
    }
  }
  const draftCrops: Crop[] = Array.from(draftCropMap.values());

  const userEventRsvpIds: string[] = ownEventRsvpsDocs
    .map((d) => String(d.data().eventId || ''))
    .filter(Boolean);
  const userContestVoteEntryIds: string[] = ownContestVotesDocs
    .map((d) => String(d.data().entryId || ''))
    .filter(Boolean);

  return {
    members,
    ownMemberExists,
    blockedUserIds,
    posts,
    questions,
    jobs,
    salaries,
    consultations,
    personalBeans,
    privateRecipes,
    passportStamps,
    journalEntries,
    notifications,
    reports,
    premiumRequests,
    expertRequests,
    ownershipClaims,
    placeAuditLogs,
    visitVerifications,
    extraRoasteries,
    extraMarketListings: extraMarketDocs.map((d) => mapMarketListing(d.id, d.data())),
    extraCafes,
    extraSuppliers,
    draftCrops,
    adminEvents: adminEventsDocs
      ? adminEventsDocs.map((d) => mapEventDoc(d.id, d.data(), []))
      : undefined,
    adminContests: adminContestsDocs
      ? adminContestsDocs.map((d) => mapContestDoc(d.id, d.data(), []))
      : undefined,
    adminLessons: adminLessonsDocs
      ? sortLessonsByLevel(adminLessonsDocs.map((d) => mapLessonDoc(d.id, d.data())))
      : undefined,
    userEventRsvpIds,
    userContestVoteEntryIds,
    postsHasMore: postsPage.hasMore,
    postsNextCursor: postsPage.nextCursor,
    notificationsHasMore: notificationsPage.hasMore,
    notificationsNextCursor: notificationsPage.nextCursor,
    auditLogsHasMore: placeAuditLogsPage.hasMore,
    auditLogsNextCursor: placeAuditLogsPage.nextCursor,
    cafePrivatePhones,
    supplierPrivatePhones,
    adminStaff,
    adminHeavyLoaded: includeAdminHeavyData,
    communityDetailsLoaded: includeCommunityDetails,
  };
}

// ============================================================================
// Firestore Write Operations (Strict Schema + Server Timestamps + Error Propagation)
// ============================================================================

export async function createMemberInCloud(
  uid: string,
  member: Omit<Member, 'memberNumber'> & { memberNumber?: string },
  email?: string
): Promise<string> {
  const counterRef = doc(db, 'counters', 'members');
  const pubRef = doc(db, 'members_public', uid);
  const privRef = doc(db, 'members_private', uid);
  try {
    const assignedMemberNumber = await runTransaction(db, async (tx) => {
      const [counterSnap, existingPubSnap] = await Promise.all([
        tx.get(counterRef),
        tx.get(pubRef),
      ]);

      if (existingPubSnap.exists()) {
        const existingNum = existingPubSnap.data()?.memberNumber;
        if (typeof existingNum === 'string' && /^IQC-[0-9]{6}$/.test(existingNum)) {
          return existingNum;
        }
      }

      const prevNumber = counterSnap.exists() ? Number(counterSnap.data()?.lastNumber || 0) : 0;
      const nextNumber = Math.max(1, Math.floor(prevNumber) + 1);
      const memberNumber = formatMemberNumber(nextNumber);

      tx.set(counterRef, {
        lastNumber: nextNumber,
        updatedAt: serverTimestamp(),
      });

      tx.set(
        pubRef,
        stripUndefined({
          uid,
          memberNumber,
          fullName: member.fullName.trim().slice(0, 100),
          category: member.category.slice(0, 60),
          governorate: member.governorate.slice(0, 40),
          workplace: (member.workplace || '').trim().slice(0, 120),
          bio: (member.bio || '').trim().slice(0, 600),
          photo: member.photo ? member.photo.slice(0, 210000) : '',
          portfolioPhotos: (member.portfolioPhotos || []).slice(0, 6),
          lookingForWork: Boolean(member.lookingForWork),
          gearList: (member.gearList || []).slice(0, 20),
          verified: false,
          points: 0,
          premiumUntil: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      tx.set(
        privRef,
        stripUndefined({
          uid,
          phone: normalizePhoneForRule(member.phone),
          email: (email || '').slice(0, 160),
          // Respect user's exact choice (never hardcoded true!)
          consentTonBonContact: Boolean(member.consentTonBonContact),
          blockedUserIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      return memberNumber;
    });

    return assignedMemberNumber;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members_public/${uid}`);
  }
}

export async function updateMemberProfileInCloud(
  uid: string,
  patch: Partial<Member>,
  email?: string
): Promise<void> {
  const pubRef = doc(db, 'members_public', uid);
  const privRef = doc(db, 'members_private', uid);
  try {
    const pubPatch: Record<string, unknown> = {};
    if (patch.fullName !== undefined) pubPatch.fullName = patch.fullName.trim().slice(0, 100);
    if (patch.category !== undefined) pubPatch.category = patch.category.slice(0, 60);
    if (patch.governorate !== undefined) pubPatch.governorate = patch.governorate.slice(0, 40);
    if (patch.workplace !== undefined) pubPatch.workplace = patch.workplace.trim().slice(0, 120);
    if (patch.bio !== undefined) pubPatch.bio = patch.bio.trim().slice(0, 600);
    if (patch.photo !== undefined) pubPatch.photo = (patch.photo || '').slice(0, 210000);
    if (patch.portfolioPhotos !== undefined) pubPatch.portfolioPhotos = patch.portfolioPhotos.slice(0, 6);
    if (patch.lookingForWork !== undefined) pubPatch.lookingForWork = Boolean(patch.lookingForWork);
    if (patch.gearList !== undefined) pubPatch.gearList = patch.gearList.slice(0, 20);

    if (Object.keys(pubPatch).length > 0) {
      pubPatch.updatedAt = serverTimestamp();
      await updateDoc(pubRef, pubPatch);
    }

    const privPatch: Record<string, unknown> = {};
    if (patch.phone !== undefined) privPatch.phone = normalizePhoneForRule(patch.phone);
    if (patch.consentTonBonContact !== undefined) privPatch.consentTonBonContact = Boolean(patch.consentTonBonContact);
    if (email !== undefined) privPatch.email = email.slice(0, 160);

    if (Object.keys(privPatch).length > 0) {
      privPatch.updatedAt = serverTimestamp();
      await updateDoc(privRef, privPatch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members_public/${uid}`);
  }
}

export async function updateBlockedUsersInCloud(uid: string, blockedUserIds: string[]): Promise<void> {
  try {
    await updateDoc(doc(db, 'members_private', uid), {
      blockedUserIds: blockedUserIds.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members_private/${uid}`);
  }
}

export async function adminUpdateMemberInCloud(
  memberId: string,
  patch: { verified?: boolean; premiumUntil?: string; points?: number }
): Promise<void> {
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.verified !== undefined) update.verified = Boolean(patch.verified);
    if (patch.premiumUntil !== undefined) update.premiumUntil = patch.premiumUntil.slice(0, 30);
    if (patch.points !== undefined) update.points = Math.max(0, Math.min(1000000, Math.round(patch.points)));
    await updateDoc(doc(db, 'members_public', memberId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members_public/${memberId}`);
  }
}

export async function adminSetMemberExpertInCloud(
  memberId: string,
  isExpert: boolean,
  expertSpecialties: ExpertSpecialty[]
): Promise<void> {
  const safeId = sanitizeId(memberId);
  const cleanSpecs = expertSpecialties.filter((s) => EXPERT_SPECIALTIES.includes(s)).slice(0, 5);
  try {
    await updateDoc(doc(db, 'members_public', safeId), {
      isExpert: Boolean(isExpert),
      expertSpecialties: isExpert ? cleanSpecs : [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members_public/${safeId}`);
  }
}

export async function createExpertRequestInCloud(
  uid: string,
  req: Omit<ExpertRequest, 'status' | 'createdAt' | 'updatedAt' | 'adminNote'>
): Promise<void> {
  const safeId = sanitizeId(req.id);
  const cleanSpecs = req.specialties.filter((s) => EXPERT_SPECIALTIES.includes(s)).slice(0, 5);
  try {
    await setDoc(doc(db, 'expert_requests', safeId), {
      memberUid: uid,
      memberName: req.memberName.trim().slice(0, 100),
      memberNumber: req.memberNumber.trim().slice(0, 24),
      specialties: cleanSpecs,
      certificates: req.certificates.trim().slice(0, 1000),
      experience: req.experience.trim().slice(0, 1500),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expert_requests/${safeId}`);
  }
}

export async function adminResolveExpertRequestInCloud(
  requestId: string,
  memberUid: string,
  status: 'approved' | 'rejected',
  specialties: ExpertSpecialty[],
  adminNote?: string
): Promise<void> {
  const safeReqId = sanitizeId(requestId);
  const safeMemberUid = sanitizeId(memberUid);
  const cleanSpecs = specialties.filter((s) => EXPERT_SPECIALTIES.includes(s)).slice(0, 5);
  try {
    await updateDoc(
      doc(db, 'expert_requests', safeReqId),
      stripUndefined({
        status,
        adminNote: adminNote ? adminNote.trim().slice(0, 400) : '',
        updatedAt: serverTimestamp(),
      })
    );
    if (status === 'approved') {
      await updateDoc(doc(db, 'members_public', safeMemberUid), {
        isExpert: true,
        expertSpecialties: cleanSpecs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `expert_requests/${safeReqId}`);
  }
}

// Roasteries & Crops
export async function createRoasteryInCloud(uid: string, roastery: Roastery, isAdmin: boolean): Promise<void> {
  const safeId = sanitizeId(roastery.id);
  try {
    await setDoc(
      doc(db, 'roasteries', safeId),
      stripUndefined({
        ownerUid: isAdmin ? (roastery.ownerUid ?? null) : uid,
        addedByAdminUid: isAdmin ? uid : undefined,
        ownership: isAdmin ? (roastery.ownerUid ? 'claimed' : 'unclaimed') : 'claimed',
        managers: [],
        name: roastery.name.trim().slice(0, 120),
        city: roastery.city.slice(0, 40),
        about: roastery.about.trim().slice(0, 1000),
        phone: (roastery.phone || '').slice(0, 30),
        instagram: (roastery.instagram || '').slice(0, 120),
        address: (roastery.address || '').slice(0, 200),
        lat: isValidIraqCoords(roastery.lat, roastery.lng) ? Number(roastery.lat) : undefined,
        lng: isValidIraqCoords(roastery.lat, roastery.lng) ? Number(roastery.lng) : undefined,
        logoText: (roastery.logoText || roastery.name.slice(0, 2)).slice(0, 10),
        logoImage: roastery.logoImage ? roastery.logoImage.slice(0, 210000) : undefined,
        coverImage: roastery.coverImage ? roastery.coverImage.slice(0, 210000) : undefined,
        onlineOnly: Boolean(roastery.onlineOnly),
        isOfficialSponsor: isAdmin ? Boolean(roastery.isOfficialSponsor) : false,
        status: isAdmin ? roastery.status : 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `roasteries/${safeId}`);
  }
}

export async function updateRoasteryInCloud(id: string, patch: Partial<Roastery>): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) update.name = patch.name.trim().slice(0, 120);
    if (patch.city !== undefined) update.city = patch.city.slice(0, 40);
    if (patch.about !== undefined) update.about = patch.about.trim().slice(0, 1000);
    if (patch.phone !== undefined) update.phone = patch.phone.slice(0, 30);
    if (patch.instagram !== undefined) update.instagram = patch.instagram.slice(0, 120);
    if (patch.address !== undefined) update.address = patch.address.slice(0, 200);
    if (isValidIraqCoords(patch.lat, patch.lng)) {
      update.lat = Number(patch.lat);
      update.lng = Number(patch.lng);
    } else if ('lat' in patch && patch.lat === undefined) {
      update.lat = deleteField();
      update.lng = deleteField();
    }
    if (isValidIraqCoords(patch.proposedLat, patch.proposedLng)) {
      update.proposedLat = Number(patch.proposedLat);
      update.proposedLng = Number(patch.proposedLng);
      update.proposedLocationAt = (patch.proposedLocationAt || getBaghdadDateIso()).slice(0, 30);
    } else if ('proposedLat' in patch && patch.proposedLat === undefined) {
      update.proposedLat = deleteField();
      update.proposedLng = deleteField();
      update.proposedLocationAt = deleteField();
    }
    if (patch.logoText !== undefined) update.logoText = patch.logoText.trim().slice(0, 10);
    if ('logoImage' in patch) {
      const cleaned = (patch.logoImage || '').trim().slice(0, 210000);
      update.logoImage = cleaned ? cleaned : deleteField();
    }
    if ('coverImage' in patch) {
      const cleaned = (patch.coverImage || '').trim().slice(0, 210000);
      update.coverImage = cleaned ? cleaned : deleteField();
    }
    if (patch.onlineOnly !== undefined) {
      update.onlineOnly = Boolean(patch.onlineOnly);
    }
    if (patch.isOfficialSponsor !== undefined) {
      update.isOfficialSponsor = Boolean(patch.isOfficialSponsor);
    }
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.claimedAt !== undefined) update.claimedAt = patch.claimedAt.slice(0, 30);
    if (patch.monthlyPlanIQD !== undefined) {
      update.monthlyPlanIQD = Math.max(0, Math.min(10000000, Number(patch.monthlyPlanIQD) || 0));
    }
    if (patch.subscriptionStatus !== undefined) update.subscriptionStatus = patch.subscriptionStatus;
    if (patch.trialEndsAt !== undefined) update.trialEndsAt = patch.trialEndsAt.slice(0, 30);
    if (patch.subscriptionEndsAt !== undefined) update.subscriptionEndsAt = patch.subscriptionEndsAt.slice(0, 30);
    if (patch.subscriptionLabel !== undefined) update.subscriptionLabel = patch.subscriptionLabel.slice(0, 40);
    if (patch.reminder14SentFor !== undefined) update.reminder14SentFor = patch.reminder14SentFor.slice(0, 30);
    if (patch.reminder3SentFor !== undefined) update.reminder3SentFor = patch.reminder3SentFor.slice(0, 30);
    if (patch.subscriptionStatus === 'exempt' || patch.subscriptionStatus === 'unclaimed') {
      update.subscriptionExpiresAt = deleteField();
    } else if (patch.subscriptionStatus === 'trial' && patch.trialEndsAt) {
      const ts = isoDateToBaghdadExpiryTimestamp(patch.trialEndsAt);
      if (ts) update.subscriptionExpiresAt = ts;
    } else if (patch.subscriptionStatus === 'active' && patch.subscriptionEndsAt) {
      const ts = isoDateToBaghdadExpiryTimestamp(patch.subscriptionEndsAt);
      if (ts) update.subscriptionExpiresAt = ts;
    } else if (patch.subscriptionStatus === 'expired') {
      const refIso = patch.subscriptionEndsAt || patch.trialEndsAt;
      const ts = isoDateToBaghdadExpiryTimestamp(refIso);
      if (ts) update.subscriptionExpiresAt = ts;
    }
    await updateDoc(doc(db, 'roasteries', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `roasteries/${safeId}`);
  }
}

export async function createCropInCloud(uid: string, crop: Crop): Promise<void> {
  const safeId = sanitizeId(crop.id);
  const isDraft = crop.status === 'draft';
  const targetCol = isDraft ? 'crop_drafts' : 'crops';
  const optStr = (val: string | undefined, maxLen: number): string | undefined => {
    if (!val) return undefined;
    const t = val.trim().slice(0, maxLen);
    return t.length > 0 ? t : undefined;
  };
  const notes = (crop.tastingNotes || [])
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, 10);
  const priceIQD =
    typeof crop.priceIQD === 'number' && Number.isFinite(crop.priceIQD) && crop.priceIQD >= 0
      ? Math.min(10000000, Math.round(crop.priceIQD))
      : undefined;
  const weightGrams =
    typeof crop.weightGrams === 'number' && Number.isFinite(crop.weightGrams) && crop.weightGrams >= 1
      ? Math.min(50000, Math.round(crop.weightGrams))
      : undefined;
  const cupScore =
    typeof crop.cupScore === 'number' &&
    Number.isFinite(crop.cupScore) &&
    crop.cupScore >= 0 &&
    crop.cupScore <= 100
      ? Math.round(crop.cupScore * 100) / 100
      : undefined;
  const producer = optStr(crop.producer, 120);
  const mainPhoto = (() => {
    const p = (crop.photo || '').trim();
    if (!p || p.includes('specialty_crop_bag')) return undefined;
    if (p.length > 205000) {
      throw new Error('حجم الصورة يتجاوز الحد المسموح. يرجى اختيار صورة أصغر.');
    }
    return p;
  })();
  const extraPhotos = Array.isArray(crop.photos)
    ? Array.from(
        new Set(
          crop.photos
            .map((u) => (typeof u === 'string' ? u.trim().slice(0, 2048) : ''))
            .filter((u) => /^https:\/\/.+/i.test(u) && !u.includes('specialty_crop_bag') && u !== mainPhoto)
        )
      ).slice(0, 4)
    : [];
  const purchaseUrl = (() => {
    const raw = (crop.purchaseUrl || '').trim().slice(0, 500);
    return /^https:\/\/.+/i.test(raw) ? raw : undefined;
  })();

  try {
    await setDoc(
      doc(db, targetCol, safeId),
      stripUndefined({
        authorUid: uid,
        roasteryId: sanitizeId(crop.roasteryId),
        name: crop.name.trim().slice(0, 120),
        origin: optStr(crop.origin, 80),
        region: optStr(crop.region, 80),
        producer,
        process: optStr(crop.process, 80),
        variety: optStr(crop.variety, 80),
        altitude: optStr(crop.altitude, 60),
        roastLevel: optStr(crop.roastLevel, 40),
        suitableFor: optStr(crop.suitableFor, 20),
        tastingNotes: notes.length > 0 ? notes : undefined,
        cupScore,
        priceIQD,
        weightGrams,
        description: optStr(crop.description, 1000),
        photo: mainPhoto,
        photoThumb: mainPhoto ? optStr(crop.photoThumb, 2048) : undefined,
        photos: extraPhotos.length > 0 ? extraPhotos : undefined,
        purchaseUrl,
        status: isDraft ? 'draft' : 'published',
        available: crop.available !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${targetCol}/${safeId}`);
  }
}

export async function updateCropInCloud(
  id: string,
  patch: Partial<Crop>,
  options?: {
    fromStatus?: 'draft' | 'published';
    fullCrop?: Crop;
    actorUid?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(id);
  const fromStatus = options?.fromStatus || 'published';
  const targetStatus = patch.status || fromStatus;

  // Transition between draft (`crop_drafts`) and published (`crops`)
  if (fromStatus !== targetStatus && options?.fullCrop && options?.actorUid) {
    const merged: Crop = {
      ...options.fullCrop,
      ...patch,
      id: safeId,
      status: targetStatus,
    };
    await createCropInCloud(options.actorUid, merged);
    const oldCol = fromStatus === 'draft' ? 'crop_drafts' : 'crops';
    await deleteDoc(doc(db, oldCol, safeId)).catch(() => undefined);
    return;
  }

  const targetCol = targetStatus === 'draft' ? 'crop_drafts' : 'crops';
  const setOrDeleteStr = (key: string, val: string | undefined, maxLen: number, target: Record<string, unknown>) => {
    const t = (val || '').trim().slice(0, maxLen);
    target[key] = t.length > 0 ? t : deleteField();
  };
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) update.name = patch.name.trim().slice(0, 120);
    if ('origin' in patch) setOrDeleteStr('origin', patch.origin, 80, update);
    if ('region' in patch) setOrDeleteStr('region', patch.region, 80, update);
    // Backward compatibility: only write/delete Phase 4 fields when filled or clearing an existing value
    if ('producer' in patch) {
      const t = (patch.producer || '').trim().slice(0, 120);
      if (t.length > 0) {
        update.producer = t;
      } else if (options?.fullCrop?.producer) {
        update.producer = deleteField();
      }
    }
    if ('process' in patch) setOrDeleteStr('process', patch.process, 80, update);
    if ('variety' in patch) setOrDeleteStr('variety', patch.variety, 80, update);
    if ('altitude' in patch) setOrDeleteStr('altitude', patch.altitude, 60, update);
    if ('roastLevel' in patch) setOrDeleteStr('roastLevel', patch.roastLevel, 40, update);
    if ('suitableFor' in patch) setOrDeleteStr('suitableFor', patch.suitableFor, 20, update);
    if ('tastingNotes' in patch) {
      const notes = (patch.tastingNotes || []).map((n) => n.trim()).filter(Boolean).slice(0, 10);
      update.tastingNotes = notes.length > 0 ? notes : deleteField();
    }
    if ('cupScore' in patch) {
      if (
        typeof patch.cupScore === 'number' &&
        Number.isFinite(patch.cupScore) &&
        patch.cupScore >= 0 &&
        patch.cupScore <= 100
      ) {
        update.cupScore = Math.round(patch.cupScore * 100) / 100;
      } else if (options?.fullCrop?.cupScore !== undefined) {
        update.cupScore = deleteField();
      }
    }
    if ('priceIQD' in patch) {
      update.priceIQD =
        typeof patch.priceIQD === 'number' && Number.isFinite(patch.priceIQD) && patch.priceIQD >= 0
          ? Math.min(10000000, Math.round(patch.priceIQD))
          : deleteField();
    }
    if ('weightGrams' in patch) {
      update.weightGrams =
        typeof patch.weightGrams === 'number' && Number.isFinite(patch.weightGrams) && patch.weightGrams >= 1
          ? Math.min(50000, Math.round(patch.weightGrams))
          : deleteField();
    }
    if ('description' in patch) setOrDeleteStr('description', patch.description, 1000, update);
    let nextMainPhoto: string | undefined = options?.fullCrop?.photo;
    if ('photo' in patch) {
      const p = (patch.photo || '').trim();
      if (!p || p.includes('specialty_crop_bag')) {
        update.photo = deleteField();
        update.photoThumb = deleteField();
        nextMainPhoto = undefined;
      } else if (p.length > 205000) {
        throw new Error('حجم الصورة يتجاوز الحد المسموح. يرجى اختيار صورة أصغر.');
      } else {
        update.photo = p;
        nextMainPhoto = p;
      }
    }
    if ('photoThumb' in patch && update.photoThumb !== deleteField()) {
      setOrDeleteStr('photoThumb', patch.photoThumb, 2048, update);
    }
    if ('photos' in patch) {
      const cleanPhotos = Array.isArray(patch.photos)
        ? Array.from(
            new Set(
              patch.photos
                .map((u) => (typeof u === 'string' ? u.trim().slice(0, 2048) : ''))
                .filter((u) => /^https:\/\/.+/i.test(u) && !u.includes('specialty_crop_bag') && u !== nextMainPhoto)
            )
          ).slice(0, 4)
        : [];
      if (cleanPhotos.length > 0) {
        update.photos = cleanPhotos;
      } else if (options?.fullCrop?.photos && options.fullCrop.photos.length > 0) {
        update.photos = deleteField();
      }
    }
    if ('purchaseUrl' in patch) {
      const raw = (patch.purchaseUrl || '').trim().slice(0, 500);
      update.purchaseUrl = /^https:\/\/.+/i.test(raw) ? raw : deleteField();
    }
    if (patch.available !== undefined) update.available = Boolean(patch.available);
    await updateDoc(doc(db, targetCol, safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${targetCol}/${safeId}`);
  }
}

// Grinders & Recipes
export async function createGrinderInCloud(
  uid: string,
  grinder: Grinder,
  options?: { isAdmin?: boolean }
): Promise<void> {
  const safeId = sanitizeId(grinder.id);
  const basePayload: Record<string, unknown> = {
    addedByMemberId: uid,
    name: grinder.name.trim().slice(0, 100),
    brand: grinder.brand.trim().slice(0, 80),
    type: grinder.type,
    createdAt: serverTimestamp(),
  };

  if (options?.isAdmin) {
    const cleanRanges = sanitizeGrinderRangesForCloud(grinder.ranges);
    const cleanPhoto = grinder.photo && /^https:\/\/.+/i.test(grinder.photo.trim()) ? grinder.photo.trim().slice(0, 2048) : undefined;
    const cleanThumb = grinder.photoThumb && /^https:\/\/.+/i.test(grinder.photoThumb.trim()) ? grinder.photoThumb.trim().slice(0, 2048) : undefined;
    const cleanUnit = grinder.unit?.trim().slice(0, 40) || undefined;
    const cleanCpr = grinder.clicksPerRotation?.trim().slice(0, 30) || undefined;
    const cleanNote = grinder.note?.trim().slice(0, 500) || undefined;
    const cleanSourceType = grinder.sourceType?.trim().slice(0, 60) || undefined;
    const cleanSourceUrl =
      grinder.sourceUrl && /^https:\/\/.+/i.test(grinder.sourceUrl.trim())
        ? grinder.sourceUrl.trim().slice(0, 500)
        : undefined;

    const hasExtraFields = Boolean(
      cleanRanges || cleanPhoto || cleanThumb || cleanUnit || cleanCpr || cleanNote || cleanSourceType || cleanSourceUrl
    );
    if (hasExtraFields) {
      if (cleanPhoto) basePayload.photo = cleanPhoto;
      if (cleanThumb) basePayload.photoThumb = cleanThumb;
      if (cleanUnit) basePayload.unit = cleanUnit;
      if (cleanCpr) basePayload.clicksPerRotation = cleanCpr;
      if (cleanRanges) basePayload.ranges = cleanRanges;
      if (cleanNote) basePayload.note = cleanNote;
      if (cleanSourceType) basePayload.sourceType = cleanSourceType;
      if (cleanSourceUrl) basePayload.sourceUrl = cleanSourceUrl;
      basePayload.updatedAt = serverTimestamp();
    }
  }

  try {
    await setDoc(doc(db, 'grinders', safeId), basePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `grinders/${safeId}`);
  }
}

export async function adminUpdateGrinderInCloud(
  id: string,
  patch: Partial<Grinder>,
  existing?: Grinder
): Promise<void> {
  const safeId = sanitizeId(id);
  const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) update.name = patch.name.trim().slice(0, 100);
  if (patch.brand !== undefined) update.brand = patch.brand.trim().slice(0, 80);
  if (patch.type !== undefined) update.type = patch.type;

  const applyOptStr = (
    key: 'unit' | 'clicksPerRotation' | 'note' | 'sourceType',
    maxLen: number
  ) => {
    if (key in patch) {
      const v = (patch[key] || '').trim().slice(0, maxLen);
      if (v) update[key] = v;
      else if (existing?.[key]) update[key] = deleteField();
    }
  };

  applyOptStr('unit', 40);
  applyOptStr('clicksPerRotation', 30);
  applyOptStr('note', 500);
  applyOptStr('sourceType', 60);

  if ('sourceUrl' in patch) {
    const raw = (patch.sourceUrl || '').trim().slice(0, 500);
    if (raw && /^https:\/\/.+/i.test(raw)) update.sourceUrl = raw;
    else if (existing?.sourceUrl) update.sourceUrl = deleteField();
  }
  if ('photo' in patch) {
    const raw = (patch.photo || '').trim().slice(0, 2048);
    if (raw && /^https:\/\/.+/i.test(raw)) update.photo = raw;
    else if (existing?.photo) update.photo = deleteField();
  }
  if ('photoThumb' in patch) {
    const raw = (patch.photoThumb || '').trim().slice(0, 2048);
    if (raw && /^https:\/\/.+/i.test(raw)) update.photoThumb = raw;
    else if (existing?.photoThumb) update.photoThumb = deleteField();
  }
  if ('ranges' in patch) {
    const clean = sanitizeGrinderRangesForCloud(patch.ranges);
    if (clean) update.ranges = clean;
    else if (existing?.ranges) update.ranges = deleteField();
  }

  try {
    await updateDoc(doc(db, 'grinders', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `grinders/${safeId}`);
  }
}

export async function deleteGrinderInCloud(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'grinders', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `grinders/${safeId}`);
  }
}

export async function createRecipeInCloud(uid: string, authorName: string, recipe: Recipe): Promise<void> {
  const safeId = sanitizeId(recipe.id);
  const validYield =
    typeof recipe.yieldGrams === 'number' && Number.isFinite(recipe.yieldGrams) && recipe.yieldGrams > 0
      ? Math.min(5000, recipe.yieldGrams)
      : undefined;
  const validYieldMax =
    validYield !== undefined &&
    typeof recipe.yieldGramsMax === 'number' &&
    Number.isFinite(recipe.yieldGramsMax) &&
    recipe.yieldGramsMax > validYield
      ? Math.min(5000, recipe.yieldGramsMax)
      : undefined;

  const basePayload = stripUndefined({
    authorUid: uid,
    authorName: authorName.trim().slice(0, 100),
    title: recipe.title.trim().slice(0, 140),
    method: recipe.method.slice(0, 40),
    cropId: (recipe.cropId || '').slice(0, 128),
    customCoffeeName: (recipe.customCoffeeName || '').slice(0, 120),
    doseGrams: Math.max(1, Math.min(500, Number(recipe.doseGrams) || 16)),
    yieldGrams: validYield,
    yieldGramsMax: validYieldMax,
    waterMl: Math.max(1, Math.min(5000, Number(recipe.waterMl) || validYield || 250)),
    tempC: Math.max(1, Math.min(100, Number(recipe.tempC) || 92)),
    timeDisplay: (recipe.timeDisplay || '2:45').slice(0, 20),
    grinderId: (recipe.grinderId || '').slice(0, 128),
    customGrinderName: (recipe.customGrinderName || '').trim().slice(0, 100),
    grindSetting: (recipe.grindSetting || 'متوسط').slice(0, 80),
    steps: (recipe.steps || []).slice(0, 12).map((s) => s.slice(0, 250)),
    photo: recipe.photo ? recipe.photo.slice(0, 210000) : '',
    photoThumb: recipe.photoThumb ? recipe.photoThumb.slice(0, 2048) : undefined,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'recipes', safeId), basePayload);
  } catch (error) {
    // Backwards compatibility before Phase 5 firestore.rules are deployed: retry without yieldGramsMax
    const code = (error as { code?: string })?.code || '';
    if (validYieldMax !== undefined && (code === 'permission-denied' || String(error).includes('permission-denied'))) {
      const legacyPayload = { ...basePayload };
      delete legacyPayload.yieldGramsMax;
      try {
        await setDoc(doc(db, 'recipes', safeId), legacyPayload);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, `recipes/${safeId}`);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, `recipes/${safeId}`);
  }
}

export async function updateRecipeInCloud(
  id: string,
  patch: Partial<Recipe>,
  existing?: Recipe
): Promise<void> {
  const safeId = sanitizeId(id);
  const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 140);
  if (patch.method !== undefined) update.method = patch.method.slice(0, 40);
  if (patch.cropId !== undefined) update.cropId = (patch.cropId || '').slice(0, 128);
  if (patch.customCoffeeName !== undefined) update.customCoffeeName = (patch.customCoffeeName || '').slice(0, 120);
  if (patch.doseGrams !== undefined) update.doseGrams = Math.max(1, Math.min(500, Number(patch.doseGrams) || 16));
  if ('yieldGrams' in patch) {
    if (typeof patch.yieldGrams === 'number' && Number.isFinite(patch.yieldGrams) && patch.yieldGrams > 0) {
      update.yieldGrams = Math.min(5000, patch.yieldGrams);
    } else if (existing?.yieldGrams !== undefined) {
      update.yieldGrams = deleteField();
    }
  }
  let wroteYieldMax = false;
  if ('yieldGramsMax' in patch) {
    const baseMin = typeof patch.yieldGrams === 'number' ? patch.yieldGrams : existing?.yieldGrams;
    if (
      typeof patch.yieldGramsMax === 'number' &&
      Number.isFinite(patch.yieldGramsMax) &&
      patch.yieldGramsMax > 0 &&
      (baseMin === undefined || patch.yieldGramsMax > baseMin)
    ) {
      update.yieldGramsMax = Math.min(5000, patch.yieldGramsMax);
      wroteYieldMax = true;
    } else if (existing?.yieldGramsMax !== undefined) {
      update.yieldGramsMax = deleteField();
      wroteYieldMax = true;
    }
  }
  if (patch.waterMl !== undefined) update.waterMl = Math.max(1, Math.min(5000, Number(patch.waterMl) || 250));
  if (patch.tempC !== undefined) update.tempC = Math.max(1, Math.min(100, Number(patch.tempC) || 92));
  if (patch.timeDisplay !== undefined) update.timeDisplay = patch.timeDisplay.slice(0, 20);
  if (patch.grinderId !== undefined) update.grinderId = (patch.grinderId || '').slice(0, 128);
  if (patch.customGrinderName !== undefined) update.customGrinderName = (patch.customGrinderName || '').trim().slice(0, 100);
  if (patch.grindSetting !== undefined) update.grindSetting = patch.grindSetting.slice(0, 80);
  if (patch.steps !== undefined) update.steps = patch.steps.slice(0, 12).map((s) => s.slice(0, 250));
  if (patch.photo !== undefined) update.photo = (patch.photo || '').slice(0, 210000);
  if (patch.photoThumb !== undefined) update.photoThumb = (patch.photoThumb || '').slice(0, 2048);

  try {
    await updateDoc(doc(db, 'recipes', safeId), update);
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (wroteYieldMax && (code === 'permission-denied' || String(error).includes('permission-denied'))) {
      const legacyUpdate = { ...update };
      delete legacyUpdate.yieldGramsMax;
      try {
        await updateDoc(doc(db, 'recipes', safeId), legacyUpdate);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, `recipes/${safeId}`);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, `recipes/${safeId}`);
  }
}

export async function deleteRecipeInCloud(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'recipes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recipes/${safeId}`);
  }
}

// Private Recipes ("دفتري") — owner-only separate collection (Item 18ب)
export async function createPrivateRecipeInCloud(
  uid: string,
  recipe: PrivateRecipe
): Promise<void> {
  const safeId = sanitizeId(recipe.id);
  const validYield =
    typeof recipe.yieldGrams === 'number' && Number.isFinite(recipe.yieldGrams) && recipe.yieldGrams > 0
      ? Math.min(5000, recipe.yieldGrams)
      : undefined;
  const validYieldMax =
    validYield !== undefined &&
    typeof recipe.yieldGramsMax === 'number' &&
    Number.isFinite(recipe.yieldGramsMax) &&
    recipe.yieldGramsMax > validYield
      ? Math.min(5000, recipe.yieldGramsMax)
      : undefined;

  try {
    await setDoc(
      doc(db, 'private_recipes', safeId),
      stripUndefined({
        ownerUid: uid,
        title: recipe.title.trim().slice(0, 140),
        method: recipe.method.slice(0, 40),
        cropId: (recipe.cropId || '').slice(0, 128),
        customCoffeeName: (recipe.customCoffeeName || '').slice(0, 120),
        doseGrams: Math.max(1, Math.min(500, Number(recipe.doseGrams) || 16)),
        yieldGrams: validYield,
        yieldGramsMax: validYieldMax,
        waterMl: Math.max(1, Math.min(5000, Number(recipe.waterMl) || validYield || 250)),
        tempC: Math.max(1, Math.min(100, Number(recipe.tempC) || 92)),
        timeDisplay: (recipe.timeDisplay || '2:45').slice(0, 20),
        grinderId: (recipe.grinderId || '').slice(0, 128),
        customGrinderName: (recipe.customGrinderName || '').trim().slice(0, 100),
        grindSetting: (recipe.grindSetting || '').trim().slice(0, 80),
        steps: (recipe.steps || []).slice(0, 12).map((s) => s.slice(0, 250)),
        notes: (recipe.notes || '').trim().slice(0, 1000),
        rating:
          typeof recipe.rating === 'number' && recipe.rating >= 1 && recipe.rating <= 5
            ? Math.round(recipe.rating)
            : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `private_recipes/${safeId}`);
  }
}

export async function updatePrivateRecipeInCloud(
  id: string,
  patch: Partial<PrivateRecipe>,
  existing?: PrivateRecipe
): Promise<void> {
  const safeId = sanitizeId(id);
  const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 140);
  if (patch.method !== undefined) update.method = patch.method.slice(0, 40);
  if (patch.cropId !== undefined) update.cropId = (patch.cropId || '').slice(0, 128);
  if (patch.customCoffeeName !== undefined) update.customCoffeeName = (patch.customCoffeeName || '').slice(0, 120);
  if (patch.doseGrams !== undefined) update.doseGrams = Math.max(1, Math.min(500, Number(patch.doseGrams) || 16));
  if ('yieldGrams' in patch) {
    if (typeof patch.yieldGrams === 'number' && Number.isFinite(patch.yieldGrams) && patch.yieldGrams > 0) {
      update.yieldGrams = Math.min(5000, patch.yieldGrams);
    } else if (existing?.yieldGrams !== undefined) {
      update.yieldGrams = deleteField();
    }
  }
  if ('yieldGramsMax' in patch) {
    const baseMin = typeof patch.yieldGrams === 'number' ? patch.yieldGrams : existing?.yieldGrams;
    if (
      typeof patch.yieldGramsMax === 'number' &&
      Number.isFinite(patch.yieldGramsMax) &&
      patch.yieldGramsMax > 0 &&
      (baseMin === undefined || patch.yieldGramsMax > baseMin)
    ) {
      update.yieldGramsMax = Math.min(5000, patch.yieldGramsMax);
    } else if (existing?.yieldGramsMax !== undefined) {
      update.yieldGramsMax = deleteField();
    }
  }
  if (patch.waterMl !== undefined) update.waterMl = Math.max(1, Math.min(5000, Number(patch.waterMl) || 250));
  if (patch.tempC !== undefined) update.tempC = Math.max(1, Math.min(100, Number(patch.tempC) || 92));
  if (patch.timeDisplay !== undefined) update.timeDisplay = patch.timeDisplay.slice(0, 20);
  if (patch.grinderId !== undefined) update.grinderId = (patch.grinderId || '').slice(0, 128);
  if (patch.customGrinderName !== undefined) update.customGrinderName = (patch.customGrinderName || '').trim().slice(0, 100);
  if (patch.grindSetting !== undefined) update.grindSetting = patch.grindSetting.trim().slice(0, 80);
  if (patch.steps !== undefined) update.steps = patch.steps.slice(0, 12).map((s) => s.slice(0, 250));
  if (patch.notes !== undefined) update.notes = patch.notes.trim().slice(0, 1000);
  if ('rating' in patch) {
    if (typeof patch.rating === 'number' && patch.rating >= 1 && patch.rating <= 5) {
      update.rating = Math.round(patch.rating);
    } else if (existing?.rating !== undefined) {
      update.rating = deleteField();
    }
  }

  try {
    await updateDoc(doc(db, 'private_recipes', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `private_recipes/${safeId}`);
  }
}

export async function deletePrivateRecipeInCloud(id: string): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await deleteDoc(doc(db, 'private_recipes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `private_recipes/${safeId}`);
  }
}

// Community Posts, Comments & Likes
export async function createPostInCloud(uid: string, authorName: string, post: CommunityPost): Promise<void> {
  const safeId = sanitizeId(post.id);
  try {
    await setDoc(
      doc(db, 'posts', safeId),
      stripUndefined({
        authorUid: uid,
        authorName: authorName.trim().slice(0, 100),
        content: post.content.trim().slice(0, 2000),
        photo: post.photo ? post.photo.slice(0, 210000) : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${safeId}`);
  }
}

export async function deletePostInCloud(postId: string): Promise<void> {
  const safeId = sanitizeId(postId);
  try {
    await deleteDoc(doc(db, 'posts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${safeId}`);
  }
}

export async function setPostLikeInCloud(postId: string, uid: string, shouldLike: boolean): Promise<void> {
  const safePostId = sanitizeId(postId);
  const likeId = `${safePostId}_${uid}`;
  try {
    if (shouldLike) {
      await setDoc(doc(db, 'post_likes', likeId), {
        postId: safePostId,
        userUid: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'post_likes', likeId));
    }
  } catch (error) {
    handleFirestoreError(error, shouldLike ? OperationType.CREATE : OperationType.DELETE, `post_likes/${likeId}`);
  }
}

export async function createPostCommentInCloud(
  commentId: string,
  postId: string,
  uid: string,
  content: string
): Promise<void> {
  const safeId = sanitizeId(commentId);
  try {
    await setDoc(doc(db, 'post_comments', safeId), {
      postId: sanitizeId(postId),
      authorUid: uid,
      content: content.trim().slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `post_comments/${safeId}`);
  }
}

// Questions & Expert Answers
export async function createQuestionInCloud(uid: string, question: ExpertQuestion): Promise<void> {
  const safeId = sanitizeId(question.id);
  try {
    await setDoc(doc(db, 'questions', safeId), {
      authorUid: uid,
      title: question.title.trim().slice(0, 180),
      details: (question.details || '').trim().slice(0, 1500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `questions/${safeId}`);
  }
}

export async function createQuestionAnswerInCloud(
  answerId: string,
  questionId: string,
  expertUid: string,
  content: string
): Promise<void> {
  const safeId = sanitizeId(answerId);
  try {
    await setDoc(doc(db, 'question_answers', safeId), {
      questionId: sanitizeId(questionId),
      expertUid,
      content: content.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `question_answers/${safeId}`);
  }
}

export async function updateQuestionAnswerInCloud(answerId: string, content: string): Promise<void> {
  const safeId = sanitizeId(answerId);
  try {
    await updateDoc(doc(db, 'question_answers', safeId), {
      content: content.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `question_answers/${safeId}`);
  }
}

export async function deleteQuestionAnswerInCloud(answerId: string): Promise<void> {
  const safeId = sanitizeId(answerId);
  try {
    await deleteDoc(doc(db, 'question_answers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `question_answers/${safeId}`);
  }
}

export async function markBestAnswerInCloud(questionId: string, answerId: string): Promise<void> {
  const safeId = sanitizeId(questionId);
  try {
    await updateDoc(doc(db, 'questions', safeId), {
      bestAnswerId: sanitizeId(answerId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `questions/${safeId}`);
  }
}

// Jobs & Salaries
export async function createJobInCloud(uid: string, job: JobPosting): Promise<void> {
  const safeId = sanitizeId(job.id);
  try {
    await setDoc(
      doc(db, 'jobs', safeId),
      stripUndefined({
        authorUid: uid,
        cafeId: job.cafeId ? sanitizeId(job.cafeId) : undefined,
        type: job.type,
        title: job.title.trim().slice(0, 140),
        placeName: job.placeName.trim().slice(0, 120),
        governorate: job.governorate.slice(0, 40),
        salaryText: job.salaryText.trim().slice(0, 100),
        shiftDate: job.shiftDate ? job.shiftDate.trim().slice(0, 30) : undefined,
        description: (job.description || '').trim().slice(0, 1500),
        contact: (job.contact || '').trim().slice(0, 140),
        status: job.status === 'draft' ? 'draft' : 'published',
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `jobs/${safeId}`);
  }
}

export async function createSalaryInCloud(uid: string, entry: SalaryEntry): Promise<void> {
  const safeId = sanitizeId(entry.id);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'salaries', safeId), {
      governorate: entry.governorate.slice(0, 40),
      role: entry.role.trim().slice(0, 80),
      monthlyIQD: Math.max(50000, Math.min(20000000, Number(entry.monthlyIQD) || 50000)),
      experienceYears: Math.max(0, Math.min(50, Number(entry.experienceYears) || 0)),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'salaries_private', safeId), {
      salaryId: safeId,
      submittedByUid: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `salaries/${safeId}`);
  }
}

// Market Listings
export async function createMarketListingInCloud(
  uid: string,
  sellerName: string,
  listing: UsedListing,
  isAdmin = false
): Promise<void> {
  const safeId = sanitizeId(listing.id);
  try {
    await setDoc(doc(db, 'market_listings', safeId), {
      sellerUid: uid,
      sellerName: sellerName.trim().slice(0, 100),
      title: listing.title.trim().slice(0, 140),
      description: listing.description.trim().slice(0, 1200),
      priceIQD: Math.max(5000, Math.min(100000000, Number(listing.priceIQD) || 5000)),
      governorate: listing.governorate.slice(0, 40),
      contact: (listing.contact || '').trim().slice(0, 140),
      photos: (listing.photos || []).slice(0, 4),
      status: isAdmin ? listing.status : 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `market_listings/${safeId}`);
  }
}

export async function updateMarketListingInCloud(
  id: string,
  patch: Partial<UsedListing> & { status?: UsedListing['status'] }
): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 140);
    if (patch.description !== undefined) update.description = patch.description.trim().slice(0, 1200);
    if (patch.priceIQD !== undefined) update.priceIQD = Math.max(5000, Math.min(100000000, Number(patch.priceIQD) || 5000));
    if (patch.governorate !== undefined) update.governorate = patch.governorate.slice(0, 40);
    if (patch.contact !== undefined) update.contact = patch.contact.trim().slice(0, 140);
    if (patch.photos !== undefined) update.photos = patch.photos.slice(0, 4);
    if (patch.status !== undefined) update.status = patch.status;
    await updateDoc(doc(db, 'market_listings', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `market_listings/${safeId}`);
  }
}

// Cafes, Private Phone, Ratings & Offers
export async function createCafeInCloud(uid: string, cafe: Cafe, isAdmin: boolean): Promise<void> {
  const safeId = sanitizeId(cafe.id);
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'cafes', safeId),
      stripUndefined({
        ownerUid: isAdmin ? (cafe.ownerMemberId ?? null) : uid,
        addedByAdminUid: isAdmin ? uid : undefined,
        ownership: isAdmin ? (cafe.ownerMemberId ? 'claimed' : 'unclaimed') : 'claimed',
        managers: [],
        name: cafe.name.trim().slice(0, 120),
        governorate: cafe.governorate.slice(0, 40),
        neighborhood: (cafe.neighborhood || '').trim().slice(0, 120),
        about: (cafe.about || '').trim().slice(0, 1000),
        specialty: (cafe.specialty || '').trim().slice(0, 160),
        cafeType: cafe.cafeType || undefined,
        publicPhone: cafe.publicPhone?.trim() ? cafe.publicPhone.trim().slice(0, 30) : undefined,
        parentCafeId: cafe.parentCafeId?.trim() ? sanitizeId(cafe.parentCafeId) : undefined,
        photo: cafe.photo ? cafe.photo.slice(0, 210000) : '',
        instagram: (cafe.instagram || '').trim().slice(0, 120),
        lat: isValidIraqCoords(cafe.lat, cafe.lng) ? Number(cafe.lat) : undefined,
        lng: isValidIraqCoords(cafe.lat, cafe.lng) ? Number(cafe.lng) : undefined,
        status: isAdmin ? cafe.status || 'approved' : 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    if (cafe.ownerPhone && cafe.ownerPhone.trim()) {
      batch.set(doc(db, 'cafes_private', safeId), {
        cafeId: safeId,
        ownerUid: uid,
        ownerPhone: normalizePhoneForRule(cafe.ownerPhone),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafes/${safeId}`);
  }
}

export async function adminSetCafeStatusInCloud(cafeId: string, status: NonNullable<Cafe['status']>): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    await updateDoc(doc(db, 'cafes', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafes/${safeId}`);
  }
}

export function getCafeRatingDocId(cafeId: string, uid: string): string {
  return `${sanitizeId(cafeId)}_${sanitizeId(uid)}`;
}

export async function upsertCafeRatingInCloud(
  uid: string,
  cafeId: string,
  rating: {
    authorName: string;
    authorGovernorate?: string;
    coffee: number;
    service: number;
    place: number;
    note?: string;
    stampId?: string;
    hasVisitStamp: boolean;
    verifiedVisit: boolean;
  },
  isUpdate: boolean
): Promise<string> {
  const safeCafeId = sanitizeId(cafeId);
  const ratingId = getCafeRatingDocId(safeCafeId, uid);
  const ref = doc(db, 'cafe_ratings', ratingId);
  const cleanStampId = rating.stampId ? sanitizeId(rating.stampId) : undefined;
  try {
    if (isUpdate) {
      await updateDoc(
        ref,
        stripUndefined({
          authorName: rating.authorName.trim().slice(0, 100),
          authorGovernorate: (rating.authorGovernorate || '').trim().slice(0, 40),
          coffee: Math.max(1, Math.min(5, Math.round(Number(rating.coffee)))),
          service: Math.max(1, Math.min(5, Math.round(Number(rating.service)))),
          place: Math.max(1, Math.min(5, Math.round(Number(rating.place)))),
          note: (rating.note || '').trim().slice(0, 500),
          stampId: cleanStampId,
          hasVisitStamp: Boolean(rating.hasVisitStamp),
          verifiedVisit: Boolean(rating.verifiedVisit),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        stripUndefined({
          cafeId: safeCafeId,
          memberUid: uid,
          authorName: rating.authorName.trim().slice(0, 100),
          authorGovernorate: (rating.authorGovernorate || '').trim().slice(0, 40),
          coffee: Math.max(1, Math.min(5, Math.round(Number(rating.coffee)))),
          service: Math.max(1, Math.min(5, Math.round(Number(rating.service)))),
          place: Math.max(1, Math.min(5, Math.round(Number(rating.place)))),
          note: (rating.note || '').trim().slice(0, 500),
          hidden: false,
          stampId: cleanStampId,
          hasVisitStamp: Boolean(rating.hasVisitStamp),
          verifiedVisit: Boolean(rating.verifiedVisit),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
    return ratingId;
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `cafe_ratings/${ratingId}`);
  }
}

export async function deleteCafeRatingInCloud(ratingId: string): Promise<void> {
  const safeId = sanitizeId(ratingId);
  try {
    await deleteDoc(doc(db, 'cafe_ratings', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_ratings/${safeId}`);
  }
}

export async function replyToCafeRatingInCloud(
  ratingId: string,
  replyText: string,
  replyDateIso: string
): Promise<void> {
  const safeId = sanitizeId(ratingId);
  try {
    await updateDoc(doc(db, 'cafe_ratings', safeId), {
      ownerReply: replyText.trim().slice(0, 500),
      ownerReplyAt: replyDateIso.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ratings/${safeId}`);
  }
}

export async function adminSetCafeRatingHiddenInCloud(
  ratingId: string,
  hidden: boolean
): Promise<void> {
  const safeId = sanitizeId(ratingId);
  try {
    await updateDoc(doc(db, 'cafe_ratings', safeId), {
      hidden: Boolean(hidden),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ratings/${safeId}`);
  }
}

export async function createCafeOfferInCloud(uid: string, cafeId: string, offer: CafeOffer): Promise<void> {
  const safeId = sanitizeId(offer.id);
  try {
    await setDoc(
      doc(db, 'cafe_offers', safeId),
      stripUndefined({
        cafeId: sanitizeId(cafeId),
        ownerUid: uid,
        title: offer.title.trim().slice(0, 140),
        details: (offer.details || '').trim().slice(0, 600),
        discountLabel: (offer.discountLabel || '').trim().slice(0, 60),
        memberCardRequired: offer.memberCardRequired !== false,
        validUntil: (offer.validUntil || '').slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_offers/${safeId}`);
  }
}

export async function updateCafeOfferInCloud(
  offerId: string,
  patch: Partial<Pick<CafeOffer, 'title' | 'details' | 'discountLabel' | 'memberCardRequired' | 'validUntil'>>
): Promise<void> {
  const safeId = sanitizeId(offerId);
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 140);
    if (patch.details !== undefined) update.details = patch.details.trim().slice(0, 600);
    if (patch.discountLabel !== undefined) update.discountLabel = patch.discountLabel.trim().slice(0, 60);
    if (patch.memberCardRequired !== undefined) update.memberCardRequired = Boolean(patch.memberCardRequired);
    if (patch.validUntil !== undefined) update.validUntil = patch.validUntil.slice(0, 10);
    await updateDoc(doc(db, 'cafe_offers', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_offers/${safeId}`);
  }
}

export async function deleteCafeOfferInCloud(offerId: string): Promise<void> {
  const safeId = sanitizeId(offerId);
  try {
    await deleteDoc(doc(db, 'cafe_offers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_offers/${safeId}`);
  }
}

// Suppliers, Private Phone & Supplier Posts
export async function createSupplierInCloud(uid: string, supplier: Supplier, isAdmin: boolean): Promise<void> {
  const safeId = sanitizeId(supplier.id);
  const ownerUid = isAdmin ? (supplier.ownerMemberId ?? null) : uid;
  const ownership = ownerUid ? 'claimed' : 'unclaimed';
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'suppliers', safeId),
      stripUndefined({
        ownerUid,
        addedByAdminUid: isAdmin ? uid : undefined,
        ownership,
        managers: [],
        name: supplier.name.trim().slice(0, 120),
        category: supplier.category.slice(0, 60),
        governorate: supplier.governorate.slice(0, 40),
        address: (supplier.address || '').trim().slice(0, 200),
        about: (supplier.about || '').trim().slice(0, 1000),
        contact: (supplier.contact || '').trim().slice(0, 140),
        lat: isValidIraqCoords(supplier.lat, supplier.lng) ? Number(supplier.lat) : undefined,
        lng: isValidIraqCoords(supplier.lat, supplier.lng) ? Number(supplier.lng) : undefined,
        monthlyPlanIQD: Math.max(0, Math.min(10000000, Number(supplier.monthlyPlanIQD) || 0)),
        subscriptionStatus: ownerUid ? (supplier.subscriptionStatus || 'trial') : 'unclaimed',
        claimedAt: ownerUid && supplier.claimedAt ? supplier.claimedAt.slice(0, 30) : undefined,
        trialEndsAt: ownerUid && supplier.trialEndsAt ? supplier.trialEndsAt.slice(0, 30) : undefined,
        subscriptionEndsAt: supplier.subscriptionEndsAt ? supplier.subscriptionEndsAt.slice(0, 30) : undefined,
        subscriptionLabel: (supplier.subscriptionLabel || '').slice(0, 40),
        status: isAdmin ? supplier.status : 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    if (supplier.ownerPhone && supplier.ownerPhone.trim()) {
      batch.set(doc(db, 'suppliers_private', safeId), {
        supplierId: safeId,
        ownerUid: uid,
        ownerPhone: normalizePhoneForRule(supplier.ownerPhone),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `suppliers/${safeId}`);
  }
}

export async function adminUpdateSupplierInCloud(
  supplierId: string,
  patch: Partial<Supplier>
): Promise<void> {
  const safeId = sanitizeId(supplierId);
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) update.name = patch.name.trim().slice(0, 120);
    if (patch.category !== undefined) update.category = patch.category.slice(0, 60);
    if (patch.governorate !== undefined) update.governorate = patch.governorate.slice(0, 40);
    if (patch.address !== undefined) update.address = patch.address.trim().slice(0, 200);
    if (patch.about !== undefined) update.about = patch.about.trim().slice(0, 1000);
    if (patch.contact !== undefined) update.contact = patch.contact.trim().slice(0, 140);
    if (isValidIraqCoords(patch.lat, patch.lng)) {
      update.lat = Number(patch.lat);
      update.lng = Number(patch.lng);
    }
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.claimedAt !== undefined) update.claimedAt = patch.claimedAt.slice(0, 30);
    if (patch.subscriptionStatus !== undefined) update.subscriptionStatus = patch.subscriptionStatus;
    if (patch.monthlyPlanIQD !== undefined) {
      update.monthlyPlanIQD = Math.max(0, Math.min(10000000, Number(patch.monthlyPlanIQD) || 0));
    }
    if (patch.trialEndsAt !== undefined) update.trialEndsAt = patch.trialEndsAt.slice(0, 30);
    if (patch.subscriptionEndsAt !== undefined) update.subscriptionEndsAt = patch.subscriptionEndsAt.slice(0, 30);
    if (patch.subscriptionLabel !== undefined) update.subscriptionLabel = patch.subscriptionLabel.slice(0, 40);
    if (patch.reminder14SentFor !== undefined) update.reminder14SentFor = patch.reminder14SentFor.slice(0, 30);
    if (patch.reminder3SentFor !== undefined) update.reminder3SentFor = patch.reminder3SentFor.slice(0, 30);
    if (patch.subscriptionStatus === 'exempt' || patch.subscriptionStatus === 'unclaimed') {
      update.subscriptionExpiresAt = deleteField();
    } else if (patch.subscriptionStatus === 'trial' && patch.trialEndsAt) {
      const ts = isoDateToBaghdadExpiryTimestamp(patch.trialEndsAt);
      if (ts) update.subscriptionExpiresAt = ts;
    } else if (patch.subscriptionStatus === 'active' && patch.subscriptionEndsAt) {
      const ts = isoDateToBaghdadExpiryTimestamp(patch.subscriptionEndsAt);
      if (ts) update.subscriptionExpiresAt = ts;
    } else if (patch.subscriptionStatus === 'expired') {
      const refIso = patch.subscriptionEndsAt || patch.trialEndsAt;
      const ts = isoDateToBaghdadExpiryTimestamp(refIso);
      if (ts) update.subscriptionExpiresAt = ts;
    }
    await updateDoc(doc(db, 'suppliers', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suppliers/${safeId}`);
  }
}

export async function proposeSupplierLocationInCloud(
  supplierId: string,
  lat: number,
  lng: number,
  proposedAtIso: string
): Promise<void> {
  const safeId = sanitizeId(supplierId);
  try {
    await updateDoc(doc(db, 'suppliers', safeId), {
      proposedLat: Number(lat),
      proposedLng: Number(lng),
      proposedLocationAt: proposedAtIso.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suppliers/${safeId}`);
  }
}

export async function resolveSupplierLocationProposalInCloud(
  supplierId: string,
  approve: boolean,
  proposedLat?: number,
  proposedLng?: number
): Promise<void> {
  const safeId = sanitizeId(supplierId);
  try {
    const update: Record<string, unknown> = {
      proposedLat: deleteField(),
      proposedLng: deleteField(),
      proposedLocationAt: deleteField(),
      updatedAt: serverTimestamp(),
    };
    if (approve && isValidIraqCoords(proposedLat, proposedLng)) {
      update.lat = Number(proposedLat);
      update.lng = Number(proposedLng);
    }
    await updateDoc(doc(db, 'suppliers', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `suppliers/${safeId}`);
  }
}

export async function createSupplierPostInCloud(uid: string, supplierId: string, post: SupplierPost): Promise<void> {
  const safeId = sanitizeId(post.id);
  try {
    await setDoc(
      doc(db, 'supplier_posts', safeId),
      stripUndefined({
        supplierId: sanitizeId(supplierId),
        ownerUid: uid,
        type: post.type,
        title: post.title.trim().slice(0, 140),
        details: (post.details || '').trim().slice(0, 800),
        priceIQD: typeof post.priceIQD === 'number' ? Math.max(0, Math.min(100000000, post.priceIQD)) : undefined,
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supplier_posts/${safeId}`);
  }
}

export async function deleteSupplierPostInCloud(postId: string): Promise<void> {
  const safeId = sanitizeId(postId);
  try {
    await deleteDoc(doc(db, 'supplier_posts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `supplier_posts/${safeId}`);
  }
}

// Consultations
export async function createConsultationInCloud(uid: string, req: ConsultationRequest): Promise<void> {
  const safeId = sanitizeId(req.id);
  try {
    await setDoc(doc(db, 'consultations', safeId), {
      memberUid: uid,
      applicantName: req.applicantName.trim().slice(0, 100),
      governorate: req.governorate.slice(0, 40),
      budgetRange: req.budgetRange.trim().slice(0, 80),
      concept: req.concept.trim().slice(0, 1500),
      phone: normalizePhoneForRule(req.phone),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `consultations/${safeId}`);
  }
}

export async function adminSetConsultationStatusInCloud(
  id: string,
  status: ConsultationRequest['status']
): Promise<void> {
  const safeId = sanitizeId(id);
  try {
    await updateDoc(doc(db, 'consultations', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultations/${safeId}`);
  }
}

// Personal Beans, Passport Stamps, Tasting Journals
export async function createPersonalBeanInCloud(uid: string, bean: PersonalBean): Promise<void> {
  const safeId = sanitizeId(bean.id);
  try {
    await setDoc(doc(db, 'members_private', uid, 'personal_beans', safeId), {
      ownerUid: uid,
      beanName: bean.beanName.trim().slice(0, 120),
      roasteryName: bean.roasteryName.trim().slice(0, 120),
      grindSetting: (bean.grindSetting || '').trim().slice(0, 80),
      method: bean.method.slice(0, 40),
      rating: Math.max(1, Math.min(5, Number(bean.rating) || 4)),
      notes: (bean.notes || '').trim().slice(0, 500),
      recipes: (bean.recipes || []).slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members_private/${uid}/personal_beans/${safeId}`);
  }
}

export async function updatePersonalBeanInCloud(uid: string, bean: PersonalBean): Promise<void> {
  const safeId = sanitizeId(bean.id);
  try {
    await updateDoc(doc(db, 'members_private', uid, 'personal_beans', safeId), {
      beanName: bean.beanName.trim().slice(0, 120),
      roasteryName: bean.roasteryName.trim().slice(0, 120),
      grindSetting: (bean.grindSetting || '').trim().slice(0, 80),
      method: bean.method.slice(0, 40),
      rating: Math.max(1, Math.min(5, Number(bean.rating) || 4)),
      notes: (bean.notes || '').trim().slice(0, 500),
      recipes: (bean.recipes || []).slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members_private/${uid}/personal_beans/${safeId}`);
  }
}

export async function deletePersonalBeanInCloud(uid: string, beanId: string): Promise<void> {
  const safeId = sanitizeId(beanId);
  try {
    await deleteDoc(doc(db, 'members_private', uid, 'personal_beans', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members_private/${uid}/personal_beans/${safeId}`);
  }
}

// ============================================================================
// Phase 3: Place QR Code Management & Admin Visit Stamp Revocation (11.ب, 11.ج, 11.و)
// ============================================================================

export async function getOrCreatePlaceQrCodeInCloud(
  entityType: VisitTargetType,
  entityId: string,
  actorUid: string
): Promise<PlaceQrCodeRecord> {
  const safeEntityId = sanitizeId(entityId);
  const docId = buildPlaceQrDocId(entityType, safeEntityId);
  const ref = doc(db, 'place_qr_codes', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        id: docId,
        entityType,
        entityId: safeEntityId,
        token: String(d.token || ''),
        rotatedAt: String(d.rotatedAt || toTimestampIso(d.updatedAt)),
        rotatedByUid: String(d.rotatedByUid || actorUid),
      };
    }
    const token = generateSecureQrToken();
    const rotatedAt = new Date().toISOString();
    await setDoc(ref, {
      entityType,
      entityId: safeEntityId,
      token,
      rotatedAt,
      rotatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
    return {
      id: docId,
      entityType,
      entityId: safeEntityId,
      token,
      rotatedAt,
      rotatedByUid: actorUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `place_qr_codes/${docId}`);
  }
}

export async function rotatePlaceQrCodeInCloud(
  entityType: VisitTargetType,
  entityId: string,
  actorUid: string
): Promise<PlaceQrCodeRecord> {
  const safeEntityId = sanitizeId(entityId);
  const docId = buildPlaceQrDocId(entityType, safeEntityId);
  const ref = doc(db, 'place_qr_codes', docId);
  const token = generateSecureQrToken();
  const rotatedAt = new Date().toISOString();
  try {
    await setDoc(ref, {
      entityType,
      entityId: safeEntityId,
      token,
      rotatedAt,
      rotatedByUid: actorUid,
      updatedAt: serverTimestamp(),
    });
    return {
      id: docId,
      entityType,
      entityId: safeEntityId,
      token,
      rotatedAt,
      rotatedByUid: actorUid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `place_qr_codes/${docId}`);
  }
}

/**
 * Serverless Visit Check-In via Firestore Rules ONLY (Zero Server / Zero Admin SDK):
 * Writes directly to `/visit_stamps/{uid}_{placeId}_{dayKey}` where Firestore Rules enforce:
 * - Doc ID matches `{uid}_{placeId}_{dayKey}` & `uid == request.auth.uid`
 * - `dayKey` == Baghdad day integer from `request.time`
 * - `stampedAt == request.time`
 * - Distance <= 150m via `latlng.value().distance()`
 * - Private QR token verification via `get(/place_qr_codes/{targetType}_{placeId})`
 * - Create-only (max 1 stamp per member per place per Baghdad day)
 */
export async function createVisitStampInCloud(params: {
  uid: string;
  targetType: VisitTargetType;
  placeId: string;
  placeName: string;
  governorate: IraqiGovernorate;
  userLat: number;
  userLng: number;
  accuracyMeters: number;
  distanceMeters: number;
  qrToken?: string;
}): Promise<PassportStamp> {
  const safeUid = sanitizeId(params.uid);
  const safePlaceId = sanitizeId(params.placeId);
  const dayKey = computeBaghdadDayKey(Date.now());
  const stampId = buildVisitStampDocId(safeUid, safePlaceId, dayKey);
  const cleanQr = (params.qrToken || '').trim();
  const qrVerified = cleanQr.length > 0;

  const payload = stripUndefined({
    uid: safeUid,
    targetType: params.targetType,
    placeId: safePlaceId,
    placeName: params.placeName.trim().slice(0, 140),
    governorate: params.governorate.slice(0, 40),
    dayKey,
    stampedAt: serverTimestamp(),
    userLat: Number(params.userLat),
    userLng: Number(params.userLng),
    accuracyMeters: Math.max(1, Math.min(100, Math.round(params.accuracyMeters))),
    distanceMeters: Math.max(0, Math.min(150, Math.round(params.distanceMeters))),
    qrVerified,
    qrToken: qrVerified ? cleanQr.slice(0, 128) : undefined,
    revoked: false,
  });

  await setDoc(doc(db, 'visit_stamps', stampId), payload);

  return {
    id: stampId,
    ownerId: safeUid,
    targetType: params.targetType,
    targetId: safePlaceId,
    targetName: params.placeName.trim(),
    governorate: params.governorate,
    stampedAt: new Date().toISOString(),
    verifiedMethod: qrVerified ? 'qr_gps' : 'gps',
    qrVerified,
    distanceMeters: Math.round(params.distanceMeters),
    accuracyMeters: Math.round(params.accuracyMeters),
    revoked: false,
    dayKey,
  };
}

export async function fetchMemberPlaceStampsForAdminInCloud(
  memberUid: string,
  targetType: VisitTargetType,
  targetId: string
): Promise<PassportStamp[]> {
  const safeMember = sanitizeId(memberUid);
  const safeTarget = sanitizeId(targetId);
  try {
    const [newSnap, legacySnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'visit_stamps'),
          where('uid', '==', safeMember),
          limit(100)
        )
      ).catch(() => null),
      getDocs(
        query(
          collection(db, 'members_private', safeMember, 'passport_stamps'),
          where('targetId', '==', safeTarget),
          limit(100)
        )
      ).catch(() => null),
    ]);

    const resultMap = new Map<string, PassportStamp>();
    for (const docSnap of legacySnap?.docs || []) {
      const d = docSnap.data();
      if ((d.targetType || targetType) !== targetType) continue;
      resultMap.set(docSnap.id, {
        id: docSnap.id,
        ownerId: String(d.ownerUid || safeMember),
        targetType: (d.targetType || targetType) as 'cafe' | 'roastery',
        targetId: String(d.targetId || safeTarget),
        targetName: String(d.targetName || ''),
        governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
        stampedAt: String(d.stampedAt || toTimestampIso(d.createdAt)),
        verifiedMethod:
          d.verifiedMethod === 'qr_gps' || d.verifiedMethod === 'gps'
            ? (d.verifiedMethod as VisitVerificationMethod)
            : undefined,
        qrVerified: d.qrVerified === true,
        distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
        accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
        revoked: d.revoked === true,
        revokedAt: d.revokedAt ? String(d.revokedAt) : undefined,
        revokedByUid: d.revokedByUid ? String(d.revokedByUid) : undefined,
      });
    }

    for (const docSnap of newSnap?.docs || []) {
      const d = docSnap.data();
      if (String(d.placeId || '') !== safeTarget) continue;
      if ((d.targetType || targetType) !== targetType) continue;
      const isQr = d.qrVerified === true;
      resultMap.set(docSnap.id, {
        id: docSnap.id,
        ownerId: String(d.uid || safeMember),
        targetType: (d.targetType || targetType) as 'cafe' | 'roastery',
        targetId: String(d.placeId || safeTarget),
        targetName: String(d.placeName || ''),
        governorate: (d.governorate || 'بغداد') as IraqiGovernorate,
        stampedAt: toTimestampIso(d.stampedAt),
        verifiedMethod: isQr ? 'qr_gps' : 'gps',
        qrVerified: isQr,
        distanceMeters: typeof d.distanceMeters === 'number' ? d.distanceMeters : undefined,
        accuracyMeters: typeof d.accuracyMeters === 'number' ? d.accuracyMeters : undefined,
        revoked: d.revoked === true,
        revokedAt: d.revokedAt ? String(d.revokedAt) : undefined,
        revokedByUid: d.revokedByUid ? String(d.revokedByUid) : undefined,
        dayKey: typeof d.dayKey === 'number' ? d.dayKey : undefined,
      });
    }

    return Array.from(resultMap.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `visit_stamps`);
  }
}

/**
 * Admin-only stamp revocation across both `visit_stamps` and legacy `passport_stamps`.
 * Syncs `hasVisitStamp`/`verifiedVisit` on `/cafe_ratings/{cafeId}_{memberUid}` if applicable.
 */
export async function adminRevokeVisitStampInCloud(params: {
  memberUid: string;
  targetType: VisitTargetType;
  targetId: string;
  stampId?: string;
  adminUid: string;
}): Promise<{
  verificationId: string;
  visitCount: number;
  hasVerifiedVisit: boolean;
  hasQrVerifiedVisit: boolean;
}> {
  const safeMember = sanitizeId(params.memberUid);
  const safeTarget = sanitizeId(params.targetId);
  const verId = buildVisitVerificationDocId(params.targetType, safeTarget, safeMember);
  const revokedAt = new Date().toISOString();

  try {
    const [newStampsSnap, legacyStampsSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'visit_stamps'), where('uid', '==', safeMember), limit(100))
      ).catch(() => null),
      getDocs(
        query(
          collection(db, 'members_private', safeMember, 'passport_stamps'),
          where('targetId', '==', safeTarget),
          limit(100)
        )
      ).catch(() => null),
    ]);

    const batch = writeBatch(db);
    const remainingActive: Array<{ id: string; qrVerified: boolean; stampedAt: string }> = [];

    for (const docSnap of newStampsSnap?.docs || []) {
      const data = docSnap.data();
      if (String(data.placeId || '') !== safeTarget || data.targetType !== params.targetType) {
        continue;
      }
      const shouldRevoke = params.stampId ? docSnap.id === params.stampId : !data.revoked;
      if (shouldRevoke && !data.revoked) {
        batch.update(docSnap.ref, {
          revoked: true,
          revokedAt,
          revokedByUid: params.adminUid,
        });
      } else if (!data.revoked) {
        remainingActive.push({
          id: docSnap.id,
          qrVerified: data.qrVerified === true,
          stampedAt: toTimestampIso(data.stampedAt),
        });
      }
    }

    for (const docSnap of legacyStampsSnap?.docs || []) {
      const data = docSnap.data();
      if (data.targetType !== params.targetType) continue;
      const shouldRevoke = params.stampId ? docSnap.id === params.stampId : !data.revoked;
      if (shouldRevoke && !data.revoked) {
        batch.update(docSnap.ref, {
          revoked: true,
          revokedAt,
          revokedByUid: params.adminUid,
        });
      } else if (!data.revoked) {
        remainingActive.push({
          id: docSnap.id,
          qrVerified: data.qrVerified === true,
          stampedAt: String(data.stampedAt || ''),
        });
      }
    }

    const nextCount = remainingActive.length;
    const nextHasVisit = nextCount > 0;
    const nextHasQr = remainingActive.some((r) => r.qrVerified);

    const verRef = doc(db, 'visit_verifications', verId);
    const verSnap = await getDoc(verRef).catch(() => null);
    if (verSnap && verSnap.exists()) {
      batch.update(verRef, {
        visitCount: nextCount,
        hasVerifiedVisit: nextHasVisit,
        hasQrVerifiedVisit: nextHasQr,
        updatedAt: serverTimestamp(),
      });
    }

    if (params.targetType === 'cafe') {
      const ratingId = getCafeRatingDocId(safeTarget, safeMember);
      const ratingRef = doc(db, 'cafe_ratings', ratingId);
      const ratingSnap = await getDoc(ratingRef).catch(() => null);
      if (ratingSnap && ratingSnap.exists()) {
        batch.update(ratingRef, {
          hasVisitStamp: nextHasVisit,
          verifiedVisit: nextHasQr,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return {
      verificationId: verId,
      visitCount: nextCount,
      hasVerifiedVisit: nextHasVisit,
      hasQrVerifiedVisit: nextHasQr,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `visit_stamps/${verId}`);
  }
}

export async function createJournalEntryInCloud(uid: string, entry: TastingJournalEntry): Promise<void> {
  const safeId = sanitizeId(entry.id);
  try {
    await setDoc(
      doc(db, 'members_private', uid, 'tasting_journals', safeId),
      stripUndefined({
        ownerUid: uid,
        cafeId: entry.cafeId ? sanitizeId(entry.cafeId) : undefined,
        cafeName: entry.cafeName ? entry.cafeName.trim().slice(0, 140) : undefined,
        coffeeName: entry.coffeeName.trim().slice(0, 120),
        roasterName: (entry.roasterName || '').trim().slice(0, 120),
        method: entry.method.slice(0, 40),
        acidity: Math.max(1, Math.min(5, Number(entry.acidity) || 3)),
        sweetness: Math.max(1, Math.min(5, Number(entry.sweetness) || 3)),
        body: Math.max(1, Math.min(5, Number(entry.body) || 3)),
        overall: Math.max(1, Math.min(5, Number(entry.overall) || 3)),
        notes: (entry.notes || '').trim().slice(0, 800),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members_private/${uid}/tasting_journals/${safeId}`);
  }
}

/**
 * Private saved cafes ("مفضلتي"):
 * - Loaded once after sign-in ordered by `createdAt desc`, capped at 200.
 * - Stored at `members_private/{uid}/saved_cafes/{cafeId}` with strictly 3 fields:
 *   `ownerUid`, `cafeId`, `createdAt` (serverTimestamp).
 */
export async function fetchSavedCafesInCloud(uid: string): Promise<SavedCafeEntry[]> {
  try {
    const q = query(
      collection(db, 'members_private', uid, 'saved_cafes'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        cafeId: String(d.cafeId || docSnap.id),
        ownerUid: String(d.ownerUid || uid),
        createdAt: toTimestampIso(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `members_private/${uid}/saved_cafes`
    );
  }
}

export async function saveCafeFavoriteInCloud(uid: string, cafeId: string): Promise<void> {
  const cleanCafeId = cafeId.trim();
  try {
    await setDoc(
      doc(db, 'members_private', uid, 'saved_cafes', cleanCafeId),
      buildSavedCafePayload(uid, cleanCafeId, serverTimestamp())
    );
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `members_private/${uid}/saved_cafes/${cleanCafeId}`
    );
  }
}

export async function removeCafeFavoriteInCloud(uid: string, cafeId: string): Promise<void> {
  const cleanCafeId = cafeId.trim();
  try {
    await deleteDoc(doc(db, 'members_private', uid, 'saved_cafes', cleanCafeId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `members_private/${uid}/saved_cafes/${cleanCafeId}`
    );
  }
}

// ============================================================================
// Cafe Team (`cafe_team/{cafeId}_{memberUid}`) — Strictly matching v9 rules
// ============================================================================

function mapCafeTeamDoc(docSnap: QueryDocumentSnapshot<DocumentData>): CafeTeamMember {
  const d = docSnap.data();
  return {
    id: docSnap.id,
    cafeId: String(d.cafeId || ''),
    cafeName: String(d.cafeName || ''),
    memberUid: String(d.memberUid || ''),
    memberName: typeof d.memberName === 'string' && d.memberName.trim() ? d.memberName : undefined,
    memberPhoto: typeof d.memberPhoto === 'string' && d.memberPhoto.trim() ? d.memberPhoto : undefined,
    role: normalizeCafeTeamRole(d.role),
    status: normalizeCafeTeamStatus(d.status),
    invitedByUid: String(d.invitedByUid || ''),
    createdAt: toTimestampIso(d.createdAt),
    updatedAt: toTimestampIso(d.updatedAt),
  };
}

/**
 * Query 1 (Public cafe page): cafeId == cafeId && status == 'active', limit 50 (no orderBy).
 */
export async function fetchActiveCafeTeamInCloud(cafeId: string): Promise<CafeTeamMember[]> {
  const cleanCafeId = cafeId.trim();
  try {
    const q = query(
      collection(db, 'cafe_team'),
      where('cafeId', '==', cleanCafeId),
      where('status', '==', 'active'),
      limit(50)
    );
    const snap = await getDocs(q);
    return sortCafeTeamMembers(snap.docs.map(mapCafeTeamDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_team?cafeId=${cleanCafeId}&status=active`);
  }
}

/**
 * Query 2 (Own profile — my invites & workplaces): memberUid == myUid (no orderBy).
 */
export async function fetchMemberCafeTeamInCloud(memberUid: string): Promise<CafeTeamMember[]> {
  const cleanUid = memberUid.trim();
  try {
    const q = query(
      collection(db, 'cafe_team'),
      where('memberUid', '==', cleanUid)
    );
    const snap = await getDocs(q);
    return sortCafeTeamMembers(snap.docs.map(mapCafeTeamDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_team?memberUid=${cleanUid}`);
  }
}

/**
 * Query 3 (Cafe leader — invites I sent for this cafe): cafeId == cafeId && invitedByUid == myUid.
 */
export async function fetchCafeSentTeamInvitesInCloud(
  cafeId: string,
  invitedByUid: string
): Promise<CafeTeamMember[]> {
  const cleanCafeId = cafeId.trim();
  const cleanUid = invitedByUid.trim();
  try {
    const q = query(
      collection(db, 'cafe_team'),
      where('cafeId', '==', cleanCafeId),
      where('invitedByUid', '==', cleanUid)
    );
    const snap = await getDocs(q);
    return sortCafeTeamMembers(snap.docs.map(mapCafeTeamDoc));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `cafe_team?cafeId=${cleanCafeId}&invitedByUid=${cleanUid}`
    );
  }
}

/**
 * Query 4 (Another member's profile): memberUid == targetUid && status == 'active' (no orderBy).
 */
export async function fetchMemberActiveCafeTeamInCloud(memberUid: string): Promise<CafeTeamMember[]> {
  const cleanUid = memberUid.trim();
  try {
    const q = query(
      collection(db, 'cafe_team'),
      where('memberUid', '==', cleanUid),
      where('status', '==', 'active')
    );
    const snap = await getDocs(q);
    return sortCafeTeamMembers(snap.docs.map(mapCafeTeamDoc));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_team?memberUid=${cleanUid}&status=active`);
  }
}

export async function inviteCafeTeamMemberInCloud(params: {
  cafeId: string;
  cafeName: string;
  memberUid: string;
  role: CafeTeamRole;
  invitedByUid: string;
}): Promise<string> {
  const teamId = buildCafeTeamDocId(params.cafeId, params.memberUid);
  const payload = buildCafeTeamInvitePayload({
    ...params,
    timestamp: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'cafe_team', teamId), payload);
    return teamId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_team/${teamId}`);
  }
}

export async function acceptCafeTeamInviteInCloud(params: {
  teamId: string;
  memberName: string;
  memberPhoto?: string | null;
}): Promise<void> {
  const cleanId = params.teamId.trim();
  const patch = buildCafeTeamAcceptPatch({
    memberName: params.memberName,
    memberPhoto: params.memberPhoto,
    timestamp: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'cafe_team', cleanId), { ...patch });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_team/${cleanId}`);
  }
}

export async function declineCafeTeamInviteInCloud(teamId: string): Promise<void> {
  const cleanId = teamId.trim();
  const patch = buildCafeTeamDeclinePatch(serverTimestamp());
  try {
    await updateDoc(doc(db, 'cafe_team', cleanId), { ...patch });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_team/${cleanId}`);
  }
}

export async function updateCafeTeamRoleInCloud(
  teamId: string,
  role: CafeTeamRole
): Promise<void> {
  const cleanId = teamId.trim();
  const patch = buildCafeTeamRolePatch(role, serverTimestamp());
  try {
    await updateDoc(doc(db, 'cafe_team', cleanId), { ...patch });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_team/${cleanId}`);
  }
}

export async function deleteCafeTeamMemberInCloud(teamId: string): Promise<void> {
  const cleanId = teamId.trim();
  try {
    await deleteDoc(doc(db, 'cafe_team', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_team/${cleanId}`);
  }
}

/**
 * Syncs updated member fullName and photo across all active `cafe_team` memberships
 * owned by `memberUid`. Must be called AFTER `updateMemberProfileInCloud` so
 * `members_public/{uid}` already reflects the new identity when rules verify `teamIdentityMatches`.
 */
export async function syncMemberProfileToActiveCafeTeamsInCloud(params: {
  memberUid: string;
  memberName: string;
  memberPhoto?: string | null;
}): Promise<void> {
  const records = await fetchMemberCafeTeamInCloud(params.memberUid);
  const activeRecords = records.filter((r) => r.status === 'active');
  if (activeRecords.length === 0) return;

  await Promise.all(
    activeRecords.map((rec) =>
      acceptCafeTeamInviteInCloud({
        teamId: rec.id,
        memberName: params.memberName,
        memberPhoto: params.memberPhoto,
      }).catch((err) => {
        console.warn(`Failed syncing cafe_team identity for ${rec.id}:`, err);
      })
    )
  );
}

// ============================================================================
// Cafe Features, Smoking, Hours (separate updateDoc per firestore.rules v10)
// & Cafe Menu (`cafe_menus/{cafeId}`)
// ============================================================================

export async function updateCafeFeaturesInCloud(
  cafeId: string,
  payload: {
    features: CafeFeatureCode[];
    smoking?: CafeSmokingPolicy | null;
    hours?: CafeHours | null;
  }
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const cleanFeatures = sanitizeCafeFeatures(payload.features);
  const cleanSmoking = sanitizeCafeSmoking(payload.smoking);
  const cleanHours = sanitizeCafeHours(payload.hours);

  const update: Record<string, unknown> = {
    features: cleanFeatures.length > 0 ? cleanFeatures : deleteField(),
    smoking: cleanSmoking ? cleanSmoking : deleteField(),
    hours: cleanHours ? cleanHours : deleteField(),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'cafes', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafes/${safeId}`);
  }
}

/**
 * Loads `cafe_menus/{cafeId}` in a single getDoc read.
 * Returns `null` ONLY when the document does not exist yet.
 * Throws via `handleFirestoreError` on any read/network/permission error (never returns null on error).
 */
export async function fetchCafeMenuInCloud(cafeId: string): Promise<CafeMenu | null> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDoc(doc(db, 'cafe_menus', safeId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const updatedAtMs = parseFirestoreTimestampMs(raw.updatedAt);
    const updatedAtIso = toBaghdadTimestampIso(raw.updatedAt);
    return sanitizeCafeMenuForRead(raw, safeId, updatedAtIso, updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cafe_menus/${safeId}`);
  }
}

/**
 * Saves the full `cafe_menus/{cafeId}` document via runTransaction (full set without merge).
 * Checks remote `updatedAt` against `expectedUpdatedAtMs` to detect edits from another device
 * and throws `CAFE_MENU_CONFLICT` unless `forceOverwrite === true`.
 */
export async function saveCafeMenuInCloud(params: {
  cafeId: string;
  sections: CafeMenuSection[];
  items: CafeMenuItem[];
  updatedByUid: string;
  expectedUpdatedAtMs: number | null;
  forceOverwrite?: boolean;
}): Promise<CafeMenu> {
  const safeId = sanitizeId(params.cafeId);
  const menuRef = doc(db, 'cafe_menus', safeId);

  try {
    await runTransaction(db, async (tx) => {
      const remoteSnap = await tx.get(menuRef);
      const remoteData = remoteSnap.exists() ? (remoteSnap.data() as Record<string, unknown>) : null;
      const remoteMs = remoteData ? parseFirestoreTimestampMs(remoteData.updatedAt) : null;
      const remoteUpdatedByUid =
        remoteData && typeof remoteData.updatedByUid === 'string'
          ? remoteData.updatedByUid.trim()
          : undefined;

      if (
        !params.forceOverwrite &&
        hasCafeMenuConflict(params.expectedUpdatedAtMs, remoteMs, {
          remoteUpdatedByUid,
          currentUid: params.updatedByUid.trim(),
        })
      ) {
        throw new Error(CAFE_MENU_CONFLICT_ERROR_CODE);
      }

      const payload = buildCafeMenuWritePayload({
        cafeId: safeId,
        sections: params.sections,
        items: params.items,
        updatedByUid: params.updatedByUid,
        timestamp: serverTimestamp(),
      });

      tx.set(menuRef, payload);
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes(CAFE_MENU_CONFLICT_ERROR_CODE)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `cafe_menus/${safeId}`);
  }

  // Transaction succeeded! If post-save re-read fails, still treat save as successful
  // and mark updatedAtMs = CAFE_MENU_RESYNC_OWN_SENTINEL so the next save reads server updatedAt cleanly.
  try {
    const refreshed = await fetchCafeMenuInCloud(safeId);
    if (refreshed) return refreshed;
  } catch (reReadErr) {
    console.warn('Post-save cafe menu re-read failed (save already succeeded):', reReadErr);
  }

  return {
    cafeId: safeId,
    sections: params.sections,
    items: params.items,
    updatedByUid: params.updatedByUid,
    updatedAt: new Date().toISOString(),
    updatedAtMs: CAFE_MENU_RESYNC_OWN_SENTINEL,
  };
}

// Events, Contests, Lessons
export async function createEventInCloud(event: EventItem): Promise<void> {
  const safeId = sanitizeId(event.id);
  const startTime = (event.startTime || '').trim();
  const endTime = (event.endTime || '').trim();
  const displayTime =
    (event.time || '').trim() ||
    (startTime && endTime ? `${startTime} – ${endTime}` : startTime || '');
  const payload: Record<string, unknown> = {
    title: event.title.trim().slice(0, 160),
    date: event.date.slice(0, 10),
    time: displayTime.slice(0, 40),
    governorate: event.governorate.slice(0, 40),
    location: event.location.trim().slice(0, 200),
    description: (event.description || '').trim().slice(0, 1200),
    status: event.status === 'draft' ? 'draft' : 'published',
    createdAt: serverTimestamp(),
  };
  if (startTime) payload.startTime = startTime.slice(0, 5);
  if (endTime) payload.endTime = endTime.slice(0, 5);
  if (typeof event.lat === 'number' && Number.isFinite(event.lat)) payload.lat = event.lat;
  if (typeof event.lng === 'number' && Number.isFinite(event.lng)) payload.lng = event.lng;
  if (typeof event.priceIQD === 'number' && Number.isFinite(event.priceIQD) && event.priceIQD >= 0) {
    payload.priceIQD = Math.round(event.priceIQD);
  }
  if (typeof event.capacity === 'number' && Number.isFinite(event.capacity) && event.capacity > 0) {
    payload.capacity = Math.round(event.capacity);
  }
  if (event.registrationUrl?.trim()) payload.registrationUrl = event.registrationUrl.trim().slice(0, 500);
  if (event.photo?.trim()) payload.photo = event.photo.trim().slice(0, 500);
  if (event.photoThumb?.trim()) payload.photoThumb = event.photoThumb.trim().slice(0, 500);

  try {
    await setDoc(doc(db, 'events', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${safeId}`);
  }
}

export async function setEventRsvpInCloud(eventId: string, uid: string, attending: boolean): Promise<void> {
  const safeEventId = sanitizeId(eventId);
  const rsvpId = `${safeEventId}_${uid}`;
  const rsvpRef = doc(db, 'event_rsvps', rsvpId);
  const eventRef = doc(db, 'events', safeEventId);
  try {
    // Strictly atomic batch: keeps attendeesCount in sync with event_rsvps under v7 rules.
    const batch = writeBatch(db);
    if (attending) {
      batch.set(rsvpRef, {
        eventId: safeEventId,
        userUid: uid,
        createdAt: serverTimestamp(),
      });
      batch.update(eventRef, { attendeesCount: increment(1) });
    } else {
      batch.delete(rsvpRef);
      batch.update(eventRef, { attendeesCount: increment(-1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, attending ? OperationType.CREATE : OperationType.DELETE, `event_rsvps/${rsvpId}`);
  }
}

export async function createContestInCloud(contest: Contest): Promise<void> {
  const safeId = sanitizeId(contest.id);
  const payload: Record<string, unknown> = {
    title: contest.title.trim().slice(0, 160),
    category: contest.category,
    prize: (contest.prize || '').trim().slice(0, 200),
    deadline: contest.deadline.slice(0, 10),
    description: (contest.description || '').trim().slice(0, 1200),
    active: contest.active !== false,
    status: contest.status === 'draft' ? 'draft' : 'published',
    createdAt: serverTimestamp(),
  };
  if (contest.startDate?.trim()) payload.startDate = contest.startDate.trim().slice(0, 10);
  if (contest.rules?.trim()) payload.rules = contest.rules.trim().slice(0, 2000);
  if (contest.bannerImage?.trim()) payload.bannerImage = contest.bannerImage.trim().slice(0, 500);
  if (contest.bannerThumb?.trim()) payload.bannerThumb = contest.bannerThumb.trim().slice(0, 500);

  try {
    await setDoc(doc(db, 'contests', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contests/${safeId}`);
  }
}

export async function createContestEntryInCloud(
  contestId: string,
  entryId: string,
  uid: string,
  title: string,
  note: string,
  photo?: string
): Promise<void> {
  const safeId = sanitizeId(entryId);
  try {
    await setDoc(doc(db, 'contest_entries', safeId), {
      contestId: sanitizeId(contestId),
      memberUid: uid,
      title: title.trim().slice(0, 140),
      note: (note || '').trim().slice(0, 500),
      photo: photo ? photo.slice(0, 210000) : '',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contest_entries/${safeId}`);
  }
}

export async function setContestVoteInCloud(
  contestId: string,
  entryId: string,
  uid: string,
  shouldVote: boolean
): Promise<void> {
  const safeContestId = sanitizeId(contestId);
  const safeEntryId = sanitizeId(entryId);
  const voteId = `${safeContestId}_${safeEntryId}_${uid}`;
  const voteRef = doc(db, 'contest_votes', voteId);
  const entryRef = doc(db, 'contest_entries', safeEntryId);
  try {
    // Strictly atomic batch: keeps votesCount in sync with contest_votes under v7 rules.
    const batch = writeBatch(db);
    if (shouldVote) {
      batch.set(voteRef, {
        contestId: safeContestId,
        entryId: safeEntryId,
        voterUid: uid,
        createdAt: serverTimestamp(),
      });
      batch.update(entryRef, { votesCount: increment(1) });
    } else {
      batch.delete(voteRef);
      batch.update(entryRef, { votesCount: increment(-1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, shouldVote ? OperationType.CREATE : OperationType.DELETE, `contest_votes/${voteId}`);
  }
}

export async function createLessonInCloud(lesson: Lesson): Promise<void> {
  const safeId = sanitizeId(lesson.id);
  const payload: Record<string, unknown> = {
    title: lesson.title.trim().slice(0, 160),
    level: lesson.level,
    durationMin: Math.max(1, Math.min(180, Number(lesson.durationMin) || 5)),
    instructor: (lesson.instructor || '').trim().slice(0, 100),
    summary: (lesson.summary || '').trim().slice(0, 400),
    body: (lesson.body || []).map((line) => String(line).trim()).filter(Boolean).slice(0, 60),
    status: lesson.status === 'draft' ? 'draft' : 'published',
    createdAt: serverTimestamp(),
  };
  if (lesson.photo?.trim()) payload.photo = lesson.photo.trim().slice(0, 500);
  if (lesson.photoThumb?.trim()) payload.photoThumb = lesson.photoThumb.trim().slice(0, 500);
  if (lesson.videoUrl?.trim()) payload.videoUrl = lesson.videoUrl.trim().slice(0, 500);

  try {
    await setDoc(doc(db, 'lessons', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `lessons/${safeId}`);
  }
}

// Premium, Reports, Notifications, App Config
export async function createPremiumRequestInCloud(uid: string, req: PremiumPaymentRequest): Promise<void> {
  const safeId = sanitizeId(req.id);
  try {
    await setDoc(doc(db, 'premium_requests', safeId), {
      memberUid: uid,
      paymentMethod: req.paymentMethod.slice(0, 60),
      reference: req.referenceCode.trim().slice(0, 120),
      governorate: req.governorate.slice(0, 40),
      amountIQD: Math.max(1000, Math.min(10000000, Number(req.amountIQD) || 25000)),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `premium_requests/${safeId}`);
  }
}

export async function adminSetPremiumRequestStatusInCloud(
  reqId: string,
  status: PremiumPaymentRequest['status']
): Promise<void> {
  const safeId = sanitizeId(reqId);
  try {
    await updateDoc(doc(db, 'premium_requests', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `premium_requests/${safeId}`);
  }
}

export async function createReportInCloud(uid: string, report: ReportItem): Promise<void> {
  const safeId = sanitizeId(report.id);
  try {
    await setDoc(doc(db, 'reports', safeId), {
      reporterUid: uid,
      targetType: report.targetType,
      targetId: sanitizeId(report.targetId),
      targetLabel: (report.targetLabel || '').slice(0, 160),
      reason: report.reason.trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${safeId}`);
  }
}

export async function adminSetReportStatusInCloud(
  reportId: string,
  status: ReportItem['status']
): Promise<void> {
  const safeId = sanitizeId(reportId);
  try {
    await updateDoc(doc(db, 'reports', safeId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${safeId}`);
  }
}

export async function createNotificationInCloud(
  senderUid: string,
  notification: NotificationItem
): Promise<void> {
  const safeId = sanitizeId(notification.id);
  try {
    await setDoc(doc(db, 'notifications', safeId), {
      recipientUid: sanitizeId(notification.recipientId),
      senderUid,
      type: notification.type,
      title: notification.title.trim().slice(0, 140),
      body: notification.body.trim().slice(0, 400),
      read: false,
      targetRouteName: notification.targetScreen?.name ? notification.targetScreen.name.slice(0, 40) : '',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${safeId}`);
  }
}

export async function markNotificationsReadInCloud(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    notificationIds.slice(0, 100).forEach((id) => {
      batch.update(doc(db, 'notifications', sanitizeId(id)), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications/batch');
  }
}

export async function saveAppConfigInCloud(config: AppConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'app_config', 'main'), {
      baristaOfTheWeekId: (config.baristaOfTheWeekId || '').slice(0, 128),
      baristaOfTheWeekNote: (config.baristaOfTheWeekNote || '').slice(0, 300),
      paymentEnabled: Boolean(config.paymentEnabled),
      paymentAccountLabel: (config.paymentAccountLabel || '').slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'app_config/main');
  }
}

export async function updateBaristaOfTheWeekInCloud(memberId: string, note: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'app_config', 'main'), {
      baristaOfTheWeekId: memberId.slice(0, 128),
      baristaOfTheWeekNote: note.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'app_config/main');
  }
}

// ============================================================================
// Admin Full Edit / Delete & Delegated Staff Management
// ============================================================================

export async function adminUpdateCafeInCloud(cafeId: string, patch: Partial<Cafe>): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    const update: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) update.name = patch.name.trim().slice(0, 120);
    if (patch.governorate !== undefined) update.governorate = patch.governorate.slice(0, 40);
    if (patch.neighborhood !== undefined) update.neighborhood = patch.neighborhood.trim().slice(0, 120);
    if (patch.about !== undefined) update.about = patch.about.trim().slice(0, 1000);
    if (patch.specialty !== undefined) update.specialty = patch.specialty.trim().slice(0, 160);
    if ('cafeType' in patch) {
      update.cafeType = patch.cafeType ? patch.cafeType : deleteField();
    }
    if ('publicPhone' in patch) {
      const clean = (patch.publicPhone || '').trim().slice(0, 30);
      update.publicPhone = clean ? clean : deleteField();
    }
    if ('parentCafeId' in patch) {
      const clean = (patch.parentCafeId || '').trim();
      update.parentCafeId = clean && clean !== safeId ? sanitizeId(clean) : deleteField();
    }
    if (patch.instagram !== undefined) update.instagram = patch.instagram.trim().slice(0, 120);
    if ('photo' in patch) {
      const p = (patch.photo || '').trim();
      update.photo = p ? p.slice(0, 210000) : deleteField();
      if (!p) update.photoThumb = deleteField();
    }
    if ('photoThumb' in patch && update.photoThumb !== deleteField()) {
      const pt = (patch.photoThumb || '').trim();
      update.photoThumb = pt ? pt.slice(0, 2048) : deleteField();
    }
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.plan === 'free' || patch.plan === 'premium') {
      update.plan = patch.plan;
    }
    if (isValidIraqCoords(patch.lat, patch.lng)) {
      update.lat = Number(patch.lat);
      update.lng = Number(patch.lng);
    }
    if ('features' in patch) {
      const cleanF = sanitizeCafeFeatures(patch.features);
      update.features = cleanF.length > 0 ? cleanF : deleteField();
    }
    if ('smoking' in patch) {
      const cleanS = sanitizeCafeSmoking(patch.smoking);
      update.smoking = cleanS ? cleanS : deleteField();
    }
    if ('hours' in patch) {
      const cleanH = sanitizeCafeHours(patch.hours);
      update.hours = cleanH ? cleanH : deleteField();
    }
    await updateDoc(doc(db, 'cafes', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafes/${safeId}`);
  }
}

export async function proposeCafeLocationInCloud(
  cafeId: string,
  lat: number,
  lng: number,
  proposedAtIso: string
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    await updateDoc(doc(db, 'cafes', safeId), {
      proposedLat: Number(lat),
      proposedLng: Number(lng),
      proposedLocationAt: proposedAtIso.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafes/${safeId}`);
  }
}

export async function resolveCafeLocationProposalInCloud(
  cafeId: string,
  approve: boolean,
  proposedLat?: number,
  proposedLng?: number
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    const update: Record<string, unknown> = {
      proposedLat: deleteField(),
      proposedLng: deleteField(),
      proposedLocationAt: deleteField(),
      updatedAt: serverTimestamp(),
    };
    if (approve && isValidIraqCoords(proposedLat, proposedLng)) {
      update.lat = Number(proposedLat);
      update.lng = Number(proposedLng);
    }
    await updateDoc(doc(db, 'cafes', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafes/${safeId}`);
  }
}

export async function adminDeleteCafeInCloud(cafeId: string): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    await deleteDoc(doc(db, 'cafes', safeId));
    await deleteDoc(doc(db, 'cafes_private', safeId)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafes/${safeId}`);
  }
}

export async function adminDeleteSupplierInCloud(supplierId: string): Promise<void> {
  const safeId = sanitizeId(supplierId);
  try {
    await deleteDoc(doc(db, 'suppliers', safeId));
    await deleteDoc(doc(db, 'suppliers_private', safeId)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suppliers/${safeId}`);
  }
}

export async function deleteRoasteryInCloud(roasteryId: string): Promise<void> {
  const safeId = sanitizeId(roasteryId);
  try {
    await deleteDoc(doc(db, 'roasteries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `roasteries/${safeId}`);
  }
}

export async function deleteCropInCloud(cropId: string, isDraft = false): Promise<void> {
  const safeId = sanitizeId(cropId);
  const col = isDraft ? 'crop_drafts' : 'crops';
  try {
    await deleteDoc(doc(db, col, safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${col}/${safeId}`);
  }
}

export async function deleteMarketListingInCloud(listingId: string): Promise<void> {
  const safeId = sanitizeId(listingId);
  try {
    await deleteDoc(doc(db, 'market_listings', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `market_listings/${safeId}`);
  }
}

export async function updateEventInCloud(eventId: string, patch: Partial<EventItem>): Promise<void> {
  const safeId = sanitizeId(eventId);
  try {
    const update: Record<string, unknown> = {};
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 160);
    if (patch.date !== undefined) update.date = patch.date.slice(0, 10);
    if (patch.time !== undefined) update.time = patch.time.trim().slice(0, 40);
    if ('startTime' in patch) {
      update.startTime = patch.startTime?.trim() ? patch.startTime.trim().slice(0, 5) : deleteField();
    }
    if ('endTime' in patch) {
      update.endTime = patch.endTime?.trim() ? patch.endTime.trim().slice(0, 5) : deleteField();
    }
    if (patch.governorate !== undefined) update.governorate = patch.governorate.slice(0, 40);
    if (patch.location !== undefined) update.location = patch.location.trim().slice(0, 200);
    if ('lat' in patch) {
      update.lat = typeof patch.lat === 'number' && Number.isFinite(patch.lat) ? patch.lat : deleteField();
    }
    if ('lng' in patch) {
      update.lng = typeof patch.lng === 'number' && Number.isFinite(patch.lng) ? patch.lng : deleteField();
    }
    if ('priceIQD' in patch) {
      update.priceIQD =
        typeof patch.priceIQD === 'number' && Number.isFinite(patch.priceIQD) && patch.priceIQD >= 0
          ? Math.round(patch.priceIQD)
          : deleteField();
    }
    if ('capacity' in patch) {
      update.capacity =
        typeof patch.capacity === 'number' && Number.isFinite(patch.capacity) && patch.capacity > 0
          ? Math.round(patch.capacity)
          : deleteField();
    }
    if ('registrationUrl' in patch) {
      update.registrationUrl = patch.registrationUrl?.trim()
        ? patch.registrationUrl.trim().slice(0, 500)
        : deleteField();
    }
    if ('photo' in patch) {
      update.photo = patch.photo?.trim() ? patch.photo.trim().slice(0, 500) : deleteField();
    }
    if ('photoThumb' in patch) {
      update.photoThumb = patch.photoThumb?.trim() ? patch.photoThumb.trim().slice(0, 500) : deleteField();
    }
    if (patch.description !== undefined) update.description = patch.description.trim().slice(0, 1200);
    if (patch.status !== undefined) update.status = patch.status === 'draft' ? 'draft' : 'published';
    await updateDoc(doc(db, 'events', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${safeId}`);
  }
}

export async function deleteEventInCloud(eventId: string): Promise<void> {
  const safeId = sanitizeId(eventId);
  try {
    await deleteDoc(doc(db, 'events', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${safeId}`);
  }
}

export async function updateContestInCloud(contestId: string, patch: Partial<Contest>): Promise<void> {
  const safeId = sanitizeId(contestId);
  try {
    const update: Record<string, unknown> = {};
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 160);
    if (patch.category !== undefined) update.category = patch.category;
    if (patch.prize !== undefined) update.prize = patch.prize.trim().slice(0, 200);
    if ('startDate' in patch) {
      update.startDate = patch.startDate?.trim() ? patch.startDate.trim().slice(0, 10) : deleteField();
    }
    if (patch.deadline !== undefined) update.deadline = patch.deadline.slice(0, 10);
    if (patch.description !== undefined) update.description = patch.description.trim().slice(0, 1200);
    if ('rules' in patch) {
      update.rules = patch.rules?.trim() ? patch.rules.trim().slice(0, 2000) : deleteField();
    }
    if ('bannerImage' in patch) {
      update.bannerImage = patch.bannerImage?.trim() ? patch.bannerImage.trim().slice(0, 500) : deleteField();
    }
    if ('bannerThumb' in patch) {
      update.bannerThumb = patch.bannerThumb?.trim() ? patch.bannerThumb.trim().slice(0, 500) : deleteField();
    }
    if (patch.active !== undefined) update.active = Boolean(patch.active);
    if (patch.status !== undefined) update.status = patch.status === 'draft' ? 'draft' : 'published';
    await updateDoc(doc(db, 'contests', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contests/${safeId}`);
  }
}

export async function deleteContestInCloud(contestId: string): Promise<void> {
  const safeId = sanitizeId(contestId);
  try {
    await deleteDoc(doc(db, 'contests', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contests/${safeId}`);
  }
}

export async function updateLessonInCloud(lessonId: string, patch: Partial<Lesson>): Promise<void> {
  const safeId = sanitizeId(lessonId);
  try {
    const update: Record<string, unknown> = {};
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 160);
    if (patch.level !== undefined) update.level = patch.level;
    if (patch.durationMin !== undefined) {
      update.durationMin = Math.max(1, Math.min(180, Number(patch.durationMin) || 5));
    }
    if (patch.instructor !== undefined) update.instructor = patch.instructor.trim().slice(0, 100);
    if (patch.summary !== undefined) update.summary = patch.summary.trim().slice(0, 400);
    if (patch.body !== undefined) {
      update.body = patch.body.map((line) => String(line).trim()).filter(Boolean).slice(0, 60);
    }
    if ('photo' in patch) {
      update.photo = patch.photo?.trim() ? patch.photo.trim().slice(0, 500) : deleteField();
    }
    if ('photoThumb' in patch) {
      update.photoThumb = patch.photoThumb?.trim() ? patch.photoThumb.trim().slice(0, 500) : deleteField();
    }
    if ('videoUrl' in patch) {
      update.videoUrl = patch.videoUrl?.trim() ? patch.videoUrl.trim().slice(0, 500) : deleteField();
    }
    if (patch.status !== undefined) update.status = patch.status === 'draft' ? 'draft' : 'published';
    await updateDoc(doc(db, 'lessons', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lessons/${safeId}`);
  }
}

export async function deleteLessonInCloud(lessonId: string): Promise<void> {
  const safeId = sanitizeId(lessonId);
  try {
    await deleteDoc(doc(db, 'lessons', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lessons/${safeId}`);
  }
}

export async function updatePostInCloud(postId: string, content: string): Promise<void> {
  const safeId = sanitizeId(postId);
  try {
    await updateDoc(doc(db, 'posts', safeId), {
      content: content.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${safeId}`);
  }
}

export async function updateJobInCloud(jobId: string, patch: Partial<JobPosting>): Promise<void> {
  const safeId = sanitizeId(jobId);
  try {
    const update: Record<string, unknown> = {};
    if (patch.type !== undefined) update.type = patch.type;
    if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 140);
    if (patch.placeName !== undefined) update.placeName = patch.placeName.trim().slice(0, 120);
    if (patch.governorate !== undefined) update.governorate = patch.governorate.slice(0, 40);
    if (patch.salaryText !== undefined) update.salaryText = patch.salaryText.trim().slice(0, 100);
    if (patch.shiftDate !== undefined) update.shiftDate = patch.shiftDate.trim().slice(0, 30);
    if (patch.description !== undefined) update.description = patch.description.trim().slice(0, 1500);
    if (patch.contact !== undefined) update.contact = patch.contact.trim().slice(0, 140);
    if (patch.status !== undefined) update.status = patch.status === 'draft' ? 'draft' : 'published';
    await updateDoc(doc(db, 'jobs', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `jobs/${safeId}`);
  }
}

export async function deleteJobInCloud(jobId: string): Promise<void> {
  const safeId = sanitizeId(jobId);
  try {
    await deleteDoc(doc(db, 'jobs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `jobs/${safeId}`);
  }
}

export async function adminDeleteMemberInCloud(memberUid: string): Promise<void> {
  const safeId = sanitizeId(memberUid);
  try {
    await deleteDoc(doc(db, 'members_public', safeId));
    await deleteDoc(doc(db, 'members_private', safeId)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members_public/${safeId}`);
  }
}

export async function upsertAdminStaffInCloud(input: {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  grantedByUid: string;
}): Promise<void> {
  const safeId = sanitizeId(input.uid);
  const docRef = doc(db, 'admins', safeId);
  const cleanPerms = input.permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p));
  try {
    const existingSnap = await getDoc(docRef);
    const payload = {
      uid: safeId,
      email: input.email.trim().slice(0, 160),
      displayName: input.displayName.trim().slice(0, 100),
      role: input.role,
      permissions: input.role === 'super_admin' ? [...ALL_ADMIN_PERMISSIONS] : cleanPerms,
      grantedByUid: sanitizeId(input.grantedByUid),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        grantedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${safeId}`);
  }
}

export async function removeAdminStaffInCloud(targetUid: string): Promise<void> {
  const safeId = sanitizeId(targetUid);
  try {
    await deleteDoc(doc(db, 'admins', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${safeId}`);
  }
}

// ============================================================================
// Scoped Live Listeners (Notifications & Community ONLY — NO public onSnapshot)
// ============================================================================

/**
 * Rule ج.5 / Phase 7: Lightweight live listener strictly for newest notifications.
 */
export function subscribeNotificationsLive(
  uid: string,
  adminProfile: AdminAccessProfile,
  onNotifications: (notifications: NotificationItem[]) => void,
  onError?: (err: Error, col: string) => void
): Unsubscribe {
  const canAnyAdmin = canAccessAdminPanel(adminProfile);
  return onSnapshot(
    canAnyAdmin
      ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30))
      : query(
          collection(db, 'notifications'),
          where('recipientUid', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(30)
        ),
    (snap) => {
      const items = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const targetName = d.targetRouteName ? String(d.targetRouteName) : undefined;
          return {
            id: docSnap.id,
            recipientId: String(d.recipientUid || ''),
            type: (d.type || 'system') as NotificationItem['type'],
            title: String(d.title || ''),
            body: String(d.body || ''),
            read: Boolean(d.read),
            targetScreen: targetName ? ({ name: targetName } as ScreenRoute) : undefined,
            createdAt: toTimestampIso(d.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onNotifications(items);
    },
    (err) => onError?.(err, 'notifications')
  );
}

const COMMUNITY_POSTS_LIVE_LIMIT = 25;
const COMMUNITY_QUESTIONS_LIVE_LIMIT = 50;

/**
 * Rule ج.5 / Phase 7: Live listener strictly scoped to the Community screen while mounted.
 * - Posts and questions ordered by `createdAt desc`
 * - Comments, likes, and answers scoped ONLY to displayed IDs via `in` chunks of 30
 * - Genuinely deleted items reported via `docChanges()` without misclassifying top-N evictions
 */
export function subscribeCommunityLive(
  callbacks: {
    onPosts: (posts: CommunityPost[], deletedIds?: string[]) => void;
    onQuestions: (questions: ExpertQuestion[], deletedIds?: string[]) => void;
    onError?: (err: Error, col: string) => void;
  }
): Unsubscribe {
  const rootUnsubs: Unsubscribe[] = [];
  let postInteractionUnsubs: Unsubscribe[] = [];
  let questionAnswerUnsubs: Unsubscribe[] = [];
  let disposed = false;

  const safeUnsubList = (list: Unsubscribe[]) => {
    list.forEach((u) => {
      try {
        u();
      } catch {
        // ignore unsubscribe cleanup errors
      }
    });
  };

  const onErr = (col: string) => (err: Error) => {
    callbacks.onError?.(err, col);
  };

  let postsBase: Omit<CommunityPost, 'likes' | 'comments'>[] = [];
  let activePostIdsKey = '';
  const commentsByChunk = new Map<number, Map<string, PostComment[]>>();
  const likesByChunk = new Map<number, Map<string, string[]>>();
  let commentsByPost = new Map<string, PostComment[]>();
  let likesByPost = new Map<string, string[]>();
  let postsReady = false;

  const rebuildPostInteractions = () => {
    const mergedComments = new Map<string, PostComment[]>();
    commentsByChunk.forEach((chunkMap) => {
      chunkMap.forEach((arr, postId) => {
        const list = mergedComments.get(postId) || [];
        list.push(...arr);
        mergedComments.set(postId, list);
      });
    });
    const mergedLikes = new Map<string, string[]>();
    likesByChunk.forEach((chunkMap) => {
      chunkMap.forEach((uids, postId) => {
        const list = mergedLikes.get(postId) || [];
        for (const u of uids) {
          if (!list.includes(u)) list.push(u);
        }
        mergedLikes.set(postId, list);
      });
    });
    commentsByPost = mergedComments;
    likesByPost = mergedLikes;
  };

  const emitPosts = (deletedIds: string[] = []) => {
    if (!postsReady || disposed) return;
    callbacks.onPosts(
      postsBase
        .map((p) => ({
          ...p,
          likes: likesByPost.get(p.id) || [],
          comments: (commentsByPost.get(p.id) || [])
            .slice()
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      deletedIds
    );
  };

  const syncPostInteractionListeners = (postIds: string[]) => {
    const nextKey = postIds.slice().sort().join(',');
    if (nextKey === activePostIdsKey) return;
    activePostIdsKey = nextKey;

    safeUnsubList(postInteractionUnsubs);
    postInteractionUnsubs = [];
    commentsByChunk.clear();
    likesByChunk.clear();

    const chunks = chunkIds(postIds, 30);
    if (chunks.length === 0) {
      commentsByPost = new Map();
      likesByPost = new Map();
      return;
    }

    chunks.forEach((chunk, chunkIdx) => {
      const unsubComments = onSnapshot(
        query(collection(db, 'post_comments'), where('postId', 'in', chunk)),
        (snap) => {
          const chunkMap = new Map<string, PostComment[]>();
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data();
            const postId = String(d.postId || '');
            if (!postId) return;
            const arr = chunkMap.get(postId) || [];
            arr.push({
              id: docSnap.id,
              authorId: String(d.authorUid || ''),
              content: String(d.content || ''),
              createdAt: toTimestampIso(d.createdAt),
            });
            chunkMap.set(postId, arr);
          });
          commentsByChunk.set(chunkIdx, chunkMap);
          rebuildPostInteractions();
          emitPosts([]);
        },
        onErr('post_comments')
      );

      const unsubLikes = onSnapshot(
        query(collection(db, 'post_likes'), where('postId', 'in', chunk)),
        (snap) => {
          const chunkMap = new Map<string, string[]>();
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data();
            const postId = String(d.postId || '');
            const userUid = String(d.userUid || '');
            if (!postId || !userUid) return;
            const arr = chunkMap.get(postId) || [];
            if (!arr.includes(userUid)) arr.push(userUid);
            chunkMap.set(postId, arr);
          });
          likesByChunk.set(chunkIdx, chunkMap);
          rebuildPostInteractions();
          emitPosts([]);
        },
        onErr('post_likes')
      );

      postInteractionUnsubs.push(unsubComments, unsubLikes);
    });
  };

  let questionsBase: Omit<ExpertQuestion, 'answers'>[] = [];
  let activeQuestionIdsKey = '';
  const answersByChunk = new Map<number, Map<string, ExpertAnswer[]>>();
  let answersByQuestion = new Map<string, ExpertAnswer[]>();
  let questionsReady = false;

  const rebuildQuestionAnswers = () => {
    const merged = new Map<string, ExpertAnswer[]>();
    answersByChunk.forEach((chunkMap) => {
      chunkMap.forEach((arr, qId) => {
        const list = merged.get(qId) || [];
        list.push(...arr);
        merged.set(qId, list);
      });
    });
    answersByQuestion = merged;
  };

  const emitQuestions = (deletedIds: string[] = []) => {
    if (!questionsReady || disposed) return;
    callbacks.onQuestions(
      questionsBase
        .map((q) => ({
          ...q,
          answers: (answersByQuestion.get(q.id) || [])
            .slice()
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      deletedIds
    );
  };

  const syncQuestionAnswerListeners = (questionIds: string[]) => {
    const nextKey = questionIds.slice().sort().join(',');
    if (nextKey === activeQuestionIdsKey) return;
    activeQuestionIdsKey = nextKey;

    safeUnsubList(questionAnswerUnsubs);
    questionAnswerUnsubs = [];
    answersByChunk.clear();

    const chunks = chunkIds(questionIds, 30);
    if (chunks.length === 0) {
      answersByQuestion = new Map();
      return;
    }

    chunks.forEach((chunk, chunkIdx) => {
      const unsubAnswers = onSnapshot(
        query(collection(db, 'question_answers'), where('questionId', 'in', chunk)),
        (snap) => {
          const chunkMap = new Map<string, ExpertAnswer[]>();
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data();
            const qId = String(d.questionId || '');
            if (!qId) return;
            const arr = chunkMap.get(qId) || [];
            arr.push({
              id: docSnap.id,
              expertId: String(d.expertUid || ''),
              content: String(d.content || ''),
              createdAt: toTimestampIso(d.createdAt),
              updatedAt: d.updatedAt ? toTimestampIso(d.updatedAt) : undefined,
            });
            chunkMap.set(qId, arr);
          });
          answersByChunk.set(chunkIdx, chunkMap);
          rebuildQuestionAnswers();
          emitQuestions([]);
        },
        onErr('question_answers')
      );
      questionAnswerUnsubs.push(unsubAnswers);
    });
  };

  rootUnsubs.push(
    onSnapshot(
      query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(COMMUNITY_POSTS_LIVE_LIMIT)),
      (snap) => {
        postsReady = true;
        const currentDocsMeta = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          createdAtMs: parseFirestoreTimestampMs(docSnap.data().createdAt),
        }));
        const changesMeta = snap.docChanges().map((chg) => ({
          type: chg.type,
          id: chg.doc.id,
          createdAtMs: parseFirestoreTimestampMs(chg.doc.data().createdAt),
        }));
        const deletedPostIds = extractTrulyDeletedIds(
          changesMeta,
          currentDocsMeta,
          COMMUNITY_POSTS_LIVE_LIMIT
        );

        postsBase = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            authorId: String(d.authorUid || ''),
            content: String(d.content || ''),
            photo: d.photo ? String(d.photo) : undefined,
            createdAt: toTimestampIso(d.createdAt),
          };
        });
        syncPostInteractionListeners(postsBase.map((p) => p.id));
        emitPosts(deletedPostIds);
      },
      onErr('posts')
    ),
    onSnapshot(
      query(
        collection(db, 'questions'),
        orderBy('createdAt', 'desc'),
        limit(COMMUNITY_QUESTIONS_LIVE_LIMIT)
      ),
      (snap) => {
        questionsReady = true;
        const currentDocsMeta = snap.docs.map((docSnap) => ({
          id: docSnap.id,
          createdAtMs: parseFirestoreTimestampMs(docSnap.data().createdAt),
        }));
        const changesMeta = snap.docChanges().map((chg) => ({
          type: chg.type,
          id: chg.doc.id,
          createdAtMs: parseFirestoreTimestampMs(chg.doc.data().createdAt),
        }));
        const deletedQuestionIds = extractTrulyDeletedIds(
          changesMeta,
          currentDocsMeta,
          COMMUNITY_QUESTIONS_LIVE_LIMIT
        );

        questionsBase = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            authorId: String(d.authorUid || ''),
            title: String(d.title || ''),
            details: String(d.details || ''),
            bestAnswerId: d.bestAnswerId ? String(d.bestAnswerId) : undefined,
            createdAt: toTimestampIso(d.createdAt),
          };
        });
        syncQuestionAnswerListeners(questionsBase.map((q) => q.id));
        emitQuestions(deletedQuestionIds);
      },
      onErr('questions')
    )
  );

  return () => {
    disposed = true;
    safeUnsubList(postInteractionUnsubs);
    safeUnsubList(questionAnswerUnsubs);
    safeUnsubList(rootUnsubs);
    postInteractionUnsubs = [];
    questionAnswerUnsubs = [];
  };
}

/**
 * Rule ب.8 / Phase 7: Super Admin helper to replace legacy base64 data URLs with verified Vercel Blob URLs
 * in public collections ONLY (never touches ownership_claims or private proofs). Loads in full paginated batches.
 */
export { ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS, type LegacyImageMigrationCollection };

export async function listCollectionDocsForImageMigration(
  collectionName: LegacyImageMigrationCollection
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const filter = LEGACY_IMAGE_MIGRATION_LIST_FILTERS[collectionName];
  const docs = filter
    ? await fetchAllFilteredDocs(
        collectionName,
        where(filter.field, filter.op, filter.value),
        filter.op === '>' || filter.op === '>=' ? filter.field : undefined,
        200
      )
    : await fetchAllDocsById(collectionName, 200);
  return docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
}

export async function updateLegacyImageFieldInCloud(
  collectionName: LegacyImageMigrationCollection,
  docId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const safeId = sanitizeId(docId);
  try {
    await updateDoc(doc(db, collectionName, safeId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${safeId}`);
  }
}

// ============================================================================
// Cafe Quality & Shifts (`cafe_ops/{cafeId}`) — Rules v11, Zero Composite Indexes
// ============================================================================

function mapCafeOpsConfig(cafeId: string, d: Record<string, unknown>): CafeOpsConfig {
  const startedAtMs = parseFirestoreTimestampMs(d.startedAt);
  const trialEndsAtMs = parseFirestoreTimestampMs(d.trialEndsAt);
  const subscriptionEndsAtMs = d.subscriptionEndsAt
    ? parseFirestoreTimestampMs(d.subscriptionEndsAt)
    : undefined;
  const updatedAtMs = parseFirestoreTimestampMs(d.updatedAt);

  return {
    cafeId: typeof d.cafeId === 'string' && d.cafeId.trim() ? d.cafeId.trim() : cafeId,
    startedByUid: typeof d.startedByUid === 'string' ? d.startedByUid : '',
    startedAt: toBaghdadTimestampIso(d.startedAt),
    startedAtMs,
    trialEndsAt: toBaghdadTimestampIso(d.trialEndsAt),
    trialEndsAtMs,
    subscriptionEndsAt: d.subscriptionEndsAt ? toBaghdadTimestampIso(d.subscriptionEndsAt) : undefined,
    subscriptionEndsAtMs:
      subscriptionEndsAtMs && subscriptionEndsAtMs > 0 ? subscriptionEndsAtMs : undefined,
    updatedAt: toBaghdadTimestampIso(d.updatedAt),
    updatedAtMs,
  };
}

function mapCafeOpsLog(id: string, d: Record<string, unknown>): CafeOpsLog {
  const createdAtMs = parseFirestoreTimestampMs(d.createdAt);
  return {
    id,
    type: String(d.type || 'opening') as CafeOpsLogType,
    dayNumber: Number(d.dayNumber || 0),
    byUid: String(d.byUid || ''),
    byName: String(d.byName || ''),
    data: d.data && typeof d.data === 'object' ? (d.data as Record<string, unknown>) : {},
    note: typeof d.note === 'string' && d.note.trim() ? d.note : undefined,
    createdAt: toBaghdadTimestampIso(d.createdAt),
    createdAtMs,
  };
}

function mapCafeOpsShift(id: string, d: Record<string, unknown>): CafeOpsShift {
  return {
    id,
    memberUid: String(d.memberUid || ''),
    dayNumber: Number(d.dayNumber || 0),
    start: String(d.start || ''),
    end: String(d.end || ''),
    note: typeof d.note === 'string' && d.note.trim() ? d.note : undefined,
    createdByUid: String(d.createdByUid || ''),
    createdAt: toBaghdadTimestampIso(d.createdAt),
    updatedAt: toBaghdadTimestampIso(d.updatedAt),
  };
}

function mapCafeOpsAttendance(id: string, d: Record<string, unknown>): CafeOpsAttendance {
  const inAtMs = parseFirestoreTimestampMs(d.inAt);
  const outAtMs = d.outAt ? parseFirestoreTimestampMs(d.outAt) : undefined;
  return {
    id,
    memberUid: String(d.memberUid || ''),
    dayNumber: Number(d.dayNumber || 0),
    inAt: toBaghdadTimestampIso(d.inAt),
    inAtMs,
    outAt: d.outAt ? toBaghdadTimestampIso(d.outAt) : undefined,
    outAtMs: outAtMs && outAtMs > 0 ? outAtMs : undefined,
    correctedByUid: typeof d.correctedByUid === 'string' ? d.correctedByUid : undefined,
    correctedAt: d.correctedAt ? toBaghdadTimestampIso(d.correctedAt) : undefined,
  };
}

function mapCafeOpsStaffNote(id: string, d: Record<string, unknown>): CafeOpsStaffNote {
  return {
    id,
    memberUid: String(d.memberUid || ''),
    text: String(d.text || ''),
    byUid: String(d.byUid || ''),
    createdAt: toBaghdadTimestampIso(d.createdAt),
    createdAtMs: parseFirestoreTimestampMs(d.createdAt),
  };
}

/**
 * Single getDoc check of the user's own `cafe_team/{cafeId}_{uid}` membership doc.
 */
export async function fetchOwnCafeTeamEntryInCloud(
  cafeId: string,
  uid: string
): Promise<CafeTeamMember | null> {
  const docId = buildCafeTeamDocId(cafeId, uid);
  try {
    const snap = await getDoc(doc(db, 'cafe_team', docId));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      cafeId: String(d.cafeId || cafeId),
      cafeName: String(d.cafeName || ''),
      memberUid: String(d.memberUid || uid),
      memberName: String(d.memberName || ''),
      memberPhoto: typeof d.memberPhoto === 'string' ? d.memberPhoto : '',
      role: normalizeCafeTeamRole(d.role),
      status: normalizeCafeTeamStatus(d.status),
      invitedByUid: String(d.invitedByUid || ''),
      createdAt: toBaghdadTimestampIso(d.createdAt),
      updatedAt: toBaghdadTimestampIso(d.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cafe_team/${docId}`);
  }
}

export async function fetchCafeOpsConfigInCloud(cafeId: string): Promise<CafeOpsConfig | null> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDoc(doc(db, 'cafe_ops', safeId));
    if (!snap.exists()) return null;
    return mapCafeOpsConfig(safeId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `cafe_ops/${safeId}`);
  }
}

/**
 * Activates `cafe_ops/{cafeId}` once per cafe (free 91 days trial).
 */
export async function activateCafeOpsInCloud(
  cafeId: string,
  startedByUid: string
): Promise<CafeOpsConfig> {
  const safeId = sanitizeId(cafeId);
  const trialEndMs = Date.now() + OPS_TRIAL_DAYS * MS_PER_DAY;
  try {
    await setDoc(doc(db, 'cafe_ops', safeId), {
      cafeId: safeId,
      startedByUid: startedByUid.trim(),
      startedAt: serverTimestamp(),
      trialEndsAt: Timestamp.fromMillis(trialEndMs),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_ops/${safeId}`);
  }
  const fresh = await fetchCafeOpsConfigInCloud(safeId);
  if (fresh) return fresh;
  const nowMs = Date.now();
  return {
    cafeId: safeId,
    startedByUid: startedByUid.trim(),
    startedAt: new Date(nowMs).toISOString(),
    startedAtMs: nowMs,
    trialEndsAt: new Date(trialEndMs).toISOString(),
    trialEndsAtMs: trialEndMs,
    updatedAt: new Date(nowMs).toISOString(),
    updatedAtMs: nowMs,
  };
}

/**
 * Super Admin ONLY: lists activated `cafe_ops` configs (NEVER queries staff subcollections).
 */
export async function fetchAllCafeOpsConfigsInCloud(): Promise<CafeOpsConfig[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'cafe_ops'), orderBy(documentId()), limit(200))
    );
    return snap.docs.map((d) => mapCafeOpsConfig(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cafe_ops');
  }
}

/**
 * Super Admin ONLY: updates `subscriptionEndsAt` (and keeps `trialEndsAt` timestamp valid).
 */
export async function adminUpdateCafeOpsSubscriptionInCloud(
  cafeId: string,
  params: { trialEndsAtMs: number; subscriptionEndsAtMs: number | null }
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  try {
    const patch: Record<string, unknown> = {
      trialEndsAt: Timestamp.fromMillis(params.trialEndsAtMs),
      updatedAt: serverTimestamp(),
    };
    if (params.subscriptionEndsAtMs !== null && Number.isFinite(params.subscriptionEndsAtMs)) {
      patch.subscriptionEndsAt = Timestamp.fromMillis(params.subscriptionEndsAtMs);
    } else {
      patch.subscriptionEndsAt = deleteField();
    }
    await updateDoc(doc(db, 'cafe_ops', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ops/${safeId}`);
  }
}

// --- Leader Queries (owner/manager: single-field inequality dayNumber >= X, newest first, limit 500) ---

export async function fetchCafeOpsLogsForLeaderInCloud(
  cafeId: string,
  fromDayNumber: number
): Promise<CafeOpsLog[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'logs'),
        where('dayNumber', '>=', fromDayNumber),
        orderBy('dayNumber', 'desc'),
        limit(500)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsLog(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/logs`);
  }
}

export async function fetchCafeOpsShiftsForLeaderInCloud(
  cafeId: string,
  fromDayNumber: number
): Promise<CafeOpsShift[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'shifts'),
        where('dayNumber', '>=', fromDayNumber),
        orderBy('dayNumber', 'desc'),
        limit(500)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsShift(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.dayNumber - b.dayNumber || a.start.localeCompare(b.start));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/shifts`);
  }
}

export async function fetchCafeOpsAttendanceForLeaderInCloud(
  cafeId: string,
  fromDayNumber: number
): Promise<CafeOpsAttendance[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'attendance'),
        where('dayNumber', '>=', fromDayNumber),
        orderBy('dayNumber', 'desc'),
        limit(500)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsAttendance(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.dayNumber - a.dayNumber || b.inAtMs - a.inAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/attendance`);
  }
}

async function fetchCafeOpsCollectionRangePaginated<T>(
  cafeId: string,
  subcollection: 'logs' | 'shifts' | 'attendance',
  fromDayNumber: number,
  toDayNumber: number,
  mapper: (id: string, data: Record<string, unknown>) => T
): Promise<T[]> {
  const safeId = sanitizeId(cafeId);
  const colRef = collection(db, 'cafe_ops', safeId, subcollection);
  const results: T[] = [];
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  const BATCH_SIZE = 500;
  const MAX_PAGES = 20;

  try {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const constraints: QueryConstraint[] = [
        where('dayNumber', '>=', fromDayNumber),
        where('dayNumber', '<=', toDayNumber),
        orderBy('dayNumber', 'desc'),
        ...(lastDoc ? [startAfter(lastDoc)] : []),
        limit(BATCH_SIZE),
      ];
      const snap = await getDocs(query(colRef, ...constraints));
      for (const d of snap.docs) {
        results.push(mapper(d.id, d.data() as Record<string, unknown>));
      }
      if (snap.docs.length < BATCH_SIZE) {
        break;
      }
      lastDoc = snap.docs[snap.docs.length - 1];
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/${subcollection}`);
  }
}

/**
 * Fetches full logs, shifts, and attendance for a bounded date range [fromDayNumber, toDayNumber]
 * using paginated `startAfter` batches (zero composite index).
 */
export async function fetchCafeOpsRangeForLeaderExportInCloud(
  cafeId: string,
  fromDayNumber: number,
  toDayNumber: number
): Promise<{
  logs: CafeOpsLog[];
  shifts: CafeOpsShift[];
  attendance: CafeOpsAttendance[];
}> {
  const [logs, shifts, attendance] = await Promise.all([
    fetchCafeOpsCollectionRangePaginated(cafeId, 'logs', fromDayNumber, toDayNumber, mapCafeOpsLog),
    fetchCafeOpsCollectionRangePaginated(
      cafeId,
      'shifts',
      fromDayNumber,
      toDayNumber,
      mapCafeOpsShift
    ),
    fetchCafeOpsCollectionRangePaginated(
      cafeId,
      'attendance',
      fromDayNumber,
      toDayNumber,
      mapCafeOpsAttendance
    ),
  ]);
  return { logs, shifts, attendance };
}

export async function fetchCafeOpsStaffNotesForLeaderInCloud(
  cafeId: string
): Promise<CafeOpsStaffNote[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'staff_notes'),
        orderBy(documentId(), 'desc'),
        limit(200)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsStaffNote(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/staff_notes`);
  }
}

// --- Team Member Queries (equality filter on own uid + documentId desc, limit 100 — zero composite index) ---

export async function fetchCafeOpsLogsForMemberInCloud(
  cafeId: string,
  memberUid: string
): Promise<CafeOpsLog[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'logs'),
        where('byUid', '==', memberUid),
        orderBy(documentId(), 'desc'),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsLog(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/logs`);
  }
}

export async function fetchCafeOpsShiftsForMemberInCloud(
  cafeId: string,
  memberUid: string
): Promise<CafeOpsShift[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'shifts'),
        where('memberUid', '==', memberUid),
        orderBy(documentId(), 'desc'),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsShift(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.dayNumber - b.dayNumber || a.start.localeCompare(b.start));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/shifts`);
  }
}

export async function fetchCafeOpsAttendanceForMemberInCloud(
  cafeId: string,
  memberUid: string
): Promise<CafeOpsAttendance[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'attendance'),
        where('memberUid', '==', memberUid),
        orderBy(documentId(), 'desc'),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsAttendance(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.dayNumber - a.dayNumber || b.inAtMs - a.inAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/attendance`);
  }
}

export async function fetchCafeOpsStaffNotesForMemberInCloud(
  cafeId: string,
  memberUid: string
): Promise<CafeOpsStaffNote[]> {
  const safeId = sanitizeId(cafeId);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'cafe_ops', safeId, 'staff_notes'),
        where('memberUid', '==', memberUid),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => mapCafeOpsStaffNote(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `cafe_ops/${safeId}/staff_notes`);
  }
}

// --- Writes (strictly matching firestore.rules v11) ---

export async function createCafeOpsLogInCloud(
  cafeId: string,
  params: {
    type: CafeOpsLogType;
    dayNumber: number;
    byUid: string;
    byName: string;
    data: Record<string, unknown>;
    note?: string;
  }
): Promise<string> {
  const safeId = sanitizeId(cafeId);
  const logId = buildOpsLogDocId(params.dayNumber, params.type);
  const cleanNote = (params.note || '').trim().slice(0, 500);
  const payload: Record<string, unknown> = {
    type: params.type,
    dayNumber: Math.trunc(params.dayNumber),
    byUid: params.byUid.trim(),
    byName: params.byName.trim().slice(0, 100),
    data: params.data,
    createdAt: serverTimestamp(),
  };
  if (cleanNote) {
    payload.note = cleanNote;
  }
  try {
    await setDoc(doc(db, 'cafe_ops', safeId, 'logs', logId), payload);
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_ops/${safeId}/logs/${logId}`);
  }
}

export async function deleteCafeOpsLogInCloud(cafeId: string, logId: string): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeLogId = sanitizeId(logId);
  try {
    await deleteDoc(doc(db, 'cafe_ops', safeId, 'logs', safeLogId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_ops/${safeId}/logs/${safeLogId}`);
  }
}

export async function createCafeOpsShiftInCloud(
  cafeId: string,
  params: {
    memberUid: string;
    dayNumber: number;
    start: string;
    end: string;
    note?: string;
    createdByUid: string;
  }
): Promise<string> {
  const safeId = sanitizeId(cafeId);
  const shiftId = buildOpsShiftDocId(params.dayNumber);
  const cleanNote = (params.note || '').trim().slice(0, 200);
  const payload: Record<string, unknown> = {
    memberUid: params.memberUid.trim(),
    dayNumber: Math.trunc(params.dayNumber),
    start: params.start.trim(),
    end: params.end.trim(),
    createdByUid: params.createdByUid.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanNote) {
    payload.note = cleanNote;
  }
  try {
    await setDoc(doc(db, 'cafe_ops', safeId, 'shifts', shiftId), payload);
    return shiftId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_ops/${safeId}/shifts/${shiftId}`);
  }
}

export async function updateCafeOpsShiftInCloud(
  cafeId: string,
  shiftId: string,
  params: { dayNumber: number; start: string; end: string; note?: string }
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeShiftId = sanitizeId(shiftId);
  const cleanNote = (params.note || '').trim().slice(0, 200);
  try {
    await updateDoc(doc(db, 'cafe_ops', safeId, 'shifts', safeShiftId), {
      dayNumber: Math.trunc(params.dayNumber),
      start: params.start.trim(),
      end: params.end.trim(),
      note: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ops/${safeId}/shifts/${safeShiftId}`);
  }
}

export async function deleteCafeOpsShiftInCloud(cafeId: string, shiftId: string): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeShiftId = sanitizeId(shiftId);
  try {
    await deleteDoc(doc(db, 'cafe_ops', safeId, 'shifts', safeShiftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_ops/${safeId}/shifts/${safeShiftId}`);
  }
}

export async function checkInCafeOpsAttendanceInCloud(
  cafeId: string,
  memberUid: string,
  dayNumber: number
): Promise<string> {
  const safeId = sanitizeId(cafeId);
  const attId = buildOpsAttendanceDocId(dayNumber, memberUid);
  try {
    await setDoc(doc(db, 'cafe_ops', safeId, 'attendance', attId), {
      memberUid: memberUid.trim(),
      dayNumber: Math.trunc(dayNumber),
      inAt: serverTimestamp(),
    });
    return attId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_ops/${safeId}/attendance/${attId}`);
  }
}

export async function checkOutCafeOpsAttendanceInCloud(
  cafeId: string,
  attendanceId: string
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeAttId = sanitizeId(attendanceId);
  try {
    await updateDoc(doc(db, 'cafe_ops', safeId, 'attendance', safeAttId), {
      outAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ops/${safeId}/attendance/${safeAttId}`);
  }
}

export async function correctCafeOpsAttendanceOutInCloud(
  cafeId: string,
  attendanceId: string,
  params: { outAtMs: number; correctedByUid: string }
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeAttId = sanitizeId(attendanceId);
  try {
    await updateDoc(doc(db, 'cafe_ops', safeId, 'attendance', safeAttId), {
      outAt: Timestamp.fromMillis(params.outAtMs),
      correctedByUid: params.correctedByUid.trim(),
      correctedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafe_ops/${safeId}/attendance/${safeAttId}`);
  }
}

export async function createCafeOpsStaffNoteInCloud(
  cafeId: string,
  params: { memberUid: string; text: string; byUid: string }
): Promise<string> {
  const safeId = sanitizeId(cafeId);
  const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'cafe_ops', safeId, 'staff_notes', noteId), {
      memberUid: params.memberUid.trim(),
      text: params.text.trim().slice(0, 500),
      byUid: params.byUid.trim(),
      createdAt: serverTimestamp(),
    });
    return noteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cafe_ops/${safeId}/staff_notes/${noteId}`);
  }
}

export async function deleteCafeOpsStaffNoteInCloud(
  cafeId: string,
  noteId: string
): Promise<void> {
  const safeId = sanitizeId(cafeId);
  const safeNoteId = sanitizeId(noteId);
  try {
    await deleteDoc(doc(db, 'cafe_ops', safeId, 'staff_notes', safeNoteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cafe_ops/${safeId}/staff_notes/${safeNoteId}`);
  }
}


