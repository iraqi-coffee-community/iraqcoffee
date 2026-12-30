import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coffee,
  Instagram,
  MapPin,
  Phone,
  Plus,
  Settings2,
  Stamp,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, IRAQI_GOVERNORATES } from '../../lib/constants';
import { formatIQD, sortRoasteriesSponsorFirst, validateIraqiPhone } from '../../lib/coffeeLogic';
import { Crop, IraqiGovernorate, Roastery } from '../../types';
import { AppImage } from '../ui/AppImage';
import { EmptyState } from '../ui/StateViews';

export const RoasteriesScreen: React.FC<{ initialRoasteryId?: string; initialCropId?: string }> = ({
  initialRoasteryId,
  initialCropId,
}) => {
  const {
    roasteries,
    crops,
    recipes,
    grinders,
    members,
    currentMember,
    passportStamps,
    togglePassportStamp,
    applyRoastery,
    navigate,
    t,
  } = useApp();

  const [selectedRoasteryId, setSelectedRoasteryId] = useState<string | null>(initialRoasteryId || null);
  const [selectedCropId, setSelectedCropId] = useState<string | null>(initialCropId || null);
  const [showApplyForm, setShowApplyForm] = useState(false);

  // Apply form state
  const [rName, setRName] = useState('');
  const [rCity, setRCity] = useState<IraqiGovernorate>('بغداد');
  const [rAbout, setRAbout] = useState('');
  const [rPhone, setRPhone] = useState('');
  const [rInsta, setRInsta] = useState('');
  const [rAddress, setRAddress] = useState('');
  const [rError, setRError] = useState('');

  const approvedRoasteries = useMemo(
    () => sortRoasteriesSponsorFirst(roasteries.filter((r) => r.status === 'approved')),
    [roasteries]
  );

  const selectedRoastery: Roastery | undefined = useMemo(
    () => roasteries.find((r) => r.id === selectedRoasteryId),
    [roasteries, selectedRoasteryId]
  );

  const selectedCrop: Crop | undefined = useMemo(
    () => crops.find((c) => c.id === selectedCropId),
    [crops, selectedCropId]
  );

  const handleApplyRoastery = (e: React.FormEvent) => {
    e.preventDefault();
    if (rName.trim().length < 3 || rAbout.trim().length < 10) {
      setRError('يرجى إدخال اسم المحمصة ونبذة واضحة عنها.');
      return;
    }
    const phoneCheck = validateIraqiPhone(rPhone);
    if (!phoneCheck.valid) {
      setRError(phoneCheck.error || 'رقم الهاتف غير صالح.');
      return;
    }
    applyRoastery({
      name: rName.trim(),
      city: rCity,
      about: rAbout.trim(),
      phone: phoneCheck.normalized,
      instagram: rInsta.trim() || '@roastery.iq',
      address: rAddress.trim() || rCity,
      logoText: rName.trim().slice(0, 8),
      coverImage: ASSETS.cropBag,
    });
    setRName('');
    setRAbout('');
    setRPhone('');
    setRInsta('');
    setRAddress('');
    setRError('');
    setShowApplyForm(false);
  };

  // CROP DETAIL VIEW
  if (selectedCrop) {
    const parentRoastery = roasteries.find((r) => r.id === selectedCrop.roasteryId);
    const cropRecipes = recipes.filter((r) => r.cropId === selectedCrop.id);

    // Community grind settings grouped by grinder
    const grindByGrinder = grinders
      .map((g) => ({
        grinder: g,
        entries: cropRecipes.filter((r) => r.grinderId === g.id),
      }))
      .filter((group) => group.entries.length > 0);

    const locationLine = [selectedCrop.origin, selectedCrop.region].filter(Boolean).join(' · ');
    const cropSpecs: { label: string; value: string; accent?: boolean }[] = [];
    if (selectedCrop.process) cropSpecs.push({ label: 'المعالجة', value: selectedCrop.process });
    if (selectedCrop.variety) cropSpecs.push({ label: 'السلالة', value: selectedCrop.variety });
    if (selectedCrop.altitude) cropSpecs.push({ label: 'الارتفاع', value: selectedCrop.altitude });
    if (selectedCrop.roastLevel) cropSpecs.push({ label: 'درجة التحميص', value: selectedCrop.roastLevel });
    if (selectedCrop.suitableFor) cropSpecs.push({ label: 'مناسب لـ', value: selectedCrop.suitableFor, accent: true });
    if (selectedCrop.tastingNotes && selectedCrop.tastingNotes.length > 0) {
      cropSpecs.push({
        label: 'الإيحاءات',
        value: selectedCrop.tastingNotes.join(' · '),
        accent: true,
      });
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedCropId(null)}
            className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold text-[#2A1A14]"
          >
            العودة إلى {parentRoastery?.name || 'المحامص'}
          </button>
          <span className="text-xs font-semibold text-[#8E1B1B]">{parentRoastery?.name}</span>
        </div>

        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          {selectedCrop.photo && (
            <AppImage src={selectedCrop.photo} alt={selectedCrop.name} className="w-full h-56 object-cover" />
          )}
          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-[#2A1A14]">{selectedCrop.name}</h2>
                {locationLine && <p className="text-xs text-[#7A675C] mt-0.5">{locationLine}</p>}
              </div>
              {(selectedCrop.priceIQD !== undefined || selectedCrop.weightGrams !== undefined) && (
                <div className="text-end shrink-0">
                  {selectedCrop.priceIQD !== undefined && (
                    <div className="font-heading text-lg font-bold text-[#8E1B1B] tabular-nums">
                      {formatIQD(selectedCrop.priceIQD)}
                    </div>
                  )}
                  {selectedCrop.weightGrams !== undefined && (
                    <div className="text-xs text-[#7A675C] tabular-nums">{selectedCrop.weightGrams} غرام</div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {selectedCrop.available ? (
                <span className="inline-flex items-center gap-1 text-[#2A1A14]">
                  <CheckCircle2 className="w-4 h-4 text-[#8E1B1B]" />
                  متوفر حالياً
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#7A675C]">
                  <XCircle className="w-4 h-4 text-[#7A675C]" />
                  نفد مؤقتاً
                </span>
              )}
              {selectedCrop.suitableFor && (
                <>
                  <span>·</span>
                  <span className="text-[#8E1B1B]">مناسب لـ: {selectedCrop.suitableFor}</span>
                </>
              )}
              {selectedCrop.roastLevel && (
                <>
                  <span>·</span>
                  <span className="text-[#7A675C]">التحميص: {selectedCrop.roastLevel}</span>
                </>
              )}
            </div>

            {selectedCrop.description && (
              <div className="p-3.5 rounded-xl bg-[#F6EDE0]/65 border border-[#E6D8C6]/80 space-y-1">
                <span className="block text-[11px] font-bold text-[#7A675C]">نبذة عن المحصول</span>
                <p className="text-sm text-[#2A1A14]/90 leading-relaxed whitespace-pre-line">
                  {selectedCrop.description}
                </p>
              </div>
            )}

            {/* Specs Grid — only non-empty fields are displayed */}
            {cropSpecs.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {cropSpecs.map((spec) => (
                  <div key={spec.label} className="p-3 rounded-xl bg-[#F6EDE0]">
                    <span className="text-[#7A675C] block">{spec.label}</span>
                    <strong className={`${spec.accent ? 'text-[#8E1B1B]' : 'text-[#2A1A14]'} mt-0.5 block`}>
                      {spec.value}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            {/* Community Grind Settings per Grinder */}
            <div className="space-y-3 pt-2 border-t border-[#E6D8C6]">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                  <Settings2 className="w-4 h-4 text-[#C49A3F]" aria-hidden="true" />
                  إعدادات طحن المجتمع لهذا المحصول
                </h3>
                <span className="text-xs text-[#7A675C] tabular-nums">{cropRecipes.length} وصفة</span>
              </div>

              {grindByGrinder.length === 0 ? (
                <p className="text-xs text-[#7A675C] bg-[#F6EDE0]/60 rounded-xl p-3">
                  لم تُسجَّل إعدادات طحن لهذا المحصول بعد. شارك أول وصفة!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {grindByGrinder.map(({ grinder, entries }) => (
                    <div key={grinder.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-1.5">
                      <div className="text-xs font-bold text-[#2A1A14]">
                        {grinder.name} <span className="font-normal text-[#7A675C]">({grinder.type})</span>
                      </div>
                      {entries.map((rec) => {
                        const author = members.find((m) => m.id === rec.authorId);
                        return (
                          <div key={rec.id} className="flex items-center justify-between text-xs gap-2">
                            <span className="text-[#2A1A14]">
                              {rec.method} · <strong className="text-[#8E1B1B]">{rec.grindSetting}</strong>
                            </span>
                            <span className="text-[#7A675C] tabular-nums">
                              {rec.doseGrams}g / {rec.yieldGrams ? `${rec.yieldGrams}g` : `${rec.waterMl}ml`} ({author?.fullName || 'عضو'})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate({ name: 'recipes', cropId: selectedCrop.id })}
                className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                تصفح أو أضف وصفة لـ «{selectedCrop.name}»
              </button>
            </div>
          </div>
        </article>
      </div>
    );
  }

  // ROASTERY DETAIL VIEW
  if (selectedRoastery) {
    const roasteryCrops = crops.filter((c) => c.roasteryId === selectedRoastery.id);
    const hasStamp = currentMember
      ? passportStamps.some(
          (s) => s.ownerId === currentMember.id && s.targetType === 'roastery' && s.targetId === selectedRoastery.id
        )
      : false;

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedRoasteryId(null)}
          className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold text-[#2A1A14]"
        >
          العودة لكل المحامص العراقية
        </button>

        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          {selectedRoastery.coverImage && (
            <AppImage
              src={selectedRoastery.coverImage}
              alt={selectedRoastery.name}
              className="w-full h-48 object-cover"
            />
          )}
          <div className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                {selectedRoastery.logoImage && (
                  <AppImage
                    src={selectedRoastery.logoImage}
                    alt={`شعار ${selectedRoastery.name}`}
                    className="w-12 h-12 rounded-xl object-cover border border-[#E6D8C6] shrink-0"
                  />
                )}
                <div>
                  {selectedRoastery.isOfficialSponsor && (
                    <p className="text-xs font-bold text-[#C49A3F] flex items-center gap-1 mb-0.5">
                      <Award className="w-4 h-4" />
                      الراعي الرسمي لمجتمع القهوة العراقي
                    </p>
                  )}
                  <h2 className="font-heading text-xl font-bold text-[#2A1A14]">{selectedRoastery.name}</h2>
                  <p className="text-xs text-[#7A675C] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {selectedRoastery.address}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  togglePassportStamp('roastery', selectedRoastery.id, selectedRoastery.name, selectedRoastery.city)
                }
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border flex items-center gap-1.5 shrink-0 ${
                  hasStamp
                    ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                    : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                <Stamp className="w-4 h-4" />
                <span>{hasStamp ? 'مختوم بجوازك' : 'ختم الزيارة'}</span>
              </button>
            </div>

            <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedRoastery.about}</p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#7A675C] pt-1 border-t border-[#E6D8C6]">
              <span className="inline-flex items-center gap-1" dir="ltr">
                <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                {selectedRoastery.phone}
              </span>
              <span className="inline-flex items-center gap-1" dir="ltr">
                <Instagram className="w-3.5 h-3.5 text-[#8E1B1B]" />
                {selectedRoastery.instagram}
              </span>
            </div>
          </div>
        </article>

        <section className="space-y-3">
          <h3 className="font-heading text-base font-bold text-[#2A1A14]">
            محاصيل {selectedRoastery.name} ({roasteryCrops.length})
          </h3>

          {roasteryCrops.length === 0 ? (
            <EmptyState title="لا توجد محاصيل مضافة بعد" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {roasteryCrops.map((crop) => {
                const metaLine = [crop.origin, crop.process, crop.roastLevel, crop.suitableFor]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <button
                    key={crop.id}
                    type="button"
                    onClick={() => setSelectedCropId(crop.id)}
                    className="text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden hover:border-[#C49A3F] transition-colors flex flex-col"
                  >
                    {crop.photo && (
                      <AppImage src={crop.photo} alt={crop.name} className="w-full h-36 object-cover" />
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-heading text-base font-bold text-[#2A1A14]">{crop.name}</h4>
                          {crop.priceIQD !== undefined && (
                            <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">
                              {formatIQD(crop.priceIQD)}
                            </span>
                          )}
                        </div>
                        {metaLine && <p className="text-xs text-[#7A675C] mt-0.5">{metaLine}</p>}
                        {crop.tastingNotes && crop.tastingNotes.length > 0 && (
                          <p className="text-xs text-[#2A1A14]/85 mt-1.5 line-clamp-1">
                            {crop.tastingNotes.join(' · ')}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-2 border-t border-[#E6D8C6]/60">
                        <span className={crop.available ? 'text-[#8E1B1B] font-semibold' : 'text-[#7A675C]'}>
                          {crop.available ? 'متوفر' : 'نفد'}
                        </span>
                        {crop.weightGrams !== undefined && (
                          <span className="text-[#7A675C] tabular-nums">{crop.weightGrams}g</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ROASTERIES LIST VIEW
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-bold text-[#2A1A14]">دليل المحامص العراقية</h2>
          <p className="text-xs text-[#7A675C]">تصفح المحاصيل الطازجة وإعدادات طحن المجتمع لكل محصول</p>
        </div>
        <button
          type="button"
          onClick={() => setShowApplyForm((v) => !v)}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>سجّل محمصتك</span>
        </button>
      </div>

      {showApplyForm && (
        <form onSubmit={handleApplyRoastery} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">طلب إدراج محمصة عراقية (اشتراك مدفوع)</h3>
          <p className="text-xs text-[#7A675C]">
            تُدرج المحامص الشريكة بعد مراجعة الإدارة وتفعيل الاشتراك الشهري.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="r-name" className="block text-xs font-medium mb-1">اسم المحمصة *</label>
              <input
                id="r-name"
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="r-city" className="block text-xs font-medium mb-1">المحافظة</label>
              <select
                id="r-city"
                value={rCity}
                onChange={(e) => setRCity(e.target.value as IraqiGovernorate)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="r-phone" className="block text-xs font-medium mb-1">رقم التواصل (07XXXXXXXXX) *</label>
              <input
                id="r-phone"
                dir="ltr"
                value={rPhone}
                onChange={(e) => setRPhone(e.target.value)}
                placeholder="07701234567"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
              <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
            </div>
            <div>
              <label htmlFor="r-insta" className="block text-xs font-medium mb-1">حساب إنستغرام</label>
              <input
                id="r-insta"
                dir="ltr"
                value={rInsta}
                onChange={(e) => setRInsta(e.target.value)}
                placeholder="@your.roastery"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
              />
            </div>
          </div>
          <div>
            <label htmlFor="r-addr" className="block text-xs font-medium mb-1">العنوان</label>
            <input
              id="r-addr"
              value={rAddress}
              onChange={(e) => setRAddress(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="r-about" className="block text-xs font-medium mb-1">نبذة عن المحمصة *</label>
            <textarea
              id="r-about"
              rows={2}
              value={rAbout}
              onChange={(e) => setRAbout(e.target.value)}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>
          {rError && <p className="text-xs text-[#8E1B1B]">{rError}</p>}
          <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            إرسال الطلب للإدارة
          </button>
        </form>
      )}

      <div className="space-y-3">
        {approvedRoasteries.map((r) => {
          const count = crops.filter((c) => c.roasteryId === r.id).length;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoasteryId(r.id)}
              className={`w-full text-start bg-[#FFFDF9] rounded-2xl overflow-hidden border transition-colors ${
                r.isOfficialSponsor ? 'border-[#C49A3F] shadow-xs' : 'border-[#E6D8C6] hover:border-[#C49A3F]'
              }`}
            >
              {r.coverImage && (
                <AppImage src={r.coverImage} alt={r.name} className="w-full h-40 object-cover" />
              )}
              <div className="p-4 space-y-1.5">
                {r.isOfficialSponsor && (
                  <div className="text-xs font-bold text-[#C49A3F] flex items-center gap-1">
                    <Award className="w-4 h-4" />
                    الراعي الرسمي
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {r.logoImage && (
                      <AppImage
                        src={r.logoImage}
                        alt={`شعار ${r.name}`}
                        className="w-9 h-9 rounded-lg object-cover border border-[#E6D8C6] shrink-0"
                      />
                    )}
                    <h3 className="font-heading text-lg font-bold text-[#2A1A14] truncate">{r.name}</h3>
                  </div>
                  <span className="text-xs font-semibold text-[#8E1B1B] flex items-center gap-1 shrink-0">
                    <Coffee className="w-3.5 h-3.5" />
                    {count} محاصيل
                  </span>
                </div>
                <p className="text-xs text-[#7A675C]">
                  {r.city} · {r.address}
                </p>
                <p className="text-xs text-[#2A1A14]/85 line-clamp-2 leading-relaxed">{r.about}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
