/**
 * Pure, testable verification logic for Serverless Visit Check-In (Firestore Rules only):
 * - Baghdad dayKey calculation matching firestore.rules:
 *     int((request.time.toMillis() + 10800000) / 86400000)
 * - Deterministic stamp document ID: `${uid}_${placeId}_${dayKey}`
 * - GPS proximity (<= 150m) & accuracy (<= 100m) check
 * - QR code payload building & parsing
 * - Clear Arabic error messages for all 5 failure cases
 * - Pure rule-mirror evaluator for deterministic unit testing of firestore.rules invariants
 */

export const VISIT_MAX_DISTANCE_METERS = 150;
export const VISIT_MAX_ACCURACY_METERS = 100;
export const MAX_VISIT_DISTANCE_METERS = VISIT_MAX_DISTANCE_METERS;
export const MAX_VISIT_ACCURACY_METERS = VISIT_MAX_ACCURACY_METERS;
export const BAGHDAD_UTC_OFFSET_MS = 10_800_000; // UTC+3
export const ONE_DAY_MS = 86_400_000;

export type VisitTargetType = 'cafe' | 'roastery';

export interface ParsedPlaceQrPayload {
  entityType: VisitTargetType;
  entityId: string;
  token: string;
}

export type VisitCheckInErrorCode =
  | 'TOO_FAR'
  | 'ALREADY_STAMPED_TODAY'
  | 'INVALID_QR'
  | 'LOCATION_OFF'
  | 'PLACE_NO_LOCATION'
  | 'LOW_ACCURACY'
  | 'INVALID_COORDS'
  | 'UNAUTHENTICATED'
  | 'IMPERSONATION'
  | 'ONLINE_ONLY_ROASTERY'
  | 'PERMISSION_DENIED';

/**
 * Computes the Baghdad calendar day integer key.
 * Exact mirror of firestore.rules:
 *   int((request.time.toMillis() + 10800000) / 86400000)
 */
export function computeBaghdadDayKey(epochMs: number = Date.now()): number {
  return Math.floor((epochMs + BAGHDAD_UTC_OFFSET_MS) / ONE_DAY_MS);
}

/**
 * Deterministic daily visit stamp document ID enforced by firestore.rules:
 *   `${uid}_${placeId}_${dayKey}`
 */
export function buildVisitStampDocId(uid: string, placeId: string, dayKey: number): string {
  return `${uid}_${placeId}_${Math.floor(dayKey)}`;
}

/**
 * Great-circle Haversine distance in meters (matches Firestore latlng.distance()).
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Mean Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface ProximityCheckInput {
  userLat: number;
  userLng: number;
  accuracyMeters: number;
  placeLat: number;
  placeLng: number;
}

export type ProximityCheckResult =
  | { ok: true; distanceMeters: number; accuracyMeters: number }
  | {
      ok: false;
      code: 'INVALID_COORDS' | 'LOW_ACCURACY' | 'TOO_FAR';
      distanceMeters?: number;
      accuracyMeters?: number;
      message: string;
    };

export function validateVisitProximityAndAccuracy(
  input: ProximityCheckInput
): ProximityCheckResult {
  const { userLat, userLng, accuracyMeters, placeLat, placeLng } = input;
  if (
    !Number.isFinite(userLat) ||
    !Number.isFinite(userLng) ||
    !Number.isFinite(placeLat) ||
    !Number.isFinite(placeLng) ||
    userLat < -90 ||
    userLat > 90 ||
    userLng < -180 ||
    userLng > 180
  ) {
    return {
      ok: false,
      code: 'INVALID_COORDS',
      message: 'تعذّر قراءة إحداثيات صالحة للتحقق من الزيارة.',
    };
  }

  if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0 || accuracyMeters > VISIT_MAX_ACCURACY_METERS) {
    const roundedAcc = Number.isFinite(accuracyMeters) ? Math.round(accuracyMeters) : 0;
    return {
      ok: false,
      code: 'LOW_ACCURACY',
      accuracyMeters: roundedAcc,
      message:
        roundedAcc > VISIT_MAX_ACCURACY_METERS
          ? `دقة موقع GPS الحالية (${roundedAcc} م) غير كافية. يجب أن تكون ${VISIT_MAX_ACCURACY_METERS} متر أو أفضل — فعّل الموقع الدقيق وحاول مجدداً.`
          : 'الموقع مطفي أو دقته غير متاحة. فعّل خدمات الموقع بدقة عالية وحاول مجدداً.',
    };
  }

  const distanceMeters = haversineDistanceMeters(userLat, userLng, placeLat, placeLng);
  if (distanceMeters > VISIT_MAX_DISTANCE_METERS) {
    const roundedDist = Math.round(distanceMeters);
    return {
      ok: false,
      code: 'TOO_FAR',
      distanceMeters: roundedDist,
      accuracyMeters: Math.round(accuracyMeters),
      message: `أنت بعيد عن الكافيه (المسافة الحالية حوالي ${roundedDist} متراً). يجب أن تكون ضمن ${VISIT_MAX_DISTANCE_METERS} متراً لختم الزيارة.`,
    };
  }

  return {
    ok: true,
    distanceMeters: Math.round(distanceMeters),
    accuracyMeters: Math.round(accuracyMeters),
  };
}

/**
 * Checks if the member already has an active stamp for this place on the same Baghdad day.
 */
