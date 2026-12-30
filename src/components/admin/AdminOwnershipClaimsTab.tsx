import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isTonBonPreservedOwnership } from '../../lib/ownershipLogic';
import { OwnershipClaim, PlaceEntityType } from '../../types';

const ENTITY_LABEL: Record<PlaceEntityType, string> = {
  cafe: 'كافيه',
  supplier: 'مجهّز',
  roastery: 'محمصة',
};

export const AdminOwnershipClaimsTab: React.FC = () => {
  const {
    ownershipClaims,
    cafes,
    suppliers,
    roasteries,
    members,
    adminProfile,
    adminStaff,
    firebaseUser,
    hasAdminPerm,
    navigate,
    adminApproveOwnershipClaim,
    adminRejectOwnershipClaim,
    adminRequestInfoOwnershipClaim,
    adminRunOwnershipMigration,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'active' | 'approved' | 'rejected' | 'all'>('active');
  const [activeAction, setActiveAction] = useState<{
    claimId: string;
    mode: 'reject' | 'info';
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);

  const visibleClaims = useMemo(() => {
    return ownershipClaims
      .filter((c) => {
        if (c.entityType === 'cafe' && !hasAdminPerm('manage_cafes')) return false;
        if (c.entityType === 'supplier' && !hasAdminPerm('manage_suppliers')) return false;
        if (c.entityType === 'roastery' && !hasAdminPerm('manage_roasteries')) return false;
        return true;
      })
      .filter((c) => {
        if (statusFilter === 'active') return c.status === 'pending' || c.status === 'info_requested';
        if (statusFilter === 'approved') return c.status === 'approved';
        if (statusFilter === 'rejected') return c.status === 'rejected';
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [ownershipClaims, hasAdminPerm, statusFilter]);

  // Rule 7.ك + 7.ل migration preview count (Super Admin only)
  const migrationPreview = useMemo(() => {
    if (!adminProfile.isSuperAdmin) return null;
    const adminUids = new Set<string>();
    if (firebaseUser?.uid) adminUids.add(firebaseUser.uid);
    adminStaff.forEach((s) => s.uid && adminUids.add(s.uid));
    members.forEach((m) => m.isAdmin && adminUids.add(m.id));

    const needsUnclaim = (ownerUid: string | null | undefined, ownership?: string) => {
      if (ownership === 'unclaimed' && !ownerUid) return false;
      if (!ownerUid) return ownership !== 'unclaimed';
      return adminUids.has(ownerUid);
    };

    const cafesCount = cafes.filter((c) => needsUnclaim(c.ownerMemberId, c.ownership)).length;
    const suppliersCount = suppliers.filter((s) => {
      if (isTonBonPreservedOwnership('supplier', s)) return false;
      const unclaim = needsUnclaim(s.ownerMemberId, s.ownership);
      const resetTrial =
        (s.ownership === 'unclaimed' || !s.ownerMemberId) &&
        s.subscriptionStatus !== 'active' &&
        (s.subscriptionStatus !== 'unclaimed' || Boolean(s.trialEndsAt));
      return unclaim || resetTrial;
    }).length;
    const roasteriesCount = roasteries.filter((r) => {
      if (isTonBonPreservedOwnership('roastery', r)) return false;
      return needsUnclaim(r.ownerUid, r.ownership);
    }).length;

    return {
      cafesCount,
      suppliersCount,
      roasteriesCount,
      total: cafesCount + suppliersCount + roasteriesCount,
    };
  }, [adminProfile.isSuperAdmin, firebaseUser, adminStaff, members, cafes, suppliers, roasteries]);

  const getPlaceDetails = (claim: OwnershipClaim) => {
    if (claim.entityType === 'cafe') {
      const c = cafes.find((x) => x.id === claim.entityId);
      if (!c) return null;
      return {
        name: c.name,
        location: `${c.governorate}${c.neighborhood ? ` · ${c.neighborhood}` : ''}`,
        extra: [c.cafeType, c.instagram, c.publicPhone].filter(Boolean).join(' · '),
        currentOwnerUid: c.ownerMemberId || null,
        route: { name: 'cafes' as const, cafeId: c.id },
      };
    }
    if (claim.entityType === 'supplier') {
      const s = suppliers.find((x) => x.id === claim.entityId);
      if (!s) return null;
      return {
        name: s.name,
        location: `${s.governorate}${s.address ? ` · ${s.address}` : ''}`,
        extra: [s.category, s.contact].filter(Boolean).join(' · '),
        currentOwnerUid: s.ownerMemberId || null,
        route: { name: 'suppliers' as const, supplierId: s.id },
      };
    }
    const r = roasteries.find((x) => x.id === claim.entityId);
    if (!r) return null;
    return {
      name: r.name,
      location: `${r.city}${r.address ? ` · ${r.address}` : ''}`,
      extra: [r.instagram, r.phone].filter(Boolean).join(' · '),
      currentOwnerUid: r.ownerUid || null,
      route: { name: 'roasteries' as const, roasteryId: r.id },
    };
  };

  const handleApprove = async (claim: OwnershipClaim) => {
    setBusyId(claim.id);
    await adminApproveOwnershipClaim(claim.id);
    setBusyId(null);
  };

  const handleConfirmRejectOrInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAction) return;
    setBusyId(activeAction.claimId);
    const ok =
      activeAction.mode === 'reject'
        ? await adminRejectOwnershipClaim(activeAction.claimId, noteInput)
        : await adminRequestInfoOwnershipClaim(activeAction.claimId, noteInput);
    setBusyId(null);
    if (ok) {
      setActiveAction(null);
      setNoteInput('');
    }
  };

  const handleRunMigration = async () => {
    setMigrating(true);
    await adminRunOwnershipMigration();
    setMigrating(false);
  };

  return (
    <div className="space-y-4">
      {/* Rule 7.ك + 7.ل one-click idempotent migration banner for Super Admin */}
      {adminProfile.isSuperAdmin && migrationPreview && migrationPreview.total > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <h3 className="font-heading text-sm font-bold text-amber-950">
                ترحيل السجلات الإدارية السابقة إلى نظام الملكية الموحد (7.ك + 7.ل)
              </h3>
              <p className="text-xs text-amber-900 leading-relaxed">
                يوجد <strong>{migrationPreview.cafesCount}</strong> كافيه و{' '}
                <strong>{migrationPreview.suppliersCount}</strong> مجهّز و{' '}
                <strong>{migrationPreview.roasteriesCount}</strong> محمصة مضافة بحساب إدارة.
                تشغيل الترحيل سيجعلها «بلا مالك» مع الإبقاء على «محمصة طن بن» و«محمصة طن بن – توريد الجملة» على حسابهما الحالي، وتأجيل الـ 3 أشهر المجانية للمجهّزين غير المستلمين لحين استلام المالك.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={migrating}
            onClick={() => void handleRunMigration()}
            className="min-h-[42px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${migrating ? 'animate-spin' : ''}`} />
            <span>{migrating ? 'جارٍ تنفيذ الترحيل...' : 'تنفيذ الترحيل الآن (آمن وقابل لإعادة التشغيل)'}</span>
          </button>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#8E1B1B]" />
          <h2 className="font-heading text-base font-bold text-[#2A1A14]">طلبات استلام ملكية الأماكن</h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['active', 'قيد المراجعة'],
              ['approved', 'المقبولة'],
              ['rejected', 'المرفوضة'],
              ['all', 'الكل'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                statusFilter === id
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-white text-[#7A675C] border-[#E6D8C6] hover:bg-[#F6EDE0]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {visibleClaims.length === 0 ? (
        <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 text-center text-sm text-[#7A675C]">
          لا توجد طلبات ملكية في هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleClaims.map((claim) => {
            const place = getPlaceDetails(claim);
            const siblingCount = ownershipClaims.filter(
              (other) =>
                other.id !== claim.id &&
                other.entityType === claim.entityType &&
                other.entityId === claim.entityId &&
                (other.status === 'pending' || other.status === 'info_requested')
            ).length;
            const currentOwner = place?.currentOwnerUid
              ? members.find((m) => m.id === place.currentOwnerUid)
              : null;

            return (
              <div
                key={claim.id}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                {/* Status header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6D8C6]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#F6EDE0] text-[#8E1B1B] text-xs font-semibold">
                      {ENTITY_LABEL[claim.entityType]}
                    </span>
                    <span className="text-sm font-bold text-[#2A1A14]">{claim.entityName}</span>
                    {siblingCount > 0 && (claim.status === 'pending' || claim.status === 'info_requested') && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-semibold">
                        يوجد {siblingCount} طلب آخر لنفس المكان (سيُرفض تلقائياً عند القبول)
                      </span>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-semibold ${
                      claim.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700'
                        : claim.status === 'rejected'
                        ? 'bg-rose-50 text-rose-700'
                        : claim.status === 'info_requested'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-[#F6EDE0] text-[#2A1A14]'
                    }`}
                  >
                    {claim.status === 'approved'
                      ? 'تم القبول'
                      : claim.status === 'rejected'
                      ? 'مرفوض'
                      : claim.status === 'info_requested'
                      ? 'بانتظار معلومات إضافية'
                      : 'قيد المراجعة'}
                  </span>
                </div>

                {/* Side-by-side comparison: Applicant Claim vs Place Record (7.د) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Left: Claim details */}
                  <div className="p-3 rounded-xl bg-white border border-[#E6D8C6] space-y-1.5 text-xs">
                    <p className="font-semibold text-[#8E1B1B] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>بيانات مقدم الطلب</span>
                    </p>
                    <p className="text-[#2A1A14]">
                      <strong>الاسم:</strong> {claim.applicantName}{' '}
                      {claim.applicantMemberNumber && (
                        <span className="text-[#7A675C]" dir="ltr">
                          ({claim.applicantMemberNumber})
                        </span>
                      )}
                    </p>
                    <p className="text-[#2A1A14]">
                      <strong>الصفة:</strong> {claim.applicantRole}
                    </p>
                    <p className="text-[#2A1A14] flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      <strong dir="ltr">{claim.phone}</strong>
                      <span className="text-[10px] text-[#7A675C]">(للإدارة فقط)</span>
                    </p>
                    {claim.instagram && (
                      <p className="text-[#2A1A14]">
                        <strong>إنستغرام:</strong> <span dir="ltr">{claim.instagram}</span>
                      </p>
                    )}
                    {claim.note && (
                      <p className="text-[#7A675C] leading-relaxed">
                        <strong className="text-[#2A1A14]">ملاحظة:</strong> {claim.note}
                      </p>
                    )}
                    {claim.applicantReply && (
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <strong>رد المتقدم على طلب المعلومات:</strong> {claim.applicantReply}
                      </div>
                    )}
                    {claim.proofImage && (
                      <div className="pt-1 space-y-1">
                        <p className="text-[11px] font-medium text-[#7A675C] flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>صورة الإثبات المرفقة (للإدارة فقط):</span>
                        </p>
                        <img
                          src={claim.proofImage}
                          alt="إثبات الملكية"
                          className="max-h-44 rounded-xl border border-[#E6D8C6] object-contain bg-[#F6EDE0]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Right: Existing place record */}
                  <div className="p-3 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[#2A1A14] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>بيانات المكان المسجلة</span>
                      </p>
                      {place && (
                        <button
                          type="button"
                          onClick={() => navigate(place.route)}
                          className="text-[11px] font-semibold text-[#8E1B1B] hover:underline inline-flex items-center gap-1"
                        >
                          <span>فتح الصفحة</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {place ? (
                      <>
                        <p className="text-[#2A1A14]">
                          <strong>الاسم المسجل:</strong> {place.name}
                        </p>
                        <p className="text-[#2A1A14]">
                          <strong>الموقع:</strong> {place.location}
                        </p>
                        {place.extra && (
                          <p className="text-[#7A675C]">
                            <strong className="text-[#2A1A14]">تفاصيل:</strong> {place.extra}
                          </p>
                        )}
                        <p className="text-[#2A1A14]">
                          <strong>المالك الحالي:</strong>{' '}
                          {currentOwner
                            ? `${currentOwner.fullName} (${currentOwner.memberNumber})`
                            : place.currentOwnerUid
                            ? place.currentOwnerUid
                            : 'بلا مالك (أضافته الإدارة)'}
                        </p>
                      </>
                    ) : (
                      <p className="text-rose-700">السجل المرتبط غير موجود أو تم حذفه.</p>
                    )}
                    <p className="text-[11px] text-[#7A675C] flex items-center gap-1 pt-1">
                      <Clock className="w-3 h-3" />
                      <span>تاريخ الطلب: {claim.createdAt.slice(0, 16).replace('T', ' ')}</span>
                    </p>
                    {claim.adminNote && (
                      <p className="text-[11px] text-[#7A675C] pt-1">
                        <strong className="text-[#2A1A14]">ملاحظة الإدارة:</strong> {claim.adminNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action buttons for pending / info_requested */}
                {(claim.status === 'pending' || claim.status === 'info_requested') && place && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() => void handleApprove(claim)}
                        className="min-h-[42px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{busyId === claim.id ? 'جارٍ التسليم...' : 'قبول وتسليم الملكية'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() => {
                          setActiveAction({ claimId: claim.id, mode: 'info' });
                          setNoteInput('');
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 inline-flex items-center gap-1.5"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>طلب معلومات إضافية</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === claim.id}
                        onClick={() => {
                          setActiveAction({ claimId: claim.id, mode: 'reject' });
                          setNoteInput('');
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>رفض مع السبب</span>
                      </button>
                    </div>

                    {activeAction?.claimId === claim.id && (
                      <form
                        onSubmit={handleConfirmRejectOrInfo}
                        className="p-3 rounded-xl bg-white border border-[#E6D8C6] space-y-2"
                      >
                        <label className="block text-xs font-semibold text-[#2A1A14]">
                          {activeAction.mode === 'reject'
                            ? 'سبب رفض طلب الملكية (سيصل للعضو):'
                            : 'المعلومات الإضافية المطلوبة من المتقدم:'}
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder={
                            activeAction.mode === 'reject'
                              ? 'مثال: تعذّر التحقق من تطابق الرقم مع حساب المكان...'
                              : 'مثال: يرجى إرسال لقطة شاشة من لوحة حساب إنستغرام الرسمي للمكان...'
                          }
                          className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={busyId === claim.id}
                            className="min-h-[38px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold"
                          >
                            تأكيد الإرسال
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveAction(null)}
                            className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C]"
                          >
                            إلغاء
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
