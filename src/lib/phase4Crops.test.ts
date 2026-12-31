import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCleanCropPayload,
  filterAndSortCrops,
  formatCropCupScore,
  formatCropSuitableForLabel,
  getCropGalleryImages,
  moveCropGalleryItem,
  removeCropGalleryItem,
  sanitizeCropPhotosList,
  setCropGalleryMainItem,
  splitCropPhotoItems,
  type CropFormDraft,
} from './coffeeLogic';
import { serializePublicCrop } from '../../api/_lib/firestoreRest';
import type { Crop } from '../types';

function makeEmptyDraft(overrides: Partial<CropFormDraft> = {}): CropFormDraft {
  return {
    name: 'السيّاب',
    origin: '',
    region: '',
    producer: '',
    process: '',
    variety: '',
    altitude: '',
    tastingNotesText: '',
    roastLevel: '',
    suitableFor: '',
    cupScore: '',
    weightGrams: '',
    priceIQD: '',
    description: '',
    photo: '',
    photoThumb: '',
    photos: [],
    purchaseUrl: '',
    status: 'published',
    available: true,
    ...overrides,
  };
}

test('formatCropSuitableForLabel displays أومني as فلتر وإسبريسو without changing stored value', () => {
  assert.equal(formatCropSuitableForLabel('أومني'), 'فلتر وإسبريسو');
  assert.equal(formatCropSuitableForLabel('فلتر'), 'فلتر');
  assert.equal(formatCropSuitableForLabel('إسبريسو'), 'إسبريسو');
  assert.equal(formatCropSuitableForLabel(''), '');
  assert.equal(formatCropSuitableForLabel(undefined), '');

  const payload = buildCleanCropPayload('r1', makeEmptyDraft({ suitableFor: 'أومني' }));
  assert.equal(payload.suitableFor, 'أومني');
});

test('formatCropCupScore accepts decimals 0–100 and rejects out-of-range values', () => {
  assert.equal(formatCropCupScore(86.5), '86.5');
  assert.equal(formatCropCupScore(87), '87');
  assert.equal(formatCropCupScore(0), '0');
  assert.equal(formatCropCupScore(100), '100');
  assert.equal(formatCropCupScore(-1), '');
  assert.equal(formatCropCupScore(100.1), '');
  assert.equal(formatCropCupScore(undefined), '');
});

test('sanitizeCropPhotosList enforces max 4 https-only URLs and excludes duplicates/main photo', () => {
  const result = sanitizeCropPhotosList(
    [
      'https://blob.vercel-storage.com/main.webp',
      'http://insecure.example.com/1.webp',
      'javascript:alert(1)',
      'data:image/webp;base64,AAA',
      'https://blob.vercel-storage.com/p1.webp',
      'https://blob.vercel-storage.com/p1.webp',
      'https://blob.vercel-storage.com/p2.webp',
      'https://blob.vercel-storage.com/p3.webp',
      'https://blob.vercel-storage.com/p4.webp',
      'https://blob.vercel-storage.com/p5-overflow.webp',
    ],
    'https://blob.vercel-storage.com/main.webp'
  );
  assert.deepEqual(result, [
    'https://blob.vercel-storage.com/p1.webp',
    'https://blob.vercel-storage.com/p2.webp',
    'https://blob.vercel-storage.com/p3.webp',
    'https://blob.vercel-storage.com/p4.webp',
  ]);
});

test('multi-photo gallery helpers support reorder, set-main, delete, and split', () => {
  const urls = [
    'https://cdn.example.com/1.webp',
    'https://cdn.example.com/2.webp',
    'https://cdn.example.com/3.webp',
  ];
  const thumbMap: Record<string, string> = {
    'https://cdn.example.com/1.webp': 'https://cdn.example.com/1-thumb.webp',
    'https://cdn.example.com/2.webp': 'https://cdn.example.com/2-thumb.webp',
  };

  // Reorder
  assert.deepEqual(moveCropGalleryItem(urls, 0, 'next'), [urls[1], urls[0], urls[2]]);
  assert.deepEqual(moveCropGalleryItem(urls, 2, 'prev'), [urls[0], urls[2], urls[1]]);

  // Set as main swaps chosen photo to index 0
  const promoted = setCropGalleryMainItem(urls, 1);
  assert.deepEqual(promoted, [urls[1], urls[0], urls[2]]);
  const splitPromoted = splitCropPhotoItems(promoted, thumbMap);
  assert.equal(splitPromoted.photo, urls[1]);
  assert.equal(splitPromoted.photoThumb, thumbMap[urls[1]]);
  assert.deepEqual(splitPromoted.photos, [urls[0], urls[2]]);

  // Deleting main promotes next image
  const afterDelete = removeCropGalleryItem(urls, 0);
  assert.deepEqual(afterDelete, [urls[1], urls[2]]);
  const gallery = getCropGalleryImages({ photo: urls[0], photos: [urls[1], urls[2]] });
  assert.deepEqual(gallery, urls);
});

