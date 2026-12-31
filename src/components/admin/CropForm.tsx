import React, { useEffect, useRef, useState } from 'react';
import { FileEdit, ImagePlus, Link2, Plus, Save, Send, Trash2 } from 'lucide-react';
import {
  buildCleanCropPayload,
  CROP_ROAST_LEVELS,
  CROP_SUITABLE_FOR_OPTIONS,
  CropFormDraft,
  hasRealCropPhoto,
  isValidHttpsUrl,
} from '../../lib/coffeeLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { Crop, CropRoastLevel, CropSuitableFor } from '../../types';

export function createEmptyCropDraft(): CropFormDraft {
  return {
    name: '',
    origin: '',
    region: '',
    process: '',
    variety: '',
    altitude: '',
    tastingNotesText: '',
    roastLevel: '',
    suitableFor: '',
    weightGrams: '',
    priceIQD: '',
    description: '',
    photo: '',
    photoThumb: '',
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
    process: crop.process || '',
    variety: crop.variety || '',
    altitude: crop.altitude || '',
    tastingNotesText: (crop.tastingNotes || []).join('، '),
    roastLevel: crop.roastLevel || '',
    suitableFor: crop.suitableFor || '',
    weightGrams: crop.weightGrams !== undefined ? String(crop.weightGrams) : '',
    priceIQD: crop.priceIQD !== undefined ? String(crop.priceIQD) : '',
    description: crop.description || '',
    photo: hasRealCropPhoto(crop.photo) ? crop.photo! : '',
    photoThumb: crop.photoThumb || '',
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
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode === 'edit' && initialCrop) {
      setDraft(cropToDraft(initialCrop));
    }
  }, [mode, initialCrop?.id]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'crop',
        entityId: roasteryId,
      });
      setDraft((prev) => ({
        ...prev,
        photo: uploaded.url,
        photoThumb: uploaded.thumbUrl,
      }));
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

    const payload = buildCleanCropPayload(roasteryId, {
      ...draft,
      purchaseUrl: cleanPurchaseUrl,
      status: targetStatus,
    });
    setSubmitting(true);
    try {
      const ok = await onSubmit(payload);
      if (ok && mode === 'add') {
        setDraft(createEmptyCropDraft());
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
            المنطقة / المزرعة
          </label>
          <input
            aria-label="المنطقة / المزرعة"
            maxLength={80}
            value={draft.region}
            onChange={(e) => setDraft({ ...draft, region: e.target.value })}
            placeholder="مثال: يرغاتشيف، هويلا"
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
            مناسب لـ
          </label>
          <select
            aria-label="مناسب لـ"
            value={draft.suitableFor}
            onChange={(e) => setDraft({ ...draft, suitableFor: e.target.value as CropSuitableFor | '' })}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          >
            <option value="">— غير محدد —</option>
            {CROP_SUITABLE_FOR_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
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

      {/* Rule د.3: Optional purchaseUrl (https:// only) */}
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

      {/* Photo Upload */}
      <div className="space-y-2">
        <span className="block text-[11px] font-semibold text-[#2A1A14]">صورة المحصول</span>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => fileRef.current?.click()}
            className="min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1.5 hover:border-[#C49A3F]"
          >
            <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
            <span>{uploadingPhoto ? 'جاري رفع الصورة...' : draft.photo ? 'تغيير الصورة' : 'رفع صورة'}</span>
          </button>
          {draft.photo && (
            <>
              <img
                src={draft.photoThumb || draft.photo}
                alt="معاينة صورة المحصول"
                className="w-16 h-16 aspect-square rounded-xl object-cover border border-[#E6D8C6]"
              />
              <button
                type="button"
                onClick={() => setDraft({ ...draft, photo: '', photoThumb: '' })}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#8E1B1B] inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>إزالة</span>
              </button>
            </>
          )}
        </div>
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

        {/* Rule د.2: Save as Draft (private to author, roastery owner/manager, and admin) */}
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
