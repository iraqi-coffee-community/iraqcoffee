import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canManagePlace,
  canManagePlaceManagers,
  canMemberRateCafe,
  canShowPlaceClaimButton,
  getEffectivePlaceOwnership,
  getPlaceOwnershipVisitorLabel,
  getRelatedCafeBranches,
  isPlaceOwnerOrManager,
  isTonBonPreservedOwnership,
  mergePublicAndMemberCafes,
  mergePublicAndMemberRoasteries,
  mergePublicAndMemberSuppliers,
  parsePlacesCsv,
  CsvImportCafeRow,
  CsvImportSupplierRow,
  CsvImportRoasteryRow,
} from './ownershipLogic';
import { getSupplierSubscriptionInfo } from './coffeeLogic';
import { Cafe, Roastery, Supplier } from '../types';

const baseCafe: Cafe = {
  id: 'cafe-1',
  name: 'كافيه الكرادة',
  governorate: 'بغداد',
  neighborhood: 'الكرادة',
  about: '',
  specialty: '',
  status: 'approved',
  ownerMemberId: 'owner-uid',
  ownership: 'claimed',
  managers: ['mgr-1', 'mgr-2'],
  ratings: [],
  offers: [],
};

test('canMemberRateCafe blocks claimed owner and managers, allows admin who added unclaimed cafe and normal members', () => {
  assert.equal(canMemberRateCafe(baseCafe, 'owner-uid').allowed, false);
  assert.equal(canMemberRateCafe(baseCafe, 'mgr-1').allowed, false);
  assert.equal(canMemberRateCafe(baseCafe, 'mgr-2').allowed, false);
  assert.equal(canMemberRateCafe(baseCafe, 'visitor-uid').allowed, true);
  assert.equal(canMemberRateCafe(baseCafe, null).allowed, false);

  const unclaimedAdminCafe: Cafe = {
    ...baseCafe,
    id: 'cafe-admin',
    ownerMemberId: null,
    addedByAdminUid: 'admin-uid',
    ownership: 'unclaimed',
    managers: [],
  };
  assert.equal(canMemberRateCafe(unclaimedAdminCafe, 'admin-uid').allowed, true);
  assert.equal(getPlaceOwnershipVisitorLabel(unclaimedAdminCafe).label, 'أضافته إدارة المجتمع');
  assert.equal(getPlaceOwnershipVisitorLabel(baseCafe).label, 'يديرها المالك');
});

test('canManagePlace and canManagePlaceManagers enforce owner vs manager vs admin rules (7.و & 7.ز)', () => {
  assert.equal(canManagePlace(baseCafe, 'owner-uid', false), true);
  assert.equal(canManagePlace(baseCafe, 'mgr-1', false), true);
  assert.equal(canManagePlace(baseCafe, 'random-uid', false), false);
  assert.equal(canManagePlace(baseCafe, 'random-uid', true), true);

  // Only claimed owner or admin can manage the managers list (managers cannot edit managers)
  assert.equal(canManagePlaceManagers(baseCafe, 'owner-uid', false), true);
  assert.equal(canManagePlaceManagers(baseCafe, 'mgr-1', false), false);
  assert.equal(canManagePlaceManagers(baseCafe, 'random-uid', true), true);

  const unclaimed: Cafe = { ...baseCafe, ownerMemberId: null, ownership: 'unclaimed', managers: [] };
  assert.equal(canManagePlaceManagers(unclaimed, 'owner-uid', false), false);
  assert.equal(getEffectivePlaceOwnership(unclaimed), 'unclaimed');
});

test('isTonBonPreservedOwnership preserves TonBon roastery & wholesale supplier only (7.ك)', () => {
  assert.equal(isTonBonPreservedOwnership('roastery', { id: 'r-tonbon', name: 'محمصة طن بن' }), true);
  assert.equal(
    isTonBonPreservedOwnership('supplier', { id: 's-tonbon', name: 'محمصة طن بن – توريد الجملة' }),
    true
  );
  assert.equal(isTonBonPreservedOwnership('roastery', { id: 'r-other', name: 'محمصة بغداد' }), false);
  assert.equal(isTonBonPreservedOwnership('supplier', { id: 's-other', name: 'مجهّز الكرادة' }), false);
  assert.equal(isTonBonPreservedOwnership('cafe', { id: 'c-tonbon', name: 'كافيه طن بن' }), false);
});

