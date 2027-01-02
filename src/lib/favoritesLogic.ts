import type { Cafe, SavedCafeEntry } from '../types';

export const UNVERIFIED_FAVORITE_EMAIL_MESSAGE = 'أكد بريدك حتى تحفظ الكافيهات';
export const UNAVAILABLE_SAVED_CAFE_MESSAGE = 'هذا الكافيه لم يعد متاحاً';
export const EMPTY_FAVORITES_MESSAGE = 'ما ضفت أي كافيه بعد';
export const SAVED_CAFES_LOAD_ERROR_MESSAGE = 'تعذّر تحميل مفضلتك';
export const CAFES_DIRECTORY_LOAD_ERROR_MESSAGE = 'تعذّر تحميل دليل الكافيهات';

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

/**
 * Surgical rollback for a failed optimistic ADD: removes ONLY the failed cafeId
 * without reverting concurrent changes to other cafes.
 */
export function rollbackOptimisticAddFavorite(
  prev: readonly SavedCafeEntry[],
  cafeId: string
): SavedCafeEntry[] {
  return prev.filter((item) => item.cafeId !== cafeId);
}

/**
 * Surgical rollback for a failed optimistic REMOVE: restores ONLY the removed entry
 * with its original `createdAt` without reverting concurrent changes to other cafes.
 */
export function rollbackOptimisticRemoveFavorite(
  prev: readonly SavedCafeEntry[],
  removedEntry: SavedCafeEntry
): SavedCafeEntry[] {
  const filtered = prev.filter((item) => item.cafeId !== removedEntry.cafeId);
  return sortSavedCafesNewestFirst([removedEntry, ...filtered]);
}

export type FavoritesDirectoryStatus = 'ready' | 'loading' | 'error';

/**
 * Determines whether the public cafes directory is ready to resolve saved cafes.
 * Never allows showing "هذا الكافيه لم يعد متاحاً" when `cafes` is empty due to
 * an in-flight load or failed directory fetch.
 */
export function getFavoritesDirectoryStatus(params: {
  savedCount: number;
  cafesCount: number;
  cafesLoading: boolean;
  dataError: string | null;
  hasLoadedData: boolean;
}): FavoritesDirectoryStatus {
  const { savedCount, cafesCount, cafesLoading, dataError, hasLoadedData } = params;
  if (savedCount === 0 || cafesCount > 0) return 'ready';
  if (dataError) return 'error';
  if (cafesLoading || !hasLoadedData) return 'loading';
  return 'error';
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
  /**
   * Optional loader invoked before toggling when saved cafes are still loading
   * or previously failed to load. Must return the freshly loaded list or null on failure.
   */
  ensureLoaded?: () => Promise<SavedCafeEntry[] | null>;
  /**
   * Returns the currently active signed-in uid so async results/rollbacks
   * are never applied to a different account after sign-out or account switch.
   */
  getActiveUid?: () => string | null;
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
 * 2. Load-first guard if saved list is loading or failed previously
 * 3. Account-switch guard so stale results never touch another account
 * 4. Verified email/phone gate ("أكد بريدك حتى تحفظ الكافيهات")
 * 5. Per-cafe duplicate-click guard while saving
 * 6. Immediate optimistic UI update + surgical per-cafe rollback on cloud failure
 */
export async function executeFavoriteCafeToggle(
  params: ToggleFavoriteRunnerParams
): Promise<boolean> {
  const {
    cafeId,
    user,
    currentEntries,
    ensureLoaded,
    getActiveUid,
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

  const targetUid = user.uid;
  const isStillSameAccount = () => (getActiveUid ? getActiveUid() === targetUid : true);

  if (inFlightIds.has(cleanCafeId)) {
    return false;
  }

  inFlightIds.add(cleanCafeId);
  onInFlightChange?.(Array.from(inFlightIds));

  let effectiveEntries: readonly SavedCafeEntry[] = currentEntries;
  let optimisticApplied = false;
  let removedEntry: SavedCafeEntry | undefined;

  try {
    if (ensureLoaded) {
      const loaded = await ensureLoaded();
      if (!isStillSameAccount()) {
        return false;
      }
      if (loaded === null) {
        onErrorMessage(SAVED_CAFES_LOAD_ERROR_MESSAGE);
        return false;
      }
      effectiveEntries = loaded;
    }

    if (!isStillSameAccount()) {
      return false;
    }

    removedEntry = effectiveEntries.find((item) => item.cafeId === cleanCafeId);
    const wasSaved = Boolean(removedEntry);

    if (!wasSaved && !isVerifiedUserForFavorites(user)) {
      onErrorMessage(UNVERIFIED_FAVORITE_EMAIL_MESSAGE);
      return false;
    }

    // Optimistic update
    if (wasSaved) {
      applyEntries((prev) => applyOptimisticRemoveFavorite(prev, cleanCafeId));
    } else {
      const optimisticEntry: SavedCafeEntry = {
        cafeId: cleanCafeId,
        ownerUid: targetUid,
        createdAt: nowIso(),
      };
      applyEntries((prev) => applyOptimisticAddFavorite(prev, optimisticEntry));
    }
    optimisticApplied = true;

    if (wasSaved) {
      await removeFromCloud(targetUid, cleanCafeId);
    } else {
      await saveToCloud(targetUid, cleanCafeId);
    }

    if (!isStillSameAccount()) {
      return false;
    }
    return true;
  } catch (err) {
    if (!isStillSameAccount()) {
      return false;
    }
    if (optimisticApplied) {
      if (removedEntry) {
        const entryToRestore = removedEntry;
        applyEntries((prev) => rollbackOptimisticRemoveFavorite(prev, entryToRestore));
      } else {
        applyEntries((prev) => rollbackOptimisticAddFavorite(prev, cleanCafeId));
      }
    }
    onErrorMessage(formatFallbackError(err));
    return false;
  } finally {
    if (isStillSameAccount()) {
      inFlightIds.delete(cleanCafeId);
      onInFlightChange?.(Array.from(inFlightIds));
    }
  }
}
