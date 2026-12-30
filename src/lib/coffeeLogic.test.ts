import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ADMIN_PERMISSIONS,
  buildBrewPourStages,
  buildCleanCropPayload,
  calculateBrewRatio,
  calculateCupCost,
  calculateSupplierTrialEndDate,
  canAccessAdminPanel,
  canViewMemberPhone,
  computeCafeRatingBreakdown,
  computeCafeTriedMembersCount,
  computeCafeWeightedScore,
  computeTop10Cafes,
  diagnoseEspresso,
  EMPTY_ADMIN_PROFILE,
  filterVisibleMarketListings,
  getActiveCafeOffers,
  formatIQD,
  formatIraqiPhoneE164,
  formatMemberNumber,
  generateMembersCsv,
  generateMembersExcelTsv,
  getAllowedAdminTabs,
  getBeanRecipes,
  getBrewCategory,
  getLevelFromPoints,
  getSupplierSubscriptionInfo,
  getUpcomingEvents,
  hasAdminPermission,
  haversineDistanceKm,
  isCafeOfferExpired,
  isContestClosed,
  isEventExpired,
  parseTastingNotesInput,
  runGlobalSearch,
  sortRoasteriesSponsorFirst,
  validateIraqiPhone,
} from './coffeeLogic';
import {
  AdminAccessProfile,
  Cafe,
  CafeRating,
  Member,
  PassportStamp,
  PersonalBean,
  Roastery,
  Supplier,
  TastingJournalEntry,
  UsedListing,
} from '../types';

test('validateIraqiPhone accepts valid 07XXXXXXXXX numbers including Arabic digits', () => {
  const ok1 = validateIraqiPhone('07701234567');
  assert.equal(ok1.valid, true);
  assert.equal(ok1.normalized, '07701234567');

  const ok2 = validateIraqiPhone('٠٧٨١٢٣٤٥٦٧٨');
  assert.equal(ok2.valid, true);
  assert.equal(ok2.normalized, '07812345678');

  assert.equal(validateIraqiPhone('06701234567').valid, false);
  assert.equal(validateIraqiPhone('077012345').valid, false);
  assert.equal(validateIraqiPhone('').valid, false);
});

test('formatIQD formats numbers with commas and د.ع suffix', () => {
  assert.equal(formatIQD(18000), '18,000 د.ع');
  assert.equal(formatIQD(25000), '25,000 د.ع');
  assert.equal(formatIQD(1250000), '1,250,000 د.ع');
});

test('formatMemberNumber produces sequential IQC-000001 identifiers', () => {
  assert.equal(formatMemberNumber(1), 'IQC-000001');
  assert.equal(formatMemberNumber(42), 'IQC-000042');
  assert.equal(formatMemberNumber(123456), 'IQC-123456');
});

test('getLevelFromPoints progresses across all four Arabic levels', () => {
  assert.equal(getLevelFromPoints(0).level, 'مبتدئ');
  assert.equal(getLevelFromPoints(150).level, 'متمرس');
  assert.equal(getLevelFromPoints(450).level, 'محترف');
  assert.equal(getLevelFromPoints(800).level, 'خبير');
});

test('computeCafeWeightedScore rewards consistent high volume over single 5-star vote', () => {
  const oneFiveStar: CafeRating[] = [
    { id: 'r1', memberId: 'm1', coffee: 5, service: 5, place: 5, createdAt: '2026-01-01' },
  ];
  const fiveStrongVotes: CafeRating[] = Array.from({ length: 5 }, (_, i) => ({
    id: `r-${i}`,
    memberId: `m-${i}`,
    coffee: 5,
    service: 4.5,
    place: 5,
    createdAt: '2026-01-01',
  }));
  const scoreOne = computeCafeWeightedScore(oneFiveStar, 4.0, 3);
  const scoreFive = computeCafeWeightedScore(fiveStrongVotes, 4.0, 3);
  assert.ok(scoreFive.weightedScore > scoreOne.weightedScore);
});

test('calculateBrewRatio and calculateCupCost compute accurate values', () => {
  const pour = calculateBrewRatio({ coffeeGrams: 18, ratio: 16, solveFor: 'water' });
  assert.equal(pour.waterMl, 288);

  const cup = calculateCupCost({
    beanPricePerKgIQD: 40000,
    doseGrams: 18,
    milkCostIQD: 450,
    cupPackagingCostIQD: 300,
    overheadCostIQD: 500,
    targetMarginPct: 60,
  });
  assert.equal(cup.coffeeCostIQD, 720);
  assert.equal(cup.totalCostIQD, 1970);
  assert.equal(cup.suggestedPriceIQD, 5000);
});

