import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOB_NOT_CONFIGURED_MESSAGE,
  createUploadImageHandler,
  type UploadApiRequest,
  type UploadApiResponse,
} from '../../api/upload-image';
import {
  authorizeImageUploadViaFirestoreRest,
  type VerifiedFirebaseUser,
} from '../../api/_lib/firebaseAuthRest';

// Minimal valid WebP RIFF header + payload (passes strict magic-byte validation)
const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, // "RIFF"
  0x1a, 0x00, 0x00, 0x00, // chunk size
  0x57, 0x45, 0x42, 0x50, // "WEBP"
  0x56, 0x50, 0x38, 0x4c, // "VP8L"
  0x0e, 0x00, 0x00, 0x00,
  0x2f, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00,
]);
const VALID_WEBP_DATA_URL = `data:image/webp;base64,${VALID_WEBP_BUFFER.toString('base64')}`;

const MOCK_MEMBER: VerifiedFirebaseUser = {
  uid: 'member-uid-1',
  email: 'barista@example.com',
  emailVerified: true,
  isAdminClaim: false,
};

const MOCK_ADMIN: VerifiedFirebaseUser = {
  uid: 'admin-uid-1',
  email: 'coffeano.iq@gmail.com',
  emailVerified: true,
  isAdminClaim: true,
};

function createMockRes() {
  const state: { statusCode: number; body: Record<string, unknown> | null; headers: Record<string, string> } = {
    statusCode: 200,
    body: null,
    headers: {},
  };
  const res: UploadApiResponse = {
    setHeader(name: string, value: string) {
      state.headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(data: unknown) {
      state.body = data as Record<string, unknown>;
    },
  };
  return { res, state };
}

test('و.2 — GET /api/upload-image reports configured state and Arabic message when BLOB_STORE_ID is missing', async () => {
  const unconfigured = createUploadImageHandler({ getBlobStoreId: () => '' });
  const r1 = createMockRes();
  await unconfigured({ method: 'GET', headers: {} }, r1.res);
  assert.equal(r1.state.statusCode, 200);
  assert.equal(r1.state.body?.configured, false);
  assert.equal(r1.state.body?.message, BLOB_NOT_CONFIGURED_MESSAGE);
  assert.equal(r1.state.body?.message, 'مخزن الصور غير مربوط');

  const configured = createUploadImageHandler({ getBlobStoreId: () => 'store_iraqcoffee_images' });
  const r2 = createMockRes();
  await configured({ method: 'GET', headers: {} }, r2.res);
  assert.equal(r2.state.statusCode, 200);
  assert.equal(r2.state.body?.configured, true);
});

test('و.2 — Rejects unauthenticated requests (missing or invalid Firebase token) with 401', async () => {
  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_123',
    verifyToken: async () => {
      throw new Error('INVALID_TOKEN');
    },
  });

  // Missing Authorization header
  const r1 = createMockRes();
  await handler(
    { method: 'POST', headers: {}, body: { entityType: 'cafe', entityId: 'c1', fullBase64: VALID_WEBP_DATA_URL } },
    r1.res
  );
  assert.equal(r1.state.statusCode, 401);
  assert.equal(r1.state.body?.code, 'UNAUTHENTICATED');

  // Invalid Bearer token
  const r2 = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer bad.jwt.token' },
      body: { entityType: 'cafe', entityId: 'c1', fullBase64: VALID_WEBP_DATA_URL },
    },
    r2.res
  );
  assert.equal(r2.state.statusCode, 401);
  assert.equal(r2.state.body?.code, 'INVALID_TOKEN');
});

test('و.2 — Rejects unauthorized non-owner/non-admin user with 403', async () => {
  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_123',
    verifyToken: async () => MOCK_MEMBER,
    authorize: async () => ({ authorized: false, reason: 'لا تملك صلاحية تعديل صور هذا المكان.' }),
  });

  const { res, state } = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid-token' },
      body: { entityType: 'cafe', entityId: 'other-cafe', fullBase64: VALID_WEBP_DATA_URL },
    },
    res
  );
  assert.equal(state.statusCode, 403);
  assert.equal(state.body?.code, 'FORBIDDEN');
});

