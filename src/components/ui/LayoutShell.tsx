import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Home,
  MessageSquare,
  RefreshCw,
  User,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isRtlLanguage } from '../../lib/i18n';
import { triggerForceAppUpdate } from '../../lib/pwaUpdateLogic';
import { MainTab } from '../../types';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator, PWAInstallButton, PWAUpdateBanner } from './PWAInstallUI';
import { AuthModal, ReportModal, ToastBanner } from './StateViews';
import { MemberCardModal } from './MemberCardModal';

interface LayoutShellProps {
  pageTitle: string;
  hasTopAlertBanner?: boolean;
  children: React.ReactNode;
}

const PULL_TRIGGER_PX = 54;

export const LayoutShell: React.FC<LayoutShellProps> = ({
  pageTitle,
  hasTopAlertBanner = false,
  children,
}) => {
  const {
    lang,
    t,
    route,
    canGoBack,
    goBack,
    navigate,
    selectMainTab,
    unreadNotificationsCount,
    roleMode,
    setAuthModalOpen,
    isRefreshing,
    refreshData,
    dataError,
    hasLoadedData,
    reloadData,
  } = useApp();

  const rtl = isRtlLanguage(lang);
  const BackIcon = rtl ? ArrowRight : ArrowLeft;

  const pullStartYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [forcingAppUpdate, setForcingAppUpdate] = useState(false);

  const handleForceAppUpdate = async () => {
    setForcingAppUpdate(true);
    try {
      await triggerForceAppUpdate();
    } catch {
      window.location.reload();
    }
  };

  const tabs: { id: MainTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: t.tabs.home, icon: Home },
    { id: 'recipes', label: t.tabs.recipes, icon: BookOpen },
    { id: 'community', label: t.tabs.community, icon: MessageSquare },
    { id: 'jobs', label: t.tabs.jobs, icon: Briefcase },
    { id: 'tools', label: t.tabs.tools, icon: Wrench },
  ];

  const handleProfileClick = () => {
    if (roleMode === 'guest') {
      setAuthModalOpen(true);
    } else {
      navigate({ name: 'profile' });
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (window.scrollY <= 0 && e.touches.length === 1) {
      pullStartYRef.current = e.touches[0].clientY;
    } else {
      pullStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (pullStartYRef.current === null || e.touches.length !== 1) return;
    if (window.scrollY > 0) {
      pullStartYRef.current = null;
      if (pullDistance > 0) setPullDistance(0);
      return;
    }
    const delta = e.touches[0].clientY - pullStartYRef.current;
    if (delta > 8) {
      setPullDistance(Math.min(84, Math.round((delta - 8) * 0.5)));
    } else if (pullDistance > 0) {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= PULL_TRIGGER_PX && !isRefreshing) {
      void refreshData();
    }
    pullStartYRef.current = null;
    setPullDistance(0);
  };

  const refreshLabel =
    lang === 'en' ? 'Refresh data' : lang === 'ku' ? 'نوێکردنەوەی داتا' : 'تحديث البيانات';

  const pullCopy =
    lang === 'en'
      ? { refreshing: 'Refreshing...', release: 'Release to refresh', pull: 'Pull to refresh' }
      : lang === 'ku'
      ? {
          refreshing: 'نوێکردنەوەی داتا...',
          release: 'بەریدە بۆ نوێکردنەوە',
          pull: 'ڕایبکێشە بۆ خوارەوە بۆ نوێکردنەوە',
        }
      : {
          refreshing: 'جاري تحديث البيانات...',
          release: 'أفلت للتحديث',
          pull: 'اسحب للأسفل للتحديث',
        };

  const dataErrCopy =
    lang === 'en'
      ? {
          title: 'Could not load data — please update the app',
          desc: 'A newer version of the app may be available, or the database connection failed temporarily.',
          updating: 'Updating...',
          updateBtn: 'Update App',
          retryBtn: 'Try Again',
          navAria: 'Primary navigation',
        }
      : lang === 'ku'
      ? {
          title: 'بارکردنی داتا سەرکەوتوو نەبوو، ئەپەکە نوێ بکەرەوە',
          desc: 'لەوانەیە وەشانێکی نوێتر هەبێت یان پەیوەندی بە بنکەدراوە کاتییەن پچڕابێت.',
          updating: 'نوێکردنەوە...',
          updateBtn: 'نوێکردنەوەی ئەپ',
          retryBtn: 'هەوڵدانەوە',
          navAria: 'ڕێنمایی سەرەکی',
        }
      : {
          title: 'تعذّر تحميل البيانات، حدّث التطبيق',
          desc: 'قد تكون هناك نسخة أحدث من التطبيق أو تعذّر الاتصال بقاعدة البيانات حالياً.',
          updating: 'جاري التحديث...',
          updateBtn: 'حدّث التطبيق',
          retryBtn: 'إعادة المحاولة',
          navAria: 'التنقل الرئيسي',
        };

  return (
    <div className="min-h-[100dvh] bg-[#F6EDE0] text-[#2A1A14] flex flex-col overflow-x-clip">
      {/* Compact Red Top Header (56px + top safe-area inset) */}
      <header
        className={`sticky top-0 z-30 bg-[#8E1B1B] text-[#FFFDF9] border-b border-[#6F1414] no-print ${
          hasTopAlertBanner ? 'safe-top-header-horizontal' : 'safe-top-header'
        }`}
      >
        <div className="max-w-[720px] mx-auto h-14 px-2.5 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {canGoBack ? (
              <button
                type="button"
                onClick={goBack}
                aria-label={t.common.back}
                data-testid="header-back-btn"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#6F1414] transition-colors shrink-0"
              >
                <BackIcon className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectMainTab('home')}
                aria-label={t.appName}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl shrink-0"
              >
                <BrandLogo size={38} />
              </button>
            )}
            <h1 className="font-heading text-base sm:text-lg font-bold truncate whitespace-nowrap">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={isRefreshing}
              aria-label={refreshLabel}
              title={refreshLabel}
              data-testid="header-refresh-btn"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#6F1414] transition-colors disabled:opacity-70"
            >
              <RefreshCw className={`w-[18px] h-[18px] ${isRefreshing ? 'animate-spin text-[#E8CFA0]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'notifications' })}
              aria-label={t.common.notifications}
              data-testid="header-notifications-btn"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#6F1414] transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C49A3F] text-[#2A1A14] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleProfileClick}
              aria-label={t.common.profile}
              data-testid="header-profile-btn"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#6F1414] transition-colors"
            >
              <User className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Centered max-w-720px Main Canvas with Pull-to-Refresh */}
      <main
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="flex-1 w-full max-w-[720px] mx-auto pt-4 safe-main-content"
      >
        {(pullDistance > 10 || isRefreshing) && (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-[#FFFDF9] border border-[#E6D8C6] py-2 px-3 text-xs font-semibold text-[#7A675C] shadow-xs transition-all no-print"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#8E1B1B] ${
                isRefreshing ? 'animate-spin' : pullDistance >= PULL_TRIGGER_PX ? 'rotate-180' : ''
              } transition-transform`}
            />
            <span>
              {isRefreshing
                ? pullCopy.refreshing
                : pullDistance >= PULL_TRIGGER_PX
                ? pullCopy.release
                : pullCopy.pull}
            </span>
          </div>
        )}

        {/* Rule 10ب.ج: Never render "0" or empty lists when Firestore read fails; show update prompt */}
        {dataError && !hasLoadedData ? (
          <div
            role="alert"
            data-testid="firestore-read-error-view"
            className="my-8 bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-6 text-center space-y-4 shadow-xs"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#8E1B1B]/10 text-[#8E1B1B] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-heading text-base font-bold text-[#2A1A14]">
                {dataErrCopy.title}
              </h2>
              <p className="text-xs text-[#7A675C] leading-relaxed">
                {dataErrCopy.desc}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleForceAppUpdate()}
                disabled={forcingAppUpdate}
                data-testid="firestore-error-update-btn"
                className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${forcingAppUpdate ? 'animate-spin' : ''}`} />
                <span>{forcingAppUpdate ? dataErrCopy.updating : dataErrCopy.updateBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void reloadData()}
                className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-sm font-medium hover:bg-[#F6EDE0]"
              >
                {dataErrCopy.retryBtn}
              </button>
            </div>
          </div>
        ) : (
          <>
            {dataError && (
              <div
                role="alert"
                data-testid="firestore-read-error-banner"
                className="mb-3 bg-[#FFFDF9] border border-[#8E1B1B]/40 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-[#8E1B1B] shrink-0" aria-hidden="true" />
                  <span className="text-xs sm:text-sm font-semibold text-[#2A1A14]">
                    {dataErrCopy.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleForceAppUpdate()}
                  disabled={forcingAppUpdate}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${forcingAppUpdate ? 'animate-spin' : ''}`} />
                  <span>{forcingAppUpdate ? dataErrCopy.updating : dataErrCopy.updateBtn}</span>
                </button>
              </div>
            )}
            {children}
          </>
        )}
      </main>

      {/* Fixed Bottom Tab Bar (62px height, 5 evenly distributed tabs) */}
      <nav
        aria-label={dataErrCopy.navAria}
        className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#E6D8C6] safe-bottom-nav no-print"
      >
        <div className="max-w-[720px] mx-auto grid grid-cols-5 h-[62px]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = route.name === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectMainTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-0.5 min-w-0 transition-colors ${
                  isActive
                    ? 'text-[#8E1B1B] font-semibold'
                    : 'text-[#7A675C] hover:text-[#2A1A14]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-tight truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <PWAUpdateBanner />
      <OfflineIndicator />
      <ToastBanner />
      <ReportModal />
      <AuthModal />
      <MemberCardModal />
    </div>
  );
};