export function hasStampedPlaceToday(
  existingStamps: Array<{ targetId?: string; placeId?: string; dayKey?: number; stampedAt?: string; revoked?: boolean }>,
  placeId: string,
  nowEpochMs: number = Date.now()
): boolean {
  const todayKey = computeBaghdadDayKey(nowEpochMs);
  return existingStamps.some((s) => {
    if (s.revoked) return false;
    const pid = s.placeId || s.targetId;
    if (pid !== placeId) return false;
    if (typeof s.dayKey === 'number') return s.dayKey === todayKey;
    if (s.stampedAt) {
      const parsed = Date.parse(s.stampedAt);
      if (Number.isFinite(parsed)) {
        return computeBaghdadDayKey(parsed) === todayKey;
      }
    }
    return false;
  });
}

/**
 * Maps error codes to the required clear Arabic messages for all 5 core failure cases:
 * 1) بعيد عن الكافيه
 * 2) ختمت اليوم
 * 3) الرمز غلط
 * 4) الموقع مطفي
 * 5) الكافيه بدون موقع محدد
 */
export function getVisitErrorArabicMessage(
  code: VisitCheckInErrorCode,
  options?: { placeLabel?: string; distanceMeters?: number }
): { title: string; body: string } {
  const placeLabel = options?.placeLabel || 'الكافيه';
  switch (code) {
    case 'TOO_FAR':
      return {
        title: `أنت بعيد عن ${placeLabel}`,
        body:
          typeof options?.distanceMeters === 'number'
            ? `المسافة الحالية حوالي ${Math.round(options.distanceMeters)} متراً. يجب أن تكون ضمن ${VISIT_MAX_DISTANCE_METERS} متراً من ${placeLabel} لختم زيارتك.`
            : `أنت خارج نطاق الـ ${VISIT_MAX_DISTANCE_METERS} متراً من ${placeLabel}. اقترب أكثر ثم حاول مجدداً.`,
      };
    case 'ALREADY_STAMPED_TODAY':
      return {
        title: 'ختمت اليوم بالفعل',
        body: `لقد ختمت زيارتك لهذا ${placeLabel} اليوم (بتوقيت بغداد). يمكنك الختم مجدداً غداً.`,
      };
    case 'INVALID_QR':
      return {
        title: 'الرمز غلط',
        body: `رمز QR غير صحيح أو تم تجديده. امسح رمز QR المطبوع داخل ${placeLabel} وحاول مجدداً.`,
      };
    case 'LOCATION_OFF':
      return {
        title: 'الموقع مطفي',
        body: 'خدمة الموقع (GPS) مطفأة أو تم رفض الإذن. فعّل الموقع الدقيق على جهازك ثم أعد المحاولة.',
      };
    case 'PLACE_NO_LOCATION':
      return {
        title: `${placeLabel} بدون موقع محدد`,
        body: `إحداثيات ${placeLabel} غير مسجّلة على الخريطة بعد، لذا لا يمكن التحقق من قربك حالياً.`,
      };
    case 'LOW_ACCURACY':
      return {
        title: 'دقة الموقع غير كافية',
        body: `يجب أن تكون دقة GPS ${VISIT_MAX_ACCURACY_METERS} متر أو أفضل. فعّل «الموقع الدقيق» واقترب من النافذة ثم أعد المحاولة.`,
      };
    case 'UNAUTHENTICATED':
      return {
        title: 'يجب تسجيل الدخول',
        body: 'سجّل الدخول بحسابك أولاً لتتمكن من ختم زيارتك.',
      };
    case 'IMPERSONATION':
      return {
        title: 'طلب غير مصرح به',
        body: 'لا يمكن تسجيل ختم زيارة باسم عضو آخر.',
      };
    default:
      return {
        title: 'تعذّر إتمام ختم الزيارة',
        body: 'تعذّر التحقق من شروط الختم. تأكد من قربك من المكان وصحة رمز QR وأنك لم تختم اليوم.',
      };
  }
}

