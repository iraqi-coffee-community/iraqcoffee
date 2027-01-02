import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  baghdadDayClockToUtcMs,
  baghdadIsoToDayNumber,
  buildWeeklyStaffSummaries,
  computeAttendanceLateness,
  computeEspressoRatio,
  computeOpsShiftDurationMinutes,
  dayNumberToBaghdadIso,
  evaluateCafeOpsSubscription,
  findLatestRelevantOpsLog,
  formatOpsLogCsvDetails,
  generateCafeOpsCsv,
  getBaghdadDayNumber,
  getDefaultClosingLogDayOffset,
  getOpsChecklistTemplate,
  getWeekdayIndexSat0,
  getWeekStartSaturday,
  hasFridgeTempAlert,
  isAfterMidnightClosingWindow,
  isOpsLogDayAllowed,
  isOvernightOpsShift,
  isValidOpsShiftRange,
  MS_PER_DAY,
  OPS_EXPORT_MAX_DAYS,
  parseOpsNumberInput,
  resolveActiveMemberAttendance,
  resolveCafeOpsRole,
  sanitizeCsvCell,
  validateAttendanceCheckoutCorrection,
  validateOpsExportRange,
} from './cafeOpsLogic';
import {
  CAFE_MENU_RESYNC_OWN_SENTINEL,
  hasCafeMenuConflict,
  parseMenuPriceInput,
} from './cafeMenuLogic';
import {
  EMPTY_CAFE_FILTER_CRITERIA,
  filterCafesByCriteria,
  matchesCafeSearch,
  parseCafeFiltersFromSearch,
} from './cafeFeaturesLogic';
import {
  buildInitialHistoryUrl,
  getParentRoute,
  pathToRoute,
  routeToPath,
} from './urlRouting';
import { buildPageSeo, CANONICAL_ORIGIN } from './seo';
import { TRANSLATIONS } from './i18n';
import type { Cafe, CafeOpsAttendance, CafeOpsConfig, CafeOpsLog, CafeTeamMember } from '../types';

const makeCafe = (overrides: Partial<Cafe> = {}): Cafe => ({
  id: 'cafe-1',
  name: 'كرايندرز | The Grinders',
  governorate: 'البصرة',
  neighborhood: 'العشار',
  cafeType: 'كافيه مختص',
  specialty: 'V60',
  about: 'قهوة مختصة',
  ownerMemberId: 'owner-1',
  managers: ['manager-1'],
  status: 'approved',
  ratings: [],
  offers: [],
  ...overrides,
});

// ================= SECTION 3: BAGHDAD DAY NUMBER NEAR MIDNIGHT =================

test('Baghdad dayNumber flips accurately at 21:00 UTC (00:00 Baghdad UTC+3)', () => {
  const beforeMidnightUtc = Date.UTC(2026, 4, 10, 20, 59, 59); // 2026-05-10 23:59:59 Baghdad
  const atMidnightUtc = Date.UTC(2026, 4, 10, 21, 0, 0); // 2026-05-11 00:00:00 Baghdad

  const dayBefore = getBaghdadDayNumber(beforeMidnightUtc);
  const dayAfter = getBaghdadDayNumber(atMidnightUtc);

  assert.equal(dayAfter - dayBefore, 1);
  assert.equal(dayNumberToBaghdadIso(dayBefore), '2026-05-10');
  assert.equal(dayNumberToBaghdadIso(dayAfter), '2026-05-11');
  assert.equal(baghdadIsoToDayNumber('2026-05-11'), dayAfter);
});

test('isOpsLogDayAllowed permits today and yesterday only', () => {
  const today = baghdadIsoToDayNumber('2026-05-11')!;
  assert.equal(isOpsLogDayAllowed(today, today), true);
  assert.equal(isOpsLogDayAllowed(today - 1, today), true);
  assert.equal(isOpsLogDayAllowed(today - 2, today), false);
  assert.equal(isOpsLogDayAllowed(today + 1, today), false);
});

test('week starts on Saturday (Sat=0 .. Fri=6)', () => {
  // 2026-05-09 is Saturday, 2026-05-15 is Friday
  const sat = baghdadIsoToDayNumber('2026-05-09')!;
  const sun = baghdadIsoToDayNumber('2026-05-10')!;
  const fri = baghdadIsoToDayNumber('2026-05-15')!;

  assert.equal(getWeekdayIndexSat0(sat), 0);
  assert.equal(getWeekdayIndexSat0(sun), 1);
  assert.equal(getWeekdayIndexSat0(fri), 6);
  assert.equal(getWeekStartSaturday(fri), sat);
});

