import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  Coffee,
  Edit3,
  ImagePlus,
  KeyRound,
  MessageSquare,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Stamp,
  Store,
  Trash2,
  Trophy,
  Truck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BREW_METHODS, CAFE_TYPES, IRAQI_GOVERNORATES, SUPPLIER_CATEGORIES } from '../../lib/constants';
import { formatIQD, sortRoasteriesSponsorFirst } from '../../lib/coffeeLogic';
import { formatBaghdadDateTime } from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { getEffectivePlaceOwnership, getPlaceOwnershipVisitorLabel } from '../../lib/ownershipLogic';
import {
  BrewMethod,
  Cafe,
  CafeType,
  CommunityPost,
  Contest,
  Crop,
  EventItem,
  IraqiGovernorate,
  JobPosting,
  Lesson,
  ListingStatus,
  MemberLevel,
  PassportStamp,
  PlaceEntityType,
  Recipe,
  Roastery,
  Supplier,
  SupplierCategory,
  UsedListing,
} from '../../types';
import { isValidIraqCoords } from '../../config/mapConfig';
import { MapLocationPicker } from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';
import { AdminPlaceOwnershipModal } from './AdminPlaceOwnershipModal';
import { AdminGrindersManager } from './AdminGrindersManager';
import { CropForm } from './CropForm';

type SectionKey =
  | 'cafes'
  | 'market'
  | 'suppliers'
  | 'roasteries'
  | 'visit_stamps'
  | 'grinders'
  | 'events_contests'
  | 'community_jobs';

const InlineDeleteControl: React.FC<{
  itemLabel: string;
  busy?: boolean;
  onConfirm: () => Promise<void> | void;
}> = ({ itemLabel, busy, onConfirm }) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          aria-label={`تأكيد حذف ${itemLabel}`}
          onClick={async () => {
            await onConfirm();
            setConfirming(false);
          }}
          className="min-h-[38px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-50"
        >
          تأكيد الحذف
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setConfirming(false)}
          className="min-h-[38px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
        >
          إلغاء
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`حذف ${itemLabel}`}
      onClick={() => setConfirming(true)}
      className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-[#8E1B1B] hover:bg-[#FBEAEA] text-xs font-semibold inline-flex items-center gap-1"
    >
      <Trash2 className="w-3.5 h-3.5" />
      <span>حذف</span>
    </button>
  );
};

const statusBadge = (status?: string) => {
  switch (status) {
    case 'approved':
      return { text: 'منشور', cls: 'bg-[#E6F4EA] text-[#1E6B3A] border-[#1E6B3A]/25' };
    case 'draft':
      return { text: 'مسودة', cls: 'bg-[#F6EDE0] text-[#6F4F0F] border-[#C49A3F]/50' };
    case 'pending':
      return { text: 'قيد المراجعة', cls: 'bg-[#FFF5DC] text-[#8E5B00] border-[#C49A3F]/40' };
    case 'sold':
      return { text: 'تم البيع', cls: 'bg-[#F6EDE0] text-[#7A675C] border-[#E6D8C6]' };
    case 'rejected':
      return { text: 'مرفوض', cls: 'bg-[#FBEAEA] text-[#8E1B1B] border-[#8E1B1B]/25' };
    default:
      return { text: 'منشور', cls: 'bg-[#E6F4EA] text-[#1E6B3A] border-[#1E6B3A]/25' };
  }
};

