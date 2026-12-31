import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Coffee,
  Edit3,
  ExternalLink,
  ImagePlus,
  Instagram,
  List,
  Map as MapIcon,
  MapPin,
  Phone,
  Plus,
  Send,
  Settings2,
  ShoppingBag,
  Stamp,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GeoCoords, isValidIraqCoords } from '../../config/mapConfig';
import { IRAQI_GOVERNORATES } from '../../lib/constants';
import {
  CropSortBy,
  filterAndSortCrops,
  formatCropCupScore,
  formatCropSuitableForLabel,
  formatIQD,
  getCropGalleryImages,
  getRoasterySubscriptionInfo,
  hasRealCropPhoto,
  hasRealRoasteryCover,
  isValidHttpsUrl,
  sortRoasteriesSponsorFirst,
  validateIraqiPhone,
} from '../../lib/coffeeLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { canManagePlace, getEffectivePlaceOwnership } from '../../lib/ownershipLogic';
import { buildVisitVerificationDocId } from '../../lib/visitCheckInLogic';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { Crop, CropSuitableFor, IraqiGovernorate, Roastery } from '../../types';
import { CropForm } from '../admin/CropForm';
import { PlaceOwnershipBar } from '../ownership/PlaceOwnershipBar';
import { AppImage } from '../ui/AppImage';
import { CropFilterBar } from '../ui/CropFilterBar';
import { CropPhotoGallery } from '../ui/CropPhotoGallery';
import { MapLocationPicker, RegisteredMapPlace, RegisteredPlacesMap } from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';
import { VisitCheckInModal } from '../visits/VisitCheckInModal';
import { PlaceQrCodeManager } from '../visits/PlaceQrCodeManager';