// ================= SECTION 3: LATENESS & OVERNIGHT SHIFTS =================

test('computeAttendanceLateness flags late strictly when > 10 minutes after shift start', () => {
  const day = baghdadIsoToDayNumber('2026-05-11')!;
  const shiftStartMs = baghdadDayClockToUtcMs(day, '08:00', false)!;

  // Early arrival (-5 min)
  const early = computeAttendanceLateness(
    { dayNumber: day, memberUid: 'u1', start: '08:00' },
    { dayNumber: day, memberUid: 'u1', inAtMs: shiftStartMs - 5 * 60_000 }
  );
  assert.equal(early.isLate, false);
  assert.equal(early.lateMinutes, 0);

  // Exactly 10 minutes late -> NOT flagged late
  const onGrace = computeAttendanceLateness(
    { dayNumber: day, memberUid: 'u1', start: '08:00' },
    { dayNumber: day, memberUid: 'u1', inAtMs: shiftStartMs + 10 * 60_000 }
  );
  assert.equal(onGrace.isLate, false);
  assert.equal(onGrace.lateMinutes, 10);

  // 11 minutes late -> FLAGGED late
  const late = computeAttendanceLateness(
    { dayNumber: day, memberUid: 'u1', start: '08:00' },
    { dayNumber: day, memberUid: 'u1', inAtMs: shiftStartMs + 11 * 60_000 }
  );
  assert.equal(late.isLate, true);
  assert.equal(late.lateMinutes, 11);
});

test('overnight shift (16:00 -> 00:30) is valid, flagged overnight, and computes 510 minutes', () => {
  assert.equal(isValidOpsShiftRange('16:00', '00:30'), true);
  assert.equal(isOvernightOpsShift('16:00', '00:30'), true);
  assert.equal(computeOpsShiftDurationMinutes('16:00', '00:30'), 510);

  // Same start & end is invalid
  assert.equal(isValidOpsShiftRange('08:00', '08:00'), false);

  // Normal daytime shift
  assert.equal(isOvernightOpsShift('08:00', '16:00'), false);
  assert.equal(computeOpsShiftDurationMinutes('08:00', '16:00'), 480);
});

test('validateAttendanceCheckoutCorrection enforces inAt < outAt <= inAt+24h and <= now', () => {
  const inAtMs = Date.UTC(2026, 4, 11, 5, 0, 0); // 08:00 Baghdad
  const nowMs = inAtMs + 10 * 60 * 60 * 1000; // 10h later (within 24h window)

  assert.deepEqual(
    validateAttendanceCheckoutCorrection({ inAtMs, outAtMs: inAtMs, nowMs }),
    { ok: false, reason: 'before_in' }
  );
  assert.deepEqual(
    validateAttendanceCheckoutCorrection({
      inAtMs,
      outAtMs: inAtMs + 25 * 60 * 60 * 1000,
      nowMs: inAtMs + 30 * 60 * 60 * 1000,
    }),
    { ok: false, reason: 'after_24h' }
  );
  assert.deepEqual(
    validateAttendanceCheckoutCorrection({
      inAtMs,
      outAtMs: nowMs + 60_000,
      nowMs,
    }),
    { ok: false, reason: 'in_future' }
  );
  assert.deepEqual(
    validateAttendanceCheckoutCorrection({
      inAtMs,
      outAtMs: inAtMs + 8.5 * 60 * 60 * 1000,
      nowMs,
    }),
    { ok: true }
  );
});

// ================= SECTION 3: FREE TRIAL & SUBSCRIPTION EXPIRY =================