export const AdminContentManager: React.FC = () => {
  const {
    adminProfile,
    hasAdminPerm,
    members,
    cafes,
    marketListings,
    suppliers,
    roasteries,
    crops,
    events,
    contests,
    lessons,
    posts,
    recipes,
    grinders,
    jobs,
    visitVerifications,
    adminUpdateCafe,
    adminDeleteCafe,
    adminUpdateMarketListing,
    adminDeleteMarketListing,
    adminUpdateSupplier,
    adminDeleteSupplier,
    updateRoastery,
    adminDeleteRoastery,
    addCrop,
    updateCrop,
    adminDeleteCrop,
    adminUpdateEvent,
    adminDeleteEvent,
    adminUpdateContest,
    adminDeleteContest,
    adminUpdateLesson,
    adminDeleteLesson,
    adminUpdatePost,
    deletePost,
    updateRecipe,
    deleteRecipe,
    adminUpdateJob,
    adminDeleteJob,
    adminFetchMemberPlaceStamps,
    adminRevokeVisitStamp,
  } = useApp();

  const availableSections = useMemo(() => {
    const list: { key: SectionKey; label: string; count: number; icon: React.ReactNode }[] = [];
    if (hasAdminPerm('manage_cafes')) {
      list.push({ key: 'cafes', label: 'الكافيهات', count: cafes.length, icon: <Coffee className="w-3.5 h-3.5" /> });
    }
    if (hasAdminPerm('manage_market')) {
      list.push({
        key: 'market',
        label: 'سوق المستعمل',
        count: marketListings.length,
        icon: <ShoppingBag className="w-3.5 h-3.5" />,
      });
    }
    if (hasAdminPerm('manage_suppliers')) {
      list.push({
        key: 'suppliers',
        label: 'المجهّزون',
        count: suppliers.length,
        icon: <Truck className="w-3.5 h-3.5" />,
      });
    }
    if (hasAdminPerm('manage_roasteries')) {
      list.push({
        key: 'roasteries',
        label: 'المحامص والمحاصيل',
        count: roasteries.length + crops.length,
        icon: <Store className="w-3.5 h-3.5" />,
      });
    }
    if (hasAdminPerm('manage_cafes') || hasAdminPerm('manage_roasteries')) {
      list.push({
        key: 'visit_stamps',
        label: 'أختام الزيارات',
        count: visitVerifications.filter((v) => v.hasVerifiedVisit).length,
        icon: <Stamp className="w-3.5 h-3.5" />,
      });
    }
    if (hasAdminPerm('manage_content')) {
      list.push({
        key: 'grinders',
        label: 'الطواحين',
        count: grinders.length,
        icon: <Settings2 className="w-3.5 h-3.5" />,
      });
      list.push({
        key: 'events_contests',
        label: 'الفعاليات والمسابقات والدروس',
        count: events.length + contests.length + lessons.length,
        icon: <Calendar className="w-3.5 h-3.5" />,
      });
      list.push({
        key: 'community_jobs',
        label: 'المنشورات والوصفات والوظائف',
        count: posts.length + recipes.length + jobs.length,
        icon: <MessageSquare className="w-3.5 h-3.5" />,
      });
    }
    return list;
  }, [
    hasAdminPerm,
    cafes.length,
    marketListings.length,
    suppliers.length,
    roasteries.length,
    crops.length,
    visitVerifications,
    grinders.length,
    events.length,
    contests.length,
    lessons.length,
    posts.length,
    recipes.length,
    jobs.length,
  ]);

  const [section, setSection] = useState<SectionKey>(availableSections[0]?.key || 'cafes');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Visit stamps expansion & revocation state (11.ج)
  const [expandedVerificationId, setExpandedVerificationId] = useState<string | null>(null);
  const [loadedPlaceStamps, setLoadedPlaceStamps] = useState<Record<string, PassportStamp[]>>({});
  const [loadingStampsForId, setLoadingStampsForId] = useState<string | null>(null);

  // Active inline editor state (one item at a time for clarity)
  const [editingCafe, setEditingCafe] = useState<Cafe | null>(null);
  const [cafePhotoUploading, setCafePhotoUploading] = useState(false);
  const [editingMarket, setEditingMarket] = useState<UsedListing | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [editingRoastery, setEditingRoastery] = useState<Roastery | null>(null);
  const [roasteryUploading, setRoasteryUploading] = useState<'logo' | 'cover' | null>(null);
  const [editingCrop, setEditingCrop] = useState<Crop | null>(null);
  const [showAddCropForm, setShowAddCropForm] = useState(false);
  const [newCropRoasteryId, setNewCropRoasteryId] = useState('');
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingContest, setEditingContest] = useState<Contest | null>(null);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [editingJob, setEditingJob] = useState<JobPosting | null>(null);
  const [ownershipModalTarget, setOwnershipModalTarget] = useState<{
    entityType: PlaceEntityType;
    place: Cafe | Supplier | Roastery;
  } | null>(null);

  useEffect(() => {
    if (availableSections.length > 0 && !availableSections.some((s) => s.key === section)) {
      setSection(availableSections[0].key);
    }
  }, [availableSections, section]);

  const q = query.trim().toLowerCase();

  const filteredCafes = useMemo(
    () =>
      cafes.filter((c) => {
        if (statusFilter !== 'all' && (c.status || 'approved') !== statusFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.governorate.toLowerCase().includes(q) ||
          c.neighborhood.toLowerCase().includes(q) ||
          c.specialty.toLowerCase().includes(q)
        );
      }),
    [cafes, statusFilter, q]
  );

  const filteredMarket = useMemo(
    () =>
      marketListings.filter((u) => {
        if (statusFilter !== 'all' && u.status !== statusFilter) return false;
        if (!q) return true;
        return (
          u.title.toLowerCase().includes(q) ||
          u.governorate.toLowerCase().includes(q) ||
          u.description.toLowerCase().includes(q)
        );
      }),
    [marketListings, statusFilter, q]
  );

  const filteredSuppliers = useMemo(
    () =>
      suppliers.filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.governorate.toLowerCase().includes(q)
        );
      }),
    [suppliers, statusFilter, q]
  );

  const filteredRoasteries = useMemo(
    () =>
      sortRoasteriesSponsorFirst(
        roasteries.filter((r) => {
          if (statusFilter !== 'all' && r.status !== statusFilter) return false;
          if (!q) return true;
          return r.name.toLowerCase().includes(q) || r.city.toLowerCase().includes(q);
        })
      ),
    [roasteries, statusFilter, q]
  );

  const sortedRoasteriesForSelect = useMemo(
    () => sortRoasteriesSponsorFirst(roasteries),
    [roasteries]
  );

  const filteredCrops = useMemo(
    () =>
      crops.filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.origin || '').toLowerCase().includes(q) ||
          (c.region || '').toLowerCase().includes(q) ||
          (c.process || '').toLowerCase().includes(q) ||
          (c.variety || '').toLowerCase().includes(q)
        );
      }),
    [crops, q]
  );

  const memberName = (memberId?: string) =>
    members.find((m) => m.id === memberId)?.fullName || 'عضو';

  if (availableSections.length === 0) {
    return (
      <EmptyState
        title="لا توجد أقسام محتوى ضمن صلاحياتك"
        description="تواصل مع الإدارة العليا لمنحك صلاحية إدارة أحد أقسام المحتوى."
      />
    );
  }

  return (
    <section data-testid="admin-content-manager" className="space-y-4">
      {/* Section selector */}
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {availableSections.map((sec) => {
            const active = section === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => {
                  setSection(sec.key);
                  setStatusFilter('all');
                  setQuery('');
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6] hover:bg-[#F6EDE0]'
                }`}
              >
                {sec.icon}
                <span>{sec.label}</span>
                <span className={`text-[11px] tabular-nums ${active ? 'text-[#F6EDE0]' : 'text-[#7A675C]'}`}>
                  ({sec.count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + status filter (hidden for grinders which has its own rich toolbar) */}
        {section !== 'grinders' && (
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                aria-label="بحث في العناصر"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث بالاسم، العنوان، أو المحافظة..."
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white ps-9 pe-3 text-xs"
              />
            </div>
            {(section === 'cafes' || section === 'market' || section === 'suppliers' || section === 'roasteries') && (
              <select
                aria-label="تصفية حسب الحالة"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold text-[#2A1A14]"
              >
                <option value="all">كل الحالات</option>
                <option value="approved">المنشورة</option>
                <option value="draft">المسودات</option>
                <option value="pending">قيد المراجعة</option>
                {section === 'market' && <option value="sold">المباعة</option>}
                <option value="rejected">المرفوضة</option>
              </select>
            )}
          </div>
        )}
      </div>

      {/* GRINDERS MANAGER (Phase 5 — manage_content) */}
      {section === 'grinders' && hasAdminPerm('manage_content') && (
        <AdminGrindersManager />
      )}

      {/* 1. CAFES MANAGER */}
      {section === 'cafes' && (
        <div className="space-y-3">
          {filteredCafes.length === 0 ? (
            <EmptyState title="لا توجد كافيهات مطابقة" description="عدّل البحث أو الفلتر لعرض الكافيهات." />
          ) : (
            filteredCafes.map((cafe) => {
              const isEditing = editingCafe?.id === cafe.id;
              const badge = statusBadge(cafe.status);
              return (
                <div
                  key={cafe.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                >
                  {isEditing && editingCafe ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (editingCafe.name.trim().length < 2) return;
                        setBusyId(cafe.id);
                        const ok = await adminUpdateCafe(cafe.id, {
                          name: editingCafe.name.trim(),
                          governorate: editingCafe.governorate,
                          neighborhood: editingCafe.neighborhood.trim(),
                          specialty: editingCafe.specialty.trim(),
                          cafeType: editingCafe.cafeType,
                          publicPhone: editingCafe.publicPhone?.trim() || '',
                          parentCafeId: editingCafe.parentCafeId || '',
                          about: editingCafe.about.trim(),
                          instagram: editingCafe.instagram?.trim() || '',
                          photo: editingCafe.photo || '',
                          photoThumb: editingCafe.photoThumb || '',
                          status: editingCafe.status || 'approved',
                          ...(adminProfile.isSuperAdmin
                            ? { plan: editingCafe.plan || 'free' }
                            : {}),
                          ...(isValidIraqCoords(editingCafe.lat, editingCafe.lng)
                            ? { lat: Number(editingCafe.lat), lng: Number(editingCafe.lng) }
                            : {}),
                        });
                        setBusyId(null);
                        if (ok) setEditingCafe(null);
                      }}
                      className="space-y-2.5"
                    >
                      <div className="text-xs font-bold text-[#8E1B1B]">تعديل بيانات الكافيه</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          aria-label="اسم الكافيه"
                          required
                          minLength={2}
                          value={editingCafe.name}
                          onChange={(e) => setEditingCafe({ ...editingCafe, name: e.target.value })}
                          placeholder="اسم الكافيه"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <select
                          aria-label="محافظة الكافيه"
                          value={editingCafe.governorate}
                          onChange={(e) =>
                            setEditingCafe({ ...editingCafe, governorate: e.target.value as IraqiGovernorate })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          {IRAQI_GOVERNORATES.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                        <input
                          aria-label="المنطقة أو الحي"
                          value={editingCafe.neighborhood}
                          onChange={(e) => setEditingCafe({ ...editingCafe, neighborhood: e.target.value })}
                          placeholder="المنطقة / الحي"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <select
                          aria-label="نوع الكافيه"
                          value={editingCafe.cafeType || ''}
                          onChange={(e) =>
                            setEditingCafe({
                              ...editingCafe,
                              cafeType: (e.target.value || undefined) as CafeType | undefined,
                            })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          <option value="">نوع الكافيه (اختياري)</option>
                          {CAFE_TYPES.map((ct) => (
                            <option key={ct} value={ct}>{ct}</option>
                          ))}
                        </select>
                        <input
                          aria-label="التخصص"
                          value={editingCafe.specialty}
                          onChange={(e) => setEditingCafe({ ...editingCafe, specialty: e.target.value })}
                          placeholder="تخصص الكافيه (مثال: قهوة مختصة وتقطير)"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <input
                          aria-label="هاتف الكافيه للزبائن والتوصيل"
                          dir="ltr"
                          value={editingCafe.publicPhone || ''}
                          onChange={(e) => setEditingCafe({ ...editingCafe, publicPhone: e.target.value })}
                          placeholder="هاتف عام للزبائن (0770XXXXXXX)"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                        />
                        <input
                          aria-label="حساب إنستغرام"
                          dir="ltr"
                          value={editingCafe.instagram || ''}
                          onChange={(e) => setEditingCafe({ ...editingCafe, instagram: e.target.value })}
                          placeholder="@instagram"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                        />
                        <select
                          aria-label="ربط بفرع رئيسي"
                          value={editingCafe.parentCafeId || ''}
                          onChange={(e) =>
                            setEditingCafe({ ...editingCafe, parentCafeId: e.target.value || undefined })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          <option value="">فرع مستقل (بدون ربط)</option>
                          {cafes
                            .filter((other) => other.id !== editingCafe.id && !other.parentCafeId)
                            .map((other) => (
                              <option key={other.id} value={other.id}>
                                فرع تابع لـ: {other.name} ({other.governorate})
                              </option>
                            ))}
                        </select>
                        <select
                          aria-label="حالة الكافيه"
                          value={editingCafe.status || 'approved'}
                          onChange={(e) =>
                            setEditingCafe({
                              ...editingCafe,
                              status: e.target.value as NonNullable<Cafe['status']>,
                            })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs sm:col-span-2"
                        >
                          <option value="approved">منشور</option>
                          <option value="draft">مسودة</option>
                          <option value="pending">قيد المراجعة</option>
                          <option value="rejected">مرفوض</option>
                        </select>
                        {adminProfile.isSuperAdmin && (
                          <div className="sm:col-span-2 p-2.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/50 space-y-1">
                            <label className="block text-[11px] font-bold text-[#6F4F0F]">
                              باقة الكافيه (للسوبر أدمن فقط)
                            </label>
                            <select
                              aria-label="باقة الكافيه"
                              value={editingCafe.plan || 'free'}
                              onChange={(e) =>
                                setEditingCafe({
                                  ...editingCafe,
                                  plan: e.target.value as 'free' | 'premium',
                                })
                              }
                              className="w-full min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            >
                              <option value="free">مجاني (free)</option>
                              <option value="premium">مميز (premium)</option>
                            </select>
                            <p className="text-[10px] text-[#7A675C]">
                              حقل تحضيري للمستقبل فقط — لا يؤثر حالياً على أي ميزة أو على ترتيب أفضل 10 كافيهات.
                            </p>
                          </div>
                        )}
                      </div>
                      <textarea
                        aria-label="نبذة عن الكافيه"
                        rows={2}
                        value={editingCafe.about}
                        onChange={(e) => setEditingCafe({ ...editingCafe, about: e.target.value })}
                        placeholder="نبذة عن الكافيه"
                        className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                      />

                      {/* Rule ب.11: Cafe photo upload / preview / remove in Admin Cafe Edit Form */}
                      <div className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2">
                        <span className="block text-[11px] font-bold text-[#2A1A14]">صورة الكافيه</span>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                            <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                            <span>
                              {cafePhotoUploading
                                ? 'جاري رفع الصورة...'
                                : editingCafe.photo
                                ? 'تغيير الصورة'
                                : 'رفع صورة الكافيه'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={cafePhotoUploading}
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setCafePhotoUploading(true);
                                try {
                                  const uploaded = await uploadImageToBlob(f, {
                                    entityType: 'cafe',
                                    entityId: editingCafe.id,
                                  });
                                  setEditingCafe((prev) =>
                                    prev
                                      ? { ...prev, photo: uploaded.url, photoThumb: uploaded.thumbUrl }
                                      : prev
                                  );
                                } catch (err) {
                                  console.error('Admin cafe photo upload failed:', err);
                                } finally {
                                  setCafePhotoUploading(false);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          {editingCafe.photo && (
                            <>
                              <img
                                src={editingCafe.photoThumb || editingCafe.photo}
                                alt={`معاينة صورة ${editingCafe.name}`}
                                className="w-16 h-12 rounded-lg object-cover border border-[#E6D8C6]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCafe({ ...editingCafe, photo: '', photoThumb: '' })
                                }
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>إزالة</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <MapLocationPicker
                        entityType="cafe"
                        governorate={editingCafe.governorate}
                        value={
                          isValidIraqCoords(editingCafe.lat, editingCafe.lng)
                            ? { lat: editingCafe.lat as number, lng: editingCafe.lng as number }
                            : null
                        }
                        onChange={(c) => setEditingCafe({ ...editingCafe, lat: c.lat, lng: c.lng })}
                        label="تعديل موقع الكافيه على الخريطة"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={busyId === cafe.id || cafePhotoUploading}
                          className="min-h-[40px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>حفظ التعديلات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCafe(null)}
                          className="min-h-[40px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C] inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>إلغاء</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#2A1A14]">{cafe.name}</span>
                          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                              getEffectivePlaceOwnership(cafe) === 'claimed'
                                ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                                : 'bg-[#F6EDE0] text-[#7A675C]'
                            }`}
                          >
                            {getPlaceOwnershipVisitorLabel(cafe).label}
                          </span>
                          {!isValidIraqCoords(cafe.lat, cafe.lng) && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[10px] font-semibold text-[#7A675C]">
                              الموقع غير محدد
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7A675C]">
                          {[cafe.governorate, cafe.neighborhood, cafe.cafeType || cafe.specialty]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        {cafe.about && <p className="text-xs text-[#2A1A14]/80 line-clamp-2">{cafe.about}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {cafe.status === 'draft' && (
                          <button
                            type="button"
                            disabled={busyId === cafe.id}
                            onClick={async () => {
                              setBusyId(cafe.id);
                              await adminUpdateCafe(cafe.id, { status: 'approved' });
                              setBusyId(null);
                            }}
                            className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>نشر</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOwnershipModalTarget({ entityType: 'cafe', place: cafe })}
                          className="min-h-[38px] px-3 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/60 text-[#6F4F0F] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>الملكية والسجل</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`تعديل ${cafe.name}`}
                          onClick={() => setEditingCafe({ ...cafe })}
                          className="min-h-[38px] px-3 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[#2A1A14] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                          <span>تعديل</span>
                        </button>
                        <InlineDeleteControl
                          itemLabel={cafe.name}
                          busy={busyId === cafe.id}
                          onConfirm={async () => {
                            setBusyId(cafe.id);
                            await adminDeleteCafe(cafe.id);
                            setBusyId(null);
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. USED MARKET MANAGER */}
      {section === 'market' && (
        <div className="space-y-3">
          {filteredMarket.length === 0 ? (
            <EmptyState title="لا توجد إعلانات مطابقة" description="عدّل البحث أو الفلتر لعرض إعلانات السوق." />
          ) : (
            filteredMarket.map((item) => {
              const isEditing = editingMarket?.id === item.id;
              const badge = statusBadge(item.status);
              return (
                <div
                  key={item.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                >
                  {isEditing && editingMarket ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (editingMarket.title.trim().length < 4 || editingMarket.description.trim().length < 8) return;
                        setBusyId(item.id);
                        const ok = await adminUpdateMarketListing(item.id, {
                          title: editingMarket.title.trim(),
                          priceIQD: Math.max(5000, Number(editingMarket.priceIQD) || 5000),
                          governorate: editingMarket.governorate,
                          contact: editingMarket.contact.trim(),
                          description: editingMarket.description.trim(),
                          status: editingMarket.status,
                        });
                        setBusyId(null);
                        if (ok) setEditingMarket(null);
                      }}
                      className="space-y-2.5"
                    >
                      <div className="text-xs font-bold text-[#8E1B1B]">تعديل إعلان المستعمل</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          aria-label="عنوان الإعلان"
                          required
                          minLength={4}
                          value={editingMarket.title}
                          onChange={(e) => setEditingMarket({ ...editingMarket, title: e.target.value })}
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <input
                          aria-label="السعر بالدينار العراقي"
                          type="number"
                          min={5000}
                          step={5000}
                          value={editingMarket.priceIQD}
                          onChange={(e) =>
                            setEditingMarket({ ...editingMarket, priceIQD: Number(e.target.value) || 0 })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
                        />
                        <select
                          aria-label="محافظة الإعلان"
                          value={editingMarket.governorate}
                          onChange={(e) =>
                            setEditingMarket({ ...editingMarket, governorate: e.target.value as IraqiGovernorate })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          {IRAQI_GOVERNORATES.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                        <select
                          aria-label="حالة الإعلان"
                          value={editingMarket.status}
                          onChange={(e) =>
                            setEditingMarket({ ...editingMarket, status: e.target.value as ListingStatus })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          <option value="approved">منشور</option>
                          <option value="draft">مسودة</option>
                          <option value="pending">قيد المراجعة</option>
                          <option value="sold">تم البيع</option>
                          <option value="rejected">مرفوض</option>
                        </select>
                      </div>
                      <input
                        aria-label="وسيلة التواصل"
                        value={editingMarket.contact}
                        onChange={(e) => setEditingMarket({ ...editingMarket, contact: e.target.value })}
                        placeholder="وسيلة التواصل"
                        className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                      />
                      <textarea
                        aria-label="وصف الجهاز"
                        required
                        minLength={8}
                        rows={2}
                        value={editingMarket.description}
                        onChange={(e) => setEditingMarket({ ...editingMarket, description: e.target.value })}
                        className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={busyId === item.id}
                          className="min-h-[40px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>حفظ التعديلات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMarket(null)}
                          className="min-h-[40px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#2A1A14]">{item.title}</span>
                          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">
                            {formatIQD(item.priceIQD)}
                          </span>
                        </div>
                        <div className="text-xs text-[#7A675C]">
                          {item.governorate} · البائع: {memberName(item.sellerId)} · {item.contact}
                        </div>
                        <p className="text-xs text-[#2A1A14]/80 line-clamp-2">{item.description}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {item.status === 'draft' && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={async () => {
                              setBusyId(item.id);
                              await adminUpdateMarketListing(item.id, { status: 'approved' });
                              setBusyId(null);
                            }}
                            className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>نشر</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`تعديل ${item.title}`}
                          onClick={() => setEditingMarket({ ...item })}
                          className="min-h-[38px] px-3 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[#2A1A14] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                          <span>تعديل</span>
                        </button>
                        <InlineDeleteControl
                          itemLabel={item.title}
                          busy={busyId === item.id}
                          onConfirm={async () => {
                            setBusyId(item.id);
                            await adminDeleteMarketListing(item.id);
                            setBusyId(null);
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3. SUPPLIERS MANAGER */}
      {section === 'suppliers' && (
        <div className="space-y-3">
          {filteredSuppliers.length === 0 ? (
            <EmptyState title="لا يوجد مجهّزون مطابقون" description="عدّل البحث أو الفلتر لعرض المجهّزين." />
          ) : (
            filteredSuppliers.map((sup) => {
              const isEditing = editingSupplier?.id === sup.id;
              const badge = statusBadge(sup.status);
              return (
                <div
                  key={sup.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                >
                  {isEditing && editingSupplier ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (editingSupplier.name.trim().length < 2) return;
                        setBusyId(sup.id);
                        const ok = await adminUpdateSupplier(sup.id, {
                          name: editingSupplier.name.trim(),
                          category: editingSupplier.category,
                          governorate: editingSupplier.governorate,
                          address: editingSupplier.address?.trim() || '',
                          contact: editingSupplier.contact.trim(),
                          about: editingSupplier.about.trim(),
                          status: editingSupplier.status,
                          ...(isValidIraqCoords(editingSupplier.lat, editingSupplier.lng)
                            ? { lat: Number(editingSupplier.lat), lng: Number(editingSupplier.lng) }
                            : {}),
                        });
                        setBusyId(null);
                        if (ok) setEditingSupplier(null);
                      }}
                      className="space-y-2.5"
                    >
                      <div className="text-xs font-bold text-[#8E1B1B]">تعديل بيانات المجهّز</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          aria-label="اسم المجهّز"
                          required
                          minLength={2}
                          value={editingSupplier.name}
                          onChange={(e) => setEditingSupplier({ ...editingSupplier, name: e.target.value })}
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <select
                          aria-label="تصنيف المجهّز"
                          value={editingSupplier.category}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, category: e.target.value as SupplierCategory })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          {SUPPLIER_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                        <select
                          aria-label="محافظة المجهّز"
                          value={editingSupplier.governorate}
                          onChange={(e) =>
                            setEditingSupplier({
                              ...editingSupplier,
                              governorate: e.target.value as IraqiGovernorate,
                            })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          {IRAQI_GOVERNORATES.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                        <select
                          aria-label="حالة المجهّز"
                          value={editingSupplier.status}
                          onChange={(e) =>
                            setEditingSupplier({ ...editingSupplier, status: e.target.value as Supplier['status'] })
                          }
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        >
                          <option value="approved">منشور</option>
                          <option value="draft">مسودة</option>
                          <option value="pending">قيد المراجعة</option>
                          <option value="rejected">مرفوض</option>
                        </select>
                        <input
                          aria-label="العنوان"
                          value={editingSupplier.address || ''}
                          onChange={(e) => setEditingSupplier({ ...editingSupplier, address: e.target.value })}
                          placeholder="العنوان"
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                        />
                        <input
                          aria-label="رقم التواصل"
                          dir="ltr"
                          value={editingSupplier.contact}
                          onChange={(e) => setEditingSupplier({ ...editingSupplier, contact: e.target.value })}
                          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
                        />
                      </div>
                      <textarea
                        aria-label="نبذة عن المجهّز"
                        rows={2}
                        value={editingSupplier.about}
                        onChange={(e) => setEditingSupplier({ ...editingSupplier, about: e.target.value })}
                        className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                      />
                      <MapLocationPicker
                        entityType="supplier"
                        governorate={editingSupplier.governorate}
                        value={
                          isValidIraqCoords(editingSupplier.lat, editingSupplier.lng)
                            ? { lat: editingSupplier.lat as number, lng: editingSupplier.lng as number }
                            : null
                        }
                        onChange={(c) => setEditingSupplier({ ...editingSupplier, lat: c.lat, lng: c.lng })}
                        label="تعديل موقع المجهّز على الخريطة"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={busyId === sup.id}
                          className="min-h-[40px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>حفظ التعديلات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSupplier(null)}
                          className="min-h-[40px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#2A1A14]">{sup.name}</span>
                          <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                              getEffectivePlaceOwnership(sup) === 'claimed'
                                ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                                : 'bg-[#F6EDE0] text-[#7A675C]'
                            }`}
                          >
                            {getPlaceOwnershipVisitorLabel(sup).label}
                          </span>
                          <span className="text-xs font-semibold text-[#8E1B1B]">{sup.category}</span>
                          {!isValidIraqCoords(sup.lat, sup.lng) && (
                            <span className="px-2 py-0.5 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[10px] font-semibold text-[#7A675C]">
                              الموقع غير محدد
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7A675C]">
                          {[sup.governorate, sup.address, sup.contact].filter(Boolean).join(' · ')}
                        </div>
                        {sup.about && <p className="text-xs text-[#2A1A14]/80 line-clamp-2">{sup.about}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {sup.status === 'draft' && (
                          <button
                            type="button"
                            disabled={busyId === sup.id}
                            onClick={async () => {
                              setBusyId(sup.id);
                              await adminUpdateSupplier(sup.id, { status: 'approved' });
                              setBusyId(null);
                            }}
                            className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>نشر</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOwnershipModalTarget({ entityType: 'supplier', place: sup })}
                          className="min-h-[38px] px-3 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/60 text-[#6F4F0F] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>الملكية والسجل</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`تعديل ${sup.name}`}
                          onClick={() => setEditingSupplier({ ...sup })}
                          className="min-h-[38px] px-3 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[#2A1A14] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                          <span>تعديل</span>
                        </button>
                        <InlineDeleteControl
                          itemLabel={sup.name}
                          busy={busyId === sup.id}
                          onConfirm={async () => {
                            setBusyId(sup.id);
                            await adminDeleteSupplier(sup.id);
                            setBusyId(null);
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. ROASTERIES & CROPS MANAGER */}
      {section === 'roasteries' && (
        <div className="space-y-4">
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">المحامص ({filteredRoasteries.length})</h3>
            {filteredRoasteries.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد محامص مطابقة.</p>
            ) : (
              filteredRoasteries.map((r) => {
                const isEditing = editingRoastery?.id === r.id;
                const badge = statusBadge(r.status);
                return (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2.5">
                    {isEditing && editingRoastery ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (editingRoastery.name.trim().length < 2) return;
                          setBusyId(r.id);
                          const ok = await updateRoastery(r.id, {
                            name: editingRoastery.name.trim(),
                            city: editingRoastery.city,
                            phone: editingRoastery.phone.trim(),
                            address: editingRoastery.address.trim(),
                            about: editingRoastery.about.trim(),
                            instagram: editingRoastery.instagram.trim(),
                            logoText: editingRoastery.logoText.trim(),
                            logoImage: editingRoastery.logoImage || '',
                            coverImage: editingRoastery.coverImage || '',
                            onlineOnly: Boolean(editingRoastery.onlineOnly),
                            ...(adminProfile.isSuperAdmin
                              ? { isOfficialSponsor: Boolean(editingRoastery.isOfficialSponsor) }
                              : {}),
                            status: editingRoastery.status,
                            ...(isValidIraqCoords(editingRoastery.lat, editingRoastery.lng)
                              ? { lat: Number(editingRoastery.lat), lng: Number(editingRoastery.lng) }
                              : {}),
                          });
                          setBusyId(null);
                          if (ok) setEditingRoastery(null);
                        }}
                        className="space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            aria-label="اسم المحمصة"
                            required
                            minLength={2}
                            value={editingRoastery.name}
                            onChange={(e) => setEditingRoastery({ ...editingRoastery, name: e.target.value })}
                            className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                          />
                          <select
                            aria-label="مدينة المحمصة"
                            value={editingRoastery.city}
                            onChange={(e) =>
                              setEditingRoastery({ ...editingRoastery, city: e.target.value as IraqiGovernorate })
                            }
                            className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                          >
                            {IRAQI_GOVERNORATES.map((g) => (
                              <option key={g} value={g}>{g}</option>
                            ))}
                          </select>
                          <input
                            aria-label="هاتف المحمصة"
                            dir="ltr"
                            value={editingRoastery.phone}
                            onChange={(e) => setEditingRoastery({ ...editingRoastery, phone: e.target.value })}
                            className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs text-left"
                          />
                          <select
                            aria-label="حالة المحمصة"
                            value={editingRoastery.status}
                            onChange={(e) =>
                              setEditingRoastery({
                                ...editingRoastery,
                                status: e.target.value as Roastery['status'],
                              })
                            }
                            className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                          >
                            <option value="approved">منشورة</option>
                            <option value="draft">مسودة</option>
                            <option value="pending">قيد المراجعة</option>
                            <option value="rejected">مرفوضة</option>
                          </select>
                        </div>
                        <input
                          aria-label="عنوان المحمصة"
                          value={editingRoastery.address}
                          onChange={(e) => setEditingRoastery({ ...editingRoastery, address: e.target.value })}
                          placeholder="العنوان"
                          className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                        />
                        <textarea
                          aria-label="نبذة عن المحمصة"
                          rows={2}
                          value={editingRoastery.about}
                          onChange={(e) => setEditingRoastery({ ...editingRoastery, about: e.target.value })}
                          className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                        />

                        {/* Online-only roastery toggle (preserves saved lat/lng) */}
                        <label className="flex items-start gap-2 p-2.5 rounded-lg bg-white border border-[#E6D8C6] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(editingRoastery.onlineOnly)}
                            onChange={(e) =>
                              setEditingRoastery({ ...editingRoastery, onlineOnly: e.target.checked })
                            }
                            className="mt-0.5 w-4 h-4 accent-[#8E1B1B] shrink-0"
                          />
                          <span className="text-xs text-[#2A1A14]">
                            <strong className="font-bold block">بيع أونلاين فقط</strong>
                            <span className="text-[11px] text-[#7A675C]">
                              يخفي ختم الزيارة ورمز QR والخريطة، ويبقي الإحداثيات المحفوظة دون حذف.
                            </span>
                          </span>
                        </label>

                        {/* Official Sponsor toggle — Super Admin only (Rule 10و) */}
                        {adminProfile.isSuperAdmin && (
                          <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2A1A14] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingRoastery.isOfficialSponsor)}
                              onChange={(e) =>
                                setEditingRoastery({ ...editingRoastery, isOfficialSponsor: e.target.checked })
                              }
                              className="w-4 h-4 accent-[#C49A3F]"
                            />
                            <Award className="w-4 h-4 text-[#C49A3F]" />
                            <span>الراعي الرسمي (تظهر أولاً في دليل المحامص — للإدارة العليا فقط)</span>
                          </label>
                        )}

                        {/* Logo & Cover Image Uploads */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] space-y-2">
                            <span className="block text-[11px] font-bold text-[#2A1A14]">الشعار</span>
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="min-h-[36px] px-3 rounded-lg border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                                <span>
                                  {roasteryUploading === 'logo'
                                    ? 'جاري الرفع...'
                                    : editingRoastery.logoImage
                                    ? 'تغيير الشعار'
                                    : 'رفع شعار'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    setRoasteryUploading('logo');
                                    try {
                                      const uploaded = await uploadImageToBlob(f, {
                                        entityType: 'roastery',
                                        entityId: editingRoastery.id,
                                        maxDimension: 600,
                                      });
                                      setEditingRoastery((prev) =>
                                        prev ? { ...prev, logoImage: uploaded.url } : prev
                                      );
                                    } finally {
                                      setRoasteryUploading(null);
                                      e.target.value = '';
                                    }
                                  }}
                                />
                              </label>
                              {editingRoastery.logoImage && (
                                <>
                                  <img
                                    src={editingRoastery.logoImage}
                                    alt="معاينة الشعار"
                                    className="w-10 h-10 rounded-lg bg-white p-1 object-contain border border-[#E6D8C6]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setEditingRoastery({ ...editingRoastery, logoImage: '' })}
                                    className="text-xs font-semibold text-[#8E1B1B]"
                                  >
                                    إزالة
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] space-y-2">
                            <span className="block text-[11px] font-bold text-[#2A1A14]">صورة الغلاف</span>
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="min-h-[36px] px-3 rounded-lg border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                                <ImagePlus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                                <span>
                                  {roasteryUploading === 'cover'
                                    ? 'جاري الرفع...'
                                    : editingRoastery.coverImage
                                    ? 'تغيير الغلاف'
                                    : 'رفع غلاف'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const f = e.target.files?.[0];
                                    if (!f) return;
                                    setRoasteryUploading('cover');
                                    try {
                                      const uploaded = await uploadImageToBlob(f, {
                                        entityType: 'roastery',
                                        entityId: editingRoastery.id,
                                      });
                                      setEditingRoastery((prev) =>
                                        prev ? { ...prev, coverImage: uploaded.url } : prev
                                      );
                                    } finally {
                                      setRoasteryUploading(null);
                                      e.target.value = '';
                                    }
                                  }}
                                />
                              </label>
                              {editingRoastery.coverImage && (
                                <>
                                  <img
                                    src={editingRoastery.coverImage}
                                    alt="معاينة الغلاف"
                                    className="w-16 h-10 rounded-lg object-cover border border-[#E6D8C6]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setEditingRoastery({ ...editingRoastery, coverImage: '' })}
                                    className="text-xs font-semibold text-[#8E1B1B]"
                                  >
                                    إزالة
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <MapLocationPicker
                          entityType="roastery"
                          governorate={editingRoastery.city}
                          value={
                            isValidIraqCoords(editingRoastery.lat, editingRoastery.lng)
                              ? { lat: editingRoastery.lat as number, lng: editingRoastery.lng as number }
                              : null
                          }
                          onChange={(coords) =>
                            setEditingRoastery({
                              ...editingRoastery,
                              lat: coords?.lat,
                              lng: coords?.lng,
                            })
                          }
                          label={
                            editingRoastery.onlineOnly
                              ? 'موقع المحمصة على الخريطة (اختياري — البيع أونلاين فقط)'
                              : 'موقع المحمصة على الخريطة (اختياري — لتفعيل ختم الزيارة)'
                          }
                        />

                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={busyId === r.id || roasteryUploading !== null}
                            className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                          >
                            حفظ
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRoastery(null)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                          >
                            إلغاء
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          {r.logoImage && (
                            <img
                              src={r.logoImage}
                              alt={`شعار ${r.name}`}
                              className="w-10 h-10 rounded-lg bg-white p-1 object-contain border border-[#E6D8C6] shrink-0"
                            />
                          )}
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#2A1A14]">{r.name}</span>
                              {r.onlineOnly && (
                                <span className="px-2 py-0.5 rounded-lg border border-[#E6D8C6] bg-[#F6EDE0] text-[#5A463B] text-[11px] font-bold inline-flex items-center gap-1">
                                  <ShoppingBag className="w-3 h-3 text-[#8E1B1B]" />
                                  البيع أونلاين
                                </span>
                              )}
                              {r.isOfficialSponsor && (
                                <span className="px-2 py-0.5 rounded-lg border border-[#C49A3F]/50 bg-[#FFF5DC] text-[#8E5B00] text-[11px] font-bold inline-flex items-center gap-1">
                                  <Award className="w-3 h-3" />
                                  الراعي الرسمي
                                </span>
                              )}
                              <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${badge.cls}`}>
                                {badge.text}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                  getEffectivePlaceOwnership(r) === 'claimed'
                                    ? 'bg-[#E6F4EA] text-[#1E6B3A]'
                                    : 'bg-white text-[#7A675C] border border-[#E6D8C6]'
                                }`}
                              >
                                {getPlaceOwnershipVisitorLabel(r).label}
                              </span>
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              {[r.city, r.phone, r.address].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {r.status === 'draft' && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={async () => {
                                setBusyId(r.id);
                                await updateRoastery(r.id, { status: 'approved' });
                                setBusyId(null);
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>نشر</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setOwnershipModalTarget({ entityType: 'roastery', place: r })}
                            className="min-h-[38px] px-3 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/60 text-[#6F4F0F] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>الملكية والسجل</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`تعديل ${r.name}`}
                            onClick={() => setEditingRoastery({ ...r })}
                            className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                            <span>تعديل</span>
                          </button>
                          <InlineDeleteControl
                            itemLabel={r.name}
                            busy={busyId === r.id}
                            onConfirm={async () => {
                              setBusyId(r.id);
                              await adminDeleteRoastery(r.id);
                              setBusyId(null);
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">المحاصيل ({filteredCrops.length})</h3>
              {sortedRoasteriesForSelect.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!newCropRoasteryId && sortedRoasteriesForSelect[0]) {
                      setNewCropRoasteryId(sortedRoasteriesForSelect[0].id);
                    }
                    setShowAddCropForm((v) => !v);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddCropForm ? 'إغلاق النموذج' : 'إضافة محصول جديد'}</span>
                </button>
              )}
            </div>

            {showAddCropForm && sortedRoasteriesForSelect.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#C49A3F]/60 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
                    المحمصة *
                  </label>
                  <select
                    aria-label="اختر المحمصة"
                    value={newCropRoasteryId || sortedRoasteriesForSelect[0].id}
                    onChange={(e) => setNewCropRoasteryId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                  >
                    {sortedRoasteriesForSelect.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.isOfficialSponsor ? '(الراعي الرسمي)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <CropForm
                  mode="add"
                  roasteryId={newCropRoasteryId || sortedRoasteriesForSelect[0].id}
                  onSubmit={async (payload) => {
                    const ok = await addCrop(payload);
                    if (ok) setShowAddCropForm(false);
                    return ok;
                  }}
                  onCancel={() => setShowAddCropForm(false)}
                />
              </div>
            )}

            {filteredCrops.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد محاصيل مطابقة.</p>
            ) : (
              filteredCrops.map((crop) => {
                const isEditing = editingCrop?.id === crop.id;
                const rName = roasteries.find((r) => r.id === crop.roasteryId)?.name || 'محمصة';
                const summaryParts = [
                  rName,
                  crop.origin,
                  crop.process,
                  crop.suitableFor === 'أومني' ? 'فلتر وإسبريسو' : crop.suitableFor,
                  crop.cupScore !== undefined ? `التقييم ${crop.cupScore}` : undefined,
                  crop.available ? 'متوفر' : 'نفد',
                ].filter(Boolean);
                return (
                  <div key={crop.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2.5">
                    {isEditing && editingCrop ? (
                      <CropForm
                        key={editingCrop.id}
                        mode="edit"
                        roasteryId={crop.roasteryId}
                        initialCrop={editingCrop}
                        busy={busyId === crop.id}
                        onSubmit={async (payload) => {
                          setBusyId(crop.id);
                          const ok = await updateCrop(crop.id, payload);
                          setBusyId(null);
                          if (ok) setEditingCrop(null);
                          return ok;
                        }}
                        onCancel={() => setEditingCrop(null)}
                      />
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#2A1A14]">
                            <span>{crop.name}</span>
                            {crop.status === 'draft' && (
                              <span className="px-2 py-0.5 rounded-lg border border-[#C49A3F] bg-[#FDF6E7] text-[#8E5B00] text-[10px] font-bold">
                                مسودة — مخفي عن الزوار
                              </span>
                            )}
                            {crop.priceIQD !== undefined && (
                              <>
                                {' '}·{' '}
                                <span className="text-[#8E1B1B] tabular-nums">{formatIQD(crop.priceIQD)}</span>
                              </>
                            )}
                          </div>
                          <div className="text-xs text-[#7A675C]">{summaryParts.join(' · ')}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {crop.status === 'draft' && (
                            <button
                              type="button"
                              disabled={busyId === crop.id}
                              onClick={async () => {
                                setBusyId(crop.id);
                                await updateCrop(crop.id, { status: 'published' });
                                setBusyId(null);
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>نشر</span>
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`تعديل ${crop.name}`}
                            onClick={() => setEditingCrop({ ...crop })}
                            className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                            <span>تعديل</span>
                          </button>
                          <InlineDeleteControl
                            itemLabel={crop.name}
                            busy={busyId === crop.id}
                            onConfirm={async () => {
                              setBusyId(crop.id);
                              await adminDeleteCrop(crop.id);
                              setBusyId(null);
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. EVENTS, CONTESTS & LESSONS MANAGER */}
      {section === 'events_contests' && (
        <div className="space-y-4">
          {/* Events */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#C49A3F]" />
              الفعاليات ({events.length})
            </h3>
            {events.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد فعاليات مسجلة.</p>
            ) : (
              events
                .filter((e) => !q || e.title.toLowerCase().includes(q) || e.governorate.toLowerCase().includes(q))
                .map((ev) => {
                  const isEditing = editingEvent?.id === ev.id;
                  return (
                    <div key={ev.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingEvent ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingEvent.title.trim()) return;
                            setBusyId(ev.id);
                            const ok = await adminUpdateEvent(ev.id, {
                              title: editingEvent.title.trim(),
                              date: editingEvent.date,
                              time: editingEvent.time.trim(),
                              governorate: editingEvent.governorate,
                              location: editingEvent.location.trim(),
                              description: editingEvent.description.trim(),
                            });
                            setBusyId(null);
                            if (ok) setEditingEvent(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              aria-label="عنوان الفعالية"
                              required
                              value={editingEvent.title}
                              onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <input
                              aria-label="تاريخ الفعالية"
                              type="date"
                              value={editingEvent.date}
                              onChange={(e) => setEditingEvent({ ...editingEvent, date: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <select
                              aria-label="محافظة الفعالية"
                              value={editingEvent.governorate}
                              onChange={(e) =>
                                setEditingEvent({
                                  ...editingEvent,
                                  governorate: e.target.value as IraqiGovernorate,
                                })
                              }
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                            >
                              {IRAQI_GOVERNORATES.map((g) => (
                                <option key={g} value={g}>{g}</option>
                              ))}
                            </select>
                            <input
                              aria-label="وقت الفعالية"
                              value={editingEvent.time}
                              onChange={(e) => setEditingEvent({ ...editingEvent, time: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                          </div>
                          <input
                            aria-label="مكان الفعالية"
                            value={editingEvent.location}
                            onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })}
                            className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                          />
                          <textarea
                            aria-label="وصف الفعالية"
                            rows={2}
                            value={editingEvent.description}
                            onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })}
                            className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === ev.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingEvent(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                              <span>{ev.title}</span>
                              {ev.status === 'draft' && (
                                <span className="px-2 py-0.5 rounded-lg bg-[#FFF5DC] border border-[#C49A3F]/50 text-[#6F4F0F] text-[10px] font-bold">
                                  مسودة
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              {[ev.date, ev.time, ev.governorate, ev.location].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {ev.status === 'draft' && (
                              <button
                                type="button"
                                disabled={busyId === ev.id}
                                onClick={async () => {
                                  setBusyId(ev.id);
                                  await adminUpdateEvent(ev.id, { status: 'published' });
                                  setBusyId(null);
                                }}
                                className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>نشر</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`تعديل ${ev.title}`}
                              onClick={() => setEditingEvent({ ...ev })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel={ev.title}
                              busy={busyId === ev.id}
                              onConfirm={async () => {
                                setBusyId(ev.id);
                                await adminDeleteEvent(ev.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>

          {/* Contests */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#C49A3F]" />
              المسابقات ({contests.length})
            </h3>
            {contests.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد مسابقات حالياً.</p>
            ) : (
              contests
                .filter((c) => !q || c.title.toLowerCase().includes(q))
                .map((ct) => {
                  const isEditing = editingContest?.id === ct.id;
                  return (
                    <div key={ct.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingContest ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingContest.title.trim()) return;
                            setBusyId(ct.id);
                            const ok = await adminUpdateContest(ct.id, {
                              title: editingContest.title.trim(),
                              prize: editingContest.prize.trim(),
                              deadline: editingContest.deadline,
                              description: editingContest.description.trim(),
                              active: editingContest.active,
                            });
                            setBusyId(null);
                            if (ok) setEditingContest(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              aria-label="عنوان المسابقة"
                              required
                              value={editingContest.title}
                              onChange={(e) => setEditingContest({ ...editingContest, title: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <input
                              aria-label="جائزة المسابقة"
                              value={editingContest.prize}
                              onChange={(e) => setEditingContest({ ...editingContest, prize: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <input
                              aria-label="آخر موعد للمسابقة"
                              type="date"
                              value={editingContest.deadline}
                              onChange={(e) => setEditingContest({ ...editingContest, deadline: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                          </div>
                          <textarea
                            aria-label="وصف المسابقة"
                            rows={2}
                            value={editingContest.description}
                            onChange={(e) => setEditingContest({ ...editingContest, description: e.target.value })}
                            className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                          />
                          <label className="inline-flex items-center gap-2 text-xs font-semibold">
                            <input
                              type="checkbox"
                              checked={editingContest.active}
                              onChange={(e) => setEditingContest({ ...editingContest, active: e.target.checked })}
                              className="w-4 h-4 accent-[#8E1B1B]"
                            />
                            <span>المسابقة مفتوحة للتصويت والمشاركة</span>
                          </label>
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === ct.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingContest(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2A1A14]">
                              {ct.title} · <span className="text-[#8E1B1B]">{ct.active ? 'مفتوحة' : 'مغلقة'}</span>
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              الجائزة: {ct.prize} · ينتهي: {ct.deadline}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`تعديل ${ct.title}`}
                              onClick={() => setEditingContest({ ...ct })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel={ct.title}
                              busy={busyId === ct.id}
                              onConfirm={async () => {
                                setBusyId(ct.id);
                                await adminDeleteContest(ct.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>

          {/* Lessons */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#C49A3F]" />
              الدروس التعليمية ({lessons.length})
            </h3>
            {lessons.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد دروس مضافة.</p>
            ) : (
              lessons
                .filter((l) => !q || l.title.toLowerCase().includes(q))
                .map((les) => {
                  const isEditing = editingLesson?.id === les.id;
                  return (
                    <div key={les.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingLesson ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingLesson.title.trim()) return;
                            setBusyId(les.id);
                            const ok = await adminUpdateLesson(les.id, {
                              title: editingLesson.title.trim(),
                              level: editingLesson.level,
                              durationMin: Math.max(1, Number(editingLesson.durationMin) || 5),
                              instructor: editingLesson.instructor.trim(),
                              summary: editingLesson.summary.trim(),
                            });
                            setBusyId(null);
                            if (ok) setEditingLesson(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              aria-label="عنوان الدرس"
                              required
                              value={editingLesson.title}
                              onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <select
                              aria-label="مستوى الدرس"
                              value={editingLesson.level}
                              onChange={(e) =>
                                setEditingLesson({ ...editingLesson, level: e.target.value as MemberLevel })
                              }
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                            >
                              <option value="مبتدئ">مبتدئ</option>
                              <option value="متمرس">متمرس</option>
                              <option value="محترف">محترف</option>
                              <option value="خبير">خبير</option>
                            </select>
                            <input
                              aria-label="مدة الدرس بالدقائق"
                              type="number"
                              min={1}
                              value={editingLesson.durationMin}
                              onChange={(e) =>
                                setEditingLesson({ ...editingLesson, durationMin: Number(e.target.value) || 5 })
                              }
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
                            />
                          </div>
                          <textarea
                            aria-label="ملخص الدرس"
                            rows={2}
                            value={editingLesson.summary}
                            onChange={(e) => setEditingLesson({ ...editingLesson, summary: e.target.value })}
                            className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === les.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingLesson(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                              <span>{les.title}</span>
                              {les.status === 'draft' && (
                                <span className="px-2 py-0.5 rounded-lg bg-[#FFF5DC] border border-[#C49A3F]/50 text-[#6F4F0F] text-[10px] font-bold">
                                  مسودة
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              {les.level} · {les.durationMin} دقيقة · {les.instructor}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {les.status === 'draft' && (
                              <button
                                type="button"
                                disabled={busyId === les.id}
                                onClick={async () => {
                                  setBusyId(les.id);
                                  await adminUpdateLesson(les.id, { status: 'published' });
                                  setBusyId(null);
                                }}
                                className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>نشر</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`تعديل ${les.title}`}
                              onClick={() => setEditingLesson({ ...les })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel={les.title}
                              busy={busyId === les.id}
                              onConfirm={async () => {
                                setBusyId(les.id);
                                await adminDeleteLesson(les.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* 6. POSTS, RECIPES & JOBS MANAGER */}
      {section === 'community_jobs' && (
        <div className="space-y-4">
          {/* Posts */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#C49A3F]" />
              منشورات المجتمع ({posts.length})
            </h3>
            {posts.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد منشورات.</p>
            ) : (
              posts
                .filter((p) => !q || p.content.toLowerCase().includes(q) || memberName(p.authorId).toLowerCase().includes(q))
                .map((post) => {
                  const isEditing = editingPost?.id === post.id;
                  return (
                    <div key={post.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingPost ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingPost.content.trim()) return;
                            setBusyId(post.id);
                            const ok = await adminUpdatePost(post.id, editingPost.content.trim());
                            setBusyId(null);
                            if (ok) setEditingPost(null);
                          }}
                          className="space-y-2"
                        >
                          <textarea
                            aria-label="نص المنشور"
                            required
                            rows={3}
                            value={editingPost.content}
                            onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                            className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === post.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingPost(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs font-bold text-[#8E1B1B]">{memberName(post.authorId)}</div>
                            <p className="text-xs text-[#2A1A14] line-clamp-2">{post.content}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label="تعديل المنشور"
                              onClick={() => setEditingPost({ ...post })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel="المنشور"
                              busy={busyId === post.id}
                              onConfirm={async () => {
                                setBusyId(post.id);
                                await deletePost(post.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>

          {/* Recipes */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#C49A3F]" />
              الوصفات ({recipes.length})
            </h3>
            {recipes.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد وصفات.</p>
            ) : (
              recipes
                .filter((r) => !q || r.title.toLowerCase().includes(q) || r.method.toLowerCase().includes(q))
                .map((rec) => {
                  const isEditing = editingRecipe?.id === rec.id;
                  return (
                    <div key={rec.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingRecipe ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingRecipe.title.trim()) return;
                            setBusyId(rec.id);
                            const ok = await updateRecipe(rec.id, {
                              title: editingRecipe.title.trim(),
                              method: editingRecipe.method,
                              timeDisplay: editingRecipe.timeDisplay.trim(),
                            });
                            setBusyId(null);
                            if (ok) setEditingRecipe(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              aria-label="عنوان الوصفة"
                              required
                              value={editingRecipe.title}
                              onChange={(e) => setEditingRecipe({ ...editingRecipe, title: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <select
                              aria-label="طريقة التحضير"
                              value={editingRecipe.method}
                              onChange={(e) =>
                                setEditingRecipe({ ...editingRecipe, method: e.target.value as BrewMethod })
                              }
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                            >
                              {BREW_METHODS.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                            <input
                              aria-label="زمن التحضير"
                              value={editingRecipe.timeDisplay}
                              onChange={(e) => setEditingRecipe({ ...editingRecipe, timeDisplay: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === rec.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingRecipe(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2A1A14]">{rec.title}</div>
                            <div className="text-xs text-[#7A675C]">
                              {rec.method} · {rec.doseGrams}g / {rec.waterMl}ml · {memberName(rec.authorId)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`تعديل ${rec.title}`}
                              onClick={() => setEditingRecipe({ ...rec })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel={rec.title}
                              busy={busyId === rec.id}
                              onConfirm={async () => {
                                setBusyId(rec.id);
                                await deleteRecipe(rec.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>

          {/* Jobs & Shifts */}
          <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-[#C49A3F]" />
              الوظائف والشفتات ({jobs.length})
            </h3>
            {jobs.length === 0 ? (
              <p className="text-xs text-[#7A675C]">لا توجد إعلانات وظائف.</p>
            ) : (
              jobs
                .filter((j) => !q || j.title.toLowerCase().includes(q) || j.placeName.toLowerCase().includes(q))
                .map((job) => {
                  const isEditing = editingJob?.id === job.id;
                  return (
                    <div key={job.id} className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2">
                      {isEditing && editingJob ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingJob.title.trim()) return;
                            setBusyId(job.id);
                            const ok = await adminUpdateJob(job.id, {
                              title: editingJob.title.trim(),
                              placeName: editingJob.placeName.trim(),
                              governorate: editingJob.governorate,
                              salaryText: editingJob.salaryText.trim(),
                              contact: editingJob.contact.trim(),
                              description: editingJob.description.trim(),
                            });
                            setBusyId(null);
                            if (ok) setEditingJob(null);
                          }}
                          className="space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              aria-label="المسمى الوظيفي"
                              required
                              value={editingJob.title}
                              onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <input
                              aria-label="اسم الكافيه أو المكان"
                              value={editingJob.placeName}
                              onChange={(e) => setEditingJob({ ...editingJob, placeName: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                            <select
                              aria-label="محافظة الوظيفة"
                              value={editingJob.governorate}
                              onChange={(e) =>
                                setEditingJob({ ...editingJob, governorate: e.target.value as IraqiGovernorate })
                              }
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2 text-xs"
                            >
                              {IRAQI_GOVERNORATES.map((g) => (
                                <option key={g} value={g}>{g}</option>
                              ))}
                            </select>
                            <input
                              aria-label="الراتب أو الأجر"
                              value={editingJob.salaryText}
                              onChange={(e) => setEditingJob({ ...editingJob, salaryText: e.target.value })}
                              className="min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                            />
                          </div>
                          <input
                            aria-label="تواصل الوظيفة"
                            value={editingJob.contact}
                            onChange={(e) => setEditingJob({ ...editingJob, contact: e.target.value })}
                            className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                          />
                          <textarea
                            aria-label="تفاصيل الوظيفة"
                            rows={2}
                            value={editingJob.description}
                            onChange={(e) => setEditingJob({ ...editingJob, description: e.target.value })}
                            className="w-full rounded-lg border border-[#E6D8C6] bg-white px-2.5 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button type="submit" disabled={busyId === job.id} className="min-h-[38px] px-4 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold">
                              حفظ
                            </button>
                            <button type="button" onClick={() => setEditingJob(null)} className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]">
                              إلغاء
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                              <span>
                                {job.title} · <span className="text-[#8E1B1B]">{job.type === 'shift' ? 'شفت مؤقت' : 'وظيفة'}</span>
                              </span>
                              {job.status === 'draft' && (
                                <span className="px-2 py-0.5 rounded-lg bg-[#FFF5DC] border border-[#C49A3F]/50 text-[#6F4F0F] text-[10px] font-bold">
                                  مسودة
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              {[job.placeName, job.governorate, job.salaryText].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {job.status === 'draft' && (
                              <button
                                type="button"
                                disabled={busyId === job.id}
                                onClick={async () => {
                                  setBusyId(job.id);
                                  await adminUpdateJob(job.id, { status: 'published' });
                                  setBusyId(null);
                                }}
                                className="min-h-[38px] px-3 rounded-lg bg-[#1E6B3A] text-white text-xs font-bold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>نشر</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`تعديل ${job.title}`}
                              onClick={() => setEditingJob({ ...job })}
                              className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                              <span>تعديل</span>
                            </button>
                            <InlineDeleteControl
                              itemLabel={job.title}
                              busy={busyId === job.id}
                              onConfirm={async () => {
                                setBusyId(job.id);
                                await adminDeleteJob(job.id);
                                setBusyId(null);
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* 7. VISIT STAMPS MANAGEMENT & ADMIN REVOCATION (11.ج) */}
      {section === 'visit_stamps' && (
        <div className="space-y-3">
          {(() => {
            const filteredVerifications = visitVerifications
              .filter((v) => {
                if (v.targetType === 'cafe' && !hasAdminPerm('manage_cafes')) return false;
                if (v.targetType === 'roastery' && !hasAdminPerm('manage_roasteries')) return false;
                if (!q) return true;
                const placeName =
                  v.targetType === 'cafe'
                    ? cafes.find((c) => c.id === v.targetId)?.name || v.targetId
                    : roasteries.find((r) => r.id === v.targetId)?.name || v.targetId;
                const mName = memberName(v.memberUid);
                return (
                  placeName.toLowerCase().includes(q) ||
                  mName.toLowerCase().includes(q) ||
                  v.memberUid.toLowerCase().includes(q)
                );
              })
              .sort((a, b) => (b.lastStampedAt || '').localeCompare(a.lastStampedAt || ''));

            if (filteredVerifications.length === 0) {
              return (
                <EmptyState
                  title="لا توجد أختام زيارات مسجّلة"
                  description="ستظهر هنا أختام الزيارات الموثّقة للأعضاء في الكافيهات والمحامص مع خيار إلغاء أي ختم."
                />
              );
            }

            return filteredVerifications.map((ver) => {
              const placeName =
                ver.targetType === 'cafe'
                  ? cafes.find((c) => c.id === ver.targetId)?.name || ver.targetId
                  : roasteries.find((r) => r.id === ver.targetId)?.name || ver.targetId;
              const isExpanded = expandedVerificationId === ver.id;
              const stampsList = loadedPlaceStamps[ver.id] || [];

              return (
                <div
                  key={ver.id}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#2A1A14]">
                        <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0] text-[#8E1B1B] text-[10px] font-bold">
                          {ver.targetType === 'cafe' ? 'كافيه' : 'محمصة'}
                        </span>
                        <span>{placeName}</span>
                        {ver.hasQrVerifiedVisit && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#E6F4EA] text-[#1E6B3A] text-[10px] font-bold">
                            <BadgeCheck className="w-3 h-3" />
                            زيارة مؤكدة
                          </span>
                        )}
                        {!ver.hasVerifiedVisit && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FBEAEA] text-[#8E1B1B] text-[10px] font-bold">
                            ملغى بالكامل
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7A675C]">
                        العضو: <strong className="text-[#2A1A14]">{memberName(ver.memberUid)}</strong> ·{' '}
                        <span className="tabular-nums">{ver.visitCount} زيارة نشطة</span> · آخر زيارة:{' '}
                        <span className="tabular-nums">{formatBaghdadDateTime(ver.lastStampedAt)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        if (isExpanded) {
                          setExpandedVerificationId(null);
                          return;
                        }
                        setExpandedVerificationId(ver.id);
                        setLoadingStampsForId(ver.id);
                        const fetched = await adminFetchMemberPlaceStamps(
                          ver.memberUid,
                          ver.targetType,
                          ver.targetId
                        );
                        setLoadedPlaceStamps((prev) => ({ ...prev, [ver.id]: fetched }));
                        setLoadingStampsForId(null);
                      }}
                      className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-bold text-[#2A1A14]"
                    >
                      {isExpanded ? 'إخفاء السجل' : 'عرض وإدارة الأختام'}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-[#E6D8C6] space-y-2">
                      {loadingStampsForId === ver.id ? (
                        <p className="text-xs text-[#7A675C]">جارٍ تحميل سجل أختام العضو...</p>
                      ) : stampsList.length === 0 ? (
                        <p className="text-xs text-[#7A675C]">لا توجد تفاصيل أختام لهذا السجل.</p>
                      ) : (
                        stampsList.map((st) => (
                          <div
                            key={st.id}
                            className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                              st.revoked
                                ? 'bg-[#FBEAEA]/50 border-[#8E1B1B]/25 opacity-75'
                                : 'bg-white border-[#E6D8C6]'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="font-semibold text-[#2A1A14] flex items-center gap-1.5 flex-wrap">
                                <span className="tabular-nums">{formatBaghdadDateTime(st.stampedAt)}</span>
                                <span className="px-1.5 py-0.5 rounded bg-[#F6EDE0] text-[10px] font-bold text-[#5A463B]">
                                  {st.qrVerified ? 'QR + GPS (زيارة مؤكدة)' : 'GPS فقط'}
                                </span>
                                {st.revoked && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#8E1B1B]/10 text-[10px] font-bold text-[#8E1B1B]">
                                    ملغى
                                  </span>
                                )}
                              </div>
                              {(st.distanceMeters !== undefined || st.accuracyMeters !== undefined) && (
                                <div className="text-[11px] text-[#7A675C] tabular-nums">
                                  {st.distanceMeters !== undefined ? `المسافة: ${st.distanceMeters} م` : ''}
                                  {st.accuracyMeters !== undefined ? ` · دقة GPS: ${st.accuracyMeters} م` : ''}
                                </div>
                              )}
                            </div>

                            {!st.revoked && (
                              <button
                                type="button"
                                disabled={busyId === st.id}
                                onClick={async () => {
                                  setBusyId(st.id);
                                  const ok = await adminRevokeVisitStamp({
                                    memberUid: ver.memberUid,
                                    stampId: st.id,
                                    targetType: ver.targetType,
                                    targetId: ver.targetId,
                                  });
                                  if (ok) {
                                    const refreshed = await adminFetchMemberPlaceStamps(
                                      ver.memberUid,
                                      ver.targetType,
                                      ver.targetId
                                    );
                                    setLoadedPlaceStamps((prev) => ({ ...prev, [ver.id]: refreshed }));
                                  }
                                  setBusyId(null);
                                }}
                                className="min-h-[34px] px-3 rounded-lg bg-[#8E1B1B] text-white text-[11px] font-bold hover:bg-[#6F1414] disabled:opacity-50"
                              >
                                {busyId === st.id ? 'جارٍ الإلغاء...' : 'إلغاء الختم'}
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* Place Ownership Transfer, Revoke, Managers & Audit Log Modal */}
      {ownershipModalTarget && (
        <AdminPlaceOwnershipModal
          entityType={ownershipModalTarget.entityType}
          place={
            ownershipModalTarget.entityType === 'cafe'
              ? cafes.find((c) => c.id === ownershipModalTarget.place.id) || ownershipModalTarget.place
              : ownershipModalTarget.entityType === 'supplier'
              ? suppliers.find((s) => s.id === ownershipModalTarget.place.id) || ownershipModalTarget.place
              : roasteries.find((r) => r.id === ownershipModalTarget.place.id) || ownershipModalTarget.place
          }
          onClose={() => setOwnershipModalTarget(null)}
        />
      )}
    </section>
  );
};
