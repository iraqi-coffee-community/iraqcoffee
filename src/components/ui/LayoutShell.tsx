import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Home,
  MessageSquare,
  User,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isRtlLanguage } from '../../lib/i18n';
import { MainTab } from '../../types';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallUI';
import { AuthModal, ReportModal, ToastBanner } from './StateViews';
import { MemberCardModal } from './MemberCardModal';

interface LayoutShellProps {
  pageTitle: string;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({ pageTitle, children }) => {
  const {
    lang,
    t,
    activeTab,
    canGoBack,
    goBack,
    navigate,
    selectMainTab,
    unreadNotificationsCount,
    roleMode,
    setAuthModalOpen,
  } = useApp();

  const rtl = isRtlLanguage(lang);
  const BackIcon = rtl ? ArrowRight : ArrowLeft;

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

  return (
    <div className="min-h-screen bg-[#F6EDE0] text-[#2A1A14] flex flex-col">
      {/* Compact Red Top Header (56px) */}
      <header className="sticky top-0 z-30 bg-[#8E1B1B] text-[#FFFDF9] border-b border-[#6F1414] no-print">
        <div className="max-w-[720px] mx-auto h-14 px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {canGoBack ? (
              <button
                type="button"
                onClick={goBack}
                aria-label={t.common.back}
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

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => navigate({ name: 'notifications' })}
              aria-label={t.common.notifications}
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
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[#6F1414] transition-colors"
            >
              <User className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Centered max-w-720px Main Canvas */}
      <main className="flex-1 w-full max-w-[720px] mx-auto px-4 pt-4 pb-24">
        {children}
      </main>

      {/* Fixed Bottom Tab Bar (62px height, 5 evenly distributed tabs) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-md border-t border-[#E6D8C6] no-print"
      >
        <div className="max-w-[720px] mx-auto grid grid-cols-5 h-[62px]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id && !canGoBack;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectMainTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                  isActive
                    ? 'text-[#8E1B1B] font-semibold'
                    : 'text-[#7A675C] hover:text-[#2A1A14]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-tight whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
      <ToastBanner />
      <ReportModal />
      <AuthModal />
      <MemberCardModal />
    </div>
  );
};
