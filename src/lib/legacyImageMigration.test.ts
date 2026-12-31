import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS,
  LEGACY_IMAGE_MIGRATION_LIST_FILTERS,
  scanLegacyBase64ImagesWithFetcher,
  type LegacyImageMigrationCollection,
} from './legacyImageMigrationConfig';

test('Legacy image migration: every collection requiring a Firestore allow-list filter has the exact where clause', () => {
  // Exact collections requiring where clauses per firestore.rules
  assert.deepEqual(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.crops, {
    field: 'name',
    op: '>',
    value: '',
  });
  assert.deepEqual(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.recipes, {
    field: 'doseGrams',
    op: '>',
    value: 0,
  });
  assert.deepEqual(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.members_public, {
    field: 'points',
    op: '>=',
    value: 0,
  });
  assert.deepEqual(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.posts, {
    field: 'content',
    op: '>',
    value: '',
  });

  // Collections covered by admin allow-list without a where clause stay null
  assert.equal(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.roasteries, null);
  assert.equal(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.cafes, null);
  assert.equal(LEGACY_IMAGE_MIGRATION_LIST_FILTERS.market_listings, null);

  // Every allowed collection has an explicit entry in the filter map
  assert.deepEqual(
    Object.keys(LEGACY_IMAGE_MIGRATION_LIST_FILTERS).sort(),
    [...ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS].sort()
  );
  // Private ownership_claims is strictly excluded
  assert.equal(
    (ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS as readonly string[]).includes('ownership_claims'),
    false
  );
});

test('Legacy image migration: if one collection fails, scan continues remaining collections and reports failed collection + reason', async () => {
  const visited: LegacyImageMigrationCollection[] = [];
  const fakeDataUrl = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';

  const result = await scanLegacyBase64ImagesWithFetcher(async (col) => {
    visited.push(col);
    if (col === 'crops') {
      throw new Error('FirebaseError: Missing or insufficient permissions (permission-denied)');
    }
    if (col === 'roasteries') {
      return [{ id: 'r1', data: { name: 'محمصة طن بن', logoImage: fakeDataUrl } }];
    }
    if (col === 'posts') {
      return [{ id: 'p1', data: { content: 'منشور', photo: fakeDataUrl } }];
    }
    return [];
  });

  // All 7 collections were attempted despite crops failing
  assert.deepEqual(visited, [...ALLOWED_LEGACY_IMAGE_MIGRATION_COLLECTIONS]);

  // Candidates from collections both BEFORE and AFTER the failure were collected
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates[0].collection, 'roasteries');
  assert.equal(result.candidates[1].collection, 'posts');

  // Exact failed collection name and reason are reported
  assert.equal(result.failedCollections.length, 1);
  assert.equal(result.failedCollections[0].collection, 'crops');
  assert.match(result.failedCollections[0].message, /permission-denied/i);
});
