import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  Coffee,
  Droplets,
  FileDown,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Sliders,
  Star,
  Timer as TimerIcon,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BREW_METHODS } from '../../lib/constants';
import {
  buildBrewPourStages,
  calculateBrewRatio,
  calculateCupCost,
  diagnoseEspresso,
  formatIQD,
  getBeanRecipes,
  getBrewCategory,
} from '../../lib/coffeeLogic';
import { exportBrewRatioPdf, exportCupCostPdf } from '../../lib/canvasExport';
import { formatEspressoYieldValue } from '../../lib/grindersLogic';
import { getBaghdadDateIso } from '../../lib/dateUtils';
import { BrewMethod, PersonalBean, PersonalBeanRecipe, Recipe } from '../../types';
import { EmptyState } from '../ui/StateViews';

type ToolTab = 'ratio' | 'cost' | 'timer' | 'dialin' | 'water' | 'mybeans';

interface ActiveBrewMeta {
  key: string;
  title: string;
  sourceLabel: string;
  grindHint?: string;
  steps?: string[];
}

function mapMethodToOption(method: BrewMethod | string): string {
  const m = String(method).toLowerCase();
  if (m.includes('espresso') || m.includes('إسبريسو')) return 'إسبريسو (Espresso)';
  if (m.includes('chemex') || m.includes('كيمكس')) return 'كيمكس (Chemex)';
  if (m.includes('kalita') || m.includes('كاليتا')) return 'كاليتا ويف (Kalita)';
  if (m.includes('aeropress') || m.includes('إيروبريس')) return 'إيروبريس (AeroPress)';
  if (m.includes('french') || m.includes('فرينش')) return 'فرينش برس (French Press)';
  if (m.includes('moka') || m.includes('موكا')) return 'موكا بوت (Moka)';
  return 'V60 تقطير يدوي';
}

function formatStageSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ToolsScreen: React.FC<{ initialSubTab?: ToolTab; initialRecipeId?: string }> = ({
  initialSubTab,
  initialRecipeId,
}) => {
  const {
    t,
    currentMember,
    recipes,
    crops,
    grinders,
    personalBeans,
    addPersonalBean,
    addRecipeToPersonalBean,
    deleteRecipeFromPersonalBean,
    deletePersonalBean,
    setAuthModalOpen,
    showToast,
  } = useApp();

  // Map legacy 'timer' subTab into unified 'ratio' (Brew Ratio + Live Timer)
  const normalizeTab = (sub?: ToolTab): ToolTab => (sub === 'timer' ? 'ratio' : sub || 'ratio');
  const [tab, setTab] = useState<ToolTab>(normalizeTab(initialSubTab));

  useEffect(() => {
    if (initialSubTab) {
      setTab(normalizeTab(initialSubTab));
    }
  }, [initialSubTab]);

  // 1. Unified Brew Ratio Calculator + Live Guided Timer
  const [solveFor, setSolveFor] = useState<'water' | 'coffee'>('water');
  const [ratioMethod, setRatioMethod] = useState<string>('V60 تقطير يدوي');
  const [coffeeGrams, setCoffeeGrams] = useState(16);
  const [waterInputMl, setWaterInputMl] = useState(256);
  const [brewRatio, setBrewRatio] = useState(16);
  const [brewTempC, setBrewTempC] = useState(92);
  const [selectedRecipeKey, setSelectedRecipeKey] = useState<string>('custom');
  const [activeBrewMeta, setActiveBrewMeta] = useState<ActiveBrewMeta | null>(null);

  // Live Brew Timer state
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<{ label: string; time: string }[]>([]);
  const timerRef = useRef<number | null>(null);
  const timerSectionRef = useRef<HTMLDivElement | null>(null);

  const ratioResult = useMemo(
    () =>
      calculateBrewRatio({
        coffeeGrams,
        waterMl: waterInputMl,
        ratio: brewRatio,
        solveFor,
      }),
    [coffeeGrams, waterInputMl, brewRatio, solveFor]
  );

  const pourStages = useMemo(
    () =>
      buildBrewPourStages({
        method: ratioMethod,
        coffeeGrams: ratioResult.coffeeGrams,
        waterMl: ratioResult.waterMl,
      }),
    [ratioMethod, ratioResult.coffeeGrams, ratioResult.waterMl]
  );

  const isEspressoBrew = getBrewCategory(ratioMethod) === 'إسبريسو';
  const elapsedSec = Math.floor(elapsedMs / 1000);
  const activeStageIndex = useMemo(() => {
    if (elapsedMs === 0 && !running) return -1;
    const idx = pourStages.findIndex((s) => elapsedSec >= s.startSec && elapsedSec < s.endSec);
    if (idx >= 0) return idx;
    return pourStages.length - 1;
  }, [elapsedMs, running, elapsedSec, pourStages]);

  useEffect(() => {
    if (running) {
      const start = Date.now() - elapsedMs;
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - start);
      }, 100);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running]);

  const formatTimer = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
  };

  const resetTimer = () => {
    setRunning(false);
    setElapsedMs(0);
    setLaps([]);
  };

  const applyCommunityRecipe = (rec: Recipe, autoScroll = false) => {
    const dose = rec.doseGrams || 16;
    const isEsp = getBrewCategory(rec.method) === 'إسبريسو';
    const targetLiquid = isEsp ? rec.yieldGrams || rec.waterMl || 36 : rec.waterMl || 256;
    const computedRatio = Math.min(18, Math.max(1.5, Number((targetLiquid / dose).toFixed(1))));
    const grinder = grinders.find((g) => g.id === rec.grinderId);
    const crop = crops.find((c) => c.id === rec.cropId);

    setSolveFor('water');
    setRatioMethod(mapMethodToOption(rec.method));
    setCoffeeGrams(dose);
    setWaterInputMl(targetLiquid);
    setBrewRatio(computedRatio);
    setBrewTempC(rec.tempC || 92);
    setSelectedRecipeKey(`community:${rec.id}`);
    setActiveBrewMeta({
      key: `community:${rec.id}`,
      title: rec.title,
      sourceLabel: `${rec.method} · ${crop?.name || rec.customCoffeeName || 'وصفة المجتمع'}`,
      grindHint: grinder ? `${grinder.name} — ${rec.grindSetting}` : rec.grindSetting,
      steps: rec.steps,
    });
    resetTimer();
    if (autoScroll) {
      setTimeout(() => timerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120);
    }
  };

  const applyPersonalBeanRecipe = (bean: PersonalBean, beanRec: PersonalBeanRecipe) => {
    const isEsp = getBrewCategory(beanRec.method) === 'إسبريسو';
    const dose = beanRec.doseGrams || (isEsp ? 18 : 16);
    const targetLiquid = beanRec.waterMl || (isEsp ? 36 : 256);
    const computedRatio = Math.min(18, Math.max(1.5, Number((targetLiquid / dose).toFixed(1))));

    setSolveFor('water');
    setRatioMethod(mapMethodToOption(beanRec.method));
    setCoffeeGrams(dose);
    setWaterInputMl(targetLiquid);
    setBrewRatio(computedRatio);
    setBrewTempC(beanRec.tempC || (isEsp ? 93 : 92));
    setSelectedRecipeKey(`mybean:${bean.id}:${beanRec.id}`);
    setActiveBrewMeta({
      key: `mybean:${bean.id}:${beanRec.id}`,
      title: `${bean.beanName} (${beanRec.method})`,
      sourceLabel: `محاصيلي · ${bean.roasteryName}`,
      grindHint: beanRec.grindSetting,
      steps: beanRec.notes ? [beanRec.notes] : undefined,
    });
    resetTimer();
    setTab('ratio');
    showToast(`تم تجهيز وصفة ${bean.beanName} (${beanRec.method}) للاستخلاص المباشر`);
  };

  // Load initialRecipeId if routed from RecipesScreen or Grinder Guide
  useEffect(() => {
    if (!initialRecipeId) return;
    const found = recipes.find((r) => r.id === initialRecipeId);
    if (found) {
      applyCommunityRecipe(found, false);
      setTab('ratio');
    }
  }, [initialRecipeId, recipes]);

  // 2. Cup Cost Calculator
  const [drinkName, setDrinkName] = useState('لاتيه / فلات وايت (240 مل)');
  const [beanPriceKg, setBeanPriceKg] = useState(42000);
  const [cupDose, setCupDose] = useState(18);
  const [milkCost, setMilkCost] = useState(550);
  const [packagingCost, setPackagingCost] = useState(350);
  const [overheadCost, setOverheadCost] = useState(650);
  const [targetMargin, setTargetMargin] = useState(62);

  const costResult = useMemo(
    () =>
      calculateCupCost({
        beanPricePerKgIQD: beanPriceKg,
        doseGrams: cupDose,
        milkCostIQD: milkCost,
        cupPackagingCostIQD: packagingCost,
        overheadCostIQD: overheadCost,
        targetMarginPct: targetMargin,
      }),
    [beanPriceKg, cupDose, milkCost, packagingCost, overheadCost, targetMargin]
  );

  // 4. Espresso Dial-in Helper
  const [espDose, setEspDose] = useState(18.5);
  const [espYield, setEspYield] = useState(37);
  const [espTime, setEspTime] = useState(29);
  const [espTaste, setEspTaste] = useState<'حامض' | 'مر' | 'متوازن' | 'خفيف'>('حامض');
  const espDiagnosis = useMemo(
    () => diagnoseEspresso({ doseGrams: espDose, yieldGrams: espYield, timeSec: espTime, taste: espTaste }),
    [espDose, espYield, espTime, espTaste]
  );

  // 5. My Beans (محاصيلي) — supports multiple recipes per bean
  const [beanName, setBeanName] = useState('');
  const [beanRoastery, setBeanRoastery] = useState('');
  const [beanGrind, setBeanGrind] = useState('');
  const [beanMethod, setBeanMethod] = useState<BrewMethod>('V60');
  const [beanDose, setBeanDose] = useState('16');
  const [beanWater, setBeanWater] = useState('256');
  const [beanTemp, setBeanTemp] = useState('92');
  const [beanRating, setBeanRating] = useState(5);
  const [beanNotes, setBeanNotes] = useState('');
  const [showBeanForm, setShowBeanForm] = useState(false);

  // Inline "Add second/additional recipe to existing bean" form state
  const [addingRecipeForBeanId, setAddingRecipeForBeanId] = useState<string | null>(null);
  const [extraMethod, setExtraMethod] = useState<BrewMethod>('AeroPress');
  const [extraGrind, setExtraGrind] = useState('');
  const [extraDose, setExtraDose] = useState('15');
  const [extraWater, setExtraWater] = useState('240');
  const [extraTemp, setExtraTemp] = useState('91');
  const [extraRating, setExtraRating] = useState(5);
  const [extraNotes, setExtraNotes] = useState('');

  const myBeans = useMemo(
    () => (currentMember ? personalBeans.filter((b) => b.ownerId === currentMember.id) : []),
    [personalBeans, currentMember]
  );

  // Flatten all personal bean recipes for quick selection in merged Brew & Timer
  const myBeanRecipeOptions = useMemo(() => {
    const out: { key: string; label: string; bean: PersonalBean; recipe: PersonalBeanRecipe }[] = [];
    for (const bean of myBeans) {
      for (const rec of getBeanRecipes(bean)) {
        out.push({
          key: `mybean:${bean.id}:${rec.id}`,
          label: `${bean.beanName} — ${rec.method} (${rec.grindSetting})`,
          bean,
          recipe: rec,
        });
      }
    }
    return out;
  }, [myBeans]);

  // 5 clean tool tabs (Ratio & Timer are now unified!)
  const chips: { id: ToolTab; label: string }[] = [
    { id: 'ratio', label: t.toolsTabs.ratio },
    { id: 'cost', label: t.toolsTabs.cost },
    { id: 'dialin', label: t.toolsTabs.dialin },
    { id: 'water', label: t.toolsTabs.water },
    { id: 'mybeans', label: t.toolsTabs.mybeans },
  ];

  const handleSelectQuickRecipe = (value: string) => {
    setSelectedRecipeKey(value);
    if (value === 'custom') {
      setActiveBrewMeta(null);
      resetTimer();
      return;
    }
    if (value.startsWith('community:')) {
      const id = value.replace('community:', '');
      const rec = recipes.find((r) => r.id === id);
      if (rec) applyCommunityRecipe(rec, false);
      return;
    }
    if (value.startsWith('mybean:')) {
      const opt = myBeanRecipeOptions.find((o) => o.key === value);
      if (opt) applyPersonalBeanRecipe(opt.bean, opt.recipe);
    }
  };

  const handleExportRatioPdf = () => {
    exportBrewRatioPdf({
      methodName: activeBrewMeta ? `${activeBrewMeta.title} (${ratioMethod})` : ratioMethod,
      coffeeGrams: ratioResult.coffeeGrams,
      waterMl: ratioResult.waterMl,
      ratio: ratioResult.ratio,
      solveFor,
      tempC: brewTempC,
      memberName: currentMember?.fullName,
      memberNumber: currentMember?.memberNumber,
    });
    showToast('تم تصدير تقرير حاسبة النسب بصيغة PDF بالعربية');
  };

  const handleExportCostPdf = () => {
    exportCupCostPdf({
      drinkName,
      beanPricePerKgIQD: beanPriceKg,
      doseGrams: cupDose,
      milkCostIQD: milkCost,
      cupPackagingCostIQD: packagingCost,
      overheadCostIQD: overheadCost,
      targetMarginPct: targetMargin,
      coffeeCostIQD: costResult.coffeeCostIQD,
      totalCostIQD: costResult.totalCostIQD,
      suggestedPriceIQD: costResult.suggestedPriceIQD,
      grossProfitIQD: costResult.grossProfitIQD,
      memberName: currentMember?.fullName,
      memberNumber: currentMember?.memberNumber,
    });
    showToast('تم تصدير تقرير كلفة وتسعير الكوب بصيغة PDF بالعربية');
  };

  const handleStartDirectBrew = () => {
    setRunning(true);
    setTimeout(() => timerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
  };

  return (
    <div className="space-y-4">
      {/* 5 Tool Chips (Merged Brew Ratio & Timer) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            onClick={() => setTab(c.id)}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              tab === c.id
                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* 1. UNIFIED BREW RATIO CALCULATOR + LIVE GUIDED BREW TIMER */}
      {tab === 'ratio' && (
        <div className="space-y-4">
          <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-[#8E1B1B]" aria-hidden="true" />
                  محطة النسب والاستخلاص المباشر
                </h2>
                <p className="text-xs text-[#7A675C] mt-0.5">
                  اختر وصفتك أو خصّص النسبة وابدأ الاستخلاص بالتايمر التفاعلي مباشرة في نفس الشاشة
                </p>
              </div>
            </div>

            {/* Quick Recipe Selector (Community + My Beans) */}
            <div className="p-3.5 rounded-2xl bg-[#F6EDE0]/80 border border-[#C49A3F]/50 space-y-2.5">
              <label htmlFor="quick-recipe-picker" className="flex items-center gap-1.5 text-xs font-bold text-[#2A1A14]">
                <BookOpen className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
                <span>اختر وصفة جاهزة لتبدأ الاستخلاص مباشرة</span>
              </label>
              <select
                id="quick-recipe-picker"
                value={selectedRecipeKey}
                onChange={(e) => handleSelectQuickRecipe(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm font-medium text-[#2A1A14]"
              >
                <option value="custom">— تخصيص يدوي (أدخل وزن البن والنسبة بنفسك) —</option>
                {myBeanRecipeOptions.length > 0 && (
                  <optgroup label="من محاصيلي الخاصة">
                    {myBeanRecipeOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="من وصفات المجتمع">
                  {recipes.map((r) => (
                    <option key={r.id} value={`community:${r.id}`}>
                      {r.title} ({r.method} · {r.doseGrams}g /{' '}
                      {r.yieldGrams
                        ? formatEspressoYieldValue(r.yieldGrams, r.yieldGramsMax, 'short')
                        : `${r.waterMl}ml`}
                      )
                    </option>
                  ))}
                </optgroup>
              </select>

              {activeBrewMeta && (
                <div className="p-3 rounded-xl bg-[#FFFDF9] border border-[#E6D8C6] space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#8E1B1B]">{activeBrewMeta.title}</p>
                      <p className="text-[11px] text-[#7A675C]">{activeBrewMeta.sourceLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectQuickRecipe('custom')}
                      className="text-[11px] font-semibold text-[#7A675C] hover:text-[#8E1B1B] px-2 py-1"
                    >
                      تخصيص يدوي
                    </button>
                  </div>
                  {activeBrewMeta.grindHint && (
                    <p className="text-xs text-[#2A1A14] flex items-center gap-1.5">
                      <Settings2 className="w-3.5 h-3.5 text-[#C49A3F] shrink-0" aria-hidden="true" />
                      <span>
                        درجة الطحن: <strong>{activeBrewMeta.grindHint}</strong>
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSolveFor('water')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                  solveFor === 'water'
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#F6EDE0]/70 text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                احسب الماء من البن
              </button>
              <button
                type="button"
                onClick={() => setSolveFor('coffee')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                  solveFor === 'coffee'
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#F6EDE0]/70 text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                احسب البن من الماء
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ratio-method" className="block text-xs font-medium text-[#7A675C] mb-1">
                  طريقة التحضير
                </label>
                <select
                  id="ratio-method"
                  value={ratioMethod}
                  onChange={(e) => setRatioMethod(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                >
                  <option value="V60 تقطير يدوي">V60 تقطير يدوي</option>
                  <option value="كيمكس (Chemex)">كيمكس (Chemex)</option>
                  <option value="كاليتا ويف (Kalita)">كاليتا ويف (Kalita)</option>
                  <option value="إيروبريس (AeroPress)">إيروبريس (AeroPress)</option>
                  <option value="إسبريسو (Espresso)">إسبريسو (Espresso)</option>
                  <option value="فرينش برس (French Press)">فرينش برس (French Press)</option>
                  <option value="موكا بوت (Moka)">موكا بوت (Moka)</option>
                </select>
              </div>

              {solveFor === 'water' ? (
                <div>
                  <label htmlFor="ratio-coffee-g" className="block text-xs font-medium text-[#7A675C] mb-1">
                    وزن البن (غرام)
                  </label>
                  <input
                    id="ratio-coffee-g"
                    type="number"
                    step="0.5"
                    min="1"
                    value={coffeeGrams}
                    onChange={(e) => setCoffeeGrams(Number(e.target.value))}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm font-bold tabular-nums"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="ratio-water-ml" className="block text-xs font-medium text-[#7A675C] mb-1">
                    {isEspressoBrew ? 'الناتج المطلوب (غرام)' : 'كمية الماء المطلوبة (مل)'}
                  </label>
                  <input
                    id="ratio-water-ml"
                    type="number"
                    step="10"
                    min="20"
                    value={waterInputMl}
                    onChange={(e) => setWaterInputMl(Number(e.target.value))}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm font-bold tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#7A675C]">نسبة التحضير (1 : {brewRatio})</span>
                <div className="flex flex-wrap gap-1.5">
                  {[2, 15, 16, 17].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setBrewRatio(preset);
                        if (preset === 2) setRatioMethod('إسبريسو (Espresso)');
                      }}
                      className={`min-h-[44px] min-w-[48px] px-3 rounded-xl text-xs font-semibold border tabular-nums transition-colors ${
                        brewRatio === preset
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                      }`}
                    >
                      1:{preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                aria-label="نسبة التحضير"
                type="range"
                min="1.5"
                max="18"
                step="0.5"
                value={brewRatio}
                onChange={(e) => setBrewRatio(Number(e.target.value))}
                className="w-full accent-[#8E1B1B]"
              />
            </div>

            <div>
              <label htmlFor="ratio-temp" className="block text-xs font-medium text-[#7A675C] mb-1">
                درجة حرارة الماء (°C): <strong className="text-[#2A1A14] tabular-nums">{brewTempC}°C</strong>
              </label>
              <input
                id="ratio-temp"
                type="range"
                min="85"
                max="96"
                value={brewTempC}
                onChange={(e) => setBrewTempC(Number(e.target.value))}
                className="w-full accent-[#8E1B1B]"
              />
            </div>

            {/* Result Card */}
            <div className="rounded-2xl bg-[#8E1B1B] text-[#FFFDF9] p-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[11px] text-[#E8CFA0]">البن</div>
                <div className="font-heading text-xl font-bold tabular-nums">{ratioResult.coffeeGrams}g</div>
              </div>
              <div>
                <div className="text-[11px] text-[#E8CFA0]">{isEspressoBrew ? 'الناتج (Yield)' : 'الماء'}</div>
                <div className="font-heading text-xl font-bold tabular-nums">
                  {ratioResult.waterMl}
                  {isEspressoBrew ? 'g' : 'ml'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#E8CFA0]">
                  {isEspressoBrew ? 'الحرارة' : 'الترطيب (Bloom)'}
                </div>
                <div className="font-heading text-xl font-bold tabular-nums">
                  {isEspressoBrew ? `${brewTempC}°C` : `${Math.round(ratioResult.coffeeGrams * 2.5)}ml`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleStartDirectBrew}
                className="min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] transition-colors flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>{running ? 'الاستخلاص شغّال الآن ↓' : 'ابدأ الاستخلاص مباشرة بالتايمر'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportRatioPdf}
                className="min-h-[48px] rounded-xl bg-[#C49A3F] text-[#2A1A14] text-sm font-bold hover:bg-[#b58b32] transition-colors flex items-center justify-center gap-2"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                <span>تصدير الخطة كملف PDF</span>
              </button>
            </div>
          </section>

          {/* INTEGRATED LIVE GUIDED BREW TIMER */}
          <section
            ref={timerSectionRef}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#8E1B1B]">
                <TimerIcon className="w-5 h-5" aria-hidden="true" />
                <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                  تايمر الاستخلاص التفاعلي ({isEspressoBrew ? 'إسبريسو' : 'فلتر'})
                </h3>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F6EDE0] text-[#8E1B1B] tabular-nums">
                {ratioResult.coffeeGrams}g · {ratioResult.waterMl}
                {isEspressoBrew ? 'g' : 'ml'} · {brewTempC}°C
              </span>
            </div>

            <div
              data-testid="brew-timer-display"
              className="font-mono text-5xl font-bold text-[#2A1A14] tabular-nums py-4 text-center bg-[#F6EDE0] rounded-2xl border border-[#E6D8C6]"
            >
              {formatTimer(elapsedMs)}
            </div>

            {/* Active Guided Stage Callout */}
            {activeStageIndex >= 0 && pourStages[activeStageIndex] && (
              <div
                data-testid="active-brew-stage"
                className="p-3.5 rounded-xl bg-[#8E1B1B] text-[#FFFDF9] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[11px] text-[#E8CFA0] font-semibold">المرحلة الحالية</div>
                  <div className="font-heading text-sm font-bold mt-0.5">
                    {pourStages[activeStageIndex].label}
                  </div>
                  <div className="text-xs text-[#F6EDE0]/90 mt-0.5">{pourStages[activeStageIndex].tip}</div>
                </div>
                <div className="text-center px-3 py-1.5 rounded-xl bg-white/15 shrink-0 tabular-nums">
                  <div className="text-[10px] text-[#E8CFA0]">الوزن المستهدف</div>
                  <div className="font-heading text-base font-bold">
                    {pourStages[activeStageIndex].targetWaterMl}
                    {isEspressoBrew ? 'g' : 'ml'}
                  </div>
                </div>
              </div>
            )}

            {/* Timer Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="flex-1 sm:flex-none min-h-[48px] px-6 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#6F1414]"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'إيقاف مؤقت' : elapsedMs > 0 ? 'استئناف الاستخلاص' : 'ابدأ الاستخلاص'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const stageLabel =
                    pourStages[laps.length]?.label || `مرحلة ${laps.length + 1}`;
                  setLaps((prev) => [...prev, { label: stageLabel, time: formatTimer(elapsedMs) }]);
                }}
                className="min-h-[48px] px-4 rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#2A1A14] text-sm font-semibold"
              >
                تسجيل مرحلة
              </button>
              <button
                type="button"
                onClick={resetTimer}
                aria-label="إعادة ضبط التايمر"
                className="min-w-[48px] min-h-[48px] rounded-xl border border-[#E6D8C6] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>

            {/* Guided Pour Stages Plan synced with Ratio Calculator */}
            <div className="space-y-2 pt-2 border-t border-[#E6D8C6]">
              <div className="text-xs font-bold text-[#2A1A14]">خطة المراحل المزامنة مع النسبة:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {pourStages.map((stage, idx) => {
                  const isCurrent = idx === activeStageIndex;
                  const isDone = activeStageIndex > idx;
                  return (
                    <div
                      key={stage.label}
                      className={`p-3 rounded-xl border text-xs transition-colors ${
                        isCurrent
                          ? 'bg-[#8E1B1B]/10 border-[#8E1B1B] text-[#2A1A14]'
                          : isDone
                            ? 'bg-[#F6EDE0]/50 border-[#C49A3F]/50 text-[#7A675C]'
                            : 'bg-[#F6EDE0]/35 border-[#E6D8C6] text-[#2A1A14]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>{stage.label}</span>
                        <span className="text-[#8E1B1B] tabular-nums">
                          {formatStageSec(stage.startSec)} – {formatStageSec(stage.endSec)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-[#7A675C]">
                        <span>{stage.tip}</span>
                        <strong className="text-[#2A1A14] shrink-0 tabular-nums">
                          → {stage.targetWaterMl}
                          {isEspressoBrew ? 'g' : 'ml'}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Recipe Custom Steps if selected */}
            {activeBrewMeta?.steps && activeBrewMeta.steps.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#E6D8C6]">
                <div className="text-xs font-bold text-[#8E1B1B]">ملاحظات وخطوات الوصفة المختارة:</div>
                <ol className="space-y-1 text-xs text-[#2A1A14]">
                  {activeBrewMeta.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-bold text-[#8E1B1B] tabular-nums">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Recorded Laps */}
            {laps.length > 0 && (
              <div className="text-start divide-y divide-[#E6D8C6] bg-[#F6EDE0]/50 rounded-xl p-3">
                {laps.map((l, i) => (
                  <div key={i} className="py-2 flex items-center justify-between text-sm">
                    <span className="font-medium text-[#2A1A14]">{l.label}</span>
                    <span className="font-mono font-bold text-[#8E1B1B] tabular-nums">{l.time}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. CUP COST & PRICING CALCULATOR + ARABIC PDF EXPORT */}
      {tab === 'cost' && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">حاسبة كلفة الكوب والتسعير (د.ع)</h2>
            <p className="text-xs text-[#7A675C] mt-0.5">
              أداة لأصحاب الكافيهات في العراق لحساب الكلفة الحقيقية والسعر المقترح وتصدير تقرير مالي PDF
            </p>
          </div>

          <div>
            <label htmlFor="cost-drink-name" className="block text-xs font-medium text-[#7A675C] mb-1">
              اسم المشروب (يظهر في تقرير الـ PDF)
            </label>
            <input
              id="cost-drink-name"
              value={drinkName}
              onChange={(e) => setDrinkName(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cost-bean-kg" className="block text-xs font-medium text-[#7A675C] mb-1">
                سعر كيلو البن (د.ع)
              </label>
              <input
                id="cost-bean-kg"
                type="number"
                step="1000"
                value={beanPriceKg}
                onChange={(e) => setBeanPriceKg(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cost-dose" className="block text-xs font-medium text-[#7A675C] mb-1">
                جرعة البن (غرام)
              </label>
              <input
                id="cost-dose"
                type="number"
                step="0.5"
                value={cupDose}
                onChange={(e) => setCupDose(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cost-milk" className="block text-xs font-medium text-[#7A675C] mb-1">
                كلفة الحليب / الإضافات (د.ع)
              </label>
              <input
                id="cost-milk"
                type="number"
                step="50"
                value={milkCost}
                onChange={(e) => setMilkCost(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cost-pack" className="block text-xs font-medium text-[#7A675C] mb-1">
                الكوب والغطاء والتغليف (د.ع)
              </label>
              <input
                id="cost-pack"
                type="number"
                step="50"
                value={packagingCost}
                onChange={(e) => setPackagingCost(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cost-overhead" className="block text-xs font-medium text-[#7A675C] mb-1">
                التشغيل للكوب (إيجار/كهرباء/رواتب)
              </label>
              <input
                id="cost-overhead"
                type="number"
                step="50"
                value={overheadCost}
                onChange={(e) => setOverheadCost(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="cost-margin" className="block text-xs font-medium text-[#7A675C] mb-1">
                هامش الربح المستهدف: <strong className="text-[#8E1B1B] tabular-nums">{targetMargin}%</strong>
              </label>
              <input
                id="cost-margin"
                type="range"
                min="30"
                max="80"
                value={targetMargin}
                onChange={(e) => setTargetMargin(Number(e.target.value))}
                className="w-full mt-3 accent-[#8E1B1B]"
              />
            </div>
          </div>

          {/* Summary KPI Box */}
          <div className="rounded-2xl bg-[#8E1B1B] text-[#FFFDF9] p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[11px] text-[#E8CFA0]">كلفة البن</div>
                <div className="font-heading text-sm sm:text-base font-bold tabular-nums">
                  {formatIQD(costResult.coffeeCostIQD)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#E8CFA0]">الكلفة الكلية</div>
                <div className="font-heading text-sm sm:text-base font-bold tabular-nums">
                  {formatIQD(costResult.totalCostIQD)}
                </div>
              </div>
              <div className="bg-[#C49A3F] text-[#2A1A14] rounded-xl py-1.5 px-1">
                <div className="text-[11px] font-semibold">السعر المقترح</div>
                <div className="font-heading text-sm sm:text-base font-bold tabular-nums">
                  {formatIQD(costResult.suggestedPriceIQD)}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#F6EDE0] flex items-center justify-between pt-2 border-t border-white/15 tabular-nums">
              <span>صافي الربح لكل كوب:</span>
              <strong className="text-[#E8CFA0]">{formatIQD(costResult.grossProfitIQD)}</strong>
            </div>
          </div>

          {/* Arabic PDF Export Button */}
          <button
            type="button"
            onClick={handleExportCostPdf}
            className="w-full min-h-[48px] rounded-xl bg-[#C49A3F] text-[#2A1A14] text-sm font-bold hover:bg-[#b58b32] transition-colors flex items-center justify-center gap-2"
          >
            <FileDown className="w-5 h-5" aria-hidden="true" />
            <span>تصدير تقرير كلفة الكوب كملف PDF بالعربية</span>
          </button>
        </section>
      )}

      {/* 3. ESPRESSO DIAL-IN HELPER */}
      {tab === 'dialin' && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#8E1B1B]">
            <Sliders className="w-5 h-5" aria-hidden="true" />
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">مساعد معايرة الإسبريسو</h2>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="dial-dose" className="block text-xs font-medium mb-1">
                الجرعة (g)
              </label>
              <input
                id="dial-dose"
                type="number"
                step="0.5"
                value={espDose}
                onChange={(e) => setEspDose(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="dial-yield" className="block text-xs font-medium mb-1">
                الناتج (g)
              </label>
              <input
                id="dial-yield"
                type="number"
                value={espYield}
                onChange={(e) => setEspYield(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="dial-time" className="block text-xs font-medium mb-1">
                الزمن (ث)
              </label>
              <input
                id="dial-time"
                type="number"
                value={espTime}
                onChange={(e) => setEspTime(Number(e.target.value))}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#7A675C] mb-1.5">كيف وصفت طعم الشوت؟</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['حامض', 'مر', 'متوازن', 'خفيف'] as const).map((taste) => (
                <button
                  key={taste}
                  type="button"
                  onClick={() => setEspTaste(taste)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                    espTaste === taste
                      ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6]'
                  }`}
                >
                  {taste}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#F6EDE0] border border-[#C49A3F]/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#7A675C]">
              <span>نسبة الاستخلاص الحالية:</span>
              <strong className="text-[#8E1B1B] text-sm tabular-nums">{espDiagnosis.ratioText}</strong>
            </div>
            <p className="font-heading text-sm font-bold text-[#2A1A14]">{espDiagnosis.summary}</p>
            <ul className="space-y-1.5">
              {espDiagnosis.actions.map((act, idx) => (
                <li key={idx} className="text-xs text-[#2A1A14] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#8E1B1B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 4. WATER GUIDE */}
      {tab === 'water' && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#8E1B1B]">
            <Droplets className="w-5 h-5" aria-hidden="true" />
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">دليل الماي للقهوة المختصة في العراق</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { title: 'TDS الموصى به', val: '75 – 120 ppm' },
              { title: 'العسر الكلي GH', val: '50 – 85 ppm' },
              { title: 'القلوية KH', val: '30 – 50 ppm' },
              { title: 'الحموضة pH', val: '6.8 – 7.4' },
            ].map((item) => (
              <div key={item.title} className="p-3 rounded-xl bg-[#F6EDE0] text-center">
                <div className="text-[11px] text-[#7A675C]">{item.title}</div>
                <div className="text-sm font-bold text-[#8E1B1B] mt-1 tabular-nums">{item.val}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 text-sm text-[#2A1A14] leading-relaxed">
            <div className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
              <strong className="block text-[#8E1B1B] mb-1">للمنازل (الهوم باريستا):</strong>
              استخدم مياه الشرب المعبأة ذات TDS بين 80 و115 ppm، أو اخلط ماء فلتر RO مع 20% ماء معدني متوازن لتجنب الطعم
              الفارغ.
            </div>
            <div className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
              <strong className="block text-[#8E1B1B] mb-1">للكافيهات في البصرة وبغداد والجنوب:</strong>
              بسبب ارتفاع الأملاح في المياه الخام، ركّب منظومة RO مع صمام خلط (Remineralizer / Bypass) ومقياس TDS يومي
              لحماية غلايات الإسبريسو من التكلس والتآكل.
            </div>
          </div>
        </section>
      )}

      {/* 5. MY BEANS (محاصيلي) — MULTIPLE RECIPES PER BEAN */}
      {tab === 'mybeans' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-bold text-[#2A1A14]">محاصيلي الخاصة</h2>
              <p className="text-xs text-[#7A675C]">
                احفظ وصفتين أو أكثر لنفس المحصول على أدوات مختلفة (V60، AeroPress، Espresso...)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!currentMember) {
                  setAuthModalOpen(true);
                  return;
                }
                setShowBeanForm((v) => !v);
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>أضف محصول</span>
            </button>
          </div>

          {showBeanForm && currentMember && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!beanName.trim()) return;
                const firstRecipe: PersonalBeanRecipe = {
                  id: `pbr-${Date.now()}`,
                  method: beanMethod,
                  grindSetting: beanGrind.trim() || 'غير محدد',
                  doseGrams: Number(beanDose) || undefined,
                  waterMl: Number(beanWater) || undefined,
                  tempC: Number(beanTemp) || undefined,
                  rating: beanRating,
                  notes: beanNotes.trim(),
                  createdAt: getBaghdadDateIso(),
                };
                addPersonalBean({
                  ownerId: currentMember.id,
                  beanName: beanName.trim(),
                  roasteryName: beanRoastery.trim() || 'محمصة محلية',
                  grindSetting: firstRecipe.grindSetting,
                  method: firstRecipe.method,
                  rating: firstRecipe.rating,
                  notes: firstRecipe.notes,
                  recipes: [firstRecipe],
                });
                setBeanName('');
                setBeanGrind('');
                setBeanNotes('');
                setShowBeanForm(false);
              }}
              className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
            >
              <h3 className="font-heading text-sm font-bold text-[#2A1A14]">إضافة محصول جديد مع وصفته الأولى</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pb-name" className="block text-xs font-medium mb-1">
                    اسم المحصول *
                  </label>
                  <input
                    id="pb-name"
                    value={beanName}
                    onChange={(e) => setBeanName(e.target.value)}
                    placeholder="مثال: عشار – إثيوبيا"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pb-roaster" className="block text-xs font-medium mb-1">
                    المحمصة
                  </label>
                  <input
                    id="pb-roaster"
                    value={beanRoastery}
                    onChange={(e) => setBeanRoastery(e.target.value)}
                    placeholder="اسم المحمصة"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pb-method" className="block text-xs font-medium mb-1">
                    الأداة / الطريقة
                  </label>
                  <select
                    id="pb-method"
                    value={beanMethod}
                    onChange={(e) => setBeanMethod(e.target.value as BrewMethod)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {BREW_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pb-grind" className="block text-xs font-medium mb-1">
                    إعداد الطحنة
                  </label>
                  <input
                    id="pb-grind"
                    value={beanGrind}
                    onChange={(e) => setBeanGrind(e.target.value)}
                    placeholder="Comandante 23 كليك"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="pb-dose" className="block text-xs font-medium mb-1">
                    الجرعة (g)
                  </label>
                  <input
                    id="pb-dose"
                    type="number"
                    step="0.5"
                    value={beanDose}
                    onChange={(e) => setBeanDose(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pb-water" className="block text-xs font-medium mb-1">
                    الماء/الناتج
                  </label>
                  <input
                    id="pb-water"
                    type="number"
                    value={beanWater}
                    onChange={(e) => setBeanWater(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pb-temp" className="block text-xs font-medium mb-1">
                    الحرارة (°C)
                  </label>
                  <input
                    id="pb-temp"
                    type="number"
                    value={beanTemp}
                    onChange={(e) => setBeanTemp(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium mb-1">تقييمك ({beanRating}/5)</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setBeanRating(n)}
                      aria-label={`تقييم ${n} نجوم`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center"
                    >
                      <Star
                        className={`w-5 h-5 ${n <= beanRating ? 'fill-[#C49A3F] text-[#C49A3F]' : 'text-[#E6D8C6]'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="pb-notes" className="block text-xs font-medium mb-1">
                  ملاحظاتك
                </label>
                <textarea
                  id="pb-notes"
                  rows={2}
                  value={beanNotes}
                  onChange={(e) => setBeanNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold"
              >
                حفظ في محاصيلي
              </button>
            </form>
          )}

          {!currentMember ? (
            <EmptyState
              title="سجّل دخولك لحفظ محاصيلك الخاصة"
              actionLabel="تسجيل الدخول / عضوية جديدة"
              onAction={() => setAuthModalOpen(true)}
            />
          ) : myBeans.length === 0 ? (
            <EmptyState title="قائمة محاصيلك فارغة" description="أضف أول محصول جربته لتتذكر إعداد طحنته لاحقاً." />
          ) : (
            <div className="space-y-3.5">
              {myBeans.map((b) => {
                const beanRecipes = getBeanRecipes(b);
                const isAddingRecipe = addingRecipeForBeanId === b.id;

                return (
                  <div
                    key={b.id}
                    data-testid={`personal-bean-card-${b.id}`}
                    className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
                  >
                    {/* Bean Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B] shrink-0">
                          <Coffee className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{b.beanName}</h3>
                          <p className="text-xs text-[#7A675C]">
                            {b.roasteryName} ·{' '}
                            <strong className="text-[#8E1B1B] tabular-nums">
                              {beanRecipes.length} {beanRecipes.length === 1 ? 'وصفة' : 'وصفات'} مسجلة
                            </strong>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deletePersonalBean(b.id)}
                        aria-label={`حذف ${b.beanName}`}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* All Saved Recipes under this same Bean */}
                    <div className="space-y-2">
                      {beanRecipes.map((rec) => {
                        const cat = getBrewCategory(rec.method);
                        return (
                          <div
                            key={rec.id}
                            className="p-3 rounded-xl bg-[#F6EDE0]/65 border border-[#E6D8C6] space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                      cat === 'إسبريسو'
                                        ? 'bg-[#8E1B1B] text-white'
                                        : 'bg-[#C49A3F]/25 text-[#6F4F0F]'
                                    }`}
                                  >
                                    {cat}
                                  </span>
                                  <span className="text-xs font-bold text-[#2A1A14]">{rec.method}</span>
                                  <span className="text-xs text-[#8E1B1B] font-semibold">· {rec.grindSetting}</span>
                                </div>
                                {(rec.doseGrams || rec.waterMl || rec.tempC) && (
                                  <p className="text-[11px] text-[#7A675C] tabular-nums">
                                    {rec.doseGrams ? `${rec.doseGrams}g` : ''}
                                    {rec.waterMl ? ` / ${rec.waterMl}${cat === 'إسبريسو' ? 'g' : 'ml'}` : ''}
                                    {rec.tempC ? ` · ${rec.tempC}°C` : ''}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <div className="flex items-center gap-0.5 text-[#C49A3F]">
                                  {Array.from({ length: rec.rating }).map((_, idx) => (
                                    <Star key={idx} className="w-3 h-3 fill-[#C49A3F]" aria-hidden="true" />
                                  ))}
                                </div>
                                {beanRecipes.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => deleteRecipeFromPersonalBean(b.id, rec.id)}
                                    aria-label={`حذف وصفة ${rec.method}`}
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {rec.notes && <p className="text-xs text-[#2A1A14]/85 leading-relaxed">{rec.notes}</p>}

                            <button
                              type="button"
                              onClick={() => applyPersonalBeanRecipe(b, rec)}
                              className="w-full min-h-[40px] rounded-xl bg-[#FFFDF9] border border-[#C49A3F]/70 text-xs font-bold text-[#8E1B1B] hover:bg-[#8E1B1B] hover:text-white transition-colors flex items-center justify-center gap-1.5"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>حضّر في التايمر مباشرة</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Another Tool Recipe Toggle + Inline Form */}
                    {isAddingRecipe ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!extraGrind.trim()) return;
                          addRecipeToPersonalBean(b.id, {
                            method: extraMethod,
                            grindSetting: extraGrind.trim(),
                            doseGrams: Number(extraDose) || undefined,
                            waterMl: Number(extraWater) || undefined,
                            tempC: Number(extraTemp) || undefined,
                            rating: extraRating,
                            notes: extraNotes.trim(),
                          });
                          setExtraGrind('');
                          setExtraNotes('');
                          setAddingRecipeForBeanId(null);
                        }}
                        className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#C49A3F] space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#8E1B1B]">
                            إضافة وصفة جديدة لمحصول {b.beanName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAddingRecipeForBeanId(null)}
                            className="text-xs text-[#7A675C] px-2 py-1"
                          >
                            إلغاء
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor={`extra-method-${b.id}`} className="block text-[11px] font-medium mb-1">
                              الأداة / الطريقة
                            </label>
                            <select
                              id={`extra-method-${b.id}`}
                              value={extraMethod}
                              onChange={(e) => setExtraMethod(e.target.value as BrewMethod)}
                              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                            >
                              {BREW_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor={`extra-grind-${b.id}`} className="block text-[11px] font-medium mb-1">
                              درجة الطحن *
                            </label>
                            <input
                              id={`extra-grind-${b.id}`}
                              value={extraGrind}
                              onChange={(e) => setExtraGrind(e.target.value)}
                              placeholder="مثال: Comandante 19 كليك"
                              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label htmlFor={`extra-dose-${b.id}`} className="block text-[11px] font-medium mb-1">
                              الجرعة (g)
                            </label>
                            <input
                              id={`extra-dose-${b.id}`}
                              type="number"
                              step="0.5"
                              value={extraDose}
                              onChange={(e) => setExtraDose(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
                            />
                          </div>
                          <div>
                            <label htmlFor={`extra-water-${b.id}`} className="block text-[11px] font-medium mb-1">
                              الماء/الناتج
                            </label>
                            <input
                              id={`extra-water-${b.id}`}
                              type="number"
                              value={extraWater}
                              onChange={(e) => setExtraWater(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
                            />
                          </div>
                          <div>
                            <label htmlFor={`extra-temp-${b.id}`} className="block text-[11px] font-medium mb-1">
                              الحرارة (°C)
                            </label>
                            <input
                              id={`extra-temp-${b.id}`}
                              type="number"
                              value={extraTemp}
                              onChange={(e) => setExtraTemp(e.target.value)}
                              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor={`extra-notes-${b.id}`} className="block text-[11px] font-medium mb-1">
                            ملاحظات الأداة
                          </label>
                          <input
                            id={`extra-notes-${b.id}`}
                            value={extraNotes}
                            onChange={(e) => setExtraNotes(e.target.value)}
                            placeholder="مثال: قوام أنظف وحلاوة أعلى على الكيمكس"
                            className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setExtraRating(n)}
                                aria-label={`تقييم ${n} نجوم`}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                              >
                                <Star
                                  className={`w-4 h-4 ${
                                    n <= extraRating ? 'fill-[#C49A3F] text-[#C49A3F]' : 'text-[#E6D8C6]'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                          <button
                            type="submit"
                            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414]"
                          >
                            حفظ الوصفة الإضافية
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingRecipeForBeanId(b.id);
                          setExtraMethod('Chemex');
                          setExtraGrind('');
                          setExtraDose('18');
                          setExtraWater('300');
                          setExtraTemp('92');
                          setExtraRating(5);
                          setExtraNotes('');
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-dashed border-[#C49A3F] text-xs font-semibold text-[#8E1B1B] hover:bg-[#F6EDE0]/60 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>أضف وصفة لأداة ثانية على نفس المحصول</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
