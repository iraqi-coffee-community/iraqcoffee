import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Cafe, SavedCafeEntry } from '../types';
import {
  buildSavedCafePayload,
  EMPTY_FAVORITES_MESSAGE,
  executeFavoriteCafeToggle,
  isVerifiedUserForFavorites,
  resolveSavedCafesList,
  sortSavedCafesNewestFirst,
  UNAVAILABLE_SAVED_CAFE_MESSAGE,
  UNVERIFIED_FAVORITE_EMAIL_MESSAGE,
} from './favoritesLogic';
import { getParentRoute, pathToRoute, routeToPath } from './urlRouting';
import { buildPageSeo } from './seo';

const ROOT = process.cwd();

function makeCafe(overrides: Partial<Cafe> & { id: string; name: string }): Cafe {
  return {
    id: overrides.id,
    name: overrides.name,
    governorate: overrides.governorate ?? 'بغداد',
    neighborhood: overrides.neighborhood ?? 'المنصور',
    specialty: overrides.specialty ?? 'قهوة مختصة',
    about: overrides.about ?? 'كافيه مختص في بغداد',
    photo: overrides.photo ?? '',
    ratings: overrides.ratings ?? [],
    status: overrides.status ?? 'approved',
    lat: overrides.lat,
    lng: overrides.lng,
  };
}

