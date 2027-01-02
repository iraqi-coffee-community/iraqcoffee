import type { Cafe, SavedCafeEntry } from '../types';

export const UNVERIFIED_FAVORITE_EMAIL_MESSAGE = 'أكد بريدك حتى تحفظ الكافيهات';
export const UNAVAILABLE_SAVED_CAFE_MESSAGE = 'هذا الكافيه لم يعد متاحاً';
export const EMPTY_FAVORITES_MESSAGE = 'ما ضفت أي كافيه بعد';

export interface SavedCafeWritePayload<TTimestamp = unknown> {
  ownerUid: string;
  cafeId: string;
  createdAt: TTimestamp;
}

/**
 * Builds the exact 3-field Firestore payload required by `isValidSavedCafe`:
 * ONLY `ownerUid`, `cafeId`, `createdAt` (no extra keys).
 */
export function buildSavedCafePayload<TTimestamp>(
  ownerUid: string,
  cafeId: string,
  createdAt: TTimestamp
): SavedCafeWritePayload<TTimestamp> {
  return {
    ownerUid,
    cafeId,
    createdAt,
  };
}

/**
 * Matches `firestore.rules` `isVerifiedUser()`:
 * verified email OR verified phone number (>= 8 chars).
 */
export function isVerifiedUserForFavorites(
  user: { emailVerified?: boolean; phoneNumber?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  if (user.emailVerified === true) return true;
  return typeof user.phoneNumber === 'string' && user.phoneNumber.length >= 8;
}

/**
 * Sorts saved cafe entries strictly newest-first by `createdAt` ISO timestamp.
 */
export function sortSavedCafesNewestFirst(entries: readonly SavedCafeEntry[]): SavedCafeEntry[] {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Adds or moves a cafe to the top of saved cafes (deduplicating by cafeId).
 */
export function applyOptimisticAddFavorite(
  prev: readonly SavedCafeEntry[],
  entry: SavedCafeEntry
): SavedCafeEntry[] {
  const filtered = prev.filter((item) => item.cafeId !== entry.cafeId);
  return sortSavedCafesNewestFirst([entry, ...filtered]);
}

/**
 * Removes a cafe from saved cafes by cafeId.
 */
export function applyOptimisticRemoveFavorite(
  prev: readonly SavedCafeEntry[],
  cafeId: string
): SavedCafeEntry[] {
  return prev.filter((item) => item.cafeId !== cafeId);
}

export type ResolvedSavedCafeItem =
  | {
      status: 'available';
      entry: SavedCafeEntry;
      cafe: Cafe;
    }
  | {
      status: 'unavailable';
      entry: SavedCafeEntry;
      cafe: null;
    };

/**
 * Resolves saved cafe entries against the public/visible cafes directory,
 * preserving newest-first order and marking deleted or hidden (non-approved) cafes
 * as `unavailable` so the UI can show "هذا الكافيه لم يعد متاحاً" with a Remove button.
 */
export function resolveSavedCafesList(
  entries: readonly SavedCafeEntry[],
  cafes: readonly Cafe[]
): ResolvedSavedCafeItem[] {
  const approvedById = new Map<string, Cafe>();
  for (const cafe of cafes) {
    if (!cafe.status || cafe.status === 'approved') {
      approvedById.set(cafe.id, cafe);
    }
  }

  return sortSavedCafesNewestFirst(entries).map((entry) => {
    const cafe = approvedById.get(entry.cafeId);
    if (cafe) {
      return { status: 'available', entry, cafe };
    }
    return { status: 'unavailable', entry, cafe: null };
  });
}

export interface ToggleFavoriteRunnerParams {
  cafeId: string;
  user: { uid: string; emailVerified?: boolean; phoneNumber?: string | null } | null;
  currentEntries: readonly SavedCafeEntry[];
  inFlightIds: Set<string>;
  nowIso: () => string;
  applyEntries: (updater: (prev: SavedCafeEntry[]) => SavedCafeEntry[]) => void;
  onInFlightChange?: (nextIds: string[]) => void;
  saveToCloud: (uid: string, cafeId: string) => Promise<void>;
  removeFromCloud: (uid: string, cafeId: string) => Promise<void>;
  onRequireSignIn: () => void;
  onErrorMessage: (msg: string) => void;
  formatFallbackError: (err: unknown) => string;
}

/**
 * Executes a full optimistic favorite toggle with:
 * 1. Guest sign-in gate
 * 2. Verified email/phone gate ("أكد بريدك حتى تحفظ الكافيهات")
 * 3. Per-cafe duplicate-click guard while saving
 * 4. Immediate optimistic UI update + exact rollback on cloud failure
 */
export async function executeFavoriteCafeToggle(
  params: ToggleFavoriteRunnerParams
): Promise<boolean> {
  const {
    cafeId,
    user,
    currentEntries,
    inFlightIds,
    nowIso,
    applyEntries,
    onInFlightChange,
    saveToCloud,
    removeFromCloud,
    onRequireSignIn,
    onErrorMessage,
    formatFallbackError,
  } = params;

  const cleanCafeId = cafeId.trim();
  if (!cleanCafeId) return false;

  if (!user) {
    onRequireSignIn();
    return false;
  }

  const prevSnapshot = [...currentEntries];
  const wasSaved = prevSnapshot.some((item) => item.cafeId === cleanCafeId);

  if (!wasSaved && !isVerifiedUserForFavorites(user)) {
    onErrorMessage(UNVERIFIED_FAVORITE_EMAIL_MESSAGE);
    return false;
  }

  if (inFlightIds.has(cleanCafeId)) {
    return false;
  }

  inFlightIds.add(cleanCafeId);
  onInFlightChange?.(Array.from(inFlightIds));

  // Optimistic update
  if (wasSaved) {
    applyEntries((prev) => applyOptimisticRemoveFavorite(prev, cleanCafeId));
  } else {
    const optimisticEntry: SavedCafeEntry = {
      cafeId: cleanCafeId,
      ownerUid: user.uid,
      createdAt: nowIso(),
    };
    applyEntries((prev) => applyOptimisticAddFavorite(prev, optimisticEntry));
  }

  try {
    if (wasSaved) {
      await removeFromCloud(user.uid, cleanCafeId);
    } else {
      await saveToCloud(user.uid, cleanCafeId);
    }
    return true;
  } catch (err) {
    // Roll back to exact pre-toggle state on failure
    applyEntries(() => prevSnapshot);
    onErrorMessage(formatFallbackError(err));
    return false;
  } finally {
    inFlightIds.delete(cleanCafeId);
    onInFlightChange?.(Array.from(inFlightIds));
  }
}