test('evaluateCafeOpsSubscription handles unactivated, active trial with 14d/3d warnings, subscribed, and expired', () => {
  const nowMs = Date.UTC(2026, 5, 1, 9, 0, 0);

  const unactivated = evaluateCafeOpsSubscription(null, nowMs);
  assert.equal(unactivated.isActivated, false);
  assert.equal(unactivated.isWritable, false);
  assert.equal(unactivated.phase, 'unactivated');

  const trial30: CafeOpsConfig = {
    cafeId: 'c1',
    startedByUid: 'owner-1',
    startedAt: new Date(nowMs - 60 * MS_PER_DAY).toISOString(),
    startedAtMs: nowMs - 60 * MS_PER_DAY,
    trialEndsAt: new Date(nowMs + 30 * MS_PER_DAY).toISOString(),
    trialEndsAtMs: nowMs + 30 * MS_PER_DAY,
    updatedAt: new Date(nowMs).toISOString(),
    updatedAtMs: nowMs,
  };
  const s30 = evaluateCafeOpsSubscription(trial30, nowMs);
  assert.equal(s30.isWritable, true);
  assert.equal(s30.phase, 'trial');
  assert.equal(s30.reminderLevel, 'none');
  assert.equal(s30.remainingDays, 30);

  const s14 = evaluateCafeOpsSubscription(
    { ...trial30, trialEndsAtMs: nowMs + 10 * MS_PER_DAY },
    nowMs
  );
  assert.equal(s14.reminderLevel, '14d');

  const s3 = evaluateCafeOpsSubscription(
    { ...trial30, trialEndsAtMs: nowMs + 2 * MS_PER_DAY },
    nowMs
  );
  assert.equal(s3.reminderLevel, '3d');

  const expired = evaluateCafeOpsSubscription(
    { ...trial30, trialEndsAtMs: nowMs - 1000 },
    nowMs
  );
  assert.equal(expired.isActivated, true);
  assert.equal(expired.isWritable, false);
  assert.equal(expired.phase, 'expired');
  assert.equal(expired.reminderLevel, 'expired');

  const subscribed = evaluateCafeOpsSubscription(
    { ...trial30, trialEndsAtMs: nowMs - 1000, subscriptionEndsAtMs: nowMs + 90 * MS_PER_DAY },
    nowMs
  );
  assert.equal(subscribed.isWritable, true);
  assert.equal(subscribed.phase, 'subscribed');
});

// ================= SECTION 3: ESPRESSO RATIO, FRIDGE TEMP & CHECKLISTS =================

test('computeEspressoRatio & parseOpsNumberInput support Arabic digits', () => {
  assert.equal(parseOpsNumberInput('١٨.٥'), 18.5);
  assert.equal(parseOpsNumberInput('٣٦'), 36);
  assert.equal(computeEspressoRatio('١٨', '٣٦'), '1:2.0');
  assert.equal(computeEspressoRatio(18, 45), '1:2.5');
  assert.equal(computeEspressoRatio(0, 36), null);
});

test('hasFridgeTempAlert triggers strictly above 5°C', () => {
  assert.equal(hasFridgeTempAlert([{ name: 'ثلاجة الحليب', tempC: 4.5 }]), false);
  assert.equal(hasFridgeTempAlert([{ name: 'ثلاجة الحليب', tempC: 5.0 }]), false);
  assert.equal(hasFridgeTempAlert([{ name: 'ثلاجة الحليب', tempC: 5.1 }]), true);
});

test('getOpsChecklistTemplate loads checklists directly from PRINTABLE_TEMPLATES', () => {
  assert.ok(getOpsChecklistTemplate('opening').flatItems.length >= 4);
  assert.ok(getOpsChecklistTemplate('closing').flatItems.length >= 4);
  assert.ok(getOpsChecklistTemplate('cleaning_weekly').flatItems.length >= 3);
  assert.ok(getOpsChecklistTemplate('cleaning_monthly').flatItems.length >= 2);
});

// ================= SECTION 3: PERMISSIONS & PRIVACY =================

test('resolveCafeOpsRole grants leader to owner/manager, member to active team, and none to everyone else', () => {
  const cafe = makeCafe();
  const team: CafeTeamMember[] = [
    {
      id: 'cafe-1_barista-1',
      cafeId: 'cafe-1',
      cafeName: cafe.name,
      memberUid: 'barista-1',
      memberName: 'علي الباريستا',
      role: 'barista',
      status: 'active',
      invitedByUid: 'owner-1',
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
    },
    {
      id: 'cafe-1_pending-1',
      cafeId: 'cafe-1',
      cafeName: cafe.name,
      memberUid: 'pending-1',
      memberName: 'عضو معلق',
      role: 'trainee',
      status: 'pending',
      invitedByUid: 'owner-1',
      createdAt: '2026-05-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
    },
  ];

  assert.equal(resolveCafeOpsRole(cafe, 'owner-1', team), 'leader');
  assert.equal(resolveCafeOpsRole(cafe, 'manager-1', team), 'leader');
  assert.equal(resolveCafeOpsRole(cafe, 'barista-1', team), 'member');
  assert.equal(resolveCafeOpsRole(cafe, 'pending-1', team), 'none');
  assert.equal(resolveCafeOpsRole(cafe, 'super-admin-uid', team), 'none');
  assert.equal(resolveCafeOpsRole(cafe, null, team), 'none');
});

