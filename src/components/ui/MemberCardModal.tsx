import React from 'react';
import { BadgeCheck, Crown, Download, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { isMemberPremium } from '../../lib/coffeeLogic';
import { downloadMembershipCardPng } from '../../lib/canvasExport';
import { BrandLogo } from './BrandLogo';
import { QrCodeSvg } from './QrCodeSvg';

export const MemberCardModal: React.FC = () => {
  const { memberCardModalOpen, setMemberCardModalOpen, currentMember, showToast, t } = useApp();

  useModalBackHandler(
    Boolean(memberCardModalOpen && currentMember),
    () => setMemberCardModalOpen(false),
    'member-card-modal'
  );

  if (!memberCardModalOpen || !currentMember) return null;

  const isPrem = isMemberPremium(currentMember);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center safe-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.cafeOffers.cardModalTitle}
      onClick={() => setMemberCardModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl shadow-xl p-4 sm:p-5 space-y-4 safe-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">
              {t.cafeOffers.cardModalTitle}
            </h2>
            <p className="text-xs text-[#7A675C]">{t.cafeOffers.cardModalHint}</p>
          </div>
          <button
            type="button"
            onClick={() => setMemberCardModalOpen(false)}
            aria-label={t.common.close}
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E6D8C6] flex items-center justify-center text-[#5A463B] hover:bg-[#F6EDE0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Branded Digital Membership Card */}
        <div className="rounded-2xl bg-gradient-to-br from-[#8E1B1B] via-[#7A1616] to-[#580E0E] text-[#FFFDF9] p-5 border-2 border-[#C49A3F] shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={44} className="shrink-0" />
              <div>
                <div className="font-heading text-sm font-bold">{t.appName}</div>
                <div className="text-[11px] text-[#E8CFA0]">{t.home.memberCard}</div>
              </div>
            </div>
            <div className="text-end">
              <div className="font-mono text-base font-bold text-[#C49A3F] tracking-wider tabular-nums">
                {currentMember.memberNumber}
              </div>
              <div className="text-[10px] text-[#E8CFA0]">EST. 2026</div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3 pt-1">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-heading text-lg font-bold break-words">{currentMember.fullName}</h3>
                {currentMember.verified && (
                  <BadgeCheck className="w-4 h-4 text-[#C49A3F] shrink-0" aria-label={t.common.verified} />
                )}
                {isPrem && <Crown className="w-4 h-4 text-[#E8CFA0] shrink-0" aria-label={t.common.premium} />}
              </div>
              <p className="text-xs text-[#F6EDE0]">
                {currentMember.category} · {currentMember.governorate}
              </p>
              {currentMember.workplace && (
                <p className="text-xs text-[#E8CFA0]/90 truncate">{currentMember.workplace}</p>
              )}
            </div>

            <QrCodeSvg
              value={`IQC:${currentMember.memberNumber}:${currentMember.id}`}
              size={80}
              label={`QR ${currentMember.memberNumber}`}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              downloadMembershipCardPng(currentMember);
              showToast(`تم تحميل بطاقة العضوية ${currentMember.memberNumber} بصيغة PNG`);
            }}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={() => setMemberCardModalOpen(false)}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-sm font-semibold text-[#2A1A14] hover:bg-[#F6EDE0]"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
};
