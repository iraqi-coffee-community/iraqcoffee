import { auth } from '../firebase';

/**
 * Client-side WebP dual-size compressor (400px thumb + 1400px full) & Vercel Blob uploader.
 * - ZERO Firebase Storage usage (Firebase remains strictly on Spark free plan).
 * - Compresses every public image in the browser into WebP (400px thumbnail & 1400px full).
 * - Sends to `/api/upload-image` with the signed-in user's Firebase ID token.
 * - `compressImageFile` is retained EXCLUSIVELY for private `ownership_claims.proofImage`
 *   which MUST stay inside private Firestore docs and NEVER be uploaded to the public Blob store.
 */

export const PUBLIC_IMAGE_FULL_MAX_PX = 1400;
export const PUBLIC_IMAGE_THUMB_MAX_PX = 400;
export const GRINDER_IMAGE_MAX_PX = 400;
export const GRINDER_IMAGE_MAX_BYTES = 40 * 1024; // 40 KB strict target (Item 16.ج)
export const MAX_CLIENT_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
export const BLOB_NOT_CONFIGURED_MESSAGE = 'مخزن الصور غير مربوط';

const MAX_PRIVATE_DATA_URL_CHARS = 185_000;
const MAX_PRIVATE_UPLOAD_BYTES = 135 * 1024;

export type PublicImageEntityType =
  | 'cafe'
  | 'roastery'
  | 'supplier'
  | 'crop'
  | 'recipe'
  | 'grinder'
  | 'post'
  | 'market'
  | 'member'
  | 'contest'
  | 'contest_entry'
  | 'lesson'
  | 'event';

export type UploadImageEntityType = PublicImageEntityType;

export interface UploadedBlobResult {
  url: string;
  thumbUrl: string;
}

