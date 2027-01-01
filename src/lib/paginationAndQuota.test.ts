import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { paginateBatchedDocs } from './firestorePagination';
import { runPublicFirestoreQuery, type PublicApiResponse } from '../../api/_lib/firestoreRest';
import { createPublicCafesHandler } from '../../api/public/cafes';

const DOC_PREFIX =
  'projects/sunny-burner-q3zd3/databases/ai-studio-d12ed475-894d-4428-acd0-138985ab5642/documents';

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

test('Admin cafes pagination: loads all 450 cafes in batches of 200 ordered by documentId() with zero duplicates', async () => {
  const dataset = Array.from({ length: 450 }, (_, idx) => ({
    id: `cafe_${pad4(idx + 1)}`,
    name: `كافيه رقم ${idx + 1}`,
    governorate: 'بغداد',
    status: idx % 10 === 0 ? 'pending' : 'approved',
  }));

  const requestedCursors: Array<string | null> = [];
  const requestedBatchSizes: number[] = [];

  const result = await paginateBatchedDocs(
    async (cursor, batchSize) => {
      requestedCursors.push(cursor ? cursor.id : null);
      requestedBatchSizes.push(batchSize);
      const startIndex = cursor ? dataset.findIndex((d) => d.id === cursor.id) + 1 : 0;
      return dataset.slice(startIndex, startIndex + batchSize);
    },
    200
  );

  // 450 docs / 200 batch = 3 pages (200 + 200 + 50)
  assert.deepEqual(requestedBatchSizes, [200, 200, 200]);
  assert.deepEqual(requestedCursors, [null, 'cafe_0200', 'cafe_0400']);
  assert.equal(result.length, 450);

  const uniqueIds = new Set(result.map((c) => c.id));
  assert.equal(uniqueIds.size, 450, 'must not contain duplicate cafe IDs');
  assert.equal(result[0].id, 'cafe_0001');
  assert.equal(result[200].id, 'cafe_0201');
  assert.equal(result[449].id, 'cafe_0450');

  // Also verify deduplication if a concurrent write causes a boundary doc to repeat across pages
  const withOverlap = await paginateBatchedDocs(
    async (cursor, batchSize) => {
      if (!cursor) return dataset.slice(0, batchSize);
      const idx = dataset.findIndex((d) => d.id === cursor.id);
      // Intentionally overlap the previous boundary element by 1
      return dataset.slice(Math.max(0, idx), idx + batchSize);
    },
    200
  );
  assert.equal(withOverlap.length, 450);
  assert.equal(new Set(withOverlap.map((c) => c.id)).size, 450);
});