test('buildWeeklyStaffSummaries & CSV export contain neutral facts without salary or phone', () => {
  const day = baghdadIsoToDayNumber('2026-05-09')!;
  const startMs = baghdadDayClockToUtcMs(day, '08:00', false)!;
  const rows = buildWeeklyStaffSummaries({
    members: [
      { uid: 'u1', name: 'زيد' },
      { uid: 'u2', name: 'سارة' },
    ],
    weekStartDay: day,
    weekEndDay: day + 6,
    shifts: [
      {
        id: 's1',
        dayNumber: day,
        memberUid: 'u1',
        start: '08:00',
        end: '16:00',
        createdByUid: 'owner-1',
        createdAt: '2026-05-09T00:00:00Z',
        updatedAt: '2026-05-09T00:00:00Z',
      },
    ],
    attendance: [
      {
        id: `${day}_u1`,
        dayNumber: day,
        memberUid: 'u1',
        inAt: new Date(startMs + 15 * 60_000).toISOString(),
        inAtMs: startMs + 15 * 60_000,
        outAtMs: startMs + 8 * 60 * 60 * 1000,
      },
    ],
    logs: [],
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].memberUid, 'u1');
  assert.equal(rows[0].lateCount, 1);

  const csv = generateCafeOpsCsv({
    cafeName: 'كرايندرز',
    fromDay: day,
    toDay: day + 6,
    logs: [],
    shifts: [],
    attendance: [],
    memberNames: { u1: 'زيد', u2: 'سارة' },
  });
  assert.ok(csv.startsWith('\uFEFF'), 'CSV should start with UTF-8 BOM');
  assert.ok(!csv.includes('راتب'));
  assert.ok(!csv.includes('هاتف'));
});

test('Privacy policy and team invite consent include required cafe ops disclosure in ar, ku, en', () => {
  assert.equal(
    TRANSLATIONS.ar.privacy.s5Body,
    'إذا كنت ضمن فريق كافيه، فإن سجلات الجودة والشفتات والحضور الخاصة بك يراها صاحب الكافيه ومدراؤه وأنت فقط.'
  );
  assert.ok(TRANSLATIONS.ku.privacy.s5Body.length > 20);
  assert.ok(TRANSLATIONS.en.privacy.s5Body.toLowerCase().includes('quality'));

  assert.ok(
    TRANSLATIONS.ar.cafeTeam.acceptPublicNote.includes(
      'وإذا فعّل الكافيه المتابعة، يرى صاحبه ومدراؤه سجلاتك وحضورك فيه.'
    )
  );
  assert.ok(TRANSLATIONS.ku.cafeTeam.acceptPublicNote.length > 40);
  assert.ok(TRANSLATIONS.en.cafeTeam.acceptPublicNote.toLowerCase().includes('attendance'));
});

// ================= SECTION 2: MENU, QR, SEARCH, ROUTING & COLD-START URLS =================

test('Section 2.1: CafeMenuQrModal strictly uses CANONICAL_ORIGIN and never window.location.origin or iraqicoffee.iq', () => {
  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/cafes/CafeMenuQrModal.tsx'),
    'utf8'
  );
  assert.equal(CANONICAL_ORIGIN, 'https://www.iraqcoffee.app');
  assert.ok(modalSrc.includes('CANONICAL_ORIGIN'));
  assert.ok(!modalSrc.includes('window.location.origin'));
  assert.ok(!modalSrc.includes('iraqicoffee.iq'));
});

test('Section 2.4 & 2.5: Menu price parsing and resync-own conflict protection', () => {
  assert.equal(parseMenuPriceInput(''), null);
  assert.equal(parseMenuPriceInput('   '), null);
  assert.equal(parseMenuPriceInput('٥٠٠٠'), 5000);
  assert.equal(parseMenuPriceInput('0'), 0);
  assert.equal(Number.isNaN(parseMenuPriceInput('-100')), true);

  // Post-save re-read failure sentinel (-1): same user editing again is NOT a conflict
  assert.equal(
    hasCafeMenuConflict(CAFE_MENU_RESYNC_OWN_SENTINEL, 1700000005000, {
      remoteUpdatedByUid: 'owner-1',
      currentUid: 'owner-1',
    }),
    false
  );
  // Different user saved while local was resyncing -> IS a conflict
  assert.equal(
    hasCafeMenuConflict(CAFE_MENU_RESYNC_OWN_SENTINEL, 1700000005000, {
      remoteUpdatedByUid: 'manager-2',
      currentUid: 'owner-1',
    }),
    true
  );
});

