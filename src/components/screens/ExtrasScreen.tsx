import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Bell,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Crown,
  FileDown,
  GraduationCap,
  HeartHandshake,
  ImagePlus,
  MapPin,
  NotebookPen,
  Phone,
  Plus,
  Printer,
  Search,
  Share2,
  Shield,
  Stamp,
  ThumbsUp,
  Trophy,
  UserX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ASSETS,
  BREW_METHODS,
  GLOSSARY_TERMS,
  IRAQI_GOVERNORATES,
  PRINTABLE_TEMPLATES,
} from '../../lib/constants';
import {
  formatIQD,
  getLevelFromPoints,
  getUpcomingEvents,
  isContestClosed,
  isMemberPremium,
  validateIraqiPhone,
} from '../../lib/coffeeLogic';
import { formatBaghdadDateTime, formatRelativeBaghdadTime } from '../../lib/dateUtils';
import { exportTemplatePdf } from '../../lib/canvasExport';
import { compressImageFile } from '../../lib/imageUpload';
import { BrewMethod, IraqiGovernorate } from '../../types';
import { AppImage } from '../ui/AppImage';
import { QrCodeSvg } from '../ui/QrCodeSvg';
import { EmptyState, GuestGate } from '../ui/StateViews';
import { VisitCheckInModal } from '../visits/VisitCheckInModal';

