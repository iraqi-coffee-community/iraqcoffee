import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Cafe, SavedCafeEntry } from '../types';
import {
  buildSavedCafePayload,
  CAFES_DIRECTORY_LOAD_ERROR_MESSAGE,
  EMPTY_FAVORITES_MESSAGE,
  executeFavoriteCafeToggle,
  getFavoritesDirectoryStatus,
  isVerifiedUserForFavorites,
  resolveSavedCafesList,
  SAVED_CAFES_LOAD_ERROR_MESSAGE,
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

describe('Section 2 Saved Cafes reliability & isolation fixes', () => {
  it('1. fetchSavedCafesInCloud throws on error (never returns []) and heart click loads list first before executing', async () => {
    const syncSrc = fs.readFileSync(path.join(ROOT, 'src/data/firebaseSync.ts'), 'utf8');
    const startIdx = syncSrc.indexOf('export async function fetchSavedCafesInCloud');
    const endIdx = syncSrc.indexOf('export async function saveCafeFavoriteInCloud');
    assert.ok(startIdx > 0 && endIdx > startIdx);
    const fnBlock = syncSrc.slice(startIdx, endIdx);
    assert.ok(
      fnBlock.includes('handleFirestoreError('),
      'fetchSavedCafesInCloud must throw via handleFirestoreError instead of returning []'
    );
    assert.ok(!fnBlock.includes('return []'), 'fetchSavedCafesInCloud must not swallow errors with return []');

    // Heart click while load failed -> ensureLoaded fails -> aborts with error and makes NO cloud write
    let entries: SavedCafeEntry[] = [];
    const errors: string[] = [];
    let cloudWrites = 0;

    const failedLoadResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-1',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      ensureLoaded: async () => null,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () => {
        cloudWrites += 1;
      },
      removeFromCloud: async () => {
        cloudWrites += 1;
      },
      onRequireSignIn: () => assert.fail('unexpected guest gate'),
      onErrorMessage: (m) => errors.push(m),
      formatFallbackError: () => 'err',
    });

    assert.equal(failedLoadResult, false);
    assert.equal(cloudWrites, 0);
    assert.deepEqual(errors, [SAVED_CAFES_LOAD_ERROR_MESSAGE]);

    // Heart click when ensureLoaded resolves with cafe-1 ALREADY saved -> executes REMOVE instead of duplicate ADD
    let removedCafeId = '';
    const loadedExisting: SavedCafeEntry[] = [
      { ownerUid: 'u1', cafeId: 'cafe-1', createdAt: '2026-05-01T09:00:00.000Z' },
    ];
    entries = [];
    const removeAfterLoad = await executeFavoriteCafeToggle({
      cafeId: 'cafe-1',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      ensureLoaded: async () => {
        entries = [...loadedExisting];
        return loadedExisting;
      },
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T12:01:00.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () => assert.fail('must remove already-saved cafe after load-first'),
      removeFromCloud: async (_uid, id) => {
        removedCafeId = id;
      },
      onRequireSignIn: () => assert.fail('unexpected guest gate'),
      onErrorMessage: (m) => assert.fail(`unexpected error: ${m}`),
      formatFallbackError: () => 'err',
    });

    assert.equal(removeAfterLoad, true);
    assert.equal(removedCafeId, 'cafe-1');
    assert.equal(entries.length, 0);
  });

  it('2. Surgical per-cafe rollback preserves concurrent changes to other cafes', async () => {
    // Case A: Add cafe-A fails while concurrent add of cafe-B succeeds -> ONLY cafe-A is rolled back
    let entries: SavedCafeEntry[] = [];
    const inFlight = new Set<string>();
    let rejectCafeA!: (err: Error) => void;

    const addAPromise = executeFavoriteCafeToggle({
      cafeId: 'cafe-A',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () =>
        new Promise<void>((_, reject) => {
          rejectCafeA = reject;
        }),
      removeFromCloud: async () => {},
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    const addBResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-B',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:00:05.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () => {},
      removeFromCloud: async () => {},
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    assert.equal(addBResult, true);
    assert.deepEqual(
      entries.map((e) => e.cafeId),
      ['cafe-B', 'cafe-A']
    );

    rejectCafeA(new Error('network-fail'));
    const addAResult = await addAPromise;
    assert.equal(addAResult, false);
    // cafe-B MUST remain untouched!
    assert.deepEqual(
      entries.map((e) => e.cafeId),
      ['cafe-B']
    );

    // Case B: Remove cafe-B fails while concurrent add of cafe-C succeeds -> cafe-B restored AND cafe-C stays
    let rejectRemoveB!: (err: Error) => void;
    const removeBPromise = executeFavoriteCafeToggle({
      cafeId: 'cafe-B',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:01:00.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () => {},
      removeFromCloud: async () =>
        new Promise<void>((_, reject) => {
          rejectRemoveB = reject;
        }),
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    const addCResult = await executeFavoriteCafeToggle({
      cafeId: 'cafe-C',
      user: { uid: 'u1', emailVerified: true },
      currentEntries: entries,
      inFlightIds: inFlight,
      nowIso: () => '2026-05-01T12:01:10.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () => {},
      removeFromCloud: async () => {},
      onRequireSignIn: () => {},
      onErrorMessage: () => {},
      formatFallbackError: () => 'err',
    });

    assert.equal(addCResult, true);
    rejectRemoveB(new Error('permission-denied'));
    const removeBResult = await removeBPromise;
    assert.equal(removeBResult, false);
    assert.deepEqual(
      entries.map((e) => e.cafeId),
      ['cafe-C', 'cafe-B']
    );
    const restoredB = entries.find((e) => e.cafeId === 'cafe-B');
    assert.equal(restoredB?.createdAt, '2026-05-01T12:00:05.000Z');
  });

  it('3. Account switch mid-flight prevents stale writes, rollbacks, or errors from affecting the new account', async () => {
    let activeUid: string | null = 'user-1';
    let entries: SavedCafeEntry[] = [];
    const errors: string[] = [];
    let rejectUser1Save!: (err: Error) => void;

    const user1Toggle = executeFavoriteCafeToggle({
      cafeId: 'cafe-X',
      user: { uid: 'user-1', emailVerified: true },
      currentEntries: entries,
      getActiveUid: () => activeUid,
      inFlightIds: new Set(),
      nowIso: () => '2026-05-01T12:00:00.000Z',
      applyEntries: (u) => {
        entries = u(entries);
      },
      saveToCloud: async () =>
        new Promise<void>((_, reject) => {
          rejectUser1Save = reject;
        }),
      removeFromCloud: async () => {},
      onRequireSignIn: () => {},
      onErrorMessage: (m) => errors.push(m),
      formatFallbackError: () => 'user-1 error',
    });

    // Switch account to user-2 and set user-2's saved cafes
    activeUid = 'user-2';
    const user2Entries: SavedCafeEntry[] = [
      { ownerUid: 'user-2', cafeId: 'cafe-X', createdAt: '2026-05-01T11:00:00.000Z' },
    ];
    entries = [...user2Entries];

    // Now user-1's in-flight save rejects -> MUST NOT roll back user-2's cafe-X or toast user-2
    rejectUser1Save(new Error('network-error'));
    const res = await user1Toggle;
    assert.equal(res, false);
    assert.deepEqual(entries, user2Entries);
    assert.deepEqual(errors, []);
  });

  it('4. Directory status guard never shows "هذا الكافيه لم يعد متاحاً" when cafes directory failed or is empty', () => {
    assert.equal(
      getFavoritesDirectoryStatus({
        savedCount: 3,
        cafesCount: 0,
        cafesLoading: true,
        dataError: null,
        hasLoadedData: false,
      }),
      'loading'
    );
    assert.equal(
      getFavoritesDirectoryStatus({
        savedCount: 3,
        cafesCount: 0,
        cafesLoading: false,
        dataError: 'فشل التحميل',
        hasLoadedData: false,
      }),
      'error'
    );
    assert.equal(
      getFavoritesDirectoryStatus({
        savedCount: 3,
        cafesCount: 0,
        cafesLoading: false,
        dataError: null,
        hasLoadedData: true,
      }),
      'error'
    );
    assert.equal(
      getFavoritesDirectoryStatus({
        savedCount: 3,
        cafesCount: 10,
        cafesLoading: false,
        dataError: null,
        hasLoadedData: true,
      }),
      'ready'
    );

    const favSrc = fs.readFileSync(path.join(ROOT, 'src/components/screens/FavoritesScreen.tsx'), 'utf8');
    assert.ok(favSrc.includes('SAVED_CAFES_LOAD_ERROR_MESSAGE'));
    assert.ok(favSrc.includes('CAFES_DIRECTORY_LOAD_ERROR_MESSAGE'));
    assert.equal(SAVED_CAFES_LOAD_ERROR_MESSAGE, 'تعذّر تحميل مفضلتك');
    assert.equal(CAFES_DIRECTORY_LOAD_ERROR_MESSAGE, 'تعذّر تحميل دليل الكافيهات');
    assert.ok(favSrc.includes('إعادة المحاولة'));
  });
});

