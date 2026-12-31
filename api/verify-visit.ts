import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { App, cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import {
  buildPlaceQrDocId,
  buildVisitVerificationDocId,
  checkVisitCooldown,
  evaluateVisitApiEnv,
  validateVisitProximityAndAccuracy,
  VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
  VisitTargetType,
} from '../src/lib/visitCheckInLogic';

const SUPER_ADMIN_EMAIL = 'coffeano.iq@gmail.com';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

interface AppletFirebaseConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): AppletFirebaseConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8');
      return JSON.parse(raw) as AppletFirebaseConfig;
    }
  } catch {
    // Fallback to environment variables
  }
  return {};
}

function getTokenVerifierApp(): App | null {
  const fileConfig = loadFirebaseAppletConfig();
  const projectId = (process.env.FIREBASE_PROJECT_ID || fileConfig.projectId || '').trim();
  if (!projectId || projectId === 'remixed-project-id') return null;
  const existing = getApps().find((a) => a.name === 'token-verifier');
  if (existing) return existing;
  return initializeApp({ projectId }, 'token-verifier');
}

function getAdminApp(): { app: App; databaseId?: string } {
  const envCheck = evaluateVisitApiEnv(process.env);
  if (!envCheck.available) {
    throw new Error('CHECKIN_ENV_MISSING');
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const rawDbId = (process.env.FIREBASE_DATABASE_ID || '').trim();
  const databaseId = rawDbId && rawDbId !== '(default)' ? rawDbId : undefined;

  const existingDefault = getApps().find((a) => a.name === '[DEFAULT]');
  if (existingDefault) {
    return { app: getApp(), databaseId };
  }

  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

  const app = initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail, privateKey }),
  });

  return { app, databaseId };
}

function extractBearerToken(headers: Record<string, string | string[] | undefined>): string | null {
  const authHeaderRaw = headers.authorization || headers.Authorization;
  const authHeader = Array.isArray(authHeaderRaw) ? authHeaderRaw[0] : authHeaderRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) return null;
  return token;
}

