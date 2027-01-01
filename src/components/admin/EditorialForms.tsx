import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  MapPin,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { IRAQI_GOVERNORATES } from '../../lib/constants';
import {
  formatEventTimeRange,
  isOvernightEventTime,
  isValidHttpsUrl,
  isValidLessonVideoUrl,
  LESSON_MAX_BODY_BLOCKS,
  parseLessonBodyBlocks,
  splitLessonBodyInput,
  validateContestDates,
  validateEventTimes,
} from '../../lib/contentLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { Contest, EventItem, IraqiGovernorate, Lesson, MemberLevel } from '../../types';
import { AppImage } from '../ui/AppImage';
import { MapLocationPicker } from '../ui/IraqiCafesMap';

const LEVELS: MemberLevel[] = ['مبتدئ', 'متمرس', 'محترف', 'خبير'];
const CONTEST_CATEGORIES: Contest['category'][] = ['لاتيه آرت', 'وصفات تقطير', 'إسبريسو'];

interface EditorialImageFieldProps {
  entityType: 'lesson' | 'event' | 'contest';
  entityId?: string;
  label: string;
  photo: string;
  photoThumb: string;
  onChange: (next: { photo: string; photoThumb: string }) => void;
  onError: (message: string) => void;
}

const EditorialImageField: React.FC<EditorialImageFieldProps> = ({
  entityType,
  entityId,
  label,
  photo,
  photoThumb,
  onChange,
  onError,
}) => {
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType,
        entityId: entityId || 'new',
      });
      onChange({ photo: uploaded.url, photoThumb: uploaded.thumbUrl });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'تعذّر رفع الصورة حالياً.');
    } finally {
      setUploading(false);
    }
  };

  const preview = photoThumb || photo;

  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold text-[#2A1A14]">{label}</span>
      {preview ? (
        <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
          <AppImage
            src={preview}
            alt={label}
            className="w-24 h-16 rounded-lg object-cover border border-[#E6D8C6] shrink-0"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-[38px] px-3 rounded-lg border border-[#C49A3F] bg-white text-xs font-semibold text-[#2A1A14] hover:bg-[#FDF6E7] inline-flex items-center gap-1.5 cursor-pointer">
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8E1B1B]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#8E1B1B]" />
              )}
              <span>{uploading ? 'جارٍ الضغط والرفع...' : 'استبدال الصورة'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              disabled={uploading}
              onClick={() => onChange({ photo: '', photoThumb: '' })}
              className="min-h-[38px] px-3 rounded-lg border border-[#8E1B1B]/30 bg-white text-xs font-semibold text-[#8E1B1B] hover:bg-[#8E1B1B]/5 inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف</span>
            </button>
          </div>
        </div>
      ) : (
        <label className="flex items-center justify-center gap-2 min-h-[46px] px-3 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/45 hover:bg-[#F6EDE0]/75 text-xs font-semibold text-[#2A1A14] cursor-pointer transition-colors">
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
          ) : (
            <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
          )}
          <span>{uploading ? 'جارٍ ضغط الصورة ورفعها...' : `رفع ${label} (WebP مضغوط + مصغّرة)`}</span>
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      )}
    </div>
  );
};

/* ================= LESSON FORM ================= */
export interface LessonFormProps {
  mode: 'create' | 'edit';
  initial?: Lesson;
  onSubmit: (payload: Omit<Lesson, 'id'>) => Promise<boolean>;
  onCancel?: () => void;
  onError: (message: string) => void;
}