/**
 * Builds the canonical deep-link URL embedded in a place's printed QR code.
 */
export function buildPlaceQrCheckInUrl(
  origin: string,
  entityType: VisitTargetType,
  entityId: string,
  token: string
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const segment = entityType === 'cafe' ? 'cafes' : 'roasteries';
  return `${cleanOrigin}/${segment}/${encodeURIComponent(entityId)}?checkin_qr=${encodeURIComponent(token)}`;
}

/**
 * Parses either a full check-in URL (`https://.../cafes/:id?checkin_qr=:token`)
 * or a compact token format (`iqc-checkin:cafe:id:token`).
 */
export function parsePlaceQrPayload(raw: string): ParsedPlaceQrPayload | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('iqc-checkin:')) {
    const parts = trimmed.split(':');
    if (parts.length === 4 && (parts[1] === 'cafe' || parts[1] === 'roastery')) {
      const entityId = parts[2].trim();
      const token = parts[3].trim();
      if (/^[a-zA-Z0-9_-]{1,128}$/.test(entityId) && /^[a-zA-Z0-9_-]{12,128}$/.test(token)) {
        return { entityType: parts[1], entityId, token };
      }
    }
    return null;
  }

  try {
    const url = new URL(trimmed, 'https://iqc.local');
    const token = (url.searchParams.get('checkin_qr') || '').trim();
    if (!/^[a-zA-Z0-9_-]{12,128}$/.test(token)) return null;
    const match = url.pathname.match(/^\/(cafes|roasteries)\/([a-zA-Z0-9_-]{1,128})\/?$/);
    if (!match) return null;
    const entityType: VisitTargetType = match[1] === 'cafes' ? 'cafe' : 'roastery';
    return { entityType, entityId: match[2], token };
  } catch {
    return null;
  }
}

/**
 * Generates a cryptographically strong URL-safe QR token (32 hex chars).
 */
export function generateSecureQrToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Clear Arabic explanation when browser geolocation permission is denied or unavailable.
 */
export function describeGeolocationErrorArabic(code?: number): {
  title: string;
  body: string;
  steps?: string[];
} {
  if (code === 1) {
    return {
      title: 'الموقع مطفي — تم رفض إذن الوصول إلى الموقع',
      body: 'نحتاج إذن الموقع فقط للتحقق من وجودك ضمن 150 متراً من المكان أثناء الختم، ولا نعرض موقعك لأي زائر.',
      steps: [
        'على iPhone: الإعدادات ← الخصوصية والأمن ← خدمات الموقع ← Safari (أو المتصفح) ← اختر «أثناء استخدام التطبيق» وفعّل «الموقع الدقيق».',
        'على Android: اضغط على أيقونة القفل بجانب عنوان الموقع ← الأذونات ← الموقع الجغرافي ← سماح.',
        'بعد التفعيل، ارجع واضغط «إعادة المحاولة».',
      ],
    };
  }
  if (code === 2) {
    return {
      title: 'الموقع مطفي أو الإشارة غير متاحة',
      body: 'تأكد من تفعيل خدمة GPS / الموقع في جهازك، وحاول الاقتراب من نافذة أو مكان مفتوح لتحسين إشارة الموقع.',
    };
  }
  if (code === 3) {
    return {
      title: 'انتهت مهلة تحديد الموقع',
      body: 'استغرق الحصول على إشارة GPS عالية الدقة وقتاً طويلاً. تأكد من تفعيل الموقع الدقيق وجرّب مرة أخرى.',
    };
  }
  return {
    title: 'الموقع مطفي أو غير مدعوم',
    body: 'متصفحك لا يدعم تحديد الموقع الجغرافي أو أن خدمة الموقع معطّلة حالياً.',
  };
}

/**
 * Legacy verification document ID helper retained for backward-compatible reads.
 */
export function buildVisitVerificationDocId(
  targetType: VisitTargetType,
  targetId: string,
  memberUid: string
): string {
  return `${targetType}_${targetId}_${memberUid}`;
}

/**
 * Canonical QR document ID used in `/place_qr_codes/{id}` and Firestore Rules.
 */
