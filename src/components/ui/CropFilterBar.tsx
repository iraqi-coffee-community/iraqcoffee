import React from 'react';
import { ArrowUpDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CROP_SUITABLE_FOR_OPTIONS,
  CropSortBy,
  formatCropSuitableForLabel,
} from '../../lib/coffeeLogic';
import { CropSuitableFor } from '../../types';

interface CropFilterBarProps {
  suitableFor: CropSuitableFor | '';
  onSuitableForChange: (val: CropSuitableFor | '') => void;
  origin: string;
  onOriginChange: (val: string) => void;
  originOptions: string[];
  process: string;
  onProcessChange: (val: string) => void;
  processOptions: string[];
  availableOnly: boolean;
  onAvailableOnlyChange: (val: boolean) => void;
  sortBy: CropSortBy;
  onSortByChange: (val: CropSortBy) => void;
  totalCount: number;
  filteredCount: number;
  onReset: () => void;
}

export const CropFilterBar: React.FC<CropFilterBarProps> = ({
  suitableFor,
  onSuitableForChange,
  origin,
  onOriginChange,
  originOptions,
  process,
  onProcessChange,
  processOptions,
  availableOnly,
  onAvailableOnlyChange,
  sortBy,
  onSortByChange,
  totalCount,
  filteredCount,
  onReset,
}) => {
  const hasActiveFilters = Boolean(suitableFor || origin || process || availableOnly || sortBy !== 'newest');

  return (
    <div
      data-testid="crop-filter-bar"
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#2A1A14]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
          <span>تصفية وترتيب المحاصيل</span>
          <span className="text-[11px] font-normal text-[#7A675C] tabular-nums">
            ({filteredCount} من {totalCount})
          </span>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="min-h-[32px] px-2.5 rounded-lg border border-[#E6D8C6] bg-[#F6EDE0]/60 text-[11px] font-semibold text-[#8E1B1B] inline-flex items-center gap-1 hover:bg-[#F6EDE0]"
          >
            <RotateCcw className="w-3 h-3" />
            <span>إعادة ضبط</span>
          </button>
        )}
      </div>

      {/* Usage quick filter buttons */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="تصفية حسب الاستخدام">
        <button
          type="button"
          onClick={() => onSuitableForChange('')}
          className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
            suitableFor === ''
              ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
              : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:bg-[#F6EDE0]'
          }`}
        >
          كل الاستخدامات
        </button>
        {CROP_SUITABLE_FOR_OPTIONS.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onSuitableForChange(suitableFor === opt ? '' : opt)}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
              suitableFor === opt
                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                : 'bg-white text-[#2A1A14] border-[#E6D8C6] hover:bg-[#F6EDE0]'
            }`}
          >
            {formatCropSuitableForLabel(opt)}
          </button>
        ))}
      </div>

      {/* Origin, Process, Sort & Available-only */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          aria-label="تصفية حسب الدولة"
          value={origin}
          onChange={(e) => onOriginChange(e.target.value)}
          className="min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-[#2A1A14]"
        >
          <option value="">كل الدول</option>
          {originOptions.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <select
          aria-label="تصفية حسب المعالجة"
          value={process}
          onChange={(e) => onProcessChange(e.target.value)}
          className="min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-[#2A1A14]"
        >
          <option value="">كل المعالجات</option>
          {processOptions.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <div className="relative flex items-center">
          <ArrowUpDown
            className="w-3.5 h-3.5 text-[#7A675C] absolute start-3 pointer-events-none"
            aria-hidden="true"
          />
          <select
            aria-label="ترتيب المحاصيل"
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as CropSortBy)}
            className="w-full min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white ps-8 pe-3 text-xs text-[#2A1A14]"
          >
            <option value="newest">الترتيب: الأحدث</option>
            <option value="price_asc">السعر: الأقل أولاً</option>
            <option value="price_desc">السعر: الأعلى أولاً</option>
          </select>
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A1A14] cursor-pointer select-none">
        <input
          type="checkbox"
          checked={availableOnly}
          onChange={(e) => onAvailableOnlyChange(e.target.checked)}
          className="w-4 h-4 accent-[#8E1B1B]"
        />
        <span>المتوفر فقط</span>
      </label>
    </div>
  );
};
