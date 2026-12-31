import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileEdit,
  ImagePlus,
  Link2,
  Plus,
  Save,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import {
  buildCleanCropPayload,
  CROP_MAX_TOTAL_PHOTOS,
  CROP_ROAST_LEVELS,
  CROP_SUITABLE_FOR_OPTIONS,
  CropFormDraft,
  formatCropSuitableForLabel,
  getCropGalleryImages,
  hasRealCropPhoto,
  isValidHttpsUrl,
  moveCropGalleryItem,
  removeCropGalleryItem,
  setCropGalleryMainItem,
  splitCropPhotoItems,
} from '../../lib/coffeeLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { Crop, CropRoastLevel, CropSuitableFor } from '../../types';

export function createEmptyCropDraft(): CropFormDraft {
  return {
    name: '',
    origin: '',
    region: '',
    producer: '',
    process: '',
    variety: '',
    altitude: '',
    tastingNotesText: '',
    roastLevel: '',
    suitableFor: '',
    cupScore: '',
    weightGrams: '',
    priceIQD: '',
    description: '',
    photo: '',
    photoThumb: '',
    photos: [],
    purchaseUrl: '',
    status: 'published',
    available: true,
  };
}

export function cropToDraft(crop: Crop): CropFormDraft {
  return {
    name: crop.name || '',
    origin: crop.origin || '',
    region: crop.region || '',
    producer: crop.producer || '',
    process: crop.process || '',
    variety: crop.variety || '',
    altitude: crop.altitude || '',
    tastingNotesText: (crop.tastingNotes || []).join('، '),
    roastLevel: crop.roastLevel || '',
    suitableFor: crop.suitableFor || '',
    cupScore: crop.cupScore !== undefined ? String(crop.cupScore) : '',
    weightGrams: crop.weightGrams !== undefined ? String(crop.weightGrams) : '',
    priceIQD: crop.priceIQD !== undefined ? String(crop.priceIQD) : '',
    description: crop.description || '',
    photo: hasRealCropPhoto(crop.photo) ? crop.photo! : '',
    photoThumb: crop.photoThumb || '',
    photos: Array.isArray(crop.photos) ? [...crop.photos] : [],
    purchaseUrl: crop.purchaseUrl || '',
    status: crop.status === 'draft' ? 'draft' : 'published',
    available: crop.available !== false,
  };
}

interface CropFormProps {
  mode: 'add' | 'edit';
  roasteryId: string;
  initialCrop?: Crop;
  busy?: boolean;
  onSubmit: (payload: Omit<Crop, 'id'>) => Promise<boolean> | boolean;
  onCancel?: () => void;
}

