import React, { useMemo, useState } from 'react';
import { Award, MapPin, Star, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES } from '../../lib/constants';
import { computeTop10Cafes } from '../../lib/coffeeLogic';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';

interface Top10CafesSectionProps {
  onOpenCafe?: (cafeId: string) => void;
}

export const Top10CafesSection: React.FC<Top10CafesSectionProps> = ({ onOpenCafe }) => {
  const { cafes, publicLoading, visitVerifications, navigate, t } = useApp();
  const [scopeTab, setScopeTab] = useState<'iraq' | 'governorate'>('iraq');
  const [selectedGovernorate, setSelectedGovernorate] = useState<string>(IRAQI_GOVERNORATES[0]);

  const ranked = useMemo(() => {
    const verifiedStampKeys = new Set<string>();
    const revokedStampKeys = new Set<string>();
    for (const v of visitVerifications) {
      if (v.targetType !== 'cafe') continue;
      const key = `${v.targetId}_${v.memberUid}`;
      if (v.hasVerifiedVisit) {
        verifiedStampKeys.add(key);
      } else {
        revokedStampKeys.add(key);
      }
    }
    return computeTop10Cafes(
      cafes,
      scopeTab === 'governorate' ? selectedGovernorate : undefined,
      3,
      { verifiedStampKeys, revokedStampKeys }
    );
  }, [cafes, visitVerifications, scopeTab, selectedGovernorate]);

  const handleOpenCafe = (cafeId: string) => {
    if (onOpenCafe) {
      onOpenCafe(cafeId);
    } else {
      navigate({ name: 'cafes', cafeId });
    }
  };

  const getRankBadgeStyle = (rank: number) => {
    if (rank === 1) {
      return {
        bg: 'bg-gradient-to-br from-[#D4AF37] to-[#B0841D] text-white border-[#9C7417]',
        medal: '🥇',
      };
    }
    if (rank === 2) {
      return {
        bg: 'bg-gradient-to-br from-[#9CA3AF] to-[#6B7280] text-white border-[#6B7280]',
        medal: '🥈',
      };
    }
    if (rank === 3) {
      return {
        bg: 'bg-gradient-to-br from-[#B87333] to-[#8C4F1A] text-white border-[#8C4F1A]',
        medal: '🥉',
      };
    }
    return {
      bg: 'bg-[#F6EDE0] text-[#5A463B] border-[#E6D8C6]',
      medal: null,
    };
  };

  return (
    <section
      aria-label={t.top10.sectionTitle}
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/40 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 text-[#8E1B1B]" />
          </div>
          <h2 className="font-heading text-lg font-bold text-[#2A1A14]">
            {t.top10.sectionTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label={t.top10.sectionTitle}
            className="inline-flex rounded-xl bg-[#F6EDE0] p-1 border border-[#E6D8C6]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scopeTab === 'iraq'}
              onClick={() => setScopeTab('iraq')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                scopeTab === 'iraq'
                  ? 'bg-[#8E1B1B] text-white shadow-xs'
                  : 'text-[#5A463B] hover:text-[#2A1A14]'
              }`}
            >
              {t.top10.tabIraq}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scopeTab === 'governorate'}
              onClick={() => setScopeTab('governorate')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors ${
                scopeTab === 'governorate'
                  ? 'bg-[#8E1B1B] text-white shadow-xs'
                  : 'text-[#5A463B] hover:text-[#2A1A14]'
              }`}
            >
              {t.top10.tabByGovernorate}
            </button>
          </div>

          {scopeTab === 'governorate' && (
            <select
              aria-label={t.top10.selectGovernorate}
              value={selectedGovernorate}
              onChange={(e) => setSelectedGovernorate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14] focus:outline-none focus:border-[#8E1B1B]"
            >
              {IRAQI_GOVERNORATES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {publicLoading.cafes && ranked.length === 0 ? (
        <PublicListSkeleton variant="compact" count={3} />
      ) : ranked.length === 0 ? (
        <div className="rounded-xl bg-[#F6EDE0]/55 border border-dashed border-[#E6D8C6] p-6 text-center space-y-1.5">
          <Award className="w-7 h-7 text-[#C49A3F] mx-auto" />
          <p className="text-sm font-semibold text-[#5A463B]">{t.top10.emptyGovernorate}</p>
        </div>
      ) : (
        <ol className="space-y-2">
          {ranked.map((entry) => {
            const style = getRankBadgeStyle(entry.rank);
            return (
              <li key={entry.cafe.id}>
                <button
                  type="button"
                  onClick={() => handleOpenCafe(entry.cafe.id)}
                  className="w-full text-start rounded-xl border border-[#E6D8C6] bg-white hover:border-[#8E1B1B] hover:bg-[#FFFBF4] px-3.5 py-3 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-extrabold shrink-0 tabular-nums ${style.bg}`}
                    >
                      {style.medal ? `${style.medal}` : `#${entry.rank}`}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-[#7A675C] tabular-nums">
                          #{entry.rank}
                        </span>
                        <span className="font-heading text-sm font-bold text-[#2A1A14] truncate">
                          {entry.cafe.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-[#7A675C] mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {entry.cafe.governorate}
                          {entry.cafe.neighborhood ? ` · ${entry.cafe.neighborhood}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-end">
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/40 text-xs font-extrabold text-[#2A1A14] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#C49A3F] fill-[#C49A3F]" />
                      <span>{entry.weightedScore.toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-[#7A675C] mt-1 tabular-nums">
                      ({entry.count} {t.top10.ratingsUnit})
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      <p className="text-center text-xs text-[#7A675C] pt-1 border-t border-[#F0E4D3]">
        {t.top10.footerNote} · يُحسب الترتيب من تقييمات أصحاب أختام الزيارة فقط.
      </p>
    </section>
  );
};
