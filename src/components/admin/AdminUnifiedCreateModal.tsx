import React, { useMemo, useState } from 'react';
import { FilePlus2, Image as ImageIcon, Plus, Save, Send, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { isValidIraqCoords } from '../../config/mapConfig';
import {
  BREW_METHODS,
  CAFE_TYPES,
  IRAQI_GOVERNORATES,
  SUPPLIER_CATEGORIES,
} from '../../lib/constants';
import { getBaghdadDateIso } from '../../lib/dateUtils';
import { uploadImageToBlob, type PublicImageEntityType } from '../../lib/imageUpload';
import {
  BrewMethod,
  CafeType,
  CropRoastLevel,
  CropSuitableFor,
  GrinderType,
  IraqiGovernorate,
  MemberLevel,
  SupplierCategory,
} from '../../types';

export type AdminCreateEntityKind =
  | 'cafe'
  | 'supplier'
  | 'roastery'
  | 'crop'
  | 'recipe'
  | 'grinder'
  | 'lesson'
  | 'event'
  | 'contest'
  | 'job'
  | 'offer'
  | 'market';

interface AdminUnifiedCreateModalProps {
  initialKind?: AdminCreateEntityKind;
  onClose: () => void;
}

const ALL_KINDS: { id: AdminCreateEntityKind; label: string; perm: Parameters<ReturnType<typeof useApp>['hasAdminPerm']>[0] }[] = [
  { id: 'cafe', label: 'كافيه', perm: 'manage_cafes' },
  { id: 'supplier', label: 'مجهّز', perm: 'manage_suppliers' },
  { id: 'roastery', label: 'محمصة', perm: 'manage_roasteries' },
  { id: 'crop', label: 'محصول', perm: 'manage_roasteries' },
  { id: 'recipe', label: 'وصفة', perm: 'manage_content' },
  { id: 'grinder', label: 'طاحونة', perm: 'manage_content' },
  { id: 'lesson', label: 'درس', perm: 'manage_content' },
  { id: 'event', label: 'فعالية', perm: 'manage_content' },
  { id: 'contest', label: 'مسابقة', perm: 'manage_content' },
  { id: 'job', label: 'وظيفة', perm: 'manage_content' },
  { id: 'offer', label: 'عرض كافيه', perm: 'manage_cafes' },
  { id: 'market', label: 'إعلان مستعمل', perm: 'manage_market' },
];

export const AdminUnifiedCreateModal: React.FC<AdminUnifiedCreateModalProps> = ({
  initialKind,
  onClose,
}) => {
  const {
    firebaseUser,
    cafes,
    roasteries,
    crops,
    grinders,
    hasAdminPerm,
    adminCreatePlace,
    addCrop,
    addRecipe,
    addGrinder,
    adminCreateLesson,
    adminCreateEvent,
    adminCreateContest,
    addJob,
    addCafeOffer,
    addMarketListing,
    showToast,
  } = useApp();

  const allowedKinds = useMemo(
    () => ALL_KINDS.filter((k) => hasAdminPerm(k.perm)),
    [hasAdminPerm]
  );

  const [kind, setKind] = useState<AdminCreateEntityKind>(() => {
    if (initialKind && allowedKinds.some((k) => k.id === initialKind)) return initialKind;
    return allowedKinds[0]?.id || 'cafe';
  });

  const [saving, setSaving] = useState(false);

  // Shared / place fields (zero fake defaults — empty fields stay empty!)
  const [name, setName] = useState('');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>('بغداد');
  const [neighborhood, setNeighborhood] = useState('');
  const [address, setAddress] = useState('');
  const [about, setAbout] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [cafeType, setCafeType] = useState<CafeType | ''>('');
  const [publicPhone, setPublicPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [parentCafeId, setParentCafeId] = useState('');
  const [supplierCategory, setSupplierCategory] = useState<SupplierCategory>('بن ومحاصيل');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [photo, setPhoto] = useState('');
  const [secondaryPhoto, setSecondaryPhoto] = useState('');
  const [onlineOnly, setOnlineOnly] = useState(false);

  // Crop fields (no fake defaults!)
  const [roasteryId, setRoasteryId] = useState(roasteries[0]?.id || '');
  const [origin, setOrigin] = useState('');
  const [region, setRegion] = useState('');
  const [process, setProcess] = useState('');
  const [variety, setVariety] = useState('');
  const [altitude, setAltitude] = useState('');
  const [tastingNotesStr, setTastingNotesStr] = useState('');
  const [roastLevel, setRoastLevel] = useState<CropRoastLevel | ''>('');
  const [suitableFor, setSuitableFor] = useState<CropSuitableFor | ''>('');
  const [weightGrams, setWeightGrams] = useState('');
  const [priceIQD, setPriceIQD] = useState('');
  const [available, setAvailable] = useState(true);

  // Recipe fields
  const [recipeMethod, setRecipeMethod] = useState<BrewMethod>('V60');
  const [recipeCropId, setRecipeCropId] = useState('');
  const [customCoffeeName, setCustomCoffeeName] = useState('');
  const [doseGrams, setDoseGrams] = useState('15');
  const [waterMl, setWaterMl] = useState('250');
  const [tempC, setTempC] = useState('93');
  const [timeDisplay, setTimeDisplay] = useState('2:45');
  const [grinderId, setGrinderId] = useState(grinders[0]?.id || '');
  const [customGrinderName, setCustomGrinderName] = useState('');
  const [grindSetting, setGrindSetting] = useState('');
  const [stepsText, setStepsText] = useState('');

  // Grinder fields
  const [grinderBrand, setGrinderBrand] = useState('');
  const [grinderType, setGrinderType] = useState<GrinderType>('يدوية');

  // Lesson fields
  const [lessonLevel, setLessonLevel] = useState<MemberLevel>('مبتدئ');
  const [durationMin, setDurationMin] = useState('10');
  const [instructor, setInstructor] = useState('');
  const [lessonBody, setLessonBody] = useState('');

  // Event & Contest fields
  const [dateStr, setDateStr] = useState(getBaghdadDateIso());
  const [timeStr, setTimeStr] = useState('18:00');
  const [contestCategory, setContestCategory] = useState<'لاتيه آرت' | 'وصفات تقطير' | 'إسبريسو'>('لاتيه آرت');
  const [prize, setPrize] = useState('');

  // Job fields
  const [jobType, setJobType] = useState<'opening' | 'shift'>('opening');
  const [placeName, setPlaceName] = useState('');
  const [salaryText, setSalaryText] = useState('');

  // Cafe Offer fields
  const [offerCafeId, setOfferCafeId] = useState(cafes[0]?.id || '');
  const [discountLabel, setDiscountLabel] = useState('');
  const [memberCardRequired, setMemberCardRequired] = useState(true);
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return getBaghdadDateIso(d);
  });

  useModalBackHandler(true, onClose, 'admin-unified-create');

  const supportsDraft = ['cafe', 'supplier', 'roastery', 'lesson', 'event', 'job', 'market'].includes(kind);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (v: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const entityTypeMap: Record<AdminCreateEntityKind, PublicImageEntityType> = {
      cafe: 'cafe',
      supplier: 'supplier',
      roastery: 'roastery',
      crop: 'crop',
      recipe: 'recipe',
      grinder: 'recipe',
      lesson: 'post',
      event: 'post',
      contest: 'contest',
      job: 'post',
      offer: 'cafe',
      market: 'market',
    };
    const entityType = entityTypeMap[kind] || 'cafe';
    const entityId = kind === 'crop' ? roasteryId : '';
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType,
        entityId,
        isNewSubmission: kind !== 'crop',
      });
      setter(uploaded.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع الصورة.', 'error');
    }
  };

  const parseCoords = (): { lat?: number; lng?: number; invalid?: boolean } => {
    const a = latStr.trim();
    const b = lngStr.trim();
    if (!a && !b) return {};
    const lat = Number(a);
    const lng = Number(b);
    if (!isValidIraqCoords(lat, lng)) return { invalid: true };
    return { lat, lng };
  };

  const handleSubmit = async (publishMode: 'draft' | 'approved') => {
    if (!name.trim()) {
      showToast('يرجى إدخال الاسم أو العنوان أولاً', 'error');
      return;
    }

    setSaving(true);
    let ok = false;

    try {
      if (kind === 'cafe') {
        const coords = parseCoords();
        if (coords.invalid) {
          showToast('الإحداثيات يجب أن تكون داخل حدود العراق.', 'error');
          setSaving(false);
          return;
        }
        ok = await adminCreatePlace(
          'cafe',
          {
            name: name.trim(),
            governorate,
            neighborhood: neighborhood.trim(),
            about: about.trim(),
            specialty: specialty.trim(),
            cafeType: cafeType || undefined,
            publicPhone: publicPhone.trim() || undefined,
            instagram: instagram.trim() || undefined,
            parentCafeId: parentCafeId || undefined,
            photo: photo || undefined,
            lat: coords.lat,
            lng: coords.lng,
          },
          publishMode
        );
      } else if (kind === 'supplier') {
        const coords = parseCoords();
        if (coords.invalid) {
          showToast('الإحداثيات يجب أن تكون داخل حدود العراق.', 'error');
          setSaving(false);
          return;
        }
        ok = await adminCreatePlace(
          'supplier',
          {
            name: name.trim(),
            category: supplierCategory,
            governorate,
            address: address.trim() || undefined,
            about: about.trim(),
            contact: publicPhone.trim(), // Phone optional for Admin (8)
            lat: coords.lat,
            lng: coords.lng,
            monthlyPlanIQD: 50000,
          },
          publishMode
        );
      } else if (kind === 'roastery') {
        const coords = parseCoords();
        if (coords.invalid) {
          showToast('الإحداثيات يجب أن تكون داخل حدود العراق.', 'error');
          setSaving(false);
          return;
        }
        ok = await adminCreatePlace(
          'roastery',
          {
            name: name.trim(),
            city: governorate,
            address: address.trim(),
            about: about.trim(),
            phone: publicPhone.trim(), // Optional for Admin (8)
            instagram: instagram.trim(),
            logoText: name.trim().slice(0, 8),
            logoImage: photo || undefined,
            coverImage: secondaryPhoto || undefined,
            onlineOnly,
            lat: coords.lat,
            lng: coords.lng,
          },
          publishMode
        );
      } else if (kind === 'crop') {
        if (!roasteryId) {
          showToast('يرجى اختيار المحمصة أولاً', 'error');
          setSaving(false);
          return;
        }
        const notes = tastingNotesStr
          .split(/[,،]/)
          .map((x) => x.trim())
          .filter(Boolean);
        ok = await addCrop({
          roasteryId,
          name: name.trim(),
          origin: origin.trim() || undefined,
          region: region.trim() || undefined,
          process: process.trim() || undefined,
          variety: variety.trim() || undefined,
          altitude: altitude.trim() || undefined,
          tastingNotes: notes.length > 0 ? notes : undefined,
          roastLevel: roastLevel || undefined,
          suitableFor: suitableFor || undefined,
          weightGrams: weightGrams.trim() ? Number(weightGrams) : undefined,
          priceIQD: priceIQD.trim() ? Number(priceIQD) : undefined,
          description: about.trim() || undefined,
          photo: photo || undefined,
          available,
        });
      } else if (kind === 'recipe') {
        const steps = stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        ok = await addRecipe({
          authorId: firebaseUser?.uid || '',
          title: name.trim(),
          cropId: recipeCropId || undefined,
          customCoffeeName: customCoffeeName.trim() || undefined,
          method: recipeMethod,
          doseGrams: Number(doseGrams) || 15,
          waterMl: Number(waterMl) || 250,
          tempC: Number(tempC) || 93,
          timeDisplay: timeDisplay.trim() || '2:45',
          grinderId: grinderId || 'custom',
          customGrinderName: customGrinderName.trim() || undefined,
          grindSetting: grindSetting.trim(),
          steps: steps.length > 0 ? steps : ['تحضير القهوة حسب الوصفة'],
          photo: photo || undefined,
        });
      } else if (kind === 'grinder') {
        ok = await addGrinder({
          name: name.trim(),
          brand: grinderBrand.trim(),
          type: grinderType,
          photo: photo || undefined,
          addedByMemberId: firebaseUser?.uid || '',
        });
      } else if (kind === 'lesson') {
        const paragraphs = lessonBody
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        ok = await adminCreateLesson({
          title: name.trim(),
          level: lessonLevel,
          durationMin: Number(durationMin) || 10,
          instructor: instructor.trim(),
          summary: about.trim(),
          body: paragraphs.length > 0 ? paragraphs : [about.trim()],
          status: publishMode === 'draft' ? 'draft' : 'published',
        });
      } else if (kind === 'event') {
        ok = await adminCreateEvent({
          title: name.trim(),
          date: dateStr,
          time: timeStr,
          governorate,
          location: address.trim(),
          description: about.trim(),
          status: publishMode === 'draft' ? 'draft' : 'published',
        });
      } else if (kind === 'contest') {
        ok = await adminCreateContest({
          title: name.trim(),
          category: contestCategory,
          prize: prize.trim(),
          deadline: dateStr,
          description: about.trim(),
          bannerImage: photo || undefined,
          active: true,
        });
      } else if (kind === 'job') {
        ok = await addJob({
          authorId: firebaseUser?.uid || '',
          type: jobType,
          title: name.trim(),
          placeName: placeName.trim(),
          governorate,
          salaryText: salaryText.trim(),
          shiftDate: jobType === 'shift' ? dateStr : undefined,
          description: about.trim(),
          contact: publicPhone.trim(), // Phone optional for Admin
          status: publishMode === 'draft' ? 'draft' : 'published',
        });
      } else if (kind === 'offer') {
        if (!offerCafeId) {
          showToast('يرجى اختيار الكافيه للعرض', 'error');
          setSaving(false);
          return;
        }
        ok = await addCafeOffer(offerCafeId, {
          title: name.trim(),
          details: about.trim(),
          discountLabel: discountLabel.trim() || undefined,
          memberCardRequired,
          validUntil,
        });
      } else if (kind === 'market') {
        ok = await addMarketListing(
          {
            sellerId: firebaseUser?.uid || '',
            title: name.trim(),
            description: about.trim(),
            priceIQD: Number(priceIQD) || 0,
            governorate,
            photos: photo ? [photo] : [],
            contact: publicPhone.trim(), // Optional for Admin
          },
          publishMode === 'draft' ? 'draft' : 'approved'
        );
      }

      if (ok) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-2xl p-5 space-y-4 safe-modal-panel">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-5 h-5 text-[#8E1B1B]" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#2A1A14]">
                إضافة سجل جديد من الإدارة
              </h2>
              <p className="text-xs text-[#7A675C]">
                رقم الهاتف اختياري عند الإضافة من الإدارة، والأماكن تُضاف «بلا مالك» لحين استلامها.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section selector (all 12 sections) */}
        <div className="flex flex-wrap gap-1.5">
          {allowedKinds.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                kind === item.id
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:bg-[#F6EDE0]'
              }`}
            >
              + {item.label}
            </button>
          ))}
        </div>

        <div className="space-y-3 border-t border-[#E6D8C6] pt-3">
          {/* Primary title / name */}
          <div>
            <label className="block text-xs font-semibold text-[#2A1A14] mb-1">
              {kind === 'offer' || kind === 'event' || kind === 'contest' || kind === 'lesson' || kind === 'job' || kind === 'recipe' || kind === 'market'
                ? 'العنوان *'
                : 'الاسم *'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>

          {/* CAFE FORM */}
          {kind === 'cafe' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">المحافظة *</label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {IRAQI_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">المنطقة / الحي</label>
                  <input
                    type="text"
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">نوع الكافيه (اختياري)</label>
                  <select
                    value={cafeType}
                    onChange={(e) => setCafeType(e.target.value as CafeType | '')}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    <option value="">غير محدد</option>
                    {CAFE_TYPES.map((ct) => (
                      <option key={ct} value={ct}>{ct}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">ربط بفرع رئيسي (اختياري)</label>
                  <select
                    value={parentCafeId}
                    onChange={(e) => setParentCafeId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    <option value="">ليس فرعاً لكافيه آخر</option>
                    {cafes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.governorate})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">هاتف الزبائن / التوصيل (اختياري)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={publicPhone}
                    onChange={(e) => setPublicPhone(e.target.value)}
                    placeholder="0770xxxxxxx"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">إنستغرام (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder="@cafe"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط العرض Lat (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={latStr}
                    onChange={(e) => setLatStr(e.target.value)}
                    placeholder="33.3152"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط الطول Lng (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={lngStr}
                    onChange={(e) => setLngStr(e.target.value)}
                    placeholder="44.3661"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">التخصص / المشروبات المميزة (اختياري)</label>
                <input
                  type="text"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">نبذة (اختياري)</label>
                <textarea
                  rows={2}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                <span>{photo ? 'تم اختيار صورة الكافيه' : 'رفع صورة الكافيه (اختياري)'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, setPhoto)} />
              </label>
            </>
          )}

          {/* SUPPLIER FORM */}
          {kind === 'supplier' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">الفئة *</label>
                  <select
                    value={supplierCategory}
                    onChange={(e) => setSupplierCategory(e.target.value as SupplierCategory)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">المحافظة *</label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {IRAQI_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">العنوان (اختياري)</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">التواصل / الهاتف (اختياري)</label>
                  <input
                    type="text"
                    value={publicPhone}
                    onChange={(e) => setPublicPhone(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط العرض Lat (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={latStr}
                    onChange={(e) => setLatStr(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط الطول Lng (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={lngStr}
                    onChange={(e) => setLngStr(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">نبذة (اختياري)</label>
                <textarea
                  rows={2}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {/* ROASTERY FORM */}
          {kind === 'roastery' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">المحافظة *</label>
                  <select
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {IRAQI_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">العنوان (اختياري)</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">رقم الهاتف (اختياري)</label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={publicPhone}
                    onChange={(e) => setPublicPhone(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">إنستغرام (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط العرض Lat (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={latStr}
                    onChange={(e) => setLatStr(e.target.value)}
                    placeholder="33.3152"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2A1A14] mb-1">خط الطول Lng (اختياري)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={lngStr}
                    onChange={(e) => setLngStr(e.target.value)}
                    placeholder="44.3661"
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                  />
                </div>
              </div>
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlineOnly}
                  onChange={(e) => setOnlineOnly(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#8E1B1B] shrink-0"
                />
                <span className="text-xs text-[#2A1A14]">
                  <strong className="font-bold block">بيع أونلاين فقط</strong>
                  <span className="text-[11px] text-[#7A675C]">
                    لا يوجد فرع للزوار — يخفي الختم ورمز QR والخريطة، والإحداثيات اختيارية.
                  </span>
                </span>
              </label>
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">نبذة عن المحمصة (اختياري)</label>
                <textarea
                  rows={2}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-center gap-1.5 min-h-[42px] px-2 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{photo ? 'تم اختيار الشعار' : 'شعار المحمصة'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, setPhoto)} />
                </label>
                <label className="flex items-center justify-center gap-1.5 min-h-[42px] px-2 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{secondaryPhoto ? 'تم اختيار الغلاف' : 'صورة الغلاف'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, setSecondaryPhoto)} />
                </label>
              </div>
            </>
          )}

          {/* CROP FORM (zero fake defaults) */}
          {kind === 'crop' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#2A1A14] mb-1">المحمصة *</label>
                <select
                  value={roasteryId}
                  onChange={(e) => setRoasteryId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                >
                  {roasteries.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="الدولة (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="المنطقة/المزرعة (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={process} onChange={(e) => setProcess(e.target.value)} placeholder="المعالجة (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="السلالة (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={altitude} onChange={(e) => setAltitude(e.target.value)} placeholder="الارتفاع مثل 1200–1400 م" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={tastingNotesStr} onChange={(e) => setTastingNotesStr(e.target.value)} placeholder="الإيحاءات مفصولة بفواصل" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <select value={roastLevel} onChange={(e) => setRoastLevel(e.target.value as CropRoastLevel | '')} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="">درجة التحميص (اختياري)</option>
                  {(['فاتح', 'متوسط فاتح', 'متوسط', 'متوسط غامق', 'غامق'] as const).map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <select value={suitableFor} onChange={(e) => setSuitableFor(e.target.value as CropSuitableFor | '')} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="">مناسب لـ (اختياري)</option>
                  {(['فلتر', 'إسبريسو', 'أومني'] as const).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="number" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} placeholder="الوزن بالغرام (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="number" value={priceIQD} onChange={(e) => setPriceIQD(e.target.value)} placeholder="السعر د.ع (اختياري)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              </div>
              <textarea rows={2} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="نبذة عن المحصول (اختياري حتى 1000 حرف)" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-[#2A1A14]">
                  <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="w-4 h-4 accent-[#8E1B1B]" />
                  <span>متوفر حالياً</span>
                </label>
                <label className="flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-dashed border-[#C49A3F] text-xs cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{photo ? 'تم اختيار الصورة' : 'صورة المحصول'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, setPhoto)} />
                </label>
              </div>
            </>
          )}

          {/* RECIPE FORM */}
          {kind === 'recipe' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <select value={recipeMethod} onChange={(e) => setRecipeMethod(e.target.value as BrewMethod)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  {BREW_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
                <select value={recipeCropId} onChange={(e) => setRecipeCropId(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="">محصول مخصص</option>
                  {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input type="text" value={customCoffeeName} onChange={(e) => setCustomCoffeeName(e.target.value)} placeholder="اسم القهوة (إن لم تختر محصولاً)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={grindSetting} onChange={(e) => setGrindSetting(e.target.value)} placeholder="درجة الطحن" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <select value={grinderId} onChange={(e) => setGrinderId(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="custom">طاحونة أخرى</option>
                  {grinders.map((g) => <option key={g.id} value={g.id}>{g.brand} {g.name}</option>)}
                </select>
                <input type="text" value={customGrinderName} onChange={(e) => setCustomGrinderName(e.target.value)} placeholder="اسم الطاحونة المخصصة" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="number" value={doseGrams} onChange={(e) => setDoseGrams(e.target.value)} placeholder="الجرعة (غ)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="number" value={waterMl} onChange={(e) => setWaterMl(e.target.value)} placeholder="الماء (مل)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="number" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="الحرارة °C" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={timeDisplay} onChange={(e) => setTimeDisplay(e.target.value)} placeholder="الوقت مثل 2:45" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              </div>
              <textarea rows={3} value={stepsText} onChange={(e) => setStepsText(e.target.value)} placeholder="خطوات التحضير (كل خطوة بسطر منفصل)" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
            </>
          )}

          {/* GRINDER FORM */}
          {kind === 'grinder' && (
            <div className="grid grid-cols-2 gap-3">
              <input type="text" value={grinderBrand} onChange={(e) => setGrinderBrand(e.target.value)} placeholder="العلامة التجارية (مثل Comandante)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              <select value={grinderType} onChange={(e) => setGrinderType(e.target.value as GrinderType)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                <option value="يدوية">يدوية</option>
                <option value="كهربائية">كهربائية</option>
                <option value="تجارية">تجارية</option>
              </select>
            </div>
          )}

          {/* LESSON FORM */}
          {kind === 'lesson' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <select value={lessonLevel} onChange={(e) => setLessonLevel(e.target.value as MemberLevel)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  {(['مبتدئ', 'متمرس', 'محترف', 'خبير'] as const).map((lv) => <option key={lv} value={lv}>{lv}</option>)}
                </select>
                <input type="number" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} placeholder="المدة بالدقائق" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={instructor} onChange={(e) => setInstructor(e.target.value)} placeholder="المحاضر" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              </div>
              <input type="text" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="ملخص الدرس" className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              <textarea rows={4} value={lessonBody} onChange={(e) => setLessonBody(e.target.value)} placeholder="فقرات الدرس (كل فقرة بسطر)" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
            </>
          )}

          {/* EVENT FORM */}
          {kind === 'event' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={timeStr} onChange={(e) => setTimeStr(e.target.value)} placeholder="الوقت" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <select value={governorate} onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  {IRAQI_GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="المكان / العنوان" className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              <textarea rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="تفاصيل الفعالية" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
            </>
          )}

          {/* CONTEST FORM */}
          {kind === 'contest' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <select value={contestCategory} onChange={(e) => setContestCategory(e.target.value as 'لاتيه آرت' | 'وصفات تقطير' | 'إسبريسو')} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="لاتيه آرت">لاتيه آرت</option>
                  <option value="وصفات تقطير">وصفات تقطير</option>
                  <option value="إسبريسو">إسبريسو</option>
                </select>
                <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              </div>
              <input type="text" value={prize} onChange={(e) => setPrize(e.target.value)} placeholder="الجائزة" className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              <textarea rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="شروط ووصف المسابقة" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
            </>
          )}

          {/* JOB FORM */}
          {kind === 'job' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <select value={jobType} onChange={(e) => setJobType(e.target.value as 'opening' | 'shift')} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  <option value="opening">وظيفة دائمة</option>
                  <option value="shift">شفت يومي</option>
                </select>
                <select value={governorate} onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  {IRAQI_GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
                <input type="text" value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="اسم الكافيه أو المحمصة" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={salaryText} onChange={(e) => setSalaryText(e.target.value)} placeholder="الراتب أو الأجر" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="text" value={publicPhone} onChange={(e) => setPublicPhone(e.target.value)} placeholder="التواصل (اختياري للإدارة)" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                {jobType === 'shift' && (
                  <input type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                )}
              </div>
              <textarea rows={2} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="تفاصيل الوظيفة" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
            </>
          )}

          {/* OFFER FORM */}
          {kind === 'offer' && (
            <>
              <select value={offerCafeId} onChange={(e) => setOfferCafeId(e.target.value)} className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                {cafes.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.governorate})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={discountLabel} onChange={(e) => setDiscountLabel(e.target.value)} placeholder="نسبة الخصم مثل 15% أو 2+1" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              </div>
              <textarea rows={2} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="تفاصيل العرض" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
              <label className="flex items-center gap-2 text-xs text-[#2A1A14]">
                <input type="checkbox" checked={memberCardRequired} onChange={(e) => setMemberCardRequired(e.target.checked)} className="w-4 h-4 accent-[#8E1B1B]" />
                <span>يشترط إبراز بطاقة العضوية الرقمية</span>
              </label>
            </>
          )}

          {/* USED MARKET FORM */}
          {kind === 'market' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" value={priceIQD} onChange={(e) => setPriceIQD(e.target.value)} placeholder="السعر د.ع" className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
                <select value={governorate} onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)} className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm">
                  {IRAQI_GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <input type="text" value={publicPhone} onChange={(e) => setPublicPhone(e.target.value)} placeholder="التواصل (اختياري للإدارة)" className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm" />
              <textarea rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="وصف المعدة وحالتها" className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm" />
              <label className="flex items-center justify-center gap-2 min-h-[42px] px-3 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs cursor-pointer">
                <ImageIcon className="w-4 h-4 text-[#8E1B1B]" />
                <span>{photo ? 'تم اختيار صورة' : 'إرفاق صورة (اختياري)'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, setPhoto)} />
              </label>
            </>
          )}
        </div>

        {/* Footer Actions: Draft or Publish */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit('approved')}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>{saving ? 'جارٍ الحفظ...' : 'نشر مباشرة'}</span>
          </button>
          {supportsDraft && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit('draft')}
              className="min-h-[46px] px-4 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#E6D8C6] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4 text-[#8E1B1B]" />
              <span>حفظ كمسودة</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};
