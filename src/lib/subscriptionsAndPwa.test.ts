import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAFE_FREE_MAX_ACTIVE_OFFERS,
  TONBON_ROASTERY_DOC_ID,
  computeSubscriptionReminderMilestone,
  computeTop10Cafes,
  evaluateTonBonPinStatus,
  getPlaceSubscriptionInfo,
  getRoasterySubscriptionInfo,
  getSupplierSubscriptionInfo,
  hasRealCropPhoto,
  hasRealRoasteryCover,
  isSubscriptionExemptPlace,
  resolveSubscriptionReminderRecipients,
  sortRoasteriesSponsorFirst,
} from './coffeeLogic';
import {
  claimLegacyReloadSlot,
  isFirestoreReadRejectionError,
  shouldAutoActivateServiceWorker,
} from './pwaUpdateLogic';
import { Cafe, Roastery, Supplier } from '../types';

test('10ب.أ & 10هـ: shouldAutoActivateServiceWorker & claimLegacyReloadSlot prevent SW deadlock and duplicate reloads', () => {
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

  // 10هـ: Each window client is reloaded at most once
  const reloaded = new Set<string>();
  assert.equal(claimLegacyReloadSlot(reloaded, 'client-1'), true);
  assert.equal(claimLegacyReloadSlot(reloaded, 'client-1'), false);
  assert.equal(claimLegacyReloadSlot(reloaded, 'client-2'), true);
  assert.equal(claimLegacyReloadSlot(reloaded, ''), false);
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

test('10و: Subscription exemption depends ONLY on subscriptionStatus="exempt" or isOfficialSponsor=true (NEVER on place name)', () => {
  // Official sponsor roastery -> exempt
  const sponsorRoastery: Roastery = {
    id: TONBON_ROASTERY_DOC_ID,
    name: 'محمصة طن بن',
    city: 'بغداد',
    about: 'الراعي الرسمي',
    phone: '07700000000',
    instagram: '@tonbon',
    address: 'بغداد',
    logoText: 'طن بن',
    isOfficialSponsor: true,
    subscriptionStatus: 'expired',
    trialEndsAt: '2020-01-01',
    status: 'approved',
    createdAt: '2025-01-01',
  };
  assert.equal(isSubscriptionExemptPlace('roastery', sponsorRoastery), true);
  const rInfo = getPlaceSubscriptionInfo('roastery', sponsorRoastery, '2026-06-15');
  assert.equal(rInfo.status, 'exempt');
  assert.equal(rInfo.isExempt, true);
  assert.equal(rInfo.canAddContent, true);
  assert.equal(rInfo.reminderMilestone, null);

  // Place named "محمصة طن بن" WITHOUT isOfficialSponsor or subscriptionStatus="exempt" is NOT exempt!
  const impostorRoastery: Roastery = {
    ...sponsorRoastery,
    id: 'r_fake_name',
    isOfficialSponsor: false,
    subscriptionStatus: 'expired',
  };
  assert.equal(isSubscriptionExemptPlace('roastery', impostorRoastery), false);
  const fakeRInfo = getPlaceSubscriptionInfo('roastery', impostorRoastery, '2026-06-15');
  assert.equal(fakeRInfo.status, 'expired');
  assert.equal(fakeRInfo.canAddContent, false);

  // Supplier with subscriptionStatus="exempt" -> exempt
  const exemptSupplier: Supplier = {
    id: 's_tonbon_wholesale',
    name: 'محمصة طن بن – توريد الجملة',
    category: 'بن ومحاصيل',
    governorate: 'بغداد',
    about: 'توريد الجملة',
    contact: '07700000000',
    monthlyPlanIQD: 0,
    subscriptionStatus: 'exempt',
    trialEndsAt: '2020-01-01',
    status: 'approved',
    createdAt: '2025-01-01',
  };
  assert.equal(isSubscriptionExemptPlace('supplier', exemptSupplier), true);
  const sInfo = getPlaceSubscriptionInfo('supplier', exemptSupplier, '2026-06-15');
  assert.equal(sInfo.status, 'exempt');
  assert.equal(sInfo.isExempt, true);
  assert.equal(sInfo.canAddContent, true);
  assert.equal(sInfo.reminderMilestone, null);

  // Supplier merely named "محمصة طن بن – توريد الجملة" with subscriptionStatus="expired" is NOT exempt!
  const nonExemptSupplier: Supplier = {
    ...exemptSupplier,
    id: 's_fake_name',
    subscriptionStatus: 'expired',
  };
  assert.equal(isSubscriptionExemptPlace('supplier', nonExemptSupplier), false);
  assert.equal(getPlaceSubscriptionInfo('supplier', nonExemptSupplier, '2026-06-15').status, 'expired');

  // Roastery sorting places official sponsors first strictly by isOfficialSponsor flag
  const sorted = sortRoasteriesSponsorFirst([impostorRoastery, sponsorRoastery]);
  assert.equal(sorted[0].id, TONBON_ROASTERY_DOC_ID);
});

test('10ز: evaluateTonBonPinStatus detects missing stored Firestore fields strictly by document ID', () => {
  const missingRoastery = {
    id: TONBON_ROASTERY_DOC_ID,
    storedOwnership: undefined,
    storedSubscriptionStatus: undefined,
    storedIsOfficialSponsor: undefined,
  };
  const missingSupplier = {
    id: 'sup_tonbon_1',
    storedOwnership: 'unclaimed' as const,
    storedSubscriptionStatus: 'trial' as const,
  };

  const beforePin = evaluateTonBonPinStatus([missingRoastery], [missingSupplier], 'sup_tonbon_1');
  assert.equal(beforePin.roasteryFound, true);
  assert.equal(beforePin.roasteryNeedsPin, true);
  assert.equal(beforePin.supplierFound, true);
  assert.equal(beforePin.supplierNeedsPin, true);
  assert.equal(beforePin.needsPin, true);

  const pinnedRoastery = {
    id: TONBON_ROASTERY_DOC_ID,
    storedOwnership: 'claimed' as const,
    storedSubscriptionStatus: 'exempt' as const,
    storedIsOfficialSponsor: true,
  };
  const pinnedSupplier = {
    id: 'sup_tonbon_1',
    storedOwnership: 'claimed' as const,
    storedSubscriptionStatus: 'exempt' as const,
  };

  const afterPin = evaluateTonBonPinStatus([pinnedRoastery], [pinnedSupplier], 'sup_tonbon_1');
  assert.equal(afterPin.roasteryNeedsPin, false);
  assert.equal(afterPin.supplierNeedsPin, false);
  assert.equal(afterPin.needsPin, false);
});

test('Images: hasRealCropPhoto rejects legacy generic red bag and empty strings; hasRealRoasteryCover validates real covers', () => {
  assert.equal(hasRealCropPhoto(''), false);
  assert.equal(hasRealCropPhoto(undefined), false);
  assert.equal(hasRealCropPhoto('/assets/specialty_crop_bag.png'), false);
  assert.equal(hasRealCropPhoto('https://firebasestorage.googleapis.com/v0/b/x/o/crops%2Fr1%2Fa.webp?alt=media'), true);
  assert.equal(hasRealCropPhoto('data:image/webp;base64,AAAA'), true);

  assert.equal(hasRealRoasteryCover(''), false);
  assert.equal(hasRealRoasteryCover('   '), false);
  assert.equal(hasRealRoasteryCover('https://firebasestorage.googleapis.com/v0/b/x/o/roasteries%2Fr1%2Fcover.webp'), true);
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

test('10ج.ط & notifications rule: manager viewer sends subscription reminders to admins and self ONLY (never to owner)', () => {
  const admins = ['admin_1', 'admin_2'];

  // Manager viewer (not owner, not admin) -> admins + manager self ONLY; ownerUid excluded
  const managerRecipients = resolveSubscriptionReminderRecipients({
    viewerUid: 'manager_1',
    ownerUid: 'owner_1',
    isAdminForType: false,
    isOwnerOrManager: true,
    adminRecipientIds: admins,
  });
  assert.deepEqual(managerRecipients, [
    { recipientId: 'admin_1', isPlaceSide: false },
    { recipientId: 'admin_2', isPlaceSide: false },
    { recipientId: 'manager_1', isPlaceSide: true },
  ]);
  assert.equal(
    managerRecipients.some((r) => r.recipientId === 'owner_1'),
    false
  );

  // Owner viewer -> admins + owner (self)
  const ownerRecipients = resolveSubscriptionReminderRecipients({
    viewerUid: 'owner_1',
    ownerUid: 'owner_1',
    isAdminForType: false,
    isOwnerOrManager: true,
    adminRecipientIds: admins,
  });
  assert.deepEqual(ownerRecipients, [
    { recipientId: 'admin_1', isPlaceSide: false },
    { recipientId: 'admin_2', isPlaceSide: false },
    { recipientId: 'owner_1', isPlaceSide: true },
  ]);

  // Admin viewer -> admins + owner
  const adminRecipients = resolveSubscriptionReminderRecipients({
    viewerUid: 'admin_1',
    ownerUid: 'owner_1',
    isAdminForType: true,
    isOwnerOrManager: false,
    adminRecipientIds: admins,
  });
  assert.deepEqual(adminRecipients, [
    { recipientId: 'admin_1', isPlaceSide: false },
    { recipientId: 'admin_2', isPlaceSide: false },
    { recipientId: 'owner_1', isPlaceSide: true },
  ]);

  // Unrelated regular member -> no recipients
  assert.deepEqual(
    resolveSubscriptionReminderRecipients({
      viewerUid: 'member_99',
      ownerUid: 'owner_1',
      isAdminForType: false,
      isOwnerOrManager: false,
      adminRecipientIds: admins,
    }),
    []
  );
});
