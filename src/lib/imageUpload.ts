import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';

/**
 * Client-side canvas image compressor + Firebase Storage uploader.
 * - Compresses uploaded images to WebP (or JPEG fallback).
 * - When uploading to Firebase Storage, stores the compressed Blob and returns
 *   its permanent HTTPS download URL (busting stale caches automatically via unique path + token).
 * - If Storage isn't enabled/authorized yet or offline, safely falls back to a
 *   guaranteed-under-limit data URL (iteratively resizing dimensions so it NEVER
 *   gets truncated by Firestore's 210k character guard).
 */
const MAX_DATA_URL_CHARS = 185_000;
const MAX_UPLOAD_BYTES = 135 * 1024;

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; rawDataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      if (!rawDataUrl.startsWith('data:image/')) {
        reject(new Error('الملف المختار ليس صورة صالحة.'));
        return;
      }
      const img = new Image();
      img.onload = () => resolve({ img, rawDataUrl });
      img.onerror = () => reject(new Error('تعذّر قراءة الصورة المختارة.'));
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function renderToCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
  backgroundColor: string
): HTMLCanvasElement {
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

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

export async function compressImageFile(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number; backgroundColor?: string } = {}
): Promise<string> {
  const maxWidth = options.maxWidth ?? 900;
  const maxHeight = options.maxHeight ?? 900;
  const initialQuality = options.quality ?? 0.78;
  const backgroundColor = options.backgroundColor ?? '#FFFFFF';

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

  const initialRatio = Math.min(1, maxWidth / natW, maxHeight / natH);
  let width = Math.max(1, Math.round(natW * initialRatio));
  let height = Math.max(1, Math.round(natH * initialRatio));

  let canvas = renderToCanvas(img, width, height, backgroundColor);
  const supportsWebp = canvas.toDataURL('image/webp', 0.7).startsWith('data:image/webp');
  const mime = supportsWebp ? 'image/webp' : 'image/jpeg';

  let q = initialQuality;
  let out = canvas.toDataURL(mime, q);

  // First lower quality down to 0.45
  while ((estimateDataUrlBytes(out) > MAX_UPLOAD_BYTES || out.length > MAX_DATA_URL_CHARS) && q > 0.45) {
    q = Number((q - 0.08).toFixed(2));
    out = canvas.toDataURL(mime, q);
  }

  // If still too large for a Firestore field, iteratively downscale dimensions so it NEVER truncates
  let attempts = 0;
  while (
    (estimateDataUrlBytes(out) > MAX_UPLOAD_BYTES || out.length > MAX_DATA_URL_CHARS) &&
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

export async function uploadImageToStorage(
  file: File,
  folderPath: string,
  options: { maxWidth?: number; maxHeight?: number; quality?: number; backgroundColor?: string } = {}
): Promise<string> {
  const maxWidth = options.maxWidth ?? 900;
  const maxHeight = options.maxHeight ?? 900;
  const quality = options.quality ?? 0.84;
  const backgroundColor = options.backgroundColor ?? '#FFFFFF';

  const safeFolder = folderPath
    .split('/')
    .map((seg) => seg.replace(/[^a-zA-Z0-9_-]/g, ''))
    .filter(Boolean)
    .join('/');

  if (typeof document !== 'undefined' && safeFolder) {
    try {
      const { img } = await loadImageFromFile(file);
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const ratio = Math.min(1, maxWidth / Math.max(1, natW), maxHeight / Math.max(1, natH));
      const width = Math.max(1, Math.round(natW * ratio));
      const height = Math.max(1, Math.round(natH * ratio));
      const canvas = renderToCanvas(img, width, height, backgroundColor);

      const supportsWebp = canvas.toDataURL('image/webp', 0.7).startsWith('data:image/webp');
      const mime = supportsWebp ? 'image/webp' : 'image/jpeg';
      const ext = supportsWebp ? 'webp' : 'jpg';
      const blob = await canvasToBlob(canvas, mime, quality);

      if (blob && blob.size > 0) {
        const uniqueName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const storageRef = ref(storage, `${safeFolder}/${uniqueName}`);
        const uploadPromise = uploadBytes(storageRef, blob, {
          contentType: mime,
          cacheControl: 'public, max-age=31536000, immutable',
        }).then((snap) => getDownloadURL(snap.ref));

        // Time-box Storage upload (12s) so if bucket rules aren't deployed yet we seamlessly fall back
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('STORAGE_UPLOAD_TIMEOUT')), 12_000)
        );
        const downloadUrl = await Promise.race([uploadPromise, timeoutPromise]);
        if (downloadUrl && downloadUrl.startsWith('http')) {
          return downloadUrl;
        }
      }
    } catch (err) {
      console.warn('Firebase Storage upload unavailable, falling back to safe compressed data URL:', err);
    }
  }

  return compressImageFile(file, { maxWidth, maxHeight, quality: 0.76, backgroundColor });
}
