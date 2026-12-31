import {
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { calculateSupplierTrialEndDate, isSubscriptionExemptPlace } from '../lib/coffeeLogic';
import { getBaghdadDateIso, toBaghdadTimestampIso } from '../lib/dateUtils';
import {
  Cafe,
  ClaimApplicantRole,
  OwnershipClaim,
  OwnershipClaimStatus,
  PlaceAuditAction,
  PlaceAuditLog,
  PlaceEntityType,
  Roastery,
  Supplier,
} from '../types';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function isoDateToBaghdadExpiryTimestamp(iso?: string): Timestamp | undefined {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return undefined;
  const parsed = new Date(`${iso.trim()}T23:59:59+03:00`);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return Timestamp.fromDate(parsed);
}

export function getPlaceCollectionName(entityType: PlaceEntityType): 'cafes' | 'suppliers' | 'roasteries' {
  if (entityType === 'cafe') return 'cafes';
  if (entityType === 'supplier') return 'suppliers';
  return 'roasteries';
}

export function mapOwnershipClaimDoc(id: string, d: Record<string, unknown>): OwnershipClaim {
  return {
    id,
    entityType: (d.entityType || 'cafe') as PlaceEntityType,
    entityId: String(d.entityId || ''),
    entityName: String(d.entityName || ''),
    applicantUid: String(d.applicantUid || ''),
    applicantName: String(d.applicantName || ''),
    applicantMemberNumber: String(d.applicantMemberNumber || ''),
    applicantRole: (d.applicantRole === 'مدير' ? 'مدير' : 'مالك') as ClaimApplicantRole,
    phone: String(d.phone || ''),
    instagram: d.instagram ? String(d.instagram) : undefined,
    note: d.note ? String(d.note) : undefined,
    proofImage: d.proofImage ? String(d.proofImage) : undefined,
    status: (d.status || 'pending') as OwnershipClaimStatus,
    adminNote: d.adminNote ? String(d.adminNote) : undefined,
    applicantReply: d.applicantReply ? String(d.applicantReply) : undefined,
    reviewedByUid: d.reviewedByUid ? String(d.reviewedByUid) : undefined,
    createdAt: toBaghdadTimestampIso(d.createdAt),
    updatedAt: d.updatedAt ? toBaghdadTimestampIso(d.updatedAt) : undefined,
  };
}

export function mapPlaceAuditLogDoc(id: string, d: Record<string, unknown>): PlaceAuditLog {
  return {
    id,
    entityType: (d.entityType || 'cafe') as PlaceEntityType,
    entityId: String(d.entityId || ''),
    entityName: String(d.entityName || ''),
    actorUid: String(d.actorUid || ''),
    actorName: String(d.actorName || ''),
    action: (d.action || 'update') as PlaceAuditAction,
    summary: String(d.summary || ''),
    changedFields: Array.isArray(d.changedFields) ? d.changedFields.map(String) : [],
    createdAt: toBaghdadTimestampIso(d.createdAt),
  };
}

export async function appendPlaceAuditLogInCloud(input: {
  id: string;
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  actorUid: string;
  actorName: string;
  action: PlaceAuditAction;
  summary: string;
  changedFields: string[];
}): Promise<void> {
  const safeId = sanitizeId(input.id);
  try {
    await setDoc(doc(db, 'place_audit_logs', safeId), {
      entityType: input.entityType,
      entityId: sanitizeId(input.entityId),
      entityName: input.entityName.trim().slice(0, 140),
      actorUid: sanitizeId(input.actorUid),
      actorName: input.actorName.trim().slice(0, 100),
      action: input.action,
      summary: input.summary.trim().slice(0, 400),
      changedFields: input.changedFields.slice(0, 20),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-fatal if audit log write fails, but surface in console for debugging
    console.warn('[audit-log] failed to write:', error);
  }
}

export async function createOwnershipClaimInCloud(
  uid: string,
  claim: Omit<OwnershipClaim, 'status' | 'createdAt' | 'updatedAt' | 'adminNote' | 'reviewedByUid'>
): Promise<void> {
  const safeId = sanitizeId(claim.id);
  try {
    await setDoc(
      doc(db, 'ownership_claims', safeId),
      stripUndefined({
        entityType: claim.entityType,
        entityId: sanitizeId(claim.entityId),
        entityName: claim.entityName.trim().slice(0, 140),
        applicantUid: uid,
        applicantName: claim.applicantName.trim().slice(0, 100),
        applicantMemberNumber: claim.applicantMemberNumber.trim().slice(0, 24),
        applicantRole: claim.applicantRole,
        phone: claim.phone.trim().slice(0, 20),
        instagram: claim.instagram?.trim() ? claim.instagram.trim().slice(0, 120) : undefined,
        note: claim.note?.trim() ? claim.note.trim().slice(0, 800) : undefined,
        proofImage: claim.proofImage?.trim() ? claim.proofImage.trim().slice(0, 210000) : undefined,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `ownership_claims/${safeId}`);
  }
}

export async function replyToOwnershipClaimInCloud(
  claimId: string,
  replyText: string,
  proofImage?: string
): Promise<void> {
  const safeId = sanitizeId(claimId);
  try {
    const update: Record<string, unknown> = {
      applicantReply: replyText.trim().slice(0, 800),
      status: 'pending',
      updatedAt: serverTimestamp(),
    };
    if (proofImage && proofImage.trim()) {
      update.proofImage = proofImage.trim().slice(0, 210000);
    }
    await updateDoc(doc(db, 'ownership_claims', safeId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ownership_claims/${safeId}`);
  }
}

/**
 * Atomically approves an ownership claim in ONE Firestore transaction (7.د):
 * - Transfers place `ownerUid` to applicant, sets `ownership: 'claimed'`, clears `managers: []`
 * - If Supplier (7.ل): starts 3-month free trial from today unless already on an active paid plan
 * - Approves the chosen claim
 * - Rejects ALL other pending / info_requested claims for the same place in the same transaction
 * - Writes an immutable `place_audit_logs` record
 */
export async function adminApproveOwnershipClaimInTransaction(params: {
  claimId: string;
  entityType: PlaceEntityType;
  entityId: string;
  adminUid: string;
  adminName: string;
  adminNote?: string;
}): Promise<{
  approvedApplicantUid: string;
  entityName: string;
  rejectedApplicantUids: string[];
  trialEndsAt?: string;
}> {
  const safeClaimId = sanitizeId(params.claimId);
  const safeEntityId = sanitizeId(params.entityId);
  const colName = getPlaceCollectionName(params.entityType);

  // Pre-query sibling claims on the same place so they can all be verified and updated inside the transaction
  const siblingSnap = await getDocs(
    query(
      collection(db, 'ownership_claims'),
      where('entityType', '==', params.entityType),
      where('entityId', '==', safeEntityId)
    )
  );
  const siblingIds = siblingSnap.docs.map((d) => d.id).filter((id) => id !== safeClaimId);
  const todayIso = getBaghdadDateIso();
  const auditId = sanitizeId(`audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  try {
    return await runTransaction(db, async (tx) => {
      const placeRef = doc(db, colName, safeEntityId);
      const claimRef = doc(db, 'ownership_claims', safeClaimId);

      const [placeSnap, claimSnap, ...siblingSnaps] = await Promise.all([
        tx.get(placeRef),
        tx.get(claimRef),
        ...siblingIds.map((id) => tx.get(doc(db, 'ownership_claims', id))),
      ]);

      if (!placeSnap.exists()) {
        throw new Error('المكان المطلوب غير موجود في قاعدة البيانات.');
      }
      if (!claimSnap.exists()) {
        throw new Error('طلب الملكية غير موجود.');
      }

      const claimData = claimSnap.data();
      const placeData = placeSnap.data();
      const applicantUid = String(claimData.applicantUid || '');
      const entityName = String(placeData.name || claimData.entityName || '');
      if (!applicantUid) {
        throw new Error('بيانات مقدم الطلب غير مكتملة.');
      }

      const placeUpdate: Record<string, unknown> = {
        ownerUid: applicantUid,
        ownership: 'claimed',
        managers: [],
        updatedAt: serverTimestamp(),
      };

      let trialEndsAt: string | undefined;
      if (params.entityType === 'supplier' || params.entityType === 'roastery') {
        const isExempt = isSubscriptionExemptPlace(params.entityType, {
          isOfficialSponsor: Boolean(placeData.isOfficialSponsor),
          subscriptionStatus: placeData.subscriptionStatus as 'unclaimed' | 'trial' | 'active' | 'expired' | 'exempt' | undefined,
        });
        placeUpdate.claimedAt = todayIso;
        if (isExempt) {
          placeUpdate.subscriptionStatus = 'exempt';
        } else if (placeData.subscriptionStatus !== 'active') {
          trialEndsAt = calculateSupplierTrialEndDate(todayIso);
          placeUpdate.subscriptionStatus = 'trial';
          placeUpdate.trialEndsAt = trialEndsAt;
          const expTs = isoDateToBaghdadExpiryTimestamp(trialEndsAt);
          if (expTs) placeUpdate.subscriptionExpiresAt = expTs;
        }
      }

      tx.update(placeRef, placeUpdate);
      tx.update(claimRef, {
        status: 'approved',
        adminNote: (params.adminNote || 'تمت الموافقة وتسليم إدارة الصفحة').trim().slice(0, 500),
        reviewedByUid: params.adminUid,
        updatedAt: serverTimestamp(),
      });

      const rejectedApplicantUids: string[] = [];
      for (const sibSnap of siblingSnaps) {
        if (!sibSnap.exists()) continue;
        const sibData = sibSnap.data();
        if (sibData.status === 'pending' || sibData.status === 'info_requested') {
          tx.update(sibSnap.ref, {
            status: 'rejected',
            adminNote: 'تم قبول طلب ملكية آخر لهذا المكان.',
            reviewedByUid: params.adminUid,
            updatedAt: serverTimestamp(),
          });
          if (sibData.applicantUid) {
            rejectedApplicantUids.push(String(sibData.applicantUid));
          }
        }
      }

      tx.set(doc(db, 'place_audit_logs', auditId), {
        entityType: params.entityType,
        entityId: safeEntityId,
        entityName: entityName.slice(0, 140),
        actorUid: params.adminUid,
        actorName: params.adminName.trim().slice(0, 100),
        action: 'claim_approved',
        summary: `الموافقة على طلب ملكية ${String(claimData.applicantName || '')} (${String(claimData.applicantMemberNumber || '')})`,
        changedFields:
          params.entityType === 'supplier' || params.entityType === 'roastery'
            ? ['ownerUid', 'ownership', 'managers', 'claimedAt', 'subscriptionStatus', 'trialEndsAt']
            : ['ownerUid', 'ownership', 'managers'],
        createdAt: serverTimestamp(),
      });

      return {
        approvedApplicantUid: applicantUid,
        entityName,
        rejectedApplicantUids,
        trialEndsAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ownership_claims/${safeClaimId}`);
  }
}

export async function adminRejectOwnershipClaimInCloud(params: {
  claimId: string;
  adminUid: string;
  reason: string;
  entityType: PlaceEntityType;
  entityId: string;
  resetPlaceToUnclaimed: boolean;
}): Promise<void> {
  const safeClaimId = sanitizeId(params.claimId);
  const safeEntityId = sanitizeId(params.entityId);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'ownership_claims', safeClaimId), {
      status: 'rejected',
      adminNote: params.reason.trim().slice(0, 500),
      reviewedByUid: params.adminUid,
      updatedAt: serverTimestamp(),
    });
    if (params.resetPlaceToUnclaimed) {
      batch.update(doc(db, getPlaceCollectionName(params.entityType), safeEntityId), {
        ownership: 'unclaimed',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ownership_claims/${safeClaimId}`);
  }
}

export async function adminRequestInfoOwnershipClaimInCloud(params: {
  claimId: string;
  adminUid: string;
  message: string;
  entityType: PlaceEntityType;
  entityId: string;
  markClaimPending: boolean;
}): Promise<void> {
  const safeClaimId = sanitizeId(params.claimId);
  const safeEntityId = sanitizeId(params.entityId);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'ownership_claims', safeClaimId), {
      status: 'info_requested',
      adminNote: params.message.trim().slice(0, 500),
      reviewedByUid: params.adminUid,
      updatedAt: serverTimestamp(),
    });
    if (params.markClaimPending) {
      batch.update(doc(db, getPlaceCollectionName(params.entityType), safeEntityId), {
        ownership: 'claim_pending',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ownership_claims/${safeClaimId}`);
  }
}

export async function adminTransferPlaceOwnershipInCloud(params: {
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  newOwnerUid: string;
  newOwnerLabel: string;
  adminUid: string;
  adminName: string;
  startSupplierTrial?: boolean;
  isExemptPlace?: boolean;
}): Promise<{ trialEndsAt?: string; claimedAt?: string }> {
  const safeId = sanitizeId(params.entityId);
  const colName = getPlaceCollectionName(params.entityType);
  const todayIso = getBaghdadDateIso();
  const update: Record<string, unknown> = {
    ownerUid: sanitizeId(params.newOwnerUid),
    ownership: 'claimed',
    managers: [],
    updatedAt: serverTimestamp(),
  };
  let trialEndsAt: string | undefined;
  let claimedAt: string | undefined;
  if ((params.entityType === 'supplier' || params.entityType === 'roastery') && params.startSupplierTrial) {
    if (!params.isExemptPlace) {
      claimedAt = todayIso;
      trialEndsAt = calculateSupplierTrialEndDate(todayIso);
      update.claimedAt = claimedAt;
      update.subscriptionStatus = 'trial';
      update.trialEndsAt = trialEndsAt;
      const expTs = isoDateToBaghdadExpiryTimestamp(trialEndsAt);
      if (expTs) update.subscriptionExpiresAt = expTs;
    }
  }
  try {
    await updateDoc(doc(db, colName, safeId), update);
    await appendPlaceAuditLogInCloud({
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      entityType: params.entityType,
      entityId: safeId,
      entityName: params.entityName,
      actorUid: params.adminUid,
      actorName: params.adminName,
      action: 'ownership_transferred',
      summary: `نقل الملكية مباشرة إلى ${params.newOwnerLabel}`,
      changedFields: Object.keys(update).filter((k) => k !== 'updatedAt'),
    });
    return { trialEndsAt, claimedAt };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${colName}/${safeId}`);
  }
}

export async function adminRevokePlaceOwnershipInCloud(params: {
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  adminUid: string;
  adminName: string;
  isExemptPlace?: boolean;
}): Promise<void> {
  const safeId = sanitizeId(params.entityId);
  const colName = getPlaceCollectionName(params.entityType);
  const update: Record<string, unknown> = {
    ownerUid: null,
    ownership: 'unclaimed',
    managers: [],
    updatedAt: serverTimestamp(),
  };
  if (params.entityType === 'supplier' || params.entityType === 'roastery') {
    if (!params.isExemptPlace) {
      update.subscriptionStatus = 'unclaimed';
      update.trialEndsAt = deleteField();
      update.claimedAt = deleteField();
      update.subscriptionExpiresAt = deleteField();
    }
  }
  try {
    await updateDoc(doc(db, colName, safeId), update);
    await appendPlaceAuditLogInCloud({
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      entityType: params.entityType,
      entityId: safeId,
      entityName: params.entityName,
      actorUid: params.adminUid,
      actorName: params.adminName,
      action: 'ownership_revoked',
      summary: 'سحب الملكية وإعادة المكان إلى حالة بلا مالك',
      changedFields: ['ownerUid', 'ownership', 'managers'],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${colName}/${safeId}`);
  }
}

export async function updatePlaceManagersInCloud(params: {
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  managers: string[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const safeId = sanitizeId(params.entityId);
  const colName = getPlaceCollectionName(params.entityType);
  const cleanManagers = Array.from(new Set(params.managers.map((m) => sanitizeId(m)).filter(Boolean))).slice(0, 3);
  try {
    await updateDoc(doc(db, colName, safeId), {
      managers: cleanManagers,
      updatedAt: serverTimestamp(),
    });
    await appendPlaceAuditLogInCloud({
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      entityType: params.entityType,
      entityId: safeId,
      entityName: params.entityName,
      actorUid: params.actorUid,
      actorName: params.actorName,
      action: 'managers_updated',
      summary: `تحديث قائمة المديرين (${cleanManagers.length} من 3)`,
      changedFields: ['managers'],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${colName}/${safeId}`);
  }
}

/**
 * Rules 7.ك & 7.ل migration:
 * - Makes all admin-added Cafes, Suppliers, and Roasteries unclaimed (`ownerUid: null`, `ownership: 'unclaimed'`)
 * - Preserves "محمصة طن بن" and "محمصة طن بن – توريد الجملة" on their existing owner account (`ownership: 'claimed'`)
 * - Resets unclaimed Suppliers' 3-month free trial so it begins only once an owner claims the page
 */
export async function adminRunOwnershipMigrationInCloud(params: {
  adminUid: string;
  adminName: string;
  adminUids: Set<string>;
  cafes: Cafe[];
  suppliers: Supplier[];
  roasteries: Roastery[];
}): Promise<{ updatedCafes: number; updatedSuppliers: number; updatedRoasteries: number; preservedCount: number }> {
  const ops: { refPath: [string, string]; data: Record<string, unknown>; log?: { type: PlaceEntityType; id: string; name: string; summary: string } }[] = [];
  let updatedCafes = 0;
  let updatedSuppliers = 0;
  let updatedRoasteries = 0;
  let preservedCount = 0;

  const shouldBecomeUnclaimed = (ownerUid: string | null | undefined, ownership: string | undefined): boolean => {
    if (ownership === 'unclaimed' && !ownerUid) return false;
    if (!ownerUid) return ownership !== 'unclaimed';
    return params.adminUids.has(ownerUid) || ownerUid === params.adminUid;
  };

  for (const cafe of params.cafes) {
    if (shouldBecomeUnclaimed(cafe.ownerMemberId, cafe.ownership)) {
      ops.push({
        refPath: ['cafes', sanitizeId(cafe.id)],
        data: {
          ownerUid: null,
          addedByAdminUid: cafe.addedByAdminUid || cafe.ownerMemberId || params.adminUid,
          ownership: 'unclaimed',
          managers: [],
          updatedAt: serverTimestamp(),
        },
        log: { type: 'cafe', id: cafe.id, name: cafe.name, summary: 'ترحيل السجل الإداري إلى حالة بلا مالك (7.ك)' },
      });
      updatedCafes++;
    }
  }

  for (const sup of params.suppliers) {
    if (isSubscriptionExemptPlace('supplier', sup)) {
      preservedCount++;
      continue;
    }
    const becomesUnclaimed = shouldBecomeUnclaimed(sup.ownerMemberId, sup.ownership);
    const alreadyUnclaimedWithTrial =
      (sup.ownership === 'unclaimed' || !sup.ownerMemberId) &&
      sup.subscriptionStatus !== 'active' &&
      (sup.subscriptionStatus !== 'unclaimed' || Boolean(sup.trialEndsAt));
    if (becomesUnclaimed || alreadyUnclaimedWithTrial) {
      ops.push({
        refPath: ['suppliers', sanitizeId(sup.id)],
        data: {
          ownerUid: null,
          addedByAdminUid: sup.addedByAdminUid || sup.ownerMemberId || params.adminUid,
          ownership: 'unclaimed',
          managers: [],
          ...(sup.subscriptionStatus !== 'active'
            ? {
                subscriptionStatus: 'unclaimed',
                trialEndsAt: deleteField(),
                claimedAt: deleteField(),
                subscriptionExpiresAt: deleteField(),
              }
            : {}),
          updatedAt: serverTimestamp(),
        },
        log: {
          type: 'supplier',
          id: sup.id,
          name: sup.name,
          summary: 'ترحيل المجهّز إلى بلا مالك وتأجيل فترة الـ 3 أشهر المجانية لحين الاستلام (7.ك + 7.ل)',
        },
      });
      updatedSuppliers++;
    }
  }

  for (const roastery of params.roasteries) {
    if (isSubscriptionExemptPlace('roastery', roastery)) {
      preservedCount++;
      continue;
    }
    if (shouldBecomeUnclaimed(roastery.ownerUid, roastery.ownership)) {
      ops.push({
        refPath: ['roasteries', sanitizeId(roastery.id)],
        data: {
          ownerUid: null,
          addedByAdminUid: roastery.addedByAdminUid || roastery.ownerUid || params.adminUid,
          ownership: 'unclaimed',
          managers: [],
          ...(roastery.subscriptionStatus !== 'active'
            ? {
                subscriptionStatus: 'unclaimed',
                trialEndsAt: deleteField(),
                claimedAt: deleteField(),
                subscriptionExpiresAt: deleteField(),
              }
            : {}),
          updatedAt: serverTimestamp(),
        },
        log: { type: 'roastery', id: roastery.id, name: roastery.name, summary: 'ترحيل المحمصة الإدارية إلى حالة بلا مالك (7.ك)' },
      });
      updatedRoasteries++;
    }
  }

  // Commit in chunks of 400 (Firestore max batch is 500 writes)
  for (let i = 0; i < ops.length; i += 200) {
    const chunk = ops.slice(i, i + 200);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.update(doc(db, op.refPath[0], op.refPath[1]), op.data);
      if (op.log) {
        const logId = sanitizeId(`audit_mig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        batch.set(doc(db, 'place_audit_logs', logId), {
          entityType: op.log.type,
          entityId: sanitizeId(op.log.id),
          entityName: op.log.name.slice(0, 140),
          actorUid: params.adminUid,
          actorName: params.adminName.trim().slice(0, 100),
          action: 'migration_unclaimed',
          summary: op.log.summary,
          changedFields: ['ownerUid', 'ownership', 'addedByAdminUid'],
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  }

  return { updatedCafes, updatedSuppliers, updatedRoasteries, preservedCount };
}

/**
 * Rule 10ز: Super Admin action to pin TonBon's two Firestore documents strictly by document ID.
 * - Roastery doc (`r_1798585257671_unss`): ownership = 'claimed', subscriptionStatus = 'exempt', isOfficialSponsor = true
 * - Supplier doc (selected/identified by doc ID): ownership = 'claimed', subscriptionStatus = 'exempt'
 * - NEVER modifies `ownerUid`.
 */
export async function adminPinTonBonRecordsInCloud(params: {
  roasteryDocId: string;
  supplierDocId?: string | null;
  adminUid: string;
  adminName: string;
  pinRoastery: boolean;
  pinSupplier: boolean;
}): Promise<{ pinnedRoastery: boolean; pinnedSupplier: boolean }> {
  let pinnedRoastery = false;
  let pinnedSupplier = false;

  if (params.pinRoastery && params.roasteryDocId) {
    const safeRoasteryId = sanitizeId(params.roasteryDocId);
    try {
      await updateDoc(doc(db, 'roasteries', safeRoasteryId), {
        ownership: 'claimed',
        subscriptionStatus: 'exempt',
        isOfficialSponsor: true,
        updatedAt: serverTimestamp(),
      });
      await appendPlaceAuditLogInCloud({
        id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entityType: 'roastery',
        entityId: safeRoasteryId,
        entityName: safeRoasteryId,
        actorUid: params.adminUid,
        actorName: params.adminName,
        action: 'update',
        summary: 'تثبيت سجل محمصة طن بن (ownership=claimed, subscriptionStatus=exempt, isOfficialSponsor=true) دون تعديل ownerUid',
        changedFields: ['ownership', 'subscriptionStatus', 'isOfficialSponsor'],
      });
      pinnedRoastery = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `roasteries/${safeRoasteryId}`);
    }
  }

  if (params.pinSupplier && params.supplierDocId) {
    const safeSupplierId = sanitizeId(params.supplierDocId);
    try {
      await updateDoc(doc(db, 'suppliers', safeSupplierId), {
        ownership: 'claimed',
        subscriptionStatus: 'exempt',
        updatedAt: serverTimestamp(),
      });
      await appendPlaceAuditLogInCloud({
        id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entityType: 'supplier',
        entityId: safeSupplierId,
        entityName: safeSupplierId,
        actorUid: params.adminUid,
        actorName: params.adminName,
        action: 'update',
        summary: 'تثبيت سجل طن بن – توريد الجملة (ownership=claimed, subscriptionStatus=exempt) دون تعديل ownerUid',
        changedFields: ['ownership', 'subscriptionStatus'],
      });
      pinnedSupplier = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `suppliers/${safeSupplierId}`);
    }
  }

  return { pinnedRoastery, pinnedSupplier };
}