export const LessonForm: React.FC<LessonFormProps> = ({
  mode,
  initial,
  onSubmit,
  onCancel,
  onError,
}) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [level, setLevel] = useState<MemberLevel>(initial?.level || 'مبتدئ');
  const [durationMin, setDurationMin] = useState(initial?.durationMin ? String(initial.durationMin) : '');
  const [instructor, setInstructor] = useState(initial?.instructor || '');
  const [summary, setSummary] = useState(initial?.summary || '');
  const [bodyText, setBodyText] = useState((initial?.body || []).join('\n'));
  const [photo, setPhoto] = useState(initial?.photo || '');
  const [photoThumb, setPhotoThumb] = useState(initial?.photoThumb || '');
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl || '');
  const [status, setStatus] = useState<'draft' | 'published'>(initial?.status === 'draft' ? 'draft' : 'published');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      onError('عنوان الدرس مطلوب (3 أحرف على الأقل).');
      return;
    }
    const mins = Number(durationMin);
    if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
      onError('المدة بالدقائق مطلوبة (من 1 إلى 180 دقيقة).');
      return;
    }
    const lines = splitLessonBodyInput(bodyText);
    if (lines.length === 0) {
      onError('يرجى كتابة محتوى الدرس (فقرة واحدة على الأقل).');
      return;
    }
    const cleanVideo = videoUrl.trim();
    if (cleanVideo && !isValidLessonVideoUrl(cleanVideo)) {
      onError('رابط الفيديو يجب أن يبدأ بـ https:// ومن YouTube أو Instagram فقط.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: cleanTitle,
        level,
        durationMin: Math.round(mins),
        instructor: instructor.trim(),
        summary: summary.trim(),
        body: lines,
        photo: photo || undefined,
        photoThumb: photoThumb || undefined,
        videoUrl: cleanVideo || undefined,
        status: targetStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  const previewBlocks = showPreview ? parseLessonBodyBlocks(splitLessonBodyInput(bodyText)) : [];

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">عنوان الدرس *</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: أساسيات استخلاص القهوة المختصة"
          maxLength={160}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">المستوى *</label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as MemberLevel)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            {LEVELS.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">المدة (دقائق) *</label>
          <input
            type="number"
            min={1}
            max={180}
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder="مثال: 8"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">المحاضر / الكاتب</label>
          <input
            type="text"
            value={instructor}
            onChange={(e) => setInstructor(e.target.value)}
            placeholder="اسم المحاضر"
            maxLength={100}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">ملخص قصير</label>
        <input
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="ملخص يوضح ما سيتعلمه القارئ"
          maxLength={400}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#2A1A14]">
            محتوى الدرس * ({splitLessonBodyInput(bodyText).length}/{LESSON_MAX_BODY_BLOCKS} سطر)
          </label>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showPreview ? 'إخفاء المعاينة' : 'معاينة التنسيق'}</span>
          </button>
        </div>
        <p className="text-[11px] text-[#7A675C]">
          كل سطر فقرة · ابدأ بـ <code className="px-1 bg-[#F6EDE0] rounded">## </code> لعنوان فرعي،{' '}
          <code className="px-1 bg-[#F6EDE0] rounded">- </code> لقائمة نقطية،{' '}
          <code className="px-1 bg-[#F6EDE0] rounded">1. </code> لقائمة مرقمة (بدون HTML).
        </p>
        <textarea
          rows={6}
          value={bodyText}
          onChange={(e) => setBodyText(e.target.value)}
          placeholder={'## المقدمة\nاكتب فقرة الشرح هنا...\n- نقطة أولى\n- نقطة ثانية\n1. الخطوة الأولى\n2. الخطوة الثانية'}
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm leading-relaxed"
        />
        {showPreview && (
          <div className="p-3 rounded-xl bg-[#FDF6E7]/70 border border-[#C49A3F]/35 space-y-2 text-xs text-[#2A1A14]">
            {previewBlocks.length === 0 ? (
              <p className="text-[#7A675C]">لا يوجد محتوى للمعاينة بعد.</p>
            ) : (
              previewBlocks.map((block, idx) => {
                if (block.type === 'heading') {
                  return (
                    <h4 key={idx} className="font-heading text-sm font-bold text-[#8E1B1B]">
                      {block.text}
                    </h4>
                  );
                }
                if (block.type === 'ul') {
                  return (
                    <ul key={idx} className="list-disc list-inside space-y-1">
                      {block.items.map((it, j) => (
                        <li key={j}>{it}</li>
                      ))}
                    </ul>
                  );
                }
                if (block.type === 'ol') {
                  return (
                    <ol key={idx} className="list-decimal list-inside space-y-1">
                      {block.items.map((it, j) => (
                        <li key={j}>{it}</li>
                      ))}
                    </ol>
                  );
                }
                return <p key={idx}>{block.text}</p>;
              })
            )}
          </div>
        )}
      </div>

      <EditorialImageField
        entityType="lesson"
        entityId={initial?.id}
        label="صورة الدرس (اختياري)"
        photo={photo}
        photoThumb={photoThumb}
        onChange={({ photo: nextPhoto, photoThumb: nextThumb }) => {
          setPhoto(nextPhoto);
          setPhotoThumb(nextThumb);
        }}
        onError={onError}
      />

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">
          رابط فيديو YouTube أو Instagram (اختياري — https فقط)
        </label>
        <input
          type="url"
          dir="ltr"
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=... أو https://www.instagram.com/reel/..."
          maxLength={500}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      {mode === 'edit' && (
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">الحالة</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            <option value="published">منشور للجميع</option>
            <option value="draft">مسودة (للإدارة فقط)</option>
          </select>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
        {mode === 'create' ? (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('published')}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'نشر مباشرة'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('draft')}
              className="min-h-[44px] px-4 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#E6D8C6] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4 text-[#8E1B1B]" />
              <span>حفظ كمسودة</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(status)}
            className="min-h-[42px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
          >
            إلغاء
          </button>
        )}
      </div>
    </div>
  );
};