test('Section 2.6: Multi-word unordered search matches across name, neighborhood, and governorate', () => {
  const basraCafe = makeCafe({
    id: 'c-grinders',
    name: 'كرايندرز | The Grinders',
    governorate: 'البصرة',
    neighborhood: 'العشار',
  });
  const baghdadCafe = makeCafe({
    id: 'c-bgd',
    name: 'كرايندرز',
    governorate: 'بغداد',
    neighborhood: 'المنصور',
  });

  assert.equal(matchesCafeSearch(basraCafe, 'كرايندرز البصرة'), true);
  assert.equal(matchesCafeSearch(basraCafe, 'البصرة العشار grinders'), true);
  assert.equal(matchesCafeSearch(baghdadCafe, 'كرايندرز البصرة'), false);

  const filtered = filterCafesByCriteria([basraCafe, baghdadCafe], {
    ...EMPTY_CAFE_FILTER_CRITERIA,
    query: 'كرايندرز البصرة',
  });
  assert.deepEqual(filtered.map((c) => c.id), ['c-grinders']);
});

test('Section 2.8: Cold-start URLs preserve search params for /cafes?q=, /cafes/{id}?checkin_qr=, and /roasteries/{id}?checkin_qr=', () => {
  // 1) /cafes?q=اكورا&f=parking
  const cafesRoute = pathToRoute('/cafes');
  assert.deepEqual(cafesRoute, { name: 'cafes' });
  const cafesInit = buildInitialHistoryUrl(cafesRoute, '?q=%D8%A7%D9%83%D9%88%D8%B1%D8%A7&f=parking');
  assert.equal(cafesInit.iqcPath, '/cafes');
  assert.equal(cafesInit.url, '/cafes?q=%D8%A7%D9%83%D9%88%D8%B1%D8%A7&f=parking');
  const parsedCriteria = parseCafeFiltersFromSearch(cafesInit.url.slice(cafesInit.url.indexOf('?')));
  assert.equal(parsedCriteria.query, 'اكورا');
  assert.deepEqual(parsedCriteria.features, ['parking']);

  // 2) /cafes/{id}?checkin_qr=TOKEN12345
  const cafeDetailRoute = pathToRoute('/cafes/c-123');
  assert.deepEqual(cafeDetailRoute, { name: 'cafes', cafeId: 'c-123' });
  const cafeQrInit = buildInitialHistoryUrl(cafeDetailRoute, '?checkin_qr=TOKEN12345');
  assert.equal(cafeQrInit.iqcPath, '/cafes/c-123');
  assert.equal(cafeQrInit.url, '/cafes/c-123?checkin_qr=TOKEN12345');
  assert.equal(routeToPath(cafeDetailRoute), '/cafes/c-123');

  // 3) /roasteries/{id}?checkin_qr=TOKEN12345
  const roasteryDetailRoute = pathToRoute('/roasteries/r-456');
  assert.deepEqual(roasteryDetailRoute, { name: 'roasteries', roasteryId: 'r-456' });
  const roasteryQrInit = buildInitialHistoryUrl(roasteryDetailRoute, '?checkin_qr=TOKEN12345');
  assert.equal(roasteryQrInit.iqcPath, '/roasteries/r-456');
  assert.equal(roasteryQrInit.url, '/roasteries/r-456?checkin_qr=TOKEN12345');
  assert.equal(routeToPath(roasteryDetailRoute), '/roasteries/r-456');
});

test('Routing & SEO for /cafes/:id/ops', () => {
  const opsRoute = pathToRoute('/cafes/cafe-1/ops');
  assert.deepEqual(opsRoute, { name: 'cafes', cafeId: 'cafe-1', subView: 'ops' });
  assert.equal(routeToPath(opsRoute), '/cafes/cafe-1/ops');
  assert.deepEqual(getParentRoute(opsRoute), { name: 'cafes', cafeId: 'cafe-1' });

  const seo = buildPageSeo(opsRoute, { cafes: [makeCafe({ id: 'cafe-1', name: 'أكورا' })] });
  assert.equal(seo.robots, 'noindex, nofollow');
  assert.ok(seo.title.includes('الجودة والشفتات'));
});

