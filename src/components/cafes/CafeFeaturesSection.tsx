import React, { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  Baby,
  BookOpen,
  CalendarCheck,
  Car,
  Check,
  Cigarette,
  Clock,
  Coffee,
  Copy,
  CreditCard,
  CupSoda,
  Dice5,
  DoorClosed,
  Edit3,
  Flame,
  Flower2,
  GlassWater,
  Landmark,
  Milk,
  Plug,
  ShoppingBag,
  Sparkles,
  Sun,
  Truck,
  Tv,
  Users,
  Utensils,
  Wifi,
  Wind,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  CAFE_FEATURE_CATEGORY_LABELS,
  CAFE_FEATURE_CATEGORY_ORDER,
  CAFE_FEATURE_DEFINITIONS,
  CAFE_SMOKING_OPTIONS,
  CAFE_WEEKDAY_LABELS,
  EMPTY_CAFE_HOURS,
  formatHoursDayDisplay,
  getCafeFeatureLabel,
  getCafeOpenStatus,
  getCafeSmokingLabel,
  hasAnyCafeFeaturesInfo,
  hasAnyCafeHours,
  sanitizeCafeFeatures,
  sanitizeCafeHours,
  sanitizeCafeSmoking,
} from '../../lib/cafeFeaturesLogic';
import { isCafeTeamLeaderForCafe } from '../../lib/cafeTeamLogic';
import type { Cafe, CafeFeatureCode, CafeHours, CafeSmokingPolicy, Language } from '../../types';

export function renderCafeFeatureIcon(code: CafeFeatureCode, className = 'w-4 h-4 shrink-0') {
  switch (code) {
    case 'garden':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'outdoor_seating':
      return <Sun className={className} aria-hidden="true" />;
    case 'parking':
      return <Car className={className} aria-hidden="true" />;
    case 'family_section':
      return <Users className={className} aria-hidden="true" />;
    case 'kids_area':
      return <Baby className={className} aria-hidden="true" />;
    case 'private_rooms':
      return <DoorClosed className={className} aria-hidden="true" />;
    case 'prayer_room':
      return <Landmark className={className} aria-hidden="true" />;
    case 'wheelchair':
      return <Accessibility className={className} aria-hidden="true" />;
    case 'wifi':
      return <Wifi className={className} aria-hidden="true" />;
    case 'power_outlets':
      return <Plug className={className} aria-hidden="true" />;
    case 'quiet_study':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'meeting_room':
      return <Users className={className} aria-hidden="true" />;
    case 'specialty_coffee':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'v60':
      return <Coffee className={className} aria-hidden="true" />;
    case 'espresso':
      return <Coffee className={className} aria-hidden="true" />;
    case 'cold_brew':
      return <GlassWater className={className} aria-hidden="true" />;
    case 'decaf':
      return <CupSoda className={className} aria-hidden="true" />;
    case 'plant_milk':
      return <Milk className={className} aria-hidden="true" />;
    case 'beans_retail':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'food':
      return <Utensils className={className} aria-hidden="true" />;
    case 'desserts':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'delivery':
      return <Truck className={className} aria-hidden="true" />;
    case 'drive_thru':
      return <Car className={className} aria-hidden="true" />;
    case 'card_payment':
      return <CreditCard className={className} aria-hidden="true" />;
    case 'reservation':
      return <CalendarCheck className={className} aria-hidden="true" />;
    case 'board_games':
      return <Dice5 className={className} aria-hidden="true" />;
    case 'sports_screens':
      return <Tv className={className} aria-hidden="true" />;
    case 'shisha':
      return <Wind className={className} aria-hidden="true" />;
  }
}

type DayMode = 'unset' | 'custom' | '24h' | 'closed';

function parseDayEntry(val: string): { mode: DayMode; from: string; to: string } {
  if (!val) return { mode: 'unset', from: '08:00', to: '23:00' };
  if (val === '24h') return { mode: '24h', from: '08:00', to: '23:00' };
  if (val === 'closed') return { mode: 'closed', from: '08:00', to: '23:00' };
  const parts = val.split('-');
  if (parts.length === 2 && parts[0].length === 5 && parts[1].length === 5) {
    return { mode: 'custom', from: parts[0], to: parts[1] };
  }
  return { mode: 'unset', from: '08:00', to: '23:00' };
}

export interface CafeFeaturesDraftValue {
  features: CafeFeatureCode[];
  smoking?: CafeSmokingPolicy | null;
  hours: CafeHours;
}

interface CafeFeaturesEditorProps {
  value: CafeFeaturesDraftValue;
  onChange: (next: CafeFeaturesDraftValue) => void;
  lang: Language;
  tFeatures: ReturnType<typeof useApp>['t']['cafeFeatures'];
}

