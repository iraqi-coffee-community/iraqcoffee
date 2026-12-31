import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Droplets,
  Edit3,
  Flame,
  ImagePlus,
  Play,
  Plus,
  Scale,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, BREW_METHODS, GRINDER_TYPES } from '../../lib/constants';
import { getBrewCategory, hasRealCropPhoto } from '../../lib/coffeeLogic';
import { formatBaghdadDateTime, formatRelativeBaghdadTime } from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { BrewMethod, GrinderType, Recipe } from '../../types';
import { AppImage } from '../ui/AppImage';
import { EmptyState } from '../ui/StateViews';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';

export const RecipesScreen: React.FC<{
  initialCropId?: string;
  initialRecipeId?: string;
  initialGrinderId?: string;
}> = ({ initialCropId, initialRecipeId, initialGrinderId }) => {
  const {
    recipes,
    crops,
    roasteries,
    grinders,
    publicLoading,
    members,
    currentMember,
    roleMode,
    blockedUserIds,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    addGrinder,
    setAuthModalOpen,
    navigate,
    goBack,
    getScreenFilter,
    setScreenFilter,
    showToast,
    lang,
    t,
  } = useApp();

  const publishedCrops = useMemo(
    () => crops.filter((c) => c.status !== 'draft'),
    [crops]
  );
  const [visibleRecipesCount, setVisibleRecipesCount] = useState(15);

  const [storedView, setStoredView] = useState<'recipes' | 'grinders'>(() =>
    getScreenFilter<'recipes' | 'grinders'>('recipes', 'view', 'recipes')
  );
  const view: 'recipes' | 'grinders' = initialGrinderId
    ? 'grinders'
    : initialRecipeId
    ? 'recipes'
    : storedView;
  const setView = (next: 'recipes' | 'grinders') => {
    setStoredView(next);
    setScreenFilter('recipes', 'view', next);
  };

  const [methodFilter, setMethodFilterState] = useState<string>(() =>
    getScreenFilter<string>('recipes', 'methodFilter', 'الكل')
  );
  const [cropFilter, setCropFilterState] = useState<string>(() =>
    initialCropId || getScreenFilter<string>('recipes', 'cropFilter', 'الكل')
  );
  const setMethodFilter = (val: string) => {
    setMethodFilterState(val);
    setVisibleRecipesCount(15);
    setScreenFilter('recipes', 'methodFilter', val);
  };
  const setCropFilter = (val: string) => {
    setCropFilterState(val);
    setVisibleRecipesCount(15);
    setScreenFilter('recipes', 'cropFilter', val);
  };

  const selectedRecipe: Recipe | null = useMemo(
    () => (initialRecipeId ? recipes.find((r) => r.id === initialRecipeId) || null : null),
    [recipes, initialRecipeId]
  );
  const selectedGrinderId = initialGrinderId || null;

  const [showRecipeForm, setShowRecipeForm] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  // Recipe form state
  const [title, setTitle] = useState('');
  const [cropId, setCropId] = useState(initialCropId || publishedCrops[0]?.id || '');
  const [customCoffeeName, setCustomCoffeeName] = useState('');
  const [method, setMethod] = useState<BrewMethod>('V60');
  const [doseGrams, setDoseGrams] = useState('16');
  const [yieldGrams, setYieldGrams] = useState('');
  const [waterMl, setWaterMl] = useState('256');
  const [tempC, setTempC] = useState('92');
  const [timeDisplay, setTimeDisplay] = useState('2:45');
  const [grinderId, setGrinderId] = useState(grinders[0]?.id || '__custom__');
  const [customGrinderName, setCustomGrinderName] = useState('');
  const [grindSetting, setGrindSetting] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [recipePhoto, setRecipePhoto] = useState<string>('');
  const [formError, setFormError] = useState('');

  // Grinder guide & form state
  const [grinderFilter, setGrinderFilterState] = useState<string>(() =>
    getScreenFilter<string>('recipes', 'grinderFilter', 'الكل')
  );
  const [grinderCategoryFilter, setGrinderCategoryFilterState] = useState<'الكل' | 'فلتر' | 'إسبريسو'>(() =>
    getScreenFilter<'الكل' | 'فلتر' | 'إسبريسو'>('recipes', 'grinderCategoryFilter', 'الكل')
  );
  const setGrinderFilter = (val: string) => {
    setGrinderFilterState(val);
    setScreenFilter('recipes', 'grinderFilter', val);
  };
  const setGrinderCategoryFilter = (val: 'الكل' | 'فلتر' | 'إسبريسو') => {
    setGrinderCategoryFilterState(val);
    setScreenFilter('recipes', 'grinderCategoryFilter', val);
  };
  const [showGrinderForm, setShowGrinderForm] = useState(false);
  const [grName, setGrName] = useState('');
  const [grBrand, setGrBrand] = useState('');
  const [grType, setGrType] = useState<GrinderType>('يدوية');
  const [grPhoto, setGrPhoto] = useState<string>(ASSETS.usedGear);
  const [grError, setGrError] = useState('');

  const visibleRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (blockedUserIds.includes(r.authorId)) return false;
      if (methodFilter !== 'الكل' && r.method !== methodFilter) return false;
      if (cropFilter !== 'الكل' && r.cropId !== cropFilter) return false;
      return true;
    });
  }, [recipes, blockedUserIds, methodFilter, cropFilter]);

  const openCreateForm = (preselectedGrinderId?: string) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    setEditingRecipe(null);
    setTitle('');
    setCropId(initialCropId || publishedCrops[0]?.id || 'custom');
    setCustomCoffeeName('');
    setMethod('V60');
    setDoseGrams('16');
    setYieldGrams('');
    setWaterMl('256');
    setTempC('92');
    setTimeDisplay('2:45');
    setGrinderId(preselectedGrinderId || grinders[0]?.id || '__custom__');
    setCustomGrinderName('');
    setGrindSetting('');
    setStepsText('');
    setRecipePhoto('');
    setFormError('');
    setView('recipes');
    if (initialGrinderId || initialRecipeId) {
      navigate({ name: 'recipes' });
    }
    setShowRecipeForm(true);
  };

  const openEditForm = (rec: Recipe) => {
    setEditingRecipe(rec);
    setTitle(rec.title);
    setCropId(rec.cropId || 'custom');
    setCustomCoffeeName(rec.customCoffeeName || '');
    setMethod(rec.method);
    setDoseGrams(String(rec.doseGrams));
    setYieldGrams(rec.yieldGrams ? String(rec.yieldGrams) : '');
    setWaterMl(String(rec.waterMl));
    setTempC(String(rec.tempC));
    setTimeDisplay(rec.timeDisplay);
    const hasCatalogGrinder = Boolean(rec.grinderId && grinders.some((g) => g.id === rec.grinderId));
    setGrinderId(hasCatalogGrinder ? rec.grinderId : '__custom__');
    setCustomGrinderName(rec.customGrinderName || '');
    setGrindSetting(rec.grindSetting);
    setStepsText(rec.steps.join('\n'));
    setRecipePhoto(hasRealCropPhoto(rec.photo) ? rec.photo! : '');
    setFormError('');
    setShowRecipeForm(true);
    if (initialRecipeId) {
      navigate({ name: 'recipes' });
    }
  };

  const handleRecipePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'recipe',
        entityId: editingRecipe?.id || 'new',
      });
      setRecipePhoto(uploaded.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع صورة الوصفة.', 'error');
    }
  };

  const handleGrinderPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'recipe',
        entityId: 'grinder-new',
      });
      setGrPhoto(uploaded.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع صورة الطاحونة.', 'error');
    }
  };

  const handleSaveRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    if (title.trim().length < 3) {
      setFormError('يرجى إدخال عنوان واضح للوصفة.');
      return;
    }
    if (cropId === 'custom' && customCoffeeName.trim().length < 2) {
      setFormError('يرجى كتابة اسم المحصول أو اختيار محصول من القائمة.');
      return;
    }
    if (!grindSetting.trim()) {
      setFormError('يرجى إدخال درجة الطحن (مثال: 23 كليك أو رقم 7.2).');
      return;
    }
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (steps.length === 0) {
      setFormError('يرجى كتابة خطوة تحضير واحدة على الأقل.');
      return;
    }

    const payload = {
      authorId: editingRecipe ? editingRecipe.authorId : currentMember.id,
      authorName: editingRecipe ? (editingRecipe.authorName || currentMember.fullName) : currentMember.fullName,
      title: title.trim(),
      cropId: cropId === 'custom' ? undefined : cropId,
      customCoffeeName: cropId === 'custom' ? customCoffeeName.trim() : undefined,
      method,
      doseGrams: Number(doseGrams) || 16,
      yieldGrams: yieldGrams ? Number(yieldGrams) : undefined,
      waterMl: Number(waterMl) || 250,
      tempC: Number(tempC) || 92,
      timeDisplay: timeDisplay.trim() || '2:45',
      grinderId: grinderId === '__custom__' ? '' : grinderId,
      customGrinderName: grinderId === '__custom__' ? (customGrinderName.trim() || undefined) : undefined,
      grindSetting: grindSetting.trim(),
      steps,
      photo: recipePhoto.trim() || undefined,
    };

    if (editingRecipe) {
      updateRecipe(editingRecipe.id, payload);
    } else {
      addRecipe(payload);
    }
    setShowRecipeForm(false);
    setEditingRecipe(null);
  };

  const handleSaveGrinder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    if (!grName.trim() || !grBrand.trim()) {
      setGrError('يرجى إدخال اسم الطاحونة والشركة المصنّعة.');
      return;
    }
    addGrinder({
      name: grName.trim(),
      brand: grBrand.trim(),
      type: grType,
      photo: grPhoto || ASSETS.usedGear,
      addedByMemberId: currentMember.id,
    });
    setGrName('');
    setGrBrand('');
    setGrPhoto(ASSETS.usedGear);
    setGrError('');
    setShowGrinderForm(false);
  };

  const canManageRecipe = (rec: Recipe) =>
    roleMode === 'admin' || (currentMember && currentMember.id === rec.authorId);

  const resolveRecipeVisual = (
    rec: Recipe,
    preferThumb = false
  ): { src?: string; isLogo: boolean; alt: string } => {
    const linkedCrop = rec.cropId ? crops.find((c) => c.id === rec.cropId) : undefined;
    const linkedRoastery = linkedCrop
      ? roasteries.find((r) => r.id === linkedCrop.roasteryId)
      : undefined;
    const customRecPhoto =
      hasRealCropPhoto(rec.photo) && rec.photo !== ASSETS.v60Brew
        ? preferThumb
          ? rec.photoThumb || rec.photo
          : rec.photo
        : undefined;
    if (customRecPhoto) {
      return { src: customRecPhoto, isLogo: false, alt: rec.title };
    }
    if (linkedCrop && hasRealCropPhoto(linkedCrop.photo)) {
      return {
        src: preferThumb ? linkedCrop.photoThumb || linkedCrop.photo : linkedCrop.photo,
        isLogo: false,
        alt: linkedCrop.name,
      };
    }
    if (linkedRoastery?.logoImage) {
      return { src: linkedRoastery.logoImage, isLogo: true, alt: `شعار ${linkedRoastery.name}` };
    }
    if (hasRealCropPhoto(rec.photo)) {
      return {
        src: preferThumb ? rec.photoThumb || rec.photo : rec.photo,
        isLogo: false,
        alt: rec.title,
      };
    }
    return { src: undefined, isLogo: false, alt: rec.title };
  };

  return (
    <div className="space-y-4">
      {/* Top Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#E6D8C6]/60 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            setView('recipes');
            if (initialRecipeId || initialGrinderId) navigate({ name: 'recipes' });
          }}
          className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
            view === 'recipes' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          الوصفات ({recipes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setView('grinders');
            if (initialRecipeId || initialGrinderId) navigate({ name: 'recipes' });
          }}
          className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
            view === 'grinders' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          دليل الطواحين ({grinders.length})
        </button>
      </div>

      {view === 'recipes' && (
        <>
          {selectedRecipe ? (() => {
            const detailVisual = resolveRecipeVisual(selectedRecipe, false);
            return (
            <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
              <div className="bg-[#F6EDE0]/50 border-b border-[#E6D8C6]/60">
                <div className="w-full max-w-md mx-auto aspect-square overflow-hidden">
                  {detailVisual.src ? (
                    detailVisual.isLogo ? (
                      <div className="w-full h-full bg-white p-8 flex items-center justify-center">
                        <AppImage
                          src={detailVisual.src}
                          alt={detailVisual.alt}
                          className="w-full h-full object-contain"
                          loading="eager"
                        />
                      </div>
                    ) : (
                      <AppImage
                        src={detailVisual.src}
                        alt={detailVisual.alt}
                        className="w-full h-full object-cover"
                        loading="eager"
                      />
                    )
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F6EDE0] text-[#7A675C] p-6 text-center">
                      <Coffee className="w-9 h-9 text-[#8E1B1B]/45 mb-2" aria-hidden="true" />
                      <span className="text-xs font-semibold">لا توجد صورة بعد</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#8E1B1B] font-semibold">
                      {selectedRecipe.method} ·{' '}
                      {crops.find((c) => c.id === selectedRecipe.cropId)?.name ||
                        selectedRecipe.customCoffeeName ||
                        'محصول مخصص'}
                    </p>
                    <h2 className="font-heading text-lg font-bold text-[#2A1A14] mt-0.5">
                      {selectedRecipe.title}
                    </h2>
                    <p
                      className="text-xs text-[#7A675C] mt-1"
                      title={formatBaghdadDateTime(selectedRecipe.createdAt, lang)}
                    >
                      بقلم: {selectedRecipe.authorName || members.find((m) => m.id === selectedRecipe.authorId)?.fullName || t.cafeRatings.memberFallback} ·{' '}
                      {formatRelativeBaghdadTime(selectedRecipe.createdAt, lang)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={goBack}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] text-xs font-medium text-[#7A675C]"
                  >
                    كل الوصفات
                  </button>
                </div>

                {/* Brew Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#F6EDE0] text-center">
                    <Scale className="w-4 h-4 mx-auto text-[#8E1B1B] mb-1" aria-hidden="true" />
                    <div className="text-[11px] text-[#7A675C]">الجرعة</div>
                    <div className="text-sm font-bold tabular-nums">{selectedRecipe.doseGrams} غرام</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6EDE0] text-center">
                    <Droplets className="w-4 h-4 mx-auto text-[#8E1B1B] mb-1" aria-hidden="true" />
                    <div className="text-[11px] text-[#7A675C]">
                      {selectedRecipe.yieldGrams ? 'الناتج' : 'الماء'}
                    </div>
                    <div className="text-sm font-bold tabular-nums">
                      {selectedRecipe.yieldGrams
                        ? `${selectedRecipe.yieldGrams} غرام`
                        : `${selectedRecipe.waterMl} مل`}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6EDE0] text-center">
                    <Flame className="w-4 h-4 mx-auto text-[#8E1B1B] mb-1" aria-hidden="true" />
                    <div className="text-[11px] text-[#7A675C]">الحرارة</div>
                    <div className="text-sm font-bold tabular-nums">{selectedRecipe.tempC}°C</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F6EDE0] text-center">
                    <Clock className="w-4 h-4 mx-auto text-[#8E1B1B] mb-1" aria-hidden="true" />
                    <div className="text-[11px] text-[#7A675C]">الوقت</div>
                    <div className="text-sm font-bold tabular-nums">{selectedRecipe.timeDisplay}</div>
                  </div>
                </div>

                {/* Grinder Box */}
                <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#C49A3F]/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Settings2 className="w-4 h-4 text-[#C49A3F]" aria-hidden="true" />
                    <span className="text-[#7A675C]">الطاحونة:</span>
                    <strong className="text-[#2A1A14]">
                      {grinders.find((g) => g.id === selectedRecipe.grinderId)?.name ||
                        selectedRecipe.customGrinderName ||
                        'غير محدد'}
                    </strong>
                  </div>
                  <span className="text-sm font-bold text-[#8E1B1B]">{selectedRecipe.grindSetting}</span>
                </div>

                {/* Steps */}
                <div className="space-y-2">
                  <h3 className="font-heading text-sm font-bold text-[#2A1A14]">خطوات التحضير</h3>
                  <ol className="space-y-2">
                    {selectedRecipe.steps.map((st, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-[#2A1A14] leading-relaxed">
                        <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Direct launch into merged Brew Ratio + Live Timer */}
                <button
                  type="button"
                  onClick={() => navigate({ name: 'tools', subTab: 'ratio', recipeId: selectedRecipe.id })}
                  className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  <span>ابدأ الاستخلاص بهذه الوصفة في التايمر</span>
                </button>

                {/* Owner-only Edit / Delete */}
                {canManageRecipe(selectedRecipe) && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[#E6D8C6]">
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedRecipe)}
                      className="flex-1 min-h-[48px] rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>تعديل وصفتي</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteRecipe(selectedRecipe.id);
                        goBack();
                      }}
                      className="min-h-[48px] px-4 rounded-xl border border-[#8E1B1B]/30 text-[#8E1B1B] text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#8E1B1B]/5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>حذف</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
            );
          })() : showRecipeForm ? (
            <form
              onSubmit={handleSaveRecipe}
              className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-bold text-[#2A1A14]">
                  {editingRecipe ? 'تعديل الوصفة' : 'إضافة وصفة تحضير جديدة'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowRecipeForm(false)}
                  className="text-xs text-[#7A675C] min-h-[44px] px-2"
                >
                  إلغاء
                </button>
              </div>

              <div>
                <label htmlFor="rec-title" className="block text-sm font-medium mb-1">
                  عنوان الوصفة *
                </label>
                <input
                  id="rec-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: وصفة عشار المتوازنة على V60"
                  className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rec-crop" className="block text-sm font-medium mb-1">
                    المحصول
                  </label>
                  <select
                    id="rec-crop"
                    value={cropId}
                    onChange={(e) => setCropId(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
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
                  <label htmlFor="rec-method" className="block text-sm font-medium mb-1">
                    طريقة التحضير
                  </label>
                  <select
                    id="rec-method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as BrewMethod)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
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
                  <label htmlFor="rec-custom-coffee" className="block text-sm font-medium mb-1">
                    اسم القهوة / المحصول الآخر *
                  </label>
                  <input
                    id="rec-custom-coffee"
                    value={customCoffeeName}
                    onChange={(e) => setCustomCoffeeName(e.target.value)}
                    placeholder="مثال: إثيوبيا سيداما مجففة"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="rec-dose" className="block text-xs font-medium mb-1">
                    الجرعة (g)
                  </label>
                  <input
                    id="rec-dose"
                    type="number"
                    step="0.5"
                    value={doseGrams}
                    onChange={(e) => setDoseGrams(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rec-water" className="block text-xs font-medium mb-1">
                    الماء (ml)
                  </label>
                  <input
                    id="rec-water"
                    type="number"
                    value={waterMl}
                    onChange={(e) => setWaterMl(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rec-temp" className="block text-xs font-medium mb-1">
                    الحرارة (°C)
                  </label>
                  <input
                    id="rec-temp"
                    type="number"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="rec-time" className="block text-xs font-medium mb-1">
                    الوقت
                  </label>
                  <input
                    id="rec-time"
                    value={timeDisplay}
                    onChange={(e) => setTimeDisplay(e.target.value)}
                    placeholder="2:45"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              {method === 'Espresso' && (
                <div>
                  <label htmlFor="rec-yield" className="block text-xs font-medium mb-1">
                    ناتج الاستخلاص Yield (g)
                  </label>
                  <input
                    id="rec-yield"
                    type="number"
                    value={yieldGrams}
                    onChange={(e) => setYieldGrams(e.target.value)}
                    placeholder="36"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rec-grinder" className="block text-sm font-medium mb-1">
                    الطاحونة
                  </label>
                  <select
                    id="rec-grinder"
                    value={grinderId}
                    onChange={(e) => setGrinderId(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {grinders.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.type})
                      </option>
                    ))}
                    <option value="__custom__">{t.notices.customGrinderOption}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rec-grind" className="block text-sm font-medium mb-1">
                    درجة الطحن *
                  </label>
                  <input
                    id="rec-grind"
                    value={grindSetting}
                    onChange={(e) => setGrindSetting(e.target.value)}
                    placeholder="مثال: 23 كليك أو رقم 7.2"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
                  />
                </div>
              </div>

              {grinderId === '__custom__' && (
                <div>
                  <label htmlFor="rec-custom-grinder" className="block text-sm font-medium mb-1">
                    {t.notices.customGrinderLabel}
                  </label>
                  <input
                    id="rec-custom-grinder"
                    value={customGrinderName}
                    onChange={(e) => setCustomGrinderName(e.target.value)}
                    placeholder={t.notices.customGrinderPlaceholder}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label htmlFor="rec-steps" className="block text-sm font-medium mb-1">
                  خطوات التحضير (كل خطوة في سطر) *
                </label>
                <textarea
                  id="rec-steps"
                  rows={4}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder={'ترطيب 45 مل لمدة 45 ثانية\nصب 150 مل ببطء\nإكمال حتى 256 مل'}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2.5 text-sm"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
                  {formError}
                </p>
              )}

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#2A1A14]">صورة الوصفة (اختيارية — تُستخدم صورة المحصول تلقائياً عند تركها فارغة)</span>
                <div className="flex items-center gap-3">
                  {recipePhoto && (
                    <img
                      src={recipePhoto}
                      alt="معاينة صورة الوصفة"
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-16 aspect-square rounded-xl object-cover border border-[#E6D8C6]"
                    />
                  )}
                  <label className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/70 text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                    <ImagePlus className="w-4 h-4" />
                    <span>{recipePhoto ? 'تغيير الصورة' : 'اختيار صورة من جهازك'}</span>
                    <input type="file" accept="image/*" onChange={handleRecipePhotoChange} className="hidden" />
                  </label>
                  {recipePhoto && (
                    <button
                      type="button"
                      onClick={() => setRecipePhoto('')}
                      className="text-xs font-semibold text-[#8E1B1B]"
                    >
                      إزالة
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                {editingRecipe ? 'حفظ تعديلات الوصفة' : 'نشر الوصفة'}
              </button>
            </form>
          ) : (
            <>
              {/* Filter Bar & Add CTA */}
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="تصفية حسب المحصول"
                  value={cropFilter}
                  onChange={(e) => setCropFilter(e.target.value)}
                  className="flex-1 min-h-[48px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-sm"
                >
                  <option value="الكل">كل المحاصيل</option>
                  {publishedCrops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.origin ? `${c.name} (${c.origin})` : c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => openCreateForm()}
                  className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>أضف وصفة</span>
                </button>
              </div>

              {/* Method Chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {['الكل', 'V60', 'Espresso', 'Chemex', 'AeroPress', 'Kalita', 'Moka', 'French Press'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethodFilter(m)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      methodFilter === m
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Recipes List */}
              {publicLoading.recipes && visibleRecipes.length === 0 ? (
                <PublicListSkeleton variant="recipes" />
              ) : visibleRecipes.length === 0 ? (
                <EmptyState
                  title="لا توجد وصفات مطابقة"
                  description="كن أول من يشارك وصفة تحضير وإعدادات طحن لهذا الاختيار."
                  actionLabel="أضف وصفة جديدة"
                  onAction={() => openCreateForm()}
                />
              ) : (
                <div className="space-y-3">
                  {visibleRecipes.slice(0, visibleRecipesCount).map((rec) => {
                    const crop = crops.find((c) => c.id === rec.cropId);
                    const grinder = grinders.find((g) => g.id === rec.grinderId);
                    const author = members.find((m) => m.id === rec.authorId);
                    const cardVisual = resolveRecipeVisual(rec, true);
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => navigate({ name: 'recipes', recipeId: rec.id })}
                        className="w-full text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 hover:border-[#C49A3F] transition-colors flex gap-3.5"
                      >
                        <div className="w-24 h-24 aspect-square rounded-xl overflow-hidden border border-[#E6D8C6]/70 shrink-0 bg-[#F6EDE0]/60">
                          {cardVisual.src ? (
                            cardVisual.isLogo ? (
                              <div className="w-full h-full bg-white p-2 flex items-center justify-center">
                                <AppImage
                                  src={cardVisual.src}
                                  alt={cardVisual.alt}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            ) : (
                              <AppImage
                                src={cardVisual.src}
                                alt={cardVisual.alt}
                                className="w-full h-full object-cover"
                              />
                            )
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#8E1B1B]/45">
                              <Coffee className="w-6 h-6" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-xs text-[#8E1B1B] font-semibold">
                            {rec.method} · {crop?.name || rec.customCoffeeName || 'محصول مخصص'}
                          </div>
                          <h3 className="font-heading text-sm font-bold text-[#2A1A14] line-clamp-1">
                            {rec.title}
                          </h3>
                          <p className="text-xs text-[#7A675C] tabular-nums">
                            {rec.doseGrams}g · {rec.yieldGrams ? `${rec.yieldGrams}g ناتج` : `${rec.waterMl}ml`} ·{' '}
                            {rec.tempC}°C · {rec.timeDisplay}
                          </p>
                          <p className="text-xs text-[#2A1A14]/80">
                            {grinder?.name || rec.customGrinderName || 'طاحونة'}: <strong className="text-[#8E1B1B]">{rec.grindSetting}</strong>
                          </p>
                          <p className="text-[11px] text-[#7A675C]">
                            بواسطة {rec.authorName || author?.fullName || t.cafeRatings.memberFallback}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {visibleRecipes.length > visibleRecipesCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleRecipesCount((n) => n + 15)}
                      className="w-full min-h-[46px] rounded-2xl border border-[#C49A3F] bg-[#FFFDF9] text-[#8E1B1B] text-sm font-semibold hover:bg-[#FDF6E7]"
                    >
                      عرض المزيد ({visibleRecipes.length - visibleRecipesCount} وصفة متبقية)
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      {view === 'grinders' && (() => {
        const activeGrinder = selectedGrinderId
          ? grinders.find((g) => g.id === selectedGrinderId) || null
          : null;

        if (activeGrinder) {
          const allGrinderRecipes = recipes.filter(
            (r) => r.grinderId === activeGrinder.id && !blockedUserIds.includes(r.authorId)
          );
          const filterCount = allGrinderRecipes.filter((r) => getBrewCategory(r.method) === 'فلتر').length;
          const espressoCount = allGrinderRecipes.filter((r) => getBrewCategory(r.method) === 'إسبريسو').length;
          const filteredGrinderRecipes = allGrinderRecipes.filter((r) =>
            grinderCategoryFilter === 'الكل' ? true : getBrewCategory(r.method) === grinderCategoryFilter
          );

          return (
            <div className="space-y-4">
              {/* Grinder Detail Header */}
              <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={goBack}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-semibold text-[#2A1A14] flex items-center gap-1.5 hover:border-[#C49A3F]"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>العودة لدليل الطواحين</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateForm(activeGrinder.id)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1 hover:bg-[#6F1414]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>أضف وصفة لها</span>
                  </button>
                </div>

                <div className="flex items-center gap-3.5">
                  {activeGrinder.photo ? (
                    <AppImage
                      src={activeGrinder.photo}
                      alt={activeGrinder.name}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[#E6D8C6]"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B] shrink-0">
                      <Coffee className="w-7 h-7" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-heading text-base font-bold text-[#2A1A14]">{activeGrinder.name}</h2>
                    <p className="text-xs text-[#7A675C]">
                      {activeGrinder.brand} · {activeGrinder.type}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-2 text-xs tabular-nums">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F6EDE0] text-[#2A1A14] font-semibold">
                        إجمالي الوصفات: {allGrinderRecipes.length}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#C49A3F]/20 text-[#6F4F0F] font-semibold">
                        فلتر: {filterCount}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] font-semibold">
                        إسبريسو: {espressoCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Filter vs Espresso Category Tabs */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E6D8C6]">
                  {(
                    [
                      { id: 'الكل', label: `الكل (${allGrinderRecipes.length})` },
                      { id: 'فلتر', label: `فلتر (${filterCount})` },
                      { id: 'إسبريسو', label: `إسبريسو (${espressoCount})` },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setGrinderCategoryFilter(cat.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                        grinderCategoryFilter === cat.id
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grinder Recipes List */}
              {publicLoading.recipes && filteredGrinderRecipes.length === 0 ? (
                <PublicListSkeleton variant="recipes" />
              ) : filteredGrinderRecipes.length === 0 ? (
                <EmptyState
                  title={
                    grinderCategoryFilter === 'الكل'
                      ? `لا توجد وصفات مسجلة على ${activeGrinder.name} بعد`
                      : `لا توجد وصفات ${grinderCategoryFilter} مسجلة على ${activeGrinder.name}`
                  }
                  description="شارك إعدادات الطحن الخاصة بك على هذه الطاحونة ليستفيد باريستا المجتمع."
                  actionLabel="أضف أول وصفة لهذه الطاحونة"
                  onAction={() => openCreateForm(activeGrinder.id)}
                />
              ) : (
                <div className="space-y-3">
                  {filteredGrinderRecipes.map((rec) => {
                    const category = getBrewCategory(rec.method);
                    const crop = crops.find((c) => c.id === rec.cropId);
                    const author = members.find((m) => m.id === rec.authorId);
                    return (
                      <div
                        key={rec.id}
                        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3 hover:border-[#C49A3F] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                                  category === 'إسبريسو'
                                    ? 'bg-[#8E1B1B] text-white'
                                    : 'bg-[#C49A3F]/25 text-[#6F4F0F]'
                                }`}
                              >
                                {category}
                              </span>
                              <span className="text-xs font-semibold text-[#8E1B1B]">{rec.method}</span>
                              <span className="text-xs text-[#7A675C]">
                                · {crop?.name || rec.customCoffeeName || 'محصول مخصص'}
                              </span>
                            </div>
                            <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{rec.title}</h3>
                            <p className="text-[11px] text-[#7A675C] mt-0.5">
                              بواسطة {rec.authorName || author?.fullName || t.cafeRatings.memberFallback} · {rec.doseGrams}g /{' '}
                              {rec.yieldGrams ? `${rec.yieldGrams}g ناتج` : `${rec.waterMl}ml`} · {rec.tempC}°C ·{' '}
                              {rec.timeDisplay}
                            </p>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-[#F6EDE0] border border-[#C49A3F]/50 text-center shrink-0">
                            <div className="text-[10px] text-[#7A675C]">درجة الطحن</div>
                            <div className="text-xs font-bold text-[#8E1B1B]">{rec.grindSetting}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]/70">
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'tools', subTab: 'ratio', recipeId: rec.id })}
                            className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>ابدأ الاستخلاص بالتايمر</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate({ name: 'recipes', recipeId: rec.id })}
                            className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/60 text-xs font-semibold text-[#2A1A14] hover:border-[#C49A3F]"
                          >
                            تفاصيل الوصفة
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {['الكل', ...GRINDER_TYPES].map((gt) => (
                  <button
                    key={gt}
                    type="button"
                    onClick={() => setGrinderFilter(gt)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border ${
                      grinderFilter === gt
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    {gt}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowGrinderForm((v) => !v)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>أضف طاحونة</span>
              </button>
            </div>

            {showGrinderForm && (
              <form
                onSubmit={handleSaveGrinder}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                <h3 className="font-heading text-sm font-bold">إضافة طاحونة جديدة للدليل</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="gr-name" className="block text-xs font-medium mb-1">
                      اسم الموديل *
                    </label>
                    <input
                      id="gr-name"
                      value={grName}
                      onChange={(e) => setGrName(e.target.value)}
                      placeholder="مثال: Timemore Sculptor 078"
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="gr-brand" className="block text-xs font-medium mb-1">
                      الشركة *
                    </label>
                    <input
                      id="gr-brand"
                      value={grBrand}
                      onChange={(e) => setGrBrand(e.target.value)}
                      placeholder="Timemore"
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="gr-type" className="block text-xs font-medium mb-1">
                      النوع
                    </label>
                    <select
                      id="gr-type"
                      value={grType}
                      onChange={(e) => setGrType(e.target.value as GrinderType)}
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    >
                      {GRINDER_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src={grPhoto}
                    alt="معاينة صورة الطاحونة"
                    loading="lazy"
                    decoding="async"
                    className="w-14 h-14 rounded-xl object-cover border border-[#E6D8C6]"
                  />
                  <label className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/70 text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                    <ImagePlus className="w-4 h-4" />
                    <span>إرفاق صورة للطاحونة</span>
                    <input type="file" accept="image/*" onChange={handleGrinderPhotoChange} className="hidden" />
                  </label>
                </div>
                {grError && <p className="text-xs text-[#8E1B1B]">{grError}</p>}
                <button
                  type="submit"
                  className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold"
                >
                  حفظ الطاحونة
                </button>
              </form>
            )}

            <p className="text-xs text-[#7A675C]">
              اضغط على أي طاحونة لعرض الوصفات المسجلة عليها مصنّفة بين الفلتر والإسبريسو مع درجات الطحن.
            </p>

            {(() => {
              const filteredGrinders = grinders.filter(
                (g) => grinderFilter === 'الكل' || g.type === grinderFilter
              );
              if (publicLoading.grinders && filteredGrinders.length === 0) {
                return <PublicListSkeleton variant="grinders" />;
              }
              if (filteredGrinders.length === 0) {
                return <EmptyState title="لا توجد طواحين مطابقة حالياً" />;
              }
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredGrinders.map((g) => {
                    const gRecipes = recipes.filter(
                      (r) => r.grinderId === g.id && !blockedUserIds.includes(r.authorId)
                    );
                    const filterCount = gRecipes.filter((r) => getBrewCategory(r.method) === 'فلتر').length;
                    const espressoCount = gRecipes.filter((r) => getBrewCategory(r.method) === 'إسبريسو').length;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setGrinderCategoryFilter('الكل');
                          navigate({ name: 'recipes', grinderId: g.id });
                        }}
                        className="w-full text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center gap-3.5 hover:border-[#C49A3F] transition-colors"
                      >
                        {g.photo ? (
                          <AppImage
                            src={g.photo}
                            alt={g.name}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#E6D8C6]"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B] shrink-0">
                            <Coffee className="w-6 h-6" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3 className="font-heading text-sm font-bold text-[#2A1A14] truncate">{g.name}</h3>
                          <p className="text-xs text-[#7A675C]">
                            {g.brand} · {g.type}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] font-semibold tabular-nums">
                            <span className="px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F]">
                              {filterCount} فلتر
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B]">
                              {espressoCount} إسبريسو
                            </span>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#7A675C] shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        );
      })()}
    </div>
  );
};
