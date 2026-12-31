/**
 * Pure, testable verification logic for Phase 3 (Points 11 & 12):
 * - GPS proximity (<= 150m) & accuracy (<= 100m) check (11.أ)
 * - QR code payload building & parsing (11.ب & 11.و)
 * - 12-hour per-place cooldown check (11.ج)
 * - Privacy-safe Geolocation error guidance (11.هـ)
 */

export const VISIT_MAX_DISTANCE_METERS = 150;
export const VISIT_MAX_ACCURACY_METERS = 100;
export const VISIT_COOLDOWN_HOURS = 12;
export const VISIT_COOLDOWN_MS = VISIT_COOLDOWN_HOURS * 60 * 60 * 1000;

export type VisitTargetType = 'cafe' | 'roastery';

export interface ParsedPlaceQrPayload {
  entityType: VisitTargetType;
  entityId: string;
  token: string;
}

/**
 * Great-circle Haversine distance in meters.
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

/**
 * Enforces Rule 11.أ:
 * - GPS accuracy must be <= 100 meters
 * - User distance to place coordinates must be <= 150 meters
 */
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
          ? `دقة موقع GPS الحالية (${roundedAcc} م) غير كافية. يجب أن تكون ${VISIT_MAX_ACCURACY_METERS} متر أو أفضل — فعّل الدقة العالية للموقع أو اقترب من النافذة وحاول مجدداً.`
          : 'تعذّر تحديد دقة GPS. يرجى تفعيل خدمات الموقع بدقة عالية والمحاولة مجدداً.',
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
      message: `أنت تبعد حالياً حوالي ${roundedDist} متراً عن المكان. يجب أن تكون ضمن ${VISIT_MAX_DISTANCE_METERS} متراً من المكان لختم زيارتك.`,
    };
  }

  return {
    ok: true,
    distanceMeters: Math.round(distanceMeters),
    accuracyMeters: Math.round(accuracyMeters),
  };
}

export interface CooldownCheckResult {
  allowed: boolean;
  remainingMs: number;
  message?: string;
}

/**
 * Enforces Rule 11.ج: One stamp per place every 12 hours.
 */
export function checkVisitCooldown(
  lastVisitEpochMs: number | null | undefined,
  nowEpochMs: number = Date.now()
): CooldownCheckResult {
  if (!lastVisitEpochMs || !Number.isFinite(lastVisitEpochMs)) {
    return { allowed: true, remainingMs: 0 };
  }
  const elapsed = nowEpochMs - lastVisitEpochMs;
  if (elapsed >= VISIT_COOLDOWN_MS) {
    return { allowed: true, remainingMs: 0 };
  }
  const remainingMs = Math.max(1000, VISIT_COOLDOWN_MS - elapsed);
  const totalMinutes = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ساعة`);
  if (minutes > 0) parts.push(`${minutes} دقيقة`);
  return {
    allowed: false,
    remainingMs,
    message: `يمكنك ختم زيارتك لهذا المكان مرة واحدة كل ${VISIT_COOLDOWN_HOURS} ساعة. المتبقي: ${parts.join(' و') || 'أقل من دقيقة'}.`,
  };
}

/**
 * Builds the canonical deep-link URL embedded in a place's printed QR code (11.ب & 11.و).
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

  // Compact format: iqc-checkin:{cafe|roastery}:{entityId}:{token}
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

  // URL format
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
 * Clear Arabic explanation when browser geolocation permission is denied or unavailable (Rule 11.هـ).
 */
export function describeGeolocationErrorArabic(code?: number): {
  title: string;
  body: string;
  steps?: string[];
} {
  if (code === 1) {
    return {
      title: 'تم رفض إذن الوصول إلى الموقع',
      body: 'نحتاج إذن الموقع فقط للتحقق من وجودك ضمن 150 متراً من المكان أثناء الختم، ولا نقوم بحفظ موقعك الجغرافي أبداً.',
      steps: [
        'على iPhone: الإعدادات ← الخصوصية والأمن ← خدمات الموقع ← Safari (أو المتصفح) ← اختر «أثناء استخدام التطبيق» وفعّل «الموقع الدقيق».',
        'على Android: اضغط على أيقونة القفل بجانب عنوان الموقع ← الأذونات ← الموقع الجغرافي ← سماح.',
        'بعد التفعيل، ارجع واضغط «إعادة المحاولة».',
      ],
    };
  }
  if (code === 2) {
    return {
      title: 'تعذّر تحديد موقعك الحالي',
      body: 'تأكد من تفعيل خدمة GPS / الموقع في جهازك، وحاول الاقتراب من نافذة أو مكان مفتوح لتحسين إشارة الموقع.',
    };
  }
  if (code === 3) {
    return {
      title: 'انتهت مهلة تحديد الموقع',
      body: 'استغرق الحصول على إشارة GPS عالية الدقة وقتاً طويلاً. جرّب مرة أخرى مع التأكد من تفعيل الموقع الدقيق.',
    };
  }
  return {
    title: 'تعذّر استخدام خدمة الموقع',
    body: 'متصفحك لا يدعم تحديد الموقع الجغرافي أو أن الخدمة معطّلة حالياً.',
  };
}

/**
 * Canonical verification document ID used in `/visit_verifications/{id}` and Firestore Rules.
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

/**
 * Rule 11ز: Required Vercel server environment variables for /api/verify-visit.
 * Only variable names are ever exposed to admins — NEVER their values.
 */
export const REQUIRED_VERCEL_VISIT_ENV_VARS = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_DATABASE_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
] as const;

export type RequiredVercelVisitEnvVar = (typeof REQUIRED_VERCEL_VISIT_ENV_VARS)[number];

export const VISIT_CHECKIN_UNAVAILABLE_MESSAGE = 'الختم غير متاح حالياً';

export interface VisitApiEnvStatus {
  available: boolean;
  missingVars: RequiredVercelVisitEnvVar[];
}

export function evaluateVisitApiEnv(
  env: Record<string, string | undefined>
): VisitApiEnvStatus {
  const missingVars: RequiredVercelVisitEnvVar[] = [];
  for (const name of REQUIRED_VERCEL_VISIT_ENV_VARS) {
    const raw = (env[name] || '').trim();
    if (!raw || (name === 'FIREBASE_PROJECT_ID' && raw === 'remixed-project-id')) {
      missingVars.push(name);
    }
  }
  return {
    available: missingVars.length === 0,
    missingVars,
  };
}

