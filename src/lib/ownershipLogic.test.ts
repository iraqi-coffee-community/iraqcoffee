import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canManagePlace,
  canManagePlaceManagers,
  canMemberRateCafe,
  getEffectivePlaceOwnership,
  getPlaceOwnershipVisitorLabel,
  getRelatedCafeBranches,
  isTonBonPreservedOwnership,
  parsePlacesCsv,
  CsvImportCafeRow,
  CsvImportSupplierRow,
  CsvImportRoasteryRow,
} from './ownershipLogic';
import { getSupplierSubscriptionInfo } from './coffeeLogic';
import { Cafe, Supplier } from '../types';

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