describe('Saved Cafes (Favorites) core logic', () => {
  it('buildSavedCafePayload produces ONLY the 3 required Firestore keys', () => {
    const sentinel = { __type: 'serverTimestamp' };
    const payload = buildSavedCafePayload('uid-123', 'cafe-abc', sentinel);
    assert.deepEqual(Object.keys(payload).sort(), ['cafeId', 'createdAt', 'ownerUid']);
    assert.equal(payload.ownerUid, 'uid-123');
    assert.equal(payload.cafeId, 'cafe-abc');
    assert.strictEqual(payload.createdAt, sentinel);
  });

  it('isVerifiedUserForFavorites matches firestore.rules isVerifiedUser()', () => {
    assert.equal(isVerifiedUserForFavorites(null), false);
    assert.equal(isVerifiedUserForFavorites({ emailVerified: false, phoneNumber: null }), false);
    assert.equal(isVerifiedUserForFavorites({ emailVerified: false, phoneNumber: '1234567' }), false);
    assert.equal(isVerifiedUserForFavorites({ emailVerified: true, phoneNumber: null }), true);
    assert.equal(isVerifiedUserForFavorites({ emailVerified: false, phoneNumber: '+9647701234567' }), true);
  });

  it('guest clicking favorite triggers auth modal and makes no cloud writes', async () => {
    let entries: SavedCafeEntry[] = [];
    let authOpened = false;
    let writes = 0;

    const ok = await executeFavoriteCafeToggle({
      cafeId: 'cafe-1',
      user: null,
      currentEntries: entries,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T10:00:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {
        writes += 1;
      },
      removeFromCloud: async () => {
        writes += 1;
      },
      onRequireSignIn: () => {
        authOpened = true;
      },
      onErrorMessage: () => {
        assert.fail('should not show error toast for guest');
      },
      formatFallbackError: () => 'خطأ',
    });

    assert.equal(ok, false);
    assert.equal(authOpened, true);
    assert.equal(writes, 0);
    assert.equal(entries.length, 0);
  });

  it('unverified email user sees exact verification message and makes no cloud writes', async () => {
    let entries: SavedCafeEntry[] = [];
    const errors: string[] = [];
    let writes = 0;

    const ok = await executeFavoriteCafeToggle({
      cafeId: 'cafe-1',
      user: { uid: 'u1', emailVerified: false, phoneNumber: null },
      currentEntries: entries,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T10:00:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {
        writes += 1;
      },
      removeFromCloud: async () => {
        writes += 1;
      },
      onRequireSignIn: () => {
        assert.fail('should not trigger guest auth modal');
      },
      onErrorMessage: (msg) => errors.push(msg),
      formatFallbackError: () => 'خطأ',
    });

    assert.equal(ok, false);
    assert.deepEqual(errors, [UNVERIFIED_FAVORITE_EMAIL_MESSAGE]);
    assert.equal(errors[0], 'أكد بريدك حتى تحفظ الكافيهات');
    assert.equal(writes, 0);
    assert.equal(entries.length, 0);
  });

  it('adds and removes favorites optimistically and commits to cloud', async () => {
    let entries: SavedCafeEntry[] = [];
    const savedCalls: Array<[string, string]> = [];
    const removedCalls: Array<[string, string]> = [];
    const inFlight = new Set<string>();

    const added = await executeFavoriteCafeToggle({
      cafeId: 'cafe-99',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async (uid, cafeId) => {
        // Optimistic entry must already exist before cloud finishes
        assert.equal(entries.some((e) => e.cafeId === cafeId), true);
        savedCalls.push([uid, cafeId]);
      },
      removeFromCloud: async (uid, cafeId) => {
        removedCalls.push([uid, cafeId]);
      },
      onRequireSignIn: () => assert.fail('unexpected sign in'),
      onErrorMessage: (m) => assert.fail(`unexpected error: ${m}`),
      formatFallbackError: () => 'err',
    });

    assert.equal(added, true);
    assert.deepEqual(savedCalls, [['u1', 'cafe-99']]);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].cafeId, 'cafe-99');
    assert.equal(inFlight.size, 0);

    const removed = await executeFavoriteCafeToggle({
      cafeId: 'cafe-99',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:05:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => assert.fail('should remove, not add'),
      removeFromCloud: async (uid, cafeId) => {
        // Optimistic removal must already be reflected before cloud finishes
        assert.equal(entries.some((e) => e.cafeId === cafeId), false);
        removedCalls.push([uid, cafeId]);
      },
      onRequireSignIn: () => assert.fail('unexpected sign in'),
      onErrorMessage: (m) => assert.fail(`unexpected error: ${m}`),
      formatFallbackError: () => 'err',
    });

    assert.equal(removed, true);
    assert.deepEqual(removedCalls, [['u1', 'cafe-99']]);
    assert.equal(entries.length, 0);
    assert.equal(inFlight.size, 0);
  });

  it('rolls back optimistic UI and surfaces error message when cloud save or remove fails', async () => {
    const initial: SavedCafeEntry[] = [
      { ownerUid: 'u1', cafeId: 'cafe-existing', createdAt: '2026-05-01T08:00:00.000Z' },
    ];
    let entries = [...initial];
    const errors: string[] = [];

    // Failure while adding
    const addResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-new',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {
        assert.equal(entries.length, 2);
        throw new Error('permission-denied');
      },
      removeFromCloud: async () => {},
      onRequireSignIn: () => {},
      onErrorMessage: (m) => errors.push(m),
      formatFallbackError: () => 'تعذر حفظ الكافيه في المفضلة',
    });

    assert.equal(addResult, false);
    assert.deepEqual(entries, initial);
    assert.deepEqual(errors, ['تعذر حفظ الكافيه في المفضلة']);

    // Failure while removing
    const removeResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-existing',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T12:10:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {},
      removeFromCloud: async () => {
        assert.equal(entries.length, 0);
        throw new Error('network-error');
      },
      onRequireSignIn: () => {},
      onErrorMessage: (m) => errors.push(m),
      formatFallbackError: () => 'تعذر إزالة الكافيه',
    });

    assert.equal(removeResult, false);
    assert.deepEqual(entries, initial);
    assert.equal(errors[1], 'تعذر إزالة الكافيه');
  });

  it('prevents duplicate concurrent clicks on the same cafe while saving', async () => {
    let entries: SavedCafeEntry[] = [];
    const inFlight = new Set<string>();
    let releaseCloud!: () => void;
    let saveCalls = 0;

    const firstCall = executeFavoriteCafeToggle({
      cafeId: 'cafe-dup',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {
        saveCalls += 1;
        await new Promise<void>((resolve) => {
          releaseCloud = resolve;
        });
      },
      removeFromCloud: async () => {
        assert.fail('second concurrent click must be ignored');
      },
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    const secondCallResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-dup',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:00:01.000Z',
      applyEntries: (updater) => {
        entries = updater(entries);
      },
      saveToCloud: async () => {
        saveCalls += 1;
      },
      removeFromCloud: async () => {
        saveCalls += 1;
      },
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    assert.equal(secondCallResult, false);
    assert.equal(saveCalls, 1);

    releaseCloud();
    const firstCallResult = await firstCall;
    assert.equal(firstCallResult, true);
    assert.equal(inFlight.size, 0);
    assert.equal(entries.length, 1);
  });

  it('sorts saved cafes newest-first and marks deleted or hidden cafes as unavailable', () => {
    const entries: SavedCafeEntry[] = [
      { ownerUid: 'u1', cafeId: 'cafe-old', createdAt: '2026-04-01T10:00:00.000Z' },
      { ownerUid: 'u1', cafeId: 'cafe-deleted', createdAt: '2026-05-02T10:00:00.000Z' },
      { ownerUid: 'u1', cafeId: 'cafe-hidden', createdAt: '2026-05-03T10:00:00.000Z' },
      { ownerUid: 'u1', cafeId: 'cafe-newest', createdAt: '2026-05-04T10:00:00.000Z' },
    ];

    const sorted = sortSavedCafesNewestFirst(entries);
    assert.deepEqual(
      sorted.map((e) => e.cafeId),
      ['cafe-newest', 'cafe-hidden', 'cafe-deleted', 'cafe-old']
    );

    const cafes: Cafe[] = [
      makeCafe({ id: 'cafe-old', name: 'كرايندرز | The Grinders', status: 'approved' }),
      makeCafe({ id: 'cafe-newest', name: 'بن بغداد', status: 'approved' }),
      makeCafe({ id: 'cafe-hidden', name: 'كافيه مخفي', status: 'pending' }),
    ];

    const resolved = resolveSavedCafesList(entries, cafes);
    assert.equal(resolved.length, 4);
    assert.equal(resolved[0].status, 'available');
    assert.equal(resolved[0].cafe?.id, 'cafe-newest');
    assert.equal(resolved[1].status, 'unavailable');
    assert.equal(resolved[1].entry.cafeId, 'cafe-hidden');
    assert.equal(resolved[2].status, 'unavailable');
    assert.equal(resolved[2].entry.cafeId, 'cafe-deleted');
    assert.equal(resolved[3].status, 'available');
    assert.equal(resolved[3].cafe?.id, 'cafe-old');
  });

  it('routes /favorites cleanly and marks it private (noindex, nofollow)', () => {
    assert.deepEqual(pathToRoute('/favorites'), { name: 'favorites' });
    assert.equal(routeToPath({ name: 'favorites' }), '/favorites');
    assert.deepEqual(getParentRoute({ name: 'favorites' }), { name: 'cafes' });

    const seo = buildPageSeo({ name: 'favorites' }, { cafes: [], roasteries: [], lang: 'ar' });
    assert.equal(seo.robots, 'noindex, nofollow');
    assert.ok(seo.title.includes('مفضلتي'));
  });
});