export interface CompressedWebpPair {
  fullDataUrl: string;
  thumbDataUrl: string;
  fullBytes: number;
  thumbBytes: number;
  mime: string;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

function isSvgFile(file: File): boolean {
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();
  return type.includes('svg') || name.endsWith('.svg') || name.endsWith('.svgz');
}

function loadImageFromDataUrl(rawDataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!rawDataUrl.startsWith('data:image/') || rawDataUrl.startsWith('data:image/svg')) {
      reject(new Error('يرجى اختيار صورة صالحة (WebP أو JPEG أو PNG). ملفات SVG غير مسموحة.'));
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذّر قراءة الصورة المختارة.'));
    img.src = rawDataUrl;
  });
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; rawDataUrl: string }> {
  if (isSvgFile(file)) {
    return Promise.reject(new Error('ملفات SVG غير مسموحة. يرجى اختيار صورة WebP أو JPEG أو PNG.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const rawDataUrl = String(reader.result || '');
        const img = await loadImageFromDataUrl(rawDataUrl);
        resolve({ img, rawDataUrl });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function renderToCanvas(
  img: HTMLImageElement,
  maxWidth: number,
  maxHeight: number,
  backgroundColor: string
): HTMLCanvasElement {
  const natW = img.naturalWidth || img.width || 1;
  const natH = img.naturalHeight || img.height || 1;
  const ratio = Math.min(1, maxWidth / natW, maxHeight / natH);
  const width = Math.max(1, Math.round(natW * ratio));
  const height = Math.max(1, Math.round(natH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
  }
  return canvas;
}

function encodeCanvasPreferWebp(
  canvas: HTMLCanvasElement,
  quality: number
): { dataUrl: string; mime: string } {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return { dataUrl: webp, mime: 'image/webp' };
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), mime: 'image/jpeg' };
}

/**
 * Compresses a File or legacy `data:image/` string in the browser into TWO WebP sizes:
 * - Full: max 1400px
 * - Thumbnail: max 400px
 */
export async function compressImageToWebpPair(
  source: File | string,
  options: {
    fullMaxPx?: number;
    thumbMaxPx?: number;
    quality?: number;
    backgroundColor?: string;
  } = {}
): Promise<CompressedWebpPair> {
  const fullMaxPx = options.fullMaxPx ?? PUBLIC_IMAGE_FULL_MAX_PX;
  const thumbMaxPx = options.thumbMaxPx ?? PUBLIC_IMAGE_THUMB_MAX_PX;
  const initialQuality = options.quality ?? 0.82;
  const backgroundColor = options.backgroundColor ?? '#FFFFFF';

  if (typeof document === 'undefined') {
    throw new Error('ضغط الصور يتطلب بيئة المتصفح.');
  }

  const img =
    typeof source === 'string'
      ? await loadImageFromDataUrl(source)
      : (await loadImageFromFile(source)).img;

  const fullCanvas = renderToCanvas(img, fullMaxPx, fullMaxPx, backgroundColor);
  const thumbCanvas = renderToCanvas(img, thumbMaxPx, thumbMaxPx, backgroundColor);

  let q = initialQuality;
  let fullEncoded = encodeCanvasPreferWebp(fullCanvas, q);
  const thumbEncoded = encodeCanvasPreferWebp(thumbCanvas, 0.78);

  // Ensure total stays comfortably under the 4MB server cap
  while (
    estimateDataUrlBytes(fullEncoded.dataUrl) + estimateDataUrlBytes(thumbEncoded.dataUrl) >
      MAX_CLIENT_UPLOAD_BYTES - 128 * 1024 &&
    q > 0.45
  ) {
    q = Number((q - 0.08).toFixed(2));
    fullEncoded = encodeCanvasPreferWebp(fullCanvas, q);
  }

  const fullBytes = estimateDataUrlBytes(fullEncoded.dataUrl);
  const thumbBytes = estimateDataUrlBytes(thumbEncoded.dataUrl);
  if (fullBytes + thumbBytes > MAX_CLIENT_UPLOAD_BYTES) {
    throw new Error('حجم الصورة يتجاوز الحد الأقصى المسموح به (4 ميغابايت).');
  }

  return {
    fullDataUrl: fullEncoded.dataUrl,
    thumbDataUrl: thumbEncoded.dataUrl,
    fullBytes,
    thumbBytes,
    mime: fullEncoded.mime,
  };
}

/**
 * Uploads a public image to Vercel Blob via `/api/upload-image` (WebP 1400px + 400px).
 * NEVER use this for ownership proof documents (`ownership_claims.proofImage`).
 */
export async function uploadImageToBlob(
  source: File | string,
  target: {
    entityType: PublicImageEntityType;
    entityId?: string;
    isNewSubmission?: boolean;
    backgroundColor?: string;
    maxDimension?: number;
  }
): Promise<UploadedBlobResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول أولاً لرفع الصور.');
  }

  const compressed = await compressImageToWebpPair(source, {
    fullMaxPx: target.maxDimension ?? PUBLIC_IMAGE_FULL_MAX_PX,
    thumbMaxPx: PUBLIC_IMAGE_THUMB_MAX_PX,
    quality: 0.82,
    backgroundColor: target.backgroundColor ?? '#FFFFFF',
  });

  const idToken = await currentUser.getIdToken();
  const resp = await fetch('/api/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      entityType: target.entityType,
      entityId: target.entityId || '',
      isNewSubmission: target.isNewSubmission === true,
      fullBase64: compressed.fullDataUrl,
      thumbBase64: compressed.thumbDataUrl,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    url?: string;
    thumbUrl?: string;
    error?: string;
    code?: string;
  };

  if (!resp.ok || !data.ok || !data.url) {
    throw new Error(data.error || 'تعذّر رفع الصورة حالياً. حاول مجدداً.');
  }

  return {
    url: data.url,
    thumbUrl: data.thumbUrl || data.url,
  };
}

/**
 * Compresses a grinder photo to WebP width <= 400px and size < 40KB (Item 16.ج).
 */
export async function compressGrinderImageToWebp(
  source: File | string,
  backgroundColor = '#FFFFFF'
): Promise<{ dataUrl: string; bytes: number; mime: string }> {
  if (typeof document === 'undefined') {
    throw new Error('ضغط الصور يتطلب بيئة المتصفح.');
  }

  const img =
    typeof source === 'string'
      ? await loadImageFromDataUrl(source)
      : (await loadImageFromFile(source)).img;

  let maxDim = GRINDER_IMAGE_MAX_PX;
  let canvas = renderToCanvas(img, maxDim, maxDim, backgroundColor);
  let q = 0.78;
  let encoded = encodeCanvasPreferWebp(canvas, q);
  let bytes = estimateDataUrlBytes(encoded.dataUrl);

  while (bytes >= GRINDER_IMAGE_MAX_BYTES && q > 0.32) {
    q = Number((q - 0.08).toFixed(2));
    encoded = encodeCanvasPreferWebp(canvas, q);
    bytes = estimateDataUrlBytes(encoded.dataUrl);
  }

  let resizeStep = 0;
  while (bytes >= GRINDER_IMAGE_MAX_BYTES && maxDim > 200 && resizeStep < 4) {
    maxDim = Math.max(200, Math.round(maxDim * 0.82));
    canvas = renderToCanvas(img, maxDim, maxDim, backgroundColor);
    encoded = encodeCanvasPreferWebp(canvas, Math.max(0.35, q));
    bytes = estimateDataUrlBytes(encoded.dataUrl);
    resizeStep++;
  }

  if (bytes >= GRINDER_IMAGE_MAX_BYTES) {
    throw new Error('تعذّر ضغط صورة الطاحونة لأقل من 40 كيلوبايت. يرجى اختيار صورة أبسط.');
  }

  return { dataUrl: encoded.dataUrl, bytes, mime: encoded.mime };
}

/**
 * Uploads a grinder photo compressed strictly to WebP <= 400px & < 40KB (Admin manage_content only).
 */
export async function uploadGrinderImageToBlob(
  source: File | string,
  grinderId: string
): Promise<UploadedBlobResult & { bytes: number }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('يجب تسجيل الدخول أولاً لرفع الصور.');
  }

  const compressed = await compressGrinderImageToWebp(source);
  const idToken = await currentUser.getIdToken();
  const resp = await fetch('/api/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      entityType: 'grinder',
      entityId: grinderId || 'new',
      isNewSubmission: false,
      fullBase64: compressed.dataUrl,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    url?: string;
    thumbUrl?: string;
    error?: string;
  };

  if (!resp.ok || !data.ok || !data.url) {
    throw new Error(data.error || 'تعذّر رفع صورة الطاحونة حالياً.');
  }

  return {
    url: data.url,
    thumbUrl: data.thumbUrl || data.url,
    bytes: compressed.bytes,
  };
}

