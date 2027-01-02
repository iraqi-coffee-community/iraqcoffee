import type { CafeMenu, CafeMenuItem, CafeMenuSection } from '../types';
import { normalizeCafeSearchText } from './cafeFeaturesLogic';

export const MAX_MENU_SECTIONS = 15;
export const MAX_MENU_ITEMS = 150;
export const MENU_NAME_MIN = 2;
export const MENU_NAME_MAX = 80;
export const MENU_DESC_MAX = 200;
export const MENU_PRICE_MIN = 0;
export const MENU_PRICE_MAX = 1_000_000;
export const MENU_PHOTO_MAX_LENGTH = 2048;

export const CAFE_MENU_CONFLICT_ERROR_CODE = 'CAFE_MENU_CONFLICT';

/**
 * Sanitizes a menu item photo URL: accepts https:// ONLY (<= 2048 chars).
 * Rejects base64 data URLs, http://, javascript:, or relative paths.
 */
export function sanitizeMenuPhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('https://')) return '';
  if (trimmed.length > MENU_PHOTO_MAX_LENGTH) return '';
  return trimmed;
}

export function sanitizeMenuId(raw: unknown, fallbackPrefix: string, index: number): string {
  if (typeof raw === 'string') {
    const clean = raw.trim().slice(0, 64);
    if (clean.length >= 1) return clean;
  }
  return `${fallbackPrefix}_${index + 1}`;
}

export function isValidMenuName(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return trimmed.length >= MENU_NAME_MIN && trimmed.length <= MENU_NAME_MAX;
}

export function isValidMenuPrice(raw: unknown): raw is number {
  return (
    typeof raw === 'number' &&
    Number.isInteger(raw) &&
    raw >= MENU_PRICE_MIN &&
    raw <= MENU_PRICE_MAX
  );
}

/**
 * Sanitizes a raw Firestore `cafe_menus/{cafeId}` document on read:
 * - Caps sections to 15 and drops invalid section names (< 2 or > 80 chars)
 * - Caps items to 150 and drops invalid items (invalid name, description > 200, non-integer/out-of-range price, or missing sectionId)
 * - Strips non-https / base64 photos to ''
 */
export function sanitizeCafeMenuForRead(
  raw: Record<string, unknown>,
  cafeId: string,
  updatedAtIso = '',
  updatedAtMs = 0
): CafeMenu {
  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  const sections: CafeMenuSection[] = [];
  const sectionIds = new Set<string>();

  for (let i = 0; i < rawSections.length && sections.length < MAX_MENU_SECTIONS; i += 1) {
    const entry = rawSections[i];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    if (!isValidMenuName(rec.name)) continue;
    const id = sanitizeMenuId(rec.id, 'sec', i);
    if (sectionIds.has(id)) continue;
    sectionIds.add(id);
    sections.push({
      id,
      name: rec.name.trim(),
    });
  }

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: CafeMenuItem[] = [];
  const itemIds = new Set<string>();

  for (let i = 0; i < rawItems.length && items.length < MAX_MENU_ITEMS; i += 1) {
    const entry = rawItems[i];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const sectionId = typeof rec.sectionId === 'string' ? rec.sectionId.trim() : '';
    if (!sectionId || !sectionIds.has(sectionId)) continue;
    if (!isValidMenuName(rec.name)) continue;
    const descRaw = typeof rec.description === 'string' ? rec.description.trim() : '';
    if (descRaw.length > MENU_DESC_MAX) continue;
    const priceNum = typeof rec.priceIQD === 'number' ? rec.priceIQD : Number(rec.priceIQD);
    if (!isValidMenuPrice(priceNum)) continue;
    const id = sanitizeMenuId(rec.id, 'item', i);
    if (itemIds.has(id)) continue;
    itemIds.add(id);

    items.push({
      id,
      sectionId,
      name: rec.name.trim(),
      description: descRaw,
      priceIQD: priceNum,
      photo: sanitizeMenuPhotoUrl(rec.photo),
      available: rec.available !== false,
    });
  }

  return {
    cafeId: typeof raw.cafeId === 'string' && raw.cafeId.trim() ? raw.cafeId.trim() : cafeId,
    sections,
    items,
    updatedByUid: typeof raw.updatedByUid === 'string' ? raw.updatedByUid.trim() : '',
    updatedAt: updatedAtIso,
    updatedAtMs: Number.isFinite(updatedAtMs) ? updatedAtMs : 0,
  };
}

export type CafeMenuValidationResult =
  | { ok: true; sections: CafeMenuSection[]; items: CafeMenuItem[] }
  | { ok: false; error: string };

/**
 * Validates and normalizes sections & items before saving to Firestore `cafe_menus/{cafeId}`.
 */