test('backward compatibility: buildCleanCropPayload omits empty Phase 4 fields so old rules keep working', () => {
  // 1. Create without filling producer, cupScore, or photos
  const createPayload = buildCleanCropPayload('r1', makeEmptyDraft());
  assert.equal('producer' in createPayload, false);
  assert.equal('cupScore' in createPayload, false);
  assert.equal('photos' in createPayload, false);

  // 2. Edit an existing legacy crop without touching new fields -> STILL omitted
  const legacyCrop: Crop = {
    id: 'c_legacy',
    roasteryId: 'r1',
    name: 'محصول قديم',
    origin: 'إثيوبيا',
    available: true,
  };
  const editLegacyPayload = buildCleanCropPayload('r1', makeEmptyDraft({ name: 'محصول محدّث' }), legacyCrop);
  assert.equal('producer' in editLegacyPayload, false);
  assert.equal('cupScore' in editLegacyPayload, false);
  assert.equal('photos' in editLegacyPayload, false);

  // 3. Edit a crop that HAD producer/cupScore/photos and clears them -> explicit undefined keys to deleteField()
  const cropWithNewFields: Crop = {
    ...legacyCrop,
    producer: 'مزرعة الأمل',
    cupScore: 87.25,
    photos: ['https://cdn.example.com/extra.webp'],
  };
  const clearPayload = buildCleanCropPayload('r1', makeEmptyDraft(), cropWithNewFields);
  assert.equal('producer' in clearPayload, true);
  assert.equal(clearPayload.producer, undefined);
  assert.equal('cupScore' in clearPayload, true);
  assert.equal(clearPayload.cupScore, undefined);
  assert.equal('photos' in clearPayload, true);
  assert.equal(clearPayload.photos, undefined);

  // 4. Filled Phase 4 fields are validated & included
  const filledPayload = buildCleanCropPayload(
    'r1',
    makeEmptyDraft({
      producer: '  مزرعة الفردوس  ',
      cupScore: '86.5',
      photo: 'https://cdn.example.com/main.webp',
      photos: ['https://cdn.example.com/e1.webp', 'http://bad.example.com/no.webp'],
    })
  );
  assert.equal(filledPayload.producer, 'مزرعة الفردوس');
  assert.equal(filledPayload.cupScore, 86.5);
  assert.deepEqual(filledPayload.photos, ['https://cdn.example.com/e1.webp']);
});

test('filterAndSortCrops filters by usage/origin/process/availableOnly and ALWAYS puts available before sold-out', () => {
  const sample: Crop[] = [
    {
      id: 'sold_cheap',
      roasteryId: 'r1',
      name: 'رخيص نافد',
      origin: 'إثيوبيا',
      process: 'مغسولة',
      suitableFor: 'فلتر',
      priceIQD: 12000,
      available: false,
      createdAt: '2026-12-31T10:00:00Z',
    },
    {
      id: 'avail_expensive',
      roasteryId: 'r1',
      name: 'غالي متوفر',
      origin: 'إثيوبيا',
      process: 'مغسولة',
      suitableFor: 'فلتر',
      priceIQD: 25000,
      available: true,
      createdAt: '2026-12-20T10:00:00Z',
    },
    {
      id: 'avail_mid',
      roasteryId: 'r1',
      name: 'متوسط متوفر',
      origin: 'كولومبيا',
      process: 'مجففة',
      suitableFor: 'أومني',
      priceIQD: 18000,
      available: true,
      createdAt: '2026-12-29T10:00:00Z',
    },
    {
      id: 'sold_newest',
      roasteryId: 'r1',
      name: 'أحدث لكن نافد',
      origin: 'كولومبيا',
      process: 'مجففة',
      suitableFor: 'أومني',
      priceIQD: 30000,
      available: false,
      createdAt: '2026-12-31T23:59:00Z',
    },
  ];

  // Even when sorting by newest, available crops MUST come before sold-out crops
  const byNewest = filterAndSortCrops(sample, { sortBy: 'newest' });
  assert.deepEqual(
    byNewest.map((c) => c.id),
    ['avail_mid', 'avail_expensive', 'sold_newest', 'sold_cheap']
  );

  // Even when sorting by price_asc, available crops MUST come before sold-out crops
  const byPriceAsc = filterAndSortCrops(sample, { sortBy: 'price_asc' });
  assert.deepEqual(
    byPriceAsc.map((c) => c.id),
    ['avail_mid', 'avail_expensive', 'sold_cheap', 'sold_newest']
  );

  // Price desc also keeps available before sold-out
  const byPriceDesc = filterAndSortCrops(sample, { sortBy: 'price_desc' });
  assert.deepEqual(
    byPriceDesc.map((c) => c.id),
    ['avail_expensive', 'avail_mid', 'sold_newest', 'sold_cheap']
  );

  // Usage filter ('أومني' = فلتر وإسبريسو) + availableOnly
  const omniAvailable = filterAndSortCrops(sample, { suitableFor: 'أومني', availableOnly: true });
  assert.deepEqual(
    omniAvailable.map((c) => c.id),
    ['avail_mid']
  );

  // Origin + Process filter
  const ethiopiaWashed = filterAndSortCrops(sample, { origin: 'إثيوبيا', process: 'مغسولة' });
  assert.deepEqual(
    ethiopiaWashed.map((c) => c.id),
    ['avail_expensive', 'sold_cheap']
  );
});

