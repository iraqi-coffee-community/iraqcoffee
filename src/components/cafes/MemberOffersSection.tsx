import React, { useMemo, useState } from 'react';
import { Calendar, CreditCard, Gift, MapPin, Store, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES } from '../../lib/constants';
import { getActiveCafeOffers } from '../../lib/coffeeLogic';
import { getBaghdadDateIso } from '../../lib/dateUtils';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';

interface MemberOffersSectionProps {
  onOpenCafe?: (cafeId: string) => void;
  defaultGovernorate?: string;
  hideWhenEmpty?: boolean;
}

export const MemberOffersSection: React.FC<MemberOffersSectionProps> = ({
  onOpenCafe,
  defaultGovernorate = 'الكل',
  hideWhenEmpty = false,
}) => {
  const {
    cafes,
    publicLoading,
    currentMember,
    roleMode,
    setAuthModalOpen,
    setMemberCardModalOpen,
    navigate,
    t,
  } = useApp();

  const [govFilter, setGovFilter] = useState<string>(defaultGovernorate);

  const allActiveOffers = useMemo(() => {
    const todayIso = getBaghdadDateIso();
    const items: Array<{
      id: string;
      cafeId: string;
      cafeName: string;
      governorate: string;
      neighborhood: string;
      title: string;
      discountLabel: string;
      details: string;
      validUntil: string;
    }> = [];

    for (const cafe of cafes) {
      if (cafe.status && cafe.status !== 'approved') continue;
      const valid = getActiveCafeOffers(cafe.offers, todayIso);
      for (const offer of valid) {
        items.push({
          id: offer.id,
          cafeId: cafe.id,
          cafeName: cafe.name,
          governorate: cafe.governorate,
          neighborhood: cafe.neighborhood,
          title: offer.title,
          discountLabel: offer.discountLabel || '',
          details: offer.details,
          validUntil: offer.validUntil || '',
        });
      }
    }

    return items.sort((a, b) => a.validUntil.localeCompare(b.validUntil));
  }, [cafes]);

  const activeOffers = useMemo(
    () =>
      govFilter === 'الكل'
        ? allActiveOffers
        : allActiveOffers.filter((item) => item.governorate === govFilter),
    [allActiveOffers, govFilter]
  );

  if (hideWhenEmpty && allActiveOffers.length === 0) {
    return null;
  }

  const handleOpenCafe = (cafeId: string) => {
    if (onOpenCafe) {
      onOpenCafe(cafeId);
    } else {
      navigate({ name: 'cafes', cafeId });
    }
  };

  return (
    <section
      aria-label={t.cafeOffers.sectionTitle}
      className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/40 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5 text-[#8E1B1B]" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-bold text-[#2A1A14]">
              {t.cafeOffers.sectionTitle}
            </h2>
            <p className="text-xs text-[#7A675C] leading-relaxed">
              {t.cafeOffers.sectionSubtitle}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          <label className="sr-only" htmlFor="member-offers-gov-filter">
            {t.top10.selectGovernorate}
          </label>
          <select
            id="member-offers-gov-filter"
            value={govFilter}
            onChange={(e) => setGovFilter(e.target.value)}
            className="w-full sm:w-auto min-h-[42px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-sm text-[#2A1A14] focus:outline-none focus:border-[#8E1B1B]"
          >
            <option value="الكل">{t.cafeOffers.allGovernorates}</option>
            {IRAQI_GOVERNORATES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {publicLoading.cafes && activeOffers.length === 0 ? (
        <PublicListSkeleton variant="compact" count={2} />
      ) : activeOffers.length === 0 ? (
        <div className="rounded-xl bg-[#F6EDE0]/55 border border-dashed border-[#E6D8C6] p-5 text-center space-y-1.5">
          <p className="text-sm font-semibold text-[#5A463B]">{t.cafeOffers.noOffersYet}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeOffers.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[#E6D8C6] bg-white p-4 flex flex-col justify-between gap-3 hover:border-[#C49A3F] transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#8E1B1B]">
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.cafeName}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-[#7A675C] mt-0.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {item.governorate}
                        {item.neighborhood ? ` · ${item.neighborhood}` : ''}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-lg bg-[#8E1B1B] text-white">
                    {item.discountLabel}
                  </span>
                </div>

                <div>
                  <h3 className="font-heading text-sm font-bold text-[#2A1A14] break-words">
                    {item.title}
                  </h3>
                  {item.details && (
                    <p className="text-xs text-[#5A463B] mt-1 leading-relaxed break-words">
                      {item.details}
                    </p>
                  )}
                </div>

                {item.validUntil && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6F531B] bg-[#FDF6E7] px-2.5 py-1 rounded-lg border border-[#C49A3F]/30">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t.cafeOffers.validUntilLabel}: {item.validUntil}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0E4D3]">
                <button
                  type="button"
                  onClick={() => handleOpenCafe(item.cafeId)}
                  className="flex-1 min-w-[110px] min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-bold text-[#2A1A14] hover:border-[#8E1B1B] hover:text-[#8E1B1B] transition-colors"
                >
                  {t.cafeOffers.openCafe}
                </button>

                {roleMode === 'guest' || !currentMember ? (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.cafeOffers.guestCta}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMemberCardModalOpen(true)}
                    className="flex-1 min-w-[125px] min-h-[40px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.cafeOffers.showMyCard}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
