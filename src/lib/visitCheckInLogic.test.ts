import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REQUIRED_VERCEL_VISIT_ENV_VARS,
  VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
  VISIT_COOLDOWN_MS,
  VISIT_MAX_ACCURACY_METERS,
  VISIT_MAX_DISTANCE_METERS,
  buildPlaceQrCheckInUrl,
  buildPlaceQrDocId,
  buildVisitVerificationDocId,
  checkVisitCooldown,
  describeGeolocationErrorArabic,
  evaluateVisitApiEnv,
  generateSecureQrToken,
  haversineDistanceMeters,
  parsePlaceQrPayload,
  validateVisitProximityAndAccuracy,
} from './visitCheckInLogic';
import { computeTop10Cafes } from './coffeeLogic';
import { canMemberRateCafe } from './ownershipLogic';
import { Cafe } from '../types';

test('11.أ: validateVisitProximityAndAccuracy enforces 150m distance and 100m GPS accuracy boundaries', () => {
  assert.equal(VISIT_MAX_DISTANCE_METERS, 150);
  assert.equal(VISIT_MAX_ACCURACY_METERS, 100);

  const placeLat = 33.3152;
  const placeLng = 44.3661;

  // ~0m distance, exact 100m accuracy -> accepted
  const okAtExactAccuracy = validateVisitProximityAndAccuracy({
    userLat: placeLat,
    userLng: placeLng,
    accuracyMeters: 100,
    placeLat,
    placeLng,
  });
  assert.equal(okAtExactAccuracy.ok, true);

  // 101m accuracy -> rejected (LOW_ACCURACY)
  const lowAcc = validateVisitProximityAndAccuracy({
    userLat: placeLat,
    userLng: placeLng,
    accuracyMeters: 101,
    placeLat,
    placeLng,
  });
  assert.equal(lowAcc.ok, false);
  if (!lowAcc.ok) assert.equal(lowAcc.code, 'LOW_ACCURACY');

  // ~140m north (1 deg lat ~= 111,195m -> 0.00126 deg ~= 140m) -> accepted
  const inside150 = validateVisitProximityAndAccuracy({
    userLat: placeLat + 0.00126,
    userLng: placeLng,
    accuracyMeters: 25,
    placeLat,
    placeLng,
  });
  assert.equal(inside150.ok, true);
  if (inside150.ok) {
    assert.ok(inside150.distanceMeters <= 150 && inside150.distanceMeters >= 130);
  }

  // ~165m north (0.00148 deg ~= 165m) -> rejected (TOO_FAR)
  const outside150 = validateVisitProximityAndAccuracy({
    userLat: placeLat + 0.00148,
    userLng: placeLng,
    accuracyMeters: 15,
    placeLat,
    placeLng,
  });
  assert.equal(outside150.ok, false);
  if (!outside150.ok) {
    assert.equal(outside150.code, 'TOO_FAR');
    assert.ok((outside150.distanceMeters || 0) > 150);
  }

  // Invalid coordinates -> rejected
  const invalid = validateVisitProximityAndAccuracy({
    userLat: NaN,
    userLng: placeLng,
    accuracyMeters: 10,
    placeLat,
    placeLng,
  });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, 'INVALID_COORDS');

  // Sanity check Haversine zero distance
  assert.equal(haversineDistanceMeters(placeLat, placeLng, placeLat, placeLng), 0);
});

test('11.ج: checkVisitCooldown enforces 1 stamp per place every 12 hours', () => {
  const now = 1_750_000_000_000;

  // No previous visit -> allowed
  assert.equal(checkVisitCooldown(null, now).allowed, true);
  assert.equal(checkVisitCooldown(undefined, now).allowed, true);

  // 11h 59m ago -> blocked
  const elevenHours59MinAgo = now - (VISIT_COOLDOWN_MS - 60_000);
  const blocked = checkVisitCooldown(elevenHours59MinAgo, now);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.remainingMs >= 60_000);
  assert.ok((blocked.message || '').includes('12 ساعة'));

  // Exactly 12h ago -> allowed
  const twelveHoursAgo = now - VISIT_COOLDOWN_MS;
  assert.equal(checkVisitCooldown(twelveHoursAgo, now).allowed, true);
});

