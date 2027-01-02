import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Heart,
  Loader2,
  LogIn,
  RefreshCw,
  Store,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isValidIraqCoords } from '../../config/mapConfig';
import {
  computeCafeTriedMembersCount,
  computeCafeWeightedScore,
} from '../../lib/coffeeLogic';
import {
  CAFES_DIRECTORY_LOAD_ERROR_MESSAGE,
  getFavoritesDirectoryStatus,
  resolveSavedCafesList,
  SAVED_CAFES_LOAD_ERROR_MESSAGE,
} from '../../lib/favoritesLogic';
import { CafeCard } from '../cafes/CafeCard';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';

export const FavoritesScreen: React.FC = () => {
  const {
    cafes,
    publicLoading,
    hasLoadedData,
    dataError,
    reloadData,
    journalEntries,
    passportStamps,
    firebaseUser,
    authReady,
    savedCafes,
    savedCafesLoading,
    savedCafesError,
    retryLoadSavedCafes,
    isCafeSaved,
    isCafeFavoriteSaving,
    toggleFavoriteCafe,
    setAuthModalOpen,
    navigate,
    goBack,
  } = useApp();

  const resolvedItems = useMemo(
    () => resolveSavedCafesList(savedCafes, cafes),
    [savedCafes, cafes]
  );

  const directoryStatus = getFavoritesDirectoryStatus({
    savedCount: savedCafes.length,
    cafesCount: cafes.length,
    cafesLoading: publicLoading.cafes,
    dataError,
    hasLoadedData,
  });

  const isLoadingFavorites =
    !authReady ||
    (Boolean(firebaseUser) &&
      (savedCafesLoading || (!savedCafesError && directoryStatus === 'loading')));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goBack}
          className="min-h-[44px] px-3 rounded-xl bg-[#FFFDF9] border border-[#E6D8C6] text-xs font-bold text-[#2A1A14] hover:border-[#C49A3F] inline-flex items-center gap-1.5"
        >
          <ArrowRight className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
          <span>رجوع</span>
        </button>

        {firebaseUser && !isLoadingFavorites && !savedCafesError && directoryStatus === 'ready' && (
          <span className="text-xs font-bold text-[#7A675C] tabular-nums">
            {resolvedItems.length} {resolvedItems.length === 1 ? 'كافيه محفوظ' : 'كافيهات محفوظة'}
          </span>
        )}
      </div>

      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#8E1B1B]/10 border border-[#8E1B1B]/20 flex items-center justify-center shrink-0">
          <Heart className="w-5 h-5 fill-[#8E1B1B] text-[#8E1B1B]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="font-heading text-base font-bold text-[#2A1A14]">مفضلتي</h2>
          <p className="text-xs text-[#7A675C]">
            قائمتك الخاصة بالكافيهات المحفوظة — لا تظهر إلا لك.
          </p>
        </div>
      </section>

      {isLoadingFavorites ? (
        <div className="space-y-3" aria-live="polite" aria-busy="true">
          <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-[#7A675C]">
            <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" aria-hidden="true" />
            <span>جارٍ تحميل مفضلتك...</span>
          </div>
          <PublicListSkeleton variant="cafes" count={3} />
        </div>
      ) : !firebaseUser ? (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F6EDE0] border border-[#E6D8C6] flex items-center justify-center">
            <Heart className="w-6 h-6 text-[#8E1B1B]" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-base font-bold text-[#2A1A14]">
            سجّل دخولك لعرض مفضلتك
          </h3>
          <p className="text-xs text-[#7A675C] max-w-sm mx-auto leading-relaxed">
            احفظ الكافيهات التي تحب زيارتها لتجدها بسهولة في أي وقت ومن أي جهاز.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center justify-center gap-1.5"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>تسجيل الدخول</span>
          </button>
        </section>
      ) : savedCafesError ? (
        <section
          role="alert"
          data-testid="favorites-load-error"
          className="bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-6 text-center space-y-3"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#8E1B1B]/10 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-[#8E1B1B]" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-base font-bold text-[#2A1A14]">
            {SAVED_CAFES_LOAD_ERROR_MESSAGE}
          </h3>
          <p className="text-xs text-[#7A675C] max-w-sm mx-auto leading-relaxed">
            تحقق من اتصالك بالإنترنت ثم أعد المحاولة.
          </p>
          <button
            type="button"
            onClick={() => {
              void retryLoadSavedCafes();
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </section>
      ) : directoryStatus === 'error' ? (
        <section
          role="alert"
          data-testid="favorites-directory-error"
          className="bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-6 text-center space-y-3"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#8E1B1B]/10 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-[#8E1B1B]" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-base font-bold text-[#2A1A14]">
            {CAFES_DIRECTORY_LOAD_ERROR_MESSAGE}
          </h3>
          <p className="text-xs text-[#7A675C] max-w-sm mx-auto leading-relaxed">
            قائمتك محفوظة لكن تعذّر تحميل بيانات الكافيهات حالياً.
          </p>
          <button
            type="button"
            onClick={() => {
              void reloadData();
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </section>
      ) : resolvedItems.length === 0 ? (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F6EDE0] border border-[#E6D8C6] flex items-center justify-center">
            <Heart className="w-6 h-6 text-[#7A675C]" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-base font-bold text-[#2A1A14]">
            ما ضفت أي كافيه بعد
          </h3>
          <p className="text-xs text-[#7A675C] max-w-sm mx-auto leading-relaxed">
            اضغط على زر «المفضلة» في أي كافيه ليظهر هنا فوراً.
          </p>
          <button
            type="button"
            onClick={() => navigate({ name: 'cafes' })}
            className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center justify-center gap-1.5"
          >
            <Store className="w-4 h-4" aria-hidden="true" />
            <span>تصفح الكافيهات</span>
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {resolvedItems.map((item) => {
            if (item.status === 'unavailable') {
              const removing = isCafeFavoriteSaving(item.entry.cafeId);
              return (
                <div
                  key={item.entry.cafeId}
                  data-testid={`unavailable-favorite-${item.entry.cafeId}`}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#2A1A14]">هذا الكافيه لم يعد متاحاً</p>
                    <p className="text-xs text-[#7A675C] mt-0.5">
                      ربما تم إخفاؤه أو حذفه من الدليل.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={removing}
                    aria-busy={removing}
                    onClick={() => toggleFavoriteCafe(item.entry.cafeId)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#8E1B1B]/35 bg-[#8E1B1B]/5 text-[#8E1B1B] text-xs font-bold hover:bg-[#8E1B1B]/10 inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>إزالة</span>
                  </button>
                </div>
              );
            }

            const { cafe } = item;
            const stats = computeCafeWeightedScore(cafe.ratings);
            const tried = computeCafeTriedMembersCount(cafe, passportStamps, journalEntries);
            const hasValidLocation = isValidIraqCoords(cafe.lat, cafe.lng);

            return (
              <CafeCard
                key={cafe.id}
                cafe={cafe}
                stats={stats}
                triedCount={tried.uniqueMembersCount}
                hasValidLocation={hasValidLocation}
                isSaved={isCafeSaved(cafe.id)}
                isSavingFavorite={isCafeFavoriteSaving(cafe.id)}
                onOpen={(id) => navigate({ name: 'cafes', cafeId: id })}
                onToggleFavorite={(id) => {
                  void toggleFavoriteCafe(id);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
