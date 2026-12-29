import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Clock,
  Gift,
  ImagePlus,
  MapPin,
  NotebookPen,
  Phone,
  Plus,
  Stamp,
  Star,
  Store,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, BREW_METHODS, IRAQI_GOVERNORATES, IRAQ_TILE_MAP } from '../../lib/constants';
import {
  computeCafeTriedMembersCount,
  computeCafeWeightedScore,
  validateIraqiPhone,
} from '../../lib/coffeeLogic';
import { compressImageFile } from '../../lib/imageUpload';
import { BrewMethod, IraqiGovernorate } from '../../types';
import { AppImage } from '../ui/AppImage';
import {
  GOVERNORATE_CENTERS,
  MapLocationPicker,
  RegisteredMapPlace,
  RegisteredPlacesMap,
} from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';

export const CafesScreen: React.FC<{ initialCafeId?: string }> = ({ initialCafeId }) => {
  const {
    cafes,
    jobs,
    members,
    journalEntries,
    passportStamps,
    currentMember,
    roleMode,
    applyCafe,
    addCafeOffer,
    deleteCafeOffer,
    addCafeRating,
    addJournalEntry,
    addJob,
    togglePassportStamp,
    setAuthModalOpen,
    navigate,
  } = useApp();

  const [selectedGov, setSelectedGov] = useState<IraqiGovernorate | 'الكل'>('الكل');
  const [selectedCafeId, setSelectedCafeId] = useState<string | null>(initialCafeId || null);

  useEffect(() => {
    setSelectedCafeId(initialCafeId || null);
  }, [initialCafeId]);

  // Register Cafe form state
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regGov, setRegGov] = useState<IraqiGovernorate>(currentMember?.governorate || 'بغداد');
  const [regNeighborhood, setRegNeighborhood] = useState('');
  const [regSpecialty, setRegSpecialty] = useState('');
  const [regAbout, setRegAbout] = useState('');
  const [regOwnerPhone, setRegOwnerPhone] = useState(currentMember?.phone || '');
  const [regInstagram, setRegInstagram] = useState('');
  const [regPhoto, setRegPhoto] = useState<string>(ASSETS.iraqiCafe);
  const [regCoords, setRegCoords] = useState<{ lat: number; lng: number }>(
    GOVERNORATE_CENTERS[currentMember?.governorate || 'بغداد']
  );
  const [regErr, setRegErr] = useState('');

  // Rating form
  const [coffeeScore, setCoffeeScore] = useState(5);
  const [serviceScore, setServiceScore] = useState(5);
  const [placeScore, setPlaceScore] = useState(5);
  const [ratingNote, setRatingNote] = useState('');

  // Cafe journal form
  const [jCoffee, setJCoffee] = useState('');
  const [jMethod, setJMethod] = useState<BrewMethod>('V60');
  const [jNotes, setJNotes] = useState('');

  // Owner Offer Form
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDiscount, setOfferDiscount] = useState('خصم 15%');
  const [offerDetails, setOfferDetails] = useState('');
  const [offerValidUntil, setOfferValidUntil] = useState('');
  const [offerCardOnly, setOfferCardOnly] = useState(true);

  // Owner Job Form
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobType, setJobType] = useState<'opening' | 'shift'>('opening');
  const [jobTitle, setJobTitle] = useState('');
  const [jobSalary, setJobSalary] = useState('');
  const [jobContact, setJobContact] = useState('');
  const [jobDesc, setJobDesc] = useState('');

  // Approved cafes only for public directory and map
  const approvedCafes = useMemo(
    () => cafes.filter((c) => !c.status || c.status === 'approved'),
    [cafes]
  );

  // Pending cafes submitted by the current member
  const myPendingCafes = useMemo(
    () =>
      currentMember
        ? cafes.filter((c) => c.status === 'pending' && c.ownerMemberId === currentMember.id)
        : [],
    [cafes, currentMember]
  );

  const rankedCafes = useMemo(() => {
    const filtered = approvedCafes.filter((c) => selectedGov === 'الكل' || c.governorate === selectedGov);
    return filtered
      .map((c) => ({
        cafe: c,
        stats: computeCafeWeightedScore(c.ratings),
        tried: computeCafeTriedMembersCount(c, passportStamps, journalEntries),
      }))
      .sort((a, b) => b.stats.weightedScore - a.stats.weightedScore);
  }, [approvedCafes, selectedGov, passportStamps, journalEntries]);

  const mapPlaces: RegisteredMapPlace[] = useMemo(() => {
    const list =
      selectedGov === 'الكل'
        ? approvedCafes
        : approvedCafes.filter((c) => c.governorate === selectedGov);
    return list.map((c) => {
      const stats = computeCafeWeightedScore(c.ratings);
      const tried = computeCafeTriedMembersCount(c, passportStamps, journalEntries);
      const offersCount = (c.offers || []).length;
      return {
        id: c.id,
        name: c.name,
        subtitle: `${c.governorate} · ${c.neighborhood}`,
        governorate: c.governorate,
        lat: c.lat,
        lng: c.lng,
        rating: stats.weightedScore,
        badgeText: offersCount > 0 ? `${offersCount} عرض للأعضاء` : undefined,
        secondaryMeta: `${tried.uniqueMembersCount} عضو جرّب الكافيه`,
      };
    });
  }, [approvedCafes, selectedGov, passportStamps, journalEntries]);

  const selectedCafe = useMemo(
    () => cafes.find((c) => c.id === selectedCafeId),
    [cafes, selectedCafeId]
  );

  const handleCafePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, { maxWidth: 960, quality: 0.74 });
    setRegPhoto(compressed);
  };

  // ================= CAFE DETAIL PAGE =================
  if (selectedCafe) {
    const stats = computeCafeWeightedScore(selectedCafe.ratings);
    const triedStats = computeCafeTriedMembersCount(selectedCafe, passportStamps, journalEntries);
    const cafeJournal = journalEntries.filter((e) => e.cafeId === selectedCafe.id);
    const cafeOffers = selectedCafe.offers || [];
    const cafeJobs = jobs.filter(
      (j) =>
        j.cafeId === selectedCafe.id ||
        j.placeName.trim().toLowerCase().includes(selectedCafe.name.trim().toLowerCase())
    );
    const hasStamp = currentMember
      ? passportStamps.some(
          (s) => s.ownerId === currentMember.id && s.targetType === 'cafe' && s.targetId === selectedCafe.id
        )
      : false;
    const isCafeOwnerOrAdmin =
      roleMode === 'admin' || (Boolean(currentMember) && selectedCafe.ownerMemberId === currentMember?.id);

    const focusedMapPlace: RegisteredMapPlace = {
      id: selectedCafe.id,
      name: selectedCafe.name,
      subtitle: `${selectedCafe.governorate} – ${selectedCafe.neighborhood}`,
      governorate: selectedCafe.governorate,
      lat: selectedCafe.lat,
      lng: selectedCafe.lng,
      rating: stats.weightedScore,
      badgeText: cafeOffers.length > 0 ? `${cafeOffers.length} عرض للأعضاء` : undefined,
      secondaryMeta: `${triedStats.uniqueMembersCount} عضو جرّب الكافيه`,
    };

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedCafeId(null)}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold hover:border-[#C49A3F]"
        >
          العودة لدليل الكافيهات
        </button>

        {/* Hero Cafe Profile Card */}
        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          <AppImage src={selectedCafe.photo} alt={selectedCafe.name} className="w-full h-48 object-cover" />
          <div className="p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="font-heading text-xl font-bold text-[#2A1A14]">{selectedCafe.name}</h2>
                  {selectedCafe.status !== 'pending' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      معتمد
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#7A675C] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {selectedCafe.governorate} – {selectedCafe.neighborhood}
                </p>
              </div>
              <div className="text-end shrink-0">
                <div className="font-heading text-lg font-bold text-[#8E1B1B] flex items-center justify-end gap-1 tabular-nums">
                  <Star className="w-4 h-4 fill-[#C49A3F] text-[#C49A3F]" />
                  {stats.weightedScore || 'جديد'}
                </div>
                <span className="text-[11px] text-[#7A675C] tabular-nums">{stats.count} تقييم</span>
              </div>
            </div>

            <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedCafe.about}</p>

            {/* Live Member Engagement Strip (How many members tried this cafe) */}
            <div
              data-testid="cafe-tried-stats"
              className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-center"
            >
              <div>
                <div className="font-heading text-lg font-bold text-[#8E1B1B] tabular-nums">
                  {triedStats.uniqueMembersCount}
                </div>
                <div className="text-[11px] text-[#7A675C]">عضو جرّب الكافيه</div>
              </div>
              <div>
                <div className="font-heading text-lg font-bold text-[#2A1A14] tabular-nums">
                  {cafeOffers.length}
                </div>
                <div className="text-[11px] text-[#7A675C]">عروض للأعضاء</div>
              </div>
              <div>
                <div className="font-heading text-lg font-bold text-[#2A1A14] tabular-nums">
                  {cafeJobs.length}
                </div>
                <div className="text-[11px] text-[#7A675C]">فرص عمل مفتوحة</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D8C6]">
              <span className="text-xs text-[#7A675C]">التخصص: {selectedCafe.specialty}</span>
              <button
                type="button"
                onClick={() =>
                  togglePassportStamp('cafe', selectedCafe.id, selectedCafe.name, selectedCafe.governorate)
                }
                className={`min-h-[44px] px-4 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                  hasStamp
                    ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                    : 'bg-[#8E1B1B] text-white border-[#8E1B1B] hover:bg-[#6F1414]'
                }`}
              >
                <Stamp className="w-4 h-4" />
                <span>{hasStamp ? 'جرّبته ومختوم في الجواز ✓' : 'جرّبت الكافيه (ختم الزيارة)'}</span>
              </button>
            </div>
          </div>
        </article>

        {/* VERIFIED CAFE OWNER DASHBOARD (Publish Offers, Jobs & View Member Try Stats) */}
        {isCafeOwnerOrAdmin && (
          <section
            data-testid="cafe-owner-panel"
            className="bg-gradient-to-br from-[#FFFDF9] to-[#FDF6E7] border-2 border-[#C49A3F] rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-[#C49A3F]" />
                  <span>لوحة صاحب الكافيه الموثّق</span>
                </h3>
                <p className="text-xs text-[#7A675C]">
                  تفاعل مع زبائنك: انشر عروض حصرية لأعضاء المجتمع، أعلن عن فرص عمل، وتابع كم عضو جرّب كافيهك
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-white/80 rounded-xl p-2.5 border border-[#E6D8C6] text-xs tabular-nums">
              <div>
                <span className="block font-bold text-[#8E1B1B] text-base">{triedStats.uniqueMembersCount}</span>
                <span className="text-[11px] text-[#7A675C]">إجمالي الأعضاء</span>
              </div>
              <div>
                <span className="block font-bold text-[#2A1A14] text-base">{triedStats.stampsCount}</span>
                <span className="text-[11px] text-[#7A675C]">ختم زيارة</span>
              </div>
              <div>
                <span className="block font-bold text-[#2A1A14] text-base">{triedStats.journalCount}</span>
                <span className="text-[11px] text-[#7A675C]">تدوينة تذوق</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowOfferForm((v) => !v);
                  setShowJobForm(false);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#6F1414]"
              >
                <Gift className="w-4 h-4" />
                <span>+ نشر عرض جديد للأعضاء</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowJobForm((v) => !v);
                  setShowOfferForm(false);
                  if (!jobContact) setJobContact(selectedCafe.ownerPhone || currentMember?.phone || '');
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#2A1A14] text-[#FFFDF9] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#3f2920]"
              >
                <Briefcase className="w-4 h-4 text-[#C49A3F]" />
                <span>+ نشر فرصة عمل من الكافيه</span>
              </button>
            </div>

            {/* Publish Member Offer Form */}
            {showOfferForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!offerTitle.trim() || !offerDetails.trim()) return;
                  addCafeOffer(selectedCafe.id, {
                    title: offerTitle.trim(),
                    discountLabel: offerDiscount.trim() || 'عرض للأعضاء',
                    details: offerDetails.trim(),
                    validUntil: offerValidUntil || undefined,
                    memberCardRequired: offerCardOnly,
                  });
                  setOfferTitle('');
                  setOfferDetails('');
                  setOfferValidUntil('');
                  setShowOfferForm(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-[#8E1B1B]">تفاصيل العرض للأعضاء</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    aria-label="عنوان العرض"
                    value={offerTitle}
                    onChange={(e) => setOfferTitle(e.target.value)}
                    placeholder="عنوان العرض (مثال: خصم 20% على التقطير) *"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                  <input
                    aria-label="شارة الخصم"
                    value={offerDiscount}
                    onChange={(e) => setOfferDiscount(e.target.value)}
                    placeholder="الشارة (مثال: خصم 20% أو هدية)"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                </div>
                <textarea
                  aria-label="شرح العرض"
                  rows={2}
                  value={offerDetails}
                  onChange={(e) => setOfferDetails(e.target.value)}
                  placeholder="تفاصيل الاستفادة من العرض والشروط *"
                  className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#2A1A14]">
                    <input
                      type="checkbox"
                      checked={offerCardOnly}
                      onChange={(e) => setOfferCardOnly(e.target.checked)}
                      className="accent-[#8E1B1B]"
                    />
                    <span>يتطلب إبراز بطاقة العضوية (IQC)</span>
                  </label>
                  <input
                    type="date"
                    aria-label="تاريخ انتهاء العرض"
                    value={offerValidUntil}
                    onChange={(e) => setOfferValidUntil(e.target.value)}
                    className="min-h-[40px] rounded-lg border border-[#E6D8C6] px-2 text-xs tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                >
                  نشر العرض الآن في صفحة الكافيه
                </button>
              </form>
            )}

            {/* Publish Job Opportunity from Cafe Form */}
            {showJobForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!currentMember || !jobTitle.trim() || !jobDesc.trim()) return;
                  addJob({
                    authorId: currentMember.id,
                    cafeId: selectedCafe.id,
                    type: jobType,
                    title: jobTitle.trim(),
                    placeName: selectedCafe.name,
                    governorate: selectedCafe.governorate,
                    salaryText: jobSalary.trim() || 'يحدد عند المقابلة',
                    description: jobDesc.trim(),
                    contact: jobContact.trim() || selectedCafe.ownerPhone || currentMember.phone,
                  });
                  setJobTitle('');
                  setJobSalary('');
                  setJobDesc('');
                  setShowJobForm(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-[#2A1A14]">
                  نشر فرصة عمل باسم {selectedCafe.name} (تظهر في صفحة الكافيه وقسم الوظائف)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setJobType('opening')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                      jobType === 'opening'
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    وظيفة دائمة
                  </button>
                  <button
                    type="button"
                    onClick={() => setJobType('shift')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                      jobType === 'shift'
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    شفت مؤقت / فعالية
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    aria-label="المسمى الوظيفي"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="مثال: مطلوب باريستا شفت مسائي *"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                  <input
                    aria-label="الراتب أو الأجر"
                    value={jobSalary}
                    onChange={(e) => setJobSalary(e.target.value)}
                    placeholder="الراتب (مثال: 750,000 د.ع شهرياً)"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                </div>
                <input
                  aria-label="رقم التواصل للتقديم"
                  dir="ltr"
                  value={jobContact}
                  onChange={(e) => setJobContact(e.target.value)}
                  placeholder="رقم التقديم 0770XXXXXXX"
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs text-left tabular-nums"
                />
                <textarea
                  aria-label="وصف الوظيفة"
                  rows={2}
                  value={jobDesc}
                  onChange={(e) => setJobDesc(e.target.value)}
                  placeholder="تفاصيل ساعات العمل والخبرة المطلوبة *"
                  className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-bold"
                >
                  نشر فرصة العمل الآن
                </button>
              </form>
            )}
          </section>
        )}

        {/* MEMBER OFFERS SECTION */}
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#C49A3F]" />
              <span>عروض {selectedCafe.name} لأعضاء المجتمع ({cafeOffers.length})</span>
            </h3>
          </div>
          {cafeOffers.length === 0 ? (
            <p className="text-xs text-[#7A675C]">لا توجد عروض نشطة حالياً من هذا الكافيه.</p>
          ) : (
            <div className="space-y-2.5">
              {cafeOffers.map((offer) => (
                <div
                  key={offer.id}
                  data-testid={`cafe-offer-${offer.id}`}
                  className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/70 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {offer.discountLabel && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#8E1B1B] text-white text-[11px] font-bold">
                          {offer.discountLabel}
                        </span>
                      )}
                      <h4 className="font-heading text-sm font-bold text-[#2A1A14]">{offer.title}</h4>
                    </div>
                    {isCafeOwnerOrAdmin && (
                      <button
                        type="button"
                        onClick={() => deleteCafeOffer(selectedCafe.id, offer.id)}
                        aria-label={`حذف العرض ${offer.title}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#2A1A14]/90 leading-relaxed">{offer.details}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7A675C] pt-1">
                    {offer.memberCardRequired && (
                      <span className="inline-flex items-center gap-1 text-[#8E1B1B] font-semibold">
                        <Tag className="w-3 h-3" />
                        لحاملي بطاقة العضوية الرقمية IQC
                      </span>
                    )}
                    {offer.validUntil && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        ساري حتى {offer.validUntil}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* CAFE JOB POSTINGS SECTION */}
        {cafeJobs.length > 0 && (
          <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[#8E1B1B]" />
                <span>فرص العمل في {selectedCafe.name} ({cafeJobs.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate({ name: 'jobs', subTab: 'openings' })}
                className="text-xs font-semibold text-[#8E1B1B] hover:underline"
              >
                كل الوظائف
              </button>
            </div>
            <div className="space-y-2">
              {cafeJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#8E1B1B] text-white">
                        {job.type === 'shift' ? 'شفت مؤقت' : 'وظيفة'}
                      </span>
                      <h4 className="font-heading text-sm font-bold text-[#2A1A14] mt-1">{job.title}</h4>
                    </div>
                    <span className="text-xs font-bold text-[#8E1B1B] shrink-0">{job.salaryText}</span>
                  </div>
                  <p className="text-xs text-[#2A1A14]/85">{job.description}</p>
                  <div className="text-xs text-[#7A675C] flex items-center gap-1.5" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                    <span>{job.contact}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* REGISTERED CAFE LOCATION ON GOOGLE MAPS */}
        <RegisteredPlacesMap
          entityType="cafe"
          title={`موقع ${selectedCafe.name} المسجّل`}
          subtitle="الموقع الدقيق المعتمد من إدارة المجتمع — اضغط للذهاب المباشر عبر خرائط Google"
          governorate={selectedCafe.governorate}
          places={[focusedMapPlace]}
          focusedPlaceId={selectedCafe.id}
        />

        {/* Rate Cafe Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!currentMember) {
              setAuthModalOpen(true);
              return;
            }
            addCafeRating(selectedCafe.id, {
              memberId: currentMember.id,
              coffee: coffeeScore,
              service: serviceScore,
              place: placeScore,
              note: ratingNote.trim() || undefined,
            });
            setRatingNote('');
          }}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
        >
          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">قيّم هذا الكافيه (يدخل في ترتيب Top 10)</h3>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              { label: 'القهوة', val: coffeeScore, set: setCoffeeScore },
              { label: 'الخدمة', val: serviceScore, set: setServiceScore },
              { label: 'المكان', val: placeScore, set: setPlaceScore },
            ].map((axis) => (
              <div key={axis.label} className="p-2.5 rounded-xl bg-[#F6EDE0]">
                <label className="block text-xs text-[#7A675C] mb-1">
                  {axis.label}: <strong className="text-[#8E1B1B]">{axis.val}/5</strong>
                </label>
                <input
                  type="range"
                  min="1"
                  max="5"
                  step="0.5"
                  value={axis.val}
                  onChange={(e) => axis.set(Number(e.target.value))}
                  className="w-full accent-[#8E1B1B]"
                />
              </div>
            ))}
          </div>
          <input
            aria-label="ملاحظة التقييم"
            value={ratingNote}
            onChange={(e) => setRatingNote(e.target.value)}
            placeholder="ملاحظة سريعة عن زيارتك (اختياري)..."
            className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
          <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            إرسال التقييم (+10 نقاط)
          </button>
        </form>

        {/* Members Tasting Journal inside Cafe */}
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
            <NotebookPen className="w-4 h-4 text-[#8E1B1B]" />
            دفتر تذوق الأعضاء في {selectedCafe.name}
          </h3>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!currentMember) {
                setAuthModalOpen(true);
                return;
              }
              if (!jCoffee.trim()) return;
              addJournalEntry({
                memberId: currentMember.id,
                cafeId: selectedCafe.id,
                cafeName: selectedCafe.name,
                coffeeName: jCoffee.trim(),
                roasterName: selectedCafe.name,
                method: jMethod,
                acidity: 4,
                sweetness: 4,
                body: 4,
                overall: 5,
                notes: jNotes.trim(),
              });
              setJCoffee('');
              setJNotes('');
            }}
            className="space-y-2 pb-3 border-b border-[#E6D8C6]"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                aria-label="اسم الكوب أو المحصول"
                value={jCoffee}
                onChange={(e) => setJCoffee(e.target.value)}
                placeholder="شنو شربت اليوم؟ (مثال: فلات وايت)"
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <select
                aria-label="طريقة التحضير"
                value={jMethod}
                onChange={(e) => setJMethod(e.target.value as BrewMethod)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
              >
                {BREW_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                aria-label="ملاحظات التذوق"
                value={jNotes}
                onChange={(e) => setJNotes(e.target.value)}
                placeholder="إيحاءات الطعم والقوام..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold">
                تدوين
              </button>
            </div>
          </form>

          {cafeJournal.length === 0 ? (
            <p className="text-xs text-[#7A675C]">لا توجد تدوينات تذوق لهذا الكافيه بعد.</p>
          ) : (
            <div className="space-y-2.5">
              {cafeJournal.map((entry) => {
                const m = members.find((x) => x.id === entry.memberId);
                return (
                  <div key={entry.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-[#2A1A14]">
                        {entry.coffeeName} ({entry.method})
                      </span>
                      <span className="text-[#7A675C]">{m?.fullName || 'عضو'}</span>
                    </div>
                    {entry.notes && <p className="text-[#2A1A14]/85">{entry.notes}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ================= CAFES DIRECTORY + REGISTERED APP CAFES MAP =================
  return (
    <div className="space-y-4">
      {/* Top Action Banner: Register Your Cafe */}
      <div className="bg-gradient-to-br from-[#8E1B1B] to-[#6F1414] text-[#FFFDF9] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-heading text-base font-bold flex items-center gap-1.5">
            <Store className="w-5 h-5 text-[#E8CFA0]" />
            <span>هل أنت صاحب كافيه مختص في العراق؟</span>
          </h2>
          <p className="text-xs text-[#F6EDE0]/90">
            سجّل كافيهك ليظهر على خريطة التطبيق، وبعد التحقق من الملكية انشر عروضك للأعضاء وفرص العمل وتابع الزوار.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!currentMember) {
              setAuthModalOpen(true);
              return;
            }
            setShowRegisterForm((v) => !v);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#b58b32] inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showRegisterForm ? 'إغلاق الاستمارة' : 'سجّل كافيهك معنا'}</span>
        </button>
      </div>

      {/* Pending Cafes Notice for Current Member */}
      {myPendingCafes.length > 0 && (
        <div className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-3.5 space-y-1.5">
          <div className="text-xs font-bold text-[#8E1B1B]">طلباتك قيد المراجعة والتحقق ({myPendingCafes.length}):</div>
          {myPendingCafes.map((pc) => (
            <div key={pc.id} className="text-xs text-[#2A1A14] flex items-center justify-between gap-2">
              <span>
                <strong>{pc.name}</strong> ({pc.governorate} · {pc.neighborhood})
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#C49A3F]/25 text-[#6F4F0F] font-semibold shrink-0">
                بانتظار التواصل والقبول
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Cafe Owner Registration Form */}
      {showRegisterForm && currentMember && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!regName.trim() || !regNeighborhood.trim() || !regAbout.trim()) {
              setRegErr('يرجى إدخال اسم الكافيه، المنطقة، ونبذة قصيرة.');
              return;
            }
            const phoneCheck = validateIraqiPhone(regOwnerPhone);
            if (!phoneCheck.valid) {
              setRegErr(phoneCheck.error || 'يرجى إدخال رقم هاتف عراقي صحيح للتواصل والتحقق من الملكية.');
              return;
            }
            applyCafe({
              name: regName.trim(),
              governorate: regGov,
              neighborhood: regNeighborhood.trim(),
              specialty: regSpecialty.trim() || 'قهوة مختصة وتقطير',
              about: regAbout.trim(),
              photo: regPhoto || ASSETS.iraqiCafe,
              ownerMemberId: currentMember.id,
              ownerPhone: phoneCheck.normalized,
              instagram: regInstagram.trim() || undefined,
              lat: regCoords.lat,
              lng: regCoords.lng,
            });
            setRegName('');
            setRegNeighborhood('');
            setRegSpecialty('');
            setRegAbout('');
            setRegInstagram('');
            setRegErr('');
            setShowRegisterForm(false);
          }}
          className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3.5"
        >
          <div>
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">تقديم طلب تسجيل كافيه جديد</h3>
            <p className="text-xs text-[#7A675C]">
              سنتواصل وياك على رقمك الخاص للتأكد من أنك صاحب الكافيه ثم نفعّل صفحتك بالكامل.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-cafe-name" className="block text-xs font-medium mb-1">
                اسم الكافيه *
              </label>
              <input
                id="reg-cafe-name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="مثال: كافيه دجلة المختص"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-gov" className="block text-xs font-medium mb-1">
                المحافظة *
              </label>
              <select
                id="reg-cafe-gov"
                value={regGov}
                onChange={(e) => {
                  const nextGov = e.target.value as IraqiGovernorate;
                  setRegGov(nextGov);
                  setRegCoords(GOVERNORATE_CENTERS[nextGov]);
                }}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reg-cafe-area" className="block text-xs font-medium mb-1">
                المنطقة والشارع *
              </label>
              <input
                id="reg-cafe-area"
                value={regNeighborhood}
                onChange={(e) => setRegNeighborhood(e.target.value)}
                placeholder="مثال: المنصور – شارع الأميرات"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-phone" className="block text-xs font-medium mb-1">
                رقم هاتف صاحب الكافيه للتحقق (سري للإدارة) *
              </label>
              <input
                id="reg-cafe-phone"
                dir="ltr"
                value={regOwnerPhone}
                onChange={(e) => setRegOwnerPhone(e.target.value)}
                placeholder="0770XXXXXXX"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-spec" className="block text-xs font-medium mb-1">
                التخصص
              </label>
              <input
                id="reg-cafe-spec"
                value={regSpecialty}
                onChange={(e) => setRegSpecialty(e.target.value)}
                placeholder="V60، إسبريسو، محاصيل مختصة"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-ig" className="block text-xs font-medium mb-1">
                حساب الإنستغرام (اختياري)
              </label>
              <input
                id="reg-cafe-ig"
                dir="ltr"
                value={regInstagram}
                onChange={(e) => setRegInstagram(e.target.value)}
                placeholder="@your.cafe"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-cafe-about" className="block text-xs font-medium mb-1">
              نبذة عن الكافيه *
            </label>
            <textarea
              id="reg-cafe-about"
              rows={2}
              value={regAbout}
              onChange={(e) => setRegAbout(e.target.value)}
              placeholder="اكتب نبذة مختصرة عن الكافيه وأجوائه والمحاصيل التي يقدمها..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-3">
            <img
              src={regPhoto}
              alt="معاينة صورة الكافيه"
              loading="lazy"
              decoding="async"
              className="w-16 h-16 rounded-xl object-cover border border-[#E6D8C6]"
            />
            <label className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/70 text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
              <ImagePlus className="w-4 h-4" />
              <span>رفع صورة للكافيه</span>
              <input type="file" accept="image/*" onChange={handleCafePhotoUpload} className="hidden" />
            </label>
          </div>

          {/* Interactive Google Map Location Pin Picker */}
          <MapLocationPicker
            governorate={regGov}
            value={regCoords}
            onChange={setRegCoords}
            label="حدد موقع الكافيه على خريطة Google (اضغط لوضع الدبوس)"
          />

          {regErr && (
            <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
              {regErr}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414]"
          >
            إرسال طلب تسجيل الكافيه للتحقق
          </button>
        </form>
      )}

      {/* GOOGLE MAP SHOWING ONLY REGISTERED APP CAFES */}
      <RegisteredPlacesMap
        entityType="cafe"
        title="خريطة الكافيهات المسجلة في التطبيق فقط"
        subtitle="اضغط على أي دبوس لعرض عروض الكافيه، عدد الأعضاء الذين جرّبوه، أو الذهاب إليه مباشرة"
        governorate={selectedGov}
        places={mapPlaces}
        onOpenPlace={(id) => setSelectedCafeId(id)}
      />

      {/* 19-Governorate Filter Tile Map */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">تصفية حسب المحافظة (19 محافظة)</h2>
            <p className="text-xs text-[#7A675C]">اضغط على أي محافظة لعرض الكافيهات المسجلة والمعتمدة فيها فقط</p>
          </div>
          {selectedGov !== 'الكل' && (
            <button
              type="button"
              onClick={() => setSelectedGov('الكل')}
              className="text-xs font-semibold text-[#8E1B1B] hover:underline"
            >
              عرض كل العراق
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1.5 bg-[#F6EDE0]/70 p-2.5 rounded-xl border border-[#E6D8C6]">
          {Array.from({ length: 6 }, (_, rIdx) =>
            Array.from({ length: 5 }, (_, cIdx) => {
              const tile = IRAQ_TILE_MAP.find((t) => t.row === rIdx + 1 && t.col === cIdx + 1);
              if (!tile) return <div key={`${rIdx}-${cIdx}`} className="h-11" aria-hidden="true" />;
              const count = approvedCafes.filter((c) => c.governorate === tile.gov).length;
              const active = selectedGov === tile.gov;
              return (
                <button
                  key={tile.gov}
                  type="button"
                  onClick={() => setSelectedGov(active ? 'الكل' : tile.gov)}
                  className={`h-11 rounded-lg px-1 flex flex-col items-center justify-center text-center border transition-colors ${
                    active
                      ? 'bg-[#8E1B1B] text-white border-[#6F1414]'
                      : count > 0
                      ? 'bg-[#FFFDF9] text-[#2A1A14] border-[#C49A3F]/60 hover:bg-[#FDF6E7]'
                      : 'bg-[#FFFDF9]/60 text-[#7A675C] border-[#E6D8C6]'
                  }`}
                >
                  <span className="text-[10px] font-bold leading-tight truncate max-w-full">{tile.gov}</span>
                  <span className={`text-[9px] tabular-nums ${active ? 'text-[#E8CFA0]' : 'text-[#8E1B1B]'}`}>
                    {count}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Registered Cafes Ranked List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
            <Award className="w-5 h-5 text-[#C49A3F]" />
            {selectedGov === 'الكل'
              ? `الكافيهات المسجلة والمعتمدة (${rankedCafes.length})`
              : `كافيهات ${selectedGov} المسجلة (${rankedCafes.length})`}
          </h3>
          <span className="text-xs text-[#7A675C]">ترتيب موزون عادل</span>
        </div>

        {rankedCafes.length === 0 ? (
          <EmptyState
            title={`لا توجد كافيهات مسجلة في ${selectedGov} بعد`}
            description="هل لديك كافيه مختص في هذه المحافظة؟ سجّله الآن ليظهر لأعضاء المجتمع."
            actionLabel="سجّل كافيهك الآن"
            onAction={() => {
              if (!currentMember) {
                setAuthModalOpen(true);
                return;
              }
              if (selectedGov !== 'الكل') {
                setRegGov(selectedGov);
                setRegCoords(GOVERNORATE_CENTERS[selectedGov]);
              }
              setShowRegisterForm(true);
            }}
          />
        ) : (
          <div className="space-y-3">
            {rankedCafes.map(({ cafe, stats, tried }, idx) => {
              const offersCount = (cafe.offers || []).length;
              return (
                <button
                  key={cafe.id}
                  type="button"
                  onClick={() => setSelectedCafeId(cafe.id)}
                  className="w-full text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 hover:border-[#C49A3F] transition-colors flex items-center gap-3.5"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#8E1B1B] text-[#E8CFA0] font-heading font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                    #{idx + 1}
                  </div>
                  <AppImage src={cafe.photo} alt={cafe.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <h4 className="font-heading text-sm font-bold text-[#2A1A14] truncate">{cafe.name}</h4>
                    <p className="text-xs text-[#7A675C]">
                      {cafe.governorate} · {cafe.neighborhood}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A675C] tabular-nums">
                        <Users className="w-3 h-3 text-[#8E1B1B]" />
                        {tried.uniqueMembersCount} عضو جرّبه
                      </span>
                      {offersCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F] text-[10px] font-bold">
                          <Gift className="w-3 h-3" />
                          {offersCount} {offersCount === 1 ? 'عرض' : 'عروض'} للأعضاء
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-sm font-bold text-[#8E1B1B] flex items-center justify-end gap-0.5 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#C49A3F] text-[#C49A3F]" />
                      {stats.weightedScore || 'جديد'}
                    </div>
                    <span className="text-[10px] text-[#7A675C] tabular-nums">{stats.count} تقييم</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
