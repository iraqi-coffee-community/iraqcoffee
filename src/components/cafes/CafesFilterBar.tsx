import React, { useMemo, useState } from 'react';
import { CigaretteOff, Clock, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import {
  CAFE_FEATURE_CATEGORY_LABELS,
  CAFE_FEATURE_CATEGORY_ORDER,
  CAFE_FEATURE_DEFINITIONS,
  CAFE_QUICK_FILTERS,
  computeCafeFilterOptionCounts,
  countActiveCafeFilterChips,
  EMPTY_CAFE_FILTER_CRITERIA,
  getCafeFeatureLabel,
  hasActiveCafeFilters,
  type CafeFilterCriteria,
} from '../../lib/cafeFeaturesLogic';
import type { Cafe, CafeFeatureCode } from '../../types';
import { renderCafeFeatureIcon } from './CafeFeaturesSection';

interface CafesFilterBarProps {
  cafesPool: readonly Cafe[];
  filteredCount: number;
  criteria: CafeFilterCriteria;
  onChangeCriteria: (next: CafeFilterCriteria, mode: 'search' | 'filter') => void;
  clockNow?: Date;
}

export const CafesFilterBar: React.FC<CafesFilterBarProps> = ({
  cafesPool,
  filteredCount,
  criteria,
  onChangeCriteria,
  clockNow,
}) => {
  const { lang, t } = useApp();
  const [sheetOpen, setSheetOpen] = useState(false);

  useModalBackHandler(sheetOpen, () => setSheetOpen(false), 'cafes-all-filters-sheet');

  const activeChipCount = countActiveCafeFilterChips(criteria);
  const optionCounts = useMemo(
    () => (sheetOpen ? computeCafeFilterOptionCounts(cafesPool, criteria, clockNow) : null),
    [sheetOpen, cafesPool, criteria, clockNow]
  );

  const toggleFeature = (code: CafeFeatureCode) => {
    const exists = criteria.features.includes(code);
    const nextFeatures = exists
      ? criteria.features.filter((f) => f !== code)
      : [...criteria.features, code];
    onChangeCriteria({ ...criteria, features: nextFeatures }, 'filter');
  };

  const toggleOpenNow = () => {
    onChangeCriteria({ ...criteria, openNowOnly: !criteria.openNowOnly }, 'filter');
  };

  const toggleNoSmoking = () => {
    onChangeCriteria({ ...criteria, noSmokingOnly: !criteria.noSmokingOnly }, 'filter');
  };

  const clearAll = () => {
    onChangeCriteria({ ...EMPTY_CAFE_FILTER_CRITERIA }, 'filter');
  };

  return (
    <section
      aria-label={t.cafeFeatures.allFiltersButton}
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-2.5"
    >
      {/* Search box */}
      <div className="relative">
        <Search
          className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          data-testid="cafes-search-input"
          value={criteria.query}
          onChange={(e) => onChangeCriteria({ ...criteria, query: e.target.value }, 'search')}
          placeholder={t.cafeFeatures.searchPlaceholder}
          aria-label={t.cafeFeatures.searchPlaceholder}
          className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white ps-10 pe-10 text-xs sm:text-sm text-[#2A1A14] placeholder:text-[#7A675C]"
        />
        {criteria.query && (
          <button
            type="button"
            aria-label={t.cafeFeatures.clearAllButton}
            onClick={() => onChangeCriteria({ ...criteria, query: '' }, 'search')}
            className="absolute top-1/2 -translate-y-1/2 end-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Quick Filters + All Filters button */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
        <button
          type="button"
          data-testid="cafes-all-filters-btn"
          onClick={() => setSheetOpen(true)}
          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
            activeChipCount > 0
              ? 'bg-[#2A1A14] text-white border-[#2A1A14]'
              : 'bg-[#FDF6E7] text-[#2A1A14] border-[#C49A3F]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.cafeFeatures.allFiltersButton}</span>
          {activeChipCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-[#C49A3F] text-[#2A1A14] text-[11px] font-bold tabular-nums">
              {activeChipCount}
            </span>
          )}
        </button>

        {CAFE_QUICK_FILTERS.map((item) => {
          if (item.kind === 'open_now') {
            const active = criteria.openNowOnly;
            return (
              <button
                key="open_now"
                type="button"
                aria-pressed={active}
                onClick={toggleOpenNow}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.cafeFeatures.quickOpenNow}</span>
              </button>
            );
          }

          if (item.kind === 'no_smoking') {
            const active = criteria.noSmokingOnly;
            return (
              <button
                key="no_smoking"
                type="button"
                aria-pressed={active}
                onClick={toggleNoSmoking}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                <CigaretteOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.cafeFeatures.quickNoSmoking}</span>
              </button>
            );
          }

          const active = criteria.features.includes(item.code);
          return (
            <button
              key={item.code}
              type="button"
              aria-pressed={active}
              onClick={() => toggleFeature(item.code)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                active
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
              }`}
            >
              {renderCafeFeatureIcon(item.code, 'w-3.5 h-3.5 shrink-0')}
              <span>{getCafeFeatureLabel(item.code, lang)}</span>
            </button>
          );
        })}

        {hasActiveCafeFilters(criteria) && (
          <button
            type="button"
            onClick={clearAll}
            className="min-h-[44px] px-3 rounded-xl text-xs font-bold border border-[#8E1B1B]/30 bg-white text-[#8E1B1B] inline-flex items-center gap-1 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.cafeFeatures.clearAllButton}</span>
          </button>
        )}
      </div>

      {/* Bottom Sheet: All Filters */}
      {sheetOpen && optionCounts && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={t.cafeFeatures.allFiltersButton}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSheetOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-[#FFFDF9] border-t-2 border-[#C49A3F] rounded-t-3xl max-h-[85vh] flex flex-col overflow-hidden">
            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#E6D8C6] shrink-0">
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                {t.cafeFeatures.allFiltersButton}
              </h3>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setSheetOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#7A675C]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Open Now & No Smoking */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={criteria.openNowOnly}
                  onClick={toggleOpenNow}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                    criteria.openNowOnly
                      ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.cafeFeatures.quickOpenNow}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">({optionCounts.openNow})</span>
                </button>
                <button
                  type="button"
                  aria-pressed={criteria.noSmokingOnly}
                  onClick={toggleNoSmoking}
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                    criteria.noSmokingOnly
                      ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                  }`}
                >
                  <CigaretteOff className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.cafeFeatures.quickNoSmoking}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">({optionCounts.noSmoking})</span>
                </button>
              </div>

              {/* 5 Feature Categories */}
              {CAFE_FEATURE_CATEGORY_ORDER.map((cat) => {
                const defs = CAFE_FEATURE_DEFINITIONS.filter((d) => d.category === cat);
                return (
                  <div key={cat} className="space-y-2">
                    <h4 className="text-xs font-bold text-[#7A675C]">
                      {CAFE_FEATURE_CATEGORY_LABELS[cat][lang]}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {defs.map((def) => {
                        const active = criteria.features.includes(def.code);
                        const count = optionCounts.features[def.code] ?? 0;
                        return (
                          <button
                            key={def.code}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleFeature(def.code)}
                            className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                              active
                                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                            }`}
                          >
                            {renderCafeFeatureIcon(def.code, 'w-3.5 h-3.5 shrink-0')}
                            <span>{def.labels[lang]}</span>
                            <span className="text-[11px] opacity-80 tabular-nums">({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sticky Footer */}
            <div className="p-4 border-t border-[#E6D8C6] bg-[#FFFDF9] flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold hover:bg-[#6F1414]"
              >
                {t.cafeFeatures.showResultsPrefix} {filteredCount} {t.cafeFeatures.showResultsSuffix}
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-xs font-bold"
              >
                {t.cafeFeatures.clearAllButton}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
