import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Check,
  Coffee,
  Copy,
  Crown,
  Download,
  ImagePlus,
  MapPin,
  Phone,
  Pin,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, EXPERT_SPECIALTIES, IRAQI_GOVERNORATES, MEMBER_CATEGORIES } from '../../lib/constants';
import {
  ADMIN_PERMISSION_META,
  evaluateTonBonPinStatus,
  formatIQD,
  generateMembersCsv,
  generateMembersExcelTsv,
  getAllowedAdminTabs,
  getPlaceSubscriptionInfo,
  isSubscriptionExemptPlace,
  TONBON_ROASTERY_DOC_ID,
} from '../../lib/coffeeLogic';
import {
  formatBaghdadDateTime,
  formatRelativeBaghdadTime,
  getBaghdadDateIso,
} from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
import {
  LegacyImageCandidate,
  LegacyImageScanFailure,
  LegacyMigrationBatchProgress,
  migrateLegacyImagesBatch,
  scanLegacyBase64Images,
} from '../../lib/legacyImageMigration';
import {
  AdminPanelTab,
  Crop,
  ExpertSpecialty,
  IraqiGovernorate,
  MemberLevel,
  PlaceSubscriptionStatus,
  Roastery,
  Supplier,
} from '../../types';
import { isValidIraqCoords } from '../../config/mapConfig';
import { EmptyState } from '../ui/StateViews';
import { MapLocationPreview } from '../ui/IraqiCafesMap';
import { AdminContentManager } from '../admin/AdminContentManager';
import { AdminCsvImportModal } from '../admin/AdminCsvImportModal';
import { AdminOwnershipClaimsTab } from '../admin/AdminOwnershipClaimsTab';
import { AdminStaffManager } from '../admin/AdminStaffManager';
import { AdminUnifiedCreateModal } from '../admin/AdminUnifiedCreateModal';
import { CropForm } from '../admin/CropForm';

function addMonthsToDateIso(baseIso: string, months: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(baseIso)
    ? new Date(`${baseIso}T12:00:00+03:00`)
    : new Date();
  const next = new Date(base);
  next.setMonth(next.getMonth() + months);
  return getBaghdadDateIso(next);
}