test('11.ب & 11.و: QR payload building, parsing, and doc IDs work for both cafes and roasteries', () => {
  const token = generateSecureQrToken();
  assert.match(token, /^[0-9a-f]{32}$/);

  const cafeUrl = buildPlaceQrCheckInUrl('https://iqcoffee.example/', 'cafe', 'cafe-baghdad-1', token);
  assert.equal(cafeUrl, `https://iqcoffee.example/cafes/cafe-baghdad-1?checkin_qr=${token}`);
  const parsedCafe = parsePlaceQrPayload(cafeUrl);
  assert.deepEqual(parsedCafe, { entityType: 'cafe', entityId: 'cafe-baghdad-1', token });

  const roasteryUrl = buildPlaceQrCheckInUrl('https://iqcoffee.example', 'roastery', 'r-tonbon', token);
  assert.equal(roasteryUrl, `https://iqcoffee.example/roasteries/r-tonbon?checkin_qr=${token}`);
  const parsedRoastery = parsePlaceQrPayload(roasteryUrl);
  assert.deepEqual(parsedRoastery, { entityType: 'roastery', entityId: 'r-tonbon', token });

  // Compact format support
  const compact = parsePlaceQrPayload(`iqc-checkin:roastery:r-tonbon:${token}`);
  assert.deepEqual(compact, { entityType: 'roastery', entityId: 'r-tonbon', token });

  // Malformed or short token rejected
  assert.equal(parsePlaceQrPayload('https://iqcoffee.example/cafes/c1?checkin_qr=short'), null);
  assert.equal(parsePlaceQrPayload('https://iqcoffee.example/suppliers/s1?checkin_qr=' + token), null);
  assert.equal(parsePlaceQrPayload('random-text'), null);

  // Canonical document IDs
  assert.equal(buildVisitVerificationDocId('cafe', 'c1', 'uid-42'), 'cafe_c1_uid-42');
  assert.equal(buildVisitVerificationDocId('roastery', 'r1', 'uid-42'), 'roastery_r1_uid-42');
  assert.equal(buildPlaceQrDocId('cafe', 'c1'), 'cafe_c1');
  assert.equal(buildPlaceQrDocId('roastery', 'r1'), 'roastery_r1');
});

test('11.هـ: describeGeolocationErrorArabic explains permission denial and privacy clearly', () => {
  const denied = describeGeolocationErrorArabic(1);
  assert.ok(denied.title.includes('رفض'));
  assert.ok(denied.body.includes('150 متراً'));
  assert.ok(denied.body.includes('لا نقوم بحفظ موقعك'));
  assert.ok(Array.isArray(denied.steps) && denied.steps.length >= 2);

  const unavailable = describeGeolocationErrorArabic(2);
  assert.ok(unavailable.title.length > 0);
  const timeout = describeGeolocationErrorArabic(3);
  assert.ok(timeout.title.length > 0);
});

test('11ز: evaluateVisitApiEnv lists missing Vercel env var names only and flags placeholder project ID', () => {
  assert.equal(VISIT_CHECKIN_UNAVAILABLE_MESSAGE, 'الختم غير متاح حالياً');

  const allMissing = evaluateVisitApiEnv({});
  assert.equal(allMissing.available, false);
  assert.deepEqual(allMissing.missingVars, [...REQUIRED_VERCEL_VISIT_ENV_VARS]);

  const partial = evaluateVisitApiEnv({
    FIREBASE_PROJECT_ID: 'remixed-project-id',
    FIREBASE_DATABASE_ID: 'ai-studio-db',
    FIREBASE_CLIENT_EMAIL: 'svc@proj.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: '   ',
  });
  assert.equal(partial.available, false);
  assert.deepEqual(partial.missingVars, ['FIREBASE_PROJECT_ID', 'FIREBASE_PRIVATE_KEY']);

  const complete = evaluateVisitApiEnv({
    FIREBASE_PROJECT_ID: 'real-proj',
    FIREBASE_DATABASE_ID: 'ai-studio-db',
    FIREBASE_CLIENT_EMAIL: 'svc@proj.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----',
  });
  assert.equal(complete.available, true);
  assert.deepEqual(complete.missingVars, []);
});

