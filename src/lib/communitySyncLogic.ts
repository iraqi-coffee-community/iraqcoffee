import { getContestEntryVotesCount, getEventAttendeesCount } from './contentLogic';

export const FIRESTORE_IN_QUERY_LIMIT = 30;

/**
 * Deduplicates non-empty values (preserving order) and splits them into chunks
 * compatible with Firestore's `where(..., 'in', chunk)` limit (max 30).
 */
export function chunkIds<T>(
  ids: readonly T[],
  chunkSize = FIRESTORE_IN_QUERY_LIMIT
): T[][] {
  const safeSize = Math.max(1, Math.min(Math.floor(chunkSize), FIRESTORE_IN_QUERY_LIMIT));
  const seen = new Set<T>();
  const unique: T[] = [];
  for (const id of ids) {
    if (id === null || id === undefined) continue;
    if (typeof id === 'string' && !id.trim()) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  const chunks: T[][] = [];
  for (let i = 0; i < unique.length; i += safeSize) {
    chunks.push(unique.slice(i, i + safeSize));
  }
  return chunks;
}

export interface SnapshotDocMeta {
  id: string;
  createdAtMs: number;
}

export interface SnapshotChangeMeta {
  type: 'added' | 'modified' | 'removed';
  id: string;
  createdAtMs: number;
}

export function parseFirestoreTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val instanceof Date) {
    const t = val.getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof val === 'object') {
    const maybe = val as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof maybe.seconds === 'number') {
      return maybe.seconds * 1000 + Math.floor((maybe.nanoseconds || 0) / 1e6);
    }
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/**
 * Distinguishes genuinely deleted documents from documents that merely slid out
 * of a `orderBy('createdAt', 'desc'), limit(N)` live window when newer items arrived.
 */
export function extractTrulyDeletedIds(
  changes: readonly SnapshotChangeMeta[],
  currentDocs: readonly SnapshotDocMeta[],
  limitSize: number
): string[] {
  const removedChanges = changes.filter((c) => c.type === 'removed');
  if (removedChanges.length === 0) return [];

  const addedChanges = changes.filter((c) => c.type === 'added');
  const isWindowFull = currentDocs.length >= limitSize;
  const oldestCurrentMs = currentDocs.reduce(
    (min, d) => (d.createdAtMs > 0 && d.createdAtMs < min ? d.createdAtMs : min),
    Infinity
  );

  const deletedIds: string[] = [];
  const seen = new Set<string>();

  for (const rem of removedChanges) {
    const isAtOrBehindWindowTail = rem.createdAtMs <= oldestCurrentMs;
    // Pending local serverTimestamp() resolves as createdAtMs === 0 and sits at the top of desc order
    const pushedOutByNewerAddition = addedChanges.some(
      (add) => add.createdAtMs === 0 || add.createdAtMs >= rem.createdAtMs
    );
    const isWindowEviction = isWindowFull && isAtOrBehindWindowTail && pushedOutByNewerAddition;
    if (!isWindowEviction && !seen.has(rem.id)) {
      seen.add(rem.id);
      deletedIds.push(rem.id);
    }
  }

  return deletedIds;
}

/**
 * Merges a live top-N snapshot into existing state (preserving older Load More items)
 * while immediately removing any genuinely deleted IDs and sorting newest-first.
 */
