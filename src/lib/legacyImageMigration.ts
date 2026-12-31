import {
  ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS,
  type LegacyImageMigrationCollection,
  listCollectionDocsForImageMigration,
  updateLegacyImageFieldInCloud,
} from '../data/firebaseSync';
import {
  uploadImageToBlob,
  verifyImageUrlOpens,
  type UploadImageEntityType,
} from './imageUpload';

export interface LegacyImageCandidate {
  key: string;
  collection: LegacyImageMigrationCollection;
  docId: string;
  label: string;
  field: string;
  arrayIndex?: number;
  entityType: UploadImageEntityType;
  dataUrl: string;
  alsoStoreThumb?: boolean;
}

export interface LegacyMigrationBatchProgress {
  totalFound: number;
  processed: number;
  migrated: number;
  failed: number;
  skipped: number;
  errors: Array<{ key: string; message: string }>;
}

const isLegacyBase64Image = (val: unknown): val is string =>
  typeof val === 'string' && /^data:image\/(webp|jpeg|jpg|png|gif);base64,/i.test(val.trim());

const COLLECTION_ENTITY_MAP: Record<LegacyImageMigrationCollection, UploadImageEntityType> = {
  roasteries: 'roastery',
  crops: 'crop',
  cafes: 'cafe',
  recipes: 'recipe',
  market_listings: 'market',
  members_public: 'member',
  posts: 'post',
};

const COLLECTION_IMAGE_FIELDS: Record<
  LegacyImageMigrationCollection,
  Array<{ field: string; isArray?: boolean; alsoStoreThumb?: boolean }>
> = {
  roasteries: [{ field: 'logoImage' }, { field: 'coverImage' }],
  crops: [{ field: 'photo', alsoStoreThumb: true }],
  cafes: [{ field: 'photo', alsoStoreThumb: true }],
  recipes: [{ field: 'photo', alsoStoreThumb: true }],
  market_listings: [{ field: 'photos', isArray: true }],
  members_public: [{ field: 'photo' }, { field: 'portfolioPhotos', isArray: true }],
  posts: [{ field: 'photo' }],
};

/**
 * Scans public Firestore collections for legacy `data:image/*;base64,...` fields.
 * Strictly excludes `ownership_claims` so private proof images are NEVER uploaded to public Blob storage.
 */
export async function scanLegacyBase64Images(): Promise<LegacyImageCandidate[]> {
  const candidates: LegacyImageCandidate[] = [];

  for (const col of ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS) {
    const docs = await listCollectionDocsForImageMigration(col);
    const fields = COLLECTION_IMAGE_FIELDS[col];
    const entityType = COLLECTION_ENTITY_MAP[col];

    for (const item of docs) {
      const displayName = String(
        item.data.name || item.data.title || item.data.fullName || item.id
      ).slice(0, 60);

      for (const spec of fields) {
        const raw = item.data[spec.field];
        if (spec.isArray) {
          if (!Array.isArray(raw)) continue;
          raw.forEach((entry, idx) => {
            if (isLegacyBase64Image(entry)) {
              candidates.push({
                key: `${col}/${item.id}/${spec.field}[${idx}]`,
                collection: col,
                docId: item.id,
                label: `${displayName} (${spec.field}#${idx + 1})`,
                field: spec.field,
                arrayIndex: idx,
                entityType,
                dataUrl: entry.trim(),
              });
            }
          });
        } else if (isLegacyBase64Image(raw)) {
          candidates.push({
            key: `${col}/${item.id}/${spec.field}`,
            collection: col,
            docId: item.id,
            label: `${displayName} (${spec.field})`,
            field: spec.field,
            entityType,
            dataUrl: raw.trim(),
            alsoStoreThumb: spec.alsoStoreThumb,
          });
        }
      }
    }
  }

  return candidates;
}

function dataUrlToFile(dataUrl: string, filenameBase: string): File {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('صيغة الصورة القديمة غير صالحة للنقل.');
  }
  const mime = match[1];
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  return new File([bytes], `${filenameBase}.${ext}`, { type: mime });
}

/**
 * Migrates a single candidate:
 * 1) Uploads compressed WebP (+ thumb) to Vercel Blob via `/api/upload-image`
 * 2) Verifies the new Blob URL actually opens in browser before touching Firestore
 * 3) Updates ONLY the migrated field in Firestore (never clears old data on failure)
 */