// ================= OPS FIXES: OVERNIGHT, CLOSING, CLEANING, EXPORT & CSV =================

test('Overnight attendance: allows checkout from yesterday within 24h, unlocks today after checkout, and expires after 24h without blocking today', () => {
  const yesterday = baghdadIsoToDayNumber('2026-05-10')!;
  const inYesterday1600 = baghdadDayClockToUtcMs(yesterday, '16:00', false)!;
  const now0030NextDay = baghdadDayClockToUtcMs(yesterday, '00:30', true)!; // 8.5h later (2026-05-11 00:30 Baghdad)

  const openYesterday: CafeOpsAttendance = {
    id: `${yesterday}_u1`,
    dayNumber: yesterday,
    memberUid: 'u1',
    inAt: new Date(inYesterday1600).toISOString(),
    inAtMs: inYesterday1600,
  };

  // 1) At 00:30 next day (within 24h): yesterday's open record is active for checkout
  const active = resolveActiveMemberAttendance([openYesterday], 'u1', now0030NextDay);
  assert.equal(active.openAttendance?.id, openYesterday.id);
  assert.equal(active.isOpenFromPreviousDay, true);
  assert.equal(active.canCheckOut, true);
  assert.equal(active.canCheckInToday, false);
  assert.equal(active.expiredOpenAttendance, null);

  // 2) After checking out at 00:30, at 09:00 today member can check in for today
  const closedYesterday: CafeOpsAttendance = {
    ...openYesterday,
    outAt: new Date(now0030NextDay).toISOString(),
    outAtMs: now0030NextDay,
  };
  const nowToday0900 = baghdadDayClockToUtcMs(yesterday + 1, '09:00', false)!;
  const afterCheckout = resolveActiveMemberAttendance([closedYesterday], 'u1', nowToday0900);
  assert.equal(afterCheckout.openAttendance, null);
  assert.equal(afterCheckout.canCheckOut, false);
  assert.equal(afterCheckout.canCheckInToday, true);
  assert.equal(afterCheckout.expiredOpenAttendance, null);

  // 3) After >24h without checkout (e.g. 25h later at 17:00 next day): marked expired, does NOT block today's check-in
  const nowAfter25h = inYesterday1600 + 25 * 60 * 60 * 1000;
  const expired = resolveActiveMemberAttendance([openYesterday], 'u1', nowAfter25h);
  assert.equal(expired.openAttendance, null);
  assert.equal(expired.canCheckOut, false);
  assert.equal(expired.expiredOpenAttendance?.id, openYesterday.id);
  assert.equal(expired.canCheckInToday, true);
});

test('After-midnight closing (00:30 Baghdad): defaults to yesterday (-1) and treats yesterday closing as done', () => {
  const yesterday = baghdadIsoToDayNumber('2026-05-10')!;
  const at0030Baghdad = baghdadDayClockToUtcMs(yesterday, '00:30', true)!; // 2026-05-11 00:30 Baghdad
  const at0500Baghdad = baghdadDayClockToUtcMs(yesterday + 1, '05:00', false)!; // 2026-05-11 05:00 Baghdad

  assert.equal(isAfterMidnightClosingWindow(at0030Baghdad), true);
  assert.equal(getDefaultClosingLogDayOffset(at0030Baghdad), -1);

  assert.equal(isAfterMidnightClosingWindow(at0500Baghdad), false);
  assert.equal(getDefaultClosingLogDayOffset(at0500Baghdad), 0);

  const yesterdayClosing: CafeOpsLog = {
    id: `${yesterday}_closing_1`,
    type: 'closing',
    dayNumber: yesterday,
    byUid: 'u1',
    byName: 'علي',
    data: { checkedCount: 6, totalCount: 6 },
    createdAt: new Date(at0030Baghdad - 10 * 60_000).toISOString(),
    createdAtMs: at0030Baghdad - 10 * 60_000,
  };

  assert.equal(findLatestRelevantOpsLog('closing', [yesterdayClosing], at0030Baghdad)?.id, yesterdayClosing.id);
  assert.equal(findLatestRelevantOpsLog('closing', [yesterdayClosing], at0500Baghdad), null);
});

