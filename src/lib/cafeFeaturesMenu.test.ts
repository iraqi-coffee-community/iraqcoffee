import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Cafe, CafeHours, CafeMenuItem, CafeMenuSection } from '../types';
import {
  buildCafeFiltersSearch,
  CAFE_FEATURE_DEFINITIONS,
  CAFE_QUICK_FILTERS,
  computeCafeFilterOptionCounts,
  EMPTY_CAFE_FILTER_CRITERIA,
  filterCafesByCriteria,
  getBaghdadClockParts,
  getCafeOpenStatus,
  matchesCafeSearch,
  normalizeCafeSearchText,
  parseCafeFiltersFromSearch,
  sanitizeCafeFeatures,
  sanitizeCafeHours,
  sanitizeCafeSmoking,
} from './cafeFeaturesLogic';
import {
  buildCafeMenuWritePayload,
  CAFE_MENU_CONFLICT_ERROR_CODE,
  filterCafeMenuItems,
  formatMenuPriceIQD,
  hasCafeMenuConflict,
  isCafeMenuConflictError,
  MAX_MENU_ITEMS,
  MAX_MENU_SECTIONS,
  moveArrayItem,
  sanitizeCafeMenuForRead,
  sanitizeMenuPhotoUrl,
  validateCafeMenuForSave,
} from './cafeMenuLogic';
import { getParentRoute, pathToRoute, routeToPath } from './urlRouting';
import { buildPageSeo } from './seo';
import { TRANSLATIONS } from './i18n';
import { serializePublicCafe } from '../../api/_lib/firestoreRest.ts';

const ROOT = process.cwd();

function makeCafe(overrides: Partial<Cafe> & { id: string; name: string }): Cafe {
  return {
    id: overrides.id,
    name: overrides.name,
    governorate: overrides.governorate ?? 'بغداد',
    neighborhood: overrides.neighborhood ?? 'المنصور',
    specialty: overrides.specialty ?? 'قهوة مختصة',
    about: overrides.about ?? '',
    ratings: overrides.ratings ?? [],
    status: overrides.status ?? 'approved',
    features: overrides.features,
    smoking: overrides.smoking,
    hours: overrides.hours,
  };
}

