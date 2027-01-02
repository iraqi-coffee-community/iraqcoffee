import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  activateCafeOpsInCloud,
  fetchActiveCafeTeamInCloud,
  fetchCafeOpsAttendanceForLeaderInCloud,
  fetchCafeOpsAttendanceForMemberInCloud,
  fetchCafeOpsConfigInCloud,
  fetchCafeOpsLogsForLeaderInCloud,
  fetchCafeOpsLogsForMemberInCloud,
  fetchCafeOpsShiftsForLeaderInCloud,
  fetchCafeOpsShiftsForMemberInCloud,
  fetchCafeOpsStaffNotesForLeaderInCloud,
  fetchCafeOpsStaffNotesForMemberInCloud,
  fetchOwnCafeTeamEntryInCloud,
} from '../../data/firebaseSync';
import {
  evaluateCafeOpsSubscription,
  getBaghdadDayNumber,
  resolveCafeOpsRole,
} from '../../lib/cafeOpsLogic';
import { isCafeTeamLeaderForCafe } from '../../lib/cafeTeamLogic';
import type {
  Cafe,
  CafeOpsAttendance,
  CafeOpsConfig,
  CafeOpsLog,
  CafeOpsShift,
  CafeOpsStaffNote,
  CafeTeamMember,
} from '../../types';
import { CafeOpsMonitorTab } from './CafeOpsMonitorTab';
import { CafeOpsTodayTab } from './CafeOpsTodayTab';

interface CafeOpsViewProps {
  cafe: Cafe;
  onBackToCafe: () => void;
}

