import React from 'react';
import {
  BadgeCheck,
  Gift,
  Heart,
  MapPin,
  Navigation,
  Star,
  Store,
  Users,
} from 'lucide-react';
import { buildGoogleDirectionsUrl } from '../../config/mapConfig';
import { ASSETS } from '../../lib/constants';
import { getActiveCafeOffers } from '../../lib/coffeeLogic';
import { getEffectivePlaceOwnership } from '../../lib/ownershipLogic';
import { Cafe } from '../../types';
import { AppImage } from '../ui/AppImage';

export interface CafeCardStats {
  weightedScore: number;
  count: number;
}

export interface CafeCardProps {
  cafe: Cafe;
  stats: CafeCardStats;
  triedCount: number;
  rankNumber?: number;
  hasValidLocation: boolean;
  distanceLabel?: string | null;
  isSaved: boolean;
  isSavingFavorite: boolean;
  onOpen: (cafeId: string) => void;
  onToggleFavorite: (cafeId: string) => void;
}

export function hasRealCafePhoto(photo?: string): boolean {
  if (!photo || !photo.trim()) return false;
  if (photo.trim() === ASSETS.iraqiCafe) return false;
  return true;
}

export const CafeCard: React.FC<CafeCardProps> = ({
  cafe,
  stats,
  triedCount,
  rankNumber,
  hasValidLocation,
  distanceLabel,
  isSaved,
  isSavingFavorite,
  onOpen,
  onToggleFavorite,
}) => {
  const offersCount = getActiveCafeOffers(cafe.offers).length;
  const isClaimed = getEffectivePlaceOwnership(cafe) === 'claimed';

  return (
    <article
      data-testid={`cafe-card-${cafe.id}`}
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3 sm:p-3.5 hover:border-[#C49A3F] transition-colors space-y-2.5"
    >
      <button
        type="button"
        onClick={() => onOpen(cafe.id)}
        className="w-full text-start flex items-start gap-3"
      >
        {typeof rankNumber === 'number' && (
          <div className="w-9 h-9 rounded-xl bg-[#8E1B1B] text-[#E8CFA0] font-heading font-bold text-sm flex items-center justify-center shrink-0 tabular-nums mt-0.5">
            #{rankNumber}
          </div>
        )}
        {hasRealCafePhoto(cafe.photo) ? (
          <AppImage
            src={cafe.photoThumb || cafe.photo}
            alt={cafe.name}
            className="w-16 h-16 rounded-xl object-cover shrink-0"
          />
        ) : (
          <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#2A1A14] to-[#8E1B1B] text-[#F6EDE0] flex flex-col items-center justify-center shrink-0 px-1 text-center">
            <Store className="w-4 h-4 text-[#E8CFA0]/80" aria-hidden="true" />
            <span className="text-[9px] leading-tight mt-0.5 text-[#F6EDE0]/90">لا توجد صورة</span>
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start gap-1.5 min-w-0">
            <h4 className="font-heading text-sm font-bold text-[#2A1A14] leading-snug break-words flex-1 min-w-0">
              <bdi dir="auto">{cafe.name}</bdi>
            </h4>
            {isClaimed && (
              <BadgeCheck
                className="w-4 h-4 text-[#8E1B1B] shrink-0 mt-0.5"
                aria-label="يديرها المالك"
              />
            )}
          </div>

          <p className="text-xs text-[#7A675C] leading-snug break-words">
            {cafe.governorate}
            {cafe.neighborhood ? ` · ${cafe.neighborhood}` : ''}
            {cafe.cafeType ? ` · ${cafe.cafeType}` : ''}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8E1B1B] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#C49A3F] text-[#C49A3F] shrink-0" aria-hidden="true" />
              <span>{stats.weightedScore || 'جديد'}</span>
              <span className="text-[11px] font-medium text-[#7A675C]">({stats.count} تقييم)</span>
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A675C] tabular-nums">
              <Users className="w-3.5 h-3.5 text-[#8E1B1B] shrink-0" aria-hidden="true" />
              <span>{triedCount} عضو جرّبه</span>
            </span>

            {distanceLabel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[10px] font-bold tabular-nums">
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>يبعد {distanceLabel}</span>
              </span>
            )}

            {!hasValidLocation && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6EDE0] text-[#7A675C] text-[10px] font-semibold">
                الموقع غير محدد
              </span>
            )}

            {offersCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F] text-[10px] font-bold">
                <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {offersCount} {offersCount === 1 ? 'عرض' : 'عروض'} للأعضاء
                </span>
              </span>
            )}
          </div>
        </div>
      </button>

      {/* Action buttons row: always visible for every cafe, fits one row on 360px with min-h-[44px] */}
      <div
        className={`grid gap-1.5 pt-2.5 border-t border-[#E6D8C6]/60 ${
          hasValidLocation ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => onOpen(cafe.id)}
          className="min-w-0 min-h-[44px] px-1.5 sm:px-3 rounded-xl bg-[#8E1B1B] text-white text-[11px] sm:text-xs font-bold hover:bg-[#6F1414] inline-flex items-center justify-center whitespace-nowrap transition-colors"
        >
          فتح الصفحة
        </button>

        {hasValidLocation && (
          <a
            href={buildGoogleDirectionsUrl({ lat: cafe.lat as number, lng: cafe.lng as number })}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="min-w-0 min-h-[44px] px-1.5 sm:px-3 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap hover:bg-[#efe1cc] transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-[#8E1B1B] shrink-0" aria-hidden="true" />
            <span>الاتجاهات</span>
          </a>
        )}

        <button
          type="button"
          data-testid={`cafe-favorite-btn-${cafe.id}`}
          disabled={isSavingFavorite}
          aria-pressed={isSaved}
          aria-busy={isSavingFavorite}
          aria-label={isSaved ? `إزالة ${cafe.name} من المفضلة` : `إضافة ${cafe.name} إلى المفضلة`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(cafe.id);
          }}
          className={`min-w-0 min-h-[44px] px-1.5 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors disabled:opacity-60 ${
            isSaved
              ? 'bg-[#8E1B1B]/10 border-[#8E1B1B] text-[#8E1B1B] hover:bg-[#8E1B1B]/15'
              : 'bg-[#FFFDF9] border-[#E6D8C6] text-[#2A1A14] hover:border-[#8E1B1B]/50 hover:text-[#8E1B1B]'
          }`}
        >
          <Heart
            className={`w-3.5 h-3.5 shrink-0 ${
              isSaved ? 'fill-[#8E1B1B] text-[#8E1B1B]' : 'text-[#7A675C]'
            }`}
            aria-hidden="true"
          />
          <span>{isSaved ? 'بالمفضلة' : 'المفضلة'}</span>
        </button>
      </div>
    </article>
  );
};
