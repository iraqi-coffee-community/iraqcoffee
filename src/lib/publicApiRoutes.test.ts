import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PUBLIC_API_CACHE_CONTROL,
  resolvePublicOwnership,
  type PublicApiResponse,
} from '../../api/_lib/firestoreRest';
import { createPublicCafesHandler } from '../../api/public/cafes';
import { createPublicRoasteriesHandler } from '../../api/public/roasteries';
import { createPublicCropsHandler } from '../../api/public/crops';
import { createPublicSuppliersHandler } from '../../api/public/suppliers';
import { createPublicRecipesHandler } from '../../api/public/recipes';
import { createPublicGrindersHandler } from '../../api/public/grinders';

const PRIVATE_KEYS = new Set([
  'ownerPhone',
  'email',
  'proofImage',
  'qrToken',
  'ownerUid',
  'managers',
  'addedByAdminUid',
  'userLat',
  'userLng',
  'reminder14SentFor',
  'reminder3SentFor',
  'verificationCode',
  'subscriptionStatus',
  'plan',
  'hidden',
  'revokedByUid',
  'authorUid',
]);

const SECRET_SENTINELS = [
  'SECRET_OWNER_PHONE_07709998888',
  'secret-owner@example.com',
  'data:image/jpeg;base64,PRIVATE_PROOF_DOC',
  'SECRET_QR_TOKEN_XYZ',
  'uid-secret-owner-99',
  'uid-secret-manager-88',
  'uid-secret-admin-77',
];

function createMockPublicRes() {
  const state: { statusCode: number; body: Record<string, unknown> | null; headers: Record<string, string> } = {
    statusCode: 200,
    body: null,
    headers: {},
  };
  const res: PublicApiResponse = {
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

function assertZeroPrivateData(payload: unknown, routeName: string) {
  const serialized = JSON.stringify(payload);
  for (const secret of SECRET_SENTINELS) {
    assert.equal(
      serialized.includes(secret),
      false,
      `${routeName} leaked secret sentinel: ${secret}`
    );
  }
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      assert.equal(PRIVATE_KEYS.has(k), false, `${routeName} leaked private key: ${k}`);
      walk(v);
    }
  };
  walk(payload);
}

const POISON_PRIVATE_FIELDS = {
  ownerPhone: 'SECRET_OWNER_PHONE_07709998888',
  email: 'secret-owner@example.com',
  proofImage: 'data:image/jpeg;base64,PRIVATE_PROOF_DOC',
  qrToken: 'SECRET_QR_TOKEN_XYZ',
  ownerUid: 'uid-secret-owner-99',
  managers: ['uid-secret-manager-88'],
  addedByAdminUid: 'uid-secret-admin-77',
  userLat: 33.315211,
  userLng: 44.366122,
  reminder14SentFor: '2026-08-01',
  reminder3SentFor: '2026-08-12',
  subscriptionStatus: 'trial',
  plan: 'free',
};