export const CafeOpsView: React.FC<CafeOpsViewProps> = ({ cafe, onBackToCafe }) => {
  const { firebaseUser, showToast, t } = useApp();
  const uid = firebaseUser?.uid || '';

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [ownTeamEntry, setOwnTeamEntry] = useState<CafeTeamMember | null>(null);
  const [activeTeam, setActiveTeam] = useState<CafeTeamMember[]>([]);

  const [config, setConfig] = useState<CafeOpsConfig | null>(null);
  const [loadingOps, setLoadingOps] = useState(false);
  const [opsError, setOpsError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);

  const [logs, setLogs] = useState<CafeOpsLog[]>([]);
  const [shifts, setShifts] = useState<CafeOpsShift[]>([]);
  const [attendance, setAttendance] = useState<CafeOpsAttendance[]>([]);
  const [staffNotes, setStaffNotes] = useState<CafeOpsStaffNote[]>([]);

  const [activeTab, setActiveTab] = useState<'today' | 'monitor'>('today');

  const loadSeqRef = useRef(0);

  const isLeader = useMemo(
    () => Boolean(uid && isCafeTeamLeaderForCafe(cafe, uid)),
    [cafe, uid]
  );

  const role = useMemo(() => {
    const teamList = ownTeamEntry ? [ownTeamEntry] : [];
    return resolveCafeOpsRole(cafe, uid, teamList);
  }, [cafe, uid, ownTeamEntry]);

  const isActiveTeamMember = Boolean(ownTeamEntry && ownTeamEntry.status === 'active');

  const loadAll = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    if (!uid) {
      setCheckingAccess(false);
      setOwnTeamEntry(null);
      setConfig(null);
      return;
    }

    setCheckingAccess(true);
    setAccessError(null);
    setOpsError(null);

    try {
      const ownEntry = await fetchOwnCafeTeamEntryInCloud(cafe.id, uid);
      if (seq !== loadSeqRef.current) return;
      setOwnTeamEntry(ownEntry);

      const currentRole = resolveCafeOpsRole(cafe, uid, ownEntry ? [ownEntry] : []);
      setCheckingAccess(false);

      if (currentRole === 'none') {
        return;
      }

      setLoadingOps(true);
      const cfg = await fetchCafeOpsConfigInCloud(cafe.id);
      if (seq !== loadSeqRef.current) return;
      setConfig(cfg);

      if (!cfg) {
        setLogs([]);
        setShifts([]);
        setAttendance([]);
        setStaffNotes([]);
        return;
      }

      const todayDay = getBaghdadDayNumber();
      const fromDay = todayDay - 31;

      if (currentRole === 'leader') {
        const [teamRows, logRows, shiftRows, attRows, noteRows] = await Promise.all([
          fetchActiveCafeTeamInCloud(cafe.id),
          fetchCafeOpsLogsForLeaderInCloud(cafe.id, fromDay),
          fetchCafeOpsShiftsForLeaderInCloud(cafe.id, fromDay),
          fetchCafeOpsAttendanceForLeaderInCloud(cafe.id, fromDay),
          fetchCafeOpsStaffNotesForLeaderInCloud(cafe.id),
        ]);
        if (seq !== loadSeqRef.current) return;
        setActiveTeam(teamRows);
        setLogs(logRows);
        setShifts(shiftRows);
        setAttendance(attRows);
        setStaffNotes(noteRows);
      } else {
        const [logRows, shiftRows, attRows, noteRows] = await Promise.all([
          fetchCafeOpsLogsForMemberInCloud(cafe.id, uid),
          fetchCafeOpsShiftsForMemberInCloud(cafe.id, uid),
          fetchCafeOpsAttendanceForMemberInCloud(cafe.id, uid),
          fetchCafeOpsStaffNotesForMemberInCloud(cafe.id, uid),
        ]);
        if (seq !== loadSeqRef.current) return;
        setLogs(logRows);
        setShifts(shiftRows);
        setAttendance(attRows);
        setStaffNotes(noteRows);
      }
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      console.error('Failed to load cafe_ops data:', err);
      setCheckingAccess(false);
      setOpsError(t.cafeOps.loadError);
    } finally {
      if (seq === loadSeqRef.current) {
        setLoadingOps(false);
      }
    }
  }, [cafe, uid, t.cafeOps.loadError]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleActivate = async () => {
    if (!uid || !isLeader) return;
    setActivating(true);
    try {
      const created = await activateCafeOpsInCloud(cafe.id, uid);
      setConfig(created);
      showToast(t.cafeOps.activatedToast);
      await loadAll();
    } catch (err) {
      console.error('Failed to activate cafe_ops:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setActivating(false);
    }
  };

  const subState = useMemo(() => evaluateCafeOpsSubscription(config), [config]);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <button
          type="button"
          onClick={onBackToCafe}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1.5"
        >
          <ArrowRight className="w-4 h-4 text-[#8E1B1B]" />
          <span>{t.cafeMenu.backToCafeButton}</span>
        </button>

        {role !== 'none' && config && (
          <button
            type="button"
            disabled={loadingOps}
            onClick={() => void loadAll()}
            className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 text-[#8E1B1B] ${loadingOps ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        )}
      </div>

      {/* Header Banner */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-1">
        <h2 className="font-heading text-lg font-bold text-[#2A1A14] flex items-center gap-2 break-words">
          <ClipboardCheck className="w-5 h-5 text-[#8E1B1B] shrink-0" />
          <span>
            {t.cafeOps.pageTitle} — <bdi dir="auto">{cafe.name}</bdi>
          </span>
        </h2>
        <p className="text-xs text-[#7A675C]">
          {cafe.governorate}
          {cafe.neighborhood ? ` · ${cafe.neighborhood}` : ''}
        </p>
      </section>

      {/* Checking access */}
      {checkingAccess ? (
        <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#7A675C]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8E1B1B]" />
          <span>...</span>
        </div>
      ) : accessError || opsError ? (
        /* Load Error — NEVER treat as empty or unactivated */
        <section
          role="alert"
          className="bg-[#FFFDF9] border border-[#8E1B1B]/35 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#8E1B1B]">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{accessError || opsError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.common.retry}</span>
          </button>
        </section>
      ) : role === 'none' ? (
        /* Private access gate */
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-6 text-center space-y-2.5">
          <Lock className="w-7 h-7 text-[#8E1B1B] mx-auto" />
          <p className="text-sm font-bold text-[#2A1A14]">{t.cafeOps.teamOnlyMessage}</p>
        </section>
      ) : loadingOps && !config ? (
        <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 flex items-center justify-center gap-2 text-xs text-[#7A675C]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8E1B1B]" />
          <span>...</span>
        </div>
      ) : !config ? (
        /* Not Activated Yet */
        <section className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-5 space-y-3.5 text-center">
          <Sparkles className="w-7 h-7 text-[#C49A3F] mx-auto" />
          {isLeader ? (
            <>
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                {t.cafeOps.activateTitle}
              </h3>
              <p className="text-xs text-[#7A675C] leading-relaxed max-w-md mx-auto">
                {t.cafeOps.activateDescription}
              </p>
              <button
                type="button"
                disabled={activating}
                onClick={() => void handleActivate()}
                className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#6F1414] disabled:opacity-60"
              >
                {activating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>{t.cafeOps.activateButton}</span>
              </button>
            </>
          ) : (
            <p className="text-sm font-semibold text-[#7A675C]">{t.cafeOps.notActivatedForStaff}</p>
          )}
        </section>
      ) : (
        /* Activated Workspace */
        <div className="space-y-4">
          {/* Subscription / Trial Status Banner for Leader */}
          {isLeader && subState.isWritable && (
            <div
              className={`rounded-2xl p-3.5 border text-xs flex flex-wrap items-center justify-between gap-2 no-print ${
                subState.reminderLevel === '3d'
                  ? 'bg-[#8E1B1B]/10 border-[#8E1B1B] text-[#8E1B1B]'
                  : subState.reminderLevel === '14d'
                  ? 'bg-[#FDF6E7] border-[#C49A3F] text-[#8E5B00]'
                  : 'bg-[#FFFDF9] border-[#E6D8C6] text-[#2A1A14]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {subState.reminderLevel !== 'none' && (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {subState.phase === 'subscribed'
                    ? t.cafeOps.subscribedStatusLabel
                    : t.cafeOps.trialStatusLabel}
                  : متبقّي {subState.remainingDays} يوم (حتى {subState.effectiveEndsAtIso})
                </span>
              </div>
              {subState.reminderLevel !== 'none' && (
                <span className="font-semibold">
                  {subState.reminderLevel === '3d'
                    ? t.cafeOps.reminder3Days
                    : t.cafeOps.reminder14Days}
                </span>
              )}
            </div>
          )}

          {/* Expired Banner (read/print/export/check-out still work; new writes disabled) */}
          {!subState.isWritable && (
            <div
              role="alert"
              className="rounded-2xl p-4 bg-[#8E1B1B]/10 border border-[#8E1B1B] text-xs sm:text-sm font-bold text-[#8E1B1B] flex items-center gap-2"
            >
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{t.cafeOps.expiredMessage}</span>
            </div>
          )}

          {/* Tabs: "اليوم" (everyone) + "المتابعة" (leader only) */}
          <div className="flex items-center gap-2 no-print" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'today'}
              onClick={() => setActiveTab('today')}
              className={`flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                activeTab === 'today'
                  ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                  : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
              }`}
            >
              {t.cafeOps.todayTabLabel}
            </button>

            {role === 'leader' && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'monitor'}
                onClick={() => setActiveTab('monitor')}
                className={`flex-1 min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold border transition-colors ${
                  activeTab === 'monitor'
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                {t.cafeOps.monitorTabLabel}
              </button>
            )}
          </div>

          {activeTab === 'today' || role !== 'leader' ? (
            <CafeOpsTodayTab
              cafe={cafe}
              role={role}
              isActiveTeamMember={isActiveTeamMember}
              isWritable={subState.isWritable}
              logs={logs}
              shifts={shifts}
              attendance={attendance}
              staffNotes={staffNotes}
              onRefresh={loadAll}
            />
          ) : (
            <CafeOpsMonitorTab
              cafe={cafe}
              isWritable={subState.isWritable}
              activeTeam={activeTeam}
              logs={logs}
              shifts={shifts}
              attendance={attendance}
              staffNotes={staffNotes}
              onRefresh={loadAll}
            />
          )}
        </div>
      )}
    </div>
  );
};
