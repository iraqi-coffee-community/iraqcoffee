import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAFE_FREE_MAX_ACTIVE_OFFERS,
  computeSubscriptionReminderMilestone,
  computeTop10Cafes,
  getPlaceSubscriptionInfo,
  getRoasterySubscriptionInfo,
  getSupplierSubscriptionInfo,
  isSubscriptionExemptPlace,
} from './coffeeLogic';
import {
  isFirestoreReadRejectionError,
  shouldAutoActivateServiceWorker,
} from './pwaUpdateLogic';
import { Cafe, Roastery, Supplier } from '../types';

test('10ب.أ: shouldAutoActivateServiceWorker auto-activates legacy clients and stays waiting for prompt-capable clients', () => {
  // No open windows -> safe to activate immediately
  assert.equal(shouldAutoActivateServiceWorker(0, []), true);
  // Legacy clients that do not reply or reply false -> auto-activate to escape stuck SW
  assert.equal(shouldAutoActivateServiceWorker(1, []), true);
  assert.equal(shouldAutoActivateServiceWorker(1, [{ supportsUpdatePrompt: false }]), true);
  assert.equal(shouldAutoActivateServiceWorker(2, [{ supportsUpdatePrompt: false }]), true);
  // Modern client supporting the update prompt -> do NOT auto-activate (let "حدّث الآن" bar handle it)
  assert.equal(shouldAutoActivateServiceWorker(1, [{ supportsUpdatePrompt: true }]), false);
  assert.equal(
    shouldAutoActivateServiceWorker(2, [{ supportsUpdatePrompt: false }, { supportsUpdatePrompt: true }]),
    false
  );
});

test('10ب.ج: isFirestoreReadRejectionError detects permission-denied and rule-rejection errors accurately', () => {
  assert.equal(isFirestoreReadRejectionError({ code: 'permission-denied', message: 'Denied' }), true);
  assert.equal(
    isFirestoreReadRejectionError(new Error('FirebaseError: Missing or insufficient permissions.')),
    true
  );
  assert.equal(isFirestoreReadRejectionError({ code: 'failed-precondition' }), true);
  assert.equal(isFirestoreReadRejectionError(new Error('Network timeout')), false);
  assert.equal(isFirestoreReadRejectionError(null), false);
});

test('10ج.ب: Cafe free active offers cap is 5', () => {
  assert.equal(CAFE_FREE_MAX_ACTIVE_OFFERS, 5);
});

test('10ج.هـ: Cafe plan (free vs premium) NEVER affects Top 10 ranking', () => {
  const makeCafe = (id: string, name: string, plan: 'free' | 'premium', score: number): Cafe => ({
    id,
    name,
    governorate: 'بغداد',
    neighborhood: 'المنصور',
    about: 'كافيه مختص',
    specialty: 'V60',
    plan,
    status: 'approved',
    ratings: Array.from({ length: 6 }, (_, i) => ({
      id: `${id}_r${i}`,
      memberId: `m_${i}`,
      coffee: score,
      service: score,
      place: score,
      hasVisitStamp: true,
      note: 'تجربة ممتازة',
      createdAt: '2026-01-01',
    })),
    createdAt: '2026-01-01',
  });

  const freeTop = makeCafe('c_free', 'كافيه مجاني أعلى تقييماً', 'free', 5);
  const premLower = makeCafe('c_prem', 'كافيه مميز أقل تقييماً', 'premium', 3);

  const ranked = computeTop10Cafes([premLower, freeTop]);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].cafe.id, 'c_free');
  assert.equal(ranked[1].cafe.id, 'c_prem');
});

