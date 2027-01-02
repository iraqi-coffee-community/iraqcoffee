import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { saveCafeMenuInCloud } from '../../data/firebaseSync';
import {
  formatMenuPriceIQD,
  isCafeMenuConflictError,
  MAX_MENU_ITEMS,
  MAX_MENU_SECTIONS,
  MENU_DESC_MAX,
  MENU_NAME_MAX,
  moveArrayItem,
  parseMenuPriceInput,
  sanitizeMenuPhotoUrl,
  validateCafeMenuForSave,
} from '../../lib/cafeMenuLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import type { Cafe, CafeMenu, CafeMenuItem, CafeMenuSection } from '../../types';

interface CafeMenuEditorProps {
  cafe: Cafe;
  initialMenu: CafeMenu | null;
  onSaved: (saved: CafeMenu) => void;
  onReloadLatest: () => Promise<CafeMenu | null>;
  onCancel: () => void;
}

interface MenuItemDraft extends Omit<CafeMenuItem, 'priceIQD'> {
  priceInput: string;
}

function toDraftItems(items: readonly CafeMenuItem[]): MenuItemDraft[] {
  return items.map((it) => ({
    id: it.id,
    sectionId: it.sectionId,
    name: it.name,
    description: it.description,
    priceInput: Number.isFinite(it.priceIQD) ? String(it.priceIQD) : '',
    photo: it.photo,
    available: it.available,
  }));
}