const PlaceSubscriptionRow: React.FC<{
  entityType: 'supplier' | 'roastery';
  place: Supplier | Roastery;
  isSuperAdmin: boolean;
  onSave: (
    entityType: 'supplier' | 'roastery',
    id: string,
    patch: {
      subscriptionStatus: PlaceSubscriptionStatus;
      monthlyPlanIQD: number;
      subscriptionLabel?: string;
      subscriptionEndsAt?: string;
      trialEndsAt?: string;
    }
  ) => void;
}> = ({ entityType, place, isSuperAdmin, onSave }) => {
  const info = getPlaceSubscriptionInfo(entityType, place);
  const isExempt = isSubscriptionExemptPlace(entityType, place);
  const [status, setStatus] = useState<PlaceSubscriptionStatus>(
    isExempt ? 'exempt' : place.subscriptionStatus || info.status
  );
  const [priceIQD, setPriceIQD] = useState<string>(String(place.monthlyPlanIQD ?? 0));
  const [label, setLabel] = useState<string>(place.subscriptionLabel || 'شهرياً');
  const [endDate, setEndDate] = useState<string>(
    (status === 'trial' ? place.trialEndsAt : place.subscriptionEndsAt) ||
      place.subscriptionEndsAt ||
      place.trialEndsAt ||
      ''
  );

  const badgeClass =
    info.status === 'exempt'
      ? 'bg-[#FDF6E7] text-[#8E5B00] border-[#C49A3F]'
      : info.status === 'unclaimed'
      ? 'bg-[#F6EDE0] text-[#7A675C] border-[#E6D8C6]'
      : info.status === 'trial'
      ? 'bg-[#FFF5DC] text-[#8E5B00] border-[#C49A3F]/50'
      : info.status === 'active'
      ? 'bg-[#E6F4EA] text-[#1E6B3A] border-[#1E6B3A]/30'
      : 'bg-[#FBEAEA] text-[#8E1B1B] border-[#8E1B1B]/30';

  const subtitle =
    entityType === 'supplier'
      ? `${(place as Supplier).governorate} · ${(place as Supplier).category}`
      : `${(place as Roastery).city} · محمصة`;

  const applyQuickExtend = (months: number, nextStatus: PlaceSubscriptionStatus) => {
    const today = getBaghdadDateIso();
    const anchor = endDate && endDate > today ? endDate : today;
    setEndDate(addMonthsToDateIso(anchor, months));
    setStatus(nextStatus);
  };

  return (
    <div
      data-testid={`admin-place-sub-${entityType}-${place.id}`}
      className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#2A1A14]">
            <span className="px-2 py-0.5 rounded-md bg-white border border-[#E6D8C6] text-[10px] font-bold text-[#8E1B1B]">
              {entityType === 'roastery' ? 'محمصة' : 'مجهّز'}
            </span>
            <span>{place.name}</span>
          </div>
          <div className="text-xs text-[#7A675C] mt-0.5">{subtitle}</div>
        </div>
        <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${badgeClass}`}>
          {info.label}
          {info.expiryDate ? ` (${info.expiryDate})` : ''}
        </span>
      </div>

      {isExempt && !isSuperAdmin ? (
        <div className="p-2.5 rounded-lg bg-[#FFFDF9] border border-[#C49A3F]/50 text-xs text-[#6F4F0F] font-semibold">
          معفى من الاشتراك (التعديل مقتصر على الإدارة العليا فقط).
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#7A675C] mb-1">حالة الاشتراك</label>
              <select
                aria-label={`حالة اشتراك ${place.name}`}
                value={status}
                onChange={(e) => setStatus(e.target.value as PlaceSubscriptionStatus)}
                className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
              >
                <option value="unclaimed">بلا مالك (تبدأ عند الاستلام)</option>
                <option value="trial">تجربة مجانية (3 أشهر)</option>
                <option value="active">اشتراك مفعّل</option>
                <option value="expired">منتهي (إيقاف الإضافة فقط)</option>
                {isSuperAdmin && <option value="exempt">معفى من الاشتراك (الإدارة العليا)</option>}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#7A675C] mb-1">السعر (د.ع)</label>
              <input
                type="number"
                min={0}
                step={5000}
                aria-label={`سعر اشتراك ${place.name}`}
                value={priceIQD}
                onChange={(e) => setPriceIQD(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#7A675C] mb-1">فترة الاشتراك</label>
              <select
                aria-label={`فترة اشتراك ${place.name}`}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
              >
                <option value="شهرياً">شهرياً</option>
                <option value="كل 3 أشهر">كل 3 أشهر</option>
                <option value="نصف سنوي">نصف سنوي</option>
                <option value="سنوياً">سنوياً</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#7A675C] mb-1">تاريخ الانتهاء</label>
              <input
                type="date"
                aria-label={`تاريخ انتهاء اشتراك ${place.name}`}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyQuickExtend(1, 'active')}
                className="min-h-[32px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-[11px] font-semibold text-[#2A1A14] hover:border-[#C49A3F]"
              >
                + شهر
              </button>
              <button
                type="button"
                onClick={() => applyQuickExtend(3, 'active')}
                className="min-h-[32px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-[11px] font-semibold text-[#2A1A14] hover:border-[#C49A3F]"
              >
                + 3 أشهر
              </button>
              <button
                type="button"
                onClick={() => applyQuickExtend(12, 'active')}
                className="min-h-[32px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-[11px] font-semibold text-[#2A1A14] hover:border-[#C49A3F]"
              >
                + سنة
              </button>
              <span className="text-[11px] text-[#7A675C] ms-1">
                القيمة: <strong className="text-[#2A1A14] tabular-nums">{formatIQD(Number(priceIQD) || 0)}</strong> / {label}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onSave(entityType, place.id, {
                  subscriptionStatus: status,
                  monthlyPlanIQD: Math.max(0, Number(priceIQD) || 0),
                  subscriptionLabel: label,
                  ...(status === 'trial'
                    ? { trialEndsAt: endDate || place.trialEndsAt }
                    : { subscriptionEndsAt: endDate || place.subscriptionEndsAt }),
                })
              }
              className="min-h-[40px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold hover:bg-[#3d281f]"
            >
              حفظ الاشتراك
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const AdminScreen: React.FC = () => {
  const {
    authReady,
    dataLoading,
    hasLoadedData,
    isRefreshing,
    roleMode,
    isAdminUser,
    adminProfile,
    adminStaff,
    hasAdminPerm,
    firebaseUser,
    signInWithGoogle,
    members,
    roasteries,
    crops,
    marketListings,
    cafes,
    suppliers,
    consultations,
    premiumRequests,
    expertRequests,
    ownershipClaims,
    reports,
    blobStorageConfigured,
    blobStorageMessage,
    config,
    adminSetMarketStatus,
    adminSetRoasteryStatus,
    adminSetCafeStatus,
    adminResolveCafeLocationProposal,
    adminSetSupplierStatus,
    adminResolveSupplierLocationProposal,
    adminUpdatePlaceSubscription,
    adminPinTonBonRecords,
    adminSetConsultationStatus,
    adminApprovePremiumRequest,
    adminResolveReport,
    adminToggleHideCafeRating,
    adminToggleVerified,
    adminSetMemberExpert,
    adminResolveExpertRequest,
    adminSetPremiumExpiry,
    adminUpdateMemberPoints,
    adminDeleteMember,
    adminSetBaristaOfTheWeek,
    adminUpdatePaymentConfig,
    updateRoastery,
    addCrop,
    updateCrop,
    adminCreateEvent,
    adminCreateContest,
    adminCreateLesson,
    showToast,
    lang,
    t,
  } = useApp();

  const allowedTabs = useMemo(() => getAllowedAdminTabs(adminProfile), [adminProfile]);
  const [tab, setTab] = useState<AdminPanelTab>(() => allowedTabs[0] || 'requests');
  const [signingIn, setSigningIn] = useState(false);
  const [showUnifiedCreate, setShowUnifiedCreate] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [pinningTonBon, setPinningTonBon] = useState(false);
  const [selectedTonBonSupplierId, setSelectedTonBonSupplierId] = useState<string>('');
  // Rule ب.8: Super Admin resumable legacy base64 -> Vercel Blob migration state
  const [legacyScanning, setLegacyScanning] = useState(false);
  const [legacyMigrating, setLegacyMigrating] = useState(false);
  const [legacyCandidates, setLegacyCandidates] = useState<LegacyImageCandidate[] | null>(null);
  const [legacyScanFailures, setLegacyScanFailures] = useState<LegacyImageScanFailure[]>([]);
  const [legacyNextIndex, setLegacyNextIndex] = useState(0);
  const [legacyProgress, setLegacyProgress] = useState<LegacyMigrationBatchProgress | null>(null);
  const legacyStopRef = React.useRef(false);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(tab)) {
      setTab(allowedTabs[0]);
    }
  }, [allowedTabs, tab]);

  // Members filters & inline points/delete/expert state
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('الكل');
  const [govFilter, setGovFilter] = useState('الكل');
  const [subTypeFilter, setSubTypeFilter] = useState<'all' | 'roastery' | 'supplier'>('all');
  const [subStatusFilter, setSubStatusFilter] = useState<'all' | PlaceSubscriptionStatus>('all');
  const [pointsDraft, setPointsDraft] = useState<Record<string, string>>({});
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);
  const [editingExpertMemberId, setEditingExpertMemberId] = useState<string | null>(null);
  const [expertSpecsDraft, setExpertSpecsDraft] = useState<ExpertSpecialty[]>([]);
  const [expertRejectNotes, setExpertRejectNotes] = useState<Record<string, string>>({});

  // Rule 10ز: Resolve TonBon records strictly by document ID (never by name)
  const tonbonByDocId = useMemo(
    () => roasteries.find((r) => r.id === TONBON_ROASTERY_DOC_ID) || null,
    [roasteries]
  );

  // Auto-preselect TonBon supplier by matching ownerUid or existing exempt status (never by name)
  useEffect(() => {
    if (selectedTonBonSupplierId && suppliers.some((s) => s.id === selectedTonBonSupplierId)) return;
    const bySameOwner = tonbonByDocId?.ownerUid
      ? suppliers.filter((s) => s.ownerMemberId === tonbonByDocId.ownerUid)
      : [];
    if (bySameOwner.length === 1) {
      setSelectedTonBonSupplierId(bySameOwner[0].id);
      return;
    }
    const byExempt = suppliers.filter((s) => s.storedSubscriptionStatus === 'exempt');
    if (byExempt.length === 1) {
      setSelectedTonBonSupplierId(byExempt[0].id);
    }
  }, [suppliers, tonbonByDocId, selectedTonBonSupplierId]);

  const selectedTonBonSupplier = useMemo(
    () => (selectedTonBonSupplierId ? suppliers.find((s) => s.id === selectedTonBonSupplierId) || null : null),
    [suppliers, selectedTonBonSupplierId]
  );

  const tonBonPinStatus = useMemo(
    () => evaluateTonBonPinStatus(roasteries, suppliers, selectedTonBonSupplierId),
    [roasteries, suppliers, selectedTonBonSupplierId]
  );
  const canShowTonBonPinCard =
    adminProfile.isSuperAdmin &&
    authReady &&
    hasLoadedData &&
    !dataLoading &&
    !isRefreshing &&
    tonBonPinStatus.needsPin;

  // TonBon & Content state (strictly by doc ID or official sponsor flag)
  const tonbon =
    tonbonByDocId ||
    roasteries.find((r) => r.isOfficialSponsor) ||
    roasteries[0];
  const [tbAbout, setTbAbout] = useState(tonbon?.about || '');
  const [tbPhone, setTbPhone] = useState(tonbon?.phone || '');
  const [tbAddr, setTbAddr] = useState(tonbon?.address || '');
  const [tbSponsor, setTbSponsor] = useState(Boolean(tonbon?.isOfficialSponsor));
  const [tbLogoText, setTbLogoText] = useState(tonbon?.logoText || '');
  const [tbLogoImage, setTbLogoImage] = useState(tonbon?.logoImage || '');
  const [tbCoverImage, setTbCoverImage] = useState(tonbon?.coverImage || '');
  const [tbUploading, setTbUploading] = useState<'logo' | 'cover' | null>(null);

  useEffect(() => {
    if (!tonbon) return;
    setTbAbout(tonbon.about || '');
    setTbPhone(tonbon.phone || '');
    setTbAddr(tonbon.address || '');
    setTbSponsor(Boolean(tonbon.isOfficialSponsor));
    setTbLogoText(tonbon.logoText || '');
    setTbLogoImage(tonbon.logoImage || '');
    setTbCoverImage(tonbon.coverImage || '');
  }, [tonbon?.id]);

  // Payment Account config (Premium stays hidden until enabled with a real account)
  const [payEnabled, setPayEnabled] = useState(Boolean(config.paymentEnabled));
  const [payAccountLabel, setPayAccountLabel] = useState(config.paymentAccountLabel || '');

  // Barista of the week
  const [botwId, setBotwId] = useState(config.baristaOfTheWeekId);
  const [botwNote, setBotwNote] = useState(config.baristaOfTheWeekNote);

  // Create Event / Contest / Lesson
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(getBaghdadDateIso(new Date(Date.now() + 7 * 86400000)));
  const [evGov, setEvGov] = useState<IraqiGovernorate>('البصرة');
  const [ctTitle, setCtTitle] = useState('');
  const [ctPrize, setCtPrize] = useState('500,000 د.ع + محاصيل طن بن');
  const [lesTitle, setLesTitle] = useState('');
  const [lesLevel, setLesLevel] = useState<MemberLevel>('متمرس');

  const filteredMembers = useMemo(
    () =>
      members.filter((m) => {
        if (catFilter !== 'الكل' && m.category !== catFilter) return false;
        if (govFilter !== 'الكل' && m.governorate !== govFilter) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberNumber.toLowerCase().includes(q) ||
          m.phone.includes(q) ||
          m.workplace.toLowerCase().includes(q)
        );
      }),
    [members, catFilter, govFilter, search]
  );

  const canCafes = hasAdminPerm('manage_cafes');
  const canMarket = hasAdminPerm('manage_market');
  const canSuppliers = hasAdminPerm('manage_suppliers');
  const canRoasteries = hasAdminPerm('manage_roasteries');
  const canContent = hasAdminPerm('manage_content');
  const canMembers = hasAdminPerm('manage_members');
  const canConsultReports = hasAdminPerm('manage_consultations_reports');

  const pendingMarket = marketListings.filter((u) => u.status === 'pending');
  const pendingCafes = cafes.filter((c) => c.status === 'pending');
  const pendingRoasteries = roasteries.filter((r) => r.status === 'pending');
  const pendingSuppliers = suppliers.filter((s) => s.status === 'pending');
  const cafeLocationProposals = cafes.filter((c) => isValidIraqCoords(c.proposedLat, c.proposedLng));
  const supplierLocationProposals = suppliers.filter((s) => isValidIraqCoords(s.proposedLat, s.proposedLng));
  const approvedSuppliers = suppliers.filter((s) => s.status === 'approved');
  const approvedRoasteries = roasteries.filter((r) => r.status === 'approved');
  const unifiedSubItems = useMemo(() => {
    const list: Array<{ entityType: 'supplier' | 'roastery'; place: Supplier | Roastery }> = [];
    if (canRoasteries) {
      approvedRoasteries.forEach((r) => list.push({ entityType: 'roastery', place: r }));
    }
    if (canSuppliers) {
      approvedSuppliers.forEach((s) => list.push({ entityType: 'supplier', place: s }));
    }
    return list.filter(({ entityType, place }) => {
      if (subTypeFilter !== 'all' && entityType !== subTypeFilter) return false;
      if (subStatusFilter !== 'all' && getPlaceSubscriptionInfo(entityType, place).status !== subStatusFilter) {
        return false;
      }
      return true;
    });
  }, [canRoasteries, canSuppliers, approvedRoasteries, approvedSuppliers, subTypeFilter, subStatusFilter]);
  const pendingPremium = premiumRequests.filter((p) => p.status === 'pending');
  const pendingExpertRequests = expertRequests.filter((r) => r.status === 'pending');
  const pendingConsults = consultations.filter((c) => c.status === 'pending');
  const pendingReports = reports.filter((r) => r.status === 'pending');
  const pendingClaimsCount = ownershipClaims.filter(
    (c) => c.status === 'pending' || c.status === 'info_requested'
  ).length;
  const canImportPlacesCsv = canCafes || canSuppliers || canRoasteries;

  const totalPending =
    (adminProfile.isSuperAdmin ? pendingExpertRequests.length : 0) +
    (canCafes ? pendingCafes.length + cafeLocationProposals.length : 0) +
    (canSuppliers ? pendingSuppliers.length + supplierLocationProposals.length : 0) +
    (canMarket ? pendingMarket.length : 0) +
    (canRoasteries ? pendingRoasteries.length : 0) +
    (canConsultReports ? pendingPremium.length + pendingConsults.length + pendingReports.length : 0);

  if (roleMode !== 'admin' || !isAdminUser) {
    return (
      <div
        data-testid="admin-access-denied"
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-7 text-center space-y-4"
      >
        <ShieldCheck className="w-10 h-10 mx-auto text-[#8E1B1B]" />
        <h2 className="font-heading text-lg font-bold text-[#2A1A14]">
          لوحة الإدارة مخصصة للمشرفين المعتمدين فقط
        </h2>
        <p className="text-sm text-[#7A675C] max-w-md mx-auto leading-relaxed">
          {firebaseUser
            ? 'حسابك الحالي لا يملك صلاحية الإدارة (Firebase Admin Claim). إذا كنت مشرفاً، يرجى التواصل مع مالك المنصة لتفعيل الصلاحية.'
            : 'يرجى تسجيل الدخول بحساب Google المعتمد للإدارة للوصول إلى لوحة التحكم والموافقات.'}
        </p>
        {!firebaseUser && (
          <button
            type="button"
            disabled={signingIn}
            onClick={async () => {
              setSigningIn(true);
              try {
                await signInWithGoogle();
              } finally {
                setSigningIn(false);
              }
            }}
            className="min-h-[48px] px-6 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
          >
            {signingIn ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول بحساب Google'}
          </button>
        )}
      </div>
    );
  }

  const handleCopyExcel = async () => {
    const tsv = generateMembersExcelTsv(filteredMembers);
    try {
      await navigator.clipboard.writeText(tsv);
      showToast(`تم نسخ ${filteredMembers.length} عضواً بتنسيق جاهز للصق في Excel`);
    } catch {
      showToast('تعذر النسخ التلقائي — استخدم زر تصدير CSV');
    }
  };

  const handleExportCsv = () => {
    const csv = generateMembersCsv(filteredMembers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iqc-members-${getBaghdadDateIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`تم تصدير ملف CSV لـ ${filteredMembers.length} عضواً`);
  };

  const tabLabels: Record<AdminPanelTab, string> = {
    requests: `الطلبات (${totalPending})`,
    claims: `طلبات الملكية (${pendingClaimsCount})`,
    manage: 'تعديل وحذف المحتوى',
    members: `الأعضاء (${members.length})`,
    tonbon: 'طن بن والمحتوى',
    staff: `المشرفون (${adminStaff.length})`,
  };

  return (
    <div className="space-y-4">
      {/* Role & Permissions Strip + Unified Create & CSV Import */}
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          {adminProfile.isSuperAdmin ? (
            <Crown className="w-4 h-4 text-[#C49A3F] shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#8E1B1B] shrink-0" />
          )}
          <div>
            <div className="text-xs font-bold text-[#2A1A14]">
              {adminProfile.isSuperAdmin ? 'الإدارة العليا — صلاحيات كاملة' : 'مشرف بصلاحيات محددة'}
            </div>
            {firebaseUser?.email && (
              <span className="text-[11px] font-mono text-[#7A675C]" dir="ltr">
                {firebaseUser.email}
              </span>
            )}
            {!adminProfile.isSuperAdmin && (
              <div className="flex flex-wrap gap-1 mt-1">
                {adminProfile.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="px-2 py-0.5 rounded-md bg-[#F6EDE0] border border-[#E6D8C6] text-[10px] font-semibold text-[#2A1A14]"
                  >
                    {ADMIN_PERMISSION_META[perm]?.label || perm}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="admin-unified-create-btn"
            onClick={() => setShowUnifiedCreate(true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة</span>
          </button>
          {canImportPlacesCsv && (
            <button
              type="button"
              data-testid="admin-csv-import-btn"
              onClick={() => setShowCsvImport(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#efe1cc] inline-flex items-center gap-1.5"
            >
              <Upload className="w-4 h-4 text-[#8E1B1B]" />
              <span>استيراد CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Rule ب.10: Admin alert when Vercel Blob BLOB_STORE_ID is not linked */}
      {!blobStorageConfigured && (
        <div
          role="alert"
          data-testid="admin-blob-unconfigured-alert"
          className="rounded-2xl border border-[#8E1B1B]/35 bg-[#FBEAEA] p-4 space-y-1.5 text-xs text-[#2A1A14]"
        >
          <div className="flex items-center gap-2 font-bold text-[#8E1B1B]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{blobStorageMessage || 'مخزن الصور غير مربوط'}</span>
          </div>
          <p className="text-[#5A463B] leading-relaxed">
            يرجى ربط مخزن Vercel Blob (<code className="px-1 bg-white rounded border border-[#E6D8C6]" dir="ltr">BLOB_STORE_ID</code>) في إعدادات المشروع على Vercel لتفعيل رفع الصور الجديدة ونقل الصور القديمة.
          </p>
        </div>
      )}

      {/* Rule ب.8: Super Admin resumable batch tool to migrate legacy Firestore base64 images to Vercel Blob */}
      {adminProfile.isSuperAdmin && (
        <div
          data-testid="admin-legacy-image-migration-card"
          className="rounded-2xl border border-[#E6D8C6] bg-[#FFFDF9] p-4 space-y-3 text-xs text-[#2A1A14]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="font-bold text-[#2A1A14] flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
                <span>نقل الصور القديمة إلى مخزن الصور (Vercel Blob)</span>
              </div>
              <p className="text-[11px] text-[#7A675C]">
                ينقل صور الـ base64 القديمة في السجلات العامة فقط على دفعات (5 صور في كل دفعة) ويتحقق من فتح الرابط الجديد قبل استبدال القديم. لا يمس صور إثباتات الملكية الخاصة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={legacyScanning || legacyMigrating}
                onClick={async () => {
                  setLegacyScanning(true);
                  setLegacyScanFailures([]);
                  try {
                    const { candidates: found, failedCollections } = await scanLegacyBase64Images();
                    setLegacyCandidates(found);
                    setLegacyScanFailures(failedCollections);
                    setLegacyNextIndex(0);
                    setLegacyProgress({
                      totalFound: found.length,
                      processed: 0,
                      migrated: 0,
                      failed: 0,
                      skipped: 0,
                      errors: [],
                    });
                    if (failedCollections.length > 0) {
                      const summary = failedCollections
                        .map((f) => `${f.collection}: ${f.message}`)
                        .join(' | ');
                      showToast(
                        `تعذّر فحص ${failedCollections.length} مجموعة (${summary})${
                          found.length > 0 ? ` — تم العثور على ${found.length} صورة في باقي المجموعات.` : ''
                        }`,
                        'error'
                      );
                    } else {
                      showToast(
                        found.length === 0
                          ? 'لا توجد صور قديمة (base64) بحاجة للنقل.'
                          : `تم العثور على ${found.length} صورة قديمة جاهزة للنقل.`
                      );
                    }
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    showToast(`تعذّر فحص الصور القديمة: ${msg}`, 'error');
                  } finally {
                    setLegacyScanning(false);
                  }
                }}
                className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-[#2A1A14] font-bold hover:bg-[#efe1cc] disabled:opacity-50"
              >
                {legacyScanning ? 'جاري الفحص...' : 'فحص الصور القديمة'}
              </button>

              {legacyCandidates && legacyCandidates.length > 0 && legacyNextIndex < legacyCandidates.length && (
                <button
                  type="button"
                  disabled={legacyMigrating || !blobStorageConfigured}
                  onClick={async () => {
                    if (!legacyCandidates) return;
                    legacyStopRef.current = false;
                    setLegacyMigrating(true);
                    try {
                      const result = await migrateLegacyImagesBatch(legacyCandidates, {
                        startIndex: legacyNextIndex,
                        batchSize: 5,
                        shouldStop: () => legacyStopRef.current,
                        initialProgress: legacyProgress || undefined,
                        onProgress: (p, nextIdx) => {
                          setLegacyProgress(p);
                          setLegacyNextIndex(nextIdx);
                        },
                      });
                      setLegacyProgress(result.progress);
                      setLegacyNextIndex(result.nextIndex);
                      showToast(
                        result.done
                          ? `اكتمل نقل الصور القديمة (${result.progress.migrated} نجحت، ${result.progress.failed} فشلت).`
                          : `اكتملت الدفعة (${result.nextIndex} من ${legacyCandidates.length}) — اضغط متابعة للدفعة التالية.`
                      );
                    } finally {
                      setLegacyMigrating(false);
                    }
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#8E1B1B] text-white font-bold hover:bg-[#6F1414] disabled:opacity-50"
                >
                  {legacyMigrating
                    ? 'جاري النقل...'
                    : legacyNextIndex > 0
                    ? 'متابعة نقل الصور القديمة'
                    : 'نقل الصور القديمة'}
                </button>
              )}

              {legacyMigrating && (
                <button
                  type="button"
                  onClick={() => {
                    legacyStopRef.current = true;
                  }}
                  className="min-h-[38px] px-3 rounded-xl border border-[#8E1B1B]/30 bg-white text-[#8E1B1B] font-bold"
                >
                  إيقاف مؤقت
                </button>
              )}
            </div>
          </div>

          {legacyProgress && (
            <div className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                <span>
                  المكتشفة: <strong className="tabular-nums">{legacyProgress.totalFound}</strong> ·
                  المعالَجة: <strong className="tabular-nums">{legacyProgress.processed}</strong> ·
                  نجحت: <strong className="text-[#1E6B3A] tabular-nums">{legacyProgress.migrated}</strong> ·
                  فشلت: <strong className="text-[#8E1B1B] tabular-nums">{legacyProgress.failed}</strong>
                </span>
                {legacyProgress.totalFound > 0 && (
                  <span className="tabular-nums text-[#7A675C]">
                    {Math.round((legacyProgress.processed / legacyProgress.totalFound) * 100)}%
                  </span>
                )}
              </div>
              {legacyProgress.errors.length > 0 && (
                <div className="space-y-1 text-[11px] text-[#8E1B1B] max-h-28 overflow-y-auto">
                  {legacyProgress.errors.slice(-5).map((e, i) => (
                    <div key={`${e.key}-${i}`} className="truncate">
                      {e.key}: {e.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {legacyScanFailures.length > 0 && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FDF2F2] border border-[#8E1B1B]/30 space-y-1.5 text-[11px] text-[#8E1B1B]"
            >
              <div className="font-bold">
                مجموعات تعذّر فحصها ({legacyScanFailures.length}) — تم إكمال فحص باقي المجموعات:
              </div>
              <ul className="space-y-1 list-disc list-inside">
                {legacyScanFailures.map((f) => (
                  <li key={f.collection} className="break-words">
                    <code className="font-mono font-bold bg-white/80 px-1 rounded" dir="ltr">
                      {f.collection}
                    </code>
                    : <span>{f.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Rule 10ز: Super Admin only "تثبيت سجلي طن بن" button (visible ONLY after data finishes loading & stored fields are missing) */}
      {canShowTonBonPinCard && (
        <div
          data-testid="admin-pin-tonbon-card"
          className="rounded-2xl border border-[#C49A3F] bg-[#FDF6E7] p-4 space-y-3 text-xs text-[#2A1A14]"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#8E1B1B]">
                <Pin className="w-4 h-4 shrink-0" />
                <span>تثبيت سجلي طن بن في قاعدة البيانات</span>
              </div>
              <p className="text-[#5A463B] leading-relaxed">
                بعض القيم المخزّنة ناقصة على سجلي طن بن. سيقوم هذا الإجراء بكتابة{' '}
                <code className="px-1 bg-white rounded border border-[#E6D8C6]" dir="ltr">ownership=&quot;claimed&quot;</code>{' '}
                و{' '}
                <code className="px-1 bg-white rounded border border-[#E6D8C6]" dir="ltr">subscriptionStatus=&quot;exempt&quot;</code>{' '}
                للسجلين، و{' '}
                <code className="px-1 bg-white rounded border border-[#E6D8C6]" dir="ltr">isOfficialSponsor=true</code>{' '}
                للمحمصة <strong>دون تعديل ownerUid</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] space-y-1">
              <div className="font-bold text-[#2A1A14]">1. سجل المحمصة (بمعرّف المستند)</div>
              <div className="font-mono text-[11px] text-[#7A675C]" dir="ltr">
                {TONBON_ROASTERY_DOC_ID}
              </div>
              {tonbonByDocId ? (
                tonBonPinStatus.roasteryMissingFields.length > 0 ? (
                  <div className="text-[11px] text-[#8E1B1B] font-semibold">
                    ناقص: {tonBonPinStatus.roasteryMissingFields.join('، ')}
                  </div>
                ) : (
                  <div className="text-[11px] text-[#1E6B3A] font-semibold">مثبّت بالكامل</div>
                )
              ) : (
                <div className="text-[11px] text-[#8E1B1B]">المستند غير محمّل حالياً</div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] space-y-1.5">
              <div className="font-bold text-[#2A1A14]">2. سجل المجهّز (حدد معرّف المستند)</div>
              <select
                aria-label="اختر سجل مجهّز طن بن بمعرّف المستند"
                value={selectedTonBonSupplierId}
                onChange={(e) => setSelectedTonBonSupplierId(e.target.value)}
                className="w-full min-h-[36px] rounded-lg border border-[#E6D8C6] bg-[#FFFDF9] px-2 text-[11px]"
              >
                <option value="">— اختر مستند المجهّز (اختياري إن لم يوجد) —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>
              {selectedTonBonSupplier && (
                tonBonPinStatus.supplierMissingFields.length > 0 ? (
                  <div className="text-[11px] text-[#8E1B1B] font-semibold">
                    ناقص: {tonBonPinStatus.supplierMissingFields.join('، ')}
                  </div>
                ) : (
                  <div className="text-[11px] text-[#1E6B3A] font-semibold">مثبّت بالكامل</div>
                )
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={pinningTonBon}
            onClick={async () => {
              setPinningTonBon(true);
              try {
                await adminPinTonBonRecords(selectedTonBonSupplierId || null);
              } finally {
                setPinningTonBon(false);
              }
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Pin className="w-4 h-4" />
            <span>{pinningTonBon ? 'جارٍ التثبيت...' : 'تثبيت سجلي طن بن'}</span>
          </button>
        </div>
      )}

      {/* Unified +Add Modal (All 12 sections) & CSV Import Modal */}
      {showUnifiedCreate && <AdminUnifiedCreateModal onClose={() => setShowUnifiedCreate(false)} />}
      {showCsvImport && <AdminCsvImportModal onClose={() => setShowCsvImport(false)} />}

      {/* Dynamic Permission-Scoped Admin Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#E6D8C6]/60 rounded-2xl">
        {allowedTabs.map((tKey) => (
          <button
            key={tKey}
            type="button"
            onClick={() => setTab(tKey)}
            className={`flex-1 min-w-[110px] min-h-[42px] px-3 rounded-xl text-xs font-bold transition-colors ${
              tab === tKey ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C] hover:text-[#2A1A14]'
            }`}
          >
            {tabLabels[tKey]}
          </button>
        ))}
      </div>

      {/* TAB: OWNERSHIP CLAIMS (طلبات الملكية) */}
      {tab === 'claims' && <AdminOwnershipClaimsTab />}

      {/* TAB: MANAGE & EDIT/DELETE EXISTING CONTENT */}
      {tab === 'manage' && <AdminContentManager />}

      {/* TAB: STAFF & PERMISSIONS (SUPER ADMIN ONLY) */}
      {tab === 'staff' && adminProfile.isSuperAdmin && <AdminStaffManager />}

      {/* TAB 1: MEMBERS TABLE + EXCEL COPY & CSV EXPORT */}
      {tab === 'members' && canMembers && (
        <section className="space-y-3">
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <input
              aria-label="بحث في جدول الأعضاء"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم، رقم العضوية، الهاتف، أو مكان العمل..."
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="تصفية الفئة"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
              >
                <option value="الكل">كل الفئات</option>
                {MEMBER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="تصفية المحافظة"
                value={govFilter}
                onChange={(e) => setGovFilter(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
              >
                <option value="الكل">كل المحافظات</option>
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyExcel}
                className="min-h-[44px] rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4 text-[#8E1B1B]" />
                <span>نسخ لإكسل (Excel)</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {/* Responsive Members List (Zero Clipping on 390px and 720px) */}
          {filteredMembers.length === 0 ? (
            <EmptyState
              title="لا يوجد أعضاء مطابقون"
              description="سيظهر الأعضاء المسجلون عبر Firebase هنا فور إتمام التسجيل."
            />
          ) : (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
            {/* Compact Desktop Table */}
            <div className="hidden sm:block">
              <table className="w-full text-xs text-start table-fixed">
                <thead className="bg-[#F6EDE0] text-[#2A1A14] border-b border-[#E6D8C6]">
                  <tr>
                    <th className="p-2.5 text-start w-[31%]">العضو والرقم</th>
                    <th className="p-2.5 text-start w-[21%]">الفئة والمحافظة</th>
                    <th className="p-2.5 text-start w-[22%]">الهاتف والموافقة</th>
                    <th className="p-2.5 text-start w-[26%]">توثيق / عضوية مميزة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6D8C6]/70">
                  {filteredMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F6EDE0]/40 align-top">
                      <td className="p-2.5">
                        <div className="font-mono text-[11px] font-semibold text-[#8E1B1B]">{m.memberNumber}</div>
                        <div className="font-bold text-[#2A1A14] truncate flex items-center gap-1">
                          <span className="truncate">{m.fullName}</span>
                          {m.isExpert && (
                            <span className="px-1.5 py-0.5 rounded bg-[#C49A3F]/25 text-[#6F4F0F] text-[9px] font-bold shrink-0">
                              خبير معتمد
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7A675C] truncate">{m.workplace || '-'}</div>
                        {m.isExpert && m.expertSpecialties && m.expertSpecialties.length > 0 && (
                          <div className="text-[10px] text-[#8E1B1B] mt-0.5">
                            {m.expertSpecialties.join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="p-2.5">
                        <div className="font-medium text-[#2A1A14] leading-snug">{m.category}</div>
                        <div className="text-[11px] text-[#7A675C] mt-0.5">{m.governorate}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-mono text-[11px] tabular-nums text-[#2A1A14]" dir="ltr">
                          {m.phone}
                        </div>
                        <div className="text-[11px] text-[#2F6F4E] mt-0.5">
                          {m.consentTonBonContact ? 'موافق على التواصل ✓' : 'غير موافق'}
                        </div>
                      </td>
                      <td className="p-2.5">
                        <div className="flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => adminToggleVerified(m.id)}
                            className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center justify-center gap-1 ${
                              m.verified
                                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                : 'bg-white text-[#7A675C] border-[#E6D8C6]'
                            }`}
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>{m.verified ? 'موثّق' : 'توثيق'}</span>
                          </button>
                          {adminProfile.isSuperAdmin && (
                            <div className="space-y-1">
                              {editingExpertMemberId === m.id ? (
                                <div className="p-2 rounded-lg bg-[#FDF6E7] border border-[#C49A3F] space-y-1.5">
                                  <div className="text-[10px] font-bold text-[#6F4F0F]">تخصصات الخبير:</div>
                                  <div className="flex flex-wrap gap-1">
                                    {EXPERT_SPECIALTIES.map((spec) => {
                                      const on = expertSpecsDraft.includes(spec);
                                      return (
                                        <button
                                          key={spec}
                                          type="button"
                                          onClick={() =>
                                            setExpertSpecsDraft((prev) =>
                                              prev.includes(spec)
                                                ? prev.filter((s) => s !== spec)
                                                : [...prev, spec]
                                            )
                                          }
                                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                            on
                                              ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                              : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                                          }`}
                                        >
                                          {spec}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div className="flex gap-1">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await adminSetMemberExpert(m.id, true, expertSpecsDraft);
                                        setEditingExpertMemberId(null);
                                      }}
                                      className="flex-1 py-1 rounded bg-[#8E1B1B] text-white text-[10px] font-bold"
                                    >
                                      حفظ كخبير
                                    </button>
                                    {m.isExpert && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await adminSetMemberExpert(m.id, false, []);
                                          setEditingExpertMemberId(null);
                                        }}
                                        className="px-2 py-1 rounded border border-[#8E1B1B]/40 bg-white text-[#8E1B1B] text-[10px] font-bold"
                                      >
                                        إلغاء الخبير
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingExpertMemberId(null)}
                                      className="px-1.5 py-1 rounded border border-[#E6D8C6] bg-white text-[10px] text-[#7A675C]"
                                    >
                                      ×
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExpertMemberId(m.id);
                                    setExpertSpecsDraft(m.expertSpecialties || []);
                                  }}
                                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center justify-center gap-1 ${
                                    m.isExpert
                                      ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                                      : 'bg-white text-[#6F4F0F] border-[#C49A3F]/60'
                                  }`}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>{m.isExpert ? 'تعديل / إلغاء الخبير' : 'تعيين خبير'}</span>
                                </button>
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              aria-label={`نقاط ${m.fullName}`}
                              value={pointsDraft[m.id] ?? String(m.points)}
                              onChange={(e) => setPointsDraft((prev) => ({ ...prev, [m.id]: e.target.value }))}
                              className="w-full border border-[#E6D8C6] rounded-lg px-2 py-1 text-[11px] bg-white tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => adminUpdateMemberPoints(m.id, Number(pointsDraft[m.id] ?? m.points) || 0)}
                              className="px-2 py-1 rounded-lg bg-[#2A1A14] text-white text-[10px] font-bold shrink-0"
                            >
                              حفظ النقاط
                            </button>
                          </div>
                          <input
                            type="date"
                            aria-label={`تاريخ انتهاء عضوية ${m.fullName} المميزة`}
                            value={m.premiumUntil || ''}
                            onChange={(e) => adminSetPremiumExpiry(m.id, e.target.value)}
                            className="w-full border border-[#E6D8C6] rounded-lg px-2 py-1 text-[11px] bg-white tabular-nums"
                          />
                          {adminProfile.isSuperAdmin && firebaseUser?.uid !== m.id && (
                            confirmDeleteMemberId === m.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminDeleteMember(m.id);
                                    setConfirmDeleteMemberId(null);
                                  }}
                                  className="flex-1 py-1 rounded-lg bg-[#8E1B1B] text-white text-[10px] font-bold"
                                >
                                  تأكيد الحذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMemberId(null)}
                                  className="px-2 py-1 rounded-lg border border-[#E6D8C6] bg-white text-[10px] text-[#7A675C]"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`حذف العضو ${m.fullName}`}
                                onClick={() => setConfirmDeleteMemberId(m.id)}
                                className="w-full py-1 rounded-lg border border-[#E6D8C6] bg-white text-[#8E1B1B] hover:bg-[#FBEAEA] text-[10px] font-semibold inline-flex items-center justify-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>حذف العضو</span>
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Rows */}
            <div className="sm:hidden divide-y divide-[#E6D8C6]/70">
              {filteredMembers.map((m) => (
                <div key={m.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-[11px] font-semibold text-[#8E1B1B]">{m.memberNumber}</div>
                      <div className="font-bold text-sm text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                        <span>{m.fullName}</span>
                        {m.isExpert && (
                          <span className="px-1.5 py-0.5 rounded bg-[#C49A3F]/25 text-[#6F4F0F] text-[10px] font-bold">
                            خبير معتمد
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7A675C]">{m.category} · {m.governorate}</div>
                      {m.isExpert && m.expertSpecialties && m.expertSpecialties.length > 0 && (
                        <div className="text-[11px] text-[#8E1B1B] mt-0.5">
                          {m.expertSpecialties.join(' · ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => adminToggleVerified(m.id)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 ${
                        m.verified
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-white text-[#7A675C] border-[#E6D8C6]'
                      }`}
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>{m.verified ? 'موثّق' : 'توثيق'}</span>
                    </button>
                  </div>
                  {adminProfile.isSuperAdmin && (
                    <div className="space-y-2">
                      {editingExpertMemberId === m.id ? (
                        <div className="p-2.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] space-y-2">
                          <div className="text-xs font-bold text-[#6F4F0F]">تحديد تخصصات الخبير:</div>
                          <div className="flex flex-wrap gap-1.5">
                            {EXPERT_SPECIALTIES.map((spec) => {
                              const on = expertSpecsDraft.includes(spec);
                              return (
                                <button
                                  key={spec}
                                  type="button"
                                  onClick={() =>
                                    setExpertSpecsDraft((prev) =>
                                      prev.includes(spec)
                                        ? prev.filter((s) => s !== spec)
                                        : [...prev, spec]
                                    )
                                  }
                                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border ${
                                    on
                                      ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                      : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                                  }`}
                                >
                                  {spec}
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await adminSetMemberExpert(m.id, true, expertSpecsDraft);
                                setEditingExpertMemberId(null);
                              }}
                              className="flex-1 min-h-[38px] rounded-lg bg-[#8E1B1B] text-white text-xs font-bold"
                            >
                              حفظ كخبير
                            </button>
                            {m.isExpert && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminSetMemberExpert(m.id, false, []);
                                  setEditingExpertMemberId(null);
                                }}
                                className="min-h-[38px] px-3 rounded-lg border border-[#8E1B1B]/40 bg-white text-[#8E1B1B] text-xs font-bold"
                              >
                                إلغاء الخبير
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingExpertMemberId(null)}
                              className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExpertMemberId(m.id);
                            setExpertSpecsDraft(m.expertSpecialties || []);
                          }}
                          className={`w-full min-h-[40px] rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 ${
                            m.isExpert
                              ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                              : 'bg-[#FDF6E7] text-[#6F4F0F] border-[#C49A3F]/60'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{m.isExpert ? 'تعديل / إلغاء الخبير' : 'تعيين خبير'}</span>
                        </button>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs bg-[#F6EDE0]/60 rounded-xl px-3 py-2">
                    <span className="font-mono tabular-nums" dir="ltr">{m.phone}</span>
                    <span className="text-[#2F6F4E] font-medium">
                      {m.consentTonBonContact ? 'موافق ✓' : 'غير موافق'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#7A675C]">النقاط:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        aria-label={`نقاط ${m.fullName} للجوال`}
                        value={pointsDraft[m.id] ?? String(m.points)}
                        onChange={(e) => setPointsDraft((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        className="w-24 border border-[#E6D8C6] rounded-lg px-2 py-1.5 text-xs bg-white tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => adminUpdateMemberPoints(m.id, Number(pointsDraft[m.id] ?? m.points) || 0)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#2A1A14] text-white text-xs font-semibold"
                      >
                        حفظ
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#7A675C]">انتهاء المميزة:</span>
                    <input
                      type="date"
                      aria-label={`تاريخ انتهاء عضوية ${m.fullName} المميزة`}
                      value={m.premiumUntil || ''}
                      onChange={(e) => adminSetPremiumExpiry(m.id, e.target.value)}
                      className="border border-[#E6D8C6] rounded-lg px-2 py-1.5 text-xs bg-white tabular-nums"
                    />
                  </div>
                  {adminProfile.isSuperAdmin && firebaseUser?.uid !== m.id && (
                    <div className="pt-1">
                      {confirmDeleteMemberId === m.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminDeleteMember(m.id);
                              setConfirmDeleteMemberId(null);
                            }}
                            className="flex-1 min-h-[38px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                          >
                            تأكيد حذف العضو
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMemberId(null)}
                            className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemberId(m.id)}
                          className="w-full min-h-[38px] rounded-xl border border-[#E6D8C6] bg-white text-[#8E1B1B] text-xs font-semibold inline-flex items-center justify-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف العضو</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          )}
        </section>
      )}

      {/* TAB 2: PENDING REQUESTS MODERATION QUEUE */}
      {tab === 'requests' && (
        <section className="space-y-4">
          {/* Certified Expert Role Requests (Super Admin Only) */}
          {adminProfile.isSuperAdmin && (
            <div
              data-testid="admin-pending-expert-requests"
              className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
            >
              <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#C49A3F]" />
                <span>طلبات صفة الخبير ({pendingExpertRequests.length})</span>
              </h3>
              {pendingExpertRequests.length === 0 ? (
                <p className="text-xs text-[#7A675C]">لا توجد طلبات خبير معلقة حالياً.</p>
              ) : (
                pendingExpertRequests.map((req) => {
                  const applicant = members.find((m) => m.id === req.memberId);
                  return (
                    <div
                      key={req.id}
                      className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/60 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <div className="text-sm font-bold text-[#2A1A14]">
                            {req.memberName || applicant?.fullName || 'عضو'}{' '}
                            <span className="font-mono text-xs text-[#8E1B1B]">
                              ({req.memberNumber || applicant?.memberNumber || '—'})
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[#6F4F0F] mt-0.5">
                            التخصصات: {req.specialties.join(' · ')}
                          </div>
                        </div>
                        <span
                          className="text-[11px] text-[#7A675C] tabular-nums"
                          title={formatBaghdadDateTime(req.createdAt, lang)}
                        >
                          {formatRelativeBaghdadTime(req.createdAt, lang)}
                        </span>
                      </div>
                      {req.certificates && (
                        <div className="text-xs text-[#2A1A14] bg-white/80 rounded-lg p-2.5 border border-[#E6D8C6]">
                          <strong className="block text-[11px] text-[#7A675C] mb-0.5">الشهادات:</strong>
                          <span className="whitespace-pre-line">{req.certificates}</span>
                        </div>
                      )}
                      <div className="text-xs text-[#2A1A14] bg-white/80 rounded-lg p-2.5 border border-[#E6D8C6]">
                        <strong className="block text-[11px] text-[#7A675C] mb-0.5">الخبرة العملية:</strong>
                        <span className="whitespace-pre-line">{req.experience}</span>
                      </div>
                      <input
                        aria-label="ملاحظة الإدارة عند الرفض (اختياري)"
                        value={expertRejectNotes[req.id] || ''}
                        onChange={(e) =>
                          setExpertRejectNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="سبب الرفض (اختياري عند الرفض)..."
                        className="w-full min-h-[38px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => adminResolveExpertRequest(req.id, true)}
                          className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          <span>اعتماد كخبير معتمد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            adminResolveExpertRequest(req.id, false, expertRejectNotes[req.id] || '')
                          }
                          className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C] flex items-center gap-1"
                        >
                          <X className="w-4 h-4" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Cafe Owner Verification Requests */}
          {canCafes && (
          <div
            data-testid="admin-pending-cafes"
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#C49A3F]" />
              طلبات تسجيل الكافيهات للتحقق ({pendingCafes.length})
            </h3>
            <p className="text-xs text-[#7A675C]">
              تواصل مع صاحب الكافيه على الرقم الخاص للتحقق من ملكيته، وعند القبول يظهر الكافيه على خريطة التطبيق ويمكنه نشر عروضه ووظائفه.
            </p>
            {pendingCafes.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد طلبات كافيهات معلقة حالياً.</p>
            ) : (
              pendingCafes.map((cafe) => {
                const owner = members.find((m) => m.id === cafe.ownerMemberId);
                return (
                  <div
                    key={cafe.id}
                    className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#2A1A14]">
                          {cafe.name} · {cafe.governorate}
                        </div>
                        <div className="text-xs text-[#7A675C]">
                          {cafe.neighborhood} · {cafe.specialty}
                        </div>
                      </div>
                      {owner && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-white border border-[#E6D8C6] text-[#2A1A14]">
                          مقدم الطلب: {owner.fullName}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs bg-white/80 border border-[#E6D8C6]/80 rounded-xl px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#8E1B1B]">
                        <Phone className="w-3.5 h-3.5" />
                        <span>رقم التحقق (خاص بالإدارة):</span>
                        <span dir="ltr" className="font-mono tabular-nums">
                          {cafe.ownerPhone || owner?.phone || 'غير مرفق'}
                        </span>
                      </span>
                      {isValidIraqCoords(cafe.lat, cafe.lng) ? (
                        <span className="inline-flex items-center gap-1 text-[#7A675C] font-mono text-[11px]" dir="ltr">
                          <MapPin className="w-3.5 h-3.5 text-[#C49A3F]" />
                          {(cafe.lat as number).toFixed(4)}, {(cafe.lng as number).toFixed(4)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#8E1B1B]">الموقع غير محدد</span>
                      )}
                    </div>
                    <MapLocationPreview
                      entityType="cafe"
                      lat={cafe.lat}
                      lng={cafe.lng}
                      label={cafe.name}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => adminSetCafeStatus(cafe.id, 'approved')}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                      >
                        <Check className="w-4 h-4" />
                        قبول وتفعيل الكافيه
                      </button>
                      <button
                        type="button"
                        onClick={() => adminSetCafeStatus(cafe.id, 'rejected')}
                        className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C] flex items-center gap-1"
                      >
                        <X className="w-4 h-4" />
                        رفض
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          )}

          {/* Pending Supplier Applications (3-Month Free Trial) */}
          {canSuppliers && (
          <div
            data-testid="admin-pending-suppliers"
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#C49A3F]" />
              طلبات تسجيل المجهّزين ({pendingSuppliers.length})
            </h3>
            <p className="text-xs text-[#7A675C]">
              عند قبول المجهّز يحصل تلقائياً على <strong>3 أشهر مجانية</strong> للظهور على الخريطة ونشر العروض والمنتجات الجديدة، وبعدها تحدد الإدارة الاشتراك المناسب.
            </p>
            {pendingSuppliers.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد طلبات مجهّزين معلقة.</p>
            ) : (
              pendingSuppliers.map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                  <div className="text-sm font-bold text-[#2A1A14]">
                    {s.name} · {s.category} ({s.governorate})
                  </div>
                  {s.address && <p className="text-xs text-[#7A675C]">العنوان: {s.address}</p>}
                  <p className="text-xs text-[#7A675C]">{s.about}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs bg-white/80 border border-[#E6D8C6]/80 rounded-xl px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#8E1B1B]">
                      <Phone className="w-3.5 h-3.5" />
                      <span>هاتف التحقق:</span>
                      <span dir="ltr" className="font-mono tabular-nums">
                        {s.ownerPhone || s.contact}
                      </span>
                    </span>
                    {isValidIraqCoords(s.lat, s.lng) ? (
                      <span className="inline-flex items-center gap-1 text-[#7A675C] font-mono text-[11px]" dir="ltr">
                        <MapPin className="w-3.5 h-3.5 text-[#C49A3F]" />
                        {(s.lat as number).toFixed(4)}, {(s.lng as number).toFixed(4)}
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#8E1B1B]">الموقع غير محدد</span>
                    )}
                  </div>
                  <MapLocationPreview
                    entityType="supplier"
                    lat={s.lat}
                    lng={s.lng}
                    label={s.name}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminSetSupplierStatus(s.id, 'approved')}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                      قبول وتفعيل (3 أشهر مجاناً)
                    </button>
                    <button
                      type="button"
                      onClick={() => adminSetSupplierStatus(s.id, 'rejected')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                    >
                      رفض
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          )}

          {/* Location Edit Proposals (Cafe & Supplier Owners) */}
          {(canCafes || canSuppliers) &&
            (cafeLocationProposals.length > 0 || supplierLocationProposals.length > 0) && (
              <div
                data-testid="admin-location-proposals"
                className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
              >
                <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#C49A3F]" />
                  <span>
                    اقتراحات تعديل المواقع على الخريطة (
                    {(canCafes ? cafeLocationProposals.length : 0) +
                      (canSuppliers ? supplierLocationProposals.length : 0)}
                    )
                  </span>
                </h3>
                <p className="text-xs text-[#7A675C]">
                  راجع الموقع المقترح (الدبوس الأخضر) مقارنة بالموقع الحالي قبل الاعتماد.
                </p>

                {canCafes &&
                  cafeLocationProposals.map((cafe) => (
                    <div
                      key={`loc-cafe-${cafe.id}`}
                      className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#2A1A14]">
                          كافيه: {cafe.name} ({cafe.governorate})
                        </div>
                        <span dir="ltr" className="text-[11px] font-mono text-[#1E6B3A] font-bold">
                          {(cafe.proposedLat as number).toFixed(5)}, {(cafe.proposedLng as number).toFixed(5)}
                        </span>
                      </div>
                      <MapLocationPreview
                        entityType="cafe"
                        lat={cafe.lat}
                        lng={cafe.lng}
                        proposedLat={cafe.proposedLat}
                        proposedLng={cafe.proposedLng}
                        label={cafe.name}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => adminResolveCafeLocationProposal(cafe.id, true)}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          <span>اعتماد الموقع الجديد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => adminResolveCafeLocationProposal(cafe.id, false)}
                          className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))}

                {canSuppliers &&
                  supplierLocationProposals.map((s) => (
                    <div
                      key={`loc-sup-${s.id}`}
                      className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-[#2A1A14]">
                          مجهّز: {s.name} ({s.governorate})
                        </div>
                        <span dir="ltr" className="text-[11px] font-mono text-[#1E6B3A] font-bold">
                          {(s.proposedLat as number).toFixed(5)}, {(s.proposedLng as number).toFixed(5)}
                        </span>
                      </div>
                      <MapLocationPreview
                        entityType="supplier"
                        lat={s.lat}
                        lng={s.lng}
                        proposedLat={s.proposedLat}
                        proposedLng={s.proposedLng}
                        label={s.name}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => adminResolveSupplierLocationProposal(s.id, true)}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Check className="w-4 h-4" />
                          <span>اعتماد الموقع الجديد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => adminResolveSupplierLocationProposal(s.id, false)}
                          className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

          {/* Unified Roasteries & Suppliers Subscriptions Panel (10ج.و, 10ج.ل) */}
          {(canSuppliers || canRoasteries) && (
          <div
            data-testid="admin-supplier-subscriptions"
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C49A3F]" />
                  لوحة اشتراكات المجهّزين والمحامص ({unifiedSubItems.length})
                </h3>
                <p className="text-xs text-[#7A675C]">
                  نظام موحّد للمحامص والمجهّزين: أول 3 أشهر مجاناً بعد الموافقة أو استلام الصفحة، ثم تحدّد الإدارة قيمة وفترة الاشتراك. عند الانتهاء تبقى الصفحة والمحتوى الحالي ظاهراً وتتوقف إضافة محتوى جديد فقط.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canRoasteries && canSuppliers && (
                <div className="inline-flex rounded-xl bg-[#F6EDE0] p-1 border border-[#E6D8C6] text-xs font-semibold">
                  {(
                    [
                      ['all', 'الكل'],
                      ['roastery', `المحامص (${approvedRoasteries.length})`],
                      ['supplier', `المجهّزون (${approvedSuppliers.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSubTypeFilter(key)}
                      className={`px-3 min-h-[34px] rounded-lg transition-colors ${
                        subTypeFilter === key
                          ? 'bg-[#8E1B1B] text-white'
                          : 'text-[#2A1A14] hover:text-[#8E1B1B]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <select
                aria-label="تصفية الاشتراكات حسب الحالة"
                value={subStatusFilter}
                onChange={(e) => setSubStatusFilter(e.target.value as 'all' | PlaceSubscriptionStatus)}
                className="min-h-[38px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold text-[#2A1A14]"
              >
                <option value="all">كل حالات الاشتراك</option>
                <option value="trial">مجاني (3 أشهر)</option>
                <option value="active">اشتراك مفعّل</option>
                <option value="expired">منتهي</option>
                <option value="unclaimed">بلا مالك</option>
                <option value="exempt">معفى (الراعي الرسمي)</option>
              </select>
            </div>

            {unifiedSubItems.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد محامص أو مجهّزون مطابقون للتصفية الحالية.</p>
            ) : (
              <div className="space-y-3">
                {unifiedSubItems.map(({ entityType, place }) => (
                  <PlaceSubscriptionRow
                    key={`${entityType}_${place.id}`}
                    entityType={entityType}
                    place={place}
                    isSuperAdmin={adminProfile.isSuperAdmin}
                    onSave={adminUpdatePlaceSubscription}
                  />
                ))}
              </div>
            )}
          </div>
          )}

          {/* Used Market Pending */}
          {canMarket && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              إعلانات المستعمل بانتظار الموافقة ({pendingMarket.length})
            </h3>
            {pendingMarket.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد إعلانات معلقة.</p>
            ) : (
              pendingMarket.map((u) => (
                <div key={u.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                  <div className="flex justify-between gap-2 text-sm font-bold">
                    <span>{u.title}</span>
                    <span className="text-[#8E1B1B] tabular-nums">{formatIQD(u.priceIQD)}</span>
                  </div>
                  <p className="text-xs text-[#7A675C]">{u.governorate} · {u.description}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminSetMarketStatus(u.id, 'approved')}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                      موافقة ونشر
                    </button>
                    <button
                      type="button"
                      onClick={() => adminSetMarketStatus(u.id, 'rejected')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C] flex items-center gap-1"
                    >
                      <X className="w-4 h-4" />
                      رفض
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          )}

          {/* Premium Payment Requests */}
          {canConsultReports && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              طلبات دفع العضوية المميزة ({pendingPremium.length})
            </h3>
            {pendingPremium.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد طلبات معلقة.</p>
            ) : (
              pendingPremium.map((pr) => {
                const m = members.find((x) => x.id === pr.memberId);
                return (
                  <div key={pr.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{m?.fullName || 'عضو'} ({m?.memberNumber})</span>
                      <span className="text-[#8E1B1B] tabular-nums">{formatIQD(pr.amountIQD)}</span>
                    </div>
                    <p className="text-xs text-[#7A675C]">
                      {pr.paymentMethod} · رقم المرجع: <strong dir="ltr">{pr.referenceCode}</strong> · {pr.governorate}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => adminApprovePremiumRequest(pr.id, true)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold"
                      >
                        تأكيد الدفع وتفعيل سنة
                      </button>
                      <button
                        type="button"
                        onClick={() => adminApprovePremiumRequest(pr.id, false)}
                        className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          )}

          {/* Roastery Applications */}
          {canRoasteries && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              طلبات المحامص الجديدة ({pendingRoasteries.length})
            </h3>
            {pendingRoasteries.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد طلبات محامص معلقة.</p>
            ) : (
              pendingRoasteries.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                  <div className="text-sm font-bold">{r.name} · {r.city}</div>
                  <p className="text-xs text-[#7A675C]">{r.about} ({r.phone})</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminSetRoasteryStatus(r.id, 'approved')}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold"
                    >
                      اعتماد المحمصة
                    </button>
                    <button
                      type="button"
                      onClick={() => adminSetRoasteryStatus(r.id, 'rejected')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                    >
                      رفض
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          )}

          {/* Consultations */}
          {canConsultReports && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              طلبات استشارات فتح كافيه ({pendingConsults.length})
            </h3>
            {pendingConsults.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد طلبات استشارة معلقة.</p>
            ) : (
              pendingConsults.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                  <div className="text-sm font-bold">{c.applicantName} · {c.governorate} ({c.budgetRange})</div>
                  <p className="text-xs text-[#7A675C]">{c.concept} · هاتف: {c.phone}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminSetConsultationStatus(c.id, 'approved')}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold"
                    >
                      قبول وجدولة تواصل
                    </button>
                    <button
                      type="button"
                      onClick={() => adminSetConsultationStatus(c.id, 'rejected')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          )}

          {/* Reports */}
          {canConsultReports && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              البلاغات ({pendingReports.length})
            </h3>
            {pendingReports.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد بلاغات مفتوحة.</p>
            ) : (
              pendingReports.map((rep) => {
                const matchedRating =
                  rep.targetType === 'cafe_rating'
                    ? cafes.flatMap((c) => c.ratings).find((r) => r.id === rep.targetId)
                    : undefined;
                const isHiddenRating = Boolean(matchedRating?.hidden);
                return (
                  <div key={rep.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="text-xs font-bold">{rep.targetLabel}</div>
                      {rep.targetType === 'place_removal' && (
                        <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[10px] font-bold">
                          طلب إزالة مكان
                        </span>
                      )}
                      {rep.targetType === 'cafe_rating' && isHiddenRating && (
                        <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[10px] font-bold">
                          {t.cafeRatings.hiddenBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#7A675C]">{rep.reason}</p>
                    {matchedRating?.note && (
                      <p className="text-xs text-[#2A1A14] bg-white/80 rounded-lg p-2 border border-[#E6D8C6]">
                        «{matchedRating.note}»
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {rep.targetType === 'cafe_rating' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminToggleHideCafeRating(rep.targetId, !isHiddenRating);
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414]"
                        >
                          {isHiddenRating ? t.cafeRatings.unhideExperience : t.cafeRatings.hideExperience}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => adminResolveReport(rep.id, 'resolved')}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#2A1A14] text-white text-xs font-semibold"
                      >
                        تمت المعالجة
                      </button>
                      <button
                        type="button"
                        onClick={() => adminResolveReport(rep.id, 'dismissed')}
                        className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                      >
                        تجاهل
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          )}
        </section>
      )}

      {/* TAB 3: TONBON MANAGEMENT, PAYMENT SETTINGS, BARISTA OF WEEK, CREATE CONTESTS/EVENTS/LESSONS */}
      {tab === 'tonbon' && (
        <section className="space-y-4">
          {/* Payment Account Settings for Premium Page (Super Admin only) */}
          {adminProfile.isSuperAdmin && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await adminUpdatePaymentConfig(payEnabled, payAccountLabel.trim());
            }}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#C49A3F]" />
              إعدادات الدفع والعضوية المميزة
            </h3>
            <p className="text-xs text-[#7A675C]">
              تبقى صفحة الدفع مخفية عن الأعضاء حتى يتم إدخال بيانات حساب حقيقي وتفعيل الخيار أدناه.
            </p>
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#2A1A14] cursor-pointer">
              <input
                type="checkbox"
                checked={payEnabled}
                onChange={(e) => setPayEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#8E1B1B]"
              />
              <span>إظهار صفحة الدفع والعضوية المميزة للأعضاء</span>
            </label>
            <input
              aria-label="تفاصيل حساب الدفع الحقيقي"
              value={payAccountLabel}
              onChange={(e) => setPayAccountLabel(e.target.value)}
              placeholder="مثال: زين كاش / ماستركارد الرافدين (أدخل الرقم الحقيقي المعتمد)"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
            />
            <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold">
              حفظ إعدادات الدفع
            </button>
          </form>
          )}

          {/* Barista of the Week Picker */}
          {canContent && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!botwId) return;
              adminSetBaristaOfTheWeek(botwId, botwNote);
            }}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
          >
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#C49A3F]" />
              اختيار باريستا الأسبوع
            </h3>
            <select
              aria-label="اختر باريستا الأسبوع"
              value={botwId}
              onChange={(e) => setBotwId(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              <option value="">— اختر عضواً —</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.governorate} · {m.category})
                </option>
              ))}
            </select>
            <input
              aria-label="سبب الاختيار"
              value={botwNote}
              onChange={(e) => setBotwNote(e.target.value)}
              placeholder="نبذة قصيرة عن سبب اختيار باريستا الأسبوع"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
            <button
              type="submit"
              disabled={!botwId}
              className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold disabled:opacity-50"
            >
              حفظ باريستا الأسبوع
            </button>
          </form>
          )}

          {/* Manage TonBon Info & Crops */}
          {canRoasteries && tonbon && (
            <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4">
              <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
                إدارة {tonbon.name} ومحاصيلها
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateRoastery(tonbon.id, {
                    about: tbAbout,
                    phone: tbPhone,
                    address: tbAddr,
                    ...(adminProfile.isSuperAdmin ? { isOfficialSponsor: tbSponsor } : {}),
                    logoText: tbLogoText,
                    logoImage: tbLogoImage,
                    coverImage: tbCoverImage,
                  });
                }}
                className="space-y-2.5 pb-3 border-b border-[#E6D8C6]"
              >
                <input
                  aria-label="عنوان المحمصة"
                  value={tbAddr}
                  onChange={(e) => setTbAddr(e.target.value)}
                  placeholder="العنوان"
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <input
                  aria-label="هاتف المحمصة"
                  dir="ltr"
                  value={tbPhone}
                  onChange={(e) => setTbPhone(e.target.value)}
                  placeholder="07701234567"
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                />
                <textarea
                  aria-label="نبذة المحمصة"
                  rows={2}
                  value={tbAbout}
                  onChange={(e) => setTbAbout(e.target.value)}
                  placeholder="نبذة عن المحمصة"
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                />
                {adminProfile.isSuperAdmin && (
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2A1A14] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tbSponsor}
                      onChange={(e) => setTbSponsor(e.target.checked)}
                      className="w-4 h-4 accent-[#C49A3F]"
                    />
                    <Award className="w-4 h-4 text-[#C49A3F]" />
                    <span>الراعي الرسمي (تظهر أولاً في دليل المحامص — للإدارة العليا فقط)</span>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                    <span className="block text-[11px] font-bold text-[#2A1A14]">الشعار</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{tbUploading === 'logo' ? 'جاري الرفع...' : tbLogoImage ? 'تغيير الشعار' : 'رفع شعار'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setTbUploading('logo');
                            try {
                              const uploaded = await uploadImageToBlob(f, {
                                entityType: 'roastery',
                                entityId: tonbon.id,
                                maxDimension: 600,
                              });
                              setTbLogoImage(uploaded.url);
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'تعذّر رفع الشعار',
                                'error'
                              );
                            } finally {
                              setTbUploading(null);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      {tbLogoImage && (
                        <>
                          <img src={tbLogoImage} alt="شعار المحمصة" className="w-10 h-10 rounded-lg bg-white p-1 object-contain border border-[#E6D8C6]" />
                          <button
                            type="button"
                            onClick={() => setTbLogoImage('')}
                            className="text-xs text-[#8E1B1B] font-semibold"
                          >
                            إزالة
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                    <span className="block text-[11px] font-bold text-[#2A1A14]">صورة الغلاف</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{tbUploading === 'cover' ? 'جاري الرفع...' : tbCoverImage ? 'تغيير الغلاف' : 'رفع غلاف'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setTbUploading('cover');
                            try {
                              const uploaded = await uploadImageToBlob(f, {
                                entityType: 'roastery',
                                entityId: tonbon.id,
                              });
                              setTbCoverImage(uploaded.url);
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : 'تعذّر رفع الغلاف',
                                'error'
                              );
                            } finally {
                              setTbUploading(null);
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      {tbCoverImage && (
                        <>
                          <img src={tbCoverImage} alt="غلاف المحمصة" className="w-16 h-10 rounded-lg object-cover border border-[#E6D8C6]" />
                          <button
                            type="button"
                            onClick={() => setTbCoverImage('')}
                            className="text-xs text-[#8E1B1B] font-semibold"
                          >
                            إزالة
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={tbUploading !== null}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold disabled:opacity-50"
                >
                  تحديث بيانات {tonbon.name}
                </button>
              </form>

              {/* Toggle availability on existing crops */}
              <div className="space-y-2">
                <span className="block text-xs font-bold text-[#2A1A14]">توفر محاصيل {tonbon.name}:</span>
                <div className="grid grid-cols-2 gap-2">
                  {crops
                    .filter((c) => c.roasteryId === tonbon.id)
                    .map((c: Crop) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateCrop(c.id, { available: !c.available })}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                          c.available
                            ? 'bg-[#F6EDE0] border-[#C49A3F] text-[#2A1A14]'
                            : 'bg-white border-[#E6D8C6] text-[#7A675C]'
                        }`}
                      >
                        <span>{c.name}</span>
                        <span className={c.available ? 'text-[#8E1B1B]' : ''}>
                          {c.available ? 'متوفر' : 'نفد'}
                        </span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Add Crop using the unified zero-default CropForm */}
              <div className="space-y-2 pt-3 border-t border-[#E6D8C6]">
                <span className="block text-xs font-bold text-[#2A1A14]">
                  إضافة محصول جديد لـ {tonbon.name}
                </span>
                <CropForm
                  mode="add"
                  roasteryId={tonbon.id}
                  onSubmit={(payload) => addCrop(payload)}
                />
              </div>
            </div>
          )}

          {/* Create Event / Contest / Lesson */}
          {canContent && (
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">إنشاء فعالية / مسابقة / درس جديد</h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!evTitle.trim()) return;
                adminCreateEvent({
                  title: evTitle.trim(),
                  date: evDate,
                  time: '5:00 مساءً',
                  governorate: evGov,
                  location: `مقر اللقاء – ${evGov}`,
                  description: 'فعالية رسمية بتنظيم مجتمع القهوة العراقي.',
                });
                setEvTitle('');
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                aria-label="عنوان فعالية جديدة"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="عنوان فعالية جديدة..."
                className="flex-1 min-w-[160px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <input
                type="date"
                aria-label="تاريخ الفعالية"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs"
              />
              <select
                aria-label="محافظة الفعالية"
                value={evGov}
                onChange={(e) => setEvGov(e.target.value as IraqiGovernorate)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold">
                + فعالية
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ctTitle.trim()) return;
                adminCreateContest({
                  title: ctTitle.trim(),
                  category: 'وصفات تقطير',
                  prize: ctPrize,
                  deadline: '2026-05-01',
                  description: 'مسابقة جديدة لأعضاء مجتمع القهوة العراقي.',
                  bannerImage: ASSETS.v60Brew,
                  active: true,
                });
                setCtTitle('');
              }}
              className="flex flex-wrap gap-2 pt-2 border-t border-[#E6D8C6]"
            >
              <input
                aria-label="عنوان مسابقة جديدة"
                value={ctTitle}
                onChange={(e) => setCtTitle(e.target.value)}
                placeholder="عنوان مسابقة جديدة..."
                className="flex-1 min-w-[160px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <input
                aria-label="الجائزة"
                value={ctPrize}
                onChange={(e) => setCtPrize(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold">
                + مسابقة
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!lesTitle.trim()) return;
                adminCreateLesson({
                  title: lesTitle.trim(),
                  level: lesLevel,
                  durationMin: 7,
                  instructor: 'إدارة مجتمع القهوة العراقي',
                  summary: 'درس تخصصي جديد لأعضاء المجتمع.',
                  body: ['محتوى تعليمي عملي يساعدك على رفع جودة الاستخلاص اليومي.'],
                });
                setLesTitle('');
              }}
              className="flex flex-wrap gap-2 pt-2 border-t border-[#E6D8C6]"
            >
              <input
                aria-label="عنوان درس جديد"
                value={lesTitle}
                onChange={(e) => setLesTitle(e.target.value)}
                placeholder="عنوان درس تعليمي جديد..."
                className="flex-1 min-w-[160px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <select
                aria-label="مستوى الدرس"
                value={lesLevel}
                onChange={(e) => setLesLevel(e.target.value as MemberLevel)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs"
              >
                <option value="مبتدئ">مبتدئ</option>
                <option value="متمرس">متمرس</option>
                <option value="محترف">محترف</option>
                <option value="خبير">خبير</option>
              </select>
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold">
                + درس
              </button>
            </form>
          </div>
          )}
        </section>
      )}
    </div>
  );
};
