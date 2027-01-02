import React, { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardCheck, Loader2, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  adminUpdateCafeOpsSubscriptionInCloud,
  fetchAllCafeOpsConfigsInCloud,
} from '../../data/firebaseSync';
import {
  baghdadIsoToDayNumber,
  evaluateCafeOpsSubscription,
  formatBaghdadIsoFromMs,
  MS_PER_DAY,
} from '../../lib/cafeOpsLogic';
import type { CafeOpsConfig } from '../../types';

/**
 * Super Admin ONLY panel to manage `cafe_ops` subscription dates (`subscriptionEndsAt`).
 * Strictly NEVER queries or displays staff logs, shifts, attendance, or notes, and never displays a price.
 */
export const AdminCafeOpsSection: React.FC = () => {
  const { adminProfile, cafes, showToast } = useApp();
  const [configs, setConfigs] = useState<CafeOpsConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateInputs, setDateInputs] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadConfigs = useCallback(async () => {
    if (!adminProfile.isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllCafeOpsConfigsInCloud();
      setConfigs(list);
      const nextInputs: Record<string, string> = {};
      for (const cfg of list) {
        nextInputs[cfg.cafeId] = cfg.subscriptionEndsAtMs
          ? formatBaghdadIsoFromMs(cfg.subscriptionEndsAtMs)
          : '';
      }
      setDateInputs(nextInputs);
    } catch (err) {
      console.error('Failed to load cafe_ops configs:', err);
      setError('تعذّر تحميل قائمة الكافيهات المفعّلة للمتابعة.');
    } finally {
      setLoading(false);
    }
  }, [adminProfile.isSuperAdmin]);

  useEffect(() => {
    void loadConfigs();
  }, [loadConfigs]);

  if (!adminProfile.isSuperAdmin) return null;

  const handleSave = async (cfg: CafeOpsConfig, overrideDateIso?: string) => {
    const rawIso = (overrideDateIso !== undefined ? overrideDateIso : dateInputs[cfg.cafeId] || '').trim();
    let subEndsMs: number | null = null;
    if (rawIso) {
      const dayNum = baghdadIsoToDayNumber(rawIso);
      if (dayNum === null) {
        showToast('صيغة التاريخ غير صالحة (YYYY-MM-DD).', 'error');
        return;
      }
      // End of Baghdad day (23:59:59 UTC+3)
      subEndsMs = (dayNum + 1) * MS_PER_DAY - 3 * 60 * 60 * 1000 - 1000;
    }

    setSavingId(cfg.cafeId);
    try {
      await adminUpdateCafeOpsSubscriptionInCloud(cfg.cafeId, {
        trialEndsAtMs: cfg.trialEndsAtMs,
        subscriptionEndsAtMs: subEndsMs,
      });
      showToast('تم تحديث تاريخ اشتراك المتابعة بنجاح');
      await loadConfigs();
    } catch (err) {
      console.error('Failed to update cafe_ops subscription:', err);
      showToast('تعذّر حفظ تاريخ الاشتراك.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const quickExtendDays = (cfg: CafeOpsConfig, days: number) => {
    const anchor = Math.max(Date.now(), cfg.subscriptionEndsAtMs || 0, cfg.trialEndsAtMs || 0);
    const nextIso = formatBaghdadIsoFromMs(anchor + days * MS_PER_DAY);
    setDateInputs((prev) => ({ ...prev, [cfg.cafeId]: nextIso }));
  };

  return (
    <section className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4 text-[#8E1B1B]" />
          <span>اشتراكات الجودة والشفتات ({configs.length})</span>
        </h3>
        <button
          type="button"
          disabled={loading}
          onClick={() => void loadConfigs()}
          className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold inline-flex items-center gap-1"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#8E1B1B] ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث</span>
        </button>
      </div>

      <p className="text-[11px] text-[#7A675C]">
        تظهر هنا الكافيهات التي فعّلت متابعة الجودة والشفتات وتواريخ الانتهاء فقط — سجلات الموظفين خاصة بالكافيه ولا تصل إليها الإدارة.
      </p>

      {loading ? (
        <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#7A675C]">
          <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
          <span>جارٍ التحميل...</span>
        </div>
      ) : error ? (
        <p role="alert" className="text-xs font-bold text-[#8E1B1B]">
          {error}
        </p>
      ) : configs.length === 0 ? (
        <p className="text-xs text-[#7A675C]">لم يفعّل أي كافيه متابعة الجودة والشفتات بعد.</p>
      ) : (
        <div className="space-y-2.5">
          {configs.map((cfg) => {
            const cafe = cafes.find((c) => c.id === cfg.cafeId);
            const state = evaluateCafeOpsSubscription(cfg);
            const isSaving = savingId === cfg.cafeId;
            return (
              <div
                key={cfg.cafeId}
                className="p-3.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#2A1A14]">
                      {cafe ? cafe.name : cfg.cafeId}
                    </div>
                    <div className="text-[11px] text-[#7A675C]">
                      {cafe ? `${cafe.governorate} · ` : ''}
                      نهاية المجاني: {formatBaghdadIsoFromMs(cfg.trialEndsAtMs)}
                      {cfg.subscriptionEndsAtMs
                        ? ` · نهاية الاشتراك: ${formatBaghdadIsoFromMs(cfg.subscriptionEndsAtMs)}`
                        : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                      state.phase === 'subscribed'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : state.phase === 'trial'
                        ? 'bg-[#FDF6E7] text-[#8E5B00] border-[#C49A3F]'
                        : 'bg-[#8E1B1B]/10 text-[#8E1B1B] border-[#8E1B1B]/30'
                    }`}
                  >
                    {state.phase === 'subscribed'
                      ? `مشترك (${state.remainingDays} يوم)`
                      : state.phase === 'trial'
                      ? `تجربة مجانية (${state.remainingDays} يوم)`
                      : 'منتهي'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    dir="ltr"
                    value={dateInputs[cfg.cafeId] || ''}
                    onChange={(e) =>
                      setDateInputs((prev) => ({ ...prev, [cfg.cafeId]: e.target.value }))
                    }
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => quickExtendDays(cfg, 30)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold"
                  >
                    +شهر
                  </button>
                  <button
                    type="button"
                    onClick={() => quickExtendDays(cfg, 90)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold"
                  >
                    +3 أشهر
                  </button>
                  <button
                    type="button"
                    onClick={() => quickExtendDays(cfg, 365)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold"
                  >
                    +سنة
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleSave(cfg)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>حفظ</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
