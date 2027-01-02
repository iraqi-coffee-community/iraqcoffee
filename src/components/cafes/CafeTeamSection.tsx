import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  acceptCafeTeamInviteInCloud,
  createNotificationInCloud,
  deleteCafeTeamMemberInCloud,
  fetchActiveCafeTeamInCloud,
  fetchCafeSentTeamInvitesInCloud,
  inviteCafeTeamMemberInCloud,
  updateCafeTeamRoleInCloud,
} from '../../data/firebaseSync';
import {
  CAFE_TEAM_ROLES,
  getCafeTeamRoleLabel,
  isCafeTeamLeaderForCafe,
  mergeCafeTeamEntries,
  sanitizeCafeTeamMemberPhoto,
  searchMembersForTeamInvite,
  sortCafeTeamMembers,
} from '../../lib/cafeTeamLogic';
import type { Cafe, CafeTeamMember, CafeTeamRole, Member } from '../../types';

interface CafeTeamSectionProps {
  cafe: Cafe;
}

export const CafeTeamSection: React.FC<CafeTeamSectionProps> = ({ cafe }) => {
  const {
    firebaseUser,
    currentMember,
    members,
    roleMode,
    setAuthModalOpen,
    navigate,
    showToast,
    t,
  } = useApp();

  const isLeader = useMemo(
    () => isCafeTeamLeaderForCafe(cafe, firebaseUser?.uid),
    [cafe, firebaseUser?.uid]
  );

  const [activeTeam, setActiveTeam] = useState<CafeTeamMember[]>([]);
  const [leaderSentEntries, setLeaderSentEntries] = useState<CafeTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add barista form state (leader only)
  const [showAddForm, setShowAddForm] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState<Member | null>(null);
  const [inviteRole, setInviteRole] = useState<CafeTeamRole>('barista');
  const [selfRole, setSelfRole] = useState<CafeTeamRole>('head_barista');
  const [showSelfForm, setShowSelfForm] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const loadSeqRef = React.useRef(0);

  const loadTeam = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const [activeRows, sentRows] = await Promise.all([
        fetchActiveCafeTeamInCloud(cafe.id),
        isLeader && firebaseUser
          ? fetchCafeSentTeamInvitesInCloud(cafe.id, firebaseUser.uid)
          : Promise.resolve<CafeTeamMember[]>([]),
      ]);
      if (seq !== loadSeqRef.current) return;
      setActiveTeam(sortCafeTeamMembers(activeRows));
      setLeaderSentEntries(sentRows);
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      console.error('Failed to load cafe team:', err);
      setLoadError(t.cafeTeam.loadError);
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [cafe.id, isLeader, firebaseUser, t.cafeTeam.loadError]);

  useEffect(() => {
    setActiveTeam([]);
    setLeaderSentEntries([]);
    setShowAddForm(false);
    setShowSelfForm(false);
    setMemberSearch('');
    setSelectedCandidate(null);
    setConfirmRemoveId(null);
    void loadTeam();
  }, [loadTeam]);

  const membersById = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of members) {
      map.set(m.id, m);
    }
    return map;
  }, [members]);

  const mergedLeaderEntries = useMemo(
    () => mergeCafeTeamEntries(activeTeam, leaderSentEntries),
    [activeTeam, leaderSentEntries]
  );

  const pendingInvites = useMemo(
    () => mergedLeaderEntries.filter((e) => e.status === 'pending'),
    [mergedLeaderEntries]
  );

  const declinedInvites = useMemo(
    () => mergedLeaderEntries.filter((e) => e.status === 'declined'),
    [mergedLeaderEntries]
  );

  const existingMemberUids = useMemo(() => {
    const set = new Set<string>();
    for (const entry of mergedLeaderEntries) {
      set.add(entry.memberUid);
    }
    return set;
  }, [mergedLeaderEntries]);

  const leaderAlreadyHasEntry = Boolean(
    firebaseUser?.uid && existingMemberUids.has(firebaseUser.uid)
  );

  const candidateResults = useMemo(
    () => searchMembersForTeamInvite(members, memberSearch, existingMemberUids),
    [members, memberSearch, existingMemberUids]
  );

  const handleOpenMemberProfile = (memberUid: string) => {
    if (roleMode === 'guest') {
      setAuthModalOpen(true);
      return;
    }
    navigate({ name: 'profile', memberId: memberUid });
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isLeader || !selectedCandidate) return;
    if (existingMemberUids.has(selectedCandidate.id)) {
      showToast(t.cafeTeam.alreadyInTeam, 'error');
      return;
    }

    setBusyKey('invite');
    try {
      await inviteCafeTeamMemberInCloud({
        cafeId: cafe.id,
        cafeName: cafe.name,
        memberUid: selectedCandidate.id,
        role: inviteRole,
        invitedByUid: firebaseUser.uid,
      });

      // Best-effort notification: failure MUST NOT roll back or fail the saved invite
      if (selectedCandidate.id !== firebaseUser.uid) {
        const roleLabel = getCafeTeamRoleLabel(inviteRole, t.cafeTeam);
        try {
          await createNotificationInCloud(firebaseUser.uid, {
            id: `ct_${cafe.id.slice(0, 20)}_${selectedCandidate.id.slice(0, 20)}_${Date.now()}`,
            recipientId: selectedCandidate.id,
            type: 'job',
            title: t.cafeTeam.inviteNotificationTitle,
            body: `${cafe.name} ${t.cafeTeam.memberInviteSuffix}${roleLabel}`,
            createdAt: new Date().toISOString(),
            read: false,
            targetScreen: { name: 'profile' },
          });
        } catch (notifErr) {
          console.warn('Cafe team invite notification failed (invite remains saved):', notifErr);
        }
      }

      showToast(t.cafeTeam.inviteSentToast);
      setSelectedCandidate(null);
      setMemberSearch('');
      setInviteRole('barista');
      setShowAddForm(false);
      await loadTeam();
    } catch (err) {
      console.error('Failed to invite cafe team member:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddMyself = async () => {
    if (!firebaseUser || !currentMember || !isLeader || leaderAlreadyHasEntry) return;
    setBusyKey('add-self');
    try {
      const teamId = await inviteCafeTeamMemberInCloud({
        cafeId: cafe.id,
        cafeName: cafe.name,
        memberUid: firebaseUser.uid,
        role: selfRole,
        invitedByUid: firebaseUser.uid,
      });
      await acceptCafeTeamInviteInCloud({
        teamId,
        memberName: currentMember.fullName,
        memberPhoto: currentMember.photo,
      });
      showToast(t.cafeTeam.addedMyselfToast);
      setShowSelfForm(false);
      await loadTeam();
    } catch (err) {
      console.error('Failed to add self to cafe team:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRoleChange = async (entry: CafeTeamMember, nextRole: CafeTeamRole) => {
    if (entry.role === nextRole) return;
    setBusyKey(`role:${entry.id}`);
    try {
      await updateCafeTeamRoleInCloud(entry.id, nextRole);
      await loadTeam();
    } catch (err) {
      console.error('Failed to update cafe team role:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteEntry = async (teamId: string) => {
    setBusyKey(`delete:${teamId}`);
    try {
      await deleteCafeTeamMemberInCloud(teamId);
      setConfirmRemoveId(null);
      await loadTeam();
    } catch (err) {
      console.error('Failed to delete cafe team entry:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  // Hide completely from visitors when there are no active team members and no error
  if (!loading && !loadError && activeTeam.length === 0 && !isLeader) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Error banner with retry */}
      {loadError && (
        <section
          role="alert"
          className="bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8E1B1B] min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="break-words">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadTeam()}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.common.retry}</span>
          </button>
        </section>
      )}

      {/* Public "فريق البار" section */}
      {!loadError && activeTeam.length > 0 && (
        <section
          aria-label={t.cafeTeam.barTeamTitle}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#8E1B1B] shrink-0" />
              <span>{t.cafeTeam.barTeamTitle}</span>
            </h3>
            <span className="text-xs font-semibold text-[#7A675C] tabular-nums">
              {activeTeam.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeTeam.map((member) => {
              const safePhoto = sanitizeCafeTeamMemberPhoto(member.memberPhoto);
              const displayName = member.memberName || membersById.get(member.memberUid)?.fullName || '';
              const initial = displayName.trim().slice(0, 1) || 'ع';
              const roleLabel = getCafeTeamRoleLabel(member.role, t.cafeTeam);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => handleOpenMemberProfile(member.memberUid)}
                  className="w-full min-h-[56px] p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] hover:border-[#C49A3F] transition-colors flex items-center gap-3 text-start"
                >
                  {safePhoto ? (
                    <img
                      src={safePhoto}
                      alt={displayName}
                      loading="lazy"
                      decoding="async"
                      className="w-11 h-11 rounded-xl object-cover border border-[#C49A3F]/60 shrink-0"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-11 h-11 rounded-xl bg-[#8E1B1B] text-white font-heading font-bold text-base flex items-center justify-center border border-[#C49A3F]/60 shrink-0"
                    >
                      {initial}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-heading text-sm font-bold text-[#2A1A14] break-words">
                      <bdi dir="auto">{displayName}</bdi>
                    </div>
                    <div className="text-xs font-semibold text-[#8E1B1B]">{roleLabel}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Owner / Manager "إدارة الفريق" section (always free, claimed + approved cafes only) */}
      {isLeader && (
        <section
          aria-label={t.cafeTeam.manageTeamTitle}
          className="bg-[#FFFDF9] border border-[#C49A3F]/60 rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#8E1B1B] shrink-0" />
              <span>{t.cafeTeam.manageTeamTitle}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((prev) => !prev);
                  setShowSelfForm(false);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414]"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>{t.cafeTeam.addBaristaButton}</span>
              </button>
              {!leaderAlreadyHasEntry && currentMember && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSelfForm((prev) => !prev);
                    setShowAddForm(false);
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#F6EDE0]"
                >
                  <Check className="w-4 h-4 text-[#8E1B1B] shrink-0" />
                  <span>{t.cafeTeam.addMyselfButton}</span>
                </button>
              )}
            </div>
          </div>

          {!loading && !loadError && activeTeam.length === 0 && pendingInvites.length === 0 && (
            <p className="text-xs text-[#7A675C]">{t.cafeTeam.emptyOwnerPrompt}</p>
          )}

          {/* Add Myself Form */}
          {showSelfForm && !leaderAlreadyHasEntry && currentMember && (
            <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/50 space-y-3">
              <div className="text-xs font-bold text-[#2A1A14]">
                {t.cafeTeam.addMyselfButton}: <bdi dir="auto">{currentMember.fullName}</bdi>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label={t.cafeTeam.roleLabel}
                  value={selfRole}
                  onChange={(e) => setSelfRole(e.target.value as CafeTeamRole)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold text-[#2A1A14]"
                >
                  {CAFE_TEAM_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {getCafeTeamRoleLabel(role, t.cafeTeam)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyKey === 'add-self'}
                  onClick={() => void handleAddMyself()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-60"
                >
                  {busyKey === 'add-self' ? '...' : t.cafeTeam.addMyselfButton}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSelfForm(false)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
                >
                  {t.common.cancel}
                </button>
              </div>
            </div>
          )}

          {/* Add Barista Invite Form */}
          {showAddForm && (
            <form
              onSubmit={(e) => void handleSendInvite(e)}
              className="p-3.5 rounded-xl bg-[#F6EDE0]/70 border border-[#E6D8C6] space-y-3"
            >
              <div className="relative">
                <Search className="w-4 h-4 text-[#7A675C] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => {
                    setMemberSearch(e.target.value);
                    setSelectedCandidate(null);
                  }}
                  placeholder={t.cafeTeam.searchMemberPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white ps-9 pe-3 text-xs text-[#2A1A14]"
                />
              </div>

              {selectedCandidate ? (
                <div className="p-2.5 rounded-xl bg-white border border-[#C49A3F] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#2A1A14] break-words">
                      <bdi dir="auto">{selectedCandidate.fullName}</bdi>
                    </div>
                    <div className="text-[11px] font-mono text-[#7A675C]">
                      {selectedCandidate.memberNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={t.common.cancel}
                    onClick={() => setSelectedCandidate(null)}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] flex items-center justify-center text-[#7A675C] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : memberSearch.trim().length > 0 ? (
                candidateResults.length > 0 ? (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {candidateResults.map((candidate) => (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => setSelectedCandidate(candidate)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E6D8C6] hover:border-[#C49A3F] flex items-center justify-between gap-2 text-start"
                      >
                        <span className="text-xs font-bold text-[#2A1A14] break-words min-w-0">
                          <bdi dir="auto">{candidate.fullName}</bdi>
                        </span>
                        <span className="text-[11px] font-mono text-[#7A675C] shrink-0">
                          {candidate.memberNumber}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#7A675C] px-1">{t.cafeTeam.noMemberMatch}</p>
                )
              ) : null}

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label={t.cafeTeam.roleLabel}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as CafeTeamRole)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold text-[#2A1A14]"
                >
                  {CAFE_TEAM_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {getCafeTeamRoleLabel(role, t.cafeTeam)}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!selectedCandidate || busyKey === 'invite'}
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>{busyKey === 'invite' ? '...' : t.cafeTeam.sendInviteButton}</span>
                </button>
              </div>
            </form>
          )}

          {/* Active team management */}
          {activeTeam.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#7A675C]">{t.cafeTeam.activeMembersTitle}</h4>
              <div className="space-y-2">
                {activeTeam.map((entry) => {
                  const displayName =
                    entry.memberName || membersById.get(entry.memberUid)?.fullName || entry.memberUid;
                  const isConfirming = confirmRemoveId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="p-3 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-heading text-xs font-bold text-[#2A1A14] break-words min-w-0">
                          <bdi dir="auto">{displayName}</bdi>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`${t.cafeTeam.roleLabel} — ${displayName}`}
                            value={entry.role}
                            disabled={busyKey === `role:${entry.id}`}
                            onChange={(e) =>
                              void handleRoleChange(entry, e.target.value as CafeTeamRole)
                            }
                            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs font-semibold text-[#2A1A14]"
                          >
                            {CAFE_TEAM_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {getCafeTeamRoleLabel(role, t.cafeTeam)}
                              </option>
                            ))}
                          </select>
                          {!isConfirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(entry.id)}
                              className="min-h-[44px] px-3 rounded-xl border border-[#8E1B1B]/35 text-[#8E1B1B] text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.cafeTeam.removeMemberButton}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isConfirming && (
                        <div className="p-2.5 rounded-xl bg-white border border-[#8E1B1B]/30 space-y-2">
                          <p className="text-xs text-[#8E1B1B] font-semibold">
                            {t.cafeTeam.confirmRemoveMember}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyKey === `delete:${entry.id}`}
                              onClick={() => void handleDeleteEntry(entry.id)}
                              className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-60"
                            >
                              {t.cafeTeam.removeMemberButton}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] text-[#2A1A14] text-xs font-semibold"
                            >
                              {t.common.cancel}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pending invites */}
          {pendingInvites.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#7A675C]">{t.cafeTeam.pendingInvitesTitle}</h4>
              <div className="space-y-2">
                {pendingInvites.map((invite) => {
                  const memberRecord = membersById.get(invite.memberUid);
                  const displayName = memberRecord?.fullName || invite.memberUid;
                  return (
                    <div
                      key={invite.id}
                      className="p-3 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/40 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[#2A1A14] break-words">
                          <bdi dir="auto">{displayName}</bdi>
                        </div>
                        <div className="text-[11px] text-[#7A675C]">
                          {getCafeTeamRoleLabel(invite.role, t.cafeTeam)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === `delete:${invite.id}`}
                        onClick={() => void handleDeleteEntry(invite.id)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#8E1B1B]/35 bg-white text-[#8E1B1B] text-xs font-bold disabled:opacity-60"
                      >
                        {t.cafeTeam.cancelInviteButton}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Declined invites (NO re-invite button) */}
          {declinedInvites.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#7A675C]">{t.cafeTeam.declinedInvitesTitle}</h4>
              <div className="space-y-2">
                {declinedInvites.map((invite) => {
                  const memberRecord = membersById.get(invite.memberUid);
                  const displayName = memberRecord?.fullName || invite.memberUid;
                  return (
                    <div
                      key={invite.id}
                      className="p-3 rounded-xl bg-[#F6EDE0]/40 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="text-xs font-bold text-[#2A1A14] break-words min-w-0">
                        <bdi dir="auto">{displayName}</bdi>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold">
                        {t.cafeTeam.declinedBadge}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