/* ================= CAFE CONSULTATIONS ================= */
export const ConsultationsScreen: React.FC = () => {
  const { currentMember, consultations, submitConsultation, setAuthModalOpen } = useApp();
  const [name, setName] = useState(currentMember?.fullName || '');
  const [gov, setGov] = useState<IraqiGovernorate>(currentMember?.governorate || 'بغداد');
  const [budget, setBudget] = useState('20 – 35 مليون د.ع');
  const [concept, setConcept] = useState('');
  const [phone, setPhone] = useState(currentMember?.phone || '');
  const [err, setErr] = useState('');

  const myRequests = currentMember
    ? consultations.filter((c) => c.memberId === currentMember.id)
    : [];

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-br from-[#8E1B1B] to-[#6F1414] text-[#FFFDF9] rounded-2xl p-5 space-y-2">
        <div className="flex items-center gap-2 text-[#E8CFA0]">
          <HeartHandshake className="w-5 h-5" />
          <span className="text-xs font-semibold">استشارات مجتمع القهوة العراقي ومحمصة طن بن</span>
        </div>
        <h2 className="font-heading text-lg font-bold">هل تخطط لفتح كافيه مختص في العراق؟</h2>
        <p className="text-xs text-[#F6EDE0]/90 leading-relaxed">
          نساعدك في اختيار المكائن والمطاحن، تصميم البار، تسعير القائمة، تدريب الباريستات، وتوريد المحاصيل الطازجة.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!currentMember) {
            setAuthModalOpen(true);
            return;
          }
          if (!name.trim() || concept.trim().length < 10) {
            setErr('يرجى كتابة اسمك وفكرة المشروع بوضوح.');
            return;
          }
          const phoneCheck = validateIraqiPhone(phone);
          if (!phoneCheck.valid) {
            setErr(phoneCheck.error || 'رقم الهاتف غير صالح.');
            return;
          }
          submitConsultation({
            memberId: currentMember.id,
            applicantName: name.trim(),
            governorate: gov,
            budgetRange: budget,
            concept: concept.trim(),
            phone: phoneCheck.normalized,
          });
          setConcept('');
          setErr('');
        }}
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
      >
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">تقديم طلب استشارة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="con-name" className="block text-xs font-medium mb-1">الاسم الكامل *</label>
            <input
              id="con-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="con-phone" className="block text-xs font-medium mb-1">رقم الهاتف العراقي *</label>
            <input
              id="con-phone"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0770XXXXXXX"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="con-gov" className="block text-xs font-medium mb-1">المحافظة</label>
            <select
              id="con-gov"
              value={gov}
              onChange={(e) => setGov(e.target.value as IraqiGovernorate)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              {IRAQI_GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="con-budget" className="block text-xs font-medium mb-1">الميزانية التقديرية</label>
            <select
              id="con-budget"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              <option value="أقل من 15 مليون د.ع">أقل من 15 مليون د.ع (كشك / Takeaway)</option>
              <option value="15 – 30 مليون د.ع">15 – 30 مليون د.ع (كافيه صغير)</option>
              <option value="30 – 60 مليون د.ع">30 – 60 مليون د.ع (كافيه متوسط)</option>
              <option value="أكثر من 60 مليون د.ع">أكثر من 60 مليون د.ع (كافيه ومحمصة)</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="con-concept" className="block text-xs font-medium mb-1">فكرة المشروع والاحتياجات *</label>
          <textarea
            id="con-concept"
            rows={3}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="اشرح المساحة، الموقع التقريبي، وما تحتاج استشارة فيه..."
            className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
          />
        </div>
        {err && <p className="text-xs text-[#8E1B1B]">{err}</p>}
        <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
          إرسال طلب الاستشارة
        </button>
      </form>

      {myRequests.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">طلباتك السابقة</h3>
          {myRequests.map((r) => (
            <div key={r.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 text-xs space-y-1">
              <div className="flex justify-between font-bold">
                <span>{r.governorate} · {r.budgetRange}</span>
                <span className="text-[#8E1B1B]">
                  {r.status === 'pending' ? 'قيد المراجعة' : r.status === 'approved' ? 'تم القبول' : 'مغلق'}
                </span>
              </div>
              <p className="text-[#7A675C]">{r.concept}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ================= EVENTS ================= */
export const EventsScreen: React.FC = () => {
  const { events, currentMember, toggleEventRsvp, t } = useApp();
  const upcoming = useMemo(() => getUpcomingEvents(events), [events]);

  return (
    <div className="space-y-3">
      {upcoming.length === 0 ? (
        <EmptyState title={t.events.emptyTitle} description={t.events.emptyDesc} />
      ) : (
        upcoming.map((ev) => {
          const going = currentMember ? ev.attendeeIds.includes(currentMember.id) : false;
          return (
            <article key={ev.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-[#2A1A14]">{ev.title}</h3>
                  <p className="text-xs text-[#7A675C] flex items-center gap-2 mt-0.5 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      {ev.date} · {ev.time}
                    </span>
                    <span>·</span>
                    <span>{ev.governorate}</span>
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#8E1B1B] tabular-nums shrink-0">
                  {ev.attendeeIds.length} {t.events.attendeesLabel}
                </span>
              </div>
              <p className="text-xs text-[#7A675C]">
                {t.events.locationLabel} {ev.location}
              </p>
              <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{ev.description}</p>
              <button
                type="button"
                onClick={() => toggleEventRsvp(ev.id)}
                className={`w-full min-h-[48px] rounded-xl text-sm font-semibold border transition-colors ${
                  going
                    ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                    : 'bg-[#8E1B1B] text-white border-[#8E1B1B] hover:bg-[#6F1414]'
                }`}
              >
                {going ? t.events.rsvpConfirmed : t.events.rsvpButton}
              </button>
            </article>
          );
        })
      )}
    </div>
  );
};

/* ================= CONTESTS ================= */
export const ContestsScreen: React.FC = () => {
  const { contests, members, currentMember, submitContestEntry, toggleContestVote, setAuthModalOpen, t } = useApp();
  const [entryTitle, setEntryTitle] = useState('');
  const [entryNote, setEntryNote] = useState('');
  const [entryPhoto, setEntryPhoto] = useState<string>(ASSETS.latteContest);
  const [activeFormId, setActiveFormId] = useState<string | null>(null);

  const handleEntryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, { maxWidth: 900, quality: 0.74 });
    setEntryPhoto(compressed);
  };

  if (contests.length === 0) {
    return <EmptyState title={t.contests.emptyTitle} description={t.contests.emptyDesc} />;
  }

  return (
    <div className="space-y-4">
      {contests.map((ct) => {
        const closed = isContestClosed(ct);
        return (
          <section key={ct.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
            <AppImage src={ct.bannerImage || ASSETS.latteContest} alt={ct.title} className="w-full h-44 object-cover" />
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#8E1B1B] inline-flex items-center gap-1">
                  <Trophy className="w-4 h-4 text-[#C49A3F]" />
                  {ct.category}
                </span>
                <span className="text-[#7A675C] tabular-nums">
                  {closed ? (
                    <span className="px-2 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] font-bold">
                      {t.contests.closedBadge}
                    </span>
                  ) : (
                    `${t.contests.deadlineLabel} ${ct.deadline}`
                  )}
                </span>
              </div>
              <h2 className="font-heading text-lg font-bold text-[#2A1A14]">{ct.title}</h2>
              <p className="text-sm text-[#2A1A14]/90">{ct.description}</p>
              <p className="text-xs font-semibold text-[#8E1B1B] bg-[#F6EDE0] rounded-xl p-2.5">
                {t.contests.prizeLabel} {ct.prize}
              </p>

              {closed ? (
                <div className="p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-xs font-semibold text-[#7A675C] text-center">
                  {t.contests.votingClosedNotice}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentMember) {
                        setAuthModalOpen(true);
                        return;
                      }
                      setActiveFormId(activeFormId === ct.id ? null : ct.id);
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold"
                  >
                    {activeFormId === ct.id ? t.contests.closeForm : t.contests.submitEntry}
                  </button>

                  {activeFormId === ct.id && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!entryTitle.trim()) return;
                        const ok = await submitContestEntry(ct.id, entryTitle, entryNote, entryPhoto || ASSETS.latteContest);
                        if (ok) {
                          setEntryTitle('');
                          setEntryNote('');
                          setEntryPhoto(ASSETS.latteContest);
                          setActiveFormId(null);
                        }
                      }}
                      className="p-3.5 rounded-xl bg-[#F6EDE0] space-y-2.5"
                    >
                      <input
                        aria-label="عنوان المشاركة"
                        value={entryTitle}
                        onChange={(e) => setEntryTitle(e.target.value)}
                        placeholder="عنوان رسمتك أو وصفتك *"
                        className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                      />
                      <input
                        aria-label="تفاصيل التحضير"
                        value={entryNote}
                        onChange={(e) => setEntryNote(e.target.value)}
                        placeholder="المحصول والأدوات المستخدمة..."
                        className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                      />
                      <div className="flex items-center gap-3">
                        <img
                          src={entryPhoto}
                          alt="معاينة المشاركة"
                          loading="lazy"
                          decoding="async"
                          className="w-14 h-14 rounded-xl object-cover border border-[#E6D8C6]"
                        />
                        <label className="min-h-[44px] px-3 rounded-xl bg-white border border-[#E6D8C6] text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer">
                          <ImagePlus className="w-4 h-4" />
                          <span>رفع صورة المشاركة</span>
                          <input type="file" accept="image/*" onChange={handleEntryPhoto} className="hidden" />
                        </label>
                      </div>
                      <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#2A1A14] text-white text-xs font-semibold">
                        اعتماد المشاركة
                      </button>
                    </form>
                  )}
                </>
              )}

              {/* Entries & Voting */}
              <div className="space-y-2.5 pt-2 border-t border-[#E6D8C6]">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
                  {t.contests.entriesTitle} ({ct.entries.length})
                </h3>
                {ct.entries.length === 0 ? (
                  <p className="text-xs text-[#7A675C]">{t.contests.noEntriesYet}</p>
                ) : (
                  [...ct.entries]
                    .sort((a, b) => b.voterIds.length - a.voterIds.length)
                    .map((ent, idx) => {
                      const m = members.find((x) => x.id === ent.memberId);
                      const voted = currentMember ? ent.voterIds.includes(currentMember.id) : false;
                      return (
                        <div
                          key={ent.id}
                          className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#2A1A14]">
                              #{idx + 1} · {ent.title}
                            </div>
                            <div className="text-xs text-[#7A675C]">
                              {m?.fullName || 'عضو'} · {ent.note}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={closed}
                            onClick={() => toggleContestVote(ct.id, ent.id)}
                            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 border disabled:opacity-50 disabled:cursor-not-allowed ${
                              voted
                                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span className="tabular-nums">{ent.voterIds.length}</span>
                          </button>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};

/* ================= LESSONS ================= */
export const LessonsScreen: React.FC = () => {
  const { lessons } = useApp();
  const visibleLessons = useMemo(() => lessons.filter((l) => l.status !== 'draft'), [lessons]);
  const [openId, setOpenId] = useState<string | null>(visibleLessons[0]?.id || null);

  if (visibleLessons.length === 0) {
    return (
      <EmptyState
        title="لا توجد دروس منشورة حالياً"
        description="ستضاف هنا الدروس التخصصية في الاستخلاص والتحميص ومعايرة الإسبريسو من إدارة المجتمع."
      />
    );
  }

  return (
    <div className="space-y-3">
      {visibleLessons.map((les) => {
        const expanded = openId === les.id;
        return (
          <article key={les.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenId(expanded ? null : les.id)}
              aria-expanded={expanded}
              className="w-full text-start p-4 flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-xs text-[#8E1B1B] font-semibold flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#C49A3F]" />
                  <span>{les.level}</span>
                  <span>·</span>
                  <span className="tabular-nums">{les.durationMin} دقائق قراءة</span>
                </div>
                <h3 className="font-heading text-base font-bold text-[#2A1A14] mt-1">{les.title}</h3>
                <p className="text-xs text-[#7A675C] mt-1">إعداد: {les.instructor}</p>
              </div>
            </button>
            {expanded && (
              <div className="px-4 pb-4 pt-1 border-t border-[#E6D8C6]/70 space-y-2.5 text-sm text-[#2A1A14] leading-relaxed">
                <p className="text-xs text-[#7A675C] font-medium">{les.summary}</p>
                {les.body.map((para, i) => (
                  <p key={i} className="p-3 rounded-xl bg-[#F6EDE0]/60">
                    {para}
                  </p>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};

/* ================= LEADERBOARD ================= */
export const LeaderboardScreen: React.FC = () => {
  const { members, roleMode, navigate } = useApp();
  const ranked = useMemo(() => [...members].sort((a, b) => b.points - a.points), [members]);

  if (roleMode === 'guest') {
    return <GuestGate sectionTitle="المتصدرون وتصنيف الباريستات" />;
  }

  return (
    <div className="space-y-3">
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 text-xs text-[#7A675C] leading-relaxed">
        يتم احتساب نقاط المساهمين وتوثيق الإنجازات عبر إدارة المجتمع للترقي من{' '}
        <strong className="text-[#2A1A14]">مبتدئ ← متمرس ← محترف ← خبير</strong>.
      </div>
      {ranked.length === 0 ? (
        <EmptyState title="لا يوجد متصدرون بعد" description="سيظهر الأعضاء هنا حسب نشاطهم ونقاطهم المعتمدة." />
      ) : (
        ranked.map((m, idx) => {
          const lvl = getLevelFromPoints(m.points);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => navigate({ name: 'profile', memberId: m.id })}
              className="w-full text-start bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-[#C49A3F]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl font-heading font-bold text-sm flex items-center justify-center shrink-0 tabular-nums ${
                    idx < 3 ? 'bg-[#C49A3F] text-[#2A1A14]' : 'bg-[#F6EDE0] text-[#7A675C]'
                  }`}
                >
                  {idx + 1}
                </div>
                <div className="min-w-0">
                  <div className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1 truncate">
                    <span>{m.fullName}</span>
                    {m.verified && <BadgeCheck className="w-4 h-4 text-[#8E1B1B] shrink-0" />}
                    {isMemberPremium(m) && <Crown className="w-4 h-4 text-[#C49A3F] shrink-0" />}
                  </div>
                  <div className="text-xs text-[#7A675C]">
                    {lvl.level} · {m.governorate} · {m.category}
                  </div>
                </div>
              </div>
              <div className="text-end shrink-0">
                <div className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums">{m.points}</div>
                <div className="text-[10px] text-[#7A675C]">نقطة</div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );
};

/* ================= PREMIUM MEMBERSHIP ================= */
export const PremiumScreen: React.FC = () => {
  const { currentMember, premiumRequests, submitPremiumRequest, setAuthModalOpen, config, t } = useApp();
  const [method, setMethod] = useState<'تحويل ماستركارد' | 'نقدي في نقطة استلام'>('تحويل ماستركارد');
  const [refCode, setRefCode] = useState('');
  const [gov, setGov] = useState<IraqiGovernorate>(currentMember?.governorate || 'البصرة');
  const [err, setErr] = useState('');

  const isPaymentLive = Boolean(config.paymentEnabled && config.paymentAccountLabel?.trim());
  const myReqs = currentMember ? premiumRequests.filter((r) => r.memberId === currentMember.id) : [];

  if (!isPaymentLive) {
    return (
      <div
        data-testid="premium-coming-soon"
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-7 text-center space-y-3"
      >
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#C49A3F]/15 text-[#8E1B1B] flex items-center justify-center">
          <Crown className="w-6 h-6 text-[#C49A3F]" />
        </div>
        <h2 className="font-heading text-lg font-bold text-[#2A1A14]">{t.premium.comingSoonTitle}</h2>
        <p className="text-sm text-[#7A675C] max-w-md mx-auto leading-relaxed">{t.premium.comingSoonDesc}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-[#8E1B1B] to-[#6F1414] text-[#FFFDF9] p-5 border border-[#C49A3F] space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E8CFA0]">
            <Crown className="w-4 h-4" />
            {t.premium.annualTitle}
          </span>
          <span className="font-heading text-xl font-bold text-[#C49A3F] tabular-nums">
            {formatIQD(25000)} / سنة
          </span>
        </div>
        <h2 className="font-heading text-lg font-bold">تميّز في دليل الباريستات وترشيحات الكافيهات</h2>
        <ul className="space-y-1.5 text-xs text-[#F6EDE0]">
          <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#C49A3F]" /> شارة العضوية المميزة الذهبية على ملفك وبطاقتك الرقمية</li>
          <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#C49A3F]" /> ظهورك أولاً في قائمة الباريستات والباحثين عن عمل</li>
          <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#C49A3F]" /> ترشيح مباشر لأصحاب الكافيهات الشريكة وخصومات محمصة طن بن</li>
        </ul>
      </div>

      {/* Official Outside-App Payment Instructions (Configured by Admin) */}
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5 text-sm">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{t.premium.paymentMethodsTitle}</h3>
        <div className="p-3 rounded-xl bg-[#F6EDE0] text-xs space-y-1">
          <strong className="text-[#8E1B1B] block">الحساب الرسمي المعتمد:</strong>
          <p className="text-[#2A1A14] font-semibold">{config.paymentAccountLabel}</p>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!currentMember) {
            setAuthModalOpen(true);
            return;
          }
          if (refCode.trim().length < 4) {
            setErr('يرجى إدخال رقم الحوالة أو رقم الوصل النقدي.');
            return;
          }
          const ok = await submitPremiumRequest({
            memberId: currentMember.id,
            paymentMethod: method,
            referenceCode: refCode.trim(),
            governorate: gov,
            amountIQD: 25000,
          });
          if (ok) {
            setRefCode('');
            setErr('');
          }
        }}
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
      >
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">تأكيد طلب الدفع لتفعيل العضوية</h3>
        <div className="grid grid-cols-2 gap-2">
          {(['تحويل ماستركارد', 'نقدي في نقطة استلام'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                method === m ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]' : 'bg-[#F6EDE0]/60 border-[#E6D8C6]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="prem-ref" className="block text-xs font-medium mb-1">رقم العملية / الوصل *</label>
            <input
              id="prem-ref"
              dir="ltr"
              value={refCode}
              onChange={(e) => setRefCode(e.target.value)}
              placeholder="مثال: QI-994021"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
            />
          </div>
          <div>
            <label htmlFor="prem-gov" className="block text-xs font-medium mb-1">المحافظة</label>
            <select
              id="prem-gov"
              value={gov}
              onChange={(e) => setGov(e.target.value as IraqiGovernorate)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            >
              {IRAQI_GOVERNORATES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
        {err && <p className="text-xs text-[#8E1B1B]">{err}</p>}
        <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#C49A3F] text-[#2A1A14] text-sm font-bold">
          إرسال طلب التفعيل للإدارة
        </button>
      </form>

      {myReqs.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-heading text-sm font-bold">حالة طلباتك</h3>
          {myReqs.map((r) => (
            <div key={r.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-xl p-3.5 text-xs flex justify-between">
              <span>{r.paymentMethod} · <strong dir="ltr">{r.referenceCode}</strong></span>
              <span className="font-bold text-[#8E1B1B]">
                {r.status === 'pending' ? 'بانتظار موافقة الإدارة' : r.status === 'approved' ? 'مفعّلة ✓' : 'مرفوض'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ================= COFFEE PASSPORT ================= */
export const PassportScreen: React.FC = () => {
  const {
    currentMember,
    firebaseUser,
    cafes,
    roasteries,
    passportStamps,
    visitCheckInAvailable,
    verifyVisitStamp,
    setAuthModalOpen,
    navigate,
  } = useApp();
  const [checkInTarget, setCheckInTarget] = useState<{
    entityType: 'cafe' | 'roastery';
    entityId: string;
    placeName: string;
    placeLocation: string;
    placeLat?: number;
    placeLng?: number;
  } | null>(null);

  const myActiveStamps = useMemo(
    () =>
      currentMember
        ? passportStamps.filter((s) => s.ownerId === currentMember.id && !s.revoked)
        : [],
    [currentMember, passportStamps]
  );

  const getPlaceVisitMeta = (type: 'cafe' | 'roastery', id: string) => {
    const matches = myActiveStamps.filter((s) => s.targetType === type && s.targetId === id);
    const latest = matches
      .map((s) => s.stampedAt)
      .sort()
      .pop();
    return {
      count: matches.length,
      qrVerified: matches.some((s) => s.qrVerified),
      latestStampedAt: latest,
    };
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#8E1B1B] text-[#FFFDF9] p-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold">جواز القهوة العراقي</h2>
          <p className="text-xs text-[#E8CFA0] mt-0.5">
            وثّق زياراتك الفعلية للمحامص والكافيهات المختصة عبر الموقع الجغرافي ورمز QR
          </p>
        </div>
        <div className="text-center bg-white/10 rounded-xl px-4 py-2 border border-[#C49A3F]/60">
          <div className="font-heading text-2xl font-bold text-[#C49A3F] tabular-nums">
            {myActiveStamps.length}
          </div>
          <div className="text-[10px]">ختم زيارة</div>
        </div>
      </div>

      {!currentMember && (
        <EmptyState
          title="سجّل دخولك لبدء جمع أختام الزيارات"
          actionLabel="تسجيل العضوية"
          onAction={() => setAuthModalOpen(true)}
        />
      )}

      <section className="space-y-2.5">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">المحامص في العراق</h3>
        {roasteries.filter((r) => r.status === 'approved').length === 0 ? (
          <EmptyState title="لا توجد محامص مسجلة بعد" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {roasteries
              .filter((r) => r.status === 'approved')
              .map((r) => {
                const meta = getPlaceVisitMeta('roastery', r.id);
                const stamped = meta.count > 0;
                return (
                  <div
                    key={r.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                      stamped ? 'bg-[#FDF6E7] border-[#C49A3F]' : 'bg-[#FFFDF9] border-[#E6D8C6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'roasteries', roasteryId: r.id })}
                      className="text-start min-w-0 flex-1"
                    >
                      <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1 flex-wrap">
                        <span className="truncate">{r.name}</span>
                        {meta.qrVerified && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E6F4EA] text-[#1E6B3A] text-[10px] font-bold">
                            <BadgeCheck className="w-3 h-3" />
                            زيارة مؤكدة
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7A675C]">
                        {r.city}
                        {stamped ? ` · ${meta.count} زيارة` : ''}
                      </div>
                      {meta.latestStampedAt && (
                        <div className="text-[10px] text-[#7A675C] mt-0.5 tabular-nums">
                          آخر زيارة: {formatRelativeBaghdadTime(meta.latestStampedAt)}
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={!visitCheckInAvailable}
                      onClick={() => {
                        if (!visitCheckInAvailable) return;
                        if (!currentMember || !firebaseUser) {
                          setAuthModalOpen(true);
                          return;
                        }
                        setCheckInTarget({
                          entityType: 'roastery',
                          entityId: r.id,
                          placeName: r.name,
                          placeLocation: r.city,
                          placeLat: r.lat,
                          placeLng: r.lng,
                        });
                      }}
                      className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 shrink-0 ${
                        !visitCheckInAvailable
                          ? 'bg-[#E6D8C6] text-[#7A675C] border-[#E6D8C6] cursor-not-allowed'
                          : stamped
                          ? 'bg-white text-[#8E1B1B] border-[#C49A3F]'
                          : 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      }`}
                    >
                      <Stamp className="w-3.5 h-3.5" />
                      <span>{visitCheckInAvailable ? 'اختم زيارتي' : 'الختم غير متاح حالياً'}</span>
                    </button>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">الكافيهات في العراق</h3>
        {cafes.filter((c) => !c.status || c.status === 'approved').length === 0 ? (
          <EmptyState title="لا توجد كافيهات مسجلة بعد" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {cafes
              .filter((c) => !c.status || c.status === 'approved')
              .map((c) => {
                const meta = getPlaceVisitMeta('cafe', c.id);
                const stamped = meta.count > 0;
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                      stamped ? 'bg-[#FDF6E7] border-[#C49A3F]' : 'bg-[#FFFDF9] border-[#E6D8C6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'cafes', cafeId: c.id })}
                      className="text-start min-w-0 flex-1"
                    >
                      <div className="text-sm font-bold text-[#2A1A14] flex items-center gap-1 flex-wrap">
                        <span className="truncate">{c.name}</span>
                        {meta.qrVerified && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E6F4EA] text-[#1E6B3A] text-[10px] font-bold">
                            <BadgeCheck className="w-3 h-3" />
                            زيارة مؤكدة
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7A675C]">
                        {c.governorate}
                        {c.neighborhood ? ` · ${c.neighborhood}` : ''}
                        {stamped ? ` · ${meta.count} زيارة` : ''}
                      </div>
                      {meta.latestStampedAt && (
                        <div className="text-[10px] text-[#7A675C] mt-0.5 tabular-nums">
                          آخر زيارة: {formatRelativeBaghdadTime(meta.latestStampedAt)}
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={!visitCheckInAvailable}
                      onClick={() => {
                        if (!visitCheckInAvailable) return;
                        if (!currentMember || !firebaseUser) {
                          setAuthModalOpen(true);
                          return;
                        }
                        setCheckInTarget({
                          entityType: 'cafe',
                          entityId: c.id,
                          placeName: c.name,
                          placeLocation: `${c.governorate}${c.neighborhood ? ` · ${c.neighborhood}` : ''}`,
                          placeLat: c.lat,
                          placeLng: c.lng,
                        });
                      }}
                      className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 shrink-0 ${
                        !visitCheckInAvailable
                          ? 'bg-[#E6D8C6] text-[#7A675C] border-[#E6D8C6] cursor-not-allowed'
                          : stamped
                          ? 'bg-white text-[#8E1B1B] border-[#C49A3F]'
                          : 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      }`}
                    >
                      <Stamp className="w-3.5 h-3.5" />
                      <span>{visitCheckInAvailable ? 'اختم زيارتي' : 'الختم غير متاح حالياً'}</span>
                    </button>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      {checkInTarget && (
        <VisitCheckInModal
          open={true}
          available={visitCheckInAvailable}
          targetType={checkInTarget.entityType}
          targetId={checkInTarget.entityId}
          targetName={checkInTarget.placeName}
          placeLat={checkInTarget.placeLat}
          placeLng={checkInTarget.placeLng}
          onClose={() => setCheckInTarget(null)}
          onVerify={verifyVisitStamp}
        />
      )}
    </div>
  );
};

/* ================= TASTING JOURNAL ================= */
export const JournalScreen: React.FC = () => {
  const { journalEntries, currentMember, addJournalEntry, setAuthModalOpen } = useApp();
  const [coffeeName, setCoffeeName] = useState('');
  const [roasterName, setRoasterName] = useState('محمصة طن بن');
  const [method, setMethod] = useState<BrewMethod>('V60');
  const [acidity, setAcidity] = useState(4);
  const [sweetness, setSweetness] = useState(5);
  const [body, setBody] = useState(4);
  const [notes, setNotes] = useState('');

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!currentMember) {
            setAuthModalOpen(true);
            return;
          }
          if (!coffeeName.trim()) return;
          addJournalEntry({
            memberId: currentMember.id,
            coffeeName: coffeeName.trim(),
            roasterName: roasterName.trim(),
            method,
            acidity,
            sweetness,
            body,
            overall: Math.round((acidity + sweetness + body) / 3),
            notes: notes.trim(),
          });
          setCoffeeName('');
          setNotes('');
        }}
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
      >
        <h2 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
          <NotebookPen className="w-5 h-5 text-[#8E1B1B]" />
          تدوينة تذوق جديدة
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            aria-label="اسم المحصول"
            value={coffeeName}
            onChange={(e) => setCoffeeName(e.target.value)}
            placeholder="المحصول (مثال: عشار) *"
            className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
          <input
            aria-label="المحمصة"
            value={roasterName}
            onChange={(e) => setRoasterName(e.target.value)}
            placeholder="المحمصة"
            className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          />
          <select
            aria-label="الطريقة"
            value={method}
            onChange={(e) => setMethod(e.target.value as BrewMethod)}
            className="min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
          >
            {BREW_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2 rounded-xl bg-[#F6EDE0]">
            <span>الحموضة: <strong>{acidity}/5</strong></span>
            <input type="range" min="1" max="5" value={acidity} onChange={(e) => setAcidity(Number(e.target.value))} className="w-full accent-[#8E1B1B]" />
          </div>
          <div className="p-2 rounded-xl bg-[#F6EDE0]">
            <span>الحلاوة: <strong>{sweetness}/5</strong></span>
            <input type="range" min="1" max="5" value={sweetness} onChange={(e) => setSweetness(Number(e.target.value))} className="w-full accent-[#8E1B1B]" />
          </div>
          <div className="p-2 rounded-xl bg-[#F6EDE0]">
            <span>القوام: <strong>{body}/5</strong></span>
            <input type="range" min="1" max="5" value={body} onChange={(e) => setBody(Number(e.target.value))} className="w-full accent-[#8E1B1B]" />
          </div>
        </div>

        <textarea
          aria-label="ملاحظات الإيحاءات"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="الإيحاءات، النهاية، وتأثير انخفاض الحرارة..."
          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
        />
        <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
          حفظ في دفتر التذوق
        </button>
      </form>

      <div className="space-y-3">
        {journalEntries.length === 0 ? (
          <EmptyState
            title="دفتر التذوق فارغ حالياً"
            description="سجّل ملاحظاتك حول المحاصيل التي تجربها لتبني مرجعك الشخصي."
          />
        ) : (
          journalEntries.map((e) => (
            <article key={e.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-1.5">
              <div className="flex justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{e.coffeeName}</h3>
                <span className="text-xs text-[#7A675C]">{e.createdAt}</span>
              </div>
              <p className="text-xs text-[#8E1B1B] font-medium">
                {e.roasterName} · {e.method} · حموضة {e.acidity} / حلاوة {e.sweetness} / قوام {e.body}
              </p>
              {e.notes && <p className="text-sm text-[#2A1A14]/90">{e.notes}</p>}
            </article>
          ))
        )}
      </div>
    </div>
  );
};

/* ================= COFFEE GLOSSARY (44 TERMS) ================= */
export const GlossaryScreen: React.FC = () => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string>('الكل');

  const filtered = useMemo(
    () =>
      GLOSSARY_TERMS.filter(
        (g) =>
          (cat === 'الكل' || g.category === cat) &&
          (!query.trim() ||
            g.termAr.includes(query.trim()) ||
            g.termEn.toLowerCase().includes(query.trim().toLowerCase()) ||
            g.definition.includes(query.trim()))
      ),
    [query, cat]
  );

  return (
    <div className="space-y-4">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#7A675C] absolute start-3.5" aria-hidden="true" />
        <input
          aria-label="ابحث في قاموس القهوة"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`ابحث في ${GLOSSARY_TERMS.length} مصطلحاً للقهوة المختصة...`}
          className="w-full min-h-[48px] rounded-2xl border border-[#E6D8C6] bg-[#FFFDF9] ps-10 pe-4 text-sm"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {['الكل', 'الاستخلاص', 'التحميص', 'التذوق', 'المعالجة', 'الأدوات'].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${
              cat === c ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]' : 'bg-[#FFFDF9] border-[#E6D8C6]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="لم نجد مصطلحاً بهذا الاسم" />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <article key={item.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{item.termAr}</h3>
                <span className="text-xs font-mono text-[#8E1B1B]" dir="ltr">{item.termEn}</span>
              </div>
              <p className="text-xs text-[#7A675C]">{item.category}</p>
              <p className="text-sm text-[#2A1A14]/90 leading-relaxed pt-0.5">{item.definition}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* ================= PRINTABLE TEMPLATES ================= */
export const TemplatesScreen: React.FC = () => {
  const { currentMember, showToast } = useApp();
  const [activeId, setActiveId] = useState(PRINTABLE_TEMPLATES[0].id);
  const active = PRINTABLE_TEMPLATES.find((t) => t.id === activeId) || PRINTABLE_TEMPLATES[0];

  const handleExportTemplatePdf = () => {
    const allItems = active.sections.flatMap((s) => s.items);
    exportTemplatePdf({
      id: active.id,
      title: active.title,
      subtitle: active.subtitle,
      items: allItems,
      memberName: currentMember?.fullName,
      memberNumber: currentMember?.memberNumber,
    });
    showToast(`تم تصدير قالب «${active.title.split('(')[0].trim()}» بصيغة PDF بالعربية`);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 no-print">
        {PRINTABLE_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => setActiveId(tpl.id)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border ${
              activeId === tpl.id
                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
            }`}
          >
            {tpl.title.split('(')[0].trim()}
          </button>
        ))}
      </div>

      <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4 print-only-card">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6D8C6] pb-3">
          <div>
            <h2 className="font-heading text-base font-bold text-[#8E1B1B]">{active.title}</h2>
            <p className="text-xs text-[#7A675C] mt-0.5">{active.subtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={handleExportTemplatePdf}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold flex items-center gap-1.5 hover:bg-[#b58a30]"
            >
              <FileDown className="w-4 h-4" />
              <span>تحميل PDF بالعربية</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </button>
          </div>
        </div>

        {active.sections.map((sec, idx) => (
          <div key={idx} className="space-y-2">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14]">{sec.heading}</h3>
            <ul className="space-y-2">
              {sec.items.map((item, j) => (
                <li key={j} className="flex items-start gap-2.5 text-sm text-[#2A1A14] leading-relaxed">
                  <span className="w-4 h-4 mt-1 rounded border border-[#7A675C] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </article>
    </div>
  );
};

/* ================= INVITE FRIENDS ================= */
export const InviteScreen: React.FC = () => {
  const { currentMember, showToast } = useApp();
  const code = currentMember?.memberNumber || 'IQC-COMMUNITY';
  const inviteUrl = `${window.location.origin}/?ref=${code}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast('تم نسخ رابط الدعوة بنجاح');
    } catch {
      showToast('انسخ الرابط يدوياً من الحقل أدناه');
    }
  };

  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#8E1B1B]/10 text-[#8E1B1B] flex items-center justify-center">
        <Share2 className="w-6 h-6" />
      </div>
      <div>
        <h2 className="font-heading text-lg font-bold text-[#2A1A14]">ادعُ أصدقاءك لمجتمع القهوة العراقي</h2>
        <p className="text-xs text-[#7A675C] mt-1">
          شارك رابط الدعوة أو رمز QR مع كل باريستا ومحبي القهوة المختصة في محافظتك
        </p>
      </div>

      <div className="flex justify-center">
        <QrCodeSvg value={inviteUrl} size={160} label="رمز QR لدعوة الأصدقاء" />
      </div>

      <div className="flex items-center gap-2">
        <input
          readOnly
          dir="ltr"
          aria-label="رابط الدعوة"
          value={inviteUrl}
          className="flex-1 min-h-[48px] rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] px-3 text-xs text-left font-mono"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Copy className="w-4 h-4" />
          <span>نسخ</span>
        </button>
      </div>
    </div>
  );
};

/* ================= NOTIFICATIONS ================= */
export const NotificationsScreen: React.FC = () => {
  const { notifications, currentMember, markAllNotificationsRead, navigate, lang } = useApp();
  const mine = currentMember
    ? notifications.filter((n) => n.recipientId === currentMember.id)
    : [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#8E1B1B]" />
          الإشعارات
        </h2>
        {mine.some((n) => !n.read) && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="text-xs font-semibold text-[#8E1B1B] hover:underline min-h-[40px]"
          >
            تحديد الكل كمقروء
          </button>
        )}
      </div>

      {mine.length === 0 ? (
        <EmptyState title="لا توجد إشعارات حالياً" description="ستصلك هنا تنبيهات التعليقات وإجابات الخبراء وموافقات الإدارة." />
      ) : (
        mine.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => n.targetScreen && navigate(n.targetScreen)}
            className={`w-full text-start rounded-2xl p-4 border space-y-1 transition-colors ${
              n.read ? 'bg-[#FFFDF9] border-[#E6D8C6]' : 'bg-[#FDF6E7] border-[#C49A3F]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-[#2A1A14]">{n.title}</strong>
              <span
                className="text-[11px] text-[#7A675C] tabular-nums shrink-0"
                title={formatBaghdadDateTime(n.createdAt, lang)}
              >
                {formatRelativeBaghdadTime(n.createdAt, lang)}
              </span>
            </div>
            <p className="text-xs text-[#2A1A14]/85 leading-relaxed">{n.body}</p>
          </button>
        ))
      )}
    </div>
  );
};

/* ================= PRIVACY POLICY ================= */
export const PrivacyPolicyScreen: React.FC = () => (
  <article
    data-testid="privacy-policy-article"
    className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-4 text-sm text-[#2A1A14] leading-relaxed"
  >
    <div className="flex items-center gap-2 text-[#8E1B1B]">
      <Shield className="w-5 h-5" />
      <h2 className="font-heading text-lg font-bold">سياسة الخصوصية وحماية البيانات</h2>
    </div>
    <p>
      يلتزم «مجتمع القهوة العراقي» برعاية «محمصة طن بن – البصرة» بحماية خصوصية جميع الأعضاء من باريستات وهوم باريستا ومحامص وأصحاب كافيهات.
    </p>
    <div className="space-y-2.5 text-xs sm:text-sm">
      <div className="p-3.5 rounded-xl bg-[#F6EDE0]">
        <strong className="text-[#8E1B1B] block mb-1">1. سرية رقم الهاتف:</strong>
        رقم هاتف ملفك الشخصي سري، ولا تراه إلا إدارة المجتمع ومحمصة طن بن وفق موافقتك. أما رقم التواصل الذي تكتبه في إعلان وظيفة أو بيع أو صفحة نشاطك التجاري فيظهر لمن يرى الإعلان.
      </div>
      <div className="p-3.5 rounded-xl bg-[#F6EDE0]">
        <strong className="text-[#8E1B1B] block mb-1">2. ضوابط الظهور للزوار:</strong>
        يمكن للزوار تصفح المحامص والمحاصيل والوصفات والكافيهات والمجهّزين وسوق المستعمل والدروس والفعاليات والمسابقات وقاموس القهوة والأدوات، بينما تبقى ملفات الأعضاء والمنشورات والوظائف والنشر والتقييم مخصصة للأعضاء المسجلين فقط.
      </div>
      <div className="p-3.5 rounded-xl bg-[#F6EDE0]">
        <strong className="text-[#8E1B1B] block mb-1">3. الأمان والحظر والإبلاغ:</strong>
        يمكنك الإبلاغ عن أي محتوى مخالف أو حظر أي مستخدم فوراً لإخفاء كافة منشوراته وتعليقاته وإعلاناته من حسابك.
      </div>
      <div className="p-3.5 rounded-xl bg-[#F6EDE0]">
        <strong className="text-[#8E1B1B] block mb-1">4. الموقع الجغرافي (الأقرب لي):</strong>
        عند الضغط على زر «الأقرب لي» يُستخدم موقعك محلياً داخل متصفحك فقط لحساب المسافات وعرض أقرب الكافيهات والمجهّزين، ولا يتم حفظه في قاعدة البيانات أو إرساله لأي جهة.
      </div>
    </div>
  </article>
);

/* ================= BLOCKED USERS ================= */
export const BlockedUsersScreen: React.FC = () => {
  const { blockedUserIds, members, unblockUser } = useApp();
  const blockedMembers = members.filter((m) => blockedUserIds.includes(m.id));

  return (
    <div className="space-y-3">
      <h2 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
        <UserX className="w-5 h-5 text-[#8E1B1B]" />
        قائمة المستخدمين المحظورين
      </h2>
      {blockedMembers.length === 0 ? (
        <EmptyState title="لا يوجد مستخدمون محظورون" description="عند حظر أي مستخدم، سيختفي محتواه فوراً ويمكنك إلغاء الحظر من هنا." />
      ) : (
        blockedMembers.map((m) => (
          <div key={m.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="font-heading text-sm font-bold">{m.fullName}</div>
              <div className="text-xs text-[#7A675C]">{m.category} · {m.governorate}</div>
            </div>
            <button
              type="button"
              onClick={() => unblockUser(m.id)}
              className="min-h-[44px] px-4 rounded-xl border border-[#8E1B1B] text-[#8E1B1B] text-xs font-semibold"
            >
              إلغاء الحظر
            </button>
          </div>
        ))
      )}
    </div>
  );
};
