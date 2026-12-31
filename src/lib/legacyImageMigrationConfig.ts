import type { UploadImageEntityType } from './imageUpload';

/**
 * Pure configuration and scan orchestration for Super Admin legacy base64 image migration (Rule ب.8).
 * Zero Firebase SDK imports so it is directly unit-testable in Node.
 */
export const ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS = [
  'roasteries',
  'crops',
  'cafes',
  'recipes',
  'market_listings',
  'members_public',
  'posts',
] as const;

export type LegacyImageMigrationCollection =
  (typeof ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS)[number];

export interface LegacyImageMigrationListFilter {
  field: string;
  op: '>' | '>=' | '==' | 'in';
  value: string | number | readonly string[];
}

/**
 * Exact Firestore `where(...)` constraints required by `firestore.rules` `allow list`
 * for each public collection scanned by `listCollectionDocsForImageMigration`.
 * - `roasteries`, `cafes`, `market_listings`: admin `allow list` requires no `where` clause (`null`).
 * - `crops`, `recipes`, `members_public`, `posts`: rules require a matching `where` constraint.
 */
export const LEGACY_IMAGE_MIGRATION_LIST_FILTERS: Record<
  LegacyImageMigrationCollection,
  LegacyImageMigrationListFilter | null
> = {
  roasteries: null,
  crops: { field: 'name', op: '>', value: '' },
  cafes: null,
  recipes: { field: 'doseGrams', op: '>', value: 0 },
  market_listings: null,
  members_public: { field: 'points', op: '>=', value: 0 },
  posts: { field: 'content', op: '>', value: '' },
};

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

export interface LegacyImageScanFailure {
  collection: LegacyImageMigrationCollection;
  message: string;
}

export interface LegacyImageScanResult {
  candidates: LegacyImageCandidate[];
  failedCollections: LegacyImageScanFailure[];
}

export const isLegacyBase64Image = (val: unknown): val is string =>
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

export function extractReadableMigrationError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || 'خطأ غير معروف');
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
  } catch {
    // plain text error
  }
  return raw.trim() || 'خطأ غير معروف';
}

/**
 * Scans all allowed public collections for legacy base64 data URLs.
 * If one collection fails, records `{ collection, message }` and continues scanning the rest.
 */
export async function scanLegacyBase64ImagesWithFetcher(
  listCollectionDocs: (
    col: LegacyImageMigrationCollection
  ) => Promise<Array<{ id: string; data: Record<string, unknown> }>>
): Promise<LegacyImageScanResult> {
  const candidates: LegacyImageCandidate[] = [];
  const failedCollections: LegacyImageScanFailure[] = [];

  for (const col of ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS) {
    let docs: Array<{ id: string; data: Record<string, unknown> }>;
    try {
      docs = await listCollectionDocs(col);
    } catch (err) {
      failedCollections.push({
        collection: col,
        message: extractReadableMigrationError(err),
      });
      continue;
    }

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

  return { candidates, failedCollections };
}
