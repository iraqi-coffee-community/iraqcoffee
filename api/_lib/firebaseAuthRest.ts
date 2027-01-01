import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const SUPER_ADMIN_EMAIL = 'coffeano.iq@gmail.com';

const GOOGLE_SECURETOKEN_JWKS_URL = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
);

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getGoogleJwks() {
  if (!cachedJwks) {
    cachedJwks = createRemoteJWKSet(GOOGLE_SECURETOKEN_JWKS_URL);
  }
  return cachedJwks;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  phoneNumber?: string;
  isAdminClaim: boolean;
}

/**
 * Verifies a Firebase Auth ID token using Google's public JWKS (zero Admin SDK, zero secrets).
 * Validates signature (RS256), `aud`, `iss`, `exp`, and `sub`.
 */
export async function verifyFirebaseIdTokenViaJwks(idToken: string): Promise<VerifiedFirebaseUser> {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 8192) {
    throw new Error('MISSING_TOKEN');
  }

  const { payload } = await jwtVerify(idToken, getGoogleJwks(), {
    issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
    audience: FIREBASE_PROJECT_ID,
    algorithms: ['RS256'],
  });

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!sub || sub.length > 128) {
    throw new Error('INVALID_SUB');
  }

  const rawPayload = payload as JWTPayload & {
    email?: string;
    email_verified?: boolean;
    phone_number?: string;
    admin?: boolean;
  };

  return {
    uid: sub,
    email: typeof rawPayload.email === 'string' ? rawPayload.email.toLowerCase() : undefined,
    emailVerified: rawPayload.email_verified === true,
    phoneNumber: typeof rawPayload.phone_number === 'string' ? rawPayload.phone_number : undefined,
    isAdminClaim: rawPayload.admin === true,
  };
}

export function isVerifiedFirebaseUser(user: VerifiedFirebaseUser): boolean {
  return (
    user.emailVerified === true ||
    (typeof user.phoneNumber === 'string' && user.phoneNumber.length >= 8)
  );
}

export function isSuperAdminUser(user: VerifiedFirebaseUser): boolean {
  return (
    user.isAdminClaim ||
    (user.emailVerified === true && user.email === SUPER_ADMIN_EMAIL)
  );
}

export function getFirestoreRestBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents`;
}

/**
 * Decodes a single Firestore REST Value into a plain JavaScript value.
 */
export function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] })?.values || [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(fv);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDocument(
  docJson: { name?: string; fields?: Record<string, unknown> } | null | undefined
): { id: string; data: Record<string, unknown> } | null {
  if (!docJson || typeof docJson.name !== 'string') return null;
  const id = docJson.name.split('/').pop() || '';
  const fields = docJson.fields || {};
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, data };
}

/**
 * Fetches a single Firestore document via REST API authenticated with the USER'S OWN ID token
 * (NO service account, NO Admin SDK). Returns null on 404/403.
 */
export async function fetchFirestoreDocWithUserToken(
  collection: string,
  docId: string,
  idToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<Record<string, unknown> | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return null;
  const url = `${getFirestoreRestBaseUrl()}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const resp = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });
  if (!resp.ok) return null;
  const json = (await resp.json()) as { name?: string; fields?: Record<string, unknown> };
  return decodeFirestoreDocument(json)?.data || null;
}

export interface UploadAuthorizationTarget {
  entityType: string;
  entityId?: string;
  isNewSubmission?: boolean;
}

export interface UploadAuthorizationResult {
  authorized: boolean;
  reason?: string;
}

function getRequiredAdminPermForEntity(entityType: string): string | null {
  switch (entityType) {
    case 'cafe':
      return 'manage_cafes';
    case 'roastery':
    case 'crop':
      return 'manage_roasteries';
    case 'supplier':
      return 'manage_suppliers';
    case 'contest':
    case 'contest_entry':
    case 'lesson':
    case 'event':
    case 'recipe':
    case 'grinder':
    case 'post':
      return 'manage_content';
    case 'market':
      return 'manage_market';
    case 'member':
      return 'manage_members';
    default:
      return null;
  }
}

function isPlaceOwnerOrManagerDoc(docData: Record<string, unknown> | null, uid: string): boolean {
  if (!docData) return false;
  const ownership = typeof docData.ownership === 'string' ? docData.ownership : 'claimed';
  if (ownership !== 'claimed') return false;
  if (typeof docData.ownerUid === 'string' && docData.ownerUid === uid) return true;
  if (Array.isArray(docData.managers) && docData.managers.includes(uid)) return true;
  return false;
}