test('10ج.و / 10ج.ز / 10ج.ح / 10ج.ي: Unified Roastery & Supplier subscription states', () => {
  const today = '2026-06-15';

  // Unclaimed place added by admin -> trial has NOT started yet
  const unclaimedRoastery: Roastery = {
    id: 'r_unclaimed',
    name: 'محمصة دجلة',
    city: 'بغداد',
    about: 'نبذة',
    phone: '07701112222',
    instagram: '@dijlah',
    address: 'بغداد',
    logoText: 'دجلة',
    ownerUid: null,
    ownership: 'unclaimed',
    subscriptionStatus: 'unclaimed',
    status: 'approved',
    createdAt: '2026-01-01',
  };
  const uInfo = getRoasterySubscriptionInfo(unclaimedRoastery, today);
  assert.equal(uInfo.status, 'unclaimed');
  assert.equal(uInfo.expiryDate, undefined);

  // Active 3-month trial -> canAddContent = true
  const trialRoastery: Roastery = {
    ...unclaimedRoastery,
    id: 'r_trial',
    ownerUid: 'u1',
    ownership: 'claimed',
    claimedAt: '2026-05-01',
    subscriptionStatus: 'trial',
    trialEndsAt: '2026-08-01',
  };
  const tInfo = getRoasterySubscriptionInfo(trialRoastery, today);
  assert.equal(tInfo.status, 'trial');
  assert.equal(tInfo.canAddContent, true);
  assert.equal(tInfo.expiryDate, '2026-08-01');

  // Expired roastery -> canAddContent = false (existing crops stay visible, only adding new crops stops)
  const expiredRoastery: Roastery = {
    ...trialRoastery,
    id: 'r_expired',
    trialEndsAt: '2026-06-01',
  };
  const eInfo = getRoasterySubscriptionInfo(expiredRoastery, today);
  assert.equal(eInfo.status, 'expired');
  assert.equal(eInfo.canAddContent, false);

  // Active paid supplier -> canAddContent = true
  const activeSupplier: Supplier = {
    id: 's_active',
    name: 'مجهّز النهرين',
    category: 'مكائن ومعدات',
    governorate: 'بغداد',
    about: 'نبذة',
    contact: '07701112223',
    ownerMemberId: 'u2',
    ownership: 'claimed',
    monthlyPlanIQD: 75000,
    subscriptionStatus: 'active',
    subscriptionEndsAt: '2026-09-15',
    status: 'approved',
    createdAt: '2026-01-01',
  };
  const sInfo = getSupplierSubscriptionInfo(activeSupplier, today);
  assert.equal(sInfo.status, 'active');
  assert.equal(sInfo.canAddContent, true);
  assert.equal(sInfo.expiryDate, '2026-09-15');
});

test('10ج.ل: TonBon Roastery and TonBon Wholesale Supplier are ALWAYS exempt from subscription and expiry', () => {
  const tonBonRoastery: Roastery = {
    id: 'r_tonbon',
    name: 'محمصة طن بن',
    city: 'بغداد',
    about: 'الراعي الرسمي',
    phone: '07700000000',
    instagram: '@tonbon',
    address: 'بغداد',
    logoText: 'طن بن',
    isOfficialSponsor: true,
    subscriptionStatus: 'expired', // Even if mistakenly marked expired, TonBon stays exempt
    trialEndsAt: '2020-01-01',
    status: 'approved',
    createdAt: '2025-01-01',
  };
  assert.equal(isSubscriptionExemptPlace('roastery', tonBonRoastery), true);
  const rInfo = getPlaceSubscriptionInfo('roastery', tonBonRoastery, '2026-06-15');
  assert.equal(rInfo.status, 'exempt');
  assert.equal(rInfo.isExempt, true);
  assert.equal(rInfo.canAddContent, true);
  assert.equal(rInfo.reminderMilestone, null);

  const tonBonWholesale: Supplier = {
    id: 's_tonbon_wholesale',
    name: 'محمصة طن بن – توريد الجملة',
    category: 'بن ومحاصيل',
    governorate: 'بغداد',
    about: 'توريد الجملة',
    contact: '07700000000',
    monthlyPlanIQD: 0,
    subscriptionStatus: 'expired',
    trialEndsAt: '2020-01-01',
    status: 'approved',
    createdAt: '2025-01-01',
  };
  assert.equal(isSubscriptionExemptPlace('supplier', tonBonWholesale), true);
  const sInfo = getPlaceSubscriptionInfo('supplier', tonBonWholesale, '2026-06-15');
  assert.equal(sInfo.status, 'exempt');
  assert.equal(sInfo.isExempt, true);
  assert.equal(sInfo.canAddContent, true);
  assert.equal(sInfo.reminderMilestone, null);
});

test('10ج.ط: computeSubscriptionReminderMilestone triggers at 14 days and 3 days without duplicate triggers', () => {
  assert.equal(computeSubscriptionReminderMilestone('trial', 15, '2026-07-01'), null);
  assert.equal(computeSubscriptionReminderMilestone('trial', 14, '2026-07-01'), '14d');
  assert.equal(computeSubscriptionReminderMilestone('trial', 10, '2026-07-01', '2026-07-01'), null);
  assert.equal(computeSubscriptionReminderMilestone('active', 3, '2026-07-01', '2026-07-01'), '3d');
  assert.equal(
    computeSubscriptionReminderMilestone('active', 1, '2026-07-01', '2026-07-01', '2026-07-01'),
    null
  );
  assert.equal(computeSubscriptionReminderMilestone('trial', -1, '2026-07-01'), null);
  assert.equal(computeSubscriptionReminderMilestone('exempt', 2, '2026-07-01'), null);
});