export function validateCafeMenuForSave(
  sectionsInput: readonly CafeMenuSection[],
  itemsInput: readonly CafeMenuItem[]
): CafeMenuValidationResult {
  if (sectionsInput.length > MAX_MENU_SECTIONS) {
    return { ok: false, error: `الحد الأقصى للأقسام هو ${MAX_MENU_SECTIONS} قسماً.` };
  }
  if (itemsInput.length > MAX_MENU_ITEMS) {
    return { ok: false, error: `الحد الأقصى للمواد هو ${MAX_MENU_ITEMS} مادة.` };
  }

  const sections: CafeMenuSection[] = [];
  const sectionIds = new Set<string>();
  for (let i = 0; i < sectionsInput.length; i += 1) {
    const sec = sectionsInput[i];
    const name = (sec.name || '').trim();
    if (name.length < MENU_NAME_MIN || name.length > MENU_NAME_MAX) {
      return {
        ok: false,
        error: `اسم القسم رقم ${i + 1} يجب أن يكون بين ${MENU_NAME_MIN} و${MENU_NAME_MAX} حرفاً.`,
      };
    }
    const id = sanitizeMenuId(sec.id, 'sec', i);
    if (sectionIds.has(id)) {
      return { ok: false, error: `معرّف القسم مكرر: ${name}` };
    }
    sectionIds.add(id);
    sections.push({ id, name });
  }

  const items: CafeMenuItem[] = [];
  const itemIds = new Set<string>();
  for (let i = 0; i < itemsInput.length; i += 1) {
    const item = itemsInput[i];
    const name = (item.name || '').trim();
    if (name.length < MENU_NAME_MIN || name.length > MENU_NAME_MAX) {
      return {
        ok: false,
        error: `اسم المادة رقم ${i + 1} يجب أن يكون بين ${MENU_NAME_MIN} و${MENU_NAME_MAX} حرفاً.`,
      };
    }
    const description = (item.description || '').trim();
    if (description.length > MENU_DESC_MAX) {
      return {
        ok: false,
        error: `وصف «${name}» يتجاوز الحد الأقصى (${MENU_DESC_MAX} حرفاً).`,
      };
    }
    if (!sectionIds.has(item.sectionId)) {
      return {
        ok: false,
        error: `المادة «${name}» غير مرتبطة بقسم صالح.`,
      };
    }
    const priceIQD = Number(item.priceIQD);
    if (!isValidMenuPrice(priceIQD)) {
      return {
        ok: false,
        error: `سعر «${name}» يجب أن يكون رقماً صحيحاً بين 0 و 1,000,000 د.ع.`,
      };
    }
    const rawPhoto = (item.photo || '').trim();
    const photo = sanitizeMenuPhotoUrl(rawPhoto);
    if (rawPhoto && !photo) {
      return {
        ok: false,
        error: `رابط صورة «${name}» غير صالح (يُسمح بروابط https فقط).`,
      };
    }
    const id = sanitizeMenuId(item.id, 'item', i);
    if (itemIds.has(id)) {
      return { ok: false, error: `معرّف المادة مكرر: ${name}` };
    }
    itemIds.add(id);
    items.push({
      id,
      sectionId: item.sectionId,
      name,
      description,
      priceIQD,
      photo,
      available: item.available !== false,
    });
  }

  return { ok: true, sections, items };
}

/**
 * Builds the exact 5-key document payload required by firestore.rules v10 `isValidCafeMenu`.
 */
export function buildCafeMenuWritePayload<TTimestamp>(params: {
  cafeId: string;
  sections: CafeMenuSection[];
  items: CafeMenuItem[];
  updatedByUid: string;
  timestamp: TTimestamp;
}): {
  cafeId: string;
  sections: CafeMenuSection[];
  items: CafeMenuItem[];
  updatedByUid: string;
  updatedAt: TTimestamp;
} {
  return {
    cafeId: params.cafeId.trim(),
    sections: params.sections,
    items: params.items,
    updatedByUid: params.updatedByUid.trim(),
    updatedAt: params.timestamp,
  };
}

export function formatMenuPriceIQD(priceIQD: number, currencySuffix = 'د.ع'): string {
  const safe = Number.isFinite(priceIQD) ? Math.max(0, Math.round(priceIQD)) : 0;
  return `${safe.toLocaleString('en-US')} ${currencySuffix}`;
}

export function filterCafeMenuItems(
  items: readonly CafeMenuItem[],
  query: string,
  sectionId?: string | null
): CafeMenuItem[] {
  const q = normalizeCafeSearchText(query);
  return items.filter((item) => {
    if (sectionId && item.sectionId !== sectionId) return false;
    if (!q) return true;
    const hay = normalizeCafeSearchText(`${item.name} ${item.description}`);
    return hay.includes(q);
  });
}

export const CAFE_MENU_RESYNC_OWN_SENTINEL = -1;

/**
 * Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to Western digits (0-9).
 */
export function normalizeArabicDigits(raw: string): string {
  return (raw || '')
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٫،]/g, '.');
}

/**
 * Parses a price input string (supporting Arabic-Indic digits).
 * Empty string returns null (caller must require explicit entry before saving).
 */
export function parseMenuPriceInput(raw: string): number | null {
  const cleaned = normalizeArabicDigits(raw).replace(/[\s,]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+$/.test(cleaned)) return Number.NaN;
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : Number.NaN;
}

export function hasCafeMenuConflict(
  expectedUpdatedAtMs: number | null,
  remoteUpdatedAtMs: number | null,
  options?: { remoteUpdatedByUid?: string; currentUid?: string }
): boolean {
  // Previous save succeeded on this device, but post-save re-read failed:
  // If the remote doc was still last written by this same user, avoid a false self-conflict.
  if (expectedUpdatedAtMs === CAFE_MENU_RESYNC_OWN_SENTINEL) {
    if (
      options?.currentUid &&
      options?.remoteUpdatedByUid &&
      options.remoteUpdatedByUid === options.currentUid
    ) {
      return false;
    }
    return remoteUpdatedAtMs !== null && remoteUpdatedAtMs > 0;
  }
  if (expectedUpdatedAtMs === null) {
    return remoteUpdatedAtMs !== null && remoteUpdatedAtMs > 0;
  }
  if (remoteUpdatedAtMs === null) return false;
  return remoteUpdatedAtMs !== expectedUpdatedAtMs;
}

export function isCafeMenuConflictError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes(CAFE_MENU_CONFLICT_ERROR_CODE);
}

export function moveArrayItem<T>(list: readonly T[], fromIndex: number, direction: -1 | 1): T[] {
  const targetIndex = fromIndex + direction;
  if (fromIndex < 0 || fromIndex >= list.length || targetIndex < 0 || targetIndex >= list.length) {
    return [...list];
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(targetIndex, 0, moved);
  return copy;
}