test('getSupplierSubscriptionInfo defers 3-month free trial until owner claims the supplier page (7.ل)', () => {
  const unclaimedSupplier: Supplier = {
    id: 'sup-unclaimed',
    name: 'مجهّز أربيل',
    category: 'مكائن ومعدات',
    governorate: 'أربيل',
    about: '',
    contact: '',
    ownerMemberId: null,
    ownership: 'unclaimed',
    monthlyPlanIQD: 50000,
    subscriptionStatus: 'unclaimed',
    posts: [],
    status: 'approved',
    createdAt: '2026-01-01',
  };
  const unclaimedInfo = getSupplierSubscriptionInfo(unclaimedSupplier, '2026-05-01');
  assert.equal(unclaimedInfo.status, 'unclaimed');
  assert.equal(unclaimedInfo.daysRemaining, 90);
  assert.match(unclaimedInfo.label, /3 أشهر|استلام|بلا مالك/);

  const claimedTrialSupplier: Supplier = {
    ...unclaimedSupplier,
    ownerMemberId: 'owner-2',
    ownership: 'claimed',
    subscriptionStatus: 'trial',
    claimedAt: '2026-05-01',
    trialEndsAt: '2026-07-30',
  };
  const trialInfo = getSupplierSubscriptionInfo(claimedTrialSupplier, '2026-05-10');
  assert.equal(trialInfo.status, 'trial');
  assert.ok(trialInfo.daysRemaining >= 79 && trialInfo.daysRemaining <= 82);
});

test('getRelatedCafeBranches links parent cafe and sibling branches (9.هـ)', () => {
  const mainBranch: Cafe = { ...baseCafe, id: 'c-main', name: 'كافيه الرافدين - المنصور' };
  const branchA: Cafe = { ...baseCafe, id: 'c-br-a', name: 'كافيه الرافدين - الجادرية', parentCafeId: 'c-main' };
  const branchB: Cafe = { ...baseCafe, id: 'c-br-b', name: 'كافيه الرافدين - زيونة', parentCafeId: 'c-main' };
  const draftBranch: Cafe = {
    ...baseCafe,
    id: 'c-br-draft',
    name: 'فرع مسودة',
    parentCafeId: 'c-main',
    status: 'draft',
  };
  const unrelated: Cafe = { ...baseCafe, id: 'c-other', name: 'كافيه آخر' };
  const all = [mainBranch, branchA, branchB, draftBranch, unrelated];

  const fromMain = getRelatedCafeBranches(mainBranch, all);
  assert.equal(fromMain.parentCafe, null);
  assert.deepEqual(
    fromMain.siblingBranches.map((c) => c.id),
    ['c-br-a', 'c-br-b']
  );

  const fromBranchA = getRelatedCafeBranches(branchA, all);
  assert.equal(fromBranchA.parentCafe?.id, 'c-main');
  assert.deepEqual(
    fromBranchA.siblingBranches.map((c) => c.id),
    ['c-main', 'c-br-b']
  );
});

test('parsePlacesCsv supports Arabic/English headers, optional phone, and validates coordinates & governorates (8)', () => {
  const cafeCsv = [
    'الاسم,المحافظة,المنطقة,نوع المكان,الهاتف,خط العرض,خط الطول',
    '"كافيه النخيل","بغداد","الكرادة","كافيه مختص","","33.30","44.42"',
    '"كافيه خاطئ","مدينة غير موجودة","حي","","","33.3","44.4"',
    '"كافيه إحداثي خارج العراق","البصرة","العشار","","","10.0","10.0"',
  ].join('\n');
  const cafeRows = parsePlacesCsv('cafe', cafeCsv) as CsvImportCafeRow[];
  assert.equal(cafeRows.length, 3);
  assert.equal(cafeRows[0].valid, true);
  assert.equal(cafeRows[0].data?.ownerMemberId, null);
  assert.equal(cafeRows[0].data?.ownership, 'unclaimed');
  assert.equal(cafeRows[0].data?.cafeType, 'كافيه مختص');
  assert.equal(cafeRows[0].data?.publicPhone, undefined);
  assert.equal(cafeRows[1].valid, false);
  assert.equal(cafeRows[2].valid, false);

  const supplierCsv = [
    'name,category,governorate,contact',
    '"مجهّز النجف","مكائن ومعدات","النجف",""',
  ].join('\n');
  const supRows = parsePlacesCsv('supplier', supplierCsv) as CsvImportSupplierRow[];
  assert.equal(supRows.length, 1);
  assert.equal(supRows[0].valid, true);
  assert.equal(supRows[0].data?.subscriptionStatus, 'unclaimed');
  assert.equal(supRows[0].data?.ownership, 'unclaimed');

  const roasteryCsv = [
    'name,city,about',
    '"محمصة دجلة","بغداد","تحميص مختص"',
  ].join('\n');
  const roastRows = parsePlacesCsv('roastery', roasteryCsv) as CsvImportRoasteryRow[];
  assert.equal(roastRows.length, 1);
  assert.equal(roastRows[0].valid, true);
  assert.equal(roastRows[0].data?.ownerUid, null);
  assert.equal(roastRows[0].data?.ownership, 'unclaimed');
});

