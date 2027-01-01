/**
 * Pure server-side image payload validation (magic bytes + 4MB limit + SVG rejection).
 * Zero external dependencies so it runs identically in Vercel Functions, Express, and unit tests.
 */

export const MAX_UPLOAD_REQUEST_BYTES = 4 * 1024 * 1024; // 4 MB

export type AllowedImageMime = 'image/webp' | 'image/jpeg' | 'image/png';

export interface MagicByteResult {
  valid: boolean;
  mime?: AllowedImageMime;
  ext?: 'webp' | 'jpg' | 'png';
  error?: string;
}

/**
 * Inspects real magic bytes of an uploaded buffer.
 * - Accepts ONLY WebP, JPEG, PNG.
 * - Strictly rejects SVG, XML, HTML, scripts, PDFs, or unknown binaries.
 */
export function detectImageMimeFromMagicBytes(buf: Uint8Array): MagicByteResult {
  if (!buf || buf.length < 12) {
    return { valid: false, error: 'ملف الصورة غير صالح أو تالف.' };
  }

  // Explicitly detect and reject SVG/XML/HTML text payloads
  const headAscii = Buffer.from(buf.subarray(0, Math.min(buf.length, 256)))
    .toString('utf8')
    .trimStart()
    .toLowerCase();
  if (
    headAscii.startsWith('<svg') ||
    headAscii.startsWith('<?xml') ||
    headAscii.startsWith('<!doctype svg') ||
    headAscii.startsWith('<html') ||
    headAscii.includes('<svg')
  ) {
    return { valid: false, error: 'ملفات SVG غير مسموحة. يرجى رفع صورة WebP أو JPEG أو PNG فقط.' };
  }

  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { valid: true, mime: 'image/webp', ext: 'webp' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { valid: true, mime: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { valid: true, mime: 'image/png', ext: 'png' };
  }

  return {
    valid: false,
    error: 'نوع الملف غير مدعوم. يُسمح فقط بصور WebP وJPEG وPNG.',
  };
}

/**
 * Decodes either a raw base64 string or a data URL (`data:image/...;base64,...`) into a Buffer.
 */
export function decodeBase64Payload(input: string): Buffer | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  const trimmed = input.trim();
  const commaIdx = trimmed.indexOf(',');
  const rawBase64 = trimmed.startsWith('data:') && commaIdx >= 0 ? trimmed.slice(commaIdx + 1) : trimmed;
  if (!rawBase64 || rawBase64.length > Math.ceil((MAX_UPLOAD_REQUEST_BYTES * 4) / 3) + 1024) {
    return null;
  }
  // Reject non-base64 characters
  if (!/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
    return null;
  }
  try {
    const buf = Buffer.from(rawBase64, 'base64');
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

export const FORBIDDEN_PUBLIC_BLOB_ENTITY_TYPES = new Set([
  'ownership_claim',
  'ownership_claims',
  'proof',
  'proof_image',
  'proof_document',
  'ownership_proof',
  'private',
]);

export const MAX_GRINDER_IMAGE_BYTES = 40 * 1024; // 40 KB strict cap for grinder photos (16.ج)

export const ALLOWED_PUBLIC_BLOB_ENTITY_TYPES = new Set([
  'cafe',
  'roastery',
  'supplier',
  'crop',
  'recipe',
  'grinder',
  'post',
  'market',
  'member',
  'contest',
  'contest_entry',
  'lesson',
  'event',
]);

export function sanitizePathSegment(input: string, fallback = 'item'): string {
  const cleaned = (input || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || fallback;
}