test('ب.7 & و.2 — Strictly forbids uploading private ownership proof images to public Blob store even for Super Admin', async () => {
  let putCalled = false;
  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_123',
    verifyToken: async () => MOCK_ADMIN,
    authorize: async () => ({ authorized: true }),
    putBlob: async () => {
      putCalled = true;
      return { url: 'https://blob.vercel-storage.com/should-not-happen.webp' };
    },
  });

  for (const forbiddenType of ['ownership_claim', 'ownership_claims', 'proof', 'proof_image']) {
    const { res, state } = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer admin-token' },
        body: { entityType: forbiddenType, entityId: 'claim-1', fullBase64: VALID_WEBP_DATA_URL },
      },
      res
    );
    assert.equal(state.statusCode, 403);
    assert.equal(state.body?.code, 'FORBIDDEN_PRIVATE_DOCUMENT');
  }
  assert.equal(putCalled, false);
});

test('و.2 — Rejects files larger than 4MB with 413', async () => {
  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_123',
    verifyToken: async () => MOCK_ADMIN,
    authorize: async () => ({ authorized: true }),
  });

  // 4.1 MB raw buffer prefixed with valid WebP header
  const oversized = Buffer.alloc(4 * 1024 * 1024 + 100 * 1024, 0x41);
  VALID_WEBP_BUFFER.copy(oversized, 0);
  const { res, state } = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-token' },
      body: {
        entityType: 'cafe',
        entityId: 'cafe-1',
        fullBase64: `data:image/webp;base64,${oversized.toString('base64')}`,
      },
    },
    res
  );
  assert.equal(state.statusCode, 413);
  assert.equal(state.body?.code, 'FILE_TOO_LARGE');
});

test('و.2 — Rejects SVG and non-image payloads even if disguised as image/webp data URL', async () => {
  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_123',
    verifyToken: async () => MOCK_ADMIN,
    authorize: async () => ({ authorized: true }),
  });

  const svgBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const rSvg = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-token' },
      body: {
        entityType: 'cafe',
        entityId: 'cafe-1',
        fullBase64: `data:image/webp;base64,${svgBytes.toString('base64')}`,
      },
    },
    rSvg.res
  );
  assert.equal(rSvg.state.statusCode, 400);
  assert.equal(rSvg.state.body?.code, 'INVALID_FILE_TYPE');

  const plainText = Buffer.from('Hello I am not an image file at all!');
  const rTxt = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-token' },
      body: {
        entityType: 'cafe',
        entityId: 'cafe-1',
        fullBase64: `data:image/png;base64,${plainText.toString('base64')}`,
      },
    },
    rTxt.res
  );
  assert.equal(rTxt.state.statusCode, 400);
  assert.equal(rTxt.state.body?.code, 'INVALID_FILE_TYPE');
});

test('ب.10 & و.2 — Returns 503 with Arabic message when BLOB_STORE_ID is missing on POST', async () => {
  const handler = createUploadImageHandler({
    getBlobStoreId: () => '',
    verifyToken: async () => MOCK_ADMIN,
    authorize: async () => ({ authorized: true }),
  });

  const { res, state } = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-token' },
      body: {
        entityType: 'cafe',
        entityId: 'cafe-1',
        fullBase64: VALID_WEBP_DATA_URL,
        thumbBase64: VALID_WEBP_DATA_URL,
      },
    },
    res
  );
  assert.equal(state.statusCode, 503);
  assert.equal(state.body?.code, 'BLOB_NOT_CONFIGURED');
  assert.equal(state.body?.error, 'مخزن الصور غير مربوط');
});

