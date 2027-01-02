import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Edit3,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchCafeMenuInCloud } from '../../data/firebaseSync';
import {
  filterCafeMenuItems,
  formatMenuPriceIQD,
  sanitizeMenuPhotoUrl,
} from '../../lib/cafeMenuLogic';
import { isCafeTeamLeaderForCafe } from '../../lib/cafeTeamLogic';
import type { Cafe, CafeMenu } from '../../types';
import { CafeMenuEditor } from './CafeMenuEditor';
import { CafeMenuQrModal } from './CafeMenuQrModal';

interface CafeMenuViewProps {
  cafe: Cafe;
  onBackToCafe: () => void;
}

export const CafeMenuView: React.FC<CafeMenuViewProps> = ({ cafe, onBackToCafe }) => {
  const { firebaseUser, hasAdminPerm, t } = useApp();

  const canManage = useMemo(() => {
    if (!firebaseUser) return false;
    if (hasAdminPerm('manage_cafes')) return true;
    return isCafeTeamLeaderForCafe(cafe, firebaseUser.uid);
  }, [cafe, firebaseUser, hasAdminPerm]);

  const [menu, setMenu] = useState<CafeMenu | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);

  const loadSeqRef = useRef(0);

  const loadMenu = useCallback(async (): Promise<CafeMenu | null> => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const fetched = await fetchCafeMenuInCloud(cafe.id);
      if (seq !== loadSeqRef.current) return null;
      setMenu(fetched);
      return fetched;
    } catch (err) {
      if (seq !== loadSeqRef.current) return null;
      console.error('Failed to load cafe menu:', err);
      setLoadError(t.cafeMenu.loadError);
      return null;
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [cafe.id, t.cafeMenu.loadError]);

  useEffect(() => {
    setMenu(null);
    setEditing(false);
    setSearchQuery('');
    setSelectedSectionId(null);
    void loadMenu();
  }, [loadMenu]);

  const filteredItems = useMemo(() => {
    if (!menu) return [];
    return filterCafeMenuItems(menu.items, searchQuery, selectedSectionId);
  }, [menu, searchQuery, selectedSectionId]);

  const visibleSections = useMemo(() => {
    if (!menu) return [];
    return menu.sections
      .filter((sec) => !selectedSectionId || sec.id === selectedSectionId)
      .map((sec) => ({
        section: sec,
        items: filteredItems.filter((it) => it.sectionId === sec.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [menu, selectedSectionId, filteredItems]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToCafe}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1.5"
        >
          <ArrowRight className="w-4 h-4 text-[#8E1B1B]" />
          <span>{t.cafeMenu.backToCafeButton}</span>
        </button>

        {canManage && !loadError && !loading && !editing && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414]"
            >
              {menu ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{menu ? t.cafeMenu.editMenuButton : t.cafeMenu.addMenuButton}</span>
            </button>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4 text-[#8E1B1B]" />
              <span>{t.cafeMenu.qrButton}</span>
            </button>
          </div>
        )}
      </div>

      {/* Cafe Title Banner */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-1">
        <h2 className="font-heading text-lg font-bold text-[#2A1A14] flex items-center gap-2 break-words">
          <BookOpen className="w-5 h-5 text-[#8E1B1B] shrink-0" />
          <span>
            {t.cafeMenu.pageTitlePrefix} <bdi dir="auto">{cafe.name}</bdi>
          </span>
        </h2>
        <p className="text-xs text-[#7A675C]">
          {cafe.governorate}
          {cafe.neighborhood ? ` · ${cafe.neighborhood}` : ''}
        </p>
      </section>

      {/* Loading */}
      {loading ? (
        <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#7A675C]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8E1B1B]" />
          <span>...</span>
        </div>
      ) : loadError ? (
        /* Load Error — NEVER treat as empty, NEVER allow saving over it */
        <section
          role="alert"
          className="bg-[#FFFDF9] border border-[#8E1B1B]/35 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#8E1B1B]">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadMenu()}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.common.retry}</span>
          </button>
        </section>
      ) : editing && canManage ? (
        <CafeMenuEditor
          cafe={cafe}
          initialMenu={menu}
          onSaved={(saved) => {
            setMenu(saved);
            setEditing(false);
          }}
          onReloadLatest={loadMenu}
          onCancel={() => setEditing(false)}
        />
      ) : !menu || (menu.sections.length === 0 && menu.items.length === 0) ? (
        /* Empty Menu State */
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#7A675C]">{t.cafeMenu.emptyVisitor}</p>
          {canManage && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t.cafeMenu.addMenuButton}</span>
            </button>
          )}
        </section>
      ) : (
        /* Customer Menu Viewer */
        <div className="space-y-4">
          {/* Sticky Section Tabs & Search */}
          <div className="sticky top-14 z-20 bg-[#F6EDE0]/95 backdrop-blur-xs py-2 space-y-2 border-b border-[#E6D8C6]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.cafeMenu.searchPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white ps-10 pe-10 text-xs sm:text-sm text-[#2A1A14]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={t.common.close}
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 -translate-y-1/2 end-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#7A675C]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {menu.sections.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  aria-pressed={selectedSectionId === null}
                  onClick={() => setSelectedSectionId(null)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border shrink-0 transition-colors ${
                    selectedSectionId === null
                      ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                      : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                  }`}
                >
                  {t.cafeMenu.allSections}
                </button>
                {menu.sections.map((sec) => {
                  const active = selectedSectionId === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedSectionId(active ? null : sec.id)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border shrink-0 transition-colors ${
                        active
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                      }`}
                    >
                      <bdi dir="auto">{sec.name}</bdi>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {visibleSections.length === 0 ? (
            <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center text-xs text-[#7A675C]">
              {t.cafeMenu.noSearchMatches}
            </div>
          ) : (
            visibleSections.map(({ section, items }) => (
              <section
                key={section.id}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                <h3 className="font-heading text-base font-bold text-[#8E1B1B] break-words">
                  <bdi dir="auto">{section.name}</bdi>
                </h3>

                <div className="divide-y divide-[#F0E4D3]">
                  {items.map((item) => {
                    const safePhoto = sanitizeMenuPhotoUrl(item.photo);
                    return (
                      <article
                        key={item.id}
                        className={`py-3 first:pt-0 last:pb-0 flex items-start gap-3 ${
                          item.available ? '' : 'opacity-60'
                        }`}
                      >
                        {safePhoto && (
                          <img
                            src={safePhoto}
                            alt={item.name}
                            loading="lazy"
                            decoding="async"
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-[#E6D8C6] shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h4 className="font-heading text-sm font-bold text-[#2A1A14] break-words">
                              <bdi dir="auto">{item.name}</bdi>
                            </h4>
                            <span className="text-xs sm:text-sm font-bold text-[#8E1B1B] tabular-nums shrink-0">
                              {formatMenuPriceIQD(item.priceIQD, t.cafeMenu.currencySuffix)}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-[#7A675C] leading-relaxed break-words">
                              {item.description}
                            </p>
                          )}
                          {!item.available && (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#8E1B1B]/15 text-[#8E1B1B] text-[11px] font-bold">
                              {t.cafeMenu.soldOutBadge}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      <CafeMenuQrModal cafe={cafe} open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
};
