import React, { useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Ban,
  BookMarked,
  BookOpenText,
  Calendar,
  ChevronLeft,
  Coffee,
  Crown,
  FileSpreadsheet,
  Flame,
  GraduationCap,
  HeartHandshake,
  LogIn,
  LogOut,
  MapPin,
  NotebookPen,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stamp,
  Store,
  Trophy,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatIQD, getLevelFromPoints, isMemberPremium, runGlobalSearch } from '../../lib/coffeeLogic';
import { Language, ScreenRoute } from '../../types';
import { AppImage } from '../ui/AppImage';
import { BrandLogo } from '../ui/BrandLogo';
import { PWAInstallCard } from '../ui/PWAInstallUI';

export const HomeScreen: React.FC = () => {
  const {
    t,
    lang,
    setLang,
    roleMode,
    setRoleMode,
    currentMember,
    members,
    crops,
    recipes,
    cafes,
    jobs,
    posts,
    events,
    contests,
    config,
    blockedUserIds,
    navigate,
    setAuthModalOpen,
    firebaseUser,
    signInWithGoogle,
    signOutCloud,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');

  const searchResults = useMemo(
    () => runGlobalSearch(searchQuery, { crops, recipes, members, cafes, jobs, posts }, roleMode, blockedUserIds),
    [searchQuery, crops, recipes, members, cafes, jobs, posts, roleMode, blockedUserIds]
  );

  const hasSearch = searchQuery.trim().length > 0;
  const totalSearchHits =
    searchResults.crops.length +
    searchResults.recipes.length +
    searchResults.members.length +
    searchResults.cafes.length +
    searchResults.jobs.length +
    searchResults.posts.length +
    searchResults.glossary.length;

  const baristaOfWeek = useMemo(
    () => members.find((m) => m.id === config.baristaOfTheWeekId) || members[0],
    [members, config.baristaOfTheWeekId]
  );

  const activeContest = useMemo(() => contests.find((c) => c.active) || contests[0], [contests]);
  const levelInfo = currentMember ? getLevelFromPoints(currentMember.points) : null;

  const sectionTiles: {
    id: string;
    label: string;
    route: ScreenRoute;
    icon: React.ComponentType<{ className?: string }>;
    accent?: boolean;
  }[] = [
    { id: 'roasteries', label: t.sections.roasteries, route: { name: 'roasteries' }, icon: Flame, accent: true },
    { id: 'market', label: t.sections.market, route: { name: 'market' }, icon: ShoppingBag },
    { id: 'cafes', label: t.sections.cafes, route: { name: 'cafes' }, icon: Store },
    { id: 'suppliers', label: t.sections.suppliers, route: { name: 'suppliers' }, icon: Truck },
    { id: 'consultations', label: t.sections.consultations, route: { name: 'consultations' }, icon: HeartHandshake },
    { id: 'events', label: t.sections.events, route: { name: 'events' }, icon: Calendar },
    { id: 'contests', label: t.sections.contests, route: { name: 'contests' }, icon: Trophy },
    { id: 'lessons', label: t.sections.lessons, route: { name: 'lessons' }, icon: GraduationCap },
    { id: 'leaderboard', label: t.sections.leaderboard, route: { name: 'leaderboard' }, icon: Award },
    { id: 'premium', label: t.sections.premium, route: { name: 'premium' }, icon: Crown },
    { id: 'passport', label: t.sections.passport, route: { name: 'passport' }, icon: Stamp },
    { id: 'journal', label: t.sections.journal, route: { name: 'journal' }, icon: NotebookPen },
    { id: 'glossary', label: t.sections.glossary, route: { name: 'glossary' }, icon: BookOpenText },
    { id: 'templates', label: t.sections.templates, route: { name: 'templates' }, icon: FileSpreadsheet },
    { id: 'invite', label: t.sections.invite, route: { name: 'invite' }, icon: Share2 },
  ];

  if (roleMode === 'admin') {
    sectionTiles.unshift({
      id: 'admin',
      label: t.sections.admin,
      route: { name: 'admin' },
      icon: ShieldCheck,
      accent: true,
    });
  }

  return (
    <div className="space-y-5">
      {/* Global Search Bar */}
      <section aria-label="البحث الشامل" className="relative">
        <label htmlFor="global-search-input" className="sr-only">
          {t.home.searchPlaceholder}
        </label>
        <div className="relative flex items-center">
          <Search className="w-5 h-5 text-[#7A675C] absolute start-3.5 pointer-events-none" aria-hidden="true" />
          <input
            id="global-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="w-full min-h-[48px] rounded-2xl bg-[#FFFDF9] border border-[#E6D8C6] ps-11 pe-10 text-sm text-[#2A1A14] placeholder:text-[#7A675C] focus:border-[#8E1B1B]"
          />
          {hasSearch && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
              className="absolute end-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#7A675C] hover:text-[#2A1A14]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Search Dropdown */}
        {hasSearch && (
          <div className="mt-2 bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4 shadow-sm">
            {totalSearchHits === 0 ? (
              <p className="text-sm text-[#7A675C] text-center py-3">
                لا توجد نتائج مطابقة لـ «{searchQuery}».
              </p>
            ) : (
              <>
                {searchResults.crops.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">المحاصيل ({searchResults.crops.length})</h3>
                    {searchResults.crops.slice(0, 4).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => navigate({ name: 'roasteries', roasteryId: c.roasteryId, cropId: c.id })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start transition-colors"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#2A1A14]">{c.name}</div>
                          <div className="text-xs text-[#7A675C]">{c.origin} · {c.process}</div>
                        </div>
                        <span className="text-xs font-bold text-[#8E1B1B] tabular-nums">{formatIQD(c.priceIQD)}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.recipes.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">الوصفات ({searchResults.recipes.length})</h3>
                    {searchResults.recipes.slice(0, 3).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => navigate({ name: 'recipes', cropId: r.cropId })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start"
                      >
                        <span className="text-sm font-medium text-[#2A1A14] truncate">{r.title}</span>
                        <span className="text-xs text-[#7A675C] shrink-0">{r.method}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.members.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">الأعضاء ({searchResults.members.length})</h3>
                    {searchResults.members.slice(0, 3).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => navigate({ name: 'profile', memberId: m.id })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#2A1A14]">{m.fullName}</div>
                          <div className="text-xs text-[#7A675C]">{m.category} · {m.governorate}</div>
                        </div>
                        <span className="text-xs text-[#C49A3F] font-mono">{m.memberNumber}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.cafes.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">الكافيهات ({searchResults.cafes.length})</h3>
                    {searchResults.cafes.slice(0, 3).map((cf) => (
                      <button
                        key={cf.id}
                        type="button"
                        onClick={() => navigate({ name: 'cafes', cafeId: cf.id })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start"
                      >
                        <span className="text-sm font-medium text-[#2A1A14]">{cf.name}</span>
                        <span className="text-xs text-[#7A675C]">{cf.governorate}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.jobs.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">الوظائف ({searchResults.jobs.length})</h3>
                    {searchResults.jobs.slice(0, 3).map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => navigate({ name: 'jobs', subTab: j.type === 'shift' ? 'shifts' : 'openings' })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start"
                      >
                        <span className="text-sm font-medium text-[#2A1A14]">{j.title}</span>
                        <span className="text-xs text-[#7A675C]">{j.governorate}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.posts.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">المنشورات ({searchResults.posts.length})</h3>
                    {searchResults.posts.slice(0, 2).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => navigate({ name: 'community', subTab: 'posts' })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] text-start text-sm text-[#2A1A14] line-clamp-1"
                      >
                        {p.content}
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.glossary.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#7A675C]">قاموس القهوة ({searchResults.glossary.length})</h3>
                    {searchResults.glossary.slice(0, 3).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => navigate({ name: 'glossary' })}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl hover:bg-[#F6EDE0] flex items-center justify-between text-start"
                      >
                        <span className="text-sm font-medium text-[#2A1A14]">{g.termAr}</span>
                        <span className="text-xs text-[#7A675C]">{g.termEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Greeting Card (Focal Anchor) */}
      <section className="rounded-2xl bg-gradient-to-br from-[#8E1B1B] to-[#6F1414] text-[#FFFDF9] p-5 border border-[#C49A3F]/40">
        {currentMember && levelInfo ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs text-[#E8CFA0] font-medium">{t.sponsorLine}</p>
                <h2 className="font-heading text-xl font-bold flex items-center gap-1.5 flex-wrap">
                  <span>هلا {currentMember.fullName}</span>
                  {currentMember.verified && <BadgeCheck className="w-5 h-5 text-[#C49A3F]" aria-label="موثّق" />}
                </h2>
                <p className="text-xs text-[#F6EDE0]/90">
                  {currentMember.category} · {currentMember.governorate} ·{' '}
                  <span className="font-mono text-[#E8CFA0]">{currentMember.memberNumber}</span>
                </p>
              </div>
              <BrandLogo size={54} className="shrink-0" />
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-[#F6EDE0]">
                <span>
                  {t.home.level}: <strong className="text-[#E8CFA0]">{levelInfo.level}</strong>
                </span>
                <span className="tabular-nums font-semibold">
                  {currentMember.points} {t.home.points}
                  {levelInfo.nextThreshold ? ` / ${levelInfo.nextThreshold}` : ''}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full bg-[#C49A3F] rounded-full transition-all"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate({ name: 'profile' })}
                className="min-h-[48px] px-4 rounded-xl bg-[#FFFDF9] text-[#8E1B1B] text-sm font-semibold hover:bg-[#F6EDE0] transition-colors"
              >
                بطاقة العضوية الرقمية
              </button>
              <button
                type="button"
                onClick={() => navigate({ name: 'roasteries', roasteryId: 'r-tonbon' })}
                className="min-h-[48px] px-4 rounded-xl border border-[#C49A3F]/60 text-[#FFFDF9] text-sm font-medium hover:bg-white/10 transition-colors"
              >
                محاصيل طن بن
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs text-[#E8CFA0]">{t.sponsorLine}</p>
                <h2 className="font-heading text-xl font-bold">{t.home.guestWelcome}</h2>
                <p className="text-xs text-[#F6EDE0]/90 leading-relaxed">
                  تصفح محاصيل المحامص العراقية والوصفات مجاناً، أو سجّل لتحصل على بطاقة عضوية IQC وخصومات محمصة طن بن.
                </p>
              </div>
              <BrandLogo size={56} className="shrink-0" />
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-sm font-bold hover:bg-[#d4aa4f] transition-colors"
            >
              {t.home.signUpNow}
            </button>
          </div>
        )}
      </section>

      {/* Barista of the Week */}
      {baristaOfWeek && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C49A3F]" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-[#2A1A14]">{t.home.baristaOfWeek}</h2>
            </div>
            <span className="text-xs text-[#7A675C]">برعاية محمصة طن بن</span>
          </div>

          <button
            type="button"
            onClick={() =>
              roleMode === 'guest'
                ? setAuthModalOpen(true)
                : navigate({ name: 'profile', memberId: baristaOfWeek.id })
            }
            className="w-full text-start flex items-center gap-3.5 p-2 -mx-2 rounded-xl hover:bg-[#F6EDE0]/70 transition-colors"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#8E1B1B] text-[#FFFDF9] font-heading font-bold text-xl flex items-center justify-center shrink-0 border-2 border-[#C49A3F]">
              {baristaOfWeek.fullName.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-heading font-bold text-[#2A1A14]">{baristaOfWeek.fullName}</span>
                {baristaOfWeek.verified && <BadgeCheck className="w-4 h-4 text-[#8E1B1B]" aria-label="موثّق" />}
                {isMemberPremium(baristaOfWeek) && <Crown className="w-4 h-4 text-[#C49A3F]" aria-label="مميز" />}
              </div>
              <p className="text-xs text-[#7A675C]">
                {baristaOfWeek.workplace || baristaOfWeek.category} · {baristaOfWeek.governorate}
              </p>
              <p className="text-xs text-[#2A1A14]/85 mt-1 line-clamp-2">{config.baristaOfTheWeekNote}</p>
            </div>
            <ChevronLeft className="w-5 h-5 text-[#7A675C] shrink-0 rtl:rotate-0 ltr:rotate-180" aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Current Contest & Upcoming Events */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {activeContest && (
          <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden flex flex-col">
            <AppImage
              src={activeContest.bannerImage}
              alt={activeContest.title}
              className="w-full h-36 object-cover"
              fallbackTitle={activeContest.title}
            />
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-[#8E1B1B] font-semibold mb-1">
                  <Trophy className="w-4 h-4 text-[#C49A3F]" aria-hidden="true" />
                  <span>{t.home.currentContest}</span>
                </div>
                <h3 className="font-heading text-sm font-bold text-[#2A1A14] leading-snug">
                  {activeContest.title}
                </h3>
                <p className="text-xs text-[#7A675C] mt-1">{activeContest.prize}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate({ name: 'contests' })}
                className="w-full min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] transition-colors"
              >
                شارك أو صوّت الآن ({activeContest.entries.length} مشاركات)
              </button>
            </div>
          </section>
        )}

        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
                <h2 className="font-heading text-sm font-bold text-[#2A1A14]">{t.home.upcomingEvents}</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate({ name: 'events' })}
                className="text-xs font-semibold text-[#8E1B1B] hover:underline min-h-[36px] px-1"
              >
                {t.home.viewAll}
              </button>
            </div>

            <div className="divide-y divide-[#E6D8C6]/70">
              {events.slice(0, 3).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigate({ name: 'events' })}
                  className="w-full py-2.5 text-start hover:bg-[#F6EDE0]/50 rounded-lg px-1 transition-colors"
                >
                  <div className="text-sm font-semibold text-[#2A1A14] line-clamp-1">{ev.title}</div>
                  <div className="text-xs text-[#7A675C] flex items-center gap-2 mt-0.5 tabular-nums">
                    <span>{ev.date}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <MapPin className="w-3 h-3" aria-hidden="true" />
                      {ev.governorate}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* All Sections Grid ("كل الأقسام") */}
      <section aria-labelledby="all-sections-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="all-sections-heading" className="font-heading text-base font-bold text-[#2A1A14]">
            {t.home.allSections}
          </h2>
          <span className="text-xs text-[#7A675C]">{sectionTiles.length} قسماً</span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {sectionTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => navigate(tile.route)}
                className={`min-h-[92px] rounded-2xl p-3 border flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                  tile.accent
                    ? 'bg-[#8E1B1B] text-[#FFFDF9] border-[#6F1414] hover:bg-[#6F1414]'
                    : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F] hover:bg-[#FFFDF9]'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    tile.accent ? 'bg-white/15 text-[#E8CFA0]' : 'bg-[#F6EDE0] text-[#8E1B1B]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="text-xs font-semibold leading-tight">{tile.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Settings Card: Language, Demo Role Switch, Privacy Policy, Blocked Users */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#2A1A14]">{t.home.settings}</h2>

        {/* Language Switcher */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#7A675C]">{t.home.languageLabel}</span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { code: 'ar', label: 'العربية' },
                { code: 'ku', label: 'کوردی' },
                { code: 'en', label: 'English' },
              ] as { code: Language; label: string }[]
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`min-h-[48px] rounded-xl text-sm font-semibold border transition-colors ${
                  lang === item.code
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Demo Mode Switch */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#7A675C]">{t.home.demoModeLabel}</span>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setRoleMode('guest')}
              className={`min-h-[48px] px-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-center gap-1 ${
                roleMode === 'guest'
                  ? 'bg-[#2A1A14] text-white border-[#2A1A14]'
                  : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6]'
              }`}
            >
              <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.common.guestMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setRoleMode('member')}
              className={`min-h-[48px] px-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-center gap-1 ${
                roleMode === 'member'
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6]'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.common.memberMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setRoleMode('admin')}
              className={`min-h-[48px] px-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors flex items-center justify-center gap-1 ${
                roleMode === 'admin'
                  ? 'bg-[#C49A3F] text-[#2A1A14] border-[#C49A3F]'
                  : 'bg-[#F6EDE0]/60 text-[#2A1A14] border-[#E6D8C6]'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.common.adminMode}</span>
            </button>
          </div>
          {roleMode === 'admin' && (
            <button
              type="button"
              onClick={() => navigate({ name: 'admin' })}
              className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <span>{t.sections.admin}</span>
            </button>
          )}
        </div>

        {/* Cloud Sync / Google Account */}
        <div className="space-y-2 border-t border-[#E6D8C6] pt-3">
          <span className="block text-xs font-semibold text-[#7A675C]">{t.common.cloudAccount}</span>
          {firebaseUser ? (
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#F6EDE0]/70 border border-[#E6D8C6]">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#2A1A14] truncate">
                  {firebaseUser.displayName || firebaseUser.email}
                </div>
                {firebaseUser.email && (
                  <div className="text-xs text-[#7A675C] truncate" dir="ltr">
                    {firebaseUser.email}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => signOutCloud()}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#8E1B1B] text-[#8E1B1B] text-xs font-semibold hover:bg-[#8E1B1B]/5 flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{t.common.signOut}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="w-full min-h-[48px] rounded-xl border border-[#C49A3F] bg-[#F6EDE0]/60 text-[#2A1A14] text-sm font-semibold hover:bg-[#F6EDE0] transition-colors flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
              <span>{t.common.googleSignIn}</span>
            </button>
          )}
        </div>

        {/* Install App on Android & iPhone (PWA) */}
        <div className="border-t border-[#E6D8C6] pt-3">
          <PWAInstallCard />
        </div>

        {/* Links: Privacy & Blocked */}
        <div className="divide-y divide-[#E6D8C6] border-t border-[#E6D8C6] pt-1">
          <button
            type="button"
            onClick={() => navigate({ name: 'privacy' })}
            className="w-full min-h-[48px] flex items-center justify-between text-sm text-[#2A1A14] hover:text-[#8E1B1B]"
          >
            <span className="inline-flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-[#7A675C]" aria-hidden="true" />
              {t.home.privacyPolicy}
            </span>
            <ChevronLeft className="w-4 h-4 text-[#7A675C] rtl:rotate-0 ltr:rotate-180" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate({ name: 'blocked' })}
            className="w-full min-h-[48px] flex items-center justify-between text-sm text-[#2A1A14] hover:text-[#8E1B1B]"
          >
            <span className="inline-flex items-center gap-2">
              <Ban className="w-4 h-4 text-[#7A675C]" aria-hidden="true" />
              {t.home.blockedUsers} ({blockedUserIds.length})
            </span>
            <ChevronLeft className="w-4 h-4 text-[#7A675C] rtl:rotate-0 ltr:rotate-180" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
};