test('Weekly & monthly cleaning status stay done within Sat..Fri week and current Baghdad month', () => {
  // 2026-05-09 is Saturday, 2026-05-12 is Tuesday (same week), 2026-05-16 is next Saturday
  const sat = baghdadIsoToDayNumber('2026-05-09')!;
  const tueMs = baghdadDayClockToUtcMs(baghdadIsoToDayNumber('2026-05-12')!, '10:00', false)!;
  const nextSatMs = baghdadDayClockToUtcMs(baghdadIsoToDayNumber('2026-05-16')!, '10:00', false)!;

  const weeklyLog: CafeOpsLog = {
    id: `${sat}_cleaning_weekly_1`,
    type: 'cleaning_weekly',
    dayNumber: sat,
    byUid: 'u1',
    byName: 'زينب',
    data: { checkedCount: 5, totalCount: 5 },
    createdAt: '2026-05-09T09:00:00Z',
    createdAtMs: Date.UTC(2026, 4, 9, 9, 0, 0),
  };

  assert.equal(findLatestRelevantOpsLog('cleaning_weekly', [weeklyLog], tueMs)?.id, weeklyLog.id);
  assert.equal(findLatestRelevantOpsLog('cleaning_weekly', [weeklyLog], nextSatMs), null);

  // Monthly cleaning recorded on 2026-05-02 stays done on 2026-05-31, resets on 2026-06-01
  const may2 = baghdadIsoToDayNumber('2026-05-02')!;
  const may31Ms = baghdadDayClockToUtcMs(baghdadIsoToDayNumber('2026-05-31')!, '14:00', false)!;
  const jun1Ms = baghdadDayClockToUtcMs(baghdadIsoToDayNumber('2026-06-01')!, '08:00', false)!;

  const monthlyLog: CafeOpsLog = {
    id: `${may2}_cleaning_monthly_1`,
    type: 'cleaning_monthly',
    dayNumber: may2,
    byUid: 'u2',
    byName: 'مصطفى',
    data: { checkedCount: 4, totalCount: 4 },
    createdAt: '2026-05-02T09:00:00Z',
    createdAtMs: Date.UTC(2026, 4, 2, 9, 0, 0),
  };

  assert.equal(findLatestRelevantOpsLog('cleaning_monthly', [monthlyLog], may31Ms)?.id, monthlyLog.id);
  assert.equal(findLatestRelevantOpsLog('cleaning_monthly', [monthlyLog], jun1Ms), null);
});

test('validateOpsExportRange enforces inclusive 92-day export limit', () => {
  assert.equal(OPS_EXPORT_MAX_DAYS, 92);

  // 2026-01-01 to 2026-04-02 = 31 + 28 + 31 + 2 = 92 days inclusive
  const ok92 = validateOpsExportRange('2026-01-01', '2026-04-02');
  assert.equal(ok92.ok, true);
  if (ok92.ok) assert.equal(ok92.spanDays, 92);

  // 93 days inclusive -> rejected
  const fail93 = validateOpsExportRange('2026-01-01', '2026-04-03');
  assert.equal(fail93.ok, false);
  if (!fail93.ok) assert.equal(fail93.reason, 'exceeds_92_days');

  // Inverted range -> rejected
  const inverted = validateOpsExportRange('2026-04-03', '2026-01-01');
  assert.deepEqual(inverted, { ok: false, reason: 'inverted_range' });

  // Invalid date -> rejected
  const invalid = validateOpsExportRange('2026-02-30', '2026-03-01');
  assert.deepEqual(invalid, { ok: false, reason: 'invalid_dates' });
});