describe('CafeCard, FavoritesScreen, Privacy & Firestore Rules v8 verification', () => {
  it('CafeCard is shared by CafesScreen and FavoritesScreen with full wrapping bidi name and 44px single-row actions', () => {
    const cardSrc = fs.readFileSync(path.join(ROOT, 'src/components/cafes/CafeCard.tsx'), 'utf8');
    const cafesSrc = fs.readFileSync(path.join(ROOT, 'src/components/screens/CafesScreen.tsx'), 'utf8');
    const favSrc = fs.readFileSync(path.join(ROOT, 'src/components/screens/FavoritesScreen.tsx'), 'utf8');

    // Shared component usage
    assert.ok(cafesSrc.includes("from '../cafes/CafeCard'"));
    assert.ok(cafesSrc.includes('<CafeCard'));
    assert.ok(favSrc.includes("from '../cafes/CafeCard'"));
    assert.ok(favSrc.includes('<CafeCard'));

    // Cafe name wraps fully with bidi isolation and NO truncate
    assert.ok(cardSrc.includes('<bdi dir="auto">{cafe.name}</bdi>'));
    assert.ok(cardSrc.includes('break-words'));
    assert.ok(!cardSrc.includes('truncate'), 'CafeCard must not truncate cafe names');

    // Accessible favorite button & 44px targets
    assert.ok(cardSrc.includes('aria-pressed={isSaved}'));
    assert.ok(cardSrc.includes('aria-label={isSaved'));
    assert.ok(cardSrc.includes('e.stopPropagation()'));
    assert.ok(cardSrc.includes('min-h-[44px]'));
    assert.ok(cardSrc.includes('فتح الصفحة'));
    assert.ok(cardSrc.includes('الاتجاهات'));
    assert.ok(cardSrc.includes('بالمفضلة'));
    assert.ok(cardSrc.includes('المفضلة'));
    assert.ok(cardSrc.includes('fill-[#8E1B1B]'));

    // FavoritesScreen exact UI messages
    assert.ok(favSrc.includes(EMPTY_FAVORITES_MESSAGE));
    assert.ok(favSrc.includes('تصفح الكافيهات'));
    assert.ok(favSrc.includes(UNAVAILABLE_SAVED_CAFE_MESSAGE));
    assert.ok(favSrc.includes('إزالة'));
  });

  it('ProfileScreen shows My Favorites button ONLY for own profile and LayoutShell bottom nav has no 6th tab', () => {
    const profileSrc = fs.readFileSync(path.join(ROOT, 'src/components/screens/ProfileScreen.tsx'), 'utf8');
    const layoutSrc = fs.readFileSync(path.join(ROOT, 'src/components/ui/LayoutShell.tsx'), 'utf8');

    assert.ok(profileSrc.includes('{isOwn && ('));
    assert.ok(profileSrc.includes('data-testid="profile-favorites-btn"'));
    assert.ok(profileSrc.includes('savedCafes.length'));
    assert.ok(!layoutSrc.includes("id: 'favorites'"), 'Bottom nav must not add a 6th favorites tab');
  });

  it('firebaseSync uses setDoc/deleteDoc only (no updateDoc) and limit(200), and public APIs never leak saved_cafes', () => {
    const syncSrc = fs.readFileSync(path.join(ROOT, 'src/data/firebaseSync.ts'), 'utf8');
    const startIdx = syncSrc.indexOf('export async function fetchSavedCafesInCloud');
    assert.ok(startIdx > 0, 'fetchSavedCafesInCloud must exist');
    const favSyncBlock = syncSrc.slice(startIdx, startIdx + 1600);

    assert.ok(favSyncBlock.includes("'saved_cafes'"));
    assert.ok(favSyncBlock.includes("orderBy('createdAt', 'desc')"));
    assert.ok(favSyncBlock.includes('limit(200)'));
    assert.ok(favSyncBlock.includes('setDoc('));
    assert.ok(favSyncBlock.includes('deleteDoc('));
    assert.ok(!favSyncBlock.includes('updateDoc('), 'saved_cafes must never call updateDoc');

    // Public API endpoints must never touch saved_cafes
    const publicApiDir = path.join(ROOT, 'api/public');
    if (fs.existsSync(publicApiDir)) {
      for (const file of fs.readdirSync(publicApiDir)) {
        const content = fs.readFileSync(path.join(publicApiDir, file), 'utf8');
        assert.ok(!content.includes('saved_cafes'), `api/public/${file} must not expose saved_cafes`);
      }
    }

    // Firestore rules v8 check
    const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.ok(rulesSrc.includes('function isValidSavedCafe(data, ownerUid, cafeId)'));
    assert.ok(rulesSrc.includes('match /saved_cafes/{cafeId}'));
  });
});
