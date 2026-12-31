import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BAGHDAD_UTC_OFFSET_MS,
  ONE_DAY_MS,
  VISIT_MAX_ACCURACY_METERS,
  VISIT_MAX_DISTANCE_METERS,
  buildPlaceQrCheckInUrl,
  buildPlaceQrDocId,
  buildVisitStampDocId,
  buildVisitVerificationDocId,
  computeBaghdadDayKey,
  describeGeolocationErrorArabic,
  evaluateVisitStampCreateRule,
  generateSecureQrToken,
  getVisitErrorArabicMessage,
  hasStampedPlaceToday,
  haversineDistanceMeters,
  parsePlaceQrPayload,
  validateVisitProximityAndAccuracy,
  type VisitStampRuleContext,
} from './visitCheckInLogic';
import { computeTop10Cafes, isValidHttpsUrl } from './coffeeLogic';
import { canMemberRateCafe } from './ownershipLogic';
import { Cafe } from '../types';

const PLACE_LAT = 33.3152;
const PLACE_LNG = 44.3661;
const VALID_QR_TOKEN = '0123456789abcdef0123456789abcdef';
const BASE_TIME_MS = Date.UTC(2026, 4, 15, 12, 0, 0); // 15:00 Baghdad

function buildValidRuleContext(overrides: Partial<VisitStampRuleContext> = {}): VisitStampRuleContext {
  const requestTimeMs = overrides.requestTimeMs ?? BASE_TIME_MS;
  const dayKey = computeBaghdadDayKey(requestTimeMs);
  const uid = overrides.incoming?.uid ?? 'member-uid-1';
  const placeId = overrides.incoming?.placeId ?? 'cafe-baghdad-1';
  return {
    authUid: 'member-uid-1',
    authVerified: true,
    requestTimeMs,
    stampDocId: buildVisitStampDocId(uid, placeId, dayKey),
    docAlreadyExists: false,
    incoming: {
      uid,
      targetType: 'cafe',
      placeId,
      dayKey,
      stampedAtIsRequestTime: true,
      userLat: PLACE_LAT + 0.0005, // ~55m north
      userLng: PLACE_LNG,
      accuracyMeters: 20,
      qrVerified: true,
      qrToken: VALID_QR_TOKEN,
      revoked: false,
      ...(overrides.incoming || {}),
    },
    placeDoc: {
      exists: true,
      status: 'approved',
      lat: PLACE_LAT,
      lng: PLACE_LNG,
      ...(overrides.placeDoc || {}),
    },
    privateQrDoc: {
      exists: true,
      token: VALID_QR_TOKEN,
      ...(overrides.privateQrDoc || {}),
    },
    ...overrides,
  };
}