describe('Cafe Features, Hours & Multi-Filter Logic (Sections 2 & 3)', () => {
  it('defines all 28 cafe features across 5 categories without duplicates', () => {
    assert.equal(CAFE_FEATURE_DEFINITIONS.length, 28);
    const codes = new Set(CAFE_FEATURE_DEFINITIONS.map((d) => d.code));
    assert.equal(codes.size, 28);
    assert.equal(CAFE_QUICK_FILTERS.length, 8);
  });

  it('sanitizes unknown feature codes, deduplicates, and rejects invalid smoking or hours', () => {
    assert.deepEqual(
      sanitizeCafeFeatures(['v60', 'unknown_code', 'parking', 'v60', 42, '', 'garden']),
      ['v60', 'parking', 'garden']
    );

    assert.equal(sanitizeCafeSmoking('none'), 'none');
    assert.equal(sanitizeCafeSmoking('outdoor'), 'outdoor');
    assert.equal(sanitizeCafeSmoking('separate'), 'separate');
    assert.equal(sanitizeCafeSmoking('allowed'), 'allowed');
    assert.equal(sanitizeCafeSmoking('invalid_policy'), undefined);
    assert.equal(sanitizeCafeSmoking(undefined), undefined);

    const validHours: CafeHours = ['08:00-23:00', '08:00-01:00', '24h', 'closed', '', '09:00-22:00', '10:00-23:30'];
    assert.deepEqual(sanitizeCafeHours(validHours), validHours);
    assert.equal(sanitizeCafeHours(['', '', '', '', '', '', '']), undefined);
    assert.equal(sanitizeCafeHours(['08:00-22:00']), undefined);
    assert.equal(sanitizeCafeHours(['25:00-26:00', '', '', '', '', '', '']), undefined);
    assert.equal(sanitizeCafeHours(['bad', '', '', '', '', '', '']), undefined);
  });

  it('serializePublicCafe strips unknown features, invalid smoking, and invalid hours', () => {
    const serialized = serializePublicCafe('cafe-x', {
      name: 'كافيه الاختبار',
      governorate: 'بغداد',
      neighborhood: 'الكرادة',
      status: 'approved',
      features: ['v60', 'fake_feature', 'v60', 'parking'],
      smoking: 'unknown',
      hours: ['99:99-00:00', '', '', '', '', '', ''],
    });
    assert.ok(serialized !== null);
    assert.deepEqual(serialized.features, ['v60', 'parking']);
    assert.equal('smoking' in serialized, false);
    assert.equal('hours' in serialized, false);

    const validSerialized = serializePublicCafe('cafe-y', {
      name: 'كافيه دجلة',
      governorate: 'بغداد',
      neighborhood: 'المنصور',
      status: 'approved',
      features: ['garden'],
      smoking: 'none',
      hours: ['08:00-01:00', '08:00-01:00', '24h', 'closed', '09:00-22:00', '09:00-22:00', '14:00-23:00'],
    });
    assert.ok(validSerialized !== null);
    assert.deepEqual(validSerialized.features, ['garden']);
    assert.equal(validSerialized.smoking, 'none');
    assert.equal((validSerialized.hours as string[]).length, 7);
  });

  it('normalizes Arabic and English search text (أ/إ/آ/ا، ة/ه، ى/ي، تشكيل، case)', () => {
    assert.equal(normalizeCafeSearchText('إبراهيمُ الأوّل'), 'ابراهيم الاول');
    assert.equal(normalizeCafeSearchText('آلة القهوَة المختصّة'), 'اله القهوه المختصه');
    assert.equal(normalizeCafeSearchText('مقهى الْمَدِينَة'), 'مقهي المدينه');
    assert.equal(normalizeCafeSearchText('  The GRINDERS  '), 'the grinders');

    const cafe = makeCafe({
      id: 'c1',
      name: 'مقهى الأندلس | The Grinders',
      neighborhood: 'الكرادة الشرقية',
      governorate: 'أربيل',
    });

    assert.equal(matchesCafeSearch(cafe, 'مقهي الاندلس'), true);
    assert.equal(matchesCafeSearch(cafe, 'الكراده الشرقيه'), true);
    assert.equal(matchesCafeSearch(cafe, 'اربيل'), true);
    assert.equal(matchesCafeSearch(cafe, 'the grinders'), true);
    assert.equal(matchesCafeSearch(cafe, 'البصرة'), false);
  });

  it('computes "مفتوح الآن" in Asia/Baghdad including overnight shifts and excluding unset hours', () => {
    // 2026-06-06 is Saturday.
    // Saturday 08:00-01:00 -> Sunday 00:30 Baghdad (UTC+3) == Saturday 2026-06-06T21:30:00Z
    const sunday0030Baghdad = new Date('2026-06-06T21:30:00.000Z');
    const clock0030 = getBaghdadClockParts(sunday0030Baghdad);
    assert.equal(clock0030.dayIndex, 1); // Sunday
    assert.equal(clock0030.minutesSinceMidnight, 30);

    // Sunday 01:30 Baghdad (UTC+3) == Saturday 2026-06-06T22:30:00Z
    const sunday0130Baghdad = new Date('2026-06-06T22:30:00.000Z');
    // Saturday 14:00 Baghdad (UTC+3) == Saturday 2026-06-06T11:00:00Z
    const saturday1400Baghdad = new Date('2026-06-06T11:00:00.000Z');

    const overnightHours: CafeHours = [
      '08:00-01:00', // Sat (overnight into Sun 01:00)
      'closed',      // Sun
      '24h',         // Mon
      '09:00-18:00', // Tue
      '',            // Wed
      '09:00-22:00', // Thu
      '14:00-23:00', // Fri
    ];

    assert.equal(getCafeOpenStatus(overnightHours, saturday1400Baghdad).isOpen, true);
    // At Sunday 00:30, Sunday itself is 'closed', but Saturday's overnight shift 08:00-01:00 is still active!
    assert.equal(getCafeOpenStatus(overnightHours, sunday0030Baghdad).isOpen, true);
    // At Sunday 01:30, Saturday's shift ended at 01:00 and Sunday is 'closed'
    assert.equal(getCafeOpenStatus(overnightHours, sunday0130Baghdad).isOpen, false);
    assert.equal(getCafeOpenStatus(overnightHours, sunday0130Baghdad).status, 'closed');

    // Monday 24h: Monday 2026-06-08T03:00:00Z == Monday 06:00 Baghdad
    assert.equal(getCafeOpenStatus(overnightHours, new Date('2026-06-08T03:00:00.000Z')).isOpen, true);

    // Cafe without hours must NOT count as open
    assert.equal(getCafeOpenStatus(undefined, saturday1400Baghdad).isOpen, false);
    assert.equal(getCafeOpenStatus(undefined, saturday1400Baghdad).status, 'unknown');
  });

  it('filters cafes with AND semantics, strict noSmokingOnly (smoking === "none"), and computes live counts', () => {
    const saturday1400Baghdad = new Date('2026-06-06T11:00:00.000Z');
    const openSatHours: CafeHours = ['08:00-23:00', '', '', '', '', '', ''];
    const closedSatHours: CafeHours = ['closed', '', '', '', '', '', ''];

    const cafes: Cafe[] = [
      makeCafe({
        id: 'c1',
        name: 'كافيه الورد',
        features: ['v60', 'parking', 'garden'],
        smoking: 'none',
        hours: openSatHours,
      }),
      makeCafe({
        id: 'c2',
        name: 'كافيه النهر',
        features: ['v60', 'parking'],
        smoking: 'outdoor',
        hours: openSatHours,
      }),
      makeCafe({
        id: 'c3',
        name: 'كافيه السلام',
        features: ['v60'],
        // smoking undefined -> must NOT match noSmokingOnly!
        hours: closedSatHours,
      }),
      makeCafe({
        id: 'c4',
        name: 'كافيه بلا معلومات',
      }),
    ];

    // Multi-feature AND: v60 + parking -> c1, c2
    const andRes = filterCafesByCriteria(
      cafes,
      { ...EMPTY_CAFE_FILTER_CRITERIA, features: ['v60', 'parking'] },
      saturday1400Baghdad
    );
    assert.deepEqual(andRes.map((c) => c.id), ['c1', 'c2']);

    // noSmokingOnly strictly matches smoking === 'none' -> c1 ONLY (excludes undefined & outdoor)
    const noSmokeRes = filterCafesByCriteria(
      cafes,
      { ...EMPTY_CAFE_FILTER_CRITERIA, noSmokingOnly: true },
      saturday1400Baghdad
    );
    assert.deepEqual(noSmokeRes.map((c) => c.id), ['c1']);

    // openNowOnly excludes closed and unset hours -> c1, c2
    const openRes = filterCafesByCriteria(
      cafes,
      { ...EMPTY_CAFE_FILTER_CRITERIA, openNowOnly: true },
      saturday1400Baghdad
    );
    assert.deepEqual(openRes.map((c) => c.id), ['c1', 'c2']);

    // Live option counts respect currently active criteria
    const counts = computeCafeFilterOptionCounts(
      cafes,
      { ...EMPTY_CAFE_FILTER_CRITERIA, features: ['v60'] },
      saturday1400Baghdad
    );
    assert.equal(counts.features.parking, 2);
    assert.equal(counts.features.garden, 1);
    assert.equal(counts.noSmoking, 1);
    assert.equal(counts.openNow, 2);
  });

  it('encodes and decodes URL filter search params safely while ignoring unknown feature codes', () => {
    const parsed = parseCafeFiltersFromSearch('?f=parking,bogus_code,v60,parking&q=%D8%A8%D8%BA%D8%AF%D8%A7%D8%AF&open=1&nosmoke=1');
    assert.deepEqual(parsed.features, ['parking', 'v60']);
    assert.equal(parsed.query, 'بغداد');
    assert.equal(parsed.openNowOnly, true);
    assert.equal(parsed.noSmokingOnly, true);

    const qs = buildCafeFiltersSearch(parsed);
    const roundTrip = parseCafeFiltersFromSearch(qs);
    assert.deepEqual(roundTrip, parsed);
    assert.equal(buildCafeFiltersSearch(EMPTY_CAFE_FILTER_CRITERIA), '');
  });
});