export const CafeMenuEditor: React.FC<CafeMenuEditorProps> = ({
  cafe,
  initialMenu,
  onSaved,
  onReloadLatest,
  onCancel,
}) => {
  const { firebaseUser, showToast, registerNavigationGuard, t } = useApp();

  const [sections, setSections] = useState<CafeMenuSection[]>(() =>
    initialMenu ? initialMenu.sections.map((s) => ({ ...s })) : []
  );
  const [items, setItems] = useState<MenuItemDraft[]>(() =>
    initialMenu ? toDraftItems(initialMenu.items) : []
  );
  const [expectedUpdatedAtMs, setExpectedUpdatedAtMs] = useState<number | null>(
    initialMenu ? initialMenu.updatedAtMs : null
  );
  const [dirty, setDirty] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [pendingDeleteSectionId, setPendingDeleteSectionId] = useState<string | null>(null);

  const pendingExitActionRef = useRef<(() => void) | null>(null);
  const dirtyHistoryPushedRef = useRef(false);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  // Browser tab-close protection when dirty
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  // App-wide navigation guard (Back to cafe, Top back button, Bottom nav bar)
  useEffect(() => {
    if (!dirty) {
      registerNavigationGuard(null);
      return;
    }
    registerNavigationGuard((proceed) => {
      if (!dirtyRef.current) return false;
      pendingExitActionRef.current = proceed;
      setConfirmExitOpen(true);
      return true;
    });
    return () => {
      registerNavigationGuard(null);
    };
  }, [dirty, registerNavigationGuard]);

  // Hardware / Browser Back button protection when dirty
  useEffect(() => {
    if (!dirty) {
      if (dirtyHistoryPushedRef.current) {
        dirtyHistoryPushedRef.current = false;
        if (window.history.state?.iqcMenuDirtyGuard) {
          try {
            window.history.back();
          } catch {
            // ignore
          }
        }
      }
      return;
    }

    if (!dirtyHistoryPushedRef.current) {
      dirtyHistoryPushedRef.current = true;
      try {
        window.history.pushState(
          { ...(window.history.state || {}), iqcMenuDirtyGuard: true },
          '',
          window.location.href
        );
      } catch {
        // ignore
      }
    }

    const onPopState = () => {
      if (!dirtyRef.current) return;
      dirtyHistoryPushedRef.current = false;
      pendingExitActionRef.current = () => {
        onCancel();
      };
      setConfirmExitOpen(true);
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [dirty, onCancel]);

  const stayInEditor = useCallback(() => {
    setConfirmExitOpen(false);
    pendingExitActionRef.current = null;
    if (dirtyRef.current && !dirtyHistoryPushedRef.current) {
      dirtyHistoryPushedRef.current = true;
      try {
        window.history.pushState(
          { ...(window.history.state || {}), iqcMenuDirtyGuard: true },
          '',
          window.location.href
        );
      } catch {
        // ignore
      }
    }
  }, []);

  const confirmLeaveWithoutSaving = useCallback(() => {
    dirtyRef.current = false;
    setDirty(false);
    setConfirmExitOpen(false);
    registerNavigationGuard(null);
    const action = pendingExitActionRef.current || onCancel;
    pendingExitActionRef.current = null;
    if (dirtyHistoryPushedRef.current && window.history.state?.iqcMenuDirtyGuard) {
      dirtyHistoryPushedRef.current = false;
      try {
        window.history.replaceState(
          { ...(window.history.state || {}), iqcMenuDirtyGuard: undefined },
          '',
          window.location.href
        );
      } catch {
        // ignore
      }
    }
    action();
  }, [onCancel, registerNavigationGuard]);

  const markDirty = () => {
    setDirty(true);
    setValidationError(null);
    setConflictOpen(false);
  };

  const addSection = () => {
    if (sections.length >= MAX_MENU_SECTIONS) return;
    const id = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setSections((prev) => [...prev, { id, name: '' }]);
    markDirty();
  };

  const updateSectionName = (id: string, name: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, name: name.slice(0, MENU_NAME_MAX) } : s))
    );
    markDirty();
  };

  const confirmDeleteSection = (id: string) => {
    setSections((prev) => prev.filter((s) => s.id !== id));
    setItems((prev) => prev.filter((it) => it.sectionId !== id));
    setPendingDeleteSectionId(null);
    markDirty();
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setSections((prev) => moveArrayItem(prev, index, direction));
    markDirty();
  };

  const addItemToSection = (sectionId: string) => {
    if (items.length >= MAX_MENU_ITEMS) return;
    const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setItems((prev) => [
      ...prev,
      {
        id,
        sectionId,
        name: '',
        description: '',
        priceInput: '',
        photo: '',
        available: true,
      },
    ]);
    markDirty();
  };

  const updateItem = (id: string, patch: Partial<MenuItemDraft>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    markDirty();
  };

  const deleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    markDirty();
  };

  const moveItemWithinSection = (sectionId: string, itemId: string, direction: -1 | 1) => {
    const sectionItems = items.filter((it) => it.sectionId === sectionId);
    const localIdx = sectionItems.findIndex((it) => it.id === itemId);
    if (localIdx < 0) return;
    const targetLocalIdx = localIdx + direction;
    if (targetLocalIdx < 0 || targetLocalIdx >= sectionItems.length) return;

    const otherItemId = sectionItems[targetLocalIdx].id;
    const globalIdxA = items.findIndex((it) => it.id === itemId);
    const globalIdxB = items.findIndex((it) => it.id === otherItemId);
    if (globalIdxA < 0 || globalIdxB < 0) return;

    const next = [...items];
    const tmp = next[globalIdxA];
    next[globalIdxA] = next[globalIdxB];
    next[globalIdxB] = tmp;
    setItems(next);
    markDirty();
  };

  const handleUploadItemPhoto = async (itemId: string, file: File) => {
    setUploadingItemId(itemId);
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'cafe',
        entityId: cafe.id,
      });
      const safeUrl = sanitizeMenuPhotoUrl(uploaded.url);
      if (!safeUrl) {
        showToast(t.cafeMenu.saveError, 'error');
        return;
      }
      updateItem(itemId, { photo: safeUrl });
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.cafeMenu.saveError, 'error');
    } finally {
      setUploadingItemId(null);
    }
  };

  const performSave = async (forceOverwrite = false) => {
    if (!firebaseUser) return;

    // Validate explicit price entry for every item before full validation
    const materializedItems: CafeMenuItem[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const draft = items[i];
      const parsedPrice = parseMenuPriceInput(draft.priceInput);
      const label = draft.name.trim() || `#${i + 1}`;
      if (parsedPrice === null) {
        setValidationError(`يرجى إدخال سعر «${label}» قبل الحفظ.`);
        setPreviewMode(false);
        return;
      }
      if (!Number.isInteger(parsedPrice)) {
        setValidationError(`سعر «${label}» يجب أن يكون رقماً صحيحاً بين 0 و 1,000,000 د.ع.`);
        setPreviewMode(false);
        return;
      }
      materializedItems.push({
        id: draft.id,
        sectionId: draft.sectionId,
        name: draft.name,
        description: draft.description,
        priceIQD: parsedPrice,
        photo: draft.photo,
        available: draft.available,
      });
    }

    const check = validateCafeMenuForSave(sections, materializedItems);
    if (!check.ok) {
      setValidationError(check.error);
      setPreviewMode(false);
      return;
    }

    setSaving(true);
    setValidationError(null);
    setConflictOpen(false);
    try {
      const saved = await saveCafeMenuInCloud({
        cafeId: cafe.id,
        sections: check.sections,
        items: check.items,
        updatedByUid: firebaseUser.uid,
        expectedUpdatedAtMs,
        forceOverwrite,
      });
      dirtyRef.current = false;
      setDirty(false);
      registerNavigationGuard(null);
      setExpectedUpdatedAtMs(saved.updatedAtMs);
      showToast(t.cafeMenu.savedToast);
      onSaved(saved);
    } catch (err) {
      if (isCafeMenuConflictError(err)) {
        setConflictOpen(true);
      } else {
        console.error('Failed to save cafe menu:', err);
        showToast(t.cafeMenu.saveError, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReloadAfterConflict = async () => {
    setSaving(true);
    const latest = await onReloadLatest();
    setSaving(false);
    setConflictOpen(false);
    if (latest) {
      setSections(latest.sections.map((s) => ({ ...s })));
      setItems(toDraftItems(latest.items));
      setExpectedUpdatedAtMs(latest.updatedAtMs);
      dirtyRef.current = false;
      setDirty(false);
    }
  };

  const requestExit = () => {
    if (dirty) {
      pendingExitActionRef.current = onCancel;
      setConfirmExitOpen(true);
      return;
    }
    onCancel();
  };

  const itemsBySection = useMemo(() => {
    const map = new Map<string, MenuItemDraft[]>();
    for (const sec of sections) {
      map.set(sec.id, []);
    }
    for (const item of items) {
      const bucket = map.get(item.sectionId);
      if (bucket) bucket.push(item);
    }
    return map;
  }, [sections, items]);

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void performSave(false)}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? t.cafeMenu.savingButton : t.cafeMenu.saveButton}</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4 text-[#8E1B1B]" />
            <span>{previewMode ? t.cafeMenu.backToEditButton : t.cafeMenu.previewButton}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={requestExit}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-white text-[#7A675C] text-xs font-semibold inline-flex items-center gap-1"
        >
          <X className="w-4 h-4" />
          <span>{t.common.cancel}</span>
        </button>
      </div>

      {/* Unsaved Exit Confirmation */}
      {confirmExitOpen && (
        <div
          role="alert"
          className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
        >
          <div className="text-xs sm:text-sm font-bold text-[#2A1A14]">{t.cafeMenu.unsavedTitle}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={stayInEditor}
              className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-bold"
            >
              {t.cafeMenu.unsavedStayButton}
            </button>
            <button
              type="button"
              onClick={confirmLeaveWithoutSaving}
              className="min-h-[44px] px-4 rounded-xl border border-[#8E1B1B]/40 bg-white text-[#8E1B1B] text-xs font-bold"
            >
              {t.cafeMenu.unsavedLeaveButton}
            </button>
          </div>
        </div>
      )}

      {/* Conflict Banner (remote edited from another device) */}
      {conflictOpen && (
        <div
          role="alert"
          className="bg-[#FFFDF9] border-2 border-[#8E1B1B] rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-start gap-2 text-[#8E1B1B]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-bold">{t.cafeMenu.conflictTitle}</div>
              <p className="text-xs text-[#2A1A14] leading-relaxed">{t.cafeMenu.conflictBody}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleReloadAfterConflict()}
              className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.cafeMenu.conflictReloadButton}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void performSave(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{t.cafeMenu.conflictOverwriteButton}</span>
            </button>
          </div>
        </div>
      )}

      {/* Validation Error */}
      {validationError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#8E1B1B]/10 border border-[#8E1B1B]/30 text-xs font-bold text-[#8E1B1B]"
        >
          {validationError}
        </div>
      )}

      {previewMode ? (
        /* Live Preview Before Saving */
        <div className="space-y-4">
          {sections.map((sec) => {
            const secItems = itemsBySection.get(sec.id) || [];
            return (
              <section
                key={sec.id}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                <h3 className="font-heading text-base font-bold text-[#8E1B1B] break-words">
                  <bdi dir="auto">{sec.name || '—'}</bdi>
                </h3>
                <div className="space-y-2.5">
                  {secItems.map((item) => {
                    const safePhoto = sanitizeMenuPhotoUrl(item.photo);
                    const parsedPrice = parseMenuPriceInput(item.priceInput);
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/45 flex items-start gap-3 ${
                          item.available ? '' : 'opacity-60'
                        }`}
                      >
                        {safePhoto && (
                          <img
                            src={safePhoto}
                            alt={item.name}
                            className="w-16 h-16 rounded-xl object-cover border border-[#E6D8C6] shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <span className="font-heading text-sm font-bold text-[#2A1A14] break-words">
                              <bdi dir="auto">{item.name || '—'}</bdi>
                            </span>
                            <span className="text-xs font-bold text-[#8E1B1B] tabular-nums shrink-0">
                              {parsedPrice !== null && Number.isInteger(parsedPrice)
                                ? formatMenuPriceIQD(parsedPrice, t.cafeMenu.currencySuffix)
                                : '—'}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-[#7A675C] break-words">{item.description}</p>
                          )}
                          {!item.available && (
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#8E1B1B]/15 text-[#8E1B1B] text-[11px] font-bold">
                              {t.cafeMenu.soldOutBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* Editor Mode */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#7A675C]">
              {t.cafeMenu.sectionsTitle} ({sections.length}/{MAX_MENU_SECTIONS}) · {t.cafeMenu.itemsTitle}{' '}
              ({items.length}/{MAX_MENU_ITEMS})
            </div>
            <button
              type="button"
              disabled={sections.length >= MAX_MENU_SECTIONS}
              onClick={addSection}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#2A1A14] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{t.cafeMenu.addSectionButton}</span>
            </button>
          </div>

          {sections.map((sec, secIdx) => {
            const secItems = itemsBySection.get(sec.id) || [];
            const isConfirmingDelete = pendingDeleteSectionId === sec.id;
            return (
              <section
                key={sec.id}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
              >
                {/* Section Header Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={sec.name}
                    maxLength={MENU_NAME_MAX}
                    onChange={(e) => updateSectionName(sec.id, e.target.value)}
                    placeholder={t.cafeMenu.sectionNamePlaceholder}
                    className="flex-1 min-w-[180px] min-h-[44px] rounded-xl border border-[#C49A3F] bg-white px-3 text-sm font-bold text-[#2A1A14]"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={secIdx === 0}
                      aria-label="نقل القسم لأعلى"
                      onClick={() => moveSection(secIdx, -1)}
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center text-[#2A1A14] disabled:opacity-40"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={secIdx === sections.length - 1}
                      aria-label="نقل القسم لأسفل"
                      onClick={() => moveSection(secIdx, 1)}
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center text-[#2A1A14] disabled:opacity-40"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="حذف القسم"
                      onClick={() => setPendingDeleteSectionId(sec.id)}
                      className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/35 bg-white flex items-center justify-center text-[#8E1B1B]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Section Delete Confirmation with item count */}
                {isConfirmingDelete && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#8E1B1B]/8 border border-[#8E1B1B]/30 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-[#8E1B1B]">
                      {`حذف القسم و${secItems.length} مادة؟`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => confirmDeleteSection(sec.id)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteSectionId(null)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-xs font-semibold"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {/* Section Items */}
                <div className="space-y-2.5">
                  {secItems.map((item, itemIdx) => {
                    const safePhoto = sanitizeMenuPhotoUrl(item.photo);
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={item.name}
                            maxLength={MENU_NAME_MAX}
                            onChange={(e) => updateItem(item.id, { name: e.target.value })}
                            placeholder={t.cafeMenu.itemNamePlaceholder}
                            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold text-[#2A1A14]"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            dir="ltr"
                            value={item.priceInput}
                            onChange={(e) => updateItem(item.id, { priceInput: e.target.value })}
                            placeholder={t.cafeMenu.itemPricePlaceholder}
                            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-bold text-[#2A1A14] tabular-nums text-left"
                          />
                        </div>

                        <textarea
                          rows={2}
                          maxLength={MENU_DESC_MAX}
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, {
                              description: e.target.value.slice(0, MENU_DESC_MAX),
                            })
                          }
                          placeholder={t.cafeMenu.itemDescPlaceholder}
                          className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs text-[#2A1A14]"
                        />

                        {/* Photo + Availability + Reorder + Delete */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              aria-pressed={item.available}
                              onClick={() => updateItem(item.id, { available: !item.available })}
                              className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border ${
                                item.available
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-[#8E1B1B]/10 text-[#8E1B1B] border-[#8E1B1B]/35'
                              }`}
                            >
                              {item.available
                                ? t.cafeMenu.availableToggle
                                : t.cafeMenu.soldOutToggle}
                            </button>

                            {safePhoto ? (
                              <div className="flex items-center gap-1.5">
                                <img
                                  src={safePhoto}
                                  alt={item.name}
                                  className="w-11 h-11 rounded-xl object-cover border border-[#E6D8C6]"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, { photo: '' })}
                                  className="min-h-[44px] px-2.5 rounded-xl border border-[#8E1B1B]/30 bg-white text-[11px] font-semibold text-[#8E1B1B]"
                                >
                                  {t.cafeMenu.removePhotoButton}
                                </button>
                              </div>
                            ) : (
                              <label className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
                                {uploadingItemId === item.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
                                ) : (
                                  <ImagePlus className="w-4 h-4 text-[#8E1B1B]" />
                                )}
                                <span>{t.cafeMenu.itemPhotoButton}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  disabled={uploadingItemId === item.id}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (file) void handleUploadItemPhoto(item.id, file);
                                  }}
                                  className="hidden"
                                />
                              </label>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={itemIdx === 0}
                              aria-label="نقل المادة لأعلى"
                              onClick={() => moveItemWithinSection(sec.id, item.id, -1)}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center text-[#2A1A14] disabled:opacity-40"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={itemIdx === secItems.length - 1}
                              aria-label="نقل المادة لأسفل"
                              onClick={() => moveItemWithinSection(sec.id, item.id, 1)}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center text-[#2A1A14] disabled:opacity-40"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="حذف المادة"
                              onClick={() => deleteItem(item.id)}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/35 bg-white flex items-center justify-center text-[#8E1B1B]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={items.length >= MAX_MENU_ITEMS}
                  onClick={() => addItemToSection(sec.id)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{t.cafeMenu.addItemButton}</span>
                </button>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