/**
 * Verifies upload authorization via Firestore REST API using the caller's own ID token.
 * - Super Admin & permitted delegated admins are authorized.
 * - For places (`cafe`, `roastery`, `supplier`) and `crop` (referencing `roasteryId`),
 *   ONLY admins or the place's claimed owner/managers are authorized.
 * - For member-authored content (`recipe`, `post`, `market`, `contest_entry`, `member`),
 *   verified signed-in members are authorized for their own records.
 */
export async function authorizeImageUploadViaFirestoreRest(
  user: VerifiedFirebaseUser,
  idToken: string,
  target: UploadAuthorizationTarget,
  fetchDoc: (collection: string, docId: string, token: string) => Promise<Record<string, unknown> | null> = fetchFirestoreDocWithUserToken
): Promise<UploadAuthorizationResult> {
  if (!isVerifiedFirebaseUser(user)) {
    return { authorized: false, reason: 'يجب توثيق حسابك أولاً قبل رفع الصور.' };
  }

  // 1. Super Admin always allowed
  if (isSuperAdminUser(user)) {
    return { authorized: true };
  }

  // 2. Check delegated admin doc (`admins/{uid}`) readable by owner under firestore.rules
  const adminDoc = await fetchDoc('admins', user.uid, idToken);
  if (adminDoc) {
    const role = typeof adminDoc.role === 'string' ? adminDoc.role : '';
    const perms = Array.isArray(adminDoc.permissions) ? (adminDoc.permissions as string[]) : [];
    const neededPerm = getRequiredAdminPermForEntity(target.entityType);
    if (role === 'super_admin' || (neededPerm && perms.includes(neededPerm))) {
      return { authorized: true };
    }
  }

  const entityId = (target.entityId || '').trim();

  // 3. Place & catalog entities: strictly Admin or Claimed Owner/Manager
  if (target.entityType === 'cafe' || target.entityType === 'roastery' || target.entityType === 'supplier') {
    // Allow verified member uploading cover/photo during a brand-new place submission (pending approval)
    if (target.isNewSubmission === true && (!entityId || entityId === 'new')) {
      const memberDoc = await fetchDoc('members_public', user.uid, idToken);
      if (memberDoc) return { authorized: true };
      return { authorized: false, reason: 'يجب إكمال ملف العضوية قبل رفع صورة مكان جديد.' };
    }
    if (!entityId) {
      return { authorized: false, reason: 'معرّف المكان مطلوب للتحقق من الصلاحية.' };
    }
    const collectionName =
      target.entityType === 'cafe'
        ? 'cafes'
        : target.entityType === 'roastery'
          ? 'roasteries'
          : 'suppliers';
    const placeDoc = await fetchDoc(collectionName, entityId, idToken);
    if (isPlaceOwnerOrManagerDoc(placeDoc, user.uid)) {
      return { authorized: true };
    }
    return { authorized: false, reason: 'لا تملك صلاحية تعديل صور هذا المكان.' };
  }

  if (target.entityType === 'crop') {
    // For crops, entityId is the parent roasteryId
    if (!entityId) {
      return { authorized: false, reason: 'معرّف المحمصة مطلوب لرفع صورة المحصول.' };
    }
    const roasteryDoc = await fetchDoc('roasteries', entityId, idToken);
    if (isPlaceOwnerOrManagerDoc(roasteryDoc, user.uid)) {
      return { authorized: true };
    }
    return { authorized: false, reason: 'لا تملك صلاحية إضافة أو تعديل صور محاصيل هذه المحمصة.' };
  }

  if (target.entityType === 'contest' || target.entityType === 'event' || target.entityType === 'lesson') {
    return { authorized: false, reason: 'رفع صور الدروس والفعاليات والمسابقات متاح للإدارة فقط.' };
  }

  if (target.entityType === 'grinder') {
    return { authorized: false, reason: 'رفع صور الطواحين متاح للإدارة فقط.' };
  }

  if (target.entityType === 'member') {
    if (entityId && entityId !== user.uid) {
      return { authorized: false, reason: 'لا يمكنك تعديل صورة عضو آخر.' };
    }
    return { authorized: true };
  }

  // Member-owned content (`recipe`, `post`, `market`, `contest_entry`)
  if (
    target.entityType === 'recipe' ||
    target.entityType === 'post' ||
    target.entityType === 'market' ||
    target.entityType === 'contest_entry'
  ) {
    const memberDoc = await fetchDoc('members_public', user.uid, idToken);
    if (memberDoc) return { authorized: true };
    return { authorized: false, reason: 'يجب إكمال ملف العضوية أولاً.' };
  }

  return { authorized: false, reason: 'نوع الوجهة غير مسموح به.' };
}