test('Visitor viewing public API places (without ownerUid/managers) sees correct ownership badge & claim button strictly on unclaimed places', () => {
  // 1. Claimed place from /api/public/roasteries (e.g. TonBon) — NO ownerUid/managers emitted
  const publicClaimedRoastery: Roastery = {
    id: 'r_1798585257671_unss',
    name: 'محمصة طن بن',
    city: 'بغداد',
    about: 'تحميص مختص',
    phone: '07701112222',
    instagram: '@tonbon',
    address: 'المنصور',
    logoText: 'طن بن',
    ownership: 'claimed',
    status: 'approved',
    createdAt: '2026-01-01',
  };
  assert.equal(getEffectivePlaceOwnership(publicClaimedRoastery), 'claimed');
  assert.deepEqual(getPlaceOwnershipVisitorLabel(publicClaimedRoastery), {
    claimed: true,
    label: 'يديرها المالك',
  });
  assert.equal(canShowPlaceClaimButton(publicClaimedRoastery, [], 'roastery', null), false);
  assert.equal(canManagePlace(publicClaimedRoastery, null, false), false);
  assert.equal(canManagePlace(publicClaimedRoastery, 'random-member', false), false);

  // 2. Unclaimed place from /api/public/* -> shows "أضافته إدارة المجتمع" & claim button
  const publicUnclaimedCafe: Cafe = {
    id: 'cafe-unclaimed',
    name: 'كافيه بلا مالك',
    governorate: 'بغداد',
    neighborhood: 'الكرادة',
    about: '',
    specialty: '',
    ownership: 'unclaimed',
    status: 'approved',
    ratings: [],
    offers: [],
  };
  assert.equal(getEffectivePlaceOwnership(publicUnclaimedCafe), 'unclaimed');
  assert.deepEqual(getPlaceOwnershipVisitorLabel(publicUnclaimedCafe), {
    claimed: false,
    label: 'أضافته إدارة المجتمع',
  });
  assert.equal(canShowPlaceClaimButton(publicUnclaimedCafe, [], 'cafe', null), true);

  // 3. claim_pending place -> claim button MUST NOT appear
  const publicPendingSupplier: Supplier = {
    id: 'sup-pending',
    name: 'مجهّز قيد الاستلام',
    category: 'مكائن ومعدات',
    governorate: 'أربيل',
    about: '',
    contact: '',
    monthlyPlanIQD: 50000,
    ownership: 'claim_pending',
    posts: [],
    status: 'approved',
    createdAt: '2026-01-01',
  };
  assert.equal(getEffectivePlaceOwnership(publicPendingSupplier), 'claim_pending');
  assert.equal(canShowPlaceClaimButton(publicPendingSupplier, [], 'supplier', null), false);
});