test('12.د: computeTop10Cafes counts ratings from visit-stamp holders ONLY and excludes unstamped or revoked stamps', () => {
  const cafes: Cafe[] = [
    {
      id: 'c-unstamped',
      name: 'كافيه بدون أختام',
      governorate: 'بغداد',
      neighborhood: 'المنصور',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: [
        { id: 'u1', memberId: 'm1', coffee: 5, service: 5, place: 5, createdAt: '2026-05-01' },
        { id: 'u2', memberId: 'm2', coffee: 5, service: 5, place: 5, createdAt: '2026-05-02' },
        { id: 'u3', memberId: 'm3', coffee: 5, service: 5, place: 5, createdAt: '2026-05-03' },
        { id: 'u4', memberId: 'm4', coffee: 5, service: 5, place: 5, createdAt: '2026-05-04' },
      ],
    },
    {
      id: 'c-stamped',
      name: 'كافيه بأختام زيارة',
      governorate: 'بغداد',
      neighborhood: 'الكرادة',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: [
        { id: 's1', memberId: 'm1', coffee: 4, service: 4, place: 4, hasVisitStamp: true, createdAt: '2026-05-01' },
        { id: 's2', memberId: 'm2', coffee: 4, service: 4, place: 4, verifiedVisit: true, createdAt: '2026-05-02' },
        { id: 's3', memberId: 'm3', coffee: 4, service: 4, place: 4, hasVisitStamp: true, createdAt: '2026-05-03' },
        // Unstamped 1-star rating should be ignored in Top 10 score
        { id: 's4', memberId: 'm4', coffee: 1, service: 1, place: 1, createdAt: '2026-05-04' },
      ],
    },
  ];

  const ranked = computeTop10Cafes(cafes);
  assert.deepEqual(ranked.map((r) => r.cafe.id), ['c-stamped']);
  assert.equal(ranked[0].uniqueRaters, 3);
  assert.equal(ranked[0].rawAverage, 4);

  // If one of the 3 stamped visits is revoked by admin, cafe drops below 3-rater threshold
  const afterRevoke = computeTop10Cafes(cafes, undefined, 3, {
    revokedStampKeys: new Set(['c-stamped_m1']),
  });
  assert.equal(afterRevoke.length, 0);

  // If a previously unstamped rating has a server verification record in verifiedStampKeys, it counts
  const withServerKeys = computeTop10Cafes(cafes, undefined, 3, {
    verifiedStampKeys: new Set(['c-unstamped_m1', 'c-unstamped_m2', 'c-unstamped_m3']),
  });
  assert.deepEqual(withServerKeys.map((r) => r.cafe.id), ['c-unstamped', 'c-stamped']);
});

test('12.هـ: canMemberRateCafe blocks claimed Owner & Managers, but allows Admin who added an unclaimed cafe', () => {
  const unclaimedByAdmin: Cafe = {
    id: 'c-admin-added',
    name: 'كافيه مضاف من الإدارة',
    governorate: 'بغداد',
    neighborhood: 'الجادرية',
    about: '',
    specialty: 'إسبريسو',
    status: 'approved',
    ownership: 'unclaimed',
    ownerMemberId: null,
    addedByAdminUid: 'admin-uid-1',
    ratings: [],
  };
  assert.equal(canMemberRateCafe(unclaimedByAdmin, 'admin-uid-1').allowed, true);

  const claimedCafe: Cafe = {
    ...unclaimedByAdmin,
    id: 'c-claimed',
    ownership: 'claimed',
    ownerMemberId: 'owner-uid-1',
    managers: ['manager-uid-1'],
  };
  assert.equal(canMemberRateCafe(claimedCafe, 'owner-uid-1').allowed, false);
  assert.equal(canMemberRateCafe(claimedCafe, 'manager-uid-1').allowed, false);
  assert.equal(canMemberRateCafe(claimedCafe, 'admin-uid-1').allowed, true);
  assert.equal(canMemberRateCafe(claimedCafe, 'regular-member-uid').allowed, true);
});