test('CSV export includes rich Arabic details, Arabic log labels, and Excel formula injection protection', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(sanitizeCsvCell('-10+20'), "'-10+20");
  assert.equal(sanitizeCsvCell('@HYPERLINK("x")'), `"'@HYPERLINK(""x"")"`);
  assert.equal(sanitizeCsvCell('عادي بدون رموز'), 'عادي بدون رموز');

  const day = baghdadIsoToDayNumber('2026-05-11')!;
  const createdAtMs = baghdadDayClockToUtcMs(day, '08:15', false)!;

  const logs: CafeOpsLog[] = [
    {
      id: `${day}_opening_1`,
      type: 'opening',
      dayNumber: day,
      byUid: 'u1',
      byName: '=أحمد',
      data: {
        checkedCount: 4,
        totalCount: 5,
        missingItems: ['فحص ضغط البخار'],
      },
      note: '+ملاحظة تجريبية',
      createdAt: new Date(createdAtMs).toISOString(),
      createdAtMs,
    },
    {
      id: `${day}_dialin_1`,
      type: 'dialin',
      dayNumber: day,
      byUid: 'u1',
      byName: 'أحمد',
      data: {
        crop: 'إثيوبيا يرغاتشيف',
        roastery: 'محمصة دجلة',
        grinder: 'Mythos',
        grindSetting: '4.2',
        doseGrams: 18,
        yieldGrams: 36,
        ratio: '1:2.0',
        timeSeconds: 28,
        tempC: 93,
        taste: 'balanced',
        approved: true,
      },
      createdAt: new Date(createdAtMs + 60_000).toISOString(),
      createdAtMs: createdAtMs + 60_000,
    },
    {
      id: `${day}_temps_water_1`,
      type: 'temps_water',
      dayNumber: day,
      byUid: 'u1',
      byName: 'أحمد',
      data: {
        fridges: [
          { name: 'ثلاجة الحليب', tempC: 3.5 },
          { name: 'ثلاجة الحلويات', tempC: 6.2 },
        ],
        tdsPpm: 95,
      },
      createdAt: new Date(createdAtMs + 120_000).toISOString(),
      createdAtMs: createdAtMs + 120_000,
    },
    {
      id: `${day}_waste_1`,
      type: 'waste',
      dayNumber: day,
      byUid: 'u1',
      byName: 'أحمد',
      data: {
        category: 'milk_ml',
        amount: 450,
        reason: 'انتهاء الصلاحية',
      },
      createdAt: new Date(createdAtMs + 180_000).toISOString(),
      createdAtMs: createdAtMs + 180_000,
    },
  ];

  // Check details helper directly
  assert.ok(formatOpsLogCsvDetails(logs[0]).includes('بنود ناقصة: فحص ضغط البخار'));
  assert.ok(formatOpsLogCsvDetails(logs[1]).includes('إثيوبيا يرغاتشيف'));
  assert.ok(formatOpsLogCsvDetails(logs[1]).includes('1:2.0'));
  assert.ok(formatOpsLogCsvDetails(logs[2]).includes('ثلاجة الحلويات: 6.2°م (تنبيه)'));
  assert.ok(formatOpsLogCsvDetails(logs[2]).includes('TDS: 95 ppm'));
  assert.ok(formatOpsLogCsvDetails(logs[3]).includes('450 مل'));
  assert.ok(formatOpsLogCsvDetails(logs[3]).includes('انتهاء الصلاحية'));

  const csv = generateCafeOpsCsv({
    cafeName: 'كرايندرز',
    fromDay: day,
    toDay: day,
    logs,
    shifts: [],
    attendance: [],
    memberNames: { u1: 'أحمد' },
  });

  // Arabic log type names instead of internal English codes
  assert.ok(csv.includes('الافتتاح,'));
  assert.ok(csv.includes('معايرة الإسبريسو,'));
  assert.ok(csv.includes('الحرارة والماء,'));
  assert.ok(csv.includes('الهدر,'));
  assert.ok(!csv.includes('opening,'));
  assert.ok(!csv.includes('dialin,'));
  assert.ok(!csv.includes('temps_water,'));
  assert.ok(!csv.includes('waste,'));

  // Formula injection neutralized in both name and note
  assert.ok(csv.includes("'=أحمد"));
  assert.ok(csv.includes("'+ملاحظة تجريبية"));
});

test('firebaseSync ops queries use newest-first ordering and paginated range export', () => {
  const syncSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/data/firebaseSync.ts'),
    'utf8'
  );
  // Leader queries ordered newest-first by dayNumber
  const leaderMatches = syncSrc.match(/orderBy\('dayNumber',\s*'desc'\),\s*limit\(500\)/g) || [];
  assert.ok(leaderMatches.length >= 3, 'Expected >= 3 leader ops queries with orderBy(dayNumber, desc) + limit(500)');
  // Member queries ordered newest-first by documentId
  const memberMatches = syncSrc.match(/orderBy\(documentId\(\),\s*'desc'\),\s*limit\(100\)/g) || [];
  assert.ok(memberMatches.length >= 3, 'Expected >= 3 member ops queries with orderBy(documentId(), desc) + limit(100)');
  // Export uses paginated startAfter query on dayNumber range
  assert.ok(syncSrc.includes('fetchCafeOpsRangeForLeaderExportInCloud'));
  assert.ok(syncSrc.includes('startAfter(lastDoc)'));
});

