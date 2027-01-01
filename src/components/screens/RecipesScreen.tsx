import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Droplets,
  Edit3,
  ExternalLink,
  Flame,
  ImagePlus,
  Info,
  Play,
  Plus,
  Scale,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, BREW_METHODS, GRINDER_TYPES } from '../../lib/constants';
import {
  formatCropSuitableForLabel,
  formatIQD,
  getBrewCategory,
  hasRealCropPhoto,
  isValidHttpsUrl,
} from '../../lib/coffeeLogic';
import {
  computeMemberGrindStats,
  filterAndSortGrinders,
  findDuplicateGrinderByName,
  formatEspressoYieldForInput,
  formatEspressoYieldValue,
  formatGrinderMethodRange,
  GRINDER_RANGE_METHODS,
  GRINDER_STARTING_POINT_NOTICE,
  GrinderSortKey,
  hasAnyGrinderRanges,
  parseEspressoYieldInput,
  searchRecipesAndCrops,
} from '../../lib/grindersLogic';
import { formatBaghdadDateTime, formatRelativeBaghdadTime } from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { BrewMethod, GrinderType, Recipe } from '../../types';
import { AppImage } from '../ui/AppImage';
import { EmptyState } from '../ui/StateViews';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';
import { SearchableGrinderSelect } from '../recipes/SearchableGrinderSelect';
import { MyNotebookTab } from '../recipes/MyNotebookTab';

type RecipesTabKey = 'recipes' | 'notebook' | 'grinders';

const GRINDERS_PAGE_SIZE = 24;

