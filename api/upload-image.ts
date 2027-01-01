import { put } from '@vercel/blob';
import {
  authorizeImageUploadViaFirestoreRest,
  verifyFirebaseIdTokenViaJwks,
  type UploadAuthorizationTarget,
  type VerifiedFirebaseUser,
} from './_lib/firebaseAuthRest.js';
import {
  ALLOWED_PUBLIC_BLOB_ENTITY_TYPES,
  decodeBase64Payload,
  detectImageMimeFromMagicBytes,
  FORBIDDEN_PUBLIC_BLOB_ENTITY_TYPES,
  MAX_GRINDER_IMAGE_BYTES,
  MAX_UPLOAD_REQUEST_BYTES,
  sanitizePathSegment,
} from './_lib/imageValidation.js';

export const BLOB_NOT_CONFIGURED_MESSAGE = 'مخزن الصور غير مربوط';

export interface UploadApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface UploadApiResponse {
  status: (code: number) => UploadApiResponse;
  json: (data: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

export interface UploadImageDeps {
  getBlobStoreId?: () => string;
  verifyToken?: (token: string) => Promise<VerifiedFirebaseUser>;
  authorize?: (
    user: VerifiedFirebaseUser,
    idToken: string,
    target: UploadAuthorizationTarget
  ) => Promise<{ authorized: boolean; reason?: string }>;
  putBlob?: (
    pathname: string,
    body: Buffer,
    options: {
      access: 'public';
      addRandomSuffix: boolean;
      contentType: string;
      cacheControlMaxAge: number;
    }
  ) => Promise<{ url: string }>;
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0] || '';
  return typeof direct === 'string' ? direct : '';
}

function extractBearerToken(headers: Record<string, string | string[] | undefined>): string {
  const auth = getHeaderString(headers, 'authorization').trim();
  if (!auth.toLowerCase().startsWith('bearer ')) return '';
  return auth.slice(7).trim();
}

/**
 * Factory for `/api/upload-image` (supports Vercel Blob OIDC without BLOB_READ_WRITE_TOKEN
 * and full dependency injection for deterministic unit tests).
 */
export function createUploadImageHandler(deps: UploadImageDeps = {}) {
  const getBlobStoreId = deps.getBlobStoreId ?? (() => (process.env.BLOB_STORE_ID || '').trim());
  const verifyToken = deps.verifyToken ?? verifyFirebaseIdTokenViaJwks;
  const authorize = deps.authorize ?? authorizeImageUploadViaFirestoreRest;
  const putBlob =
    deps.putBlob ??
    ((pathname, body, options) =>
      // Vercel Blob >= 2.5.0 uses Vercel OIDC automatically when BLOB_STORE_ID is bound — NO token passed.
      put(pathname, body, options));

  return async function uploadImageHandler(req: UploadApiRequest, res: UploadApiResponse) {
    res.setHeader?.('Cache-Control', 'no-store');

    const storeId = getBlobStoreId();

    // Status probe for Admin UI (Rule ب.10)
    if (req.method === 'GET') {
      const configured = Boolean(storeId);
      res.status(200).json({
        ok: true,
        configured,
        message: configured ? 'مخزن الصور مربوط وجاهز' : BLOB_NOT_CONFIGURED_MESSAGE,
      });
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'الطريقة غير مدعومة.' });
      return;
    }