describe('Cafe Menu Logic & Routing (Section 4)', () => {
  it('validates menu sections, items, price bounds, description length, and https-only photos', () => {
    const sections: CafeMenuSection[] = [{ id: 'sec_1', name: 'القهوة الساخنة' }];
    const goodItem: CafeMenuItem = {
      id: 'item_1',
      sectionId: 'sec_1',
      name: 'فلات وايت',
      description: 'إسبريسو مزدوج مع حليب مبخر ناعم',
      priceIQD: 5000,
      photo: 'https://blob.vercel-storage.com/menu-1.webp',
      available: true,
    };

    const okRes = validateCafeMenuForSave(sections, [goodItem]);
    assert.equal(okRes.ok, true);

    // Reject name < 2 chars
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, name: 'أ' }]).ok,
      false
    );
    // Reject description > 200 chars
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, description: 'ش'.repeat(201) }]).ok,
      false
    );
    // Reject negative, float, or > 1,000,000 priceIQD
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, priceIQD: -500 }]).ok,
      false
    );
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, priceIQD: 4500.5 }]).ok,
      false
    );
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, priceIQD: 1_000_001 }]).ok,
      false
    );
    // Reject base64 or http:// photo URLs
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, photo: 'data:image/jpeg;base64,abc' }]).ok,
      false
    );
    assert.equal(
      validateCafeMenuForSave(sections, [{ ...goodItem, photo: 'http://example.com/a.jpg' }]).ok,
      false
    );
    // Reject > 15 sections or > 150 items
    const tooManySections = Array.from({ length: MAX_MENU_SECTIONS + 1 }, (_, i) => ({
      id: `s_${i}`,
      name: `قسم ${i + 1}`,
    }));
    assert.equal(validateCafeMenuForSave(tooManySections, []).ok, false);
    const tooManyItems = Array.from({ length: MAX_MENU_ITEMS + 1 }, (_, i) => ({
      ...goodItem,
      id: `it_${i}`,
      name: `مادة ${i + 1}`,
    }));
    assert.equal(validateCafeMenuForSave(sections, tooManyItems).ok, false);
  });

  it('sanitizes raw Firestore menu data on read (drops invalid items/sections & strips non-https photos)', () => {
    const cleaned = sanitizeCafeMenuForRead(
      {
        cafeId: 'cafe-1',
        updatedByUid: 'uid-owner',
        sections: [
          { id: 's1', name: 'قهوة باردة' },
          { id: 's_bad', name: 'x' }, // invalid name (<2)
        ],
        items: [
          {
            id: 'i1',
            sectionId: 's1',
            name: 'كولد برو',
            description: 'منقوع 18 ساعة',
            priceIQD: 6000,
            photo: 'data:image/png;base64,evil',
            available: true,
          },
          {
            id: 'i_orphan',
            sectionId: 'missing_sec',
            name: 'مادة يتيمة',
            description: '',
            priceIQD: 3000,
            photo: '',
            available: true,
          },
          {
            id: 'i_bad_price',
            sectionId: 's1',
            name: 'مادة بسعر خاطئ',
            description: '',
            priceIQD: -100,
            photo: '',
            available: true,
          },
        ],
      },
      'cafe-1',
      '2026-06-06T10:00:00.000Z',
      1780740000000
    );

    assert.equal(cleaned.sections.length, 1);
    assert.equal(cleaned.items.length, 1);
    assert.equal(cleaned.items[0].id, 'i1');
    assert.equal(cleaned.items[0].photo, '');
    assert.equal(sanitizeMenuPhotoUrl('https://cdn.example.com/x.webp'), 'https://cdn.example.com/x.webp');
    assert.equal(sanitizeMenuPhotoUrl('javascript:alert(1)'), '');
  });

  it('builds exact 5-key Firestore payload, formats IQD prices, detects conflicts, and reorders/filters items', () => {
    const ts = { __serverTs: true };
    const payload = buildCafeMenuWritePayload({
      cafeId: 'cafe-1',
      sections: [{ id: 's1', name: 'الإسبريسو' }],
      items: [],
      updatedByUid: 'uid-1',
      timestamp: ts,
    });
    assert.deepEqual(Object.keys(payload).sort(), [
      'cafeId',
      'items',
      'sections',
      'updatedAt',
      'updatedByUid',
    ]);

    assert.equal(formatMenuPriceIQD(5000), '5,000 د.ع');
    assert.equal(formatMenuPriceIQD(0), '0 د.ع');

    assert.equal(hasCafeMenuConflict(1000, 1000), false);
    assert.equal(hasCafeMenuConflict(1000, 2000), true);
    assert.equal(hasCafeMenuConflict(null, 2000), true);
    assert.equal(hasCafeMenuConflict(null, null), false);
    assert.equal(isCafeMenuConflictError(new Error(CAFE_MENU_CONFLICT_ERROR_CODE)), true);

    assert.deepEqual(moveArrayItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
    assert.deepEqual(moveArrayItem(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);

    const items: CafeMenuItem[] = [
      { id: '1', sectionId: 's1', name: 'إسبريسو', description: 'قهوة مختصة', priceIQD: 3000, photo: '', available: true },
      { id: '2', sectionId: 's2', name: 'كيكة جزر', description: 'حلويات', priceIQD: 5000, photo: '', available: false },
    ];
    assert.deepEqual(filterCafeMenuItems(items, 'اسبريسو').map((i) => i.id), ['1']);
    assert.deepEqual(filterCafeMenuItems(items, '', 's2').map((i) => i.id), ['2']);
  });

  it('routes /cafes/{id}/menu cleanly and generates menu SEO metadata', () => {
    const parsed = pathToRoute('/cafes/cafe-99/menu');
    assert.deepEqual(parsed, { name: 'cafes', cafeId: 'cafe-99', subView: 'menu' });
    assert.equal(routeToPath(parsed), '/cafes/cafe-99/menu');
    assert.deepEqual(getParentRoute(parsed), { name: 'cafes', cafeId: 'cafe-99' });

    const seo = buildPageSeo(parsed, {
      cafes: [makeCafe({ id: 'cafe-99', name: 'كافيه دجلة', governorate: 'بغداد', neighborhood: 'الجادرية' })],
      roasteries: [],
    });
    assert.match(seo.title, /منيو كافيه دجلة/);
    assert.ok(seo.canonical.endsWith('/cafes/cafe-99/menu'));
  });
});

