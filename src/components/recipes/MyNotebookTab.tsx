import React, { useMemo, useState } from 'react';
import {
  BookLock,
  Clock,
  Droplets,
  Edit3,
  Flame,
  Lock,
  Plus,
  Scale,
  Search,
  Settings2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BREW_METHODS } from '../../lib/constants';
import {
  formatEspressoYieldForInput,
  formatEspressoYieldValue,
  normalizeGrinderModelKey,
  parseEspressoYieldInput,
} from '../../lib/grindersLogic';
import { BrewMethod, PrivateRecipe } from '../../types';
import { EmptyState } from '../ui/StateViews';
import { SearchableGrinderSelect } from './SearchableGrinderSelect';

export const MyNotebookTab: React.FC = () => {
  const {
    currentMember,
    privateRecipes,
    crops,
    grinders,
    addPrivateRecipe,
    updatePrivateRecipe,
    deletePrivateRecipe,
    setAuthModalOpen,
  } = useApp();

  const publishedCrops = useMemo(
    () => crops.filter((c) => c.status !== 'draft'),
    [crops]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('الكل');
  const [visibleCount, setVisibleCount] = useState(15);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PrivateRecipe | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [cropId, setCropId] = useState('custom');
  const [customCoffeeName, setCustomCoffeeName] = useState('');
  const [method, setMethod] = useState<BrewMethod>('V60');
  const [doseGrams, setDoseGrams] = useState('16');
  const [yieldInput, setYieldInput] = useState('');
  const [waterMl, setWaterMl] = useState('256');
  const [tempC, setTempC] = useState('92');
  const [timeDisplay, setTimeDisplay] = useState('2:45');
  const [grinderId, setGrinderId] = useState('__none__');
  const [customGrinderName, setCustomGrinderName] = useState('');
  const [grindSetting, setGrindSetting] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = normalizeGrinderModelKey(searchQuery);
    return privateRecipes.filter((rec) => {
      if (methodFilter !== 'الكل' && rec.method !== methodFilter) return false;
      if (!q) return true;
      const crop = rec.cropId ? crops.find((c) => c.id === rec.cropId) : undefined;
      const grinder = rec.grinderId ? grinders.find((g) => g.id === rec.grinderId) : undefined;
      const hay = normalizeGrinderModelKey(
        [
          rec.title,
          rec.method,
          rec.grindSetting,
          rec.customCoffeeName,
          rec.customGrinderName,
          rec.notes,
          crop?.name,
          grinder?.name,
          grinder?.brand,
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(q);
    });
  }, [privateRecipes, searchQuery, methodFilter, crops, grinders]);

  const openCreate = () => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    setEditing(null);
    setTitle('');
    setCropId(publishedCrops[0]?.id || 'custom');
    setCustomCoffeeName('');
    setMethod('V60');
    setDoseGrams('16');
    setYieldInput('');
    setWaterMl('256');
    setTempC('92');
    setTimeDisplay('2:45');
    setGrinderId('__none__');
    setCustomGrinderName('');
    setGrindSetting('');
    setStepsText('');
    setNotes('');
    setRating(0);
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (rec: PrivateRecipe) => {
    setEditing(rec);
    setTitle(rec.title);
    setCropId(rec.cropId || 'custom');
    setCustomCoffeeName(rec.customCoffeeName || '');
    setMethod(rec.method);
    setDoseGrams(String(rec.doseGrams));
    setYieldInput(formatEspressoYieldForInput(rec.yieldGrams, rec.yieldGramsMax));
    setWaterMl(String(rec.waterMl));
    setTempC(String(rec.tempC));
    setTimeDisplay(rec.timeDisplay);
    const hasCatalog = Boolean(rec.grinderId && grinders.some((g) => g.id === rec.grinderId));
    setGrinderId(hasCatalog ? rec.grinderId! : rec.customGrinderName ? '__custom__' : '__none__');
    setCustomGrinderName(rec.customGrinderName || '');
    setGrindSetting(rec.grindSetting);
    setStepsText(rec.steps.join('\n'));
    setNotes(rec.notes || '');
    setRating(rec.rating || 0);
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    if (title.trim().length < 2) {
      setFormError('يرجى إدخال عنوان واضح للوصفة.');
      return;
    }
    if (cropId === 'custom' && customCoffeeName.trim().length < 2) {
      setFormError('يرجى كتابة اسم القهوة أو اختيار محصول.');
      return;
    }
    if (!grindSetting.trim()) {
      setFormError('يرجى إدخال درجة الطحن.');
      return;
    }

    let parsedYield: number | undefined;
    let parsedYieldMax: number | undefined;
    if (method === 'Espresso') {
      const yRes = parseEspressoYieldInput(yieldInput);
      if (!yRes.valid) {
        setFormError(yRes.error || 'صيغة الناتج غير صالحة.');
        return;
      }
      parsedYield = yRes.yieldGrams;
      parsedYieldMax = yRes.yieldGramsMax;
    }

    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Omit<PrivateRecipe, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      title: title.trim(),
      cropId: cropId === 'custom' ? undefined : cropId,
      customCoffeeName: cropId === 'custom' ? customCoffeeName.trim() : undefined,
      method,
      doseGrams: Number(doseGrams) || 16,
      yieldGrams: method === 'Espresso' ? parsedYield : undefined,
      yieldGramsMax: method === 'Espresso' ? parsedYieldMax : undefined,
      waterMl: method === 'Espresso' ? parsedYield || Number(waterMl) || 36 : Number(waterMl) || 250,
      tempC: Number(tempC) || 92,
      timeDisplay: timeDisplay.trim() || '2:45',
      grinderId: grinderId === '__none__' || grinderId === '__custom__' ? undefined : grinderId,
      customGrinderName: grinderId === '__custom__' ? customGrinderName.trim() || undefined : undefined,
      grindSetting: grindSetting.trim(),
      steps,
      notes: notes.trim() || undefined,
      rating: rating >= 1 && rating <= 5 ? rating : undefined,
    };

    setSaving(true);
    const ok = editing
      ? await updatePrivateRecipe(editing.id, payload)
      : await addPrivateRecipe(payload);
    setSaving(false);
    if (ok) {
      setShowForm(false);
      setEditing(null);
    }
  };

  if (!currentMember) {
    return (
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#F6EDE0] text-[#8E1B1B] mx-auto flex items-center justify-center">
          <BookLock className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="font-heading text-base font-bold text-[#2A1A14]">دفتري الخاص بالوصفات</h2>
        <p className="text-xs text-[#7A675C] max-w-sm mx-auto leading-relaxed">
          سجّل وصفاتك وتجاربك الخاصة هنا. لا يراها أي عضو آخر ولا تظهر في البحث العام أو قوائم المجتمع.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[46px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
        >
          تسجيل الدخول لفتح دفتري
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Privacy Header */}
      <div className="p-3.5 rounded-2xl bg-[#F6EDE0]/80 border border-[#C49A3F]/50 flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Lock className="w-4 h-4 text-[#8E1B1B] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-bold text-[#2A1A14]">دفتري الخاص</h2>
            <p className="text-xs text-[#5A463B]">
              وصفاتك هنا خاصة بك وحدك، ولا تظهر لأي شخص آخر ولا في البحث العام.
            </p>
          </div>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>وصفة خاصة</span>
          </button>
        )}
      </div>

      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-bold text-[#2A1A14]">
              {editing ? 'تعديل الوصفة الخاصة' : 'إضافة وصفة إلى دفتري'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className="text-xs text-[#7A675C] min-h-[40px] px-2"
            >
              إلغاء
            </button>
          </div>

          <div>
            <label htmlFor="nb-title" className="block text-sm font-medium mb-1">
              عنوان الوصفة *
            </label>
            <input
              id="nb-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تجاربي على إثيوبيا ييرغاشيف"
              className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-crop" className="block text-sm font-medium mb-1">
                المحصول
              </label>
              <select
                id="nb-crop"
                value={cropId}
                onChange={(e) => setCropId(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {publishedCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.origin ? `${c.name} (${c.origin})` : c.name}
                  </option>
                ))}
                <option value="custom">محصول آخر (اكتب اسمه)</option>
              </select>
            </div>
            <div>
              <label htmlFor="nb-method" className="block text-sm font-medium mb-1">
                طريقة التحضير
              </label>
              <select
                id="nb-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as BrewMethod)}
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {BREW_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cropId === 'custom' && (
            <div>
              <label htmlFor="nb-custom-coffee" className="block text-sm font-medium mb-1">
                اسم القهوة / المحصول *
              </label>
              <input
                id="nb-custom-coffee"
                value={customCoffeeName}
                onChange={(e) => setCustomCoffeeName(e.target.value)}
                placeholder="مثال: كولومبيا هويلا مغسولة"
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="nb-dose" className="block text-xs font-medium mb-1">
                الجرعة (غم)
              </label>
              <input
                id="nb-dose"
                type="number"
                step="0.5"
                value={doseGrams}
                onChange={(e) => setDoseGrams(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            {method === 'Espresso' ? (
              <div>
                <label htmlFor="nb-yield" className="block text-xs font-medium mb-1">
                  الناتج (غم)
                </label>
                <input
                  id="nb-yield"
                  value={yieldInput}
                  onChange={(e) => setYieldInput(e.target.value)}
                  placeholder="38–40"
                  className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="nb-water" className="block text-xs font-medium mb-1">
                  الماء (مل)
                </label>
                <input
                  id="nb-water"
                  type="number"
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                />
              </div>
            )}
            <div>
              <label htmlFor="nb-temp" className="block text-xs font-medium mb-1">
                الحرارة (°C)
              </label>
              <input
                id="nb-temp"
                type="number"
                value={tempC}
                onChange={(e) => setTempC(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nb-time" className="block text-xs font-medium mb-1">
                الوقت
              </label>
              <input
                id="nb-time"
                value={timeDisplay}
                onChange={(e) => setTimeDisplay(e.target.value)}
                placeholder="2:45"
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <SearchableGrinderSelect
            grinders={grinders}
            value={grinderId}
            onChange={setGrinderId}
            method={method}
            idPrefix="nb"
          />

          {grinderId === '__custom__' && (
            <div>
              <label htmlFor="nb-custom-grinder" className="block text-sm font-medium mb-1">
                اسم الطاحونة
              </label>
              <input
                id="nb-custom-grinder"
                value={customGrinderName}
                onChange={(e) => setCustomGrinderName(e.target.value)}
                placeholder="مثال: طاحونتي اليدوية"
                className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="nb-grind" className="block text-sm font-medium mb-1">
              درجة الطحن *
            </label>
            <input
              id="nb-grind"
              value={grindSetting}
              onChange={(e) => setGrindSetting(e.target.value)}
              placeholder="مثال: 23 كليك أو 9E"
              className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="nb-steps" className="block text-sm font-medium mb-1">
              خطوات التحضير (اختياري — كل خطوة في سطر)
            </label>
            <textarea
              id="nb-steps"
              rows={3}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder={'ترطيب 45 مل لمدة 45 ثانية\nصب متوازن حتى النهاية'}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="nb-notes" className="block text-sm font-medium mb-1">
              ملاحظاتك الخاصة (اختياري)
            </label>
            <textarea
              id="nb-notes"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="الطعم، الحمضية، تعديلات المرة القادمة..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#7A675C]">تقييمك الشخصي:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating((prev) => (prev === star ? 0 : star))}
                aria-label={`تقييم ${star} من 5`}
                className="p-1"
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= rating ? 'fill-[#C49A3F] text-[#C49A3F]' : 'text-[#E6D8C6]'
                  }`}
                />
              </button>
            ))}
          </div>

          {formError && (
            <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-50"
          >
            {saving ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات في دفتري' : 'حفظ في دفتري'}
          </button>
        </form>
      ) : (
        <>
          {/* Search & Method Filter */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#7A675C] absolute start-3 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(15);
                }}
                placeholder="ابحث داخل دفتري..."
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] ps-9 pe-9 text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="مسح البحث"
                  className="absolute end-2.5 text-[#7A675C]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <select
              aria-label="تصفية دفتري حسب الطريقة"
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setVisibleCount(15);
              }}
              className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-sm"
            >
              <option value="الكل">كل الطرق</option>
              {BREW_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title={privateRecipes.length === 0 ? 'دفترك فارغ حالياً' : 'لا توجد وصفات مطابقة في دفترك'}
              description="احفظ تجاربك ودرجات الطحن والملاحظات الخاصة بك هنا للرجوع إليها في أي وقت."
              actionLabel="أضف أول وصفة خاصة"
              onAction={openCreate}
            />
          ) : (
            <div className="space-y-3">
              {filtered.slice(0, visibleCount).map((rec) => {
                const crop = rec.cropId ? crops.find((c) => c.id === rec.cropId) : undefined;
                const grinder = rec.grinderId ? grinders.find((g) => g.id === rec.grinderId) : undefined;
                const grinderLabel = grinder?.name || rec.customGrinderName || '';
                const yieldStr = formatEspressoYieldValue(rec.yieldGrams, rec.yieldGramsMax, 'short');
                return (
                  <article
                    key={rec.id}
                    className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#8E1B1B]">
                          {rec.method} · {crop?.name || rec.customCoffeeName || 'محصول مخصص'}
                        </div>
                        <h3 className="font-heading text-sm font-bold text-[#2A1A14] mt-0.5">{rec.title}</h3>
                      </div>
                      {rec.rating && rec.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/50 text-xs font-bold text-[#8E5B00] shrink-0 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-[#C49A3F] text-[#C49A3F]" />
                          {rec.rating}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                      <div className="p-2 rounded-xl bg-[#F6EDE0] flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{rec.doseGrams}g</span>
                      </div>
                      <div className="p-2 rounded-xl bg-[#F6EDE0] flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{yieldStr || `${rec.waterMl}ml`}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-[#F6EDE0] flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{rec.tempC}°C</span>
                      </div>
                      <div className="p-2 rounded-xl bg-[#F6EDE0] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>{rec.timeDisplay}</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FFFDF9] border border-[#C49A3F]/40 flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#5A463B]">
                        <Settings2 className="w-3.5 h-3.5 text-[#C49A3F]" />
                        {grinderLabel ? (
                          <>
                            <span>الطاحونة:</span>
                            <strong className="text-[#2A1A14]">{grinderLabel}</strong>
                          </>
                        ) : (
                          <span>درجة الطحن</span>
                        )}
                      </span>
                      <strong className="text-[#8E1B1B]">{rec.grindSetting}</strong>
                    </div>

                    {rec.steps.length > 0 && (
                      <ol className="space-y-1 text-xs text-[#2A1A14] list-decimal list-inside">
                        {rec.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    )}

                    {rec.notes && (
                      <p className="text-xs text-[#5A463B] bg-[#F6EDE0]/50 p-2.5 rounded-xl leading-relaxed">
                        {rec.notes}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-2 border-t border-[#E6D8C6]/70">
                      <button
                        type="button"
                        onClick={() => openEdit(rec)}
                        className="flex-1 min-h-[40px] rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-semibold text-[#2A1A14] inline-flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                      {confirmDeleteId === rec.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await deletePrivateRecipe(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-2.5 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C]"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          className="min-h-[40px] px-3.5 rounded-xl border border-[#8E1B1B]/30 text-[#8E1B1B] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {filtered.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 15)}
                  className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#8E1B1B] text-sm font-semibold"
                >
                  عرض المزيد ({filtered.length - visibleCount} متبقية)
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