test('أ.1–أ.6 (قواعد الختم): قريب + QR صحيح مسموح، والبعيد والرمز الغلط والتكرار وانتحال الهوية مرفوضة', () => {
  // 1. Close (<= 150m) with valid QR -> ALLOWED
  const closeWithQr = evaluateVisitStampCreateRule(buildValidRuleContext());
  assert.equal(closeWithQr.allowed, true);
  assert.ok((closeWithQr.distanceMeters ?? 999) <= 150);

  // 2. Close (<= 150m) GPS-only (no QR) -> ALLOWED
  const closeGpsOnly = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      incoming: {
        uid: 'member-uid-1',
        targetType: 'cafe',
        placeId: 'cafe-baghdad-1',
        dayKey: computeBaghdadDayKey(BASE_TIME_MS),
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT + 0.00126, // ~140m
        userLng: PLACE_LNG,
        accuracyMeters: 30,
        qrVerified: false,
        qrToken: undefined,
      },
    })
  );
  assert.equal(closeGpsOnly.allowed, true);

  // 3. Far (> 150m, ~220m away) -> DENIED (TOO_FAR)
  const farAway = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      incoming: {
        uid: 'member-uid-1',
        targetType: 'cafe',
        placeId: 'cafe-baghdad-1',
        dayKey: computeBaghdadDayKey(BASE_TIME_MS),
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT + 0.002, // ~222m
        userLng: PLACE_LNG,
        accuracyMeters: 15,
        qrVerified: true,
        qrToken: VALID_QR_TOKEN,
      },
    })
  );
  assert.equal(farAway.allowed, false);
  assert.equal(farAway.reason, 'TOO_FAR');
  assert.ok((farAway.distanceMeters ?? 0) > 150);

  // 4. Wrong QR token -> DENIED (INVALID_QR)
  const wrongQr = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      incoming: {
        uid: 'member-uid-1',
        targetType: 'cafe',
        placeId: 'cafe-baghdad-1',
        dayKey: computeBaghdadDayKey(BASE_TIME_MS),
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT,
        userLng: PLACE_LNG,
        accuracyMeters: 15,
        qrVerified: true,
        qrToken: 'ffffffffffffffffffffffffffffffff',
      },
    })
  );
  assert.equal(wrongQr.allowed, false);
  assert.equal(wrongQr.reason, 'INVALID_QR');

  // 5. Missing private QR doc when qrVerified=true -> DENIED (INVALID_QR)
  const missingQrDoc = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      privateQrDoc: { exists: false },
    })
  );
  assert.equal(missingQrDoc.allowed, false);
  assert.equal(missingQrDoc.reason, 'INVALID_QR');

  // 6. Duplicate same Baghdad day (deterministic doc already exists) -> DENIED (ALREADY_STAMPED_TODAY)
  const duplicateSameDay = evaluateVisitStampCreateRule(
    buildValidRuleContext({ docAlreadyExists: true })
  );
  assert.equal(duplicateSameDay.allowed, false);
  assert.equal(duplicateSameDay.reason, 'ALREADY_STAMPED_TODAY');

  // 7. Impersonation (incoming.uid !== request.auth.uid) -> DENIED (IMPERSONATION)
  const dayKey = computeBaghdadDayKey(BASE_TIME_MS);
  const impersonation = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      authUid: 'attacker-uid',
      stampDocId: buildVisitStampDocId('victim-uid', 'cafe-baghdad-1', dayKey),
      incoming: {
        uid: 'victim-uid',
        targetType: 'cafe',
        placeId: 'cafe-baghdad-1',
        dayKey,
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT,
        userLng: PLACE_LNG,
        accuracyMeters: 10,
        qrVerified: false,
      },
    })
  );
  assert.equal(impersonation.allowed, false);
  assert.equal(impersonation.reason, 'IMPERSONATION');

  // 8. Forged timestamp (stampedAt !== request.time) -> DENIED
  const forgedTimestamp = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      incoming: {
        uid: 'member-uid-1',
        targetType: 'cafe',
        placeId: 'cafe-baghdad-1',
        dayKey,
        stampedAtIsRequestTime: false,
        userLat: PLACE_LAT,
        userLng: PLACE_LNG,
        accuracyMeters: 10,
        qrVerified: false,
      },
    })
  );
  assert.equal(forgedTimestamp.allowed, false);
  assert.equal(forgedTimestamp.reason, 'INVALID_TIMESTAMP');

  // 9. Wrong doc ID (attempting to bypass 1-per-day deterministic ID) -> DENIED
  const wrongDocId = evaluateVisitStampCreateRule(
    buildValidRuleContext({ stampDocId: 'random_custom_id_123' })
  );
  assert.equal(wrongDocId.allowed, false);
  assert.equal(wrongDocId.reason, 'INVALID_DOC_ID');

  // 10. Place has no stored coordinates -> DENIED (PLACE_NO_LOCATION)
  const noLocation = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      placeDoc: { exists: true, status: 'approved', lat: undefined, lng: undefined },
    })
  );
  assert.equal(noLocation.allowed, false);
  assert.equal(noLocation.reason, 'PLACE_NO_LOCATION');
});

test('أ.2: حساب dayKey ليوم بغداد (UTC+3) يطابق القواعد ويتغير عند منتصف ليل بغداد', () => {
  // 20:59:59 UTC == 23:59:59 Baghdad (same Baghdad day)
  const beforeBaghdadMidnight = Date.UTC(2026, 4, 15, 20, 59, 59);
  // 21:00:00 UTC == 00:00:00 Baghdad (next Baghdad day)
  const atBaghdadMidnight = Date.UTC(2026, 4, 15, 21, 0, 0);

  const dayBefore = computeBaghdadDayKey(beforeBaghdadMidnight);
  const dayAfter = computeBaghdadDayKey(atBaghdadMidnight);

  assert.equal(dayBefore, Math.floor((beforeBaghdadMidnight + BAGHDAD_UTC_OFFSET_MS) / ONE_DAY_MS));
  assert.equal(dayAfter, dayBefore + 1);

  // hasStampedPlaceToday blocks repeat on same Baghdad day and allows after Baghdad midnight
  const stamps = [{ targetId: 'cafe-1', dayKey: dayBefore, revoked: false }];
  assert.equal(hasStampedPlaceToday(stamps, 'cafe-1', beforeBaghdadMidnight), true);
  assert.equal(hasStampedPlaceToday(stamps, 'cafe-1', atBaghdadMidnight), false);
});

