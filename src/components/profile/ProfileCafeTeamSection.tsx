import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  ExternalLink,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  acceptCafeTeamInviteInCloud,
  declineCafeTeamInviteInCloud,
  deleteCafeTeamMemberInCloud,
  fetchMemberActiveCafeTeamInCloud,
  fetchMemberCafeTeamInCloud,
} from '../../data/firebaseSync';
import {
  getCafeTeamRoleLabel,
  isCafeTeamInviteInvalidError,
  sortCafeTeamMembers,
} from '../../lib/cafeTeamLogic';
import type { CafeTeamMember, Member } from '../../types';

interface ProfileCafeTeamSectionProps {
  targetMember: Member;
  isOwn: boolean;
}

export const ProfileCafeTeamSection: React.FC<ProfileCafeTeamSectionProps> = ({
  targetMember,
  isOwn,
}) => {
  const { navigate, showToast, t } = useApp();

  const [entries, setEntries] = useState<CafeTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);

  const loadSeqRef = React.useRef(0);

  const loadEntries = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const rows = isOwn
        ? await fetchMemberCafeTeamInCloud(targetMember.id)
        : await fetchMemberActiveCafeTeamInCloud(targetMember.id);
      if (seq !== loadSeqRef.current) return;
      setEntries(sortCafeTeamMembers(rows));
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      console.error('Failed to load member cafe team records:', err);
      setLoadError(t.cafeTeam.loadError);
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [targetMember.id, isOwn, t.cafeTeam.loadError]);

  useEffect(() => {
    setEntries([]);
    setConfirmLeaveId(null);
    void loadEntries();
  }, [loadEntries]);

  const pendingInvites = useMemo(
    () => (isOwn ? entries.filter((e) => e.status === 'pending') : []),
    [entries, isOwn]
  );

  const activeWorkplaces = useMemo(
    () => entries.filter((e) => e.status === 'active'),
    [entries]
  );

  const declinedInvites = useMemo(
    () => (isOwn ? entries.filter((e) => e.status === 'declined') : []),
    [entries, isOwn]
  );

  const handleAccept = async (entry: CafeTeamMember) => {
    setBusyId(`accept:${entry.id}`);
    try {
      await acceptCafeTeamInviteInCloud({
        teamId: entry.id,
        memberName: targetMember.fullName,
        memberPhoto: targetMember.photo,
      });
      await loadEntries();
    } catch (err) {
      console.error('Failed to accept cafe team invite:', err);
      if (isCafeTeamInviteInvalidError(err)) {
        showToast(t.cafeTeam.inviteInvalidError, 'error');
      } else {
        showToast(t.cafeTeam.actionError, 'error');
      }
      await loadEntries();
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (entry: CafeTeamMember) => {
    setBusyId(`decline:${entry.id}`);
    try {
      await declineCafeTeamInviteInCloud(entry.id);
      await loadEntries();
    } catch (err) {
      console.error('Failed to decline cafe team invite:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (entry: CafeTeamMember) => {
    setBusyId(`delete:${entry.id}`);
    try {
      await deleteCafeTeamMemberInCloud(entry.id);
      setConfirmLeaveId(null);
      await loadEntries();
    } catch (err) {
      console.error('Failed to delete cafe team entry:', err);
      showToast(t.cafeTeam.actionError, 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return null;
  }

  if (
    !loadError &&
    pendingInvites.length === 0 &&
    activeWorkplaces.length === 0 &&
    declinedInvites.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-4">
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
            onClick={() => void loadEntries()}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.common.retry}</span>
          </button>
        </section>
      )}

      {/* Pending Invites (Own Profile Only) */}
      {isOwn && pendingInvites.length > 0 && (
        <section
          aria-label={t.cafeTeam.myInvitesTitle}
          className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-4 space-y-3"
        >
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#8E1B1B] shrink-0" />
            <span>{t.cafeTeam.myInvitesTitle}</span>
          </h3>

          <div className="space-y-3">
            {pendingInvites.map((invite) => {
              const roleLabel = getCafeTeamRoleLabel(invite.role, t.cafeTeam);
              const isBusy = busyId === `accept:${invite.id}` || busyId === `decline:${invite.id}`;
              return (
                <div
                  key={invite.id}
                  className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#E6D8C6] space-y-3"
                >
                  <p className="text-sm font-bold text-[#2A1A14] leading-relaxed break-words">
                    <bdi dir="auto">{invite.cafeName}</bdi>{' '}
                    {t.cafeTeam.memberInviteSuffix}
                    {roleLabel}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAccept(invite)}
                      className="flex-1 min-w-[120px] min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-60"
                    >
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{t.cafeTeam.acceptButton}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecline(invite)}
                      className="flex-1 min-w-[120px] min-h-[44px] px-4 rounded-xl border border-[#8E1B1B]/35 bg-white text-[#8E1B1B] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <X className="w-4 h-4 shrink-0" />
                      <span>{t.cafeTeam.declineButton}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-[#7A675C] leading-relaxed">
                    {t.cafeTeam.acceptPublicNote}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Workplaces (Own & Other Members) */}
      {activeWorkplaces.length > 0 && (
        <section
          aria-label={t.cafeTeam.myWorkplacesTitle}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3"
        >
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#8E1B1B] shrink-0" />
            <span>{t.cafeTeam.myWorkplacesTitle}</span>
          </h3>

          <div className="space-y-2.5">
            {activeWorkplaces.map((entry) => {
              const roleLabel = getCafeTeamRoleLabel(entry.role, t.cafeTeam);
              const isConfirming = confirmLeaveId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'cafes', cafeId: entry.cafeId })}
                      className="min-h-[44px] flex-1 min-w-[180px] text-start inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#2A1A14] hover:text-[#8E1B1B] transition-colors"
                    >
                      <span className="break-words">
                        {t.cafeTeam.worksAtPrefix}{' '}
                        <bdi dir="auto">{entry.cafeName}</bdi> – {roleLabel}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#8E1B1B] shrink-0" />
                    </button>

                    {isOwn && !isConfirming && (
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveId(entry.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-[#8E1B1B]/35 bg-white text-[#8E1B1B] text-xs font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.cafeTeam.leaveTeamButton}</span>
                      </button>
                    )}
                  </div>

                  {isOwn && isConfirming && (
                    <div className="p-2.5 rounded-xl bg-white border border-[#8E1B1B]/30 space-y-2">
                      <p className="text-xs text-[#8E1B1B] font-semibold">
                        {t.cafeTeam.confirmLeaveTeam}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyId === `delete:${entry.id}`}
                          onClick={() => void handleDelete(entry)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-60"
                        >
                          {t.cafeTeam.leaveTeamButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmLeaveId(null)}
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
        </section>
      )}

      {/* Declined Invites (Own Profile Only) */}
      {isOwn && declinedInvites.length > 0 && (
        <section
          aria-label={t.cafeTeam.declinedInvitesTitle}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5"
        >
          <h3 className="font-heading text-xs font-bold text-[#7A675C]">
            {t.cafeTeam.declinedInvitesTitle}
          </h3>
          <div className="space-y-2">
            {declinedInvites.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-xl bg-[#F6EDE0]/40 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-[#2A1A14] break-words">
                    <bdi dir="auto">{entry.cafeName}</bdi>
                  </div>
                  <div className="text-[11px] text-[#8E1B1B] font-semibold">
                    {t.cafeTeam.declinedBadge}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === `delete:${entry.id}`}
                  onClick={() => void handleDelete(entry)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-white text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.cafeTeam.allowNewInviteButton}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