/**
 * Checks whether Vercel Blob (`BLOB_STORE_ID`) is bound on the server (for Admin status banner).
 */
export async function checkBlobStorageStatus(): Promise<{ configured: boolean; message: string }> {
  try {
    const resp = await fetch('/api/upload-image', { method: 'GET', cache: 'no-store' });
    const data = (await resp.json().catch(() => ({}))) as {
      configured?: boolean;
      message?: string;
    };
    if (typeof data.configured === 'boolean') {
      return {
        configured: data.configured,
        message: data.message || (data.configured ? 'مخزن الصور مربوط' : BLOB_NOT_CONFIGURED_MESSAGE),
      };
    }
    return { configured: false, message: BLOB_NOT_CONFIGURED_MESSAGE };
  } catch {
    return { configured: false, message: BLOB_NOT_CONFIGURED_MESSAGE };
  }
}

/**
 * Verifies that a newly uploaded Blob URL actually opens and renders an image
 * before overwriting/removing legacy base64 in Firestore (Rule ب.8).
 */
export function verifyImageUrlOpens(url: string, timeoutMs = 10_000): Promise<boolean> {
  if (!url || !/^https?:\/\//i.test(url)) return Promise.resolve(false);
  if (typeof Image === 'undefined') return Promise.resolve(true);

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    img.onload = () => done((img.naturalWidth || img.width) > 0);
    img.onerror = () => done(false);
    img.src = url;
  });
}

/**
 * PRIVATE-ONLY compressed data URL helper.
 * Used EXCLUSIVELY for `ownership_claims.proofImage` so sensitive verification documents
 * stay strictly inside private Firestore docs (readable ONLY by applicant & admins)
 * and NEVER touch the public Vercel Blob store.
 */
export async function compressImageFile(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number; backgroundColor?: string } = {}
): Promise<string> {
  const maxWidth = options.maxWidth ?? 900;
  const maxHeight = options.maxHeight ?? 900;
  const initialQuality = options.quality ?? 0.78;
  const backgroundColor = options.backgroundColor ?? '#FFFFFF';

  if (isSvgFile(file)) {
    throw new Error('ملفات SVG غير مسموحة. يرجى اختيار صورة WebP أو JPEG أو PNG.');
  }

  if (typeof document === 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
      reader.readAsDataURL(file);
    });
  }

  const { img, rawDataUrl } = await loadImageFromFile(file);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH) return rawDataUrl;

  let width = Math.max(1, Math.round(natW * Math.min(1, maxWidth / natW, maxHeight / natH)));
  let height = Math.max(1, Math.round(natH * Math.min(1, maxWidth / natW, maxHeight / natH)));

  let canvas = renderToCanvas(img, width, height, backgroundColor);
  const supportsWebp = canvas.toDataURL('image/webp', 0.7).startsWith('data:image/webp');
  const mime = supportsWebp ? 'image/webp' : 'image/jpeg';

  let q = initialQuality;
  let out = canvas.toDataURL(mime, q);

  while ((estimateDataUrlBytes(out) > MAX_PRIVATE_UPLOAD_BYTES || out.length > MAX_PRIVATE_DATA_URL_CHARS) && q > 0.45) {
    q = Number((q - 0.08).toFixed(2));
    out = canvas.toDataURL(mime, q);
  }

  let attempts = 0;
  while (
    (estimateDataUrlBytes(out) > MAX_PRIVATE_UPLOAD_BYTES || out.length > MAX_PRIVATE_DATA_URL_CHARS) &&
    width > 240 &&
    height > 240 &&
    attempts < 6
  ) {
    width = Math.max(240, Math.round(width * 0.78));
    height = Math.max(240, Math.round(height * 0.78));
    canvas = renderToCanvas(img, width, height, backgroundColor);
    out = canvas.toDataURL(mime, Math.max(0.52, q));
    attempts++;
  }

  return out;
}