export const CafeFeaturesEditor: React.FC<CafeFeaturesEditorProps> = ({
  value,
  onChange,
  lang,
  tFeatures,
}) => {
  const toggleFeature = (code: CafeFeatureCode) => {
    const exists = value.features.includes(code);
    const nextFeatures = exists
      ? value.features.filter((f) => f !== code)
      : [...value.features, code];
    onChange({ ...value, features: nextFeatures });
  };

  const setDayValue = (dayIdx: number, nextDayStr: string) => {
    const nextHours = [...value.hours] as CafeHours;
    nextHours[dayIdx] = nextDayStr;
    onChange({ ...value, hours: nextHours });
  };

  const copyFirstConfiguredDayToAll = () => {
    const source = value.hours.find((h) => h !== '') || '08:00-23:00';
    onChange({
      ...value,
      hours: [source, source, source, source, source, source, source],
    });
  };

  return (
    <div className="space-y-4">
      {/* Grouped Features Checkboxes/Buttons */}
      <div className="space-y-3">
        {CAFE_FEATURE_CATEGORY_ORDER.map((cat) => {
          const defs = CAFE_FEATURE_DEFINITIONS.filter((d) => d.category === cat);
          return (
            <div key={cat} className="space-y-1.5">
              <div className="text-xs font-bold text-[#7A675C]">
                {CAFE_FEATURE_CATEGORY_LABELS[cat][lang]}
              </div>
              <div className="flex flex-wrap gap-2">
                {defs.map((def) => {
                  const selected = value.features.includes(def.code);
                  return (
                    <button
                      key={def.code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleFeature(def.code)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                        selected
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                      }`}
                    >
                      {renderCafeFeatureIcon(def.code, 'w-3.5 h-3.5 shrink-0')}
                      <span>{def.labels[lang]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Smoking Policy Selector */}
      <div className="space-y-1.5 pt-2 border-t border-[#E6D8C6]">
        <div className="text-xs font-bold text-[#7A675C] flex items-center gap-1.5">
          <Cigarette className="w-3.5 h-3.5 text-[#8E1B1B]" />
          <span>{tFeatures.smokingTitle}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!value.smoking}
            onClick={() => onChange({ ...value, smoking: undefined })}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
              !value.smoking
                ? 'bg-[#2A1A14] text-white border-[#2A1A14]'
                : 'bg-white text-[#7A675C] border-[#E6D8C6]'
            }`}
          >
            {tFeatures.smokingUnset}
          </button>
          {CAFE_SMOKING_OPTIONS.map((opt) => {
            const active = value.smoking === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...value, smoking: opt.value })}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                {opt.labels[lang]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7-Day Hours Editor (Saturday -> Friday) */}
      <div className="space-y-2 pt-2 border-t border-[#E6D8C6]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-[#7A675C] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#8E1B1B]" />
            <span>{tFeatures.hoursTitle}</span>
          </div>
          <button
            type="button"
            onClick={copyFirstConfiguredDayToAll}
            className="min-h-[44px] px-3 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-[#8E1B1B] shrink-0" />
            <span>{tFeatures.copyToAllDays}</span>
          </button>
        </div>

        <div className="space-y-2">
          {CAFE_WEEKDAY_LABELS.map((dayLabels, idx) => {
            const parsed = parseDayEntry(value.hours[idx] || '');
            return (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2A1A14] min-w-[68px]">
                    {dayLabels[lang]}
                  </span>
                  <select
                    aria-label={dayLabels[lang]}
                    value={parsed.mode}
                    onChange={(e) => {
                      const nextMode = e.target.value as DayMode;
                      if (nextMode === 'unset') setDayValue(idx, '');
                      else if (nextMode === '24h') setDayValue(idx, '24h');
                      else if (nextMode === 'closed') setDayValue(idx, 'closed');
                      else setDayValue(idx, `${parsed.from}-${parsed.to}`);
                    }}
                    className="flex-1 min-w-[140px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs font-semibold text-[#2A1A14]"
                  >
                    <option value="unset">{tFeatures.unsetDay}</option>
                    <option value="custom">{tFeatures.customHours}</option>
                    <option value="24h">{tFeatures.open24h}</option>
                    <option value="closed">{tFeatures.closedDay}</option>
                  </select>
                </div>

                {parsed.mode === 'custom' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#7A675C]">
                      <span>{tFeatures.fromLabel}</span>
                      <input
                        type="time"
                        value={parsed.from}
                        onChange={(e) => {
                          const from = e.target.value || '08:00';
                          setDayValue(idx, `${from}-${parsed.to}`);
                        }}
                        className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs text-[#2A1A14]"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#7A675C]">
                      <span>{tFeatures.toLabel}</span>
                      <input
                        type="time"
                        value={parsed.to}
                        onChange={(e) => {
                          const to = e.target.value || '23:00';
                          setDayValue(idx, `${parsed.from}-${to}`);
                        }}
                        className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs text-[#2A1A14]"
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface CafeFeaturesSectionProps {
  cafe: Cafe;
}

export const CafeFeaturesSection: React.FC<CafeFeaturesSectionProps> = ({ cafe }) => {
  const { firebaseUser, hasAdminPerm, updateCafeFeatures, lang, t } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<CafeFeaturesDraftValue>({
    features: [],
    smoking: undefined,
    hours: [...EMPTY_CAFE_HOURS] as CafeHours,
  });

  const canEdit = useMemo(() => {
    if (!firebaseUser) return false;
    if (hasAdminPerm('manage_cafes')) return true;
    return isCafeTeamLeaderForCafe(cafe, firebaseUser.uid);
  }, [cafe, firebaseUser, hasAdminPerm]);

  const [clockNow, setClockNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const cleanFeatures = useMemo(() => sanitizeCafeFeatures(cafe.features), [cafe.features]);
  const cleanSmoking = useMemo(() => sanitizeCafeSmoking(cafe.smoking), [cafe.smoking]);
  const cleanHours = useMemo(() => sanitizeCafeHours(cafe.hours), [cafe.hours]);
  const openStatus = useMemo(() => getCafeOpenStatus(cleanHours, clockNow), [cleanHours, clockNow]);
  const hasInfo = hasAnyCafeFeaturesInfo({
    features: cleanFeatures,
    smoking: cleanSmoking,
    hours: cleanHours,
  });

  const openEditor = () => {
    setDraft({
      features: [...cleanFeatures],
      smoking: cleanSmoking,
      hours: cleanHours ? ([...cleanHours] as CafeHours) : ([...EMPTY_CAFE_HOURS] as CafeHours),
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await updateCafeFeatures(cafe.id, {
      features: draft.features,
      smoking: draft.smoking || null,
      hours: hasAnyCafeHours(draft.hours) ? draft.hours : null,
    });
    setSaving(false);
    if (ok) {
      setEditing(false);
    }
  };

  return (
    <section
      aria-label={t.cafeFeatures.sectionTitle}
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#8E1B1B] shrink-0" />
            <span>{t.cafeFeatures.sectionTitle}</span>
          </h3>
          {openStatus.status === 'open' && (
            <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
              {t.cafeFeatures.openNow}
            </span>
          )}
          {openStatus.status === 'closed' && (
            <span className="px-2.5 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] border border-[#8E1B1B]/20 text-[11px] font-bold">
              {t.cafeFeatures.closedNow}
            </span>
          )}
        </div>

        {canEdit && !editing && (
          <button
            type="button"
            onClick={openEditor}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F6EDE0]"
          >
            <Edit3 className="w-4 h-4 text-[#8E1B1B] shrink-0" />
            <span>{t.cafeFeatures.editButton}</span>
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <CafeFeaturesEditor
            value={draft}
            onChange={setDraft}
            lang={lang}
            tFeatures={t.cafeFeatures}
          />
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E6D8C6]">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-w-[140px] min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{saving ? '...' : t.cafeFeatures.saveButton}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-[#7A675C] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>{t.common.cancel}</span>
            </button>
          </div>
        </form>
      ) : !hasInfo ? (
        <p className="text-xs text-[#7A675C]">{t.cafeFeatures.emptyState}</p>
      ) : (
        <div className="space-y-3.5">
          {/* Selected Features ONLY */}
          {cleanFeatures.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {cleanFeatures.map((code) => (
                <span
                  key={code}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6EDE0]/80 border border-[#E6D8C6] text-xs font-semibold text-[#2A1A14]"
                >
                  <span className="text-[#8E1B1B]">{renderCafeFeatureIcon(code, 'w-3.5 h-3.5 shrink-0')}</span>
                  <span>{getCafeFeatureLabel(code, lang)}</span>
                </span>
              ))}
            </div>
          )}

          {/* Smoking Policy ONLY if explicitly set */}
          {cleanSmoking && (
            <div className="flex items-center gap-2 text-xs text-[#2A1A14] bg-[#F6EDE0]/45 border border-[#E6D8C6] rounded-xl px-3 py-2">
              <Cigarette className="w-4 h-4 text-[#8E1B1B] shrink-0" aria-hidden="true" />
              <span className="font-semibold">{t.cafeFeatures.smokingTitle}:</span>
              <span>{getCafeSmokingLabel(cleanSmoking, lang)}</span>
            </div>
          )}

          {/* Weekly Opening Hours */}
          {cleanHours && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#7A675C] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
                <span>{t.cafeFeatures.hoursTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {CAFE_WEEKDAY_LABELS.map((dayLabels, idx) => {
                  const val = cleanHours[idx];
                  if (!val) return null;
                  const isToday = idx === openStatus.todayIndex;
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs border ${
                        isToday
                          ? 'bg-[#FDF6E7] border-[#C49A3F] font-bold text-[#2A1A14]'
                          : 'bg-[#F6EDE0]/40 border-[#E6D8C6]/80 text-[#5A463B]'
                      }`}
                    >
                      <span>{dayLabels[lang]}</span>
                      <span dir="ltr" className="tabular-nums">
                        {formatHoursDayDisplay(val, lang)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