async function isVerifiedAdminBearer(headers: Record<string, string | string[] | undefined>): Promise<boolean> {
  const idToken = extractBearerToken(headers);
  if (!idToken) return false;
  try {
    const verifierApp = getTokenVerifierApp();
    if (!verifierApp) return false;
    const decoded = await getAuth(verifierApp).verifyIdToken(idToken);
    if (
      typeof decoded.email === 'string' &&
      decoded.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL &&
      decoded.email_verified === true
    ) {
      return true;
    }
    if (decoded.admin === true || decoded.role === 'admin' || decoded.role === 'super_admin') {
      return true;
    }
    // If full Admin SDK is configured, also check admin_staff / members_public
    const envCheck = evaluateVisitApiEnv(process.env);
    if (envCheck.available && decoded.uid) {
      const { app, databaseId } = getAdminApp();
      const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
      const staffSnap = await db.collection('admin_staff').doc(decoded.uid).get().catch(() => null);
      if (staffSnap?.exists && staffSnap.data()?.active === true) return true;
      const memberSnap = await db.collection('members_public').doc(decoded.uid).get().catch(() => null);
      if (memberSnap?.exists && memberSnap.data()?.isAdmin === true) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function timingSafeTokenMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getBaghdadNowIso(): string {
  // Store full UTC ISO timestamp so every visit has an exact date & time
  return new Date().toISOString();
}

function parseRequestBody(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Rule 11ز: Status endpoint — public callers see availability only; verified admins also see missing env var NAMES (never values)
  if (req.method === 'GET') {
    const envCheck = evaluateVisitApiEnv(process.env);
    const adminCaller = await isVerifiedAdminBearer(req.headers);
    if (adminCaller) {
      res.status(200).json({
        ok: true,
        available: envCheck.available,
        missingEnvVars: envCheck.missingVars,
      });
      return;
    }
    res.status(200).json({
      ok: true,
      available: envCheck.available,
    });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  // Rule 11ز: If required Vercel env vars are missing, return clean unavailable message without technical errors
  const envCheck = evaluateVisitApiEnv(process.env);
  if (!envCheck.available) {
    res.status(503).json({
      ok: false,
      code: 'CHECKIN_UNAVAILABLE',
      error: VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
    });
    return;
  }

  // 1. Authenticate caller via Firebase ID Token (never trust client-sent uid)
  const idToken = extractBearerToken(req.headers);
  if (!idToken) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً لختم زيارتك.' });
    return;
  }

  let app: App;
  let databaseId: string | undefined;
  try {
    const initialized = getAdminApp();
    app = initialized.app;
    databaseId = initialized.databaseId;
  } catch (err) {
    console.error('verify-visit admin init error:', err instanceof Error ? err.message : 'init failed');
    res.status(503).json({
      ok: false,
      code: 'CHECKIN_UNAVAILABLE',
      error: VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
    });
    return;
  }

  let uid: string;
  let callerName = '';
  try {
    const decoded = await getAuth(app).verifyIdToken(idToken);
    if (!decoded.uid) {
      res.status(401).json({ error: 'تعذّر التحقق من هوية العضو.' });
      return;
    }
    if (decoded.email_verified === false) {
      res.status(403).json({ error: 'يرجى تأكيد بريدك الإلكتروني قبل ختم الزيارة.' });
      return;
    }
    uid = decoded.uid;
    callerName = typeof decoded.name === 'string' ? decoded.name.slice(0, 100) : '';
  } catch {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.' });
    return;
  }

  // 2. Validate payload strictly
  const body = parseRequestBody(req.body);
  if (!body) {
    res.status(400).json({ error: 'بيانات الطلب غير صالحة.' });
    return;
  }

  const targetType = body.targetType;
  const targetId = typeof body.targetId === 'string' ? body.targetId.trim() : '';
  const userLat = typeof body.lat === 'number' ? body.lat : Number(body.lat);
  const userLng = typeof body.lng === 'number' ? body.lng : Number(body.lng);
  const accuracy = typeof body.accuracy === 'number' ? body.accuracy : Number(body.accuracy);
  const qrToken = typeof body.qrToken === 'string' ? body.qrToken.trim() : '';

  if (targetType !== 'cafe' && targetType !== 'roastery') {
    res.status(400).json({ error: 'نوع المكان غير مدعوم لختم الزيارة.' });
    return;
  }
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetId)) {
    res.status(400).json({ error: 'معرّف المكان غير صالح.' });
    return;
  }
  if (qrToken && !/^[a-zA-Z0-9_-]{12,128}$/.test(qrToken)) {
    res.status(400).json({ error: 'صيغة رمز QR غير صالحة.' });
    return;
  }

  const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

  try {
    // 3. Load place document & verify status + coordinates
    const placeCollection = targetType === 'cafe' ? 'cafes' : 'roasteries';
    const placeSnap = await db.collection(placeCollection).doc(targetId).get();
    if (!placeSnap.exists) {
      res.status(404).json({ error: 'المكان غير موجود.' });
      return;
    }

    const placeData = placeSnap.data() || {};
    if (placeData.status && placeData.status !== 'approved') {
      res.status(403).json({ error: 'لا يمكن ختم الزيارة لمكان غير معتمد حالياً.' });
      return;
    }

    const placeLat = typeof placeData.lat === 'number' ? placeData.lat : NaN;
    const placeLng = typeof placeData.lng === 'number' ? placeData.lng : NaN;
    if (!Number.isFinite(placeLat) || !Number.isFinite(placeLng)) {
      res.status(400).json({
        error: 'إحداثيات هذا المكان غير مسجّلة على الخريطة بعد. لا يمكن التحقق من الزيارة قبل تحديد موقعه.',
      });
      return;
    }

    // 4. Enforce GPS accuracy (<= 100m) and proximity (<= 150m) (Rule 11.أ)
    // User coordinates are evaluated in-memory ONLY and NEVER persisted or logged (Rule 11.هـ).
    const proximity = validateVisitProximityAndAccuracy({
      userLat,
      userLng,
      accuracyMeters: accuracy,
      placeLat,
      placeLng,
    });
    if (!proximity.ok) {
      res.status(400).json({
        error: proximity.message,
        code: proximity.code,
        distanceMeters: proximity.distanceMeters,
        accuracyMeters: proximity.accuracyMeters,
      });
      return;
    }

    // 5. Verify optional QR code token (Rule 11.ب & 11.و)
    let qrVerified = false;
    if (qrToken) {
      const qrDocId = buildPlaceQrDocId(targetType, targetId);
      const qrSnap = await db.collection('place_qr_codes').doc(qrDocId).get();
      const storedToken = qrSnap.exists ? String(qrSnap.data()?.token || '') : '';
      if (!storedToken || !timingSafeTokenMatch(qrToken, storedToken)) {
        res.status(400).json({
          error: 'رمز QR غير صالح أو تم تجديده من قِبل المكان. امسح الرمز الحالي داخل المكان.',
          code: 'INVALID_QR',
        });
        return;
      }
      qrVerified = true;
    }

    // Resolve member's display name (non-PII) if available
    const memberPublicSnap = await db.collection('members_public').doc(uid).get().catch(() => null);
    const memberDisplayName =
      (memberPublicSnap?.exists && typeof memberPublicSnap.data()?.fullName === 'string'
        ? String(memberPublicSnap.data()?.fullName)
        : callerName) || 'عضو';

    const targetName = String(placeData.name || 'مكان').slice(0, 120);
    const governorate = String(placeData.governorate || placeData.city || 'بغداد').slice(0, 40);
    const verificationDocId = buildVisitVerificationDocId(targetType, targetId, uid);
    const verificationRef = db.collection('visit_verifications').doc(verificationDocId);
    const nowEpoch = Date.now();
    const stampedAt = getBaghdadNowIso();
    const stampId = `visit_${targetType}_${targetId}_${nowEpoch}`;
    const stampRef = db
      .collection('members_private')
      .doc(uid)
      .collection('passport_stamps')
      .doc(stampId);

    // 6. Enforce 12-hour cooldown & atomically persist verification outcome ONLY (Rule 11.ج & 11.هـ)
    const txResult = await db.runTransaction(async (tx) => {
      const verSnap = await tx.get(verificationRef);
      const verData = verSnap.exists ? verSnap.data() || {} : {};
      const lastVisitTs = verData.lastVisitAt instanceof Timestamp ? verData.lastVisitAt.toMillis() : null;
      const hasActiveHistory = verData.hasVerifiedVisit === true;

      if (hasActiveHistory && lastVisitTs) {
        const cooldown = checkVisitCooldown(lastVisitTs, nowEpoch);
        if (!cooldown.allowed) {
          return {
            cooldownBlocked: true as const,
            message: cooldown.message || 'يرجى الانتظار 12 ساعة بين كل ختم وآخر في نفس المكان.',
            remainingMs: cooldown.remainingMs,
          };
        }
      }

      const prevCount = typeof verData.visitCount === 'number' && verData.visitCount > 0 ? verData.visitCount : 0;
      const prevQrVerified = verData.hasQrVerifiedVisit === true;
      const nextCount = prevCount + 1;
      const nextQrVerified = prevQrVerified || qrVerified;
      const verifiedMethod = qrVerified ? 'qr_gps' : 'gps';

      // Save visit stamp without storing user coordinates (Rule 11.هـ)
      tx.set(stampRef, {
        ownerUid: uid,
        targetType,
        targetId,
        targetName,
        governorate,
        stampedAt,
        verifiedMethod,
        qrVerified,
        distanceMeters: proximity.distanceMeters,
        accuracyMeters: proximity.accuracyMeters,
        revoked: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      // Save deterministic verification index used by Firestore Rules for cafe_ratings & Top 10
      tx.set(verificationRef, {
        memberUid: uid,
        memberName: memberDisplayName.slice(0, 100),
        targetType,
        targetId,
        targetName,
        governorate,
        visitCount: nextCount,
        hasVerifiedVisit: true,
        hasQrVerifiedVisit: nextQrVerified,
        lastVisitAt: FieldValue.serverTimestamp(),
        lastStampedAt: stampedAt,
        latestStampId: stampId,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        cooldownBlocked: false as const,
        stamp: {
          id: stampId,
          ownerId: uid,
          targetType: targetType as VisitTargetType,
          targetId,
          targetName,
          governorate,
          stampedAt,
          verifiedMethod,
          qrVerified,
          distanceMeters: proximity.distanceMeters,
          accuracyMeters: proximity.accuracyMeters,
          revoked: false,
        },
        verification: {
          id: verificationDocId,
          memberUid: uid,
          memberName: memberDisplayName.slice(0, 100),
          targetType: targetType as VisitTargetType,
          targetId,
          targetName,
          governorate,
          visitCount: nextCount,
          hasVerifiedVisit: true,
          hasQrVerifiedVisit: nextQrVerified,
          lastStampedAt: stampedAt,
          latestStampId: stampId,
        },
      };
    });

    if (txResult.cooldownBlocked) {
      res.status(429).json({
        error: txResult.message,
        code: 'COOLDOWN_ACTIVE',
        remainingMs: txResult.remainingMs,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      qrVerified,
      stamp: txResult.stamp,
      verification: txResult.verification,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err || '');
    console.error('verify-visit error:', rawMsg);
    if (
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('Could not load the default credentials') ||
      rawMsg.includes('UNAUTHENTICATED') ||
      rawMsg.includes('invalid_grant')
    ) {
      res.status(503).json({
        ok: false,
        error: VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
        code: 'CHECKIN_UNAVAILABLE',
      });
      return;
    }
    res.status(500).json({ ok: false, error: 'حدث خطأ أثناء التحقق من الزيارة. حاول مجدداً.' });
  }
}