/* ================= EVENT FORM ================= */
export interface EventFormProps {
  mode: 'create' | 'edit';
  initial?: EventItem;
  onSubmit: (payload: Omit<EventItem, 'id' | 'attendeeIds'>) => Promise<boolean>;
  onCancel?: () => void;
  onError: (message: string) => void;
}

export const EventForm: React.FC<EventFormProps> = ({
  mode,
  initial,
  onSubmit,
  onCancel,
  onError,
}) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [date, setDate] = useState(initial?.date || '');
  const [startTime, setStartTime] = useState(initial?.startTime || '');
  const [endTime, setEndTime] = useState(initial?.endTime || '');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>(initial?.governorate || 'بغداد');
  const [location, setLocation] = useState(initial?.location || '');
  const [lat, setLat] = useState<number | undefined>(initial?.lat);
  const [lng, setLng] = useState<number | undefined>(initial?.lng);
  const [showMap, setShowMap] = useState(Boolean(initial?.lat && initial?.lng));
  const [priceStr, setPriceStr] = useState(
    typeof initial?.priceIQD === 'number' ? String(initial.priceIQD) : '0'
  );
  const [capacityStr, setCapacityStr] = useState(
    typeof initial?.capacity === 'number' && initial.capacity > 0 ? String(initial.capacity) : ''
  );
  const [registrationUrl, setRegistrationUrl] = useState(initial?.registrationUrl || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [photo, setPhoto] = useState(initial?.photo || '');
  const [photoThumb, setPhotoThumb] = useState(initial?.photoThumb || '');
  const [status, setStatus] = useState<'draft' | 'published'>(initial?.status === 'draft' ? 'draft' : 'published');
  const [saving, setSaving] = useState(false);

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      onError('عنوان الفعالية مطلوب (3 أحرف على الأقل).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      onError('تاريخ الفعالية مطلوب.');
      return;
    }
    const timeCheck = validateEventTimes(startTime, endTime);
    if (!timeCheck.valid) {
      onError(timeCheck.error || 'يرجى التحقق من وقت الفعالية.');
      return;
    }
    const cleanLocation = location.trim();
    if (cleanLocation.length < 2) {
      onError('مكان الفعالية مطلوب.');
      return;
    }
    const parsedPrice = priceStr.trim() === '' ? 0 : Number(priceStr);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 100_000_000) {
      onError('السعر يجب أن يكون رقماً صحيحاً (0 يعني مجاني).');
      return;
    }
    let parsedCapacity: number | undefined;
    if (capacityStr.trim() !== '') {
      const cap = Number(capacityStr);
      if (!Number.isInteger(cap) || cap < 1 || cap > 100_000) {
        onError('عدد المقاعد يجب أن يكون رقماً صحيحاً أكبر من 0.');
        return;
      }
      parsedCapacity = cap;
    }
    const cleanRegUrl = registrationUrl.trim();
    if (cleanRegUrl && !isValidHttpsUrl(cleanRegUrl)) {
      onError('رابط التسجيل يجب أن يبدأ بـ https:// فقط.');
      return;
    }

    const displayTime = formatEventTimeRange({
      startTime: startTime.trim(),
      endTime: endTime.trim() || undefined,
    });

    setSaving(true);
    try {
      await onSubmit({
        title: cleanTitle,
        date: date.trim(),
        time: displayTime,
        startTime: startTime.trim(),
        endTime: endTime.trim() || undefined,
        governorate,
        location: cleanLocation,
        lat,
        lng,
        priceIQD: Math.round(parsedPrice),
        capacity: parsedCapacity,
        registrationUrl: cleanRegUrl || undefined,
        photo: photo || undefined,
        photoThumb: photoThumb || undefined,
        description: description.trim(),
        status: targetStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">عنوان الفعالية *</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: جلسة تذوق محاصيل الموسم"
          maxLength={160}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">التاريخ *</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">وقت البداية (HH:MM) *</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">وقت النهاية (اختياري)</label>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
      </div>
      {isOvernightEventTime(startTime, endTime) && (
        <p className="text-xs text-[#8E1B1B] bg-[#FDF6E7] border border-[#C49A3F]/50 rounded-xl px-3 py-2 font-medium">
          تمتد الفعالية بعد منتصف الليل إلى اليوم التالي ({formatEventTimeRange({ startTime, endTime })})
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">المحافظة *</label>
          <select
            value={governorate}
            onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            {IRAQI_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">المكان / العنوان *</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="اسم الكافيه أو القاعة والعنوان"
            maxLength={200}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">السعر بالدينار (0 = مجاني)</label>
          <input
            type="number"
            min={0}
            max={100000000}
            step={500}
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            placeholder="0"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">عدد المقاعد (اختياري)</label>
          <input
            type="number"
            min={1}
            max={100000}
            value={capacityStr}
            onChange={(e) => setCapacityStr(e.target.value)}
            placeholder="اتركه فارغاً لعدد غير محدود"
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">
          رابط التسجيل الخارجي (اختياري — https فقط)
        </label>
        <input
          type="url"
          dir="ltr"
          value={registrationUrl}
          onChange={(e) => setRegistrationUrl(e.target.value)}
          placeholder="https://..."
          maxLength={500}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">تفاصيل الفعالية</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="برنامج الفعالية والتفاصيل المهمة..."
          maxLength={1200}
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
        />
      </div>

      {/* Interactive Map Picker (same as Cafes) */}
      <div className="space-y-2 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#8E1B1B]" />
            <span>
              الموقع على الخريطة (اختياري)
              {typeof lat === 'number' && typeof lng === 'number'
                ? ` · ${lat.toFixed(5)}, ${lng.toFixed(5)}`
                : ''}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {typeof lat === 'number' && typeof lng === 'number' && (
              <button
                type="button"
                onClick={() => {
                  setLat(undefined);
                  setLng(undefined);
                }}
                className="text-xs font-semibold text-[#8E1B1B]"
              >
                مسح الإحداثيات
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="min-h-[34px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold text-[#2A1A14]"
            >
              {showMap ? 'إخفاء الخريطة' : 'تحديد من الخريطة'}
            </button>
          </div>
        </div>
        {showMap && (
          <MapLocationPicker
            governorate={governorate}
            value={typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : null}
            onChange={(coords) => {
              setLat(coords.lat);
              setLng(coords.lng);
            }}
          />
        )}
      </div>

      <EditorialImageField
        entityType="event"
        entityId={initial?.id}
        label="صورة الفعالية (اختياري)"
        photo={photo}
        photoThumb={photoThumb}
        onChange={({ photo: nextPhoto, photoThumb: nextThumb }) => {
          setPhoto(nextPhoto);
          setPhotoThumb(nextThumb);
        }}
        onError={onError}
      />

      {mode === 'edit' && (
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">الحالة</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            <option value="published">منشورة للجميع</option>
            <option value="draft">مسودة (للإدارة فقط)</option>
          </select>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
        {mode === 'create' ? (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('published')}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'نشر مباشرة'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('draft')}
              className="min-h-[44px] px-4 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#E6D8C6] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4 text-[#8E1B1B]" />
              <span>حفظ كمسودة</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(status)}
            className="min-h-[42px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
          >
            إلغاء
          </button>
        )}
      </div>
    </div>
  );
};

/* ================= CONTEST FORM ================= */
export interface ContestFormProps {
  mode: 'create' | 'edit';
  initial?: Contest;
  onSubmit: (payload: Omit<Contest, 'id' | 'entries'>) => Promise<boolean>;
  onCancel?: () => void;
  onError: (message: string) => void;
}

export const ContestForm: React.FC<ContestFormProps> = ({
  mode,
  initial,
  onSubmit,
  onCancel,
  onError,
}) => {
  const [title, setTitle] = useState(initial?.title || '');
  const [category, setCategory] = useState<Contest['category']>(initial?.category || 'لاتيه آرت');
  const [prize, setPrize] = useState(initial?.prize || '');
  const [startDate, setStartDate] = useState(initial?.startDate || '');
  const [deadline, setDeadline] = useState(initial?.deadline || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [rules, setRules] = useState(initial?.rules || '');
  const [bannerImage, setBannerImage] = useState(initial?.bannerImage || '');
  const [bannerThumb, setBannerThumb] = useState(initial?.bannerThumb || '');
  const [active, setActive] = useState(initial ? initial.active !== false : true);
  const [status, setStatus] = useState<'draft' | 'published'>(initial?.status === 'draft' ? 'draft' : 'published');
  const [saving, setSaving] = useState(false);

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      onError('عنوان المسابقة مطلوب (3 أحرف على الأقل).');
      return;
    }
    const cleanPrize = prize.trim();
    if (cleanPrize.length < 2) {
      onError('يرجى كتابة الجائزة.');
      return;
    }
    const dateCheck = validateContestDates(startDate, deadline);
    if (!dateCheck.valid) {
      onError(dateCheck.error || 'تواريخ المسابقة غير صالحة.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: cleanTitle,
        category,
        prize: cleanPrize,
        startDate: startDate.trim() || undefined,
        deadline: deadline.trim(),
        description: description.trim(),
        rules: rules.trim() || undefined,
        bannerImage: bannerImage || undefined,
        bannerThumb: bannerThumb || undefined,
        active,
        status: targetStatus,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">عنوان المسابقة *</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="اسم المسابقة"
          maxLength={160}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">التصنيف *</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as Contest['category'])}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            {CONTEST_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">تاريخ البداية</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#2A1A14] mb-1">تاريخ النهاية *</label>
          <input
            type="date"
            value={deadline}
            min={startDate || undefined}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">الجائزة *</label>
        <input
          type="text"
          value={prize}
          onChange={(e) => setPrize(e.target.value)}
          placeholder="اكتب تفاصيل الجائزة"
          maxLength={200}
          className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">وصف المسابقة</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="فكرة المسابقة وكيفية المشاركة..."
          maxLength={1200}
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#2A1A14] mb-1">الشروط والأحكام</label>
        <textarea
          rows={3}
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          placeholder="شروط المشاركة ومعايير التقييم..."
          maxLength={2000}
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
        />
      </div>

      <EditorialImageField
        entityType="contest"
        entityId={initial?.id}
        label="صورة غلاف المسابقة (اختياري)"
        photo={bannerImage}
        photoThumb={bannerThumb}
        onChange={({ photo: nextPhoto, photoThumb: nextThumb }) => {
          setBannerImage(nextPhoto);
          setBannerThumb(nextThumb);
        }}
        onError={onError}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex items-center gap-2 text-xs font-semibold text-[#2A1A14] cursor-pointer">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="w-4 h-4 accent-[#8E1B1B]"
          />
          <span>المسابقة مفتوحة للمشاركة والتصويت</span>
        </label>

        {mode === 'edit' && (
          <select
            aria-label="حالة المسابقة"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
            className="min-h-[38px] rounded-lg border border-[#E6D8C6] bg-white px-3 text-xs font-semibold"
          >
            <option value="published">منشورة للجميع</option>
            <option value="draft">مسودة (للإدارة فقط)</option>
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
        {mode === 'create' ? (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('published')}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>{saving ? 'جارٍ الحفظ...' : 'نشر مباشرة'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('draft')}
              className="min-h-[44px] px-4 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#E6D8C6] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4 text-[#8E1B1B]" />
              <span>حفظ كمسودة</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(status)}
            className="min-h-[42px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-60"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
          >
            إلغاء
          </button>
        )}
      </div>
    </div>
  );
};