test('و.3 & ج.1–ج.2 — All 6 /api/public/* routes strip ALL private fields, exclude drafts/pending/hidden, and set exact CDN Cache-Control', async () => {
  assert.equal(PUBLIC_API_CACHE_CONTROL, 'public, s-maxage=300, stale-while-revalidate=86400');

  // 1. /api/public/cafes
  {
    const handler = createPublicCafesHandler(async (col) => {
      if (col === 'cafes') {
        return [
          {
            id: 'cafe-1',
            data: {
              name: 'كافيه دجلة',
              governorate: 'بغداد',
              neighborhood: 'الكرادة',
              about: 'قهوة مختصة',
              specialty: 'V60',
              publicPhone: '07701234567',
              status: 'approved',
              ownership: 'claimed',
              lat: 33.31,
              lng: 44.36,
              ...POISON_PRIVATE_FIELDS,
            },
          },
          {
            id: 'cafe-pending',
            data: { name: 'معلق', governorate: 'بغداد', status: 'pending', ...POISON_PRIVATE_FIELDS },
          },
        ];
      }
      if (col === 'cafe_ratings') {
        return [
          {
            id: 'rat-1',
            data: {
              cafeId: 'cafe-1',
              memberUid: 'm1',
              authorName: 'علي',
              coffee: 5,
              service: 5,
              place: 5,
              hasVisitStamp: true,
              verifiedVisit: true,
              hidden: false,
              ...POISON_PRIVATE_FIELDS,
            },
          },
          {
            id: 'rat-hidden',
            data: {
              cafeId: 'cafe-1',
              memberUid: 'm2',
              coffee: 1,
              service: 1,
              place: 1,
              hidden: true,
              ...POISON_PRIVATE_FIELDS,
            },
          },
        ];
      }
      return [
        {
          id: 'off-1',
          data: {
            cafeId: 'cafe-1',
            title: 'خصم 15%',
            details: 'للأعضاء',
            memberCardRequired: true,
            validUntil: '2026-12-31',
            ...POISON_PRIVATE_FIELDS,
          },
        },
      ];
    });
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assert.equal(items[0].id, 'cafe-1');
    assert.equal((items[0].ratings as unknown[]).length, 1);
    assert.equal((items[0].offers as unknown[]).length, 1);
    assertZeroPrivateData(state.body, '/api/public/cafes');
  }

  // 2. /api/public/roasteries (including onlineOnly default=false & lat/lng omission when onlineOnly=true)
  {
    const handler = createPublicRoasteriesHandler(async () => [
      {
        id: 'r-1',
        data: {
          name: 'محمصة طن بن',
          city: 'بغداد',
          about: 'تحميص مختص',
          phone: '07701112222',
          instagram: '@tonbon',
          address: 'المنصور',
          logoText: 'طن بن',
          lat: 33.3152,
          lng: 44.3661,
          isOfficialSponsor: true,
          status: 'approved',
          ownership: 'claimed',
          ...POISON_PRIVATE_FIELDS,
        },
      },
      {
        id: 'r-online',
        data: {
          name: 'محمصة أونلاين',
          city: 'أربيل',
          about: 'تحميص وتوصيل فقط',
          phone: '07703334444',
          instagram: '@online_roast',
          address: 'توصيل لكل العراق',
          logoText: 'أون',
          onlineOnly: true,
          lat: 36.1911,
          lng: 44.0091,
          status: 'approved',
          ownership: 'claimed',
          ...POISON_PRIVATE_FIELDS,
        },
      },
      {
        id: 'r-pending',
        data: { name: 'معلقة', city: 'أربيل', status: 'pending', ...POISON_PRIVATE_FIELDS },
      },
    ]);
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 2);

    const physical = items.find((i) => i.id === 'r-1');
    assert.ok(physical);
    assert.equal(physical.onlineOnly, false);
    assert.equal(physical.lat, 33.3152);
    assert.equal(physical.lng, 44.3661);

    const online = items.find((i) => i.id === 'r-online');
    assert.ok(online);
    assert.equal(online.onlineOnly, true);
    assert.equal('lat' in online, false, 'onlineOnly roastery must not expose lat');
    assert.equal('lng' in online, false, 'onlineOnly roastery must not expose lng');

    assertZeroPrivateData(state.body, '/api/public/roasteries');
  }

  // 3. /api/public/crops (must exclude draft crops & non-https purchaseUrl)
  {
    const handler = createPublicCropsHandler(async () => [
      {
        id: 'crop-live',
        data: {
          roasteryId: 'r-1',
          name: 'إثيوبيا قوجي',
          origin: 'إثيوبيا',
          purchaseUrl: 'https://tonbon.iq/guji',
          available: true,
          ...POISON_PRIVATE_FIELDS,
        },
      },
      {
        id: 'crop-bad-url',
        data: {
          roasteryId: 'r-1',
          name: 'كولومبيا',
          purchaseUrl: 'javascript:alert(1)',
          status: 'published',
          ...POISON_PRIVATE_FIELDS,
        },
      },
      {
        id: 'crop-draft',
        data: {
          roasteryId: 'r-1',
          name: 'محصول مسودة سري',
          status: 'draft',
          ...POISON_PRIVATE_FIELDS,
        },
      },
    ]);
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 2);
    assert.equal(items.some((c) => c.id === 'crop-draft'), false);
    assert.equal(items.find((c) => c.id === 'crop-live')?.purchaseUrl, 'https://tonbon.iq/guji');
    assert.equal(items.find((c) => c.id === 'crop-bad-url')?.purchaseUrl, undefined);
    assertZeroPrivateData(state.body, '/api/public/crops');
  }

  // 4. /api/public/suppliers
  {
    const handler = createPublicSuppliersHandler(async (col) => {
      if (col === 'suppliers') {
        return [
          {
            id: 'sup-1',
            data: {
              name: 'مجهّز بغداد',
              category: 'مكائن ومطاحن',
              governorate: 'بغداد',
              about: 'تجهيز كافيهات',
              contact: '07703334444',
              status: 'approved',
              ownership: 'unclaimed',
              ...POISON_PRIVATE_FIELDS,
            },
          },
          {
            id: 'sup-draft',
            data: { name: 'مجهّز غير معتمد', status: 'pending', ...POISON_PRIVATE_FIELDS },
          },
        ];
      }
      return [
        {
          id: 'sp-1',
          data: {
            supplierId: 'sup-1',
            type: 'عرض خاص',
            title: 'عرض مكائن',
            details: 'ضمان سنتين',
            ...POISON_PRIVATE_FIELDS,
          },
        },
      ];
    });
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assert.equal((items[0].posts as unknown[]).length, 1);
    assertZeroPrivateData(state.body, '/api/public/suppliers');
  }

  // 5. /api/public/recipes
  {
    const handler = createPublicRecipesHandler(async () => [
      {
        id: 'rec-1',
        data: {
          authorUid: 'm-1',
          authorName: 'زيد',
          title: 'وصفة V60 متوازنة',
          method: 'V60',
          doseGrams: 16,
          waterMl: 256,
          tempC: 92,
          timeDisplay: '2:45',
          grinderId: 'g-1',
          grindSetting: '23 كليك',
          steps: ['ترطيب 45مل', 'صب تدريجي'],
          ...POISON_PRIVATE_FIELDS,
        },
      },
    ]);
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assertZeroPrivateData(state.body, '/api/public/recipes');
  }

  // 6. /api/public/grinders
  {
    const handler = createPublicGrindersHandler(async () => [
      {
        id: 'g-1',
        data: {
          name: 'C40 MK4',
          brand: 'Comandante',
          type: 'يدوية',
          addedByMemberId: 'm-1',
          ...POISON_PRIVATE_FIELDS,
        },
      },
    ]);
    const { res, state } = createMockPublicRes();
    await handler({ method: 'GET' }, res);
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['cache-control'], PUBLIC_API_CACHE_CONTROL);
    const items = state.body?.items as Array<Record<string, unknown>>;
    assert.equal(items.length, 1);
    assertZeroPrivateData(state.body, '/api/public/grinders');
  }
});