test('أ.4 & أ.7: فحص المسافة (150م) ودقة GPS (100م) ورسائل الخطأ العربية الخمس', () => {
  assert.equal(VISIT_MAX_DISTANCE_METERS, 150);
  assert.equal(VISIT_MAX_ACCURACY_METERS, 100);
  assert.equal(haversineDistanceMeters(PLACE_LAT, PLACE_LNG, PLACE_LAT, PLACE_LNG), 0);

  const ok = validateVisitProximityAndAccuracy({
    userLat: PLACE_LAT + 0.00126,
    userLng: PLACE_LNG,
    accuracyMeters: 100,
    placeLat: PLACE_LAT,
    placeLng: PLACE_LNG,
  });
  assert.equal(ok.ok, true);

  const tooFar = validateVisitProximityAndAccuracy({
    userLat: PLACE_LAT + 0.00148,
    userLng: PLACE_LNG,
    accuracyMeters: 20,
    placeLat: PLACE_LAT,
    placeLng: PLACE_LNG,
  });
  assert.equal(tooFar.ok, false);
  if (!tooFar.ok) assert.equal(tooFar.code, 'TOO_FAR');

  const lowAcc = validateVisitProximityAndAccuracy({
    userLat: PLACE_LAT,
    userLng: PLACE_LNG,
    accuracyMeters: 101,
    placeLat: PLACE_LAT,
    placeLng: PLACE_LNG,
  });
  assert.equal(lowAcc.ok, false);
  if (!lowAcc.ok) assert.equal(lowAcc.code, 'LOW_ACCURACY');

  // Verify all 5 required Arabic error messages
  assert.ok(getVisitErrorArabicMessage('TOO_FAR', { distanceMeters: 300 }).title.includes('بعيد عن'));
  assert.ok(getVisitErrorArabicMessage('ALREADY_STAMPED_TODAY').title.includes('ختمت اليوم'));
  assert.ok(getVisitErrorArabicMessage('INVALID_QR').title.includes('الرمز غلط'));
  assert.ok(getVisitErrorArabicMessage('LOCATION_OFF').title.includes('الموقع مطفي'));
  assert.ok(getVisitErrorArabicMessage('PLACE_NO_LOCATION').title.includes('بدون موقع محدد'));

  const denied = describeGeolocationErrorArabic(1);
  assert.ok(denied.title.includes('الموقع مطفي'));
  assert.ok(Array.isArray(denied.steps) && denied.steps.length >= 2);
});

test('QR payload building, parsing, and canonical doc IDs for cafes and roasteries', () => {
  const token = generateSecureQrToken();
  assert.match(token, /^[0-9a-f]{32}$/);

  const cafeUrl = buildPlaceQrCheckInUrl('https://iqcoffee.example/', 'cafe', 'cafe-baghdad-1', token);
  assert.equal(cafeUrl, `https://iqcoffee.example/cafes/cafe-baghdad-1?checkin_qr=${token}`);
  assert.deepEqual(parsePlaceQrPayload(cafeUrl), {
    entityType: 'cafe',
    entityId: 'cafe-baghdad-1',
    token,
  });

  const roasteryUrl = buildPlaceQrCheckInUrl('https://iqcoffee.example', 'roastery', 'r-tonbon', token);
  assert.deepEqual(parsePlaceQrPayload(roasteryUrl), {
    entityType: 'roastery',
    entityId: 'r-tonbon',
    token,
  });

  assert.equal(parsePlaceQrPayload('https://iqcoffee.example/cafes/c1?checkin_qr=short'), null);
  assert.equal(buildVisitStampDocId('u1', 'c1', 20588), 'u1_c1_20588');
  assert.equal(buildVisitVerificationDocId('cafe', 'c1', 'u1'), 'cafe_c1_u1');
  assert.equal(buildPlaceQrDocId('cafe', 'c1'), 'cafe_c1');
  assert.equal(buildPlaceQrDocId('roastery', 'r1'), 'roastery_r1');
});

test('د.3: isValidHttpsUrl accepts https:// ONLY and rejects http/javascript/data/malformed URLs', () => {
  assert.equal(isValidHttpsUrl('https://tonbon.iq/shop/ethiopia'), true);
  assert.equal(isValidHttpsUrl('https://instagram.com/tonbon'), true);
  assert.equal(isValidHttpsUrl('http://tonbon.iq/shop'), false);
  assert.equal(isValidHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpsUrl('data:text/html,hi'), false);
  assert.equal(isValidHttpsUrl(''), false);
  assert.equal(isValidHttpsUrl('not-a-url'), false);
});