export const RecipesScreen: React.FC<{
  initialCropId?: string;
  initialRecipeId?: string;
  initialGrinderId?: string;
  initialSubTab?: RecipesTabKey;
}> = ({ initialCropId, initialRecipeId, initialGrinderId, initialSubTab }) => {
  const {
    recipes,
    privateRecipes,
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
    addPrivateRecipe,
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
  const [visibleGrindersCount, setVisibleGrindersCount] = useState(GRINDERS_PAGE_SIZE);

  const [storedView, setStoredView] = useState<RecipesTabKey>(() => {
    if (initialSubTab) return initialSubTab;
    return getScreenFilter<RecipesTabKey>('recipes', 'view', 'recipes');
  });
  const view: RecipesTabKey = initialGrinderId
    ? 'grinders'
    : initialRecipeId
    ? 'recipes'
    : initialSubTab
    ? initialSubTab
    : storedView;
  const setView = (next: RecipesTabKey) => {
    setStoredView(next);
    setScreenFilter('recipes', 'view', next);
  };

  // Unified search across recipes & published crops (Item 18ج)
  const [unifiedSearch, setUnifiedSearch] = useState('');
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
  const [cropId, setCropId] = useState(initialCropId || publishedCrops[0]?.id || 'custom');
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
  const [recipePhoto, setRecipePhoto] = useState<string>('');
  const [recipePhotoThumb, setRecipePhotoThumb] = useState<string>('');
  const [formError, setFormError] = useState('');

  // Grinder guide search, filter, sort & member-add form state (Item 16.أ–و)
  const [grinderSearch, setGrinderSearch] = useState('');
  const [grinderBrandFilter, setGrinderBrandFilter] = useState<string>('الكل');
  const [grinderFilter, setGrinderFilterState] = useState<string>(() =>
    getScreenFilter<string>('recipes', 'grinderFilter', 'الكل')
  );
  const [grinderSort, setGrinderSort] = useState<GrinderSortKey>('name');
  const [grinderCategoryFilter, setGrinderCategoryFilterState] = useState<'الكل' | 'فلتر' | 'إسبريسو'>(() =>
    getScreenFilter<'الكل' | 'فلتر' | 'إسبريسو'>('recipes', 'grinderCategoryFilter', 'الكل')
  );
  const setGrinderFilter = (val: string) => {
    setGrinderFilterState(val);
    setVisibleGrindersCount(GRINDERS_PAGE_SIZE);
    setScreenFilter('recipes', 'grinderFilter', val);
  };
  const setGrinderCategoryFilter = (val: 'الكل' | 'فلتر' | 'إسبريسو') => {
    setGrinderCategoryFilterState(val);
    setScreenFilter('recipes', 'grinderCategoryFilter', val);
  };

  // Member grinder quick-add (name, brand, type ONLY — ranges & photo are Admin manage_content only)
  const [showGrinderForm, setShowGrinderForm] = useState(false);
  const [grName, setGrName] = useState('');
  const [grBrand, setGrBrand] = useState('');
  const [grType, setGrType] = useState<GrinderType>('يدوية');
  const [grError, setGrError] = useState('');

  // Unified search results across public recipes & published crops (Item 18ج)
  const unifiedSearchResult = useMemo(
    () =>
      searchRecipesAndCrops(
        unifiedSearch,
        { recipes, crops, roasteries, grinders },
        blockedUserIds
      ),
    [unifiedSearch, recipes, crops, roasteries, grinders, blockedUserIds]
  );

  const visibleRecipes = useMemo(() => {
    const base = unifiedSearch.trim() ? unifiedSearchResult.recipes : recipes;
    return base.filter((r) => {
      if (blockedUserIds.includes(r.authorId)) return false;
      if (methodFilter !== 'الكل' && r.method !== methodFilter) return false;
      if (cropFilter !== 'الكل' && r.cropId !== cropFilter) return false;
      return true;
    });
  }, [unifiedSearch, unifiedSearchResult.recipes, recipes, blockedUserIds, methodFilter, cropFilter]);

  const matchedCrops = unifiedSearch.trim() ? unifiedSearchResult.crops : [];

  // Unique sorted brands for Grinder directory filter
  const grinderBrands = useMemo(() => {
    const set = new Set<string>();
    grinders.forEach((g) => {
      if (g.brand?.trim()) set.add(g.brand.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [grinders]);

  const recipeCountByGrinderId = useMemo(() => {
    const map = new Map<string, number>();
    recipes.forEach((r) => {
      if (blockedUserIds.includes(r.authorId)) return;
      if (!r.grinderId) return;
      map.set(r.grinderId, (map.get(r.grinderId) || 0) + 1);
    });
    return map;
  }, [recipes, blockedUserIds]);

  const filteredGrinders = useMemo(
    () =>
      filterAndSortGrinders(grinders, {
        query: grinderSearch,
        brand: grinderBrandFilter,
        type: grinderFilter,
        sortBy: grinderSort,
        recipeCountByGrinderId,
      }),
    [grinders, grinderSearch, grinderBrandFilter, grinderFilter, grinderSort, recipeCountByGrinderId]
  );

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
    setYieldInput('');
    setWaterMl('256');
    setTempC('92');
    setTimeDisplay('2:45');
    setGrinderId(preselectedGrinderId || '__none__');
    setCustomGrinderName('');
    setGrindSetting('');
    setStepsText('');
    setRecipePhoto('');
    setRecipePhotoThumb('');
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
    setYieldInput(formatEspressoYieldForInput(rec.yieldGrams, rec.yieldGramsMax));
    setWaterMl(String(rec.waterMl));
    setTempC(String(rec.tempC));
    setTimeDisplay(rec.timeDisplay);
    const hasCatalogGrinder = Boolean(rec.grinderId && grinders.some((g) => g.id === rec.grinderId));
    if (hasCatalogGrinder) {
      setGrinderId(rec.grinderId);
      setCustomGrinderName('');
    } else if (rec.customGrinderName?.trim()) {
      setGrinderId('__custom__');
      setCustomGrinderName(rec.customGrinderName);
    } else {
      setGrinderId('__none__');
      setCustomGrinderName('');
    }
    setGrindSetting(rec.grindSetting);
    setStepsText(rec.steps.join('\n'));
    setRecipePhoto(hasRealCropPhoto(rec.photo) ? rec.photo! : '');
    setRecipePhotoThumb(rec.photoThumb || '');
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
      setRecipePhotoThumb(uploaded.thumbUrl || '');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع صورة الوصفة.', 'error');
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

    let parsedYieldGrams: number | undefined;
    let parsedYieldGramsMax: number | undefined;
    let resolvedWaterMl = Number(waterMl) || 250;

    if (method === 'Espresso') {
      const parsed = parseEspressoYieldInput(yieldInput);
      if (!parsed.valid) {
        setFormError(parsed.error || 'يرجى إدخال ناتج صحيح (مثال: 36 أو 38–40).');
        return;
      }
      parsedYieldGrams = parsed.yieldGrams;
      parsedYieldGramsMax = parsed.yieldGramsMax;
      resolvedWaterMl = parsed.yieldGrams || Number(waterMl) || 36;
    }

    const payload = {
      authorId: editingRecipe ? editingRecipe.authorId : currentMember.id,
      authorName: editingRecipe ? (editingRecipe.authorName || currentMember.fullName) : currentMember.fullName,
      title: title.trim(),
      cropId: cropId === 'custom' ? undefined : cropId,
      customCoffeeName: cropId === 'custom' ? customCoffeeName.trim() : undefined,
      method,
      doseGrams: Number(doseGrams) || 16,
      yieldGrams: parsedYieldGrams,
      yieldGramsMax: parsedYieldGramsMax,
      waterMl: resolvedWaterMl,
      tempC: Number(tempC) || 92,
      timeDisplay: timeDisplay.trim() || '2:45',
      grinderId: grinderId === '__none__' || grinderId === '__custom__' ? '' : grinderId,
      customGrinderName: grinderId === '__custom__' ? (customGrinderName.trim() || undefined) : undefined,
      grindSetting: grindSetting.trim(),
      steps,
      photo: recipePhoto.trim() || undefined,
      photoThumb: recipePhoto.trim() ? (recipePhotoThumb.trim() || undefined) : undefined,
    };

    if (editingRecipe) {
      updateRecipe(editingRecipe.id, payload);
    } else {
      addRecipe(payload);
    }
    setShowRecipeForm(false);
    setEditingRecipe(null);
  };

  const handleSaveGrinder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    if (!grName.trim() || !grBrand.trim()) {
      setGrError('يرجى إدخال اسم الطاحونة والشركة المصنّعة.');
      return;
    }
    const dup = findDuplicateGrinderByName(grinders, grName.trim());
    if (dup) {
      setGrError(`توجد طاحونة بنفس الاسم مسبقاً (${dup.name}).`);
      return;
    }
    const ok = await addGrinder({
      name: grName.trim(),
      brand: grBrand.trim(),
      type: grType,
      addedByMemberId: currentMember.id,
    });
    if (ok) {
      setGrName('');
      setGrBrand('');
      setGrError('');
      setShowGrinderForm(false);
    }
  };

  const handleCopyRecipeToNotebook = async (rec: Recipe) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    const ok = await addPrivateRecipe({
      title: rec.title,
      cropId: rec.cropId,
      customCoffeeName: rec.customCoffeeName,
      method: rec.method,
      doseGrams: rec.doseGrams,
      yieldGrams: rec.yieldGrams,
      yieldGramsMax: rec.yieldGramsMax,
      waterMl: rec.waterMl,
      tempC: rec.tempC,
      timeDisplay: rec.timeDisplay,
      grinderId: rec.grinderId || undefined,
      customGrinderName: rec.customGrinderName,
      grindSetting: rec.grindSetting,
      steps: rec.steps,
    });
    if (ok) {
      showToast('تم حفظ نسخة من الوصفة في «دفتري» الخاص بك.', 'success');
    }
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

  const resolveGrinderDisplayName = (rec: Recipe): string | null => {
    const catalogGrinder = rec.grinderId ? grinders.find((g) => g.id === rec.grinderId) : undefined;
    if (catalogGrinder?.name) return catalogGrinder.name;
    const custom = rec.customGrinderName?.trim();
    return custom ? custom : null;
  };

  return (
    <div className="space-y-4">
      {/* Top 3-way Segmented Switch: الوصفات | دفتري | دليل الطواحين */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#E6D8C6]/60 rounded-2xl">
        <button
          type="button"
          onClick={() => {
            setView('recipes');
            if (initialRecipeId || initialGrinderId || initialSubTab) navigate({ name: 'recipes' });
          }}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors px-2 ${
            view === 'recipes' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          الوصفات ({recipes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setView('notebook');
            if (initialRecipeId || initialGrinderId || initialSubTab !== 'notebook') {
              navigate({ name: 'recipes', subTab: 'notebook' });
            }
          }}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors px-2 ${
            view === 'notebook' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          دفتري{currentMember ? ` (${privateRecipes.length})` : ''}
        </button>
        <button
          type="button"
          onClick={() => {
            setView('grinders');
            if (initialRecipeId || initialGrinderId || initialSubTab !== 'grinders') {
              navigate({ name: 'recipes', subTab: 'grinders' });
            }
          }}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors px-2 ${
            view === 'grinders' ? 'bg-[#FFFDF9] text-[#8E1B1B] shadow-xs' : 'text-[#7A675C]'
          }`}
        >
          الطواحين ({grinders.length})
        </button>
      </div>

      {/* Private Notebook Tab (Item 18ب) */}
      {view === 'notebook' && <MyNotebookTab />}

      {view === 'recipes' && (
        <>
          {selectedRecipe ? (() => {
            const detailVisual = resolveRecipeVisual(selectedRecipe, false);
            const resolvedGrinderName = resolveGrinderDisplayName(selectedRecipe);
            const yieldDisplay = formatEspressoYieldValue(
              selectedRecipe.yieldGrams,
              selectedRecipe.yieldGramsMax,
              'ar'
            );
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
                      className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] text-xs font-medium text-[#7A675C] shrink-0"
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
                        {yieldDisplay ? 'الناتج' : 'الماء'}
                      </div>
                      <div className="text-sm font-bold tabular-nums">
                        {yieldDisplay || `${selectedRecipe.waterMl} مل`}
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

                  {/* Grinder / Grind Setting Box (Item 18.ب: show ONLY "درجة الطحن" if no grinder selected) */}
                  <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#C49A3F]/50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Settings2 className="w-4 h-4 text-[#C49A3F]" aria-hidden="true" />
                      {resolvedGrinderName ? (
                        <>
                          <span className="text-[#7A675C]">الطاحونة:</span>
                          <strong className="text-[#2A1A14]">{resolvedGrinderName}</strong>
                        </>
                      ) : (
                        <span className="text-[#7A675C] font-medium">درجة الطحن</span>
                      )}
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

                  {/* Direct launch into merged Brew Ratio + Live Timer & Copy to Notebook */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'tools', subTab: 'ratio', recipeId: selectedRecipe.id })}
                      className="flex-1 min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-2 transition-colors px-4"
                    >
                      <Play className="w-4 h-4" />
                      <span>ابدأ الاستخلاص بهذه الوصفة في التايمر</span>
                    </button>
                    {currentMember && (
                      <button
                        type="button"
                        onClick={() => handleCopyRecipeToNotebook(selectedRecipe)}
                        className="min-h-[48px] px-4 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#6F4F0F] text-xs font-bold hover:bg-[#F6EDE0] flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <BookMarked className="w-4 h-4" />
                        <span>نسخ إلى دفتري</span>
                      </button>
                    )}
                  </div>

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

              {/* Metrics Row — Item 18.ج: For Espresso, replace Water with "الناتج (غم)" accepting single or range */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="rec-dose" className="block text-xs font-medium mb-1">
                    الجرعة (غم)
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
                {method === 'Espresso' ? (
                  <div>
                    <label htmlFor="rec-yield" className="block text-xs font-medium mb-1">
                      الناتج (غم)
                    </label>
                    <input
                      id="rec-yield"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={yieldInput}
                      onChange={(e) => setYieldInput(e.target.value)}
                      placeholder="36 أو 38–40"
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums text-left"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="rec-water" className="block text-xs font-medium mb-1">
                      الماء (مل)
                    </label>
                    <input
                      id="rec-water"
                      type="number"
                      value={waterMl}
                      onChange={(e) => setWaterMl(e.target.value)}
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                    />
                  </div>
                )}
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

              {/* Searchable Grinder Picker + Live Suggested Range (Item 18.أ) */}
              <div className="space-y-3">
                <SearchableGrinderSelect
                  grinders={grinders}
                  value={grinderId}
                  onChange={setGrinderId}
                  method={method}
                  customOptionLabel={t.notices.customGrinderOption}
                  idPrefix="rec"
                />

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
                <span className="block text-xs font-medium text-[#2A1A14]">
                  صورة الوصفة (اختيارية — تُستخدم صورة المحصول تلقائياً عند تركها فارغة)
                </span>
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
                      onClick={() => {
                        setRecipePhoto('');
                        setRecipePhotoThumb('');
                      }}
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
              {/* Unified Search Bar across Recipes & Crops (Item 18ج) */}
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="بحث موحد في الوصفات والمحاصيل"
                  value={unifiedSearch}
                  onChange={(e) => {
                    setUnifiedSearch(e.target.value);
                    setVisibleRecipesCount(15);
                  }}
                  placeholder="ابحث في الوصفات والمحاصيل (الاسم، المحمصة، المنشأ، الطريقة، الطاحونة)..."
                  className="w-full min-h-[48px] rounded-2xl border border-[#E6D8C6] bg-[#FFFDF9] ps-10 pe-10 text-sm text-[#2A1A14] placeholder:text-[#7A675C]"
                />
                {unifiedSearch && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => setUnifiedSearch('')}
                    className="absolute top-1/2 -translate-y-1/2 end-2 w-8 h-8 rounded-full flex items-center justify-center text-[#7A675C] hover:bg-[#F6EDE0]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Matched Crops Results when searching (Item 18ج) */}
              {unifiedSearch.trim() && matchedCrops.length > 0 && (
                <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-xs font-bold text-[#8E1B1B]">
                      المحاصيل المطابقة ({matchedCrops.length})
                    </h3>
                    <span className="text-[11px] text-[#7A675C]">اضغط لعرض المحصول والمحمصة</span>
                  </div>
                  <div className="space-y-2">
                    {matchedCrops.slice(0, 8).map((c) => {
                      const roastery = roasteries.find((r) => r.id === c.roasteryId);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            navigate({ name: 'roasteries', roasteryId: c.roasteryId, cropId: c.id })
                          }
                          className="w-full text-start p-2.5 rounded-xl bg-[#F6EDE0]/50 hover:bg-[#F6EDE0] border border-[#E6D8C6]/70 flex items-center gap-3 transition-colors"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-[#E6D8C6] shrink-0 flex items-center justify-center">
                            {hasRealCropPhoto(c.photo) ? (
                              <AppImage
                                src={c.photoThumb || c.photo!}
                                alt={c.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Coffee className="w-5 h-5 text-[#8E1B1B]/45" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-[#2A1A14] truncate">{c.name}</div>
                            <div className="text-[11px] text-[#7A675C] truncate">
                              {[
                                roastery?.name,
                                c.origin,
                                c.process,
                                c.suitableFor ? formatCropSuitableForLabel(c.suitableFor) : undefined,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                          {c.priceIQD !== undefined && (
                            <span className="text-xs font-bold text-[#8E1B1B] tabular-nums shrink-0">
                              {formatIQD(c.priceIQD)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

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
                matchedCrops.length > 0 ? (
                  <p className="text-xs text-[#7A675C] bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 text-center">
                    لا توجد وصفات مطابقة لهذا البحث حالياً — يمكنك تصفح المحاصيل المطابقة أعلاه أو إضافة أول وصفة لها.
                  </p>
                ) : (
                  <EmptyState
                    title="لا توجد وصفات مطابقة"
                    description="كن أول من يشارك وصفة تحضير وإعدادات طحن لهذا الاختيار."
                    actionLabel="أضف وصفة جديدة"
                    onAction={() => openCreateForm()}
                  />
                )
              ) : (
                <div className="space-y-3">
                  {unifiedSearch.trim() && (
                    <h3 className="font-heading text-xs font-bold text-[#7A675C] px-1">
                      الوصفات المطابقة ({visibleRecipes.length})
                    </h3>
                  )}
                  {visibleRecipes.slice(0, visibleRecipesCount).map((rec) => {
                    const crop = crops.find((c) => c.id === rec.cropId);
                    const author = members.find((m) => m.id === rec.authorId);
                    const cardVisual = resolveRecipeVisual(rec, true);
                    const grinderName = resolveGrinderDisplayName(rec);
                    const yieldShort = formatEspressoYieldValue(rec.yieldGrams, rec.yieldGramsMax, 'short');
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
                            {rec.doseGrams}g · {yieldShort || `${rec.waterMl}ml`} ·{' '}
                            {rec.tempC}°C · {rec.timeDisplay}
                          </p>
                          <p className="text-xs text-[#2A1A14]/80">
                            {grinderName ? `${grinderName}: ` : 'درجة الطحن: '}
                            <strong className="text-[#8E1B1B]">{rec.grindSetting}</strong>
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
          const memberStats = computeMemberGrindStats(allGrinderRecipes, activeGrinder.id, 3);
          const showRangesCard = hasAnyGrinderRanges(activeGrinder);
          const safeSourceUrl =
            activeGrinder.sourceUrl && isValidHttpsUrl(activeGrinder.sourceUrl)
              ? activeGrinder.sourceUrl
              : undefined;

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
                      {[
                        activeGrinder.brand,
                        activeGrinder.type,
                        activeGrinder.unit ? `الوحدة: ${activeGrinder.unit}` : undefined,
                        activeGrinder.clicksPerRotation
                          ? `${activeGrinder.clicksPerRotation} كليك/دورة`
                          : undefined,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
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

                {/* Suggested Grind Ranges Card (Item 16.د) */}
                {showRangesCard && (
                  <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/50 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-xs font-bold text-[#6F4F0F] flex items-center gap-1.5">
                        <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>درجات الطحن المقترحة حسب الطريقة</span>
                      </h3>
                      {activeGrinder.unit && (
                        <span className="text-[11px] font-semibold text-[#7A675C]">
                          ({activeGrinder.unit})
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {GRINDER_RANGE_METHODS.map((m) => {
                        const formatted = formatGrinderMethodRange(activeGrinder.ranges?.[m.key]);
                        if (!formatted) return null;
                        return (
                          <div
                            key={m.key}
                            className="p-2 rounded-xl bg-white/90 border border-[#E6D8C6] flex flex-col gap-0.5"
                          >
                            <span className="text-[11px] text-[#7A675C]">{m.shortLabel}</span>
                            <span className="text-xs font-bold text-[#2A1A14] tabular-nums" dir="ltr">
                              {formatted}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {activeGrinder.note && (
                      <p className="text-xs text-[#2A1A14] leading-relaxed">{activeGrinder.note}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#C49A3F]/30 text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[#6F4F0F] font-semibold">
                        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{GRINDER_STARTING_POINT_NOTICE}</span>
                      </span>
                      {(activeGrinder.sourceType || safeSourceUrl) && (
                        <span className="inline-flex items-center gap-1.5 text-[#7A675C]">
                          <span>المصدر:</span>
                          {safeSourceUrl ? (
                            <a
                              href={safeSourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#8E1B1B] font-semibold underline inline-flex items-center gap-0.5"
                            >
                              <span>{activeGrinder.sourceType || 'رابط المصدر'}</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="font-semibold text-[#2A1A14]">{activeGrinder.sourceType}</span>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Member Grind Settings Stats Card — min, median, max from >= 3 recipes (Item 16.هـ) */}
                {memberStats.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#F6EDE0]/70 border border-[#E6D8C6] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-xs font-bold text-[#2A1A14] flex items-center gap-1.5">
                        <BarChart3 className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
                        <span>درجات الأعضاء</span>
                      </h3>
                      <span className="text-[11px] text-[#7A675C]">
                        محسوبة من 3 وصفات على الأقل لكل طريقة
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {memberStats.map((st) => (
                        <div
                          key={st.method}
                          className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <strong className="text-[#8E1B1B]">{st.method}</strong>
                            <span className="text-[11px] text-[#7A675C] tabular-nums">
                              {st.count} وصفات
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1 text-center text-[11px] tabular-nums">
                            <div className="p-1.5 rounded-lg bg-[#F6EDE0]/60">
                              <div className="text-[#7A675C]">الأدنى</div>
                              <div className="font-bold text-[#2A1A14]">{st.min}</div>
                            </div>
                            <div className="p-1.5 rounded-lg bg-[#8E1B1B]/10">
                              <div className="text-[#8E1B1B]">الوسيط</div>
                              <div className="font-bold text-[#8E1B1B]">{st.median}</div>
                            </div>
                            <div className="p-1.5 rounded-lg bg-[#F6EDE0]/60">
                              <div className="text-[#7A675C]">الأعلى</div>
                              <div className="font-bold text-[#2A1A14]">{st.max}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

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
                    const yieldShort = formatEspressoYieldValue(rec.yieldGrams, rec.yieldGramsMax, 'short');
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
                            <p className="text-[11px] text-[#7A675C] mt-0.5 tabular-nums">
                              بواسطة {rec.authorName || author?.fullName || t.cafeRatings.memberFallback} · {rec.doseGrams}g /{' '}
                              {yieldShort || `${rec.waterMl}ml`} · {rec.tempC}°C · {rec.timeDisplay}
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
            {/* Search + Brand + Sort bar (Item 16.ب) */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="بحث في دليل الطواحين"
                    value={grinderSearch}
                    onChange={(e) => {
                      setGrinderSearch(e.target.value);
                      setVisibleGrindersCount(GRINDERS_PAGE_SIZE);
                    }}
                    placeholder="ابحث باسم الطاحونة أو الماركة..."
                    className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] ps-10 pe-3 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowGrinderForm((v) => !v)}
                  className="min-h-[46px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>أضف طاحونة</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="تصفية حسب الماركة"
                  value={grinderBrandFilter}
                  onChange={(e) => {
                    setGrinderBrandFilter(e.target.value);
                    setVisibleGrindersCount(GRINDERS_PAGE_SIZE);
                  }}
                  className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#2A1A14]"
                >
                  <option value="الكل">كل الماركات ({grinderBrands.length})</option>
                  {grinderBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="ترتيب الطواحين"
                  value={grinderSort}
                  onChange={(e) => setGrinderSort(e.target.value as GrinderSortKey)}
                  className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-xs font-semibold text-[#2A1A14]"
                >
                  <option value="name">ترتيب: الاسم</option>
                  <option value="brand">ترتيب: الماركة</option>
                  <option value="type">ترتيب: النوع</option>
                  <option value="recipes_desc">ترتيب: الأكثر وصفات</option>
                </select>
              </div>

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
            </div>

            {/* Member Add Grinder Form — ONLY name, brand, type (ranges & photo are Admin only) */}
            {showGrinderForm && (
              <form
                onSubmit={handleSaveGrinder}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                <h3 className="font-heading text-sm font-bold">إضافة طاحونة جديدة للدليل</h3>
                <p className="text-[11px] text-[#7A675C]">
                  أدخل اسم الموديل والماركة والنوع؛ وتتولى الإدارة إضافة الصورة ودرجات الطحن المرجعية لاحقاً.
                </p>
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
                      {GRINDER_TYPES.map((gt) => (
                        <option key={gt} value={gt}>
                          {gt}
                        </option>
                      ))}
                    </select>
                  </div>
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
              اضغط على أي طاحونة لعرض الدرجات المقترحة ودرجات الأعضاء والوصفات المسجلة عليها ({filteredGrinders.length} طاحونة).
            </p>

            {publicLoading.grinders && filteredGrinders.length === 0 ? (
              <PublicListSkeleton variant="grinders" />
            ) : filteredGrinders.length === 0 ? (
              <EmptyState title="لا توجد طواحين مطابقة حالياً" />
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredGrinders.slice(0, visibleGrindersCount).map((g) => {
                    const gRecipes = recipes.filter(
                      (r) => r.grinderId === g.id && !blockedUserIds.includes(r.authorId)
                    );
                    const filterCount = gRecipes.filter((r) => getBrewCategory(r.method) === 'فلتر').length;
                    const espressoCount = gRecipes.filter((r) => getBrewCategory(r.method) === 'إسبريسو').length;
                    const hasRanges = hasAnyGrinderRanges(g);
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
                            src={g.photoThumb || g.photo}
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
                          <p className="text-xs text-[#7A675C] truncate">
                            {g.brand} · {g.type}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] font-semibold tabular-nums">
                            {hasRanges && (
                              <span className="px-2 py-0.5 rounded-md bg-[#E6F4EA] text-[#1E6B3A]">
                                درجات مقترحة
                              </span>
                            )}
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
                {filteredGrinders.length > visibleGrindersCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleGrindersCount((n) => n + GRINDERS_PAGE_SIZE)}
                    className="w-full min-h-[46px] rounded-2xl border border-[#C49A3F] bg-[#FFFDF9] text-[#8E1B1B] text-sm font-semibold hover:bg-[#FDF6E7]"
                  >
                    عرض المزيد ({filteredGrinders.length - visibleGrindersCount} طاحونة متبقية)
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
