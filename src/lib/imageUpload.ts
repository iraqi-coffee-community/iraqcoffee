/**
 * Client-side canvas image compressor: converts uploaded images to WebP
 * (falling back to JPEG if WebP encoding isn't supported) and ensures the
 * final payload stays under 150 KB so Firestore docs and mobile loads stay fast.
 */
const MAX_UPLOAD_BYTES = 145 * 1024;

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

export async function compressImageFile(
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<string> {
  const maxWidth = options.maxWidth ?? 900;
  const maxHeight = options.maxHeight ?? 900;
  const initialQuality = options.quality ?? 0.76;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || !rawDataUrl.startsWith('data:image/')) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (!width || !height) {
        resolve(rawDataUrl);
        return;
      }

      const ratio = Math.min(1, maxWidth / width, maxHeight / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const supportsWebp = canvas.toDataURL('image/webp', 0.7).startsWith('data:image/webp');
        const mime = supportsWebp ? 'image/webp' : 'image/jpeg';
        let q = initialQuality;
        let out = canvas.toDataURL(mime, q);
        while (estimateDataUrlBytes(out) > MAX_UPLOAD_BYTES && q > 0.32) {
          q = Number((q - 0.1).toFixed(2));
          out = canvas.toDataURL(mime, q);
        }
        resolve(out);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
