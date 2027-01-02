import type { Cafe, CafeTeamMember, CafeTeamRole, CafeTeamStatus, Member } from '../types';

export const CAFE_TEAM_ROLES: readonly CafeTeamRole[] = [
  'head_barista',
  'barista',
  'trainee',
] as const;

export const CAFE_TEAM_INVITE_INVALID_MESSAGE = 'هذه الدعوة لم تعد صالحة';
export const CAFE_TEAM_LOAD_ERROR_MESSAGE = 'تعذّر تحميل فريق الكافيه';
export const CAFE_TEAM_INVITE_NOTIFICATION_TITLE = 'دعوة للانضمام إلى فريق كافيه';
export const CAFE_TEAM_MAX_PHOTO_LENGTH = 600;

const ROLE_PRIORITY: Record<CafeTeamRole, number> = {
  head_barista: 0,
  barista: 1,
  trainee: 2,
};

const DEFAULT_ROLE_LABELS_AR: Record<CafeTeamRole, string> = {
  head_barista: 'رئيس باريستا',
  barista: 'باريستا',
  trainee: 'متدرب',
};

export function getCafeTeamRoleLabel(
  role: CafeTeamRole,
  labels?: {
    roleHeadBarista?: string;
    roleBarista?: string;
    roleTrainee?: string;
  }
): string {
  if (role === 'head_barista') return labels?.roleHeadBarista || DEFAULT_ROLE_LABELS_AR.head_barista;
  if (role === 'trainee') return labels?.roleTrainee || DEFAULT_ROLE_LABELS_AR.trainee;
  return labels?.roleBarista || DEFAULT_ROLE_LABELS_AR.barista;
}

/**
 * Deterministic Firestore document ID required by v9 rules: `{cafeId}_{memberUid}`.
 */
export function buildCafeTeamDocId(cafeId: string, memberUid: string): string {
  return `${cafeId.trim()}_${memberUid.trim()}`;
}

/**
 * Sanitizes memberPhoto to satisfy Firestore v9 `teamIdentityMatches`:
 * must be `''` OR an `https://` URL with length <= 600.
 * Rejects http://, data:, javascript:, relative paths, or overly long strings.
 */
export function sanitizeCafeTeamMemberPhoto(photo?: string | null): string {
  if (typeof photo !== 'string') return '';
  const trimmed = photo.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('https://')) return '';
  if (trimmed.length > CAFE_TEAM_MAX_PHOTO_LENGTH) return '';
  return trimmed;
}

export interface CafeTeamInvitePayload<TTimestamp = unknown> {
  cafeId: string;
  cafeName: string;
  memberUid: string;
  role: CafeTeamRole;
  status: 'pending';
  invitedByUid: string;
  createdAt: TTimestamp;
  updatedAt: TTimestamp;
}

/**
 * Builds the exact invite payload required by `firestore.rules` v9 `allow create`:
 * - status == 'pending'
 * - STRICTLY omits `memberName` and `memberPhoto`
 * - createdAt & updatedAt == serverTimestamp
 */
export function buildCafeTeamInvitePayload<TTimestamp>(params: {
  cafeId: string;
  cafeName: string;
  memberUid: string;
  role: CafeTeamRole;
  invitedByUid: string;
  timestamp: TTimestamp;
}): CafeTeamInvitePayload<TTimestamp> {
  return {
    cafeId: params.cafeId.trim(),
    cafeName: params.cafeName,
    memberUid: params.memberUid.trim(),
    role: params.role,
    status: 'pending',
    invitedByUid: params.invitedByUid.trim(),
    createdAt: params.timestamp,
    updatedAt: params.timestamp,
  };
}

export interface CafeTeamAcceptPatch<TTimestamp = unknown> {
  status: 'active';
  memberName: string;
  memberPhoto: string;
  updatedAt: TTimestamp;
}

/**
 * Builds the exact member-accept / identity-refresh update patch required by v9 rules:
 * affectedKeys().hasOnly(['status', 'memberName', 'memberPhoto', 'updatedAt']).
 */
export function buildCafeTeamAcceptPatch<TTimestamp>(params: {
  memberName: string;
  memberPhoto?: string | null;
  timestamp: TTimestamp;
}): CafeTeamAcceptPatch<TTimestamp> {
  return {
    status: 'active',
    memberName: params.memberName,
    memberPhoto: sanitizeCafeTeamMemberPhoto(params.memberPhoto),
    updatedAt: params.timestamp,
  };
}