describe('Cloud Sync Safety & Section 5 Cafe Team Messaging Contracts', () => {
  it('updateCafeFeaturesInCloud writes ONLY features, smoking, hours, updatedAt in a separate updateDoc', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/data/firebaseSync.ts'), 'utf8');
    const idx = src.indexOf('export async function updateCafeFeaturesInCloud');
    assert.ok(idx > -1, 'updateCafeFeaturesInCloud must exist');
    const nextFnIdx = src.indexOf('export async function fetchCafeMenuInCloud', idx);
    const block = src.slice(idx, nextFnIdx > -1 ? nextFnIdx : idx + 1000);
    assert.match(block, /deleteField\(\)/);
    assert.match(block, /updatedAt:\s*serverTimestamp\(\)/);
    assert.match(block, /updateDoc\(doc\(db,\s*'cafes',\s*safeId\),\s*update\)/);
    assert.doesNotMatch(block, /\bname\s*:/);
    assert.doesNotMatch(block, /\bphoto\s*:/);
  });

  it('fetchCafeMenuInCloud uses single getDoc and propagates errors; saveCafeMenuInCloud uses runTransaction + full set without merge', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/data/firebaseSync.ts'), 'utf8');
    const fetchIdx = src.indexOf('export async function fetchCafeMenuInCloud');
    assert.ok(fetchIdx > -1, 'fetchCafeMenuInCloud must exist');
    const saveIdx = src.indexOf('export async function saveCafeMenuInCloud', fetchIdx);
    assert.ok(saveIdx > -1, 'saveCafeMenuInCloud must exist');
    const fetchBlock = src.slice(fetchIdx, saveIdx);
    assert.match(fetchBlock, /getDoc\(doc\(db,\s*'cafe_menus',\s*safeId\)\)/);
    assert.match(fetchBlock, /handleFirestoreError\(/, 'fetchCafeMenuInCloud must propagate read errors via handleFirestoreError');

    const saveBlock = src.slice(saveIdx, saveIdx + 1700);
    assert.match(saveBlock, /runTransaction\(/);
    assert.match(saveBlock, /hasCafeMenuConflict\(/);
    assert.match(saveBlock, /tx\.set\(menuRef,\s*payload\)/);
    assert.doesNotMatch(saveBlock, /merge:\s*true/);
  });

  it('Section 5: separates cafeTeam.loadError from cafeTeam.actionError and uses dedicated addedMyselfToast', () => {
    assert.equal(TRANSLATIONS.ar.cafeTeam.actionError, 'تعذّر تنفيذ العملية، حاول مرة ثانية');
    assert.equal(TRANSLATIONS.ar.cafeTeam.addedMyselfToast, 'تمت إضافتك إلى الفريق');
    assert.ok(TRANSLATIONS.ku.cafeTeam.actionError.length > 0);
    assert.ok(TRANSLATIONS.ku.cafeTeam.addedMyselfToast.length > 0);
    assert.ok(TRANSLATIONS.en.cafeTeam.actionError.length > 0);
    assert.ok(TRANSLATIONS.en.cafeTeam.addedMyselfToast.length > 0);

    const cafeTeamSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/cafes/CafeTeamSection.tsx'),
      'utf8'
    );
    assert.match(cafeTeamSrc, /t\.cafeTeam\.addedMyselfToast/);
    assert.match(cafeTeamSrc, /t\.cafeTeam\.actionError/);

    const profileTeamSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/profile/ProfileCafeTeamSection.tsx'),
      'utf8'
    );
    assert.match(profileTeamSrc, /t\.cafeTeam\.actionError/);

    const ownershipSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/ownership/PlaceOwnershipBar.tsx'),
      'utf8'
    );
    assert.match(ownershipSrc, /هل أنت صاحب الكافيه؟ استلم الصفحة وأضف المعلومات/);
  });
});
