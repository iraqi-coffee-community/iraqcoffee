import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  ChevronLeft,
  Edit3,
  Gift,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Package,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildGoogleDirectionsUrl,
  filterAndSortByProximity,
  GeoCoords,
  isValidIraqCoords,
  PROXIMITY_RADIUS_OPTIONS,
} from '../../config/mapConfig';
import { IRAQI_GOVERNORATES, SUPPLIER_CATEGORIES } from '../../lib/constants';
import { formatIQD, getSupplierSubscriptionInfo, validateIraqiPhone } from '../../lib/coffeeLogic';
import { formatBaghdadDateTime, formatRelativeBaghdadTime } from '../../lib/dateUtils';
import { canManagePlace, getEffectivePlaceOwnership } from '../../lib/ownershipLogic';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { IraqiGovernorate, Supplier, SupplierCategory, SupplierPostType } from '../../types';
import { PlaceOwnershipBar } from '../ownership/PlaceOwnershipBar';
import {
  MapLocationPicker,
  RegisteredMapPlace,
  RegisteredPlacesMap,
} from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';

const POST_TYPES: SupplierPostType[] = ['عرض خاص', 'وصل حديثاً', 'خدمة'];

export const SuppliersScreen: React.FC<{ initialSupplierId?: string }> = ({ initialSupplierId }) => {
  const {
    suppliers,
    currentMember,
    firebaseUser,
    hasAdminPerm,
    applySupplier,
    proposeSupplierLocation,
    updateManagedPlace,
    addSupplierPost,
    deleteSupplierPost,
    setAuthModalOpen,
    navigate,
    goBack,
    getScreenFilter,
    setScreenFilter,
    lang,
    t,
  } = useApp();

  const [catFilter, setCatFilterState] = useState<string>(() =>
    getScreenFilter<string>('suppliers', 'catFilter', 'الكل')
  );
  const [govFilter, setGovFilterState] = useState<IraqiGovernorate | 'الكل'>(() =>
    getScreenFilter<IraqiGovernorate | 'الكل'>('suppliers', 'govFilter', 'الكل')
  );
  const selectedSupplierId = initialSupplierId || null;
  const [viewMode, setViewModeState] = useState<'map' | 'list'>(() =>
    getScreenFilter<'map' | 'list'>('suppliers', 'viewMode', 'map')
  );
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [radiusKm, setRadiusKmState] = useState<number | 'all'>(() =>
    getScreenFilter<number | 'all'>('suppliers', 'radiusKm', 'all')
  );

  const setCatFilter = (val: string) => {
    setCatFilterState(val);
    setScreenFilter('suppliers', 'catFilter', val);
  };
  const setGovFilter = (val: IraqiGovernorate | 'الكل') => {
    setGovFilterState(val);
    setScreenFilter('suppliers', 'govFilter', val);
  };
  const setViewMode = (val: 'map' | 'list') => {
    setViewModeState(val);
    setScreenFilter('suppliers', 'viewMode', val);
  };
  const setRadiusKm = (val: number | 'all') => {
    setRadiusKmState(val);
    setScreenFilter('suppliers', 'radiusKm', val);
  };
  const openSupplier = (id: string) => navigate({ name: 'suppliers', supplierId: id });

  // Registration form
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplierCategory>('بن ومحاصيل');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>(currentMember?.governorate || 'بغداد');
  const [address, setAddress] = useState('');
  const [about, setAbout] = useState('');
  const [contact, setContact] = useState(currentMember?.phone || '');
  const [coords, setCoords] = useState<GeoCoords | null>(null);
  const [err, setErr] = useState('');

  // Owner post (Offer / New Arrival / Service) form
  const [showPostForm, setShowPostForm] = useState(false);
  const [postType, setPostType] = useState<SupplierPostType>('عرض خاص');
  const [postTitle, setPostTitle] = useState('');
  const [postPrice, setPostPrice] = useState('');
  const [postDetails, setPostDetails] = useState('');

  // Owner Location Proposal form
  const [showLocationProposal, setShowLocationProposal] = useState(false);
  const [proposedCoords, setProposedCoords] = useState<GeoCoords | null>(null);
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Owner / Manager / Admin Edit Supplier Modal
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<SupplierCategory>('بن ومحاصيل');
  const [editGovernorate, setEditGovernorate] = useState<IraqiGovernorate>('بغداد');
  const [editAddress, setEditAddress] = useState('');
  const [editAbout, setEditAbout] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editCoords, setEditCoords] = useState<GeoCoords | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editErr, setEditErr] = useState('');

  useModalBackHandler(Boolean(editingSupplier), () => setEditingSupplier(null), 'edit-supplier-modal');

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setEditName(sup.name);
    setEditCategory(sup.category);
    setEditGovernorate(sup.governorate);
    setEditAddress(sup.address || '');
    setEditAbout(sup.about || '');
    setEditContact(sup.contact || '');
    setEditCoords(
      isValidIraqCoords(sup.lat, sup.lng)
        ? { lat: sup.lat as number, lng: sup.lng as number }
        : null
    );
    setEditErr('');
  };

  // Request user geolocation ONLY on button click (never saved to Firestore)
  const handleLocateNearest = () => {
    if (!navigator.geolocation) {
      setGeoError('متصفحك لا يدعم تحديد الموقع. يمكنك اختيار المحافظة يدوياً من الفلتر أدناه.');
      return;
    }
    setLocatingUser(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (geoErr) => {
        setLocatingUser(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGeoError('تم رفض إذن تحديد الموقع. يمكنك اختيار المحافظة يدوياً من القائمة أدناه.');
        } else {
          setGeoError('تعذّر تحديد موقعك الحالي. يمكنك اختيار المحافظة يدوياً من القائمة أدناه.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const approvedSuppliers = useMemo(
    () =>
      suppliers.filter(
        (s) =>
          s.status === 'approved' &&
          (catFilter === 'الكل' || s.category === catFilter) &&
          (govFilter === 'الكل' || s.governorate === govFilter)
      ),
    [suppliers, catFilter, govFilter]
  );

  const proximityData = useMemo(
    () => filterAndSortByProximity(approvedSuppliers, userCoords, radiusKm),
    [approvedSuppliers, userCoords, radiusKm]
  );

  const myPendingSuppliers = useMemo(
    () =>
      currentMember
        ? suppliers.filter((s) => s.status === 'pending' && s.ownerMemberId === currentMember.id)
        : [],
    [suppliers, currentMember]
  );

  const mapPlaces: RegisteredMapPlace[] = useMemo(
    () =>
      proximityData.items.map(({ item: s, distanceLabel }) => {
        const postsCount = (s.posts || []).length;
        return {
          id: s.id,
          name: s.name,
          subtitle: `${s.category} · ${s.governorate}${s.address ? ` – ${s.address}` : ''}`,
          governorate: s.governorate,
          lat: s.lat,
          lng: s.lng,
          categoryLabel: s.category,
          distanceLabel: distanceLabel || undefined,
          badgeText: postsCount > 0 ? `${postsCount} عروض ومنتجات` : undefined,
          secondaryMeta: s.contact ? `هاتف: ${s.contact}` : undefined,
        };
      }),
    [proximityData.items]
  );

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === selectedSupplierId) || null,
    [suppliers, selectedSupplierId]
  );

  const renderPostBadgeStyle = (type: SupplierPostType) => {
    if (type === 'عرض خاص') return 'bg-[#8E1B1B] text-white';
    if (type === 'وصل حديثاً') return 'bg-[#C49A3F] text-[#2A1A14]';
    return 'bg-[#2A1A14] text-[#FFFDF9]';
  };

  // ================= SUPPLIER DETAIL PAGE =================
  if (selectedSupplier) {
    const isOwnerOrAdmin = canManagePlace(
      selectedSupplier,
      firebaseUser?.uid || currentMember?.id,
      hasAdminPerm('manage_suppliers')
    );
    const isClaimed = getEffectivePlaceOwnership(selectedSupplier) === 'claimed';
    const subInfo = getSupplierSubscriptionInfo(selectedSupplier);
    const posts = selectedSupplier.posts || [];

    const focusedPlace: RegisteredMapPlace = {
      id: selectedSupplier.id,
      name: selectedSupplier.name,
      subtitle: `${selectedSupplier.governorate}${selectedSupplier.address ? ` – ${selectedSupplier.address}` : ''}`,
      governorate: selectedSupplier.governorate,
      lat: selectedSupplier.lat,
      lng: selectedSupplier.lng,
      categoryLabel: selectedSupplier.category,
      badgeText: selectedSupplier.category,
    };

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={goBack}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold hover:border-[#C49A3F]"
        >
          العودة لدليل المجهّزين
        </button>

        {/* Supplier Header Card */}
        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#8E1B1B]">{selectedSupplier.category}</span>
                {isClaimed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    مجهّز موثّق
                  </span>
                )}
              </div>
              <h2 className="font-heading text-xl font-bold text-[#2A1A14] mt-1">{selectedSupplier.name}</h2>
              <p className="text-xs text-[#7A675C] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5" />
                {selectedSupplier.governorate}
                {selectedSupplier.address ? ` – ${selectedSupplier.address}` : ''}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B] shrink-0">
              <Truck className="w-6 h-6" />
            </div>
          </div>

          {selectedSupplier.about && (
            <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedSupplier.about}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D8C6] text-xs">
            {selectedSupplier.contact ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-[#2A1A14]" dir="ltr">
                <Phone className="w-4 h-4 text-[#8E1B1B]" />
                {selectedSupplier.contact}
              </span>
            ) : (
              <span />
            )}
            <span className="text-[#7A675C] tabular-nums">{posts.length} عروض ومنتجات وخدمات</span>
          </div>
        </article>

        {/* UNIFIED OWNERSHIP, CLAIM, MANAGERS & REMOVAL BAR */}
        <PlaceOwnershipBar
          entityType="supplier"
          place={selectedSupplier}
          onOpenEdit={() => openEditSupplierModal(selectedSupplier)}
          editLabel="تعديل بيانات المجهّز"
        />

        {/* OWNER / MANAGER / ADMIN EDIT SUPPLIER MODAL */}
        {editingSupplier && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تعديل بيانات المجهّز"
            className="fixed inset-0 z-[1050] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
            onClick={() => setEditingSupplier(null)}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editName.trim().length < 2) {
                  setEditErr('يرجى إدخال اسم المجهّز.');
                  return;
                }
                if (editContact.trim()) {
                  const phoneCheck = validateIraqiPhone(editContact);
                  if (!phoneCheck.valid) {
                    setEditErr(phoneCheck.error || 'رقم الهاتف غير صالح.');
                    return;
                  }
                }
                setEditSaving(true);
                setEditErr('');
                const ok = await updateManagedPlace('supplier', editingSupplier.id, {
                  name: editName.trim(),
                  category: editCategory,
                  governorate: editGovernorate,
                  address: editAddress.trim(),
                  about: editAbout.trim(),
                  contact: editContact.trim(),
                  ...(editCoords && isValidIraqCoords(editCoords.lat, editCoords.lng)
                    ? { lat: Number(editCoords.lat), lng: Number(editCoords.lng) }
                    : {}),
                });
                setEditSaving(false);
                if (ok) setEditingSupplier(null);
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6D8C6]">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-[#8E1B1B]" />
                  <span>تعديل بيانات المجهّز</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingSupplier(null)}
                  className="min-w-[36px] min-h-[36px] rounded-xl text-[#7A675C] hover:bg-[#F6EDE0] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  aria-label="اسم المجهّز"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="اسم المجهّز *"
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <select
                  aria-label="فئة التجهيز"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as SupplierCategory)}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                >
                  {SUPPLIER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="المحافظة"
                  value={editGovernorate}
                  onChange={(e) => setEditGovernorate(e.target.value as IraqiGovernorate)}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                >
                  {IRAQI_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <input
                  aria-label="رقم التواصل"
                  dir="ltr"
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  placeholder="0770XXXXXXX"
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                />
              </div>
              <input
                aria-label="العنوان التفصيلي"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                placeholder="العنوان التفصيلي"
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <textarea
                aria-label="نبذة عن المجهّز"
                rows={3}
                value={editAbout}
                onChange={(e) => setEditAbout(e.target.value)}
                placeholder="نبذة عن المنتجات والخدمات"
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
              />
              <MapLocationPicker
                entityType="supplier"
                governorate={editGovernorate}
                value={editCoords}
                onChange={setEditCoords}
                label="تحديث الموقع على الخريطة"
              />
              {editErr && <p className="text-xs text-[#8E1B1B]">{editErr}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={editSaving}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                >
                  {editSaving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSupplier(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SUPPLIER OWNER PORTAL (Subscription Status + Publish Offers/Arrivals/Services) */}
        {isOwnerOrAdmin && (
          <section
            data-testid="supplier-owner-panel"
            className="bg-gradient-to-br from-[#FFFDF9] to-[#FDF6E7] border-2 border-[#C49A3F] rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C49A3F]" />
                  <span>لوحة إدارة المجهّز</span>
                </h3>
                <p className="text-xs text-[#7A675C]">
                  انشر عروضك، أحدث الشحنات التي وصلتلك، أو خدمات الصيانة والتوريد ليراها جميع أعضاء المجتمع
                </p>
              </div>
            </div>

            {/* 3-Month Free Trial / Custom Subscription Indicator */}
            <div className="p-3 rounded-xl bg-white border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#8E1B1B] shrink-0" />
                <div>
                  <span className="font-bold text-[#2A1A14] block">{subInfo.label}</span>
                  {subInfo.expiryDate && (
                    <span className="text-[11px] text-[#7A675C] tabular-nums">
                      تاريخ الانتهاء: {subInfo.expiryDate}
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                  subInfo.status === 'exempt'
                    ? 'bg-[#FDF6E7] text-[#8E5B00] border border-[#C49A3F]/60'
                    : subInfo.status === 'unclaimed'
                    ? 'bg-[#F6EDE0] text-[#7A675C]'
                    : subInfo.status === 'trial'
                    ? 'bg-[#C49A3F]/25 text-[#6F4F0F]'
                    : subInfo.status === 'active'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-red-100 text-[#8E1B1B]'
                }`}
              >
                {subInfo.status === 'exempt'
                  ? 'معفى من الاشتراك'
                  : subInfo.status === 'unclaimed'
                  ? 'تبدأ عند الاستلام'
                  : subInfo.status === 'trial'
                  ? '3 أشهر مجانية'
                  : subInfo.status === 'active'
                  ? 'اشتراك فعّال'
                  : 'يتطلب تجديد'}
              </span>
            </div>

            {!subInfo.canAddContent && !hasAdminPerm('manage_suppliers') && (
              <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 border border-[#8E1B1B]/20 rounded-xl px-3 py-2 leading-relaxed">
                انتهت فترة الاشتراك الحالية. تبقى صفحتك ومنشوراتك الحالية ظاهرة بالكامل للزوار، وتتوقف إضافة منتجات وعروض جديدة فقط حتى تجديد الاشتراك مع الإدارة.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!subInfo.canAddContent && !hasAdminPerm('manage_suppliers')}
                onClick={() => {
                  if (!subInfo.canAddContent && !hasAdminPerm('manage_suppliers')) return;
                  setShowPostForm((v) => !v);
                  setShowLocationProposal(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {!subInfo.canAddContent && !hasAdminPerm('manage_suppliers')
                    ? 'النشر متوقف حتى التجديد'
                    : showPostForm
                    ? 'إغلاق نموذج النشر'
                    : 'نشر عرض خاص / وصل حديثاً / خدمة'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !showLocationProposal;
                  setShowLocationProposal(nextOpen);
                  setShowPostForm(false);
                  if (nextOpen) {
                    setProposedCoords(
                      isValidIraqCoords(selectedSupplier.proposedLat, selectedSupplier.proposedLng)
                        ? {
                            lat: selectedSupplier.proposedLat as number,
                            lng: selectedSupplier.proposedLng as number,
                          }
                        : isValidIraqCoords(selectedSupplier.lat, selectedSupplier.lng)
                        ? { lat: selectedSupplier.lat as number, lng: selectedSupplier.lng as number }
                        : null
                    );
                  }
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#FFFDF9] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#F6EDE0] flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-4 h-4 text-[#8E1B1B]" />
                <span>اقتراح تعديل الموقع</span>
              </button>
            </div>

            {isValidIraqCoords(selectedSupplier.proposedLat, selectedSupplier.proposedLng) && (
              <div className="p-2.5 rounded-xl bg-[#FFF5DC] border border-[#C49A3F]/60 text-xs text-[#6F4F0F] flex items-center justify-between gap-2">
                <span>يوجد اقتراح تعديل موقع بانتظار موافقة الإدارة.</span>
                <span dir="ltr" className="font-mono font-bold tabular-nums">
                  {(selectedSupplier.proposedLat as number).toFixed(4)},{' '}
                  {(selectedSupplier.proposedLng as number).toFixed(4)}
                </span>
              </div>
            )}

            {showLocationProposal && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!proposedCoords || !isValidIraqCoords(proposedCoords.lat, proposedCoords.lng)) return;
                  setSubmittingProposal(true);
                  const ok = await proposeSupplierLocation(
                    selectedSupplier.id,
                    proposedCoords.lat,
                    proposedCoords.lng
                  );
                  setSubmittingProposal(false);
                  if (ok) setShowLocationProposal(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-3"
              >
                <div className="text-xs font-bold text-[#8E1B1B]">
                  اقتراح موقع جديد للمجهّز (يُعتمد بعد مراجعة الإدارة)
                </div>
                <MapLocationPicker
                  entityType="supplier"
                  governorate={selectedSupplier.governorate}
                  value={proposedCoords}
                  onChange={setProposedCoords}
                  label="حدد الموقع المقترح الجديد"
                />
                <button
                  type="submit"
                  disabled={!proposedCoords || submittingProposal}
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingProposal ? 'جارٍ الإرسال...' : 'إرسال اقتراح تعديل الموقع للإدارة'}
                </button>
              </form>
            )}

            {showPostForm && (subInfo.canAddContent || hasAdminPerm('manage_suppliers')) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!postTitle.trim() || !postDetails.trim()) return;
                  addSupplierPost(selectedSupplier.id, {
                    type: postType,
                    title: postTitle.trim(),
                    details: postDetails.trim(),
                    priceIQD: postPrice ? Number(postPrice) : undefined,
                  });
                  setPostTitle('');
                  setPostDetails('');
                  setPostPrice('');
                  setShowPostForm(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="grid grid-cols-3 gap-1.5">
                  {POST_TYPES.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPostType(pt)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold border ${
                        postType === pt
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-[#F6EDE0]/70 text-[#2A1A14] border-[#E6D8C6]'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    aria-label="عنوان العرض أو المنتج"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="العنوان (مثال: وصلت طاحونة Mythos 2 الجديدة) *"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                  <input
                    aria-label="السعر بالدينار العراقي (اختياري)"
                    type="number"
                    value={postPrice}
                    onChange={(e) => setPostPrice(e.target.value)}
                    placeholder="السعر بالدينار العراقي (اختياري)"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs tabular-nums"
                  />
                </div>
                <textarea
                  aria-label="التفاصيل"
                  rows={2}
                  value={postDetails}
                  onChange={(e) => setPostDetails(e.target.value)}
                  placeholder="تفاصيل المنتج أو العرض أو الخدمة والتوصيل للمحافظات *"
                  className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                >
                  نشر الآن للأعضاء
                </button>
              </form>
            )}
          </section>
        )}

        {/* SUPPLIER OFFERS, NEW ARRIVALS & SERVICES FEED */}
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
            <Package className="w-4 h-4 text-[#8E1B1B]" />
            <span>عروض المجهّز وأحدث ما وصل والخدمات ({posts.length})</span>
          </h3>

          {posts.length === 0 ? (
            <p className="text-xs text-[#7A675C]">لا توجد عروض أو منتجات منشورة حالياً.</p>
          ) : (
            <div className="space-y-2.5">
              {posts.map((p) => (
                <div
                  key={p.id}
                  data-testid={`supplier-post-${p.id}`}
                  className="p-3.5 rounded-xl bg-[#F6EDE0]/65 border border-[#E6D8C6] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${renderPostBadgeStyle(
                          p.type
                        )}`}
                      >
                        {p.type === 'عرض خاص' ? (
                          <Gift className="w-3 h-3" />
                        ) : p.type === 'خدمة' ? (
                          <Wrench className="w-3 h-3" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        {p.type}
                      </span>
                      <h4 className="font-heading text-sm font-bold text-[#2A1A14]">{p.title}</h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.priceIQD ? (
                        <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">
                          {formatIQD(p.priceIQD)}
                        </span>
                      ) : null}
                      {isOwnerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => deleteSupplierPost(selectedSupplier.id, p.id)}
                          aria-label={`حذف ${p.title}`}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#2A1A14]/90 leading-relaxed">{p.details}</p>
                  <div
                    className="text-[10px] text-[#7A675C] tabular-nums"
                    title={formatBaghdadDateTime(p.createdAt, lang)}
                  >
                    {formatRelativeBaghdadTime(p.createdAt, lang)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SUPPLIER LOCATION ON OPENSTREETMAP */}
        <RegisteredPlacesMap
          entityType="supplier"
          title={`موقع ${selectedSupplier.name}`}
          subtitle="موقع المجهّز على الخريطة — اضغط زر «الاتجاهات» للتوجيه المباشر"
          governorate={selectedSupplier.governorate}
          places={[focusedPlace]}
          focusedPlaceId={selectedSupplier.id}
          testId="osm-suppliers-map"
        />
      </div>
    );
  }

  // ================= SUPPLIERS DIRECTORY + MAP =================
  return (
    <div className="space-y-4">
      {/* 3-Month Free Trial Registration Promo Banner */}
      <div className="bg-gradient-to-br from-[#2A1A14] to-[#4a2b1e] text-[#FFFDF9] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="inline-block px-2 py-0.5 rounded-lg bg-[#C49A3F] text-[#2A1A14] text-[11px] font-bold">
            3 أشهر مجاناً عند التسجيل
          </span>
          <h2 className="font-heading text-base font-bold mt-1">المجهّزون في العراق</h2>
          <p className="text-xs text-[#F6EDE0]/85">
            سجّل كمجهّز وأضف موقعك على الخريطة: أول 3 أشهر مجاناً تبدأ عند استلام الصفحة وبعدها باشتراك تحدده الإدارة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!currentMember) {
              setAuthModalOpen(true);
              return;
            }
            setShowForm((v) => !v);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#b58b32] inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'إغلاق الاستمارة' : 'سجّل كمجهّز (3 أشهر مجاناً)'}</span>
        </button>
      </div>

      {/* Pending Supplier Requests for Current Member */}
      {myPendingSuppliers.length > 0 && (
        <div className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-3.5 space-y-1.5">
          <div className="text-xs font-bold text-[#8E1B1B]">
            طلباتك لتسجيل مجهّز قيد المراجعة ({myPendingSuppliers.length}):
          </div>
          {myPendingSuppliers.map((ps) => (
            <div key={ps.id} className="text-xs text-[#2A1A14] flex items-center justify-between gap-2">
              <span>
                <strong>{ps.name}</strong> ({ps.category} · {ps.governorate})
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#C49A3F]/25 text-[#6F4F0F] font-semibold shrink-0">
                بانتظار القبول وتفعيل 3 أشهر مجانية
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Supplier Application Form with Map Pin Picker */}
      {showForm && currentMember && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !about.trim()) {
              setErr('أدخل اسم الشركة أو المجهّز ووصف الخدمات والمنتجات.');
              return;
            }
            const phoneCheck = validateIraqiPhone(contact);
            if (!phoneCheck.valid) {
              setErr(phoneCheck.error || 'رقم الهاتف غير صالح.');
              return;
            }
            if (!coords || !isValidIraqCoords(coords.lat, coords.lng)) {
              setErr('الموقع إلزامي: يرجى وضع الدبوس داخل العراق أو استخدام موقعك الحالي أو لصق الإحداثيات.');
              return;
            }
            applySupplier({
              name: name.trim(),
              category,
              governorate,
              address: address.trim() || undefined,
              about: about.trim(),
              contact: phoneCheck.normalized,
              ownerMemberId: currentMember.id,
              ownerPhone: phoneCheck.normalized,
              lat: Number(coords.lat),
              lng: Number(coords.lng),
              monthlyPlanIQD: 0,
              subscriptionStatus: 'trial',
            });
            setName('');
            setAddress('');
            setAbout('');
            setCoords(null);
            setErr('');
            setShowForm(false);
          }}
          className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
        >
          <div>
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              طلب تسجيل مجهّز (3 أشهر مجاناً ثم باشتراك تحدده الإدارة)
            </h3>
            <p className="text-xs text-[#7A675C]">
              بعد التحقق من بياناتك وقبول الطلب، يظهر موقعك على الخريطة وتتمكن من نشر عروضك ومنتجاتك الجديدة.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              aria-label="اسم الشركة أو المجهّز"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسم الشركة أو المجهّز *"
              className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
            <select
              aria-label="فئة التجهيز"
              value={category}
              onChange={(e) => setCategory(e.target.value as SupplierCategory)}
              className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              {SUPPLIER_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="المحافظة"
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
              className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              {IRAQI_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <div>
              <input
                aria-label="رقم الهاتف العراقي للتواصل والتحقق"
                dir="ltr"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="0770XXXXXXX *"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
              <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
            </div>
          </div>
          <input
            aria-label="العنوان التفصيلي للمعرض أو المكتب"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="العنوان التفصيلي (مثال: الكرادة داخل – قرب ساحة كهرمانة)"
            className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
          <textarea
            aria-label="نبذة عن المنتجات والخدمات"
            rows={2}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            placeholder="تفاصيل المنتجات، الصيانة، والتوصيل للمحافظات *"
            className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
          />

          <MapLocationPicker
            entityType="supplier"
            governorate={governorate}
            value={coords}
            onChange={setCoords}
            label="حدد موقع المعرض أو المكتب على الخريطة (اسحب الدبوس أو اضغط على المكان)"
          />

          {err && (
            <p className="text-xs text-[#8E1B1B]" role="alert">
              {err}
            </p>
          )}
          <button
            type="submit"
            className="w-full min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414]"
          >
            إرسال طلب التسجيل (3 أشهر مجاناً بعد الموافقة)
          </button>
        </form>
      )}

      {/* VIEW TOGGLE (MAP / LIST) + NEAREST TO ME + RADIUS FILTER */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="طريقة عرض المجهّزين"
            className="inline-flex items-center p-1 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#8E1B1B] text-white'
                  : 'text-[#2A1A14] hover:text-[#8E1B1B]'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              <span>خريطة</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#8E1B1B] text-white'
                  : 'text-[#2A1A14] hover:text-[#8E1B1B]'
              }`}
            >
              <List className="w-4 h-4" />
              <span>قائمة ({proximityData.items.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="suppliers-nearest-btn"
              onClick={handleLocateNearest}
              disabled={locatingUser}
              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                userCoords
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#F6EDE0] text-[#2A1A14] border-[#C49A3F] hover:bg-[#efe1cc]'
              }`}
            >
              {locatingUser ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span>{userCoords ? 'تم تحديد الأقرب لك' : 'الأقرب لي'}</span>
            </button>
            {userCoords && (
              <button
                type="button"
                aria-label="إلغاء تحديد الموقع"
                onClick={() => {
                  setUserCoords(null);
                  setRadiusKm('all');
                }}
                className="min-w-[40px] min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white text-[#7A675C] hover:text-[#8E1B1B] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {userCoords && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6D8C6]/70">
            <span className="text-[11px] font-semibold text-[#7A675C] me-1">نطاق المسافة:</span>
            {PROXIMITY_RADIUS_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setRadiusKm(opt.value)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                  radiusKm === opt.value
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {geoError && (
          <p
            role="alert"
            className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 border border-[#8E1B1B]/20 rounded-xl px-3 py-2"
          >
            {geoError}
          </p>
        )}
      </section>

      {/* Category & Governorate Filters (apply to both Map and List) */}
      <div className="space-y-2">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {['الكل', ...SUPPLIER_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${
                catFilter === cat
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <select
          aria-label="تصفية المجهزين حسب المحافظة"
          value={govFilter}
          onChange={(e) => setGovFilter(e.target.value as IraqiGovernorate | 'الكل')}
          className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-xs font-semibold"
        >
          <option value="الكل">كل المحافظات العراقية</option>
          {IRAQI_GOVERNORATES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {/* Nearest Available Fallback when radius yields zero matches */}
      {proximityData.items.length === 0 && proximityData.nearestFallback && (
        <div
          data-testid="suppliers-nearest-fallback"
          className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-4 space-y-2.5"
        >
          <div className="text-xs font-bold text-[#8E1B1B]">
            لا يوجد مجهّزون ضمن نطاق {radiusKm} كم — أقرب مجهّز متاح:
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-heading text-sm font-bold text-[#2A1A14]">
                {proximityData.nearestFallback.item.name}
              </div>
              <div className="text-xs text-[#7A675C]">
                {proximityData.nearestFallback.item.category} ·{' '}
                {proximityData.nearestFallback.item.governorate} ·{' '}
                <strong className="text-[#8E1B1B]">
                  يبعد {proximityData.nearestFallback.distanceLabel}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openSupplier(proximityData.nearestFallback!.item.id)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
              >
                فتح الصفحة
              </button>
              {proximityData.nearestFallback.hasValidLocation && (
                <a
                  href={buildGoogleDirectionsUrl({
                    lat: proximityData.nearestFallback.item.lat as number,
                    lng: proximityData.nearestFallback.item.lng as number,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#8E1B1B]" />
                  <span>الاتجاهات</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REGISTERED SUPPLIERS MAP (MAP VIEW) */}
      {viewMode === 'map' && (
        <RegisteredPlacesMap
          entityType="supplier"
          title="خريطة المجهّزين في العراق"
          subtitle="اضغط على أي دبوس ذهبي لعرض الفئة، المسافة، فتح الصفحة، أو الاتجاهات"
          governorate={govFilter}
          places={mapPlaces}
          userCoords={userCoords}
          onOpenPlace={(id) => openSupplier(id)}
          testId="osm-suppliers-map"
        />
      )}

      {/* Approved Suppliers List (LIST VIEW) */}
      {viewMode === 'list' &&
        (proximityData.items.length === 0 ? (
          <EmptyState
            title={
              proximityData.radiusApplied
                ? `لا يوجد مجهّزون ضمن نطاق ${radiusKm} كم`
                : 'لا يوجد مجهّزون مطابقون حالياً'
            }
            actionLabel={proximityData.radiusApplied ? 'عرض كل العراق' : undefined}
            onAction={proximityData.radiusApplied ? () => setRadiusKm('all') : undefined}
          />
        ) : (
          <div className="space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
              المجهّزون في العراق ({proximityData.items.length})
            </h3>
            {proximityData.items.map(({ item: s, hasValidLocation, distanceLabel }) => {
              const posts = s.posts || [];
              const latestPost = posts[0];
              const cardClaimed = getEffectivePlaceOwnership(s) === 'claimed';
              return (
                <div
                  key={s.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5 hover:border-[#C49A3F] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => openSupplier(s.id)}
                    className="w-full text-start space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-[#8E1B1B]">{s.category}</span>
                          {distanceLabel && (
                            <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[10px] font-bold tabular-nums">
                              يبعد {distanceLabel}
                            </span>
                          )}
                          {!hasValidLocation && (
                            <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0] text-[#7A675C] text-[10px] font-semibold">
                              الموقع غير محدد
                            </span>
                          )}
                          {posts.length > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F] text-[10px] font-bold">
                              {posts.length} عروض ومنتجات
                            </span>
                          )}
                        </div>
                        <h3 className="font-heading text-base font-bold text-[#2A1A14] mt-0.5 flex items-center gap-1.5">
                          <span>{s.name}</span>
                          {cardClaimed && <BadgeCheck className="w-4 h-4 text-[#8E1B1B] shrink-0" />}
                        </h3>
                      </div>
                      <ChevronLeft className="w-5 h-5 text-[#7A675C] shrink-0" />
                    </div>

                    {s.about && (
                      <p className="text-xs text-[#2A1A14]/85 leading-relaxed line-clamp-2">{s.about}</p>
                    )}

                    {latestPost && (
                      <div className="p-2.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/50 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-[#2A1A14]">
                          <strong className="text-[#8E1B1B]">{latestPost.type}:</strong> {latestPost.title}
                        </span>
                        {latestPost.priceIQD ? (
                          <span className="text-[#8E1B1B] font-bold shrink-0 tabular-nums">
                            {formatIQD(latestPost.priceIQD)}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A675C] pt-2 border-t border-[#E6D8C6]/70">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {s.governorate}
                      {s.address ? ` – ${s.address}` : ''}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {s.contact && (
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                          {s.contact}
                        </span>
                      )}
                      {hasValidLocation && (
                        <a
                          href={buildGoogleDirectionsUrl({ lat: s.lat as number, lng: s.lng as number })}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-2.5 rounded-lg bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#efe1cc]"
                        >
                          <Navigation className="w-3.5 h-3.5 text-[#8E1B1B]" />
                          <span>الاتجاهات</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
};