export function applyCommunityLiveUpdate<T extends { id: string; createdAt: string }>(
  prevItems: readonly T[],
  liveItems: readonly T[],
  deletedIds: readonly string[] = []
): T[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<string, T>();

  for (const item of prevItems) {
    if (!deletedSet.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const item of liveItems) {
    if (!deletedSet.has(item.id)) {
      map.set(item.id, item);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function isFirestoreRulesRejectionError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('insufficient permissions') ||
    lower.includes('failed-precondition')
  );
}

export function getEventRsvpRejectionMessage(
  joining: boolean,
  err: unknown,
  fallbackMessage: string
): string {
  if (joining && isFirestoreRulesRejectionError(err)) {
    return 'اكتمل العدد';
  }
  return fallbackMessage;
}

export function getContestVoteRejectionMessage(
  err: unknown,
  fallbackMessage: string
): string {
  if (isFirestoreRulesRejectionError(err)) {
    return 'المسابقة مغلقة';
  }
  return fallbackMessage;
}

export async function executeEventRsvpToggle<
  T extends { id: string; attendeeIds: string[]; attendeesCount?: number }
>(params: {
  eventId: string;
  uid: string;
  target: T;
  attending: boolean;
  applyState: (updater: (prev: T[]) => T[]) => void;
  commitToCloud: (eventId: string, uid: string, nextAttending: boolean) => Promise<void>;
  onSuccessMessage: (msg: string) => void;
  onErrorMessage: (msg: string) => void;
  refreshData: () => Promise<void> | void;
  formatFallbackError: (err: unknown) => string;
}): Promise<boolean> {
  const {
    eventId,
    uid,
    target,
    attending,
    applyState,
    commitToCloud,
    onSuccessMessage,
    onErrorMessage,
    refreshData,
    formatFallbackError,
  } = params;

  const prevAttendeeIds = [...target.attendeeIds];
  const prevAttendeesCount = target.attendeesCount;

  // Optimistic update
  applyState((prev) =>
    prev.map((ev) => {
      if (ev.id !== eventId) return ev;
      const nextIds = attending
        ? ev.attendeeIds.filter((id) => id !== uid)
        : ev.attendeeIds.includes(uid)
          ? ev.attendeeIds
          : [...ev.attendeeIds, uid];
      const nextCount = Math.max(0, getEventAttendeesCount(ev) + (attending ? -1 : 1));
      return {
        ...ev,
        attendeeIds: nextIds,
        attendeesCount: nextCount,
      };
    })
  );

  try {
    await commitToCloud(eventId, uid, !attending);
    onSuccessMessage(attending ? 'تم إلغاء تسجيلك في الفعالية' : 'تم تأكيد حضورك في الفعالية');
    return true;
  } catch (err) {
    // Roll back optimistic state immediately
    applyState((prev) =>
      prev.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              attendeeIds: prevAttendeeIds,
              attendeesCount: prevAttendeesCount,
            }
          : ev
      )
    );
    onErrorMessage(getEventRsvpRejectionMessage(!attending, err, formatFallbackError(err)));
    void refreshData();
    return false;
  }
}

export async function executeContestVoteToggle<
  E extends { id: string; voterIds: string[]; votesCount?: number },
  C extends { id: string; entries: E[] }
>(params: {
  contestId: string;
  entryId: string;
  uid: string;
  targetEntry: E;
  voted: boolean;
  applyState: (updater: (prev: C[]) => C[]) => void;
  commitToCloud: (
    contestId: string,
    entryId: string,
    uid: string,
    shouldVote: boolean
  ) => Promise<void>;
  onErrorMessage: (msg: string) => void;
  refreshData: () => Promise<void> | void;
  formatFallbackError: (err: unknown) => string;
}): Promise<boolean> {
  const {
    contestId,
    entryId,
    uid,
    targetEntry,
    voted,
    applyState,
    commitToCloud,
    onErrorMessage,
    refreshData,
    formatFallbackError,
  } = params;

  const prevVoterIds = [...targetEntry.voterIds];
  const prevVotesCount = targetEntry.votesCount;

  // Optimistic update
  applyState((prev) =>
    prev.map((ct) =>
      ct.id !== contestId
        ? ct
        : {
            ...ct,
            entries: ct.entries.map((ent) => {
              if (ent.id !== entryId) return ent;
              const nextVoterIds = voted
                ? ent.voterIds.filter((id) => id !== uid)
                : ent.voterIds.includes(uid)
                  ? ent.voterIds
                  : [...ent.voterIds, uid];
              const nextCount = Math.max(0, getContestEntryVotesCount(ent) + (voted ? -1 : 1));
              return {
                ...ent,
                voterIds: nextVoterIds,
                votesCount: nextCount,
              };
            }),
          }
    )
  );

  try {
    await commitToCloud(contestId, entryId, uid, !voted);
    return true;
  } catch (err) {
    // Roll back optimistic state immediately
    applyState((prev) =>
      prev.map((ct) =>
        ct.id !== contestId
          ? ct
          : {
              ...ct,
              entries: ct.entries.map((ent) =>
                ent.id === entryId
                  ? {
                      ...ent,
                      voterIds: prevVoterIds,
                      votesCount: prevVotesCount,
                    }
                  : ent
              ),
            }
      )
    );
    onErrorMessage(getContestVoteRejectionMessage(err, formatFallbackError(err)));
    void refreshData();
    return false;
  }
}