test('12.د & 12.هـ: computeTop10Cafes and canMemberRateCafe stay intact', () => {
  const cafes: Cafe[] = [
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
        { id: 's4', memberId: 'm4', coffee: 1, service: 1, place: 1, createdAt: '2026-05-04' },
      ],
    },
  ];
  const ranked = computeTop10Cafes(cafes);
  assert.deepEqual(ranked.map((r) => r.cafe.id), ['c-stamped']);
  assert.equal(ranked[0].uniqueRaters, 3);
  assert.equal(ranked[0].rawAverage, 4);

  const claimedCafe: Cafe = {
    ...cafes[0],
    ownership: 'claimed',
    ownerMemberId: 'owner-uid-1',
    managers: ['manager-uid-1'],
    addedByAdminUid: 'admin-uid-1',
  };
  assert.equal(canMemberRateCafe(claimedCafe, 'owner-uid-1').allowed, false);
  assert.equal(canMemberRateCafe(claimedCafe, 'manager-uid-1').allowed, false);
  assert.equal(canMemberRateCafe(claimedCafe, 'admin-uid-1').allowed, true);
});

test('onlineOnly roastery rejects visit stamps in rule mirror and firestore.rules without touching cafes', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const dayKey = computeBaghdadDayKey(BASE_TIME_MS);

  // 1. Rule mirror: onlineOnly roastery -> DENIED even at 0m with valid QR
  const onlineRoasteryAttempt = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      stampDocId: buildVisitStampDocId('member-uid-1', 'roastery-online-1', dayKey),
      incoming: {
        uid: 'member-uid-1',
        targetType: 'roastery',
        placeId: 'roastery-online-1',
        dayKey,
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT,
        userLng: PLACE_LNG,
        accuracyMeters: 10,
        qrVerified: true,
        qrToken: VALID_QR_TOKEN,
      },
      placeDoc: {
        exists: true,
        status: 'approved',
        onlineOnly: true,
        lat: PLACE_LAT,
        lng: PLACE_LNG,
      },
    })
  );
  assert.equal(onlineRoasteryAttempt.allowed, false);
  assert.equal(onlineRoasteryAttempt.reason, 'ONLINE_ONLY_ROASTERY');

  // 2. Rule mirror: normal roastery (onlineOnly omitted / false) -> ALLOWED
  const physicalRoasteryAttempt = evaluateVisitStampCreateRule(
    buildValidRuleContext({
      stampDocId: buildVisitStampDocId('member-uid-1', 'roastery-phys-1', dayKey),
      incoming: {
        uid: 'member-uid-1',
        targetType: 'roastery',
        placeId: 'roastery-phys-1',
        dayKey,
        stampedAtIsRequestTime: true,
        userLat: PLACE_LAT,
        userLng: PLACE_LNG,
        accuracyMeters: 10,
        qrVerified: false,
      },
      placeDoc: {
        exists: true,
        status: 'approved',
        lat: PLACE_LAT,
        lng: PLACE_LNG,
      },
    })
  );
  assert.equal(physicalRoasteryAttempt.allowed, true);

  // 3. Static contract check against firestore.rules
  const rulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');

  const visitDistMatch = rulesText.match(/function isWithinVisitStampDistance\(data\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(visitDistMatch, 'isWithinVisitStampDistance must exist in firestore.rules');
  assert.ok(
    visitDistMatch[0].includes("get(/databases/$(database)/documents/roasteries/$(data.placeId)).data.get('onlineOnly', false) != true"),
    'visit_stamps must reject roasteries with onlineOnly == true'
  );
  assert.equal(
    visitDistMatch[0].includes("cafes/$(data.placeId)).data.get('onlineOnly'"),
    false,
    'cafe visit stamp distance rule must not be changed'
  );

  const validRoasteryMatch = rulesText.match(/function isValidRoastery\(data\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(validRoasteryMatch, 'isValidRoastery must exist in firestore.rules');
  assert.ok(validRoasteryMatch[0].includes("'onlineOnly'"), 'isValidRoastery hasOnly must include onlineOnly');
  assert.ok(
    validRoasteryMatch[0].includes("isValidOptionalBool(data, 'onlineOnly')"),
    'isValidRoastery must validate onlineOnly as optional bool'
  );

  const roasteryMatchBlock = rulesText.match(/match \/roasteries\/\{roasteryId\}\s*\{[\s\S]*?allow delete:[^\n]*\n\s*\}/);
  assert.ok(roasteryMatchBlock, 'match /roasteries/{roasteryId} must exist in firestore.rules');
  assert.ok(
    roasteryMatchBlock[0].includes("'onlineOnly', 'updatedAt'"),
    'owner/manager update allowlist on roasteries must include onlineOnly'
  );

  const validCafeMatch = rulesText.match(/function isValidCafe\(data\)\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(validCafeMatch, 'isValidCafe must exist in firestore.rules');
  assert.equal(validCafeMatch[0].includes('onlineOnly'), false, 'isValidCafe must remain unchanged');
});

