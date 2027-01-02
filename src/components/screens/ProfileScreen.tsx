import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Briefcase,
  Crown,
  Download,
  Edit3,
  FileText,
  Flag,
  Heart,
  ImagePlus,
  Lock,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EXPERT_SPECIALTIES, IRAQI_GOVERNORATES, MEMBER_CATEGORIES } from '../../lib/constants';
import { canViewMemberPhone, getLevelFromPoints, isMemberPremium } from '../../lib/coffeeLogic';
import { downloadBaristaCvPng, downloadMembershipCardPng } from '../../lib/canvasExport';
import { ExpertSpecialty, IraqiGovernorate, MemberCategory } from '../../types';
import { AppImage } from '../ui/AppImage';
import { BrandLogo } from '../ui/BrandLogo';
import { QrCodeSvg } from '../ui/QrCodeSvg';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { ProfileCafeTeamSection } from '../profile/ProfileCafeTeamSection';
import { GuestGate } from '../ui/StateViews';

export const ProfileScreen: React.FC<{ memberId?: string }> = ({ memberId }) => {
  const {
    roleMode,
    currentMember,
    members,
    savedCafes,
    expertRequests,
    updateMemberProfile,
    submitExpertRequest,
    openReportModal,
    blockUser,
    navigate,
    showToast,
  } = useApp();

  const targetMember = useMemo(() => {
    if (memberId) return members.find((m) => m.id === memberId) || null;
    return currentMember;
  }, [memberId, members, currentMember]);

  const isOwn = Boolean(currentMember && targetMember && currentMember.id === targetMember.id);

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(targetMember?.fullName || '');
  const [category, setCategory] = useState<MemberCategory>(
    targetMember?.category && MEMBER_CATEGORIES.includes(targetMember.category)
      ? targetMember.category
      : 'باريستا'
  );
  const [governorate, setGovernorate] = useState<IraqiGovernorate>(targetMember?.governorate || 'البصرة');
  const [workplace, setWorkplace] = useState(targetMember?.workplace || '');
  const [bio, setBio] = useState(targetMember?.bio || '');
  const [lookingForWork, setLookingForWork] = useState(Boolean(targetMember?.lookingForWork));
  const [gearInput, setGearInput] = useState('');
  const [gearList, setGearList] = useState<string[]>(targetMember?.gearList || []);
  const [avatarPhoto, setAvatarPhoto] = useState<string | undefined>(targetMember?.photo);
  const [portfolioPhotos, setPortfolioPhotos] = useState<string[]>(targetMember?.portfolioPhotos || []);

  // Expert request form state
  const [showExpertReqForm, setShowExpertReqForm] = useState(false);
  const [reqSpecialties, setReqSpecialties] = useState<ExpertSpecialty[]>([]);
  const [reqCertificates, setReqCertificates] = useState('');
  const [reqExperience, setReqExperience] = useState('');
  const [reqError, setReqError] = useState('');
  const [submittingExpertReq, setSubmittingExpertReq] = useState(false);

  const myLatestExpertRequest = useMemo(() => {
    if (!currentMember) return undefined;
    return expertRequests.find((r) => r.memberId === currentMember.id);
  }, [expertRequests, currentMember]);

  if (roleMode === 'guest' || !targetMember) {
    return <GuestGate sectionTitle="الملفات الشخصية وبطاقة العضوية" />;
  }

  const startEditing = () => {
    setFullName(targetMember.fullName);
    setCategory(
      MEMBER_CATEGORIES.includes(targetMember.category) ? targetMember.category : 'باريستا'
    );
    setGovernorate(targetMember.governorate);
    setWorkplace(targetMember.workplace);
    setBio(targetMember.bio);
    setLookingForWork(targetMember.lookingForWork);
    setGearList(targetMember.gearList);
    setAvatarPhoto(targetMember.photo);
    setPortfolioPhotos(targetMember.portfolioPhotos);
    setEditing(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) return;
    updateMemberProfile(targetMember.id, {
      fullName: fullName.trim(),
      category,
      governorate,
      workplace: workplace.trim(),
      bio: bio.trim(),
      photo: avatarPhoto,
      lookingForWork,
      gearList,
      portfolioPhotos,
    });
    setEditing(false);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'member',
        entityId: targetMember.id,
      });
      setAvatarPhoto(uploaded.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع الصورة الشخصية.', 'error');
    }
  };

  const handleAddPortfolioPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'member',
        entityId: targetMember.id,
      });
      setPortfolioPhotos((prev) => [...prev, uploaded.url]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع صورة المعرض.', 'error');
    }
  };

  const levelInfo = getLevelFromPoints(targetMember.points);
  const isPrem = isMemberPremium(targetMember);
  const showPhone = canViewMemberPhone(roleMode, currentMember?.id || null, targetMember.id);

  return (
    <div className="space-y-4">
      {/* Digital Membership Card */}
      <section
        aria-label="بطاقة العضوية الرقمية"
        className="rounded-2xl bg-gradient-to-br from-[#8E1B1B] via-[#7A1616] to-[#580E0E] text-[#FFFDF9] p-5 border-2 border-[#C49A3F] shadow-sm space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={48} className="shrink-0" />
            <div>
              <div className="font-heading text-sm font-bold">مجتمع القهوة العراقي</div>
              <div className="text-[11px] text-[#E8CFA0]">بطاقة العضوية الرقمية</div>
            </div>
          </div>
          <div className="text-end">
            <div className="font-mono text-base sm:text-lg font-bold text-[#C49A3F] tracking-wider tabular-nums">
              {targetMember.memberNumber}
            </div>
            <div className="text-[10px] text-[#E8CFA0]">EST. 2026</div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-3 pt-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="font-heading text-xl font-bold">{targetMember.fullName}</h2>
              {targetMember.verified && (
                <BadgeCheck className="w-5 h-5 text-[#C49A3F]" aria-label="عضو موثّق" />
              )}
              {isPrem && <Crown className="w-5 h-5 text-[#E8CFA0]" aria-label="عضوية مميزة" />}
              {targetMember.isExpert && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#C49A3F] text-[#2A1A14] text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  خبير معتمد
                </span>
              )}
            </div>
            <p className="text-xs text-[#F6EDE0]">
              {targetMember.category} · {targetMember.governorate}
            </p>
            {targetMember.isExpert &&
              targetMember.expertSpecialties &&
              targetMember.expertSpecialties.length > 0 && (
                <p className="text-[11px] text-[#E8CFA0]">
                  التخصصات: {targetMember.expertSpecialties.join(' · ')}
                </p>
              )}
            {targetMember.workplace && (
              <p className="text-xs text-[#E8CFA0]/90">{targetMember.workplace}</p>
            )}
            <p className="text-[11px] text-[#E6D8C6]/90 pt-1">
              صالحة لعروض الأعضاء في الأماكن المشاركة
            </p>
          </div>

          <QrCodeSvg
            value={`IQC:${targetMember.memberNumber}:${targetMember.id}`}
            size={84}
            label={`رمز QR للعضو ${targetMember.memberNumber}`}
          />
        </div>
      </section>

      {/* Card & CV Download Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            downloadMembershipCardPng(targetMember);
            showToast(`تم تحميل بطاقة العضوية ${targetMember.memberNumber} بصيغة PNG`);
          }}
          className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          <span>تحميل بطاقة العضوية (PNG)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            downloadBaristaCvPng(targetMember);
            showToast(`تم إنشاء وتحميل السيرة الذاتية CV بصيغة PNG`);
          }}
          className="min-h-[48px] px-4 rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#2A1A14] text-sm font-semibold hover:bg-[#FDF6E7] flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4 text-[#8E1B1B]" />
          <span>إنشاء سيرة ذاتية (PNG)</span>
        </button>
      </div>

      {/* Private "My Favorites" Shortcut (Own Profile Only) */}
      {isOwn && (
        <button
          type="button"
          data-testid="profile-favorites-btn"
          onClick={() => navigate({ name: 'favorites' })}
          className="w-full min-h-[48px] px-4 rounded-xl border border-[#8E1B1B]/30 bg-[#FFFDF9] text-[#2A1A14] text-sm font-bold hover:border-[#8E1B1B] hover:bg-[#FDF6E7] flex items-center justify-between gap-2 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Heart className="w-4 h-4 fill-[#8E1B1B] text-[#8E1B1B]" aria-hidden="true" />
            <span>مفضلتي</span>
          </span>
          <span className="px-2.5 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-xs font-bold tabular-nums">
            {savedCafes.length}
          </span>
        </button>
      )}

      {/* Cafe Bar Team Invites & Verified Workplaces */}
      <ProfileCafeTeamSection targetMember={targetMember} isOwn={isOwn} />

      {/* Edit Profile Form */}
      {editing && isOwn ? (
        <form onSubmit={handleSaveProfile} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-bold text-[#2A1A14]">تعديل الملف الشخصي</h3>
            <button type="button" onClick={() => setEditing(false)} className="text-xs text-[#7A675C]">
              إلغاء
            </button>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
            {avatarPhoto ? (
              <img
                src={avatarPhoto}
                alt="الصورة الشخصية"
                loading="lazy"
                decoding="async"
                className="w-14 h-14 rounded-2xl object-cover border border-[#C49A3F]"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#8E1B1B] text-white font-heading font-bold text-lg flex items-center justify-center border border-[#C49A3F]">
                {fullName.slice(0, 1) || 'ع'}
              </div>
            )}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-xs font-semibold text-[#2A1A14]">الصورة الشخصية</div>
              <label className="min-h-[40px] px-3 rounded-xl bg-white border border-[#E6D8C6] text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                <ImagePlus className="w-4 h-4" />
                <span>تغيير الصورة الشخصية</span>
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium mb-1">الاسم الكامل</label>
            <input
              id="prof-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-cat" className="block text-xs font-medium mb-1">الفئة</label>
              <select
                id="prof-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as MemberCategory)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {MEMBER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-gov" className="block text-xs font-medium mb-1">المحافظة</label>
              <select
                id="prof-gov"
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-work" className="block text-xs font-medium mb-1">مكان العمل (كافيه / محمصة)</label>
            <input
              id="prof-work"
              value={workplace}
              onChange={(e) => setWorkplace(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-medium mb-1">نبذة عنك</label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] cursor-pointer">
            <span className="text-sm font-semibold text-[#2A1A14]">أدور شغل (أظهر ملفي في قائمة الباحثين عن عمل)</span>
            <input
              type="checkbox"
              checked={lookingForWork}
              onChange={(e) => setLookingForWork(e.target.checked)}
              className="w-5 h-5 accent-[#8E1B1B]"
            />
          </label>

          {/* Gear List Editor */}
          <div className="space-y-2">
            <span className="block text-xs font-medium">معداتي وأدواتي</span>
            <div className="flex gap-2">
              <input
                aria-label="أضف أداة أو مكينة"
                value={gearInput}
                onChange={(e) => setGearInput(e.target.value)}
                placeholder="مثال: Comandante C40"
                className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!gearInput.trim()) return;
                  setGearList((prev) => [...prev, gearInput.trim()]);
                  setGearInput('');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                إضافة
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {gearList.map((g, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-xs bg-[#F6EDE0] px-2.5 py-1.5 rounded-lg border border-[#E6D8C6]">
                  {g}
                  <button
                    type="button"
                    aria-label={`إزالة ${g}`}
                    onClick={() => setGearList((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    <X className="w-3.5 h-3.5 text-[#8E1B1B]" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Portfolio Photos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">معرض أعمالي (صور لاتيه آرت وتحضير)</span>
              <label className="text-[#8E1B1B] font-semibold inline-flex items-center gap-1 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>إضافة صورة</span>
                <input type="file" accept="image/*" onChange={handleAddPortfolioPhoto} className="hidden" />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {portfolioPhotos.map((src, i) => (
                <div key={i} className="relative">
                  <img
                    src={src}
                    alt={`عمل ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-24 object-cover rounded-xl border border-[#E6D8C6]"
                  />
                  <button
                    type="button"
                    aria-label="حذف الصورة"
                    onClick={() => setPortfolioPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute top-1 end-1 w-6 h-6 rounded-full bg-black/70 text-white text-xs"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            حفظ التغييرات
          </button>
        </form>
      ) : (
        /* Profile Details Card */
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-[#2A1A14]">المعلومات والمهارات</h3>
            {isOwn && (
              <button
                type="button"
                onClick={startEditing}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#F6EDE0] text-[#2A1A14] text-xs font-semibold flex items-center gap-1.5"
              >
                <Edit3 className="w-4 h-4" />
                <span>تعديل ملفي</span>
              </button>
            )}
          </div>

          {/* Points & Level */}
          <div className="p-3.5 rounded-xl bg-[#F6EDE0] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span>المستوى: <strong className="text-[#8E1B1B]">{levelInfo.level}</strong></span>
              <span className="font-bold tabular-nums">{targetMember.points} نقطة</span>
            </div>
            <div className="h-2 rounded-full bg-[#E6D8C6] overflow-hidden">
              <div className="h-full bg-[#8E1B1B] rounded-full" style={{ width: `${levelInfo.progressPct}%` }} />
            </div>
          </div>

          {targetMember.bio && (
            <p className="text-sm text-[#2A1A14] leading-relaxed">{targetMember.bio}</p>
          )}

          <div className="space-y-2 text-xs text-[#7A675C]">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#8E1B1B]" />
              <span>المحافظة: <strong className="text-[#2A1A14]">{targetMember.governorate}</strong></span>
            </div>
            {targetMember.workplace && (
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#8E1B1B]" />
                <span>مكان العمل: <strong className="text-[#2A1A14]">{targetMember.workplace}</strong></span>
              </div>
            )}
            {targetMember.lookingForWork && (
              <div className="text-[#8E1B1B] font-bold">● متاح حالياً لفرص العمل («أدور شغل» مفعّل)</div>
            )}
            {isPrem && (
              <div className="text-[#C49A3F] font-bold">
                ★ عضوية مميزة سارية حتى {targetMember.premiumUntil}
              </div>
            )}
          </div>

          {/* Private Phone Visibility Block */}
          <div className="p-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/50 flex items-center justify-between gap-2 text-xs">
            {showPhone ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[#2A1A14]">
                  <Phone className="w-4 h-4 text-[#8E1B1B]" />
                  رقم الهاتف (سري لك وللإدارة فقط):
                </span>
                <strong dir="ltr" className="font-mono text-[#8E1B1B] tabular-nums">{targetMember.phone}</strong>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#7A675C]">
                <Lock className="w-4 h-4 text-[#8E1B1B]" />
                رقم الهاتف خاص ومحمي — يظهر لصاحب الحساب والإدارة فقط.
              </span>
            )}
          </div>

          {/* Gear List */}
          {targetMember.gearList.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#C49A3F]" />
                معداتي وأدواتي
              </h4>
              <p className="text-xs text-[#2A1A14] leading-relaxed">
                {targetMember.gearList.join('  ·  ')}
              </p>
            </div>
          )}

          {/* Portfolio Photos */}
          {targetMember.portfolioPhotos.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-heading text-sm font-bold text-[#2A1A14]">معرض الأعمال</h4>
              <div className="grid grid-cols-2 gap-2.5">
                {targetMember.portfolioPhotos.map((src, i) => (
                  <AppImage
                    key={i}
                    src={src}
                    alt={`أعمال ${targetMember.fullName} ${i + 1}`}
                    className="w-full h-36 rounded-xl object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Request Certified Expert Role (Own Profile, Non-Expert) */}
          {isOwn && !targetMember.isExpert && (
            <div className="rounded-xl border border-[#C49A3F]/70 bg-[#FDF6E7] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#C49A3F]" />
                    <span>صفة «خبير معتمد»</span>
                  </h4>
                  <p className="text-xs text-[#5A463B] mt-0.5">
                    تتيح لك الإجابة في قسم «اسأل خبير» بشارة «خبير معتمد» بعد مراجعة الإدارة العليا.
                  </p>
                </div>
                {myLatestExpertRequest?.status === 'pending' ? (
                  <span className="px-2.5 py-1 rounded-lg bg-[#C49A3F]/25 text-[#6F4F0F] text-xs font-bold">
                    طلبك قيد المراجعة
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowExpertReqForm((v) => !v);
                      setReqError('');
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414]"
                  >
                    {showExpertReqForm ? 'إغلاق النموذج' : 'اطلب صفة خبير'}
                  </button>
                )}
              </div>

              {myLatestExpertRequest?.status === 'rejected' && (
                <div className="p-2.5 rounded-lg bg-white border border-[#8E1B1B]/25 text-xs text-[#8E1B1B]">
                  تم رفض طلبك السابق
                  {myLatestExpertRequest.adminNote ? `: ${myLatestExpertRequest.adminNote}` : ''}. يمكنك
                  التقديم مجدداً بعد تحديث تفاصيل خبرتك.
                </div>
              )}

              {showExpertReqForm && myLatestExpertRequest?.status !== 'pending' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setReqError('');
                    if (reqSpecialties.length === 0) {
                      setReqError('اختر تخصصاً واحداً على الأقل.');
                      return;
                    }
                    if (reqExperience.trim().length < 10) {
                      setReqError('يرجى كتابة نبذة واضحة عن خبرتك العملية (10 أحرف على الأقل).');
                      return;
                    }
                    setSubmittingExpertReq(true);
                    const ok = await submitExpertRequest({
                      specialties: reqSpecialties,
                      certificates: reqCertificates.trim(),
                      experience: reqExperience.trim(),
                    });
                    setSubmittingExpertReq(false);
                    if (ok) {
                      setShowExpertReqForm(false);
                      setReqSpecialties([]);
                      setReqCertificates('');
                      setReqExperience('');
                    }
                  }}
                  className="space-y-3 pt-2 border-t border-[#C49A3F]/40"
                >
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-[#2A1A14]">التخصصات *</span>
                    <div className="flex flex-wrap gap-2">
                      {EXPERT_SPECIALTIES.map((spec) => {
                        const checked = reqSpecialties.includes(spec);
                        return (
                          <button
                            key={spec}
                            type="button"
                            onClick={() =>
                              setReqSpecialties((prev) =>
                                prev.includes(spec)
                                  ? prev.filter((s) => s !== spec)
                                  : [...prev, spec]
                              )
                            }
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                              checked
                                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                            }`}
                          >
                            {spec}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="exp-certs" className="block text-xs font-semibold text-[#2A1A14] mb-1">
                      الشهادات والدورات (اختياري)
                    </label>
                    <textarea
                      id="exp-certs"
                      rows={2}
                      maxLength={800}
                      value={reqCertificates}
                      onChange={(e) => setReqCertificates(e.target.value.slice(0, 800))}
                      placeholder="مثال: SCA Barista Intermediate، دورة تحميص..."
                      className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="exp-bio" className="block text-xs font-semibold text-[#2A1A14] mb-1">
                      الخبرة العملية *
                    </label>
                    <textarea
                      id="exp-bio"
                      rows={3}
                      maxLength={1200}
                      value={reqExperience}
                      onChange={(e) => setReqExperience(e.target.value.slice(0, 1200))}
                      placeholder="اذكر سنوات خبرتك وأبرز المحامص أو الكافيهات التي عملت بها أو درّبتها..."
                      className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  {reqError && (
                    <p role="alert" className="text-xs text-[#8E1B1B]">
                      {reqError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingExpertReq}
                    className="w-full min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-60"
                  >
                    {submittingExpertReq ? 'جارٍ إرسال الطلب...' : 'إرسال طلب صفة الخبير للإدارة'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Upgrade to Premium / Report or Block */}
          {isOwn && !isPrem && (
            <button
              type="button"
              onClick={() => navigate({ name: 'premium' })}
              className="w-full min-h-[48px] rounded-xl bg-[#C49A3F] text-[#2A1A14] text-sm font-bold flex items-center justify-center gap-2"
            >
              <Crown className="w-4 h-4" />
              <span>ترقية إلى العضوية المميزة (25,000 د.ع / سنة)</span>
            </button>
          )}

          {!isOwn && (
            <div className="flex items-center gap-2 pt-2 border-t border-[#E6D8C6]">
              <button
                type="button"
                onClick={() =>
                  openReportModal({
                    targetType: 'member',
                    targetId: targetMember.id,
                    targetLabel: `حساب ${targetMember.fullName}`,
                  })
                }
                className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] text-xs font-semibold text-[#7A675C] hover:text-[#8E1B1B] flex items-center justify-center gap-1.5"
              >
                <Flag className="w-4 h-4" />
                <span>إبلاغ عن الحساب</span>
              </button>
              <button
                type="button"
                onClick={() => blockUser(targetMember.id)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#8E1B1B]/30 text-xs font-semibold text-[#8E1B1B] flex items-center justify-center gap-1.5"
              >
                <Ban className="w-4 h-4" />
                <span>حظر المستخدم</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