export async function migrateSingleLegacyImage(
  candidate: LegacyImageCandidate,
  currentArrayValue?: string[]
): Promise<{ url: string; thumbUrl: string }> {
  const file = dataUrlToFile(candidate.dataUrl, `${candidate.collection}-${candidate.docId}`);
  const uploaded = await uploadImageToBlob(file, {
    entityType: candidate.entityType,
    entityId: candidate.docId,
    maxDimension: candidate.field === 'logoImage' ? 600 : 1400,
  });

  // Rule ب.8: verify the new URL opens BEFORE overwriting old base64 in Firestore
  const opensOk = await verifyImageUrlOpens(uploaded.url);
  if (!opensOk) {
    throw new Error('تعذّر التحقق من فتح الرابط الجديد للصورة، تم الإبقاء على الصورة القديمة.');
  }

  if (candidate.arrayIndex !== undefined) {
    const nextArr = Array.isArray(currentArrayValue) ? [...currentArrayValue] : [];
    nextArr[candidate.arrayIndex] = uploaded.url;
    await updateLegacyImageFieldInCloud(candidate.collection, candidate.docId, {
      [candidate.field]: nextArr,
    });
  } else {
    const patch: Record<string, unknown> = {
      [candidate.field]: uploaded.url,
    };
    if (candidate.alsoStoreThumb && uploaded.thumbUrl) {
      patch.photoThumb = uploaded.thumbUrl;
    }
    await updateLegacyImageFieldInCloud(candidate.collection, candidate.docId, patch);
  }

  return uploaded;
}

/**
 * Runs a resumable batch migration over `candidates` starting from `startIndex` for up to `batchSize` items.
 */
export async function migrateLegacyImagesBatch(
  candidates: LegacyImageCandidate[],
  options: {
    startIndex: number;
    batchSize?: number;
    shouldStop?: () => boolean;
    onProgress?: (progress: LegacyMigrationBatchProgress, nextIndex: number) => void;
    initialProgress?: LegacyMigrationBatchProgress;
  }
): Promise<{ progress: LegacyMigrationBatchProgress; nextIndex: number; done: boolean }> {
  const batchSize = Math.max(1, Math.min(20, options.batchSize ?? 5));
  const progress: LegacyMigrationBatchProgress = options.initialProgress
    ? {
        ...options.initialProgress,
        errors: [...options.initialProgress.errors],
      }
    : {
        totalFound: candidates.length,
        processed: options.startIndex,
        migrated: 0,
        failed: 0,
        skipped: 0,
        errors: [],
      };

  const endIndex = Math.min(candidates.length, options.startIndex + batchSize);
  let cursor = options.startIndex;

  // Cache doc arrays when migrating array fields within the same batch
  const arrayFieldCache = new Map<string, string[]>();

  while (cursor < endIndex) {
    if (options.shouldStop?.()) break;
    const item = candidates[cursor];
    try {
      let currentArr: string[] | undefined;
      if (item.arrayIndex !== undefined) {
        const cacheKey = `${item.collection}/${item.docId}/${item.field}`;
        currentArr = arrayFieldCache.get(cacheKey);
        if (!currentArr) {
          const docs = await listCollectionDocsForImageMigration(item.collection);
          const found = docs.find((d) => d.id === item.docId);
          const rawArr = found?.data?.[item.field];
          currentArr = Array.isArray(rawArr) ? rawArr.map(String) : [];
          arrayFieldCache.set(cacheKey, currentArr);
        }
        if (!isLegacyBase64Image(currentArr[item.arrayIndex])) {
          progress.skipped += 1;
          progress.processed += 1;
          cursor += 1;
          options.onProgress?.({ ...progress, errors: [...progress.errors] }, cursor);
          continue;
        }
      }

      const uploaded = await migrateSingleLegacyImage(item, currentArr);
      if (item.arrayIndex !== undefined && currentArr) {
        currentArr[item.arrayIndex] = uploaded.url;
      }
      progress.migrated += 1;
    } catch (err) {
      progress.failed += 1;
      progress.errors.push({
        key: item.key,
        message: err instanceof Error ? err.message : 'فشل نقل الصورة',
      });
    }
    progress.processed += 1;
    cursor += 1;
    options.onProgress?.({ ...progress, errors: [...progress.errors] }, cursor);
  }

  return {
    progress,
    nextIndex: cursor,
    done: cursor >= candidates.length,
  };
}