test('Normal owner & manager (non-admin) hydrate owned/managed cafes, roasteries, and suppliers from Firestore merge and get edit + rating reply tools', () => {
  const ownerUid = 'regular-owner-uid';
  const managerUid = 'regular-manager-uid';
  const otherMemberUid = 'other-visitor-uid';

  // --- CAFES ---
  const publicCafes: Cafe[] = [
    {
      id: 'cafe-owned',
      name: 'كافيه دجلة',
      governorate: 'بغداد',
      neighborhood: 'الجادرية',
      about: 'قهوة مختصة',
      specialty: 'V60',
      ownership: 'claimed',
      status: 'approved',
      ratings: [
        {
          id: 'rat-1',
          memberId: otherMemberUid,
          coffee: 5,
          service: 5,
          place: 5,
          note: 'تجربة ممتازة',
          createdAt: '2026-05-01',
        },
      ],
      offers: [
        { id: 'off-1', title: 'خصم 15%', details: 'للأعضاء', memberCardRequired: true, createdAt: '2026-05-01' },
      ],
    },
    {
      id: 'cafe-other',
      name: 'كافيه آخر',
      governorate: 'البصرة',
      neighborhood: 'العشار',
      about: '',
      specialty: '',
      ownership: 'unclaimed',
      status: 'approved',
      ratings: [],
      offers: [],
    },
  ];
  const firestoreOwnedAndManagedCafes: Cafe[] = [
    {
      ...publicCafes[0],
      ownerMemberId: ownerUid,
      ownership: 'claimed',
      managers: [managerUid],
      ratings: [], // Firestore base doc does not hold ratings/offers; merge must keep public ones
      offers: [],
    },
  ];
  const mergedCafes = mergePublicAndMemberCafes(publicCafes, firestoreOwnedAndManagedCafes);
  const mergedCafe = mergedCafes.find((c) => c.id === 'cafe-owned')!;
  assert.equal(mergedCafe.ratings.length, 1, 'public ratings preserved after owner/manager merge');
  assert.equal(mergedCafe.offers?.length, 1, 'public offers preserved after owner/manager merge');

  // Normal owner (isAdmin = false)
  assert.equal(canManagePlace(mergedCafe, ownerUid, false), true, 'normal owner sees edit & offer tools');
  assert.equal(isPlaceOwnerOrManager(mergedCafe, ownerUid), true, 'normal owner sees rating reply button');
  assert.equal(canManagePlaceManagers(mergedCafe, ownerUid, false), true, 'normal owner can manage managers');
  assert.equal(canMemberRateCafe(mergedCafe, ownerUid).allowed, false);

  // Normal manager (isAdmin = false)
  assert.equal(canManagePlace(mergedCafe, managerUid, false), true, 'manager sees edit & offer tools');
  assert.equal(isPlaceOwnerOrManager(mergedCafe, managerUid), true, 'manager sees rating reply button');
  assert.equal(canManagePlaceManagers(mergedCafe, managerUid, false), false, 'manager cannot edit managers list');
  assert.equal(canMemberRateCafe(mergedCafe, managerUid).allowed, false);

  // Unrelated member
  assert.equal(canManagePlace(mergedCafe, otherMemberUid, false), false);
  assert.equal(isPlaceOwnerOrManager(mergedCafe, otherMemberUid), false);
  assert.equal(canShowPlaceClaimButton(mergedCafe, [], 'cafe', otherMemberUid), false);

  // --- ROASTERIES ---
  const publicRoasteries: Roastery[] = [
    {
      id: 'r-owned',
      name: 'محمصة الرافدين',
      city: 'بغداد',
      about: 'تحميص مختص',
      phone: '07701234567',
      instagram: '@rafidain',
      address: 'المنصور',
      logoText: 'رف',
      ownership: 'claimed',
      status: 'approved',
      createdAt: '2026-01-01',
    },
  ];
  const firestoreRoasteries: Roastery[] = [
    {
      ...publicRoasteries[0],
      ownerUid,
      managers: [managerUid],
    },
  ];
  const mergedRoasteries = mergePublicAndMemberRoasteries(publicRoasteries, firestoreRoasteries);
  const mergedRoastery = mergedRoasteries[0];
  assert.equal(canManagePlace(mergedRoastery, ownerUid, false), true);
  assert.equal(canManagePlace(mergedRoastery, managerUid, false), true);
  assert.equal(canManagePlaceManagers(mergedRoastery, ownerUid, false), true);
  assert.equal(canManagePlaceManagers(mergedRoastery, managerUid, false), false);
  assert.equal(canManagePlace(mergedRoastery, otherMemberUid, false), false);

  // --- SUPPLIERS ---
  const publicSuppliers: Supplier[] = [
    {
      id: 'sup-owned',
      name: 'محمصة طن بن – توريد الجملة',
      category: 'بن ومحاصيل',
      governorate: 'بغداد',
      about: 'توريد بن مختص',
      contact: '07709998888',
      monthlyPlanIQD: 50000,
      ownership: 'claimed',
      posts: [
        { id: 'sp-1', type: 'عرض خاص', title: 'خصم جملة', details: 'للكافيهات', createdAt: '2026-05-01' },
      ],
      status: 'approved',
      createdAt: '2026-01-01',
    },
  ];
  const firestoreSuppliers: Supplier[] = [
    {
      ...publicSuppliers[0],
      ownerMemberId: ownerUid,
      managers: [managerUid],
      posts: [], // merge must preserve public posts
    },
  ];
  const mergedSuppliers = mergePublicAndMemberSuppliers(publicSuppliers, firestoreSuppliers);
  const mergedSupplier = mergedSuppliers[0];
  assert.equal(mergedSupplier.posts?.length, 1, 'public supplier posts preserved after owner/manager merge');
  assert.equal(getPlaceOwnershipVisitorLabel(publicSuppliers[0]).label, 'يديرها المالك');
  assert.equal(canShowPlaceClaimButton(publicSuppliers[0], [], 'supplier', null), false);
  assert.equal(canManagePlace(mergedSupplier, ownerUid, false), true, 'supplier owner sees edit & post tools');
  assert.equal(canManagePlace(mergedSupplier, managerUid, false), true, 'supplier manager sees edit & post tools');
  assert.equal(canManagePlaceManagers(mergedSupplier, ownerUid, false), true);
  assert.equal(canManagePlaceManagers(mergedSupplier, managerUid, false), false);
  assert.equal(canManagePlace(mergedSupplier, otherMemberUid, false), false);
});