export const RoasteriesScreen: React.FC<{ initialRoasteryId?: string; initialCropId?: string }> = ({
  initialRoasteryId,
  initialCropId,
}) => {
  const {
    roasteries,
    crops,
    publicLoading,
    recipes,
    grinders,
    members,
    currentMember,
    firebaseUser,
    hasAdminPerm,
    passportStamps,
    visitVerifications,
    verifyVisitStamp,
    getOrCreatePlaceQrCode,
    rotatePlaceQrCode,
    setAuthModalOpen,
    applyRoastery,
    updateManagedPlace,
    addCrop,
    updateCrop,
    navigate,
    goBack,
    t,
  } = useApp();

  const selectedRoasteryId = initialRoasteryId || null;
  const selectedCropId = initialCropId || null;
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [roasteryViewMode, setRoasteryViewMode] = useState<'list' | 'crops' | 'map'>('list');

  // Crops filtering & sorting state (shared cleanly across All Crops tab & Roastery detail view)
  const [cropSuitableFilter, setCropSuitableFilter] = useState<CropSuitableFor | ''>('');
  const [cropOriginFilter, setCropOriginFilter] = useState('');
  const [cropProcessFilter, setCropProcessFilter] = useState('');
  const [cropAvailableOnly, setCropAvailableOnly] = useState(false);
  const [cropSortBy, setCropSortBy] = useState<CropSortBy>('newest');

  const resetCropFilters = () => {
    setCropSuitableFilter('');
    setCropOriginFilter('');
    setCropProcessFilter('');
    setCropAvailableOnly(false);
    setCropSortBy('newest');
  };

  // Visit check-in modal & QR deep link
  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [initialQrToken, setInitialQrToken] = useState<string | null>(null);

  useModalBackHandler(checkInModalOpen, () => setCheckInModalOpen(false), 'roastery-visit-checkin');

  useEffect(() => {
    if (!selectedRoasteryId || typeof window === 'undefined') return;
    const target = roasteries.find((r) => r.id === selectedRoasteryId);
    if (target?.onlineOnly) return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('checkin_qr');
    if (token && token.trim().length >= 8) {
      setInitialQrToken(token.trim());
      params.delete('checkin_qr');
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', cleanUrl);
      setCheckInModalOpen(true);
    }
  }, [selectedRoasteryId, roasteries]);

  // Owner / Manager Edit Roastery modal & Add Crop panel
  const [editingRoastery, setEditingRoastery] = useState<Roastery | null>(null);
  const [editName, setEditName] = useState('');
  const [editCity, setEditCity] = useState<IraqiGovernorate>('بغداد');
  const [editAddress, setEditAddress] = useState('');
  const [editAbout, setEditAbout] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editInsta, setEditInsta] = useState('');
  const [editLogoImage, setEditLogoImage] = useState('');
  const [editCoverImage, setEditCoverImage] = useState('');
  const [editCoords, setEditCoords] = useState<GeoCoords | null>(null);
  const [editOnlineOnly, setEditOnlineOnly] = useState(false);
  const [editUploading, setEditUploading] = useState<'logo' | 'cover' | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState('');
  const [showAddCropForm, setShowAddCropForm] = useState(false);
  const [editingCropInline, setEditingCropInline] = useState(false);
  const [visibleCropsCount, setVisibleCropsCount] = useState(12);

  useEffect(() => {
    setEditingCropInline(false);
  }, [selectedCropId]);

  useEffect(() => {
    setVisibleCropsCount(12);
    resetCropFilters();
  }, [selectedRoasteryId, roasteryViewMode]);

  useModalBackHandler(Boolean(editingRoastery), () => setEditingRoastery(null), 'edit-roastery-modal');

  const openEditRoasteryModal = (r: Roastery) => {
    setEditingRoastery(r);
    setEditName(r.name);
    setEditCity(r.city);
    setEditAddress(r.address || '');
    setEditAbout(r.about || '');
    setEditPhone(r.phone || '');
    setEditInsta(r.instagram || '');
    setEditLogoImage(r.logoImage || '');
    setEditCoverImage(r.coverImage || '');
    setEditCoords(
      isValidIraqCoords(r.lat, r.lng) ? { lat: r.lat as number, lng: r.lng as number } : null
    );
    setEditOnlineOnly(Boolean(r.onlineOnly));
    setEditErr('');
  };

  // Apply form state
  const [rName, setRName] = useState('');
  const [rCity, setRCity] = useState<IraqiGovernorate>('بغداد');
  const [rAbout, setRAbout] = useState('');
  const [rPhone, setRPhone] = useState('');
  const [rInsta, setRInsta] = useState('');
  const [rAddress, setRAddress] = useState('');
  const [rCoords, setRCoords] = useState<GeoCoords | null>(null);
  const [rOnlineOnly, setROnlineOnly] = useState(false);
  const [rError, setRError] = useState('');

  const approvedRoasteries = useMemo(
    () => sortRoasteriesSponsorFirst(roasteries.filter((r) => r.status === 'approved')),
    [roasteries]
  );

  const approvedRoasteryMap = useMemo(() => {
    const map = new Map<string, Roastery>();
    for (const r of approvedRoasteries) map.set(r.id, r);
    return map;
  }, [approvedRoasteries]);

  const allPublishedCrops = useMemo(
    () => crops.filter((c) => c.status !== 'draft' && approvedRoasteryMap.has(c.roasteryId)),
    [crops, approvedRoasteryMap]
  );

  const allCropOrigins = useMemo(
    () =>
      Array.from(
        new Set(allPublishedCrops.map((c) => (c.origin || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, 'ar')),
    [allPublishedCrops]
  );

  const allCropProcesses = useMemo(
    () =>
      Array.from(
        new Set(allPublishedCrops.map((c) => (c.process || '').trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b, 'ar')),
    [allPublishedCrops]
  );

  const filteredAllCrops = useMemo(
    () =>
      filterAndSortCrops(allPublishedCrops, {
        suitableFor: cropSuitableFilter,
        origin: cropOriginFilter,
        process: cropProcessFilter,
        availableOnly: cropAvailableOnly,
        sortBy: cropSortBy,
      }),
    [allPublishedCrops, cropSuitableFilter, cropOriginFilter, cropProcessFilter, cropAvailableOnly, cropSortBy]
  );

  const roasteryMapPlaces: RegisteredMapPlace[] = useMemo(
    () =>
      approvedRoasteries
        .filter((r) => !r.onlineOnly)
        .map((r) => {
          const cropCount = crops.filter((c) => c.roasteryId === r.id && c.status !== 'draft').length;
          return {
            id: r.id,
            name: r.name,
            subtitle: [r.city, r.address].filter(Boolean).join(' · '),
            governorate: r.city,
            lat: r.lat,
            lng: r.lng,
            categoryLabel: r.isOfficialSponsor ? 'الراعي الرسمي' : 'محمصة مختصة',
            secondaryMeta: `${cropCount} محاصيل`,
          };
        }),
    [approvedRoasteries, crops]
  );

  const selectedRoastery: Roastery | undefined = useMemo(
    () => roasteries.find((r) => r.id === selectedRoasteryId),
    [roasteries, selectedRoasteryId]
  );

  const selectedCrop: Crop | undefined = useMemo(
    () => crops.find((c) => c.id === selectedCropId),
    [crops, selectedCropId]
  );

  const handleApplyRoastery = (e: React.FormEvent) => {
    e.preventDefault();
    if (rName.trim().length < 3 || rAbout.trim().length < 10) {
      setRError('يرجى إدخال اسم المحمصة ونبذة واضحة عنها.');
      return;
    }
    const phoneCheck = validateIraqiPhone(rPhone);
    if (!phoneCheck.valid) {
      setRError(phoneCheck.error || 'رقم الهاتف غير صالح.');
      return;
    }
    applyRoastery({
      name: rName.trim(),
      city: rCity,
      about: rAbout.trim(),
      phone: phoneCheck.normalized,
      instagram: rInsta.trim(),
      address: rAddress.trim(),
      logoText: rName.trim().slice(0, 8),
      onlineOnly: rOnlineOnly,
      ...(rCoords && isValidIraqCoords(rCoords.lat, rCoords.lng)
        ? { lat: rCoords.lat, lng: rCoords.lng }
        : {}),
    });
    setRName('');
    setRAbout('');
    setRPhone('');
    setRInsta('');
    setRAddress('');
    setRCoords(null);
    setROnlineOnly(false);
    setRError('');
    setShowApplyForm(false);
  };

  // CROP DETAIL VIEW
  if (selectedCrop) {
    const parentRoastery = roasteries.find((r) => r.id === selectedCrop.roasteryId);
    const cropRecipes = recipes.filter((r) => r.cropId === selectedCrop.id);

    // Community grind settings grouped by grinder
    const grindByGrinder = grinders
      .map((g) => ({
        grinder: g,
        entries: cropRecipes.filter((r) => r.grinderId === g.id),
      }))
      .filter((group) => group.entries.length > 0);

    const locationLine = [selectedCrop.origin, selectedCrop.region].filter(Boolean).join(' · ');
    const suitableLabel = formatCropSuitableForLabel(selectedCrop.suitableFor);
    const cupScoreText = formatCropCupScore(selectedCrop.cupScore);
    const cropSpecs: { label: string; value: string; accent?: boolean }[] = [];
    if (selectedCrop.producer) cropSpecs.push({ label: 'المزرعة / المنتج', value: selectedCrop.producer });
    if (selectedCrop.process) cropSpecs.push({ label: 'المعالجة', value: selectedCrop.process });
    if (selectedCrop.variety) cropSpecs.push({ label: 'السلالة', value: selectedCrop.variety });
    if (selectedCrop.altitude) cropSpecs.push({ label: 'الارتفاع', value: selectedCrop.altitude });
    if (selectedCrop.roastLevel) cropSpecs.push({ label: 'درجة التحميص', value: selectedCrop.roastLevel });
    if (suitableLabel) cropSpecs.push({ label: 'الاستخدام', value: suitableLabel, accent: true });
    if (cupScoreText) cropSpecs.push({ label: 'التقييم', value: `التقييم ${cupScoreText}`, accent: true });
    if (selectedCrop.tastingNotes && selectedCrop.tastingNotes.length > 0) {
      cropSpecs.push({
        label: 'الإيحاءات',
        value: selectedCrop.tastingNotes.join(' · '),
        accent: true,
      });
    }

    const canManageSelectedCrop = Boolean(
      parentRoastery &&
        canManagePlace(
          parentRoastery,
          firebaseUser?.uid || currentMember?.id,
          hasAdminPerm('manage_roasteries')
        )
    );
    const galleryImages = getCropGalleryImages(selectedCrop);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goBack}
            className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold text-[#2A1A14]"
          >
            العودة إلى {parentRoastery?.name || 'المحامص'}
          </button>
          <div className="flex items-center gap-2">
            {canManageSelectedCrop && (
              <button
                type="button"
                onClick={() => setEditingCropInline((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                <span>{editingCropInline ? 'إغلاق التعديل' : 'تعديل المحصول'}</span>
              </button>
            )}
            <span className="text-xs font-semibold text-[#8E1B1B]">{parentRoastery?.name}</span>
          </div>
        </div>

        {canManageSelectedCrop && editingCropInline && (
          <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4">
            <CropForm
              key={selectedCrop.id}
              mode="edit"
              roasteryId={selectedCrop.roasteryId}
              initialCrop={selectedCrop}
              onSubmit={async (payload) => {
                const ok = await updateCrop(selectedCrop.id, payload);
                if (ok) setEditingCropInline(false);
                return ok;
              }}
              onCancel={() => setEditingCropInline(false)}
            />
          </div>
        )}

        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          <CropPhotoGallery
            images={galleryImages}
            cropName={selectedCrop.name}
            roasteryName={parentRoastery?.name}
            roasteryLogoImage={parentRoastery?.logoImage}
            roasteryLogoText={parentRoastery?.logoText}
          />
          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-xl font-bold text-[#2A1A14]">{selectedCrop.name}</h2>
                  {cupScoreText && (
                    <span
                      data-testid="crop-cup-score"
                      className="px-2 py-0.5 rounded-lg border border-[#C49A3F] bg-[#FDF6E7] text-[#6F4F0F] text-xs font-bold tabular-nums"
                    >
                      التقييم {cupScoreText}
                    </span>
                  )}
                  {selectedCrop.status === 'draft' && (
                    <span className="px-2 py-0.5 rounded-lg border border-[#C49A3F] bg-[#FDF6E7] text-[#8E5B00] text-[11px] font-bold">
                      مسودة — غير ظاهرة للزوار
                    </span>
                  )}
                </div>
                {locationLine && <p className="text-xs text-[#7A675C] mt-0.5">{locationLine}</p>}
              </div>
              {(selectedCrop.priceIQD !== undefined || selectedCrop.weightGrams !== undefined) && (
                <div className="text-end shrink-0">
                  {selectedCrop.priceIQD !== undefined && (
                    <div className="font-heading text-lg font-bold text-[#8E1B1B] tabular-nums">
                      {formatIQD(selectedCrop.priceIQD)}
                    </div>
                  )}
                  {selectedCrop.weightGrams !== undefined && (
                    <div className="text-xs text-[#7A675C] tabular-nums">{selectedCrop.weightGrams} غرام</div>
                  )}
                </div>
              )}
            </div>

            {selectedCrop.status === 'draft' && canManageSelectedCrop && (
              <div className="p-3 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#5A463B]">
                  هذا المحصول محفوظ كمسودة ولا يظهر للزوار بعد.
                </span>
                <button
                  type="button"
                  onClick={() => void updateCrop(selectedCrop.id, { status: 'published' })}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#1E6B3A] text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>نشر المحصول الآن</span>
                </button>
              </div>
            )}

            {/* Rule د.3: "اطلب من المحمصة" button shown ONLY when valid https:// purchaseUrl is set */}
            {isValidHttpsUrl(selectedCrop.purchaseUrl) && (
              <a
                href={selectedCrop.purchaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="crop-purchase-cta"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#2A1A14] text-white text-sm font-bold hover:bg-[#3e2920] flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-4 h-4 text-[#E8CFA0]" />
                <span>اطلب من المحمصة</span>
              </a>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {selectedCrop.available ? (
                <span className="inline-flex items-center gap-1 text-[#2A1A14]">
                  <CheckCircle2 className="w-4 h-4 text-[#8E1B1B]" />
                  متوفر حالياً
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#7A675C]">
                  <XCircle className="w-4 h-4 text-[#7A675C]" />
                  نفد مؤقتاً
                </span>
              )}
              {suitableLabel && (
                <>
                  <span>·</span>
                  <span className="text-[#8E1B1B]">الاستخدام: {suitableLabel}</span>
                </>
              )}
              {selectedCrop.roastLevel && (
                <>
                  <span>·</span>
                  <span className="text-[#7A675C]">التحميص: {selectedCrop.roastLevel}</span>
                </>
              )}
            </div>

            {selectedCrop.description && (
              <div className="p-3.5 rounded-xl bg-[#F6EDE0]/65 border border-[#E6D8C6]/80 space-y-1">
                <span className="block text-[11px] font-bold text-[#7A675C]">نبذة عن المحصول</span>
                <p className="text-sm text-[#2A1A14]/90 leading-relaxed whitespace-pre-line">
                  {selectedCrop.description}
                </p>
              </div>
            )}

            {/* Specs Grid — only non-empty fields are displayed */}
            {cropSpecs.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {cropSpecs.map((spec) => (
                  <div key={spec.label} className="p-3 rounded-xl bg-[#F6EDE0]">
                    <span className="text-[#7A675C] block">{spec.label}</span>
                    <strong className={`${spec.accent ? 'text-[#8E1B1B]' : 'text-[#2A1A14]'} mt-0.5 block`}>
                      {spec.value}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            {/* Community Grind Settings per Grinder */}
            <div className="space-y-3 pt-2 border-t border-[#E6D8C6]">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                  <Settings2 className="w-4 h-4 text-[#C49A3F]" aria-hidden="true" />
                  إعدادات طحن المجتمع لهذا المحصول
                </h3>
                <span className="text-xs text-[#7A675C] tabular-nums">{cropRecipes.length} وصفة</span>
              </div>

              {grindByGrinder.length === 0 ? (
                <p className="text-xs text-[#7A675C] bg-[#F6EDE0]/60 rounded-xl p-3">
                  لم تُسجَّل إعدادات طحن لهذا المحصول بعد. شارك أول وصفة!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {grindByGrinder.map(({ grinder, entries }) => (
                    <div key={grinder.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-1.5">
                      <div className="text-xs font-bold text-[#2A1A14]">
                        {grinder.name} <span className="font-normal text-[#7A675C]">({grinder.type})</span>
                      </div>
                      {entries.map((rec) => {
                        const author = members.find((m) => m.id === rec.authorId);
                        return (
                          <div key={rec.id} className="flex items-center justify-between text-xs gap-2">
                            <span className="text-[#2A1A14]">
                              {rec.method} · <strong className="text-[#8E1B1B]">{rec.grindSetting}</strong>
                            </span>
                            <span className="text-[#7A675C] tabular-nums">
                              {rec.doseGrams}g / {rec.yieldGrams ? `${rec.yieldGrams}g` : `${rec.waterMl}ml`} ({author?.fullName || 'عضو'})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate({ name: 'recipes', cropId: selectedCrop.id })}
                className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                تصفح أو أضف وصفة لـ «{selectedCrop.name}»
              </button>
            </div>
          </div>
        </article>
      </div>
    );
  }

  // Loading skeleton when opening a direct /roasteries/:id link before /api/public/roasteries arrives
  if (selectedRoasteryId && !selectedRoastery && publicLoading.roasteries) {
    return (
      <div className="space-y-4">
        <PublicListSkeleton variant="roasteries" count={2} />
      </div>
    );
  }

  // ROASTERY DETAIL VIEW
  if (selectedRoastery) {
    const uid = firebaseUser?.uid || null;
    const canManageRoasteryEarly = canManagePlace(
      selectedRoastery,
      uid || currentMember?.id,
      hasAdminPerm('manage_roasteries')
    );
    const roasteryCrops = crops.filter(
      (c) =>
        c.roasteryId === selectedRoastery.id &&
        (c.status !== 'draft' || canManageRoasteryEarly || (uid && c.authorId === uid))
    );
    const myRoasteryVerification = uid
      ? visitVerifications.find(
          (v) => v.id === buildVisitVerificationDocId('roastery', selectedRoastery.id, uid)
        )
      : undefined;
    const activeRoasteryStamps = uid
      ? passportStamps.filter(
          (s) =>
            s.ownerId === uid &&
            s.targetType === 'roastery' &&
            s.targetId === selectedRoastery.id &&
            !s.revoked
        )
      : [];
    const hasStamp = Boolean(
      myRoasteryVerification?.hasVerifiedVisit ||
        activeRoasteryStamps.some((s) => Boolean(s.verifiedMethod))
    );
    const hasQrVerifiedVisit = Boolean(
      myRoasteryVerification?.hasQrVerifiedVisit ||
        activeRoasteryStamps.some((s) => s.qrVerified)
    );
    const visitCount = myRoasteryVerification?.visitCount ?? activeRoasteryStamps.length;
    const canManageRoastery = canManagePlace(
      selectedRoastery,
      uid || currentMember?.id,
      hasAdminPerm('manage_roasteries')
    );
    const isClaimed = getEffectivePlaceOwnership(selectedRoastery) === 'claimed';
    const locationText = [selectedRoastery.city, selectedRoastery.address].filter(Boolean).join(' – ');
    const focusedRoasteryMapPlace: RegisteredMapPlace = {
      id: selectedRoastery.id,
      name: selectedRoastery.name,
      subtitle: locationText || selectedRoastery.city,
      governorate: selectedRoastery.city,
      lat: selectedRoastery.lat,
      lng: selectedRoastery.lng,
      categoryLabel: selectedRoastery.isOfficialSponsor ? 'الراعي الرسمي' : 'محمصة مختصة',
      secondaryMeta: `${roasteryCrops.length} محاصيل`,
    };

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={goBack}
          className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold text-[#2A1A14]"
        >
          العودة لكل المحامص العراقية
        </button>

        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          {hasRealRoasteryCover(selectedRoastery.coverImage) ? (
            <AppImage
              src={selectedRoastery.coverImage}
              alt={selectedRoastery.name}
              className="w-full h-48 object-cover"
            />
          ) : (
            <div className="w-full h-40 bg-gradient-to-br from-[#F6EDE0] via-[#FFFDF9] to-[#E6D8C6]/50 border-b border-[#E6D8C6] flex flex-col items-center justify-center text-[#7A675C] p-4 text-center">
              <Coffee className="w-7 h-7 text-[#8E1B1B]/45 mb-1.5" aria-hidden="true" />
              <span className="text-xs font-semibold">لا توجد صورة بعد</span>
            </div>
          )}
          <div className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                {selectedRoastery.logoImage && (
                  <AppImage
                    src={selectedRoastery.logoImage}
                    alt={`شعار ${selectedRoastery.name}`}
                    className="w-14 h-14 rounded-xl bg-white p-1.5 object-contain border border-[#E6D8C6] shrink-0"
                  />
                )}
                <div>
                  {selectedRoastery.isOfficialSponsor && (
                    <p className="text-xs font-bold text-[#C49A3F] flex items-center gap-1 mb-0.5">
                      <Award className="w-4 h-4" />
                      الراعي الرسمي لمجتمع القهوة العراقي
                    </p>
                  )}
                  <h2 className="font-heading text-xl font-bold text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                    <span>{selectedRoastery.name}</span>
                    {isClaimed && <BadgeCheck className="w-5 h-5 text-[#8E1B1B]" aria-label="موثّقة" />}
                    {selectedRoastery.onlineOnly && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6EDE0] border border-[#E6D8C6] text-[11px] font-semibold text-[#5A463B]">
                        <ShoppingBag className="w-3 h-3 text-[#8E1B1B]" />
                        <span>البيع أونلاين</span>
                      </span>
                    )}
                  </h2>
                  {locationText && (
                    <p className="text-xs text-[#7A675C] flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" />
                      {locationText}
                    </p>
                  )}
                </div>
              </div>
              {!selectedRoastery.onlineOnly && (
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentMember || !firebaseUser) {
                        setAuthModalOpen(true);
                        return;
                      }
                      setInitialQrToken(null);
                      setCheckInModalOpen(true);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 bg-[#8E1B1B] text-white border-[#8E1B1B] hover:bg-[#6F1414]"
                  >
                    <Stamp className="w-4 h-4" />
                    <span>اختم زيارتي</span>
                  </button>
                  {hasStamp && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF6E7] border border-[#C49A3F] text-[10px] font-bold text-[#6F4F0F]">
                      {hasQrVerifiedVisit && <BadgeCheck className="w-3 h-3 text-[#1E6B3A]" />}
                      <span>
                        {hasQrVerifiedVisit ? 'زيارة مؤكدة' : 'مختوم بجوازك'}
                        {visitCount > 1 ? ` (${visitCount})` : ''}
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {selectedRoastery.about && (
              <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedRoastery.about}</p>
            )}

            {(selectedRoastery.phone || selectedRoastery.instagram) && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#7A675C] pt-1 border-t border-[#E6D8C6]">
                {selectedRoastery.phone && (
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                    {selectedRoastery.phone}
                  </span>
                )}
                {selectedRoastery.instagram && (
                  <span className="inline-flex items-center gap-1" dir="ltr">
                    <Instagram className="w-3.5 h-3.5 text-[#8E1B1B]" />
                    {selectedRoastery.instagram}
                  </span>
                )}
              </div>
            )}
          </div>
        </article>

        {/* UNIFIED OWNERSHIP, CLAIM, MANAGERS & REMOVAL BAR */}
        <PlaceOwnershipBar
          entityType="roastery"
          place={selectedRoastery}
          onOpenEdit={() => openEditRoasteryModal(selectedRoastery)}
          editLabel="تعديل بيانات المحمصة"
        />

        {/* PRINTABLE & ROTATABLE ROASTERY QR CODE (11.ب & 11.و) */}
        {canManageRoastery && !selectedRoastery.onlineOnly && (
          <PlaceQrCodeManager
            entityType="roastery"
            entityId={selectedRoastery.id}
            placeName={selectedRoastery.name}
            governorate={locationText || selectedRoastery.city}
            onLoadQr={getOrCreatePlaceQrCode}
            onRotateQr={rotatePlaceQrCode}
          />
        )}

        {/* ROASTERY LOCATION MAP ON OPENSTREETMAP (11.و) */}
        {!selectedRoastery.onlineOnly && isValidIraqCoords(selectedRoastery.lat, selectedRoastery.lng) && (
          <RegisteredPlacesMap
            entityType="roastery"
            title={`موقع ${selectedRoastery.name}`}
            subtitle="موقع المحمصة على الخريطة — اضغط زر «الاتجاهات» للتوجيه المباشر"
            governorate={selectedRoastery.city}
            places={[focusedRoasteryMapPlace]}
            focusedPlaceId={selectedRoastery.id}
          />
        )}

        {/* ROASTERY SUBSCRIPTION STATUS CARD (Owners / Managers / Admins — 10ج.و, 10ج.ي, 10ج.ل) */}
        {canManageRoastery && (() => {
          const roasterySubInfo = getRoasterySubscriptionInfo(selectedRoastery);
          const isRoasteryAdmin = hasAdminPerm('manage_roasteries');
          const badgeClass =
            roasterySubInfo.status === 'exempt'
              ? 'bg-[#FDF6E7] text-[#8E5B00] border border-[#C49A3F]/60'
              : roasterySubInfo.status === 'unclaimed'
              ? 'bg-[#F6EDE0] text-[#7A675C]'
              : roasterySubInfo.status === 'trial'
              ? 'bg-[#C49A3F]/25 text-[#6F4F0F]'
              : roasterySubInfo.status === 'active'
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-red-100 text-[#8E1B1B]';
          const badgeText =
            roasterySubInfo.status === 'exempt'
              ? 'معفى من الاشتراك'
              : roasterySubInfo.status === 'unclaimed'
              ? 'تبدأ عند الاستلام'
              : roasterySubInfo.status === 'trial'
              ? '3 أشهر مجانية'
              : roasterySubInfo.status === 'active'
              ? 'اشتراك فعّال'
              : 'منتهي';
          return (
            <div
              data-testid="roastery-subscription-card"
              className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#E6D8C6] space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#8E1B1B] shrink-0" />
                  <div>
                    <span className="font-bold text-[#2A1A14] block">{roasterySubInfo.label}</span>
                    {roasterySubInfo.expiryDate && (
                      <span className="text-[11px] text-[#7A675C] tabular-nums">
                        تاريخ الانتهاء: {roasterySubInfo.expiryDate}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${badgeClass}`}>
                  {badgeText}
                </span>
              </div>
              {!roasterySubInfo.canAddContent && !isRoasteryAdmin && (
                <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 border border-[#8E1B1B]/20 rounded-xl px-3 py-2 leading-relaxed">
                  انتهت فترة الاشتراك الحالية. تبقى صفحتك ومحاصيلك الحالية ظاهرة بالكامل للزوار، وتتوقف إضافة محاصيل جديدة فقط حتى تجديد الاشتراك مع الإدارة.
                </p>
              )}
            </div>
          );
        })()}

        {/* OWNER / MANAGER / ADMIN EDIT ROASTERY MODAL (never exposes isOfficialSponsor) */}
        {editingRoastery && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تعديل بيانات المحمصة"
            className="fixed inset-0 z-[1050] bg-black/50 backdrop-blur-[1px] flex items-center justify-center safe-modal-backdrop"
            onClick={() => setEditingRoastery(null)}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editName.trim().length < 2) {
                  setEditErr('يرجى إدخال اسم المحمصة.');
                  return;
                }
                setEditSaving(true);
                setEditErr('');
                const ok = await updateManagedPlace('roastery', editingRoastery.id, {
                  name: editName.trim(),
                  city: editCity,
                  address: editAddress.trim(),
                  about: editAbout.trim(),
                  phone: editPhone.trim(),
                  instagram: editInsta.trim(),
                  logoImage: editLogoImage,
                  coverImage: editCoverImage,
                  onlineOnly: editOnlineOnly,
                  ...(editCoords && isValidIraqCoords(editCoords.lat, editCoords.lng)
                    ? { lat: editCoords.lat, lng: editCoords.lng }
                    : {}),
                });
                setEditSaving(false);
                if (ok) setEditingRoastery(null);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg safe-modal-panel bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6D8C6]">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-[#8E1B1B]" />
                  <span>تعديل بيانات المحمصة</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingRoastery(null)}
                  className="min-w-[36px] min-h-[36px] rounded-xl text-[#7A675C] hover:bg-[#F6EDE0] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  aria-label="اسم المحمصة"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="اسم المحمصة *"
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <select
                  aria-label="المحافظة"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value as IraqiGovernorate)}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                >
                  {IRAQI_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <input
                  aria-label="هاتف التواصل"
                  dir="ltr"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="0770XXXXXXX"
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                />
                <input
                  aria-label="حساب إنستغرام"
                  dir="ltr"
                  value={editInsta}
                  onChange={(e) => setEditInsta(e.target.value)}
                  placeholder="@your.roastery"
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                />
              </div>
              <input
                aria-label="العنوان"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="العنوان التفصيلي"
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <textarea
                aria-label="نبذة عن المحمصة"
                rows={3}
                value={editAbout}
                onChange={(e) => setEditAbout(e.target.value)}
                placeholder="نبذة عن المحمصة"
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] space-y-2">
                  <span className="block text-[11px] font-bold text-[#2A1A14]">الشعار</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[36px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      <span>{editUploading === 'logo' ? 'جاري الرفع...' : editLogoImage ? 'تغيير' : 'رفع شعار'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setEditUploading('logo');
                          try {
                            const uploaded = await uploadImageToBlob(f, {
                              entityType: 'roastery',
                              entityId: editingRoastery.id,
                              maxDimension: 600,
                            });
                            setEditLogoImage(uploaded.url);
                          } catch (err) {
                            setEditErr(err instanceof Error ? err.message : 'تعذّر رفع الشعار.');
                          } finally {
                            setEditUploading(null);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {editLogoImage && (
                      <>
                        <img
                          src={editLogoImage}
                          alt="معاينة الشعار"
                          className="w-10 h-10 rounded-lg bg-white p-1 object-contain border border-[#E6D8C6]"
                        />
                        <button type="button" onClick={() => setEditLogoImage('')} className="text-xs text-[#8E1B1B] font-semibold">إزالة</button>
                      </>
                    )}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] space-y-2">
                  <span className="block text-[11px] font-bold text-[#2A1A14]">صورة الغلاف</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[36px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      <span>{editUploading === 'cover' ? 'جاري الرفع...' : editCoverImage ? 'تغيير' : 'رفع غلاف'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setEditUploading('cover');
                          try {
                            const uploaded = await uploadImageToBlob(f, {
                              entityType: 'roastery',
                              entityId: editingRoastery.id,
                            });
                            setEditCoverImage(uploaded.url);
                          } catch (err) {
                            setEditErr(err instanceof Error ? err.message : 'تعذّر رفع الغلاف.');
                          } finally {
                            setEditUploading(null);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {editCoverImage && (
                      <>
                        <img src={editCoverImage} alt="معاينة الغلاف" className="w-14 h-9 rounded-lg object-cover border border-[#E6D8C6]" />
                        <button type="button" onClick={() => setEditCoverImage('')} className="text-xs text-[#8E1B1B] font-semibold">إزالة</button>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editOnlineOnly}
                  onChange={(e) => setEditOnlineOnly(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#8E1B1B] shrink-0"
                />
                <span className="text-xs text-[#2A1A14] leading-relaxed">
                  <strong className="font-bold block">بيع أونلاين فقط</strong>
                  <span className="text-[11px] text-[#7A675C]">
                    لا يوجد فرع لاستقبال الزوار — يخفي ختم الزيارة ورمز QR والخريطة، مع الإبقاء على الإحداثيات المحفوظة دون حذف.
                  </span>
                </span>
              </label>
              <MapLocationPicker
                entityType="roastery"
                governorate={editCity}
                value={editCoords}
                onChange={setEditCoords}
                label={
                  editOnlineOnly
                    ? 'موقع المحمصة على الخريطة (اختياري — البيع أونلاين فقط)'
                    : 'موقع المحمصة على الخريطة (اختياري — لتفعيل ختم الزيارة)'
                }
              />
              {editErr && <p className="text-xs text-[#8E1B1B]">{editErr}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={editSaving || editUploading !== null}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                >
                  {editSaving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRoastery(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        )}

        <section className="space-y-3">
          {(() => {
            const roasterySubInfo = getRoasterySubscriptionInfo(selectedRoastery);
            const canAddCropNow = hasAdminPerm('manage_roasteries') || roasterySubInfo.canAddContent;
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                    محاصيل {selectedRoastery.name} ({roasteryCrops.length})
                  </h3>
                  {canManageRoastery && (
                    <button
                      type="button"
                      disabled={!canAddCropNow}
                      onClick={() => {
                        if (!canAddCropNow) return;
                        setShowAddCropForm((v) => !v);
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {!canAddCropNow
                          ? 'إضافة محصول متوقفة (يتطلب تجديد)'
                          : showAddCropForm
                          ? 'إغلاق النموذج'
                          : 'إضافة محصول'}
                      </span>
                    </button>
                  )}
                </div>

                {canManageRoastery && canAddCropNow && showAddCropForm && (
                  <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4">
                    <CropForm
                      mode="add"
                      roasteryId={selectedRoastery.id}
                      onSubmit={async (payload) => {
                        const ok = await addCrop(payload);
                        if (ok) setShowAddCropForm(false);
                        return ok;
                      }}
                      onCancel={() => setShowAddCropForm(false)}
                    />
                  </div>
                )}
              </>
            );
          })()}

          {roasteryCrops.length > 0 && (() => {
            const roasteryOrigins = Array.from(
              new Set(roasteryCrops.map((c) => (c.origin || '').trim()).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'ar'));
            const roasteryProcesses = Array.from(
              new Set(roasteryCrops.map((c) => (c.process || '').trim()).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'ar'));
            const displayedRoasteryCrops = filterAndSortCrops(roasteryCrops, {
              suitableFor: cropSuitableFilter,
              origin: cropOriginFilter,
              process: cropProcessFilter,
              availableOnly: cropAvailableOnly,
              sortBy: cropSortBy,
            });
            return (
              <div className="space-y-3">
                <CropFilterBar
                  suitableFor={cropSuitableFilter}
                  onSuitableForChange={setCropSuitableFilter}
                  origin={cropOriginFilter}
                  onOriginChange={setCropOriginFilter}
                  originOptions={roasteryOrigins}
                  process={cropProcessFilter}
                  onProcessChange={setCropProcessFilter}
                  processOptions={roasteryProcesses}
                  availableOnly={cropAvailableOnly}
                  onAvailableOnlyChange={setCropAvailableOnly}
                  sortBy={cropSortBy}
                  onSortByChange={setCropSortBy}
                  totalCount={roasteryCrops.length}
                  filteredCount={displayedRoasteryCrops.length}
                  onReset={resetCropFilters}
                />

                {displayedRoasteryCrops.length === 0 ? (
                  <EmptyState title="لا توجد محاصيل مطابقة لخيارات التصفية" />
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {displayedRoasteryCrops.slice(0, visibleCropsCount).map((crop) => {
                        const cardSuitable = formatCropSuitableForLabel(crop.suitableFor);
                        const cardScore = formatCropCupScore(crop.cupScore);
                        const metaLine = [crop.origin, crop.process, crop.roastLevel, cardSuitable]
                          .filter(Boolean)
                          .join(' · ');
                        return (
                          <button
                            key={crop.id}
                            type="button"
                            onClick={() =>
                              navigate({ name: 'roasteries', roasteryId: selectedRoastery.id, cropId: crop.id })
                            }
                            className="text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden hover:border-[#C49A3F] transition-colors flex flex-col"
                          >
                            <div className="w-full aspect-square overflow-hidden border-b border-[#E6D8C6]/60 bg-[#F6EDE0]/50 relative">
                              {crop.status === 'draft' && (
                                <span className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-lg bg-[#FDF6E7] border border-[#C49A3F] text-[#8E5B00] text-[10px] font-bold">
                                  مسودة
                                </span>
                              )}
                              {cardScore && (
                                <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-lg bg-white/95 border border-[#C49A3F] text-[#6F4F0F] text-[10px] font-bold tabular-nums">
                                  التقييم {cardScore}
                                </span>
                              )}
                              {hasRealCropPhoto(crop.photo) ? (
                                <AppImage
                                  src={crop.photoThumb || crop.photo}
                                  alt={crop.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : selectedRoastery.logoImage ? (
                                <div className="w-full h-full bg-white p-6 flex items-center justify-center">
                                  <AppImage
                                    src={selectedRoastery.logoImage}
                                    alt={`شعار ${selectedRoastery.name}`}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-[#7A675C] p-4 text-center">
                                  <Coffee className="w-7 h-7 text-[#8E1B1B]/45 mb-1.5" aria-hidden="true" />
                                  <span className="text-[11px] font-semibold">لا توجد صورة بعد</span>
                                </div>
                              )}
                            </div>
                            <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="font-heading text-base font-bold text-[#2A1A14]">{crop.name}</h4>
                                  {crop.priceIQD !== undefined && (
                                    <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">
                                      {formatIQD(crop.priceIQD)}
                                    </span>
                                  )}
                                </div>
                                {metaLine && <p className="text-xs text-[#7A675C] mt-0.5">{metaLine}</p>}
                                {crop.tastingNotes && crop.tastingNotes.length > 0 && (
                                  <p className="text-xs text-[#2A1A14]/85 mt-1.5 line-clamp-1">
                                    {crop.tastingNotes.join(' · ')}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#E6D8C6]/60">
                                <span className={crop.available ? 'text-[#8E1B1B] font-semibold' : 'text-[#7A675C]'}>
                                  {crop.available ? 'متوفر' : 'نفد'}
                                </span>
                                {crop.weightGrams !== undefined && (
                                  <span className="text-[#7A675C] tabular-nums">{crop.weightGrams}g</span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {displayedRoasteryCrops.length > visibleCropsCount && (
                      <button
                        type="button"
                        onClick={() => setVisibleCropsCount((c) => c + 12)}
                        className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#2A1A14] text-xs font-bold hover:bg-[#F6EDE0]"
                      >
                        عرض المزيد ({displayedRoasteryCrops.length - visibleCropsCount} متبقي)
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {roasteryCrops.length === 0 &&
            (publicLoading.crops ? (
              <PublicListSkeleton variant="crops" />
            ) : (
              <EmptyState title="لا توجد محاصيل مضافة بعد" />
            ))}
        </section>

        {/* GPS + QR Visit Check-In Modal for Roastery */}
        {checkInModalOpen && !selectedRoastery.onlineOnly && (
          <VisitCheckInModal
            open={checkInModalOpen}
            targetType="roastery"
            targetId={selectedRoastery.id}
            targetName={selectedRoastery.name}
            placeLat={selectedRoastery.lat}
            placeLng={selectedRoastery.lng}
            initialQrToken={initialQrToken}
            onClose={() => {
              setCheckInModalOpen(false);
              setInitialQrToken(null);
            }}
            onVerify={verifyVisitStamp}
          />
        )}
      </div>
    );
  }

  // ROASTERIES LIST VIEW
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#2A1A14]">دليل المحامص والمحاصيل العراقية</h2>
          <p className="text-xs text-[#7A675C]">تصفح المحامص والمحاصيل الطازجة وإعدادات طحن المجتمع لكل محصول</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#F6EDE0] p-1 border border-[#E6D8C6]">
            <button
              type="button"
              onClick={() => setRoasteryViewMode('list')}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                roasteryViewMode === 'list' ? 'bg-[#8E1B1B] text-white' : 'text-[#5A463B]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>المحامص</span>
            </button>
            <button
              type="button"
              onClick={() => setRoasteryViewMode('crops')}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                roasteryViewMode === 'crops' ? 'bg-[#8E1B1B] text-white' : 'text-[#5A463B]'
              }`}
            >
              <Coffee className="w-3.5 h-3.5" />
              <span>المحاصيل</span>
            </button>
            <button
              type="button"
              onClick={() => setRoasteryViewMode('map')}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                roasteryViewMode === 'map' ? 'bg-[#8E1B1B] text-white' : 'text-[#5A463B]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>خريطة</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowApplyForm((v) => !v)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>سجّل محمصتك</span>
          </button>
        </div>
      </div>

      {showApplyForm && (
        <form onSubmit={handleApplyRoastery} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">سجّل محمصتك (3 أشهر مجاناً)</h3>
          <p className="text-xs text-[#7A675C]">
            أول 3 أشهر مجاناً بعد موافقة الإدارة، وبعدها اشتراك تحدده الإدارة
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="r-name" className="block text-xs font-medium mb-1">اسم المحمصة *</label>
              <input
                id="r-name"
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="r-city" className="block text-xs font-medium mb-1">المحافظة</label>
              <select
                id="r-city"
                value={rCity}
                onChange={(e) => setRCity(e.target.value as IraqiGovernorate)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="r-phone" className="block text-xs font-medium mb-1">رقم التواصل (07XXXXXXXXX) *</label>
              <input
                id="r-phone"
                dir="ltr"
                value={rPhone}
                onChange={(e) => setRPhone(e.target.value)}
                placeholder="07701234567"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
              <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
            </div>
            <div>
              <label htmlFor="r-insta" className="block text-xs font-medium mb-1">حساب إنستغرام</label>
              <input
                id="r-insta"
                dir="ltr"
                value={rInsta}
                onChange={(e) => setRInsta(e.target.value)}
                placeholder="@your.roastery"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
              />
            </div>
          </div>
          <div>
            <label htmlFor="r-addr" className="block text-xs font-medium mb-1">العنوان</label>
            <input
              id="r-addr"
              value={rAddress}
              onChange={(e) => setRAddress(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="r-about" className="block text-xs font-medium mb-1">نبذة عن المحمصة *</label>
            <textarea
              id="r-about"
              rows={2}
              value={rAbout}
              onChange={(e) => setRAbout(e.target.value)}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] cursor-pointer">
            <input
              type="checkbox"
              checked={rOnlineOnly}
              onChange={(e) => setROnlineOnly(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#8E1B1B] shrink-0"
            />
            <span className="text-xs text-[#2A1A14] leading-relaxed">
              <strong className="font-bold block">بيع أونلاين فقط</strong>
              <span className="text-[11px] text-[#7A675C]">
                اختر هذا الخيار إذا كانت المحمصة تبيع عبر التوصيل فقط دون فرع للزوار (تحديد الموقع على الخريطة اختياري).
              </span>
            </span>
          </label>
          <MapLocationPicker
            entityType="roastery"
            governorate={rCity}
            value={rCoords}
            onChange={setRCoords}
            label={
              rOnlineOnly
                ? 'موقع المحمصة على الخريطة (اختياري — البيع أونلاين فقط)'
                : 'موقع المحمصة على الخريطة (اختياري — لتفعيل ختم الزيارة)'
            }
          />
          {rError && <p className="text-xs text-[#8E1B1B]">{rError}</p>}
          <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            إرسال الطلب للإدارة
          </button>
        </form>
      )}

      {roasteryViewMode === 'map' && (
        <RegisteredPlacesMap
          entityType="roastery"
          title="خريطة المحامص العراقية"
          subtitle="المحامص المعتمدة التي لديها موقع مسجّل على الخريطة"
          governorate="الكل"
          places={roasteryMapPlaces}
          onOpenPlace={(id) => navigate({ name: 'roasteries', roasteryId: id })}
        />
      )}

      {roasteryViewMode === 'crops' && (
        <section className="space-y-3" aria-label="تصفح كل المحاصيل">
          <CropFilterBar
            suitableFor={cropSuitableFilter}
            onSuitableForChange={setCropSuitableFilter}
            origin={cropOriginFilter}
            onOriginChange={setCropOriginFilter}
            originOptions={allCropOrigins}
            process={cropProcessFilter}
            onProcessChange={setCropProcessFilter}
            processOptions={allCropProcesses}
            availableOnly={cropAvailableOnly}
            onAvailableOnlyChange={setCropAvailableOnly}
            sortBy={cropSortBy}
            onSortByChange={setCropSortBy}
            totalCount={allPublishedCrops.length}
            filteredCount={filteredAllCrops.length}
            onReset={resetCropFilters}
          />

          {publicLoading.crops && allPublishedCrops.length === 0 ? (
            <PublicListSkeleton variant="crops" />
          ) : filteredAllCrops.length === 0 ? (
            <EmptyState title="لا توجد محاصيل مطابقة لخيارات التصفية" />
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredAllCrops.slice(0, visibleCropsCount).map((crop) => {
                  const roastery = approvedRoasteryMap.get(crop.roasteryId);
                  const cardSuitable = formatCropSuitableForLabel(crop.suitableFor);
                  const cardScore = formatCropCupScore(crop.cupScore);
                  const metaLine = [crop.origin, crop.process, crop.roastLevel, cardSuitable]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      onClick={() =>
                        navigate({ name: 'roasteries', roasteryId: crop.roasteryId, cropId: crop.id })
                      }
                      className="text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden hover:border-[#C49A3F] transition-colors flex flex-col"
                    >
                      <div className="w-full aspect-square overflow-hidden border-b border-[#E6D8C6]/60 bg-[#F6EDE0]/50 relative">
                        {cardScore && (
                          <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-lg bg-white/95 border border-[#C49A3F] text-[#6F4F0F] text-[10px] font-bold tabular-nums">
                            التقييم {cardScore}
                          </span>
                        )}
                        {hasRealCropPhoto(crop.photo) ? (
                          <AppImage
                            src={crop.photoThumb || crop.photo}
                            alt={crop.name}
                            className="w-full h-full object-cover"
                          />
                        ) : roastery?.logoImage ? (
                          <div className="w-full h-full bg-white p-6 flex items-center justify-center">
                            <AppImage
                              src={roastery.logoImage}
                              alt={`شعار ${roastery.name}`}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#7A675C] p-4 text-center">
                            <Coffee className="w-7 h-7 text-[#8E1B1B]/45 mb-1.5" aria-hidden="true" />
                            <span className="text-[11px] font-semibold">لا توجد صورة بعد</span>
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          {roastery && (
                            <div className="text-[11px] font-semibold text-[#8E1B1B] mb-0.5">
                              {roastery.name}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-heading text-base font-bold text-[#2A1A14]">{crop.name}</h4>
                            {crop.priceIQD !== undefined && (
                              <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">
                                {formatIQD(crop.priceIQD)}
                              </span>
                            )}
                          </div>
                          {metaLine && <p className="text-xs text-[#7A675C] mt-0.5">{metaLine}</p>}
                          {crop.tastingNotes && crop.tastingNotes.length > 0 && (
                            <p className="text-xs text-[#2A1A14]/85 mt-1.5 line-clamp-1">
                              {crop.tastingNotes.join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#E6D8C6]/60">
                          <span className={crop.available ? 'text-[#8E1B1B] font-semibold' : 'text-[#7A675C]'}>
                            {crop.available ? 'متوفر' : 'نفد'}
                          </span>
                          {crop.weightGrams !== undefined && (
                            <span className="text-[#7A675C] tabular-nums">{crop.weightGrams}g</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {filteredAllCrops.length > visibleCropsCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCropsCount((c) => c + 12)}
                  className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#2A1A14] text-xs font-bold hover:bg-[#F6EDE0]"
                >
                  عرض المزيد ({filteredAllCrops.length - visibleCropsCount} متبقي)
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {roasteryViewMode !== 'crops' &&
        (publicLoading.roasteries && approvedRoasteries.length === 0 ? (
          <PublicListSkeleton variant="roasteries" />
        ) : approvedRoasteries.length === 0 ? (
          <EmptyState title="لا توجد محامص مسجلة حالياً" />
        ) : (
        <div className="space-y-3">
          {approvedRoasteries.map((r) => {
            const count = crops.filter((c) => c.roasteryId === r.id && c.status !== 'draft').length;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => navigate({ name: 'roasteries', roasteryId: r.id })}
              className={`w-full text-start bg-[#FFFDF9] rounded-2xl overflow-hidden border transition-colors ${
                r.isOfficialSponsor ? 'border-[#C49A3F] shadow-xs' : 'border-[#E6D8C6] hover:border-[#C49A3F]'
              }`}
            >
              {hasRealRoasteryCover(r.coverImage) ? (
                <AppImage src={r.coverImage} alt={r.name} className="w-full h-40 object-cover" />
              ) : (
                <div className="w-full h-32 bg-gradient-to-br from-[#F6EDE0] via-[#FFFDF9] to-[#E6D8C6]/50 border-b border-[#E6D8C6] flex flex-col items-center justify-center text-[#7A675C] p-3 text-center">
                  <Coffee className="w-6 h-6 text-[#8E1B1B]/45 mb-1" aria-hidden="true" />
                  <span className="text-[11px] font-semibold">لا توجد صورة بعد</span>
                </div>
              )}
              <div className="p-4 space-y-1.5">
                {r.isOfficialSponsor && (
                  <div className="text-xs font-bold text-[#C49A3F] flex items-center gap-1">
                    <Award className="w-4 h-4" />
                    الراعي الرسمي
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {r.logoImage && (
                      <AppImage
                        src={r.logoImage}
                        alt={`شعار ${r.name}`}
                        className="w-10 h-10 rounded-lg bg-white p-1 object-contain border border-[#E6D8C6] shrink-0"
                      />
                    )}
                    <h3 className="font-heading text-lg font-bold text-[#2A1A14] truncate flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{r.name}</span>
                      {getEffectivePlaceOwnership(r) === 'claimed' && (
                        <BadgeCheck className="w-4 h-4 text-[#8E1B1B] shrink-0" />
                      )}
                      {r.onlineOnly && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6EDE0] border border-[#E6D8C6] text-[10px] font-semibold text-[#5A463B] shrink-0">
                          <ShoppingBag className="w-3 h-3 text-[#8E1B1B]" />
                          <span>البيع أونلاين</span>
                        </span>
                      )}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#8E1B1B] flex items-center gap-1 shrink-0">
                    <Coffee className="w-3.5 h-3.5" />
                    {count} محاصيل
                  </span>
                </div>
                <p className="text-xs text-[#7A675C]">
                  {[r.city, r.address].filter(Boolean).join(' · ')}
                </p>
                {r.about && <p className="text-xs text-[#2A1A14]/85 line-clamp-2 leading-relaxed">{r.about}</p>}
              </div>
            </button>
          );
        })}
      </div>
      ))}
    </div>
  );
};