export function buildPlaceQrDocId(entityType: VisitTargetType, entityId: string): string {
  return `${entityType}_${entityId}`;
}

export interface VisitStampRuleContext {
  authUid: string | null;
  authVerified: boolean;
  requestTimeMs: number;
  stampDocId: string;
  docAlreadyExists: boolean;
  incoming: {
    uid: string;
    targetType: VisitTargetType;
    placeId: string;
    dayKey: number;
    stampedAtIsRequestTime: boolean;
    userLat: number;
    userLng: number;
    accuracyMeters?: number;
    qrVerified: boolean;
    qrToken?: string;
    revoked?: boolean;
  };
  placeDoc: {
    exists: boolean;
    status?: string;
    onlineOnly?: boolean;
    lat?: number;
    lng?: number;
  };
  privateQrDoc: {
    exists: boolean;
    token?: string;
  };
}

export interface VisitStampRuleEvaluation {
  allowed: boolean;
  reason?: VisitCheckInErrorCode | 'INVALID_DOC_ID' | 'INVALID_TIMESTAMP' | 'INVALID_DAY_KEY' | 'PLACE_NOT_APPROVED';
  distanceMeters?: number;
}

/**
 * Pure mirror of the `match /visit_stamps/{stampId}` create rule in `firestore.rules`.
 * Used by unit tests to verify every rule invariant deterministically:
 * - close (<=150m), far (>150m), wrong QR, duplicate same Baghdad day, impersonation.
 */
export function evaluateVisitStampCreateRule(ctx: VisitStampRuleContext): VisitStampRuleEvaluation {
  if (!ctx.authUid || !ctx.authVerified) {
    return { allowed: false, reason: 'UNAUTHENTICATED' };
  }
  if (ctx.docAlreadyExists) {
    return { allowed: false, reason: 'ALREADY_STAMPED_TODAY' };
  }
  const { incoming } = ctx;
  if (incoming.uid !== ctx.authUid) {
    return { allowed: false, reason: 'IMPERSONATION' };
  }
  const expectedDayKey = computeBaghdadDayKey(ctx.requestTimeMs);
  if (!Number.isInteger(incoming.dayKey) || incoming.dayKey !== expectedDayKey) {
    return { allowed: false, reason: 'INVALID_DAY_KEY' };
  }
  const expectedDocId = buildVisitStampDocId(incoming.uid, incoming.placeId, incoming.dayKey);
  if (ctx.stampDocId !== expectedDocId) {
    return { allowed: false, reason: 'INVALID_DOC_ID' };
  }
  if (!incoming.stampedAtIsRequestTime) {
    return { allowed: false, reason: 'INVALID_TIMESTAMP' };
  }
  if (incoming.revoked === true) {
    return { allowed: false, reason: 'PERMISSION_DENIED' };
  }
  if (!ctx.placeDoc.exists || ctx.placeDoc.status !== 'approved') {
    return { allowed: false, reason: 'PLACE_NOT_APPROVED' };
  }
  if (incoming.targetType === 'roastery' && ctx.placeDoc.onlineOnly === true) {
    return { allowed: false, reason: 'ONLINE_ONLY_ROASTERY' };
  }
  if (typeof ctx.placeDoc.lat !== 'number' || typeof ctx.placeDoc.lng !== 'number') {
    return { allowed: false, reason: 'PLACE_NO_LOCATION' };
  }
  if (
    typeof incoming.accuracyMeters === 'number' &&
    (incoming.accuracyMeters <= 0 || incoming.accuracyMeters > VISIT_MAX_ACCURACY_METERS)
  ) {
    return { allowed: false, reason: 'LOW_ACCURACY' };
  }
  const distanceMeters = haversineDistanceMeters(
    incoming.userLat,
    incoming.userLng,
    ctx.placeDoc.lat,
    ctx.placeDoc.lng
  );
  if (distanceMeters > VISIT_MAX_DISTANCE_METERS) {
    return { allowed: false, reason: 'TOO_FAR', distanceMeters };
  }

  // QR verification against private /place_qr_codes/{type}_{placeId}
  if (incoming.qrVerified) {
    if (
      !incoming.qrToken ||
      !ctx.privateQrDoc.exists ||
      ctx.privateQrDoc.token !== incoming.qrToken
    ) {
      return { allowed: false, reason: 'INVALID_QR', distanceMeters };
    }
  } else if (incoming.qrToken !== undefined) {
    return { allowed: false, reason: 'INVALID_QR', distanceMeters };
  }

  return { allowed: true, distanceMeters };
}