test('و.2 — Uploads valid WebP full + thumb to Vercel Blob with unique names and 1-year cache', async () => {
  const calls: Array<{
    pathname: string;
    size: number;
    options: { access: string; addRandomSuffix: boolean; contentType: string; cacheControlMaxAge: number };
  }> = [];

  const handler = createUploadImageHandler({
    getBlobStoreId: () => 'store_iraqcoffee_images',
    verifyToken: async () => MOCK_ADMIN,
    authorize: async () => ({ authorized: true }),
    putBlob: async (pathname, body, options) => {
      calls.push({ pathname, size: body.length, options });
      return { url: `https://iraqcoffee-images.public.blob.vercel-storage.com/${pathname}` };
    },
  });

  const req: UploadApiRequest = {
    method: 'POST',
    headers: { authorization: 'Bearer admin-token' },
    body: {
      entityType: 'crop',
      entityId: 'r_tonbon',
      fullBase64: VALID_WEBP_DATA_URL,
      thumbBase64: VALID_WEBP_DATA_URL,
    },
  };
  const { res, state } = createMockRes();
  await handler(req, res);

  assert.equal(state.statusCode, 200);
  assert.equal(state.body?.ok, true);
  assert.equal(calls.length, 2);
  assert.match(calls[0].pathname, /^crop\/r_tonbon\/\d+_full\.webp$/);
  assert.match(calls[1].pathname, /^crop\/r_tonbon\/\d+_thumb\.webp$/);
  assert.equal(calls[0].options.access, 'public');
  assert.equal(calls[0].options.addRandomSuffix, true);
  assert.equal(calls[0].options.contentType, 'image/webp');
  assert.equal(calls[0].options.cacheControlMaxAge, 31536000);
  assert.ok(String(state.body?.url).startsWith('https://iraqcoffee-images.public.blob.vercel-storage.com/'));
  assert.ok(String(state.body?.thumbUrl).includes('_thumb.webp'));
});

test('ب.4 — authorizeImageUploadViaFirestoreRest enforces owner/manager/admin authorization without Admin SDK', async () => {
  const mockDocs: Record<string, Record<string, unknown>> = {
    'cafes/cafe-1': { ownership: 'claimed', ownerUid: 'owner-1', managers: ['mgr-1'] },
    'roasteries/r-1': { ownership: 'claimed', ownerUid: 'roaster-1', managers: [] },
    'members_public/member-uid-1': { fullName: 'باريستا' },
  };
  const fetchDoc = async (col: string, id: string) => mockDocs[`${col}/${id}`] ?? null;

  // Super Admin always allowed
  assert.equal(
    (await authorizeImageUploadViaFirestoreRest(MOCK_ADMIN, 't', { entityType: 'cafe', entityId: 'cafe-1' }, fetchDoc))
      .authorized,
    true
  );

  // Claimed cafe owner & manager allowed
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        { uid: 'owner-1', emailVerified: true, isAdminClaim: false },
        't',
        { entityType: 'cafe', entityId: 'cafe-1' },
        fetchDoc
      )
    ).authorized,
    true
  );
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        { uid: 'mgr-1', emailVerified: true, isAdminClaim: false },
        't',
        { entityType: 'cafe', entityId: 'cafe-1' },
        fetchDoc
      )
    ).authorized,
    true
  );

  // Random verified member denied for someone else's cafe or roastery crop
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        MOCK_MEMBER,
        't',
        { entityType: 'cafe', entityId: 'cafe-1' },
        fetchDoc
      )
    ).authorized,
    false
  );
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        MOCK_MEMBER,
        't',
        { entityType: 'crop', entityId: 'r-1' },
        fetchDoc
      )
    ).authorized,
    false
  );

  // Verified member allowed for own profile, denied for another member's profile
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        MOCK_MEMBER,
        't',
        { entityType: 'member', entityId: 'member-uid-1' },
        fetchDoc
      )
    ).authorized,
    true
  );
  assert.equal(
    (
      await authorizeImageUploadViaFirestoreRest(
        MOCK_MEMBER,
        't',
        { entityType: 'member', entityId: 'someone-else' },
        fetchDoc
      )
    ).authorized,
    false
  );
});
