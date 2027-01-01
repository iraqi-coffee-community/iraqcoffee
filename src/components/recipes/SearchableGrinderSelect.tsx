import React, { useMemo, useState } from 'react';
import { ChevronDown, Info, Search, Settings2, X } from 'lucide-react';
import {
  getSuggestedRangeForMethod,
  GRINDER_STARTING_POINT_NOTICE,
  normalizeGrinderModelKey,
} from '../../lib/grindersLogic';
import { BrewMethod, Grinder } from '../../types';

interface SearchableGrinderSelectProps {
  grinders: Grinder[];
  value: string; // grinderId | '__none__' | '__custom__'
  onChange: (nextValue: string) => void;
  method: BrewMethod;
  customOptionLabel?: string;
  idPrefix?: string;
}

export const SearchableGrinderSelect: React.FC<SearchableGrinderSelectProps> = ({
  grinders,
  value,
  onChange,
  method,
  customOptionLabel = 'طاحونة أخرى (اكتب اسمها)',
  idPrefix = 'rec',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedGrinder = useMemo(
    () => (value && value !== '__none__' && value !== '__custom__' ? grinders.find((g) => g.id === value) || null : null),
    [grinders, value]
  );

  const filteredGrinders = useMemo(() => {
    const q = normalizeGrinderModelKey(query);
    const list = q
      ? grinders.filter((g) =>
          normalizeGrinderModelKey(`${g.brand} ${g.name} ${g.type}`).includes(q)
        )
      : grinders;
    return list.slice(0, 60);
  }, [grinders, query]);

  const suggested = useMemo(
    () => getSuggestedRangeForMethod(selectedGrinder, method),
    [selectedGrinder, method]
  );

  const buttonLabel = selectedGrinder
    ? `${selectedGrinder.brand} — ${selectedGrinder.name} (${selectedGrinder.type})`
    : value === '__custom__'
    ? customOptionLabel
    : 'بدون طاحونة محددة';

  return (
    <div className="space-y-2">
      <div className="relative">
        <label htmlFor={`${idPrefix}-grinder-trigger`} className="block text-sm font-medium mb-1">
          الطاحونة (اختياري)
        </label>
        <button
          id={`${idPrefix}-grinder-trigger`}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm text-start flex items-center justify-between gap-2 hover:border-[#C49A3F]"
        >
          <span className="truncate text-[#2A1A14]">{buttonLabel}</span>
          <ChevronDown
            className={`w-4 h-4 text-[#7A675C] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div className="mt-1.5 rounded-xl border border-[#C49A3F]/70 bg-[#FFFDF9] shadow-md overflow-hidden z-20 relative">
            <div className="p-2 border-b border-[#E6D8C6] bg-[#F6EDE0]/60">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#7A675C] absolute start-2.5 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو الماركة..."
                  autoFocus
                  className="w-full min-h-[40px] rounded-lg border border-[#E6D8C6] bg-white ps-8 pe-8 text-xs text-[#2A1A14]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="مسح البحث"
                    className="absolute end-2 text-[#7A675C] hover:text-[#2A1A14]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-[#E6D8C6]/60">
              <button
                type="button"
                onClick={() => {
                  onChange('__none__');
                  setOpen(false);
                  setQuery('');
                }}
                className={`w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-[#F6EDE0]/70 flex items-center justify-between ${
                  value === '__none__' || !value ? 'bg-[#8E1B1B]/10 text-[#8E1B1B]' : 'text-[#7A675C]'
                }`}
              >
                <span>بدون طاحونة محددة (درجة الطحن فقط)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onChange('__custom__');
                  setOpen(false);
                  setQuery('');
                }}
                className={`w-full px-3 py-2.5 text-start text-xs font-semibold hover:bg-[#F6EDE0]/70 flex items-center justify-between ${
                  value === '__custom__' ? 'bg-[#8E1B1B]/10 text-[#8E1B1B]' : 'text-[#2A1A14]'
                }`}
              >
                <span>{customOptionLabel}</span>
              </button>

              {filteredGrinders.length === 0 ? (
                <div className="px-3 py-3 text-xs text-center text-[#7A675C]">
                  لا توجد طاحونة مطابقة لـ «{query}»
                </div>
              ) : (
                filteredGrinders.map((g) => {
                  const rangeHint = getSuggestedRangeForMethod(g, method);
                  const isSelected = g.id === value;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onChange(g.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full px-3 py-2.5 text-start hover:bg-[#F6EDE0]/70 flex items-center justify-between gap-2 ${
                        isSelected ? 'bg-[#8E1B1B]/10' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#2A1A14] truncate">{g.name}</div>
                        <div className="text-[11px] text-[#7A675C] truncate">
                          {g.brand} · {g.type}
                        </div>
                      </div>
                      {rangeHint && (
                        <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0] border border-[#C49A3F]/50 text-[10px] font-bold text-[#6F4F0F] whitespace-nowrap shrink-0 tabular-nums">
                          {rangeHint.formatted}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Suggested Range Callout for Selected Grinder + Method (Item 18.أ) */}
      {selectedGrinder && suggested && (
        <div
          data-testid="grinder-suggested-range-callout"
          className="p-3 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/60 space-y-1 text-xs"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#2A1A14]">
              <Settings2 className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
              المدى المقترح لـ {suggested.labelAr}:
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-white border border-[#C49A3F]/50 font-bold text-[#8E1B1B] tabular-nums">
              {suggested.formatted}
            </span>
          </div>
          {selectedGrinder.clicksPerRotation && (
            <p className="text-[11px] text-[#5A463B] tabular-nums">
              عدد الدرجات لكل دورة: {selectedGrinder.clicksPerRotation}
            </p>
          )}
          {selectedGrinder.note && (
            <p className="text-[11px] text-[#5A463B]">{selectedGrinder.note}</p>
          )}
          <p className="text-[11px] text-[#7A675C] flex items-center gap-1 pt-0.5">
            <Info className="w-3.5 h-3.5 text-[#C49A3F] shrink-0" aria-hidden="true" />
            <span>{GRINDER_STARTING_POINT_NOTICE}</span>
          </p>
        </div>
      )}
    </div>
  );
};