export interface CafeTeamDeclinePatch<TTimestamp = unknown> {
  status: 'declined';
  updatedAt: TTimestamp;
}

/**
 * Builds the exact member-decline update patch required by v9 rules:
 * affectedKeys().hasOnly(['status', 'updatedAt']).
 */
export function buildCafeTeamDeclinePatch<TTimestamp>(
  timestamp: TTimestamp
): CafeTeamDeclinePatch<TTimestamp> {
  return {
    status: 'declined',
    updatedAt: timestamp,
  };
}

export interface CafeTeamRolePatch<TTimestamp = unknown> {
  role: CafeTeamRole;
  updatedAt: TTimestamp;
}

/**
 * Builds the exact leader role-change update patch required by v9 rules:
 * affectedKeys().hasOnly(['role', 'updatedAt']).
 */
export function buildCafeTeamRolePatch<TTimestamp>(
  role: CafeTeamRole,
  timestamp: TTimestamp
): CafeTeamRolePatch<TTimestamp> {
  return {
    role,
    updatedAt: timestamp,
  };
}

/**
 * Sorts cafe team members in-memory (no Firestore orderBy):
 * head_barista first, then barista, then trainee; tie-broken by memberName then createdAt.
 */
export function sortCafeTeamMembers(members: readonly CafeTeamMember[]): CafeTeamMember[] {
  return [...members].sort((a, b) => {
    const rankDiff = (ROLE_PRIORITY[a.role] ?? 9) - (ROLE_PRIORITY[b.role] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    const nameA = (a.memberName || '').trim();
    const nameB = (b.memberName || '').trim();
    const nameDiff = nameA.localeCompare(nameB, 'ar');
    if (nameDiff !== 0) return nameDiff;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Merges active team members and leader-sent invites for a cafe without duplicates.
 */
export function mergeCafeTeamEntries(
  activeEntries: readonly CafeTeamMember[],
  leaderSentEntries: readonly CafeTeamMember[]
): CafeTeamMember[] {
  const byId = new Map<string, CafeTeamMember>();
  for (const item of leaderSentEntries) {
    byId.set(item.id, item);
  }
  for (const item of activeEntries) {
    byId.set(item.id, item);
  }
  return sortCafeTeamMembers(Array.from(byId.values()));
}

/**
 * Mirrors `isCafeTeamLeader(cafeId, uid)` in `firestore.rules` v9:
 * claimed + approved cafe where uid is ownerUid or in managers[].
 * Always free: never checks subscription status.
 */
export function isCafeTeamLeaderForCafe(
  cafe: Pick<Cafe, 'ownership' | 'status' | 'ownerMemberId' | 'managers'> | null | undefined,
  uid: string | null | undefined
): boolean {
  if (!cafe || !uid) return false;
  const effectiveOwnership = cafe.ownership || 'claimed';
  if (effectiveOwnership !== 'claimed') return false;
  if (cafe.status !== 'approved') return false;
  if (cafe.ownerMemberId === uid) return true;
  return Array.isArray(cafe.managers) && cafe.managers.includes(uid);
}

/**
 * Filters members by Arabic/English fullName or memberNumber (IQC-...) for owner invite search.
 */
export function searchMembersForTeamInvite(
  members: readonly Member[],
  searchQuery: string,
  excludeMemberUids: ReadonlySet<string> = new Set()
): Member[] {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return [];
  return members
    .filter((m) => {
      if (excludeMemberUids.has(m.id)) return false;
      const nameMatch = (m.fullName || '').toLowerCase().includes(q);
      const numberMatch = (m.memberNumber || '').toLowerCase().includes(q);
      return nameMatch || numberMatch;
    })
    .slice(0, 12);
}

/**
 * Detects Firestore rule denial when accepting a cafe team invitation
 * (most commonly because the original inviter is no longer an owner/manager of the cafe).
 */
export function isCafeTeamInviteInvalidError(err: unknown): boolean {
  if (!err) return false;
  const raw =
    err instanceof Error
      ? `${(err as { code?: string }).code || ''} ${err.message}`
      : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('permission-denied') ||
    lower.includes('permission_denied') ||
    lower.includes('missing or insufficient permissions')
  );
}

export function normalizeCafeTeamRole(val: unknown): CafeTeamRole {
  if (val === 'head_barista' || val === 'barista' || val === 'trainee') return val;
  return 'barista';
}

export function normalizeCafeTeamStatus(val: unknown): CafeTeamStatus {
  if (val === 'pending' || val === 'active' || val === 'declined') return val;
  return 'pending';
}