test('Public API computes ownership strictly from real ownerUid on server without exposing ownerUid or managers', async () => {
  // Unit assertions on resolvePublicOwnership
  assert.equal(resolvePublicOwnership({ ownerUid: 'u1', ownership: 'claimed' }), 'claimed');
  assert.equal(resolvePublicOwnership({ ownerUid: 'u1' }), 'claimed');
  assert.equal(resolvePublicOwnership({ ownerUid: 'u1', ownership: 'unclaimed' }), 'unclaimed');
  assert.equal(resolvePublicOwnership({ ownerUid: 'u1', ownership: 'claim_pending' }), 'claim_pending');
  assert.equal(resolvePublicOwnership({ ownerUid: null, ownership: 'claimed' }), 'unclaimed');
  assert.equal(resolvePublicOwnership({ ownerUid: '', ownership: 'claimed' }), 'unclaimed');
  assert.equal(resolvePublicOwnership({ ownerUid: null }), 'unclaimed');
  assert.equal(resolvePublicOwnership({ ownerUid: null, ownership: 'claim_pending' }), 'claim_pending');
  assert.equal(resolvePublicOwnership({ ownerUid: null, ownership: 'unclaimed' }), 'unclaimed');

  // End-to-end check on /api/public/roasteries, /api/public/cafes, and /api/public/suppliers
  const roasteriesHandler = createPublicRoasteriesHandler(async () => [
    {
      id: 'r-tonbon',
      data: { name: 'محمصة طن بن', city: 'بغداد', status: 'approved', ownerUid: 'tonbon-owner', managers: ['mgr-1'] },
    },
    {
      id: 'r-corrupt-claimed-no-owner',
      data: { name: 'محمصة بلا مالك فعلي', city: 'بغداد', status: 'approved', ownerUid: null, ownership: 'claimed' },
    },
    {
      id: 'r-pending-claim',
      data: { name: 'محمصة قيد الاستلام', city: 'أربيل', status: 'approved', ownerUid: null, ownership: 'claim_pending' },
    },
  ]);
  const rRes = createMockPublicRes();
  await roasteriesHandler({ method: 'GET' }, rRes.res);
  const rItems = rRes.state.body?.items as Array<Record<string, unknown>>;
  assert.equal(rItems.find((i) => i.id === 'r-tonbon')?.ownership, 'claimed');
  assert.equal(rItems.find((i) => i.id === 'r-corrupt-claimed-no-owner')?.ownership, 'unclaimed');
  assert.equal(rItems.find((i) => i.id === 'r-pending-claim')?.ownership, 'claim_pending');
  assertZeroPrivateData(rRes.state.body, '/api/public/roasteries ownership');

  const suppliersHandler = createPublicSuppliersHandler(async (col) =>
    col === 'suppliers'
      ? [
          {
            id: 'sup-owned',
            data: {
              name: 'مجهّز مملوك',
              category: 'بن ومحاصيل',
              governorate: 'بغداد',
              status: 'approved',
              ownerUid: 'sup-owner-1',
              ownership: 'claimed',
              managers: ['mgr-2'],
            },
          },
          {
            id: 'sup-unclaimed',
            data: {
              name: 'مجهّز بلا مالك',
              category: 'مكائن ومعدات',
              governorate: 'أربيل',
              status: 'approved',
              ownerUid: null,
              ownership: 'unclaimed',
            },
          },
        ]
      : []
  );
  const sRes = createMockPublicRes();
  await suppliersHandler({ method: 'GET' }, sRes.res);
  const sItems = sRes.state.body?.items as Array<Record<string, unknown>>;
  assert.equal(sItems.find((i) => i.id === 'sup-owned')?.ownership, 'claimed');
  assert.equal(sItems.find((i) => i.id === 'sup-unclaimed')?.ownership, 'unclaimed');
  assertZeroPrivateData(sRes.state.body, '/api/public/suppliers ownership');
});