test('Public API runPublicFirestoreQuery: paginates 1200 EQUAL-filtered cafe docs (500+500+200) with zero duplicates', async () => {
  const allDocs = Array.from({ length: 1200 }, (_, idx) => {
    const id = `cafe_${pad4(idx + 1)}`;
    return {
      name: `${DOC_PREFIX}/cafes/${id}`,
      fields: {
        name: { stringValue: `كافيه ${idx + 1}` },
        governorate: { stringValue: 'بغداد' },
        status: { stringValue: 'approved' },
      },
    };
  });

  const capturedQueries: Array<Record<string, unknown>> = [];

  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const parsed = JSON.parse(String(init?.body || '{}')) as {
      structuredQuery: {
        limit: number;
        orderBy?: Array<{ field: { fieldPath: string }; direction: string }>;
        startAt?: { values: Array<{ referenceValue?: string }>; before: boolean };
      };
    };
    capturedQueries.push(parsed.structuredQuery as unknown as Record<string, unknown>);

    const pageLimit = parsed.structuredQuery.limit;
    const afterRef = parsed.structuredQuery.startAt?.values?.[0]?.referenceValue;
    const startIdx = afterRef ? allDocs.findIndex((d) => d.name === afterRef) + 1 : 0;
    const slice = allDocs.slice(startIdx, startIdx + pageLimit);
    const rows = slice.length > 0 ? slice.map((document) => ({ document })) : [{ readTime: '2027-01-01T00:00:00Z' }];

    return new Response(JSON.stringify(rows), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const docs = await runPublicFirestoreQuery(
    'cafes',
    {
      field: { fieldPath: 'status' },
      op: 'EQUAL',
      value: { stringValue: 'approved' },
    },
    500,
    mockFetch
  );

  // 1200 / 500 = 3 requests (500 + 500 + 200)
  assert.equal(capturedQueries.length, 3);
  assert.deepEqual(capturedQueries[0].orderBy, [
    { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
  ]);
  assert.equal('startAt' in capturedQueries[0], false);
  assert.deepEqual(capturedQueries[1].startAt, {
    values: [{ referenceValue: `${DOC_PREFIX}/cafes/cafe_0500` }],
    before: false,
  });
  assert.deepEqual(capturedQueries[2].startAt, {
    values: [{ referenceValue: `${DOC_PREFIX}/cafes/cafe_1000` }],
    before: false,
  });

  assert.equal(docs.length, 1200);
  const uniqueIds = new Set(docs.map((d) => d.id));
  assert.equal(uniqueIds.size, 1200, 'all 1200 public API records must be unique');
  assert.equal(docs[0].id, 'cafe_0001');
  assert.equal(docs[500].id, 'cafe_0501');
  assert.equal(docs[1199].id, 'cafe_1200');

  // End-to-end through /api/public/cafes handler with 1200 cafes
  const handler = createPublicCafesHandler(async (col, filter) => {
    if (col === 'cafes') {
      return runPublicFirestoreQuery(col, filter, 500, mockFetch);
    }
    return [];
  });
  const resState: { statusCode: number; body: { ok?: boolean; items?: Array<{ id: string }> } | null } = {
    statusCode: 0,
    body: null,
  };
  const res: PublicApiResponse = {
    setHeader() {},
    status(code) {
      resState.statusCode = code;
      return res;
    },
    json(data) {
      resState.body = data as { ok?: boolean; items?: Array<{ id: string }> };
    },
  };
  await handler({ method: 'GET' }, res);
  assert.equal(resState.statusCode, 200);
  assert.equal(resState.body?.ok, true);
  assert.equal(resState.body?.items?.length, 1200);
  assert.equal(new Set(resState.body?.items?.map((i) => i.id)).size, 1200);
});

test('Public API runPublicFirestoreQuery: paginates 1200 RANGE-filtered cafe_ratings (coffee >= 1) using [coffee, __name__] cursor with zero duplicates', async () => {
  // Ordered by (coffee ASC, __name__ ASC) exactly as Firestore single-field index stores it
  const allRatings = Array.from({ length: 1200 }, (_, idx) => {
    const coffeeScore = Math.floor(idx / 240) + 1; // 240 docs each for coffee 1..5
    const id = `rating_${pad4(idx + 1)}`;
    return {
      coffeeScore,
      name: `${DOC_PREFIX}/cafe_ratings/${id}`,
      fields: {
        cafeId: { stringValue: `cafe_${pad4((idx % 200) + 1)}` },
        memberUid: { stringValue: `u_${idx + 1}` },
        coffee: { integerValue: String(coffeeScore) },
        service: { integerValue: '5' },
        place: { integerValue: '5' },
      },
    };
  });

  const capturedQueries: Array<Record<string, unknown>> = [];

  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const parsed = JSON.parse(String(init?.body || '{}')) as {
      structuredQuery: {
        limit: number;
        orderBy?: Array<{ field: { fieldPath: string }; direction: string }>;
        startAt?: {
          values: Array<{ integerValue?: string; referenceValue?: string }>;
          before: boolean;
        };
      };
    };
    capturedQueries.push(parsed.structuredQuery as unknown as Record<string, unknown>);

    const pageLimit = parsed.structuredQuery.limit;
    const afterCoffee = parsed.structuredQuery.startAt?.values?.[0]?.integerValue;
    const afterRef = parsed.structuredQuery.startAt?.values?.[1]?.referenceValue;
    let startIdx = 0;
    if (afterCoffee !== undefined && afterRef) {
      const targetCoffee = Number(afterCoffee);
      startIdx = allRatings.findIndex(
        (r) => r.coffeeScore > targetCoffee || (r.coffeeScore === targetCoffee && r.name > afterRef)
      );
      if (startIdx === -1) startIdx = allRatings.length;
    }
    const slice = allRatings.slice(startIdx, startIdx + pageLimit);
    const rows = slice.map(({ name, fields }) => ({ document: { name, fields } }));

    return new Response(JSON.stringify(rows), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const docs = await runPublicFirestoreQuery(
    'cafe_ratings',
    {
      field: { fieldPath: 'coffee' },
      op: 'GREATER_THAN_OR_EQUAL',
      value: { integerValue: '1' },
    },
    500,
    mockFetch
  );

  assert.equal(capturedQueries.length, 3);
  assert.deepEqual(capturedQueries[0].orderBy, [
    { field: { fieldPath: 'coffee' }, direction: 'ASCENDING' },
    { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
  ]);
  assert.deepEqual(capturedQueries[1].startAt, {
    values: [{ integerValue: '3' }, { referenceValue: `${DOC_PREFIX}/cafe_ratings/rating_0500` }],
    before: false,
  });
  assert.deepEqual(capturedQueries[2].startAt, {
    values: [{ integerValue: '5' }, { referenceValue: `${DOC_PREFIX}/cafe_ratings/rating_1000` }],
    before: false,
  });

  assert.equal(docs.length, 1200);
  assert.equal(new Set(docs.map((d) => d.id)).size, 1200);
  assert.equal(docs[0].id, 'rating_0001');
  assert.equal(docs[1199].id, 'rating_1200');
});

test('Quota & pagination contract: firebaseSync.ts and AppContext.tsx paginate required collections and defer heavy admin/community reads', () => {
  const syncSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/firebaseSync.ts'), 'utf8');
  const ctxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/context/AppContext.tsx'), 'utf8');

  // Item 3.أ: Admin cafes & cafes_private paginated in batches of 200 ordered by documentId() only
  assert.match(syncSrc, /async function fetchAllAdminCafesDocs\([\s\S]*?collection\(db, 'cafes'\), orderBy\(documentId\(\)\)[\s\S]*?200,/);
  assert.match(syncSrc, /async function fetchAllAdminCafesPrivateDocs\([\s\S]*?collection\(db, 'cafes_private'\), orderBy\(documentId\(\)\)[\s\S]*?200,/);

  // Item 3.ب: Public fallback pagination for cafes (200), crops (200), grinders (100) keeping exact where filters
  assert.match(syncSrc, /async function fetchAllPublicCafesDocs\([\s\S]*?where\('status', '==', 'approved'\)[\s\S]*?200,/);
  assert.match(syncSrc, /async function fetchAllPublicCropsDocs\([\s\S]*?where\('name', '>', ''\)[\s\S]*?200,/);
  assert.match(syncSrc, /async function fetchAllPublicGrindersDocs\([\s\S]*?where\('type', 'in', \['يدوية', 'كهربائية', 'تجارية'\]\)[\s\S]*?100,/);

  // Item 4.أ: Heavy admin collections gated behind includeAdminHeavyData and loaded via fetchAdminHeavyData ONLY on admin route
  assert.match(syncSrc, /export async function fetchAdminHeavyData\(/);
  assert.match(syncSrc, /includeAdminHeavyData && canCafes \? fetchAllAdminCafesPrivateDocs\(\)/);
  assert.match(syncSrc, /includeAdminHeavyData && canSuppliers[\s\S]*?'suppliers_private'/);
  assert.match(syncSrc, /includeAdminHeavyData && canAnyAdmin[\s\S]*?'place_audit_logs'/);
  assert.match(syncSrc, /includeAdminHeavyData && \(canCafes \|\| canRoasteries\)[\s\S]*?'visit_verifications'/);
  assert.match(syncSrc, /includeAdminHeavyData && \(canCafes \|\| canRoasteries\)[\s\S]*?'visit_stamps'/);
  assert.match(ctxSrc, /route\.name !== 'admin'[\s\S]*?fetchAdminHeavyData\(/);

  // Item 4.ب: Community comments/likes/answers gated behind includeCommunityDetails (false on normal boot)
  assert.match(syncSrc, /includeCommunityDetails[\s\S]*?'post_comments'/);
  assert.match(syncSrc, /includeCommunityDetails[\s\S]*?'post_likes'/);
  assert.match(syncSrc, /includeCommunityDetails[\s\S]*?'question_answers'/);
  assert.match(ctxSrc, /includeCommunityDetails:\s*false/);
  assert.match(ctxSrc, /route\.name !== 'community'[\s\S]*?subscribeCommunityLive\(/);

  // Item 4.ج: Zero public onSnapshot listeners attached in AppContext
  assert.doesNotMatch(ctxSrc, /subscribePublicDirectoryLive/);
});