export const CropForm: React.FC<CropFormProps> = ({
  mode,
  roasteryId,
  initialCrop,
  busy = false,
  onSubmit,
  onCancel,
}) => {
  const [draft, setDraft] = useState<CropFormDraft>(() =>
    initialCrop ? cropToDraft(initialCrop) : createEmptyCropDraft()
  );
  const [thumbMap, setThumbMap] = useState<Record<string, string>>(() =>
    initialCrop?.photo && initialCrop?.photoThumb
      ? { [initialCrop.photo]: initialCrop.photoThumb }
      : {}
  );
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode === 'edit' && initialCrop) {
      setDraft(cropToDraft(initialCrop));
      setThumbMap(
        initialCrop.photo && initialCrop.photoThumb
          ? { [initialCrop.photo]: initialCrop.photoThumb }
          : {}
      );
    }
  }, [mode, initialCrop?.id]);

  const galleryItems = useMemo(
    () => getCropGalleryImages({ photo: draft.photo, photos: draft.photos }),
    [draft.photo, draft.photos]
  );

  const applyGalleryItems = (nextItems: string[], nextThumbs: Record<string, string> = thumbMap) => {
    const split = splitCropPhotoItems(nextItems, nextThumbs);
    setDraft((prev) => ({
      ...prev,
      photo: split.photo,
      photoThumb: split.photoThumb,
      photos: split.photos,
    }));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = CROP_MAX_TOTAL_PHOTOS - galleryItems.length;
    if (remainingSlots <= 0) {
      setError(`الحد الأقصى للصور هو ${CROP_MAX_TOTAL_PHOTOS} صور (صورة رئيسية + 4 صور إضافية).`);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setUploadingPhoto(true);
    setError('');
    try {
      const nextItems = [...galleryItems];
      const nextThumbs = { ...thumbMap };
      for (const file of toUpload) {
        const uploaded = await uploadImageToBlob(file, {
          entityType: 'crop',
          entityId: roasteryId,
        });
        if (!nextItems.includes(uploaded.url) && nextItems.length < CROP_MAX_TOTAL_PHOTOS) {
          nextItems.push(uploaded.url);
          if (uploaded.thumbUrl) {
            nextThumbs[uploaded.url] = uploaded.thumbUrl;
          }
        }
      }
      setThumbMap(nextThumbs);
      applyGalleryItems(nextItems, nextThumbs);
      if (files.length > remainingSlots) {
        setError(`تم رفع ${toUpload.length} صور فقط لأن الحد الأقصى هو ${CROP_MAX_TOTAL_PHOTOS} صور.`);
      }
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذّر رفع أو معالجة الصورة، يرجى اختيار صورة أخرى.'
      );
    } finally {
      setUploadingPhoto(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submitWithStatus = async (targetStatus: 'draft' | 'published') => {
    setError('');
    if (draft.name.trim().length < 2) {
      setError('يرجى إدخال اسم المحصول (حرفين على الأقل).');
      return;
    }
    if ((draft.cupScore || '').trim() !== '') {
      const score = Number((draft.cupScore || '').trim());
      if (!Number.isFinite(score) || score < 0 || score > 100) {
        setError('التقييم يجب أن يكون رقماً بين 0 و 100 (مثال: 86.5).');
        return;
      }
    }
    if (draft.weightGrams.trim() !== '') {
      const w = Number(draft.weightGrams.trim());
      if (!Number.isFinite(w) || w < 1 || w > 50000) {
        setError('الوزن بالغرام يجب أن يكون رقماً بين 1 و 50,000.');
        return;
      }
    }
    if (draft.priceIQD.trim() !== '') {
      const p = Number(draft.priceIQD.trim());
      if (!Number.isFinite(p) || p < 0 || p > 10000000) {
        setError('السعر يجب أن يكون رقماً صالحاً بالدينار العراقي.');
        return;
      }
    }
    const cleanPurchaseUrl = (draft.purchaseUrl || '').trim();
    if (cleanPurchaseUrl && !isValidHttpsUrl(cleanPurchaseUrl)) {
      setError('رابط الشراء يجب أن يبدأ بـ https:// فقط.');
      return;
    }

    const payload = buildCleanCropPayload(
      roasteryId,
      {
        ...draft,
        purchaseUrl: cleanPurchaseUrl,
        status: targetStatus,
      },
      mode === 'edit' ? initialCrop : undefined
    );
    setSubmitting(true);
    try {
      const ok = await onSubmit(payload);
      if (ok && mode === 'add') {
        setDraft(createEmptyCropDraft());
        setThumbMap({});
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitWithStatus('published');
  };

  const isDisabled = busy || submitting || uploadingPhoto;

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            اسم المحصول *
          </label>
          <input
            aria-label="اسم المحصول"
            required
            minLength={2}
            maxLength={120}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="مثال: السيّاب"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            الدولة
          </label>
          <input
            aria-label="الدولة"
            maxLength={80}
            value={draft.origin}
            onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
            placeholder="مثال: إثيوبيا، كولومبيا، البرازيل"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            المنطقة
          </label>
          <input
            aria-label="المنطقة"
            maxLength={80}
            value={draft.region}
            onChange={(e) => setDraft({ ...draft, region: e.target.value })}
            placeholder="مثال: يرغاتشيف، هويلا"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            المزرعة أو المنتج
          </label>
          <input
            aria-label="المزرعة أو المنتج"
            maxLength={120}
            value={draft.producer}
            onChange={(e) => setDraft({ ...draft, producer: e.target.value })}
            placeholder="مثال: مزرعة لا بالما أو اسم المنتج"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            المعالجة
          </label>
          <input
            aria-label="المعالجة"
            maxLength={80}
            value={draft.process}
            onChange={(e) => setDraft({ ...draft, process: e.target.value })}
            placeholder="مثال: مغسولة، مجففة، عسلية، لاهوائية"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            السلالة
          </label>
          <input
            aria-label="السلالة"
            maxLength={80}
            value={draft.variety}
            onChange={(e) => setDraft({ ...draft, variety: e.target.value })}
            placeholder="مثال: كاتورا، هيرلوم، بوربون"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            الارتفاع
          </label>
          <input
            aria-label="الارتفاع"
            maxLength={60}
            value={draft.altitude}
            onChange={(e) => setDraft({ ...draft, altitude: e.target.value })}
            placeholder="مثال: 1201–1380 م"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            التقييم (0–100)
          </label>
          <input
            aria-label="التقييم"
            type="number"
            step="0.1"
            min={0}
            max={100}
            value={draft.cupScore}
            onChange={(e) => setDraft({ ...draft, cupScore: e.target.value })}
            placeholder="مثال: 86.5"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            درجة التحميص
          </label>
          <select
            aria-label="درجة التحميص"
            value={draft.roastLevel}
            onChange={(e) => setDraft({ ...draft, roastLevel: e.target.value as CropRoastLevel | '' })}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          >
            <option value="">— غير محدد —</option>
            {CROP_ROAST_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            الاستخدام
          </label>
          <select
            aria-label="الاستخدام"
            value={draft.suitableFor}
            onChange={(e) => setDraft({ ...draft, suitableFor: e.target.value as CropSuitableFor | '' })}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          >
            <option value="">— غير محدد —</option>
            {CROP_SUITABLE_FOR_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {formatCropSuitableForLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            الوزن بالغرام
          </label>
          <input
            aria-label="الوزن بالغرام"
            type="number"
            min={1}
            max={50000}
            value={draft.weightGrams}
            onChange={(e) => setDraft({ ...draft, weightGrams: e.target.value })}
            placeholder="مثال: 250"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
            السعر (د.ع)
          </label>
          <input
            aria-label="السعر د.ع"
            type="number"
            min={0}
            max={10000000}
            value={draft.priceIQD}
            onChange={(e) => setDraft({ ...draft, priceIQD: e.target.value })}
            placeholder="مثال: 19000"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1">
          الإيحاءات (مفصولة بفواصل)
        </label>
        <input
          aria-label="الإيحاءات"
          value={draft.tastingNotesText}
          onChange={(e) => setDraft({ ...draft, tastingNotesText: e.target.value })}
          placeholder="مثال: ياسمين، خوخ، شوكولاتة بالحليب"
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-[11px] font-semibold text-[#2A1A14]">
            نبذة عن المحصول (حتى 1000 حرف)
          </label>
          <span className="text-[11px] text-[#7A675C] tabular-nums">
            {draft.description.length}/1000
          </span>
        </div>
        <textarea
          aria-label="نبذة عن المحصول"
          rows={3}
          maxLength={1000}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder="قصة المحصول، المزرعة، أو توصية التحضير..."
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs leading-relaxed"
        />
      </div>

      {/* Optional purchaseUrl (https:// only) */}
      <div>
        <label className="block text-[11px] font-semibold text-[#2A1A14] mb-1 flex items-center gap-1">
          <Link2 className="w-3.5 h-3.5 text-[#8E1B1B]" />
          <span>رابط الشراء (اختياري — https:// فقط)</span>
        </label>
        <input
          aria-label="رابط الشراء"
          type="url"
          dir="ltr"
          maxLength={500}
          value={draft.purchaseUrl || ''}
          onChange={(e) => setDraft({ ...draft, purchaseUrl: e.target.value })}
          placeholder="https://example.com/product/coffee"
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
        />
        <p className="text-[10px] text-[#7A675C] mt-1">
          عند إضافة رابط شراء صالح سيظهر للزوار زر «اطلب من المحمصة» في صفحة المحصول.
        </p>
      </div>

      {/* Multi-Photo Upload, Preview, Reorder, Set Main, Delete (1 main + up to 4 extra) */}
      <div className="space-y-2.5 p-3 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="block text-[11px] font-semibold text-[#2A1A14]">
              صور المحصول ({galleryItems.length}/{CROP_MAX_TOTAL_PHOTOS})
            </span>
            <span className="text-[10px] text-[#7A675C]">
              صورة رئيسية + حتى 4 صور إضافية. يمكنك تغيير الترتيب أو تعيين أي صورة كرئيسية.
            </span>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto || galleryItems.length >= CROP_MAX_TOTAL_PHOTOS}
              onClick={() => fileRef.current?.click()}
              className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1.5 hover:border-[#C49A3F] disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
              <span>
                {uploadingPhoto
                  ? 'جاري الرفع...'
                  : galleryItems.length === 0
                  ? 'رفع صورة'
                  : 'إضافة صور'}
              </span>
            </button>
          </div>
        </div>

        {galleryItems.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {galleryItems.map((url, idx) => {
              const isMain = idx === 0;
              return (
                <div
                  key={`${url}-${idx}`}
                  className={`rounded-xl overflow-hidden border bg-white flex flex-col ${
                    isMain ? 'border-[#8E1B1B]' : 'border-[#E6D8C6]'
                  }`}
                >
                  <div className="relative aspect-square bg-[#F6EDE0]/60">
                    <img
                      src={thumbMap[url] || url}
                      alt={isMain ? 'الصورة الرئيسية للمحصول' : `صورة إضافية ${idx}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {isMain && (
                      <span className="absolute top-1.5 start-1.5 px-2 py-0.5 rounded-md bg-[#8E1B1B] text-white text-[10px] font-bold inline-flex items-center gap-1">
                        <Star className="w-3 h-3" />
                        <span>رئيسية</span>
                      </span>
                    )}
                  </div>
                  <div className="p-1.5 space-y-1">
                    {!isMain && (
                      <button
                        type="button"
                        onClick={() => applyGalleryItems(setCropGalleryMainItem(galleryItems, idx))}
                        className="w-full min-h-[30px] px-2 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/70 text-[10px] font-bold text-[#2A1A14] hover:bg-[#F6E6C2]"
                      >
                        تعيين كرئيسية
                      </button>
                    )}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="تقديم الصورة"
                          onClick={() => applyGalleryItems(moveCropGalleryItem(galleryItems, idx, 'prev'))}
                          className="w-7 h-7 rounded-lg border border-[#E6D8C6] bg-white text-[#2A1A14] flex items-center justify-center disabled:opacity-35"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === galleryItems.length - 1}
                          aria-label="تأخير الصورة"
                          onClick={() => applyGalleryItems(moveCropGalleryItem(galleryItems, idx, 'next'))}
                          className="w-7 h-7 rounded-lg border border-[#E6D8C6] bg-white text-[#2A1A14] flex items-center justify-center disabled:opacity-35"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label="حذف الصورة"
                        onClick={() => applyGalleryItems(removeCropGalleryItem(galleryItems, idx))}
                        className="h-7 px-2 rounded-lg border border-[#E6D8C6] bg-white text-[#8E1B1B] text-[10px] font-semibold inline-flex items-center gap-1 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Availability Toggle */}
      <div className="flex items-center gap-4 pt-1">
        <span className="text-[11px] font-semibold text-[#2A1A14]">حالة التوفر:</span>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
          <input
            type="radio"
            name={`crop-avail-${mode}-${initialCrop?.id || roasteryId}`}
            checked={draft.available}
            onChange={() => setDraft({ ...draft, available: true })}
            className="accent-[#8E1B1B]"
          />
          <span>متوفر</span>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
          <input
            type="radio"
            name={`crop-avail-${mode}-${initialCrop?.id || roasteryId}`}
            checked={!draft.available}
            onChange={() => setDraft({ ...draft, available: false })}
            className="accent-[#8E1B1B]"
          />
          <span>نفد</span>
        </label>
      </div>

      {error && <p className="text-xs font-semibold text-[#8E1B1B]">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={isDisabled}
          className="min-h-[42px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-50"
        >
          {mode === 'add' ? (
            <Plus className="w-4 h-4" />
          ) : initialCrop?.status === 'draft' ? (
            <Send className="w-4 h-4" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>
            {mode === 'add'
              ? 'نشر المحصول'
              : initialCrop?.status === 'draft'
              ? 'نشر المحصول للزوار'
              : 'حفظ التعديلات'}
          </span>
        </button>

        {/* Save as Draft (private to author, roastery owner/manager, and admin) */}
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => void submitWithStatus('draft')}
          className="min-h-[42px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F6E6C2] disabled:opacity-50"
        >
          <FileEdit className="w-4 h-4 text-[#8E1B1B]" />
          <span>حفظ كمسودة</span>
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-3.5 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
          >
            إلغاء
          </button>
        )}
      </div>
    </form>
  );
};
