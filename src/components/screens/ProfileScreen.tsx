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
  ImagePlus,
  Lock,
  MapPin,
  Phone,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES, MEMBER_CATEGORIES } from '../../lib/constants';
import { canViewMemberPhone, getLevelFromPoints, isMemberPremium } from '../../lib/coffeeLogic';
import { downloadBaristaCvPng, downloadMembershipCardPng } from '../../lib/canvasExport';
import { IraqiGovernorate, MemberCategory } from '../../types';
import { AppImage } from '../ui/AppImage';
import { BrandLogo } from '../ui/BrandLogo';
import { QrCodeSvg } from '../ui/QrCodeSvg';
import { compressImageFile } from '../../lib/imageUpload';
import { GuestGate } from '../ui/StateViews';

export const ProfileScreen: React.FC<{ memberId?: string }> = ({ memberId }) => {
  const {
    roleMode,
    currentMember,
    members,
    updateMemberProfile,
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
  const [category, setCategory] = useState<MemberCategory>(targetMember?.category || 'باريستا');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>(targetMember?.governorate || 'البصرة');
  const [workplace, setWorkplace] = useState(targetMember?.workplace || '');
  const [bio, setBio] = useState(targetMember?.bio || '');
  const [lookingForWork, setLookingForWork] = useState(Boolean(targetMember?.lookingForWork));
  const [gearInput, setGearInput] = useState('');
  const [gearList, setGearList] = useState<string[]>(targetMember?.gearList || []);
  const [avatarPhoto, setAvatarPhoto] = useState<string | undefined>(targetMember?.photo);
  const [portfolioPhotos, setPortfolioPhotos] = useState<string[]>(targetMember?.portfolioPhotos || []);

  if (roleMode === 'guest' || !targetMember) {
    return <GuestGate sectionTitle="الملفات الشخصية وبطاقة العضوية" />;
  }

  const startEditing = () => {
    setFullName(targetMember.fullName);
    setCategory(targetMember.category);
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
    const compressed = await compressImageFile(file, { maxWidth: 480, maxHeight: 480, quality: 0.76 });
    setAvatarPhoto(compressed);
  };

  const handleAddPortfolioPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, { maxWidth: 900, quality: 0.72 });
    setPortfolioPhotos((prev) => [...prev, compressed]);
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
              <div className="text-[11px] text-[#E8CFA0]">بطاقة العضوية الرقمية · برعاية طن بن</div>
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
            </div>
            <p className="text-xs text-[#F6EDE0]">
              {targetMember.category} · {targetMember.governorate}
            </p>
            {targetMember.workplace && (
              <p className="text-xs text-[#E8CFA0]/90">{targetMember.workplace}</p>
            )}
            <p className="text-[11px] text-[#E6D8C6]/90 pt-1">
              صالحة للخصومات في محمصة طن بن والمحلات الشريكة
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