test('diagnoseEspresso identifies under-extraction and over-extraction', () => {
  const sour = diagnoseEspresso({ doseGrams: 18, yieldGrams: 36, timeSec: 18, taste: 'حامض' });
  assert.equal(sour.ratioText, '1:2.00');
  assert.ok(sour.summary.includes('ناقص'));

  const bitter = diagnoseEspresso({ doseGrams: 18, yieldGrams: 45, timeSec: 42, taste: 'مر' });
  assert.ok(bitter.summary.includes('زائد'));
});

test('privacy rules enforce private phones, guest restrictions, and market moderation', () => {
  assert.equal(canViewMemberPhone('guest', null, 'm1'), false);
  assert.equal(canViewMemberPhone('member', 'm2', 'm1'), false);
  assert.equal(canViewMemberPhone('member', 'm1', 'm1'), true);
  assert.equal(canViewMemberPhone('admin', 'm99', 'm1'), true);

  const listings: UsedListing[] = [
    {
      id: 'u1',
      sellerId: 'm1',
      title: 'مكينة معتمدة',
      description: 'نظيفة',
      priceIQD: 1500000,
      governorate: 'بغداد',
      photos: [],
      contact: '07700000001',
      status: 'approved',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
    {
      id: 'u2',
      sellerId: 'm2',
      title: 'طاحونة قيد المراجعة',
      description: 'مستخدمة',
      priceIQD: 400000,
      governorate: 'البصرة',
      photos: [],
      contact: '07700000002',
      status: 'pending',
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  assert.equal(filterVisibleMarketListings(listings, 'member', 'm3', []).length, 1);
  assert.equal(filterVisibleMarketListings(listings, 'member', 'm2', []).length, 2);
  assert.equal(filterVisibleMarketListings(listings, 'admin', 'm99', []).length, 2);
  assert.equal(filterVisibleMarketListings(listings, 'member', 'm3', ['m1']).length, 0);
});

test('global search hides members, jobs, and posts from guests but shows crops and glossary', () => {
  const sampleMember: Member = {
    id: 'm1',
    memberNumber: 'IQC-000001',
    fullName: 'حيدر البصري',
    category: 'باريستا',
    governorate: 'البصرة',
    workplace: 'طن بن',
    bio: '',
    phone: '07701234567',
    consentTonBonContact: true,
    portfolioPhotos: [],
    lookingForWork: false,
    gearList: [],
    points: 200,
    verified: true,
    createdAt: '2026-01-01',
  };

  const guestRes = runGlobalSearch(
    'حيدر',
    { crops: [], recipes: [], members: [sampleMember], cafes: [], jobs: [], posts: [] },
    'guest',
    []
  );
  assert.equal(guestRes.members.length, 0);

  const memberRes = runGlobalSearch(
    'حيدر',
    { crops: [], recipes: [], members: [sampleMember], cafes: [], jobs: [], posts: [] },
    'member',
    []
  );
  assert.equal(memberRes.members.length, 1);

  const csv = generateMembersCsv([sampleMember]);
  assert.ok(csv.includes('IQC-000001'));
  assert.ok(csv.includes('07701234567'));

  const tsv = generateMembersExcelTsv([sampleMember]);
  assert.ok(tsv.includes('\t'));
});

test('getBrewCategory classifies Espresso vs Filter accurately', () => {
  assert.equal(getBrewCategory('Espresso'), 'إسبريسو');
  assert.equal(getBrewCategory('إسبريسو (Espresso)'), 'إسبريسو');
  assert.equal(getBrewCategory('V60'), 'فلتر');
  assert.equal(getBrewCategory('AeroPress'), 'فلتر');
  assert.equal(getBrewCategory('Chemex'), 'فلتر');
});

test('getBeanRecipes supports multiple recipes per bean and legacy fallback', () => {
  const legacyBean: PersonalBean = {
    id: 'pb-legacy',
    ownerId: 'm1',
    beanName: 'برازيل',
    roasteryName: 'طن بن',
    grindSetting: '22 كليك',
    method: 'V60',
    rating: 4,
    notes: 'جيد',
    createdAt: '2026-01-01',
  };
  const fallbackList = getBeanRecipes(legacyBean);
  assert.equal(fallbackList.length, 1);
  assert.equal(fallbackList[0].method, 'V60');

  const multiBean: PersonalBean = {
    ...legacyBean,
    recipes: [
      { id: 'r1', method: 'V60', grindSetting: '23 كليك', rating: 5, notes: 'فلتر', createdAt: '2026-01-01' },
      { id: 'r2', method: 'AeroPress', grindSetting: '19 كليك', rating: 4, notes: 'إيروبريس', createdAt: '2026-01-02' },
    ],
  };
  assert.equal(getBeanRecipes(multiBean).length, 2);
});

test('buildBrewPourStages builds filter stages summing to waterMl and espresso stages', () => {
  const filterStages = buildBrewPourStages({ method: 'V60 تقطير يدوي', coffeeGrams: 16, waterMl: 256 });
  assert.equal(filterStages.length, 4);
  assert.equal(filterStages[filterStages.length - 1].targetWaterMl, 256);

  const espressoStages = buildBrewPourStages({ method: 'إسبريسو (Espresso)', coffeeGrams: 18, waterMl: 36 });
  assert.equal(espressoStages.length, 3);
  assert.equal(espressoStages[espressoStages.length - 1].targetWaterMl, 36);
});

test('computeCafeTriedMembersCount deduplicates members across ratings, stamps, and journals', () => {
  const cafe: Cafe = {
    id: 'cf-test',
    name: 'كافيه تجريبي',
    governorate: 'البصرة',
    neighborhood: 'العشار',
    about: '',
    specialty: 'V60',
    ratings: [
      { id: 'r1', memberId: 'm1', coffee: 5, service: 5, place: 5, createdAt: '2026-01-01' },
      { id: 'r2', memberId: 'm2', coffee: 4, service: 4, place: 4, createdAt: '2026-01-02' },
    ],
  };
  const stamps: PassportStamp[] = [
    { id: 's1', ownerId: 'm1', targetType: 'cafe', targetId: 'cf-test', targetName: 'كافيه تجريبي', governorate: 'البصرة', stampedAt: '2026-01-01' },
    { id: 's2', ownerId: 'm3', targetType: 'cafe', targetId: 'cf-test', targetName: 'كافيه تجريبي', governorate: 'البصرة', stampedAt: '2026-01-03' },
  ];
  const journals: TastingJournalEntry[] = [
    { id: 'j1', memberId: 'm4', cafeId: 'cf-test', coffeeName: 'عشار', roasterName: 'طن بن', method: 'V60', acidity: 4, sweetness: 5, body: 4, overall: 5, notes: '', createdAt: '2026-01-04' },
  ];
  const res = computeCafeTriedMembersCount(cafe, stamps, journals);
  assert.equal(res.uniqueMembersCount, 4);
  assert.equal(res.stampsCount, 2);
  assert.equal(res.ratingsCount, 2);
  assert.equal(res.journalCount, 1);
});

test('supplier 3-month free trial and custom subscription calculations work accurately', () => {
  assert.equal(calculateSupplierTrialEndDate('2026-01-01'), '2026-04-01');

  const trialSupplier: Supplier = {
    id: 'sup-t',
    name: 'مجهز تجريبي',
    category: 'مكائن ومعدات',
    governorate: 'بغداد',
    about: 'تجربة',
    contact: '07701234567',
    monthlyPlanIQD: 0,
    ownerMemberId: 'owner-t',
    ownership: 'claimed',
    status: 'approved',
    subscriptionStatus: 'trial',
    trialEndsAt: '2026-06-01',
    createdAt: '2026-03-03',
  };
  const info = getSupplierSubscriptionInfo(trialSupplier, '2026-05-01');
  assert.equal(info.status, 'trial');
  assert.equal(info.daysRemaining, 31);

  const expiredTrial = getSupplierSubscriptionInfo(trialSupplier, '2026-07-01');
  assert.equal(expiredTrial.status, 'expired');

  const activePaid = getSupplierSubscriptionInfo(
    { ...trialSupplier, subscriptionStatus: 'active', monthlyPlanIQD: 75000, subscriptionEndsAt: '2026-12-01' },
    '2026-07-01'
  );
  assert.equal(activePaid.status, 'active');
  assert.ok(activePaid.label.includes('75,000 د.ع'));
});

test('haversineDistanceKm computes accurate distance between Baghdad and Basra', () => {
  const km = haversineDistanceKm({ lat: 33.3152, lng: 44.3661 }, { lat: 30.5085, lng: 47.7804 });
  assert.ok(km > 430 && km < 470);
});

test('formatIraqiPhoneE164 formats valid Iraqi numbers to +964 E.164', () => {
  assert.equal(formatIraqiPhoneE164('07701234567'), '+9647701234567');
  assert.equal(formatIraqiPhoneE164('٠٧٨١٢٣٤٥٦٧٨'), '+9647812345678');
  assert.equal(formatIraqiPhoneE164('1234'), '');
});

test('isEventExpired and getUpcomingEvents hide past events and sort upcoming chronologically', () => {
  assert.equal(isEventExpired('2026-05-01', '2026-05-02'), true);
  assert.equal(isEventExpired('2026-05-02', '2026-05-02'), false);
  assert.equal(isEventExpired('2026-05-10', '2026-05-02'), false);

  const upcoming = getUpcomingEvents(
    [
      { id: 'past', date: '2026-04-01' },
      { id: 'later', date: '2026-06-15' },
      { id: 'soon', date: '2026-05-05' },
    ],
    '2026-05-02'
  );
  assert.deepEqual(
    upcoming.map((e) => e.id),
    ['soon', 'later']
  );
});

test('isContestClosed automatically closes contests after deadline or when inactive', () => {
  assert.equal(isContestClosed({ active: true, deadline: '2026-05-01' }, '2026-05-02'), true);
  assert.equal(isContestClosed({ active: true, deadline: '2026-05-02' }, '2026-05-02'), false);
  assert.equal(isContestClosed({ active: true, deadline: '2026-06-01' }, '2026-05-02'), false);
  assert.equal(isContestClosed({ active: false, deadline: '2026-06-01' }, '2026-05-02'), true);
});

test('granular admin RBAC enforces super-admin bypass, scoped moderators, and zero-permission denial', () => {
  const superAdmin: AdminAccessProfile = {
    isSuperAdmin: true,
    isAdmin: true,
    role: 'super_admin',
    permissions: ALL_ADMIN_PERMISSIONS,
  };
  assert.equal(canAccessAdminPanel(superAdmin), true);
  for (const perm of ALL_ADMIN_PERMISSIONS) {
    assert.equal(hasAdminPermission(superAdmin, perm), true);
  }
  assert.deepEqual(getAllowedAdminTabs(superAdmin), ['requests', 'claims', 'manage', 'members', 'tonbon', 'staff']);

  const marketCafeMod: AdminAccessProfile = {
    isSuperAdmin: false,
    isAdmin: true,
    role: 'moderator',
    permissions: ['manage_market', 'manage_cafes'],
  };
  assert.equal(canAccessAdminPanel(marketCafeMod), true);
  assert.equal(hasAdminPermission(marketCafeMod, 'manage_market'), true);
  assert.equal(hasAdminPermission(marketCafeMod, 'manage_cafes'), true);
  assert.equal(hasAdminPermission(marketCafeMod, 'manage_members'), false);
  assert.equal(hasAdminPermission(marketCafeMod, 'manage_suppliers'), false);
  assert.equal(hasAdminPermission(marketCafeMod, 'manage_content'), false);
  assert.deepEqual(getAllowedAdminTabs(marketCafeMod), ['requests', 'claims', 'manage']);

  const emptyMod: AdminAccessProfile = {
    isSuperAdmin: false,
    isAdmin: false,
    role: 'moderator',
    permissions: [],
  };
  assert.equal(canAccessAdminPanel(emptyMod), false);
  assert.deepEqual(getAllowedAdminTabs(emptyMod), []);

  assert.equal(canAccessAdminPanel(EMPTY_ADMIN_PROFILE), false);
  assert.equal(hasAdminPermission(EMPTY_ADMIN_PROFILE, 'manage_cafes'), false);
  assert.deepEqual(getAllowedAdminTabs(null), []);
});

test('computeCafeRatingBreakdown ignores hidden reviews and computes exact axis averages', () => {
  const ratings: CafeRating[] = [
    { id: 'r1', memberId: 'm1', coffee: 5, service: 4, place: 3, createdAt: '2026-05-01' },
    { id: 'r2', memberId: 'm2', coffee: 3, service: 4, place: 5, createdAt: '2026-05-02' },
    { id: 'r3', memberId: 'm3', coffee: 1, service: 1, place: 1, hidden: true, createdAt: '2026-05-03' },
  ];
  const br = computeCafeRatingBreakdown(ratings);
  assert.equal(br.count, 2);
  assert.equal(br.uniqueRaters, 2);
  assert.equal(br.coffeeAvg, 4);
  assert.equal(br.serviceAvg, 4);
  assert.equal(br.placeAvg, 4);
  assert.equal(br.overallAvg, 4);
});

test('computeTop10Cafes requires >=3 distinct raters, excludes hidden/pending, applies tie-breakers & cap 10', () => {
  const makeRatings = (count: number, score: number, date: string, prefix: string): CafeRating[] =>
    Array.from({ length: count }, (_, idx) => ({
      id: `${prefix}-${idx}`,
      memberId: `${prefix}-m-${idx}`,
      coffee: score,
      service: score,
      place: score,
      hasVisitStamp: true,
      createdAt: date,
    }));

  const cafes: Cafe[] = [
    // Only 2 distinct raters (3rd is duplicate memberId) -> must be excluded
    {
      id: 'cf-under3',
      name: 'تحت الحد',
      governorate: 'بغداد',
      neighborhood: 'الكرادة',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: [
        { id: 'u1', memberId: 'dup1', coffee: 5, service: 5, place: 5, hasVisitStamp: true, createdAt: '2026-05-01' },
        { id: 'u2', memberId: 'dup1', coffee: 5, service: 5, place: 5, hasVisitStamp: true, createdAt: '2026-05-02' },
        { id: 'u3', memberId: 'dup2', coffee: 5, service: 5, place: 5, hasVisitStamp: true, createdAt: '2026-05-03' },
      ],
    },
    // Pending cafe with 5 ratings -> must be excluded
    {
      id: 'cf-pending',
      name: 'قيد المراجعة',
      governorate: 'بغداد',
      neighborhood: 'المنصور',
      about: '',
      specialty: 'V60',
      status: 'pending',
      ratings: makeRatings(5, 5, '2026-05-10', 'pend'),
    },
    // Cafe A: 4 raters at 5.0 (older)
    {
      id: 'cf-a',
      name: 'كافيه أ',
      governorate: 'بغداد',
      neighborhood: 'المنصور',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: makeRatings(4, 5, '2026-05-01', 'a'),
    },
    // Cafe B: 4 raters at 5.0 (newer -> beats A on latestRatedAt tie-breaker)
    {
      id: 'cf-b',
      name: 'كافيه ب',
      governorate: 'البصرة',
      neighborhood: 'العشار',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: makeRatings(4, 5, '2026-05-20', 'b'),
    },
    // Cafe C: 6 raters at 5.0 -> highest Bayesian weighted score
    {
      id: 'cf-c',
      name: 'كافيه ج',
      governorate: 'البصرة',
      neighborhood: 'الجزائر',
      about: '',
      specialty: 'V60',
      status: 'approved',
      ratings: makeRatings(6, 5, '2026-05-02', 'c'),
    },
  ];

  const allTop = computeTop10Cafes(cafes);
  assert.deepEqual(
    allTop.map((e) => e.cafe.id),
    ['cf-c', 'cf-b', 'cf-a']
  );

  const basraTop = computeTop10Cafes(cafes, 'البصرة');
  assert.deepEqual(
    basraTop.map((e) => e.cafe.id),
    ['cf-c', 'cf-b']
  );

  // Cap at max 10
  const twelveCafes: Cafe[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `cf-many-${idx}`,
    name: `كافيه ${idx}`,
    governorate: 'بغداد',
    neighborhood: 'الكرادة',
    about: '',
    specialty: 'V60',
    status: 'approved',
    ratings: makeRatings(3 + (idx % 4), 4.5, `2026-05-${String(idx + 1).padStart(2, '0')}`, `many-${idx}`),
  }));
  assert.equal(computeTop10Cafes(twelveCafes).length, 10);
});

test('isCafeOfferExpired and getActiveCafeOffers filter out expired or missing-date offers', () => {
  assert.equal(isCafeOfferExpired('2026-05-01', '2026-05-02'), true);
  assert.equal(isCafeOfferExpired('2026-05-02', '2026-05-02'), false);
  assert.equal(isCafeOfferExpired('2026-05-10', '2026-05-02'), false);
  assert.equal(isCafeOfferExpired('', '2026-05-02'), true);
  assert.equal(isCafeOfferExpired(undefined, '2026-05-02'), true);

  const offers = [
    { id: 'o-active', title: 'خصم 15%', details: '', discountLabel: '15%', validUntil: '2026-06-01', createdAt: '2026-05-01' },
    { id: 'o-today', title: 'خصم اليوم', details: '', discountLabel: '10%', validUntil: '2026-05-02', createdAt: '2026-05-01' },
    { id: 'o-expired', title: 'خصم قديم', details: '', discountLabel: '20%', validUntil: '2026-04-30', createdAt: '2026-04-01' },
    { id: 'o-nodate', title: 'بلا تاريخ', details: '', discountLabel: '5%', validUntil: '', createdAt: '2026-04-01' },
  ];

  const active = getActiveCafeOffers(offers, '2026-05-02');
  assert.deepEqual(
    active.map((o) => o.id),
    ['o-active', 'o-today']
  );
});

test('parseTastingNotesInput splits Arabic/English separators, deduplicates, and caps at 10', () => {
  assert.equal(parseTastingNotesInput(''), undefined);
  assert.deepEqual(
    parseTastingNotesInput('ياسمين، خوخ, شوكولاتة · ياسمين؛ كراميل'),
    ['ياسمين', 'خوخ', 'شوكولاتة', 'كراميل']
  );
  const many = Array.from({ length: 15 }, (_, i) => `نكهة ${i + 1}`).join(',');
  assert.equal(parseTastingNotesInput(many)?.length, 10);
});

test('buildCleanCropPayload omits all empty fields without injecting hardcoded defaults', () => {
  const minimal = buildCleanCropPayload('r-tonbon', {
    name: '  السيّاب  ',
    origin: '   ',
    region: '',
    process: '',
    variety: '',
    altitude: '',
    tastingNotesText: '  ',
    roastLevel: '',
    suitableFor: '',
    weightGrams: '',
    priceIQD: '',
    description: '',
    photo: '',
    available: true,
  });

  assert.equal(minimal.roasteryId, 'r-tonbon');
  assert.equal(minimal.name, 'السيّاب');
  assert.equal(minimal.available, true);
  assert.equal(minimal.origin, undefined);
  assert.equal(minimal.region, undefined);
  assert.equal(minimal.process, undefined);
  assert.equal(minimal.variety, undefined);
  assert.equal(minimal.altitude, undefined);
  assert.equal(minimal.roastLevel, undefined);
  assert.equal(minimal.suitableFor, undefined);
  assert.equal(minimal.tastingNotes, undefined);
  assert.equal(minimal.weightGrams, undefined);
  assert.equal(minimal.priceIQD, undefined);
  assert.equal(minimal.description, undefined);
  assert.equal(minimal.photo, undefined);

  const full = buildCleanCropPayload('r-tonbon', {
    name: 'كولومبيا هويلا',
    origin: 'كولومبيا',
    region: 'هويلا',
    process: 'مغسولة',
    variety: 'كاتورا',
    altitude: '1201–1380 م',
    tastingNotesText: 'كراميل، تفاح أخضر',
    roastLevel: 'متوسط',
    suitableFor: 'فلتر',
    weightGrams: '250',
    priceIQD: '21000',
    description: 'محصول متوازن للترشيح',
    photo: 'data:image/webp;base64,abc',
    available: false,
  });

  assert.equal(full.origin, 'كولومبيا');
  assert.equal(full.altitude, '1201–1380 م');
  assert.equal(full.roastLevel, 'متوسط');
  assert.equal(full.suitableFor, 'فلتر');
  assert.deepEqual(full.tastingNotes, ['كراميل', 'تفاح أخضر']);
  assert.equal(full.weightGrams, 250);
  assert.equal(full.priceIQD, 21000);
  assert.equal(full.description, 'محصول متوازن للترشيح');
  assert.equal(full.available, false);
});

test('sortRoasteriesSponsorFirst places official sponsor and TonBon first', () => {
  const roasteries: Roastery[] = [
    {
      id: 'r-other',
      name: 'محمصة بغداد',
      city: 'بغداد',
      about: 'محمصة محلية',
      phone: '',
      instagram: '',
      address: '',
      logoText: 'مب',
      isOfficialSponsor: false,
      status: 'approved',
      createdAt: '2026-01-01',
    },
    {
      id: 'r-tonbon',
      name: 'محمصة طن بن',
      city: 'البصرة',
      about: 'الراعي الرسمي',
      phone: '',
      instagram: '',
      address: '',
      logoText: 'طب',
      isOfficialSponsor: true,
      status: 'approved',
      createdAt: '2026-01-01',
    },
  ];
  const sorted = sortRoasteriesSponsorFirst(roasteries);
  assert.equal(sorted[0].id, 'r-tonbon');
  assert.equal(sorted[1].id, 'r-other');
});





