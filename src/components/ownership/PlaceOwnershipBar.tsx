import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Flag,
  Image as ImageIcon,
  KeyRound,
  MessageSquare,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { compressImageFile } from '../../lib/imageUpload';
import {
  canManagePlace,
  canManagePlaceManagers,
  canShowPlaceClaimButton,
  getEffectivePlaceOwnership,
  getPlaceOwnerUid,
  getPlaceOwnershipVisitorLabel,
  isPlaceOwner,
  OwnablePlaceLike,
} from '../../lib/ownershipLogic';
import { ClaimApplicantRole, PlaceEntityType } from '../../types';

interface PlaceOwnershipBarProps {
  entityType: PlaceEntityType;
  place: OwnablePlaceLike;
  onOpenEdit?: () => void;
  editLabel?: string;
}

export const PlaceOwnershipBar: React.FC<PlaceOwnershipBarProps> = ({
  entityType,
  place,
  onOpenEdit,
  editLabel = 'تعديل بيانات المكان',
}) => {
  const {
    firebaseUser,
    currentMember,
    members,
    ownershipClaims,
    hasAdminPerm,
    setAuthModalOpen,
    submitOwnershipClaim,
    replyToOwnershipClaim,
    updatePlaceManagers,
    submitPlaceRemovalRequest,
  } = useApp();

  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [managersModalOpen, setManagersModalOpen] = useState(false);
  const [removalModalOpen, setRemovalModalOpen] = useState(false);

  // Claim form state
  const [applicantName, setApplicantName] = useState(currentMember?.fullName || '');
  const [applicantRole, setApplicantRole] = useState<ClaimApplicantRole>('مالك');
  const [phone, setPhone] = useState(currentMember?.phone || '');
  const [instagram, setInstagram] = useState('');
  const [note, setNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  // Info reply state
  const [replyText, setReplyText] = useState('');
  const [replyProofImage, setReplyProofImage] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // Managers modal state
  const [managerSearch, setManagerSearch] = useState('');
  const [savingManagers, setSavingManagers] = useState(false);

  // Removal request state
  const [removalReason, setRemovalReason] = useState('');
  const [submittingRemoval, setSubmittingRemoval] = useState(false);

  useModalBackHandler(claimModalOpen, () => setClaimModalOpen(false), `claim-${entityType}-${place.id}`);
  useModalBackHandler(replyModalOpen, () => setReplyModalOpen(false), `claim-reply-${place.id}`);
  useModalBackHandler(managersModalOpen, () => setManagersModalOpen(false), `managers-${place.id}`);
  useModalBackHandler(removalModalOpen, () => setRemovalModalOpen(false), `remove-${place.id}`);

  const adminPerm =
    entityType === 'cafe'
      ? 'manage_cafes'
      : entityType === 'supplier'
      ? 'manage_suppliers'
      : 'manage_roasteries';
  const isPlaceAdmin = hasAdminPerm(adminPerm);
  const uid = firebaseUser?.uid || null;

  const effectiveOwnership = getEffectivePlaceOwnership(place, ownershipClaims, entityType);
  const visitorBadge = getPlaceOwnershipVisitorLabel(place);
  const showClaimButton = canShowPlaceClaimButton(place, ownershipClaims, entityType, uid);
  const ownerUid = getPlaceOwnerUid(place);
  const userCanEdit = canManagePlace(place, uid, isPlaceAdmin);
  const userCanManageManagers = canManagePlaceManagers(place, uid, isPlaceAdmin);
  const userIsOwner = isPlaceOwner(place, uid);

  const myActiveClaim = useMemo(() => {
    if (!uid) return null;
    return (
      ownershipClaims.find(
        (c) =>
          c.entityType === entityType &&
          c.entityId === place.id &&
          c.applicantUid === uid &&
          (c.status === 'pending' || c.status === 'info_requested')
      ) || null
    );
  }, [ownershipClaims, entityType, place.id, uid]);

  const currentManagers = Array.isArray(place.managers) ? place.managers : [];

  const filteredMemberCandidates = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    return members
      .filter((m) => m.id !== ownerUid && !currentManagers.includes(m.id))
      .filter((m) => {
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberNumber.toLowerCase().includes(q) ||
          m.governorate.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [members, ownerUid, currentManagers, managerSearch]);

  const handleOpenClaim = () => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      return;
    }
    setApplicantName(currentMember?.fullName || firebaseUser.displayName || '');
    setPhone(currentMember?.phone || '');
    setInstagram('');
    setNote('');
    setProofImage('');
    setApplicantRole('مالك');
    setClaimModalOpen(true);
  };

  const handleProofUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (v: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1000, maxHeight: 1000, quality: 0.74 });
      setter(compressed);
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingClaim(true);
    const ok = await submitOwnershipClaim({
      entityType,
      entityId: place.id,
      entityName: place.name,
      applicantName,
      applicantRole,
      phone,
      instagram,
      note,
      proofImage,
    });
    setSubmittingClaim(false);
    if (ok) {
      setClaimModalOpen(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myActiveClaim) return;
    setSubmittingReply(true);
    const ok = await replyToOwnershipClaim(myActiveClaim.id, replyText, replyProofImage || undefined);
    setSubmittingReply(false);
    if (ok) {
      setReplyText('');
      setReplyProofImage('');
      setReplyModalOpen(false);
    }
  };

  const handleAddManager = async (memberUid: string) => {
    if (currentManagers.length >= 3) return;
    setSavingManagers(true);
    await updatePlaceManagers(entityType, place.id, [...currentManagers, memberUid]);
    setSavingManagers(false);
    setManagerSearch('');
  };

  const handleRemoveManager = async (memberUid: string) => {
    setSavingManagers(true);
    await updatePlaceManagers(
      entityType,
      place.id,
      currentManagers.filter((id) => id !== memberUid)
    );
    setSavingManagers(false);
  };

  const handleSubmitRemoval = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRemoval(true);
    const ok = await submitPlaceRemovalRequest(entityType, place.id, place.name, removalReason);
    setSubmittingRemoval(false);
    if (ok) {
      setRemovalReason('');
      setRemovalModalOpen(false);
    }
  };

  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
      {/* Visitor-facing status row (7.ب + 10) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {visitorBadge.claimed ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{visitorBadge.label}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-[#7A675C] text-xs font-medium">
              <Building2 className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
              <span>{visitorBadge.label}</span>
            </span>
          )}

          {effectiveOwnership === 'claim_pending' && !visitorBadge.claimed && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              <span>طلب استلام قيد المراجعة</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (!firebaseUser) {
              setAuthModalOpen(true);
              return;
            }
            setRemovalModalOpen(true);
          }}
          className="text-xs text-[#7A675C] hover:text-[#8E1B1B] inline-flex items-center gap-1 min-h-[36px] px-2 rounded-lg hover:bg-[#F6EDE0] transition-colors"
        >
          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>طلب إزالة المكان</span>
        </button>
      </div>

      {/* Info requested banner for the claimant */}
      {myActiveClaim && myActiveClaim.status === 'info_requested' && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
          <p className="text-xs font-semibold text-amber-900">
            طلبت الإدارة معلومات إضافية لطلب استلامك لهذا المكان:
          </p>
          {myActiveClaim.adminNote && (
            <p className="text-xs text-amber-800 leading-relaxed">{myActiveClaim.adminNote}</p>
          )}
          <button
            type="button"
            onClick={() => setReplyModalOpen(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] inline-flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>إرسال الرد والمعلومات المطلوبة</span>
          </button>
        </div>
      )}

      {/* Pending claim notice for the claimant */}
      {myActiveClaim && myActiveClaim.status === 'pending' && (
        <div className="p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] flex items-center gap-2 text-xs text-[#2A1A14]">
          <CheckCircle2 className="w-4 h-4 text-[#8E1B1B] shrink-0" />
          <span>تم إرسال طلبك لاستلام إدارة «{place.name}» وهو قيد المراجعة حالياً من الإدارة.</span>
        </div>
      )}

      {/* Actions row */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Claim button on unclaimed places ONLY */}
        {showClaimButton && !myActiveClaim && (
          <button
            type="button"
            onClick={handleOpenClaim}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] transition-colors inline-flex items-center gap-1.5"
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span>
              {entityType === 'cafe'
                ? 'هل أنت صاحب الكافيه؟ استلم الصفحة وأضف المعلومات'
                : 'هل هذا مكانك؟ استلم إدارته'}
            </span>
          </button>
        )}

        {/* Owner / Manager / Admin edit button (7.ز) */}
        {userCanEdit && onOpenEdit && (
          <button
            type="button"
            onClick={onOpenEdit}
            className="min-h-[44px] px-4 rounded-xl border border-[#8E1B1B] text-[#8E1B1B] text-xs font-semibold hover:bg-[#8E1B1B]/5 transition-colors inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-4 h-4" aria-hidden="true" />
            <span>{editLabel}</span>
          </button>
        )}

        {/* Managers button for Claimed Owner or Admin ONLY (7.و) */}
        {visitorBadge.claimed && userCanManageManagers && (
          <button
            type="button"
            onClick={() => setManagersModalOpen(true)}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-xs font-semibold hover:bg-[#F6EDE0] transition-colors inline-flex items-center gap-1.5"
          >
            <Users className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
            <span>إدارة المديرين ({currentManagers.length}/3)</span>
          </button>
        )}
      </div>

      {/* Role indicator for logged-in owner/manager */}
      {visitorBadge.claimed && (userIsOwner || (uid && currentManagers.includes(uid))) && (
        <p className="text-[11px] text-[#7A675C]">
          {userIsOwner
            ? 'أنت المالك الرسمي لهذه الصفحة — يمكنك تعديل البيانات وإدارة العروض والمديرين.'
            : 'أنت مدير مفوّض لهذه الصفحة — يمكنك تعديل البيانات ونشر العروض والرد على التجارب.'}
        </p>
      )}

      {/* Claim Modal (7.ج) */}
      {claimModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClaimModalOpen(false);
          }}
        >
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 space-y-4 safe-modal-panel">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                  استلام إدارة «{place.name}»
                </h3>
                <p className="text-xs text-[#7A675C]">
                  رقم الهاتف وصورة الإثبات تظهر لإدارة المجتمع فقط للتحقق من الملكية.
                </p>
                {entityType === 'cafe' ? (
                  <p className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-bold">
                    تسجيل الكافيه مجاني، وبدون اشتراك شهري
                  </p>
                ) : (
                  <p className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/50 text-[#6F4F0F] text-[11px] font-semibold">
                    استلام الصفحة مجاني، وتبدأ بعدها فترة 3 أشهر مجانية.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setClaimModalOpen(false)}
                aria-label="إغلاق"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitClaim} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">صفتك *</label>
                  <select
                    value={applicantRole}
                    onChange={(e) => setApplicantRole(e.target.value as ClaimApplicantRole)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    <option value="مالك">مالك</option>
                    <option value="مدير">مدير</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">رقم الهاتف (خاص بالإدارة) *</label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0770xxxxxxx"
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">حساب إنستغرام (اختياري)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@account"
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">ملاحظة للإدارة (اختياري)</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="أي تفاصيل تساعد في التحقق من ملكيتك أو إدارتك للمكان..."
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">
                  صورة إثبات اختيارية (واجهة المحل، إجازة، لقطة من حساب إنستغرام الرسمي)
                </label>
                <label className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs text-[#2A1A14] cursor-pointer hover:bg-[#F6EDE0]">
                  <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{uploadingProof ? 'جارٍ معالجة الصورة...' : proofImage ? 'تغيير صورة الإثبات' : 'رفع صورة إثبات (اختياري)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleProofUpload(e, setProofImage)}
                  />
                </label>
                {proofImage && (
                  <div className="mt-2 relative inline-block">
                    <img
                      src={proofImage}
                      alt="معاينة الإثبات"
                      className="h-24 rounded-xl border border-[#E6D8C6] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setProofImage('')}
                      className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-[#8E1B1B] text-white flex items-center justify-center"
                      aria-label="إزالة الصورة"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submittingClaim || uploadingProof}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
                >
                  {submittingClaim ? 'جارٍ الإرسال...' : 'إرسال طلب استلام الإدارة'}
                </button>
                <button
                  type="button"
                  onClick={() => setClaimModalOpen(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reply to Info Request Modal */}
      {replyModalOpen && myActiveClaim && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReplyModalOpen(false);
          }}
        >
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 space-y-4 safe-modal-panel">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                إرسال معلومات إضافية للإدارة
              </h3>
              <button
                type="button"
                onClick={() => setReplyModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {myActiveClaim.adminNote && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>طلب الإدارة:</strong> {myActiveClaim.adminNote}
              </div>
            )}
            <form onSubmit={handleSubmitReply} className="space-y-3">
              <textarea
                rows={3}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="اكتب ردك أو المعلومات الإضافية هنا..."
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
              />
              <label className="flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                <span>{replyProofImage ? 'تم إرفاق صورة إثبات جديدة' : 'إرفاق صورة إثبات إضافية (اختياري)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleProofUpload(e, setReplyProofImage)}
                />
              </label>
              <button
                type="submit"
                disabled={submittingReply}
                className="w-full min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
              >
                {submittingReply ? 'جارٍ الإرسال...' : 'إرسال للإدارة'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Managers Modal (7.و: Owner & Admin only, max 3 managers) */}
      {managersModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManagersModalOpen(false);
          }}
        >
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 space-y-4 safe-modal-panel">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                  إدارة مديري «{place.name}»
                </h3>
                <p className="text-xs text-[#7A675C]">
                  يمكنك إضافة حتى 3 مديرين لتعديل البيانات ونشر العروض والرد على التجارب.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagersModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#2A1A14]">
                المديرون الحاليون ({currentManagers.length}/3)
              </p>
              {currentManagers.length === 0 ? (
                <p className="text-xs text-[#7A675C] p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
                  لا يوجد مديرون مضافون حالياً.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {currentManagers.map((mUid) => {
                    const member = members.find((m) => m.id === mUid);
                    return (
                      <div
                        key={mUid}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6D8C6]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#2A1A14] truncate">
                            {member?.fullName || mUid}
                          </p>
                          {member?.memberNumber && (
                            <p className="text-[11px] text-[#7A675C]" dir="ltr">
                              {member.memberNumber}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={savingManagers}
                          onClick={() => void handleRemoveManager(mUid)}
                          className="min-h-[36px] px-2.5 rounded-lg text-xs text-[#8E1B1B] hover:bg-[#8E1B1B]/10 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {currentManagers.length < 3 && (
              <div className="space-y-2 pt-2 border-t border-[#E6D8C6]">
                <label className="block text-xs font-semibold text-[#2A1A14]">
                  إضافة مدير جديد (ابحث بالاسم أو رقم العضوية IQC)
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7A675C] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={managerSearch}
                    onChange={(e) => setManagerSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو IQC-000..."
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white pr-9 pl-3 text-sm"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {filteredMemberCandidates.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#E6D8C6]/70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#2A1A14] truncate">{m.fullName}</p>
                        <p className="text-[11px] text-[#7A675C]">
                          {m.memberNumber} · {m.governorate}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingManagers}
                        onClick={() => void handleAddManager(m.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] inline-flex items-center gap-1"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>إضافة</span>
                      </button>
                    </div>
                  ))}
                  {filteredMemberCandidates.length === 0 && (
                    <p className="text-xs text-[#7A675C] text-center py-3">
                      لم يتم العثور على أعضاء مطابقين.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Removal Request Modal (7.ط) */}
      {removalModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRemovalModalOpen(false);
          }}
        >
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 space-y-4 safe-modal-panel">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                طلب إزالة «{place.name}»
              </h3>
              <button
                type="button"
                onClick={() => setRemovalModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#7A675C] leading-relaxed">
              إذا كان المكان مغلقاً نهائياً أو مكرراً أو ترغب بإزالته من الدليل، اذكر السبب وسيصل البلاغ فوراً للوحة الإدارة.
            </p>
            <form onSubmit={handleSubmitRemoval} className="space-y-3">
              <textarea
                rows={3}
                required
                value={removalReason}
                onChange={(e) => setRemovalReason(e.target.value)}
                placeholder="مثال: المكان أغلق نهائياً / سجل مكرر / أنا صاحب المكان وأرغب بحذفه..."
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={submittingRemoval}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
                >
                  {submittingRemoval ? 'جارٍ الإرسال...' : 'إرسال طلب الإزالة'}
                </button>
                <button
                  type="button"
                  onClick={() => setRemovalModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
