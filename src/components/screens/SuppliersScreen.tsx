import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  ChevronLeft,
  Gift,
  MapPin,
  Package,
  Phone,
  Plus,
  Sparkles,
  Trash2,
  Truck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES, SUPPLIER_CATEGORIES } from '../../lib/constants';
import { formatIQD, getSupplierSubscriptionInfo, validateIraqiPhone } from '../../lib/coffeeLogic';
import { IraqiGovernorate, SupplierCategory, SupplierPostType } from '../../types';
import {
  GOVERNORATE_CENTERS,
  MapLocationPicker,
  RegisteredMapPlace,
  RegisteredPlacesMap,
} from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';

const POST_TYPES: SupplierPostType[] = ['عرض خاص', 'وصل حديثاً', 'خدمة'];

export const SuppliersScreen: React.FC = () => {
  const {
    suppliers,
    currentMember,
    roleMode,
    applySupplier,
    addSupplierPost,
    deleteSupplierPost,
    setAuthModalOpen,
  } = useApp();

  const [catFilter, setCatFilter] = useState<string>('الكل');
  const [govFilter, setGovFilter] = useState<IraqiGovernorate | 'الكل'>('الكل');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  // Registration form
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplierCategory>('بن ومحاصيل');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>(currentMember?.governorate || 'بغداد');
  const [address, setAddress] = useState('');
  const [about, setAbout] = useState('');
  const [contact, setContact] = useState(currentMember?.phone || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(
    GOVERNORATE_CENTERS[currentMember?.governorate || 'بغداد']
  );
  const [err, setErr] = useState('');

  // Owner post (Offer / New Arrival / Service) form
  const [showPostForm, setShowPostForm] = useState(false);
  const [postType, setPostType] = useState<SupplierPostType>('عرض خاص');
  const [postTitle, setPostTitle] = useState('');
  const [postPrice, setPostPrice] = useState('');
  const [postDetails, setPostDetails] = useState('');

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

  const myPendingSuppliers = useMemo(
    () =>
      currentMember
        ? suppliers.filter((s) => s.status === 'pending' && s.ownerMemberId === currentMember.id)
        : [],
    [suppliers, currentMember]
  );

  const mapPlaces: RegisteredMapPlace[] = useMemo(
    () =>
      approvedSuppliers.map((s) => {
        const postsCount = (s.posts || []).length;
        return {
          id: s.id,
          name: s.name,
          subtitle: `${s.category} · ${s.governorate}${s.address ? ` – ${s.address}` : ''}`,
          governorate: s.governorate,
          lat: s.lat,
          lng: s.lng,
          badgeText: postsCount > 0 ? `${postsCount} عروض ومنتجات` : undefined,
          secondaryMeta: `هاتف: ${s.contact}`,
        };
      }),
    [approvedSuppliers]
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
    const isOwnerOrAdmin =
      roleMode === 'admin' || (Boolean(currentMember) && selectedSupplier.ownerMemberId === currentMember?.id);
    const subInfo = getSupplierSubscriptionInfo(selectedSupplier);
    const posts = selectedSupplier.posts || [];

    const focusedPlace: RegisteredMapPlace = {
      id: selectedSupplier.id,
      name: selectedSupplier.name,
      subtitle: `${selectedSupplier.governorate}${selectedSupplier.address ? ` – ${selectedSupplier.address}` : ''}`,
      governorate: selectedSupplier.governorate,
      lat: selectedSupplier.lat,
      lng: selectedSupplier.lng,
      badgeText: selectedSupplier.category,
    };

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedSupplierId(null)}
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  مجهّز معتمد
                </span>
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

          <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedSupplier.about}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D8C6] text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#2A1A14]" dir="ltr">
              <Phone className="w-4 h-4 text-[#8E1B1B]" />
              {selectedSupplier.contact}
            </span>
            <span className="text-[#7A675C] tabular-nums">{posts.length} عروض ومنتجات وخدمات</span>
          </div>
        </article>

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
                  subInfo.status === 'trial'
                    ? 'bg-[#C49A3F]/25 text-[#6F4F0F]'
                    : subInfo.status === 'active'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-red-100 text-[#8E1B1B]'
                }`}
              >
                {subInfo.status === 'trial'
                  ? '3 أشهر مجانية'
                  : subInfo.status === 'active'
                  ? 'اشتراك فعّال'
                  : 'يتطلب تجديد'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowPostForm((v) => !v)}
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{showPostForm ? 'إغلاق نموذج النشر' : 'نشر عرض خاص / وصل حديثاً / خدمة'}</span>
            </button>

            {showPostForm && (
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
                  <div className="text-[10px] text-[#7A675C] tabular-nums">نُشر بتاريخ {p.createdAt}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SUPPLIER LOCATION ON GOOGLE MAPS */}
        <RegisteredPlacesMap
          entityType="supplier"
          title={`موقع ${selectedSupplier.name}`}
          subtitle="موقع المجهّز المعتمد — اضغط للتوجيه المباشر عبر خرائط Google"
          governorate={selectedSupplier.governorate}
          places={[focusedPlace]}
          focusedPlaceId={selectedSupplier.id}
          testId="google-suppliers-map"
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
          <h2 className="font-heading text-base font-bold mt-1">مجهّزون القهوة والمكائن والمستلزمات</h2>
          <p className="text-xs text-[#F6EDE0]/85">
            سجّل كمجهّز معتمد وموقعك على الخريطة: أول 3 أشهر مجاناً وبعدها باشتراك تحدده الإدارة، وانشر عروضك وجديدك للأعضاء.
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
            applySupplier({
              name: name.trim(),
              category,
              governorate,
              address: address.trim() || undefined,
              about: about.trim(),
              contact: phoneCheck.normalized,
              ownerMemberId: currentMember.id,
              ownerPhone: phoneCheck.normalized,
              lat: coords.lat,
              lng: coords.lng,
              monthlyPlanIQD: 0,
              subscriptionStatus: 'trial',
            });
            setName('');
            setAddress('');
            setAbout('');
            setErr('');
            setShowForm(false);
          }}
          className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
        >
          <div>
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">
              طلب تسجيل مجهّز معتمد (3 أشهر مجاناً ثم باشتراك تحدده الإدارة)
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
              onChange={(e) => {
                const nextGov = e.target.value as IraqiGovernorate;
                setGovernorate(nextGov);
                setCoords(GOVERNORATE_CENTERS[nextGov]);
              }}
              className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              {IRAQI_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <input
              aria-label="رقم الهاتف العراقي للتواصل والتحقق"
              dir="ltr"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="0770XXXXXXX *"
              className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
            />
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
            governorate={governorate}
            value={coords}
            onChange={setCoords}
            label="حدد موقع المعرض أو المكتب على خريطة Google"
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

      {/* REGISTERED SUPPLIERS MAP */}
      <RegisteredPlacesMap
        entityType="supplier"
        title="خريطة المجهّزين المعتمدين في التطبيق"
        subtitle="اضغط على أي مجهّز لعرض عروضه وأحدث منتجاته أو الذهاب إلى موقعه"
        governorate={govFilter}
        places={mapPlaces}
        onOpenPlace={(id) => setSelectedSupplierId(id)}
        testId="google-suppliers-map"
      />

      {/* Category & Governorate Filters */}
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

      {/* Approved Suppliers List */}
      {approvedSuppliers.length === 0 ? (
        <EmptyState title="لا يوجد مجهّزون مطابقون حالياً" />
      ) : (
        <div className="space-y-3">
          {approvedSuppliers.map((s) => {
            const posts = s.posts || [];
            const latestPost = posts[0];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSupplierId(s.id)}
                className="w-full text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5 hover:border-[#C49A3F] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[#8E1B1B]">{s.category}</span>
                      {posts.length > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F] text-[10px] font-bold">
                          {posts.length} عروض ومنتجات
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading text-base font-bold text-[#2A1A14] mt-0.5">{s.name}</h3>
                  </div>
                  <ChevronLeft className="w-5 h-5 text-[#7A675C] shrink-0" />
                </div>

                <p className="text-xs text-[#2A1A14]/85 leading-relaxed line-clamp-2">{s.about}</p>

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

                <div className="flex items-center justify-between text-xs text-[#7A675C] pt-2 border-t border-[#E6D8C6]/70">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {s.governorate}
                    {s.address ? ` – ${s.address}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                    {s.contact}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