test('serializePublicCrop emits producer, cupScore, https-only photos (max 4), and createdAt while omitting empty values', () => {
  const pub = serializePublicCrop('c1', {
    roasteryId: 'r1',
    name: 'كولومبيا بينك بوربون',
    producer: 'مزرعة لاس فلوريس',
    cupScore: 88.5,
    photos: [
      'https://blob.vercel-storage.com/1.webp',
      'http://bad.example.com/2.webp',
      'https://blob.vercel-storage.com/3.webp',
      'https://blob.vercel-storage.com/4.webp',
      'https://blob.vercel-storage.com/5.webp',
      'https://blob.vercel-storage.com/6-over.webp',
    ],
    createdAt: '2026-12-30T12:00:00Z',
    available: true,
    status: 'published',
  });
  assert.ok(pub);
  assert.equal(pub.producer, 'مزرعة لاس فلوريس');
  assert.equal(pub.cupScore, 88.5);
  assert.deepEqual(pub.photos, [
    'https://blob.vercel-storage.com/1.webp',
    'https://blob.vercel-storage.com/3.webp',
    'https://blob.vercel-storage.com/4.webp',
    'https://blob.vercel-storage.com/5.webp',
  ]);
  assert.equal(pub.createdAt, '2026-12-30T12:00:00Z');

  // Empty/out-of-range values omitted
  const minimal = serializePublicCrop('c2', {
    roasteryId: 'r1',
    name: 'برازيل',
    cupScore: 150,
    photos: ['http://not-https.example.com/a.webp'],
    available: true,
  });
  assert.ok(minimal);
  assert.equal('producer' in minimal, false);
  assert.equal('cupScore' in minimal, false);
  assert.equal('photos' in minimal, false);
});

test('firestore.rules contract: Phase 4 crop fields validated element-by-element & visit_stamps privacy tightened', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1. Per-element https validation for photos (up to 4)
  assert.match(rules, /function isValidCropPhotosList\(data\)/);
  assert.match(rules, /data\.photos\.size\(\) <= 4/);
  assert.match(rules, /isValidHttpsUrlValue\(data\.photos\[0\], 2048\)/);
  assert.match(rules, /isValidHttpsUrlValue\(data\.photos\[1\], 2048\)/);
  assert.match(rules, /isValidHttpsUrlValue\(data\.photos\[2\], 2048\)/);
  assert.match(rules, /isValidHttpsUrlValue\(data\.photos\[3\], 2048\)/);

  // 2. isValidCrop validates producer (<= 120), cupScore (0..100), photos
  assert.match(rules, /isValidOptionalString\(data, 'producer', 120\)/);
  assert.match(rules, /isValidOptionalNumber\(data, 'cupScore', 0, 100\)/);
  assert.match(rules, /isValidCropPhotosList\(data\)/);

  // 3. Both crops and crop_drafts owner/manager update allowlists include producer, cupScore, photos
  const cropsBlock = rules.slice(rules.indexOf('match /crops/{cropId}'), rules.indexOf('match /crop_drafts/{cropId}'));
  const draftsBlock = rules.slice(rules.indexOf('match /crop_drafts/{cropId}'), rules.indexOf('match /grinders/{grinderId}'));
  for (const block of [cropsBlock, draftsBlock]) {
    assert.match(block, /'producer'/);
    assert.match(block, /'cupScore'/);
    assert.match(block, /'photos'/);
  }

  // 4. visit_stamps privacy: place owners/managers can NO LONGER read visit_stamps
  const visitStampsBlock = rules.slice(rules.indexOf('match /visit_stamps/{stampId}'));
  assert.doesNotMatch(visitStampsBlock, /isPlaceOwnerOrManagerForStamp/);
  assert.doesNotMatch(rules, /function isPlaceOwnerOrManagerForStamp/);
  assert.match(visitStampsBlock, /isOwner\(existing\(\)\.uid\)/);
  assert.match(visitStampsBlock, /resource\.data\.uid == request\.auth\.uid/);
});

test('unified CropForm contract: AdminUnifiedCreateModal uses CropForm instead of a duplicate inline crop form', () => {
  const modalPath = path.resolve(process.cwd(), 'src/components/admin/AdminUnifiedCreateModal.tsx');
  const modalSrc = fs.readFileSync(modalPath, 'utf8');
  assert.match(modalSrc, /import \{ CropForm \} from '\.\/CropForm'/);
  assert.match(modalSrc, /<CropForm\b/);
  assert.doesNotMatch(modalSrc, /tastingNotesStr/);
});