    // 1. Check Content-Length against 4MB cap before parsing
    const contentLengthHeader = getHeaderString(req.headers, 'content-length');
    const declaredLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
    if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_REQUEST_BYTES + 1024 * 1024 * 2) {
      // Base64 overhead tolerance on wire; exact binary check follows below
      res.status(413).json({
        ok: false,
        code: 'FILE_TOO_LARGE',
        error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (4 ميغابايت).',
      });
      return;
    }

    // 2. Verify Firebase ID Token via Google JWKS (no Admin SDK)
    const idToken = extractBearerToken(req.headers);
    if (!idToken) {
      res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'يجب تسجيل الدخول أولاً.' });
      return;
    }

    let user: VerifiedFirebaseUser;
    try {
      user = await verifyToken(idToken);
    } catch {
      res.status(401).json({
        ok: false,
        code: 'INVALID_TOKEN',
        error: 'انتهت جلسة تسجيل الدخول أو أن الرمز غير صالح.',
      });
      return;
    }

    // 3. Parse & validate request body
    let bodyObj: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        bodyObj = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        res.status(400).json({ ok: false, error: 'صيغة الطلب غير صالحة.' });
        return;
      }
    } else if (req.body && typeof req.body === 'object') {
      bodyObj = req.body as Record<string, unknown>;
    }

    const entityType = typeof bodyObj.entityType === 'string' ? bodyObj.entityType.trim().toLowerCase() : '';
    const entityId = typeof bodyObj.entityId === 'string' ? bodyObj.entityId.trim() : '';
    const isNewSubmission = bodyObj.isNewSubmission === true;

    // Strictly forbid uploading private ownership proof documents to the public Blob store (Rule ب.7)
    if (FORBIDDEN_PUBLIC_BLOB_ENTITY_TYPES.has(entityType)) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN_PRIVATE_DOCUMENT',
        error: 'وثائق إثبات الملكية خاصة وممنوع رفعها إلى مخزن الصور العام.',
      });
      return;
    }

    if (!ALLOWED_PUBLIC_BLOB_ENTITY_TYPES.has(entityType)) {
      res.status(400).json({ ok: false, code: 'INVALID_ENTITY_TYPE', error: 'نوع الوجهة غير صالح.' });
      return;
    }

    // 4. Verify user authorization via Firestore REST API using caller's own ID token (Rule ب.4)
    const authz = await authorize(user, idToken, { entityType, entityId, isNewSubmission });
    if (!authz.authorized) {
      res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        error: authz.reason || 'ليس لديك صلاحية لرفع صور لهذا العنصر.',
      });
      return;
    }

    // 5. Decode and validate real file magic bytes + 4MB cap (Rule ب.5)
    const fullBase64 = typeof bodyObj.fullBase64 === 'string' ? bodyObj.fullBase64 : '';
    const thumbBase64 = typeof bodyObj.thumbBase64 === 'string' ? bodyObj.thumbBase64 : '';

    if (!fullBase64) {
      res.status(400).json({ ok: false, code: 'MISSING_IMAGE', error: 'ملف الصورة مطلوب.' });
      return;
    }

    const fullBuf = decodeBase64Payload(fullBase64);
    if (!fullBuf) {
      // Could be oversized base64 or corrupted
      if (fullBase64.length > Math.ceil((MAX_UPLOAD_REQUEST_BYTES * 4) / 3)) {
        res.status(413).json({
          ok: false,
          code: 'FILE_TOO_LARGE',
          error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (4 ميغابايت).',
        });
        return;
      }
      res.status(400).json({ ok: false, code: 'INVALID_IMAGE', error: 'بيانات الصورة غير صالحة.' });
      return;
    }

    const thumbBuf = thumbBase64 ? decodeBase64Payload(thumbBase64) : null;
    if (thumbBase64 && !thumbBuf) {
      res.status(400).json({ ok: false, code: 'INVALID_THUMB', error: 'بيانات الصورة المصغّرة غير صالحة.' });
      return;
    }

    const totalDecodedBytes = fullBuf.length + (thumbBuf ? thumbBuf.length : 0);
    if (totalDecodedBytes > MAX_UPLOAD_REQUEST_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'FILE_TOO_LARGE',
        error: 'حجم الصورة يتجاوز الحد الأقصى المسموح به (4 ميغابايت).',
      });
      return;
    }

    if (entityType === 'grinder' && fullBuf.length > MAX_GRINDER_IMAGE_BYTES) {
      res.status(413).json({
        ok: false,
        code: 'GRINDER_IMAGE_TOO_LARGE',
        error: 'صورة الطاحونة يجب أن تكون أقل من 40 كيلوبايت وبعرض 400 بكسل.',
      });
      return;
    }

    const fullMagic = detectImageMimeFromMagicBytes(fullBuf);
    if (!fullMagic.valid || !fullMagic.mime || !fullMagic.ext) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_FILE_TYPE',
        error: fullMagic.error || 'نوع الملف غير مدعوم.',
      });
      return;
    }

    let thumbMagic: ReturnType<typeof detectImageMimeFromMagicBytes> | null = null;
    if (thumbBuf) {
      thumbMagic = detectImageMimeFromMagicBytes(thumbBuf);
      if (!thumbMagic.valid || !thumbMagic.mime || !thumbMagic.ext) {
        res.status(400).json({
          ok: false,
          code: 'INVALID_FILE_TYPE',
          error: thumbMagic.error || 'نوع الصورة المصغّرة غير مدعوم.',
        });
        return;
      }
    }

    // 6. Verify BLOB_STORE_ID is bound on Vercel (Rule ب.10)
    if (!storeId) {
      res.status(503).json({
        ok: false,
        code: 'BLOB_NOT_CONFIGURED',
        error: BLOB_NOT_CONFIGURED_MESSAGE,
      });
      return;
    }

    // 7. Upload full (1400px) and thumbnail (400px) to Vercel Blob with unique names & 1-year cache
    const folder = sanitizePathSegment(entityType, 'media');
    const safeTargetId = sanitizePathSegment(entityId || user.uid, 'item');
    const stamp = Date.now();
    const fullPath = `${folder}/${safeTargetId}/${stamp}_full.${fullMagic.ext}`;

    try {
      const fullUpload = await putBlob(fullPath, fullBuf, {
        access: 'public',
        addRandomSuffix: true,
        contentType: fullMagic.mime,
        cacheControlMaxAge: 31536000,
      });

      let thumbUrl = fullUpload.url;
      if (thumbBuf && thumbMagic?.mime && thumbMagic?.ext) {
        const thumbPath = `${folder}/${safeTargetId}/${stamp}_thumb.${thumbMagic.ext}`;
        const thumbUpload = await putBlob(thumbPath, thumbBuf, {
          access: 'public',
          addRandomSuffix: true,
          contentType: thumbMagic.mime,
          cacheControlMaxAge: 31536000,
        });
        thumbUrl = thumbUpload.url;
      }

      res.status(200).json({
        ok: true,
        url: fullUpload.url,
        thumbUrl,
        contentType: fullMagic.mime,
      });
    } catch (err) {
      console.error('Vercel Blob put() failed:', err);
      res.status(502).json({
        ok: false,
        code: 'BLOB_UPLOAD_FAILED',
        error: 'تعذّر رفع الصورة إلى مخزن الصور حالياً. حاول مجدداً.',
      });
    }
  };
}

export default createUploadImageHandler();
