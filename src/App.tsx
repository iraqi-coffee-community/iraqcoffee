import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LayoutShell } from './components/ui/LayoutShell';
import { HomeScreen } from './components/screens/HomeScreen';
import { RecipesScreen } from './components/screens/RecipesScreen';
import { CommunityScreen } from './components/screens/CommunityScreen';
import { JobsScreen } from './components/screens/JobsScreen';
import { ToolsScreen } from './components/screens/ToolsScreen';
import { RoasteriesScreen } from './components/screens/RoasteriesScreen';
import { MarketScreen } from './components/screens/MarketScreen';
import { CafesScreen } from './components/screens/CafesScreen';
import { FavoritesScreen } from './components/screens/FavoritesScreen';
import { SuppliersScreen } from './components/screens/SuppliersScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { AdminScreen } from './components/screens/AdminScreen';
import { NotFoundScreen } from './components/screens/NotFoundScreen';
import { applyPageSeo } from './lib/seo';
import {
  BlockedUsersScreen,
  ConsultationsScreen,
  ContestsScreen,
  EventsScreen,
  GlossaryScreen,
  InviteScreen,
  JournalScreen,
  LeaderboardScreen,
  LessonsScreen,
  NotificationsScreen,
  PassportScreen,
  PremiumScreen,
  PrivacyPolicyScreen,
  TemplatesScreen,
} from './components/screens/ExtrasScreen';

const AppRouter: React.FC<{ hasTopAlertBanner?: boolean }> = ({ hasTopAlertBanner = false }) => {
  const { route, t, cafes, roasteries, lang } = useApp();

  useEffect(() => {
    applyPageSeo(route, { cafes, roasteries, lang });
  }, [route, cafes, roasteries, lang]);

  const getTitle = (): string => {
    switch (route.name) {
      case 'home':
        return t.appName;
      case 'recipes':
        return t.tabs.recipes;
      case 'community':
        return t.tabs.community;
      case 'jobs':
        return t.tabs.jobs;
      case 'tools':
        return t.tabs.tools;
      case 'roasteries':
        return t.sections.roasteries;
      case 'market':
        return t.sections.market;
      case 'cafes':
        return t.sections.cafes;
      case 'favorites':
        return t.sections.favorites;
      case 'suppliers':
        return t.sections.suppliers;
      case 'consultations':
        return t.sections.consultations;
      case 'events':
        return t.sections.events;
      case 'contests':
        return t.sections.contests;
      case 'lessons':
        return t.sections.lessons;
      case 'leaderboard':
        return t.sections.leaderboard;
      case 'premium':
        return t.sections.premium;
      case 'passport':
        return t.sections.passport;
      case 'journal':
        return t.sections.journal;
      case 'glossary':
        return t.sections.glossary;
      case 'templates':
        return t.sections.templates;
      case 'invite':
        return t.sections.invite;
      case 'notifications':
        return t.common.notifications;
      case 'profile':
        return t.common.profile;
      case 'privacy':
        return t.home.privacyPolicy;
      case 'blocked':
        return t.home.blockedUsers;
      case 'admin':
        return t.sections.admin;
      case 'not_found':
        return t.notFound.title;
    }
  };

  const renderScreen = () => {
    switch (route.name) {
      case 'home':
        return <HomeScreen />;
      case 'recipes':
        return (
          <RecipesScreen
            initialCropId={route.cropId}
            initialRecipeId={route.recipeId}
            initialGrinderId={route.grinderId}
            initialSubTab={route.subTab}
          />
        );
      case 'community':
        return <CommunityScreen initialSubTab={route.subTab} />;
      case 'jobs':
        return <JobsScreen initialSubTab={route.subTab} />;
      case 'tools':
        return <ToolsScreen initialSubTab={route.subTab} initialRecipeId={route.recipeId} />;
      case 'roasteries':
        return <RoasteriesScreen initialRoasteryId={route.roasteryId} initialCropId={route.cropId} />;
      case 'market':
        return <MarketScreen />;
      case 'cafes':
        return <CafesScreen initialCafeId={route.cafeId} initialSubView={route.subView} />;
      case 'favorites':
        return <FavoritesScreen />;
      case 'suppliers':
        return <SuppliersScreen initialSupplierId={route.supplierId} />;
      case 'consultations':
        return <ConsultationsScreen />;
      case 'events':
        return <EventsScreen />;
      case 'contests':
        return <ContestsScreen />;
      case 'lessons':
        return <LessonsScreen />;
      case 'leaderboard':
        return <LeaderboardScreen />;
      case 'premium':
        return <PremiumScreen />;
      case 'passport':
        return <PassportScreen />;
      case 'journal':
        return <JournalScreen />;
      case 'glossary':
        return <GlossaryScreen />;
      case 'templates':
        return <TemplatesScreen />;
      case 'invite':
        return <InviteScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'profile':
        return <ProfileScreen memberId={route.memberId} />;
      case 'privacy':
        return <PrivacyPolicyScreen />;
      case 'blocked':
        return <BlockedUsersScreen />;
      case 'admin':
        return <AdminScreen />;
      case 'not_found':
        return <NotFoundScreen />;
    }
  };

  return (
    <LayoutShell pageTitle={getTitle()} hasTopAlertBanner={hasTopAlertBanner}>
      {renderScreen()}
    </LayoutShell>
  );
};

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div
          role="alert"
          data-testid="maps-quota-banner"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 safe-top-banner text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppProvider>
        <AppRouter hasTopAlertBanner={mapsQuotaExceeded} />
      </AppProvider>
    </ErrorBoundary>
  );
}
