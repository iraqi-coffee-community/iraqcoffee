import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coffee,
  Loader2,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Thermometer,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  checkInCafeOpsAttendanceInCloud,
  checkOutCafeOpsAttendanceInCloud,
  createCafeOpsLogInCloud,
} from '../../data/firebaseSync';
import { CAFE_WEEKDAY_LABELS } from '../../lib/cafeFeaturesLogic';
import {
  computeEspressoRatio,
  dayNumberToBaghdadIso,
  findLatestRelevantOpsLog,
  formatBaghdadClockHHMM,
  getBaghdadDayNumber,
  getDefaultClosingLogDayOffset,
  getOpsChecklistTemplate,
  getWeekdayIndexSat0,
  hasFridgeTempAlert,
  isOvernightOpsShift,
  OPS_FRIDGE_TEMP_MAX_C,
  OPS_LOG_TYPES,
  parseOpsNumberInput,
  resolveActiveMemberAttendance,
  type OpsFridgeReading,
  type OpsTasteChoice,
  type OpsWasteCategory,
} from '../../lib/cafeOpsLogic';
import type {
  Cafe,
  CafeOpsAttendance,
  CafeOpsLog,
  CafeOpsLogType,
  CafeOpsShift,
  CafeOpsStaffNote,
} from '../../types';

interface CafeOpsTodayTabProps {
  cafe: Cafe;
  role: 'leader' | 'member';
  isActiveTeamMember: boolean;
  isWritable: boolean;
  logs: CafeOpsLog[];
  shifts: CafeOpsShift[];
  attendance: CafeOpsAttendance[];
  staffNotes: CafeOpsStaffNote[];
  onRefresh: () => Promise<void>;
}

export const CafeOpsTodayTab: React.FC<CafeOpsTodayTabProps> = ({
  cafe,
  role,
  isActiveTeamMember,
  isWritable,
  logs,
  shifts,
  attendance,
  staffNotes,
  onRefresh,
}) => {
  const { firebaseUser, currentMember, lang, showToast, t } = useApp();
  const uid = firebaseUser?.uid || '';
  const todayDay = getBaghdadDayNumber();

  const logLabels: Record<CafeOpsLogType, string> = useMemo(
    () => ({
      opening: t.cafeOps.logOpening,
      closing: t.cafeOps.logClosing,
      dialin: t.cafeOps.logDialin,
      temps_water: t.cafeOps.logTempsWater,
      waste: t.cafeOps.logWaste,
      cleaning_weekly: t.cafeOps.logCleaningWeekly,
      cleaning_monthly: t.cafeOps.logCleaningMonthly,
    }),
    [t.cafeOps]
  );

  const tasteOptions: { value: OpsTasteChoice; label: string }[] = useMemo(
    () => [
      { value: 'sour', label: t.cafeOps.tasteSour },
      { value: 'balanced', label: t.cafeOps.tasteBalanced },
      { value: 'bitter', label: t.cafeOps.tasteBitter },
    ],
    [t.cafeOps]
  );

  const wasteCategories: { value: OpsWasteCategory; label: string }[] = useMemo(
    () => [
      { value: 'milk_ml', label: t.cafeOps.wasteMilkMl },
      { value: 'shots_count', label: t.cafeOps.wasteShotsCount },
      { value: 'beans_g', label: t.cafeOps.wasteBeansG },
      { value: 'other', label: t.cafeOps.wasteOther },
    ],
    [t.cafeOps]
  );

  // Attendance actions (supports overnight open check-in from yesterday within 24h)
  const [attBusy, setAttBusy] = useState(false);
  const attState = useMemo(
    () => resolveActiveMemberAttendance(attendance, uid),
    [attendance, uid]
  );

  const handleCheckIn = async () => {
    if (!uid || !isWritable || !isActiveTeamMember || !attState.canCheckInToday) return;
    setAttBusy(true);
    try {
      await checkInCafeOpsAttendanceInCloud(cafe.id, uid, todayDay);
      showToast(t.cafeOps.checkedInToast);
      await onRefresh();
    } catch (err) {
      console.error('Check-in failed:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setAttBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!uid || !attState.openAttendance) return;
    setAttBusy(true);
    try {
      await checkOutCafeOpsAttendanceInCloud(cafe.id, attState.openAttendance.id);
      showToast(t.cafeOps.checkedOutToast);
      await onRefresh();
    } catch (err) {
      console.error('Check-out failed:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setAttBusy(false);
    }
  };

  // Active form modal/card state
  const [openLogType, setOpenLogType] = useState<CafeOpsLogType | null>(null);
  const [logDayOffset, setLogDayOffset] = useState<0 | -1>(0);
  const [logNote, setLogNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Checklist form state
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({});
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);

  // Dial-in form state
  const [dialCrop, setDialCrop] = useState('');
  const [dialRoastery, setDialRoastery] = useState('');
  const [dialGrinder, setDialGrinder] = useState('');
  const [dialSetting, setDialSetting] = useState('');
  const [dialDose, setDialDose] = useState('');
  const [dialYield, setDialYield] = useState('');
  const [dialTimeSec, setDialTimeSec] = useState('');
  const [dialTempC, setDialTempC] = useState('');
  const [dialTaste, setDialTaste] = useState<OpsTasteChoice>('balanced');
  const [dialApproved, setDialApproved] = useState(true);

  // Temps & Water form state
  const [fridgeRows, setFridgeRows] = useState<Array<{ name: string; tempInput: string }>>(() => [
    { name: `${t.cafeOps.milkFridgeDefault} 1`, tempInput: '' },
    { name: `${t.cafeOps.milkFridgeDefault} 2`, tempInput: '' },
  ]);
  const [tdsInput, setTdsInput] = useState('');

  // Waste form state
  const [wasteCat, setWasteCat] = useState<OpsWasteCategory>('milk_ml');
  const [wasteAmount, setWasteAmount] = useState('');
  const [wasteReason, setWasteReason] = useState('');

  const openLogForm = (type: CafeOpsLogType) => {
    setOpenLogType(type);
    setLogDayOffset(type === 'closing' ? getDefaultClosingLogDayOffset() : 0);
    setLogNote('');
    setFormError(null);
    setConfirmIncomplete(false);
    setCheckedMap({});
  };

  // Latest relevant log per type (supports after-midnight closing, weekly Sat-Fri, monthly Baghdad)
  const latestRelevantByType = useMemo(() => {
    const pool = role === 'member' ? logs.filter((l) => l.byUid === uid) : logs;
    const map = new Map<CafeOpsLogType, CafeOpsLog>();
    for (const logType of OPS_LOG_TYPES) {
      const latest = findLatestRelevantOpsLog(logType, pool);
      if (latest) {
        map.set(logType, latest);
      }
    }
    return map;
  }, [logs, role, uid]);

  // Last approved dial-in (for barista: own last approved; for leader: cafe's last approved)
  const lastApprovedDialIn = useMemo(() => {
    return (
      logs.find((l) => {
        if (l.type !== 'dialin') return false;
        if (l.data?.approved !== true) return false;
        if (role === 'member' && l.byUid !== uid) return false;
        return true;
      }) || null
    );
  }, [logs, role, uid]);

  const upcomingMyShifts = useMemo(
    () =>
      shifts
        .filter((s) => s.memberUid === uid && s.dayNumber >= todayDay)
        .sort((a, b) => a.dayNumber - b.dayNumber || a.start.localeCompare(b.start))
        .slice(0, 14),
    [shifts, uid, todayDay]
  );

  const myStaffNotes = useMemo(
    () =>
      staffNotes
        .filter((n) => n.memberUid === uid)
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [staffNotes, uid]
  );

  const parsedFridgesForAlert = useMemo<OpsFridgeReading[]>(() => {
    const out: OpsFridgeReading[] = [];
    for (const row of fridgeRows) {
      const n = parseOpsNumberInput(row.tempInput);
      if (row.name.trim() && n !== null) {
        out.push({ name: row.name.trim(), tempC: n });
      }
    }
    return out;
  }, [fridgeRows]);

  const liveFridgeAlert = hasFridgeTempAlert(parsedFridgesForAlert);
  const liveDialRatio = computeEspressoRatio(dialDose, dialYield);

  const submitLog = async (allowIncompleteChecklist = false) => {
    if (!openLogType || !uid || !isWritable) return;
    const byName = (currentMember?.fullName || '').trim();
    if (byName.length < 2) {
      setFormError(t.cafeOps.errCompleteName);
      return;
    }

    const dayNumber = todayDay + logDayOffset;
    let data: Record<string, unknown> = {};

    if (
      openLogType === 'opening' ||
      openLogType === 'closing' ||
      openLogType === 'cleaning_weekly' ||
      openLogType === 'cleaning_monthly'
    ) {
      const tpl = getOpsChecklistTemplate(openLogType);
      const checkedItems: string[] = [];
      const missingItems: string[] = [];
      tpl.flatItems.forEach((item, idx) => {
        if (checkedMap[idx]) checkedItems.push(item);
        else missingItems.push(item);
      });
      if (missingItems.length > 0 && !allowIncompleteChecklist) {
        setConfirmIncomplete(true);
        return;
      }
      data = {
        checkedCount: checkedItems.length,
        totalCount: tpl.flatItems.length,
        checkedItems,
        missingItems,
      };
    } else if (openLogType === 'dialin') {
      const dose = parseOpsNumberInput(dialDose);
      const yld = parseOpsNumberInput(dialYield);
      const timeSec = parseOpsNumberInput(dialTimeSec);
      const tempC = dialTempC.trim() ? parseOpsNumberInput(dialTempC) : null;
      if (!dialCrop.trim()) {
        setFormError(t.cafeOps.errCropRequired);
        return;
      }
      if (dose === null || dose <= 0 || yld === null || yld <= 0) {
        setFormError(t.cafeOps.errDoseYieldRequired);
        return;
      }
      if (timeSec === null || timeSec <= 0) {
        setFormError(t.cafeOps.errTimeRequired);
        return;
      }
      data = {
        crop: dialCrop.trim().slice(0, 80),
        roastery: dialRoastery.trim().slice(0, 80),
        grinder: dialGrinder.trim().slice(0, 80),
        grindSetting: dialSetting.trim().slice(0, 40),
        doseGrams: dose,
        yieldGrams: yld,
        ratio: computeEspressoRatio(dose, yld) || '',
        timeSeconds: timeSec,
        tempC: tempC ?? null,
        taste: dialTaste,
        approved: dialApproved,
      };
    } else if (openLogType === 'temps_water') {
      const fridges: OpsFridgeReading[] = [];
      for (const row of fridgeRows) {
        if (!row.name.trim() && !row.tempInput.trim()) continue;
        const num = parseOpsNumberInput(row.tempInput);
        if (!row.name.trim() || num === null) {
          setFormError(t.cafeOps.errFridgeInvalid);
          return;
        }
        fridges.push({ name: row.name.trim().slice(0, 60), tempC: num });
      }
      const tds = tdsInput.trim() ? parseOpsNumberInput(tdsInput) : null;
      if (fridges.length === 0 && tds === null) {
        setFormError(t.cafeOps.errTempOrTdsRequired);
        return;
      }
      data = {
        fridges,
        hasTempAlert: hasFridgeTempAlert(fridges),
        tdsPpm: tds,
      };
    } else if (openLogType === 'waste') {
      const qty = parseOpsNumberInput(wasteAmount);
      if (qty === null || qty <= 0) {
        setFormError(t.cafeOps.errWasteQtyRequired);
        return;
      }
      data = {
        category: wasteCat,
        amount: qty,
        reason: wasteReason.trim().slice(0, 200),
      };
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await createCafeOpsLogInCloud(cafe.id, {
        type: openLogType,
        dayNumber,
        byUid: uid,
        byName,
        data,
        note: logNote,
      });
      showToast(t.cafeOps.logSavedToast);
      setOpenLogType(null);
      setConfirmIncomplete(false);
      // Clear only after confirmed save success (never on failure)
      setLogNote('');
      setCheckedMap({});
      setWasteAmount('');
      setWasteReason('');
      await onRefresh();
    } catch (err) {
      console.error('Failed to save ops log:', err);
      // Never clear user input on error
      setFormError(t.cafeOps.actionError);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Attendance Check-In / Check-Out Card */}
      {isActiveTeamMember && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#8E1B1B]" />
              <span>{t.cafeOps.attendanceCardTitle}</span>
            </h3>
            <span className="text-[11px] font-semibold text-[#7A675C] tabular-nums">
              {dayNumberToBaghdadIso(todayDay)}
            </span>
          </div>

          {attState.isOpenFromPreviousDay && attState.openAttendance && (
            <div className="text-xs font-bold text-[#8E5B00] bg-[#FDF6E7] border border-[#C49A3F] rounded-xl px-3 py-2 tabular-nums">
              {t.cafeOps.yesterdayCheckInPrefix}{' '}
              <span dir="ltr">{formatBaghdadClockHHMM(attState.openAttendance.inAtMs)}</span>
            </div>
          )}

          {attState.expiredOpenAttendance && (
            <div
              role="alert"
              className="text-xs font-bold text-[#8E1B1B] bg-[#8E1B1B]/10 border border-[#8E1B1B]/40 rounded-xl px-3 py-2 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.cafeOps.checkoutExpiredNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={attBusy || !attState.canCheckInToday || !isWritable}
              onClick={() => void handleCheckIn()}
              className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-50"
            >
              {attBusy && attState.canCheckInToday ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>
                {attState.isOpenFromPreviousDay && attState.openAttendance
                  ? `${t.cafeOps.yesterdayCheckInPrefix} ${formatBaghdadClockHHMM(attState.openAttendance.inAtMs)}`
                  : attState.todayAttendance
                  ? `${t.cafeOps.checkInButton} (${formatBaghdadClockHHMM(attState.todayAttendance.inAtMs)})`
                  : t.cafeOps.checkInButton}
              </span>
            </button>

            <button
              type="button"
              disabled={attBusy || !attState.canCheckOut}
              onClick={() => void handleCheckOut()}
              className="min-h-[44px] px-4 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {attBusy && attState.canCheckOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4 text-[#8E1B1B]" />
              )}
              <span>
                {attState.isOpenFromPreviousDay && attState.openAttendance
                  ? `${t.cafeOps.checkOutButton} (${t.cafeOps.yesterdayLabel})`
                  : !attState.openAttendance && attState.todayAttendance?.outAtMs
                  ? `${t.cafeOps.checkOutButton} (${formatBaghdadClockHHMM(attState.todayAttendance.outAtMs)})`
                  : t.cafeOps.checkOutButton}
              </span>
            </button>
          </div>

          {attState.todayAttendance?.correctedByUid && (
            <div className="text-[11px] font-semibold text-[#8E5B00] bg-[#FDF6E7] border border-[#C49A3F]/50 rounded-lg px-2.5 py-1.5">
              {t.cafeOps.checkoutCorrectedBadge}
            </div>
          )}

          <p className="text-[11px] text-[#7A675C]">{t.cafeOps.attendancePrivacyNote}</p>
        </section>
      )}

      {/* Last Approved Espresso Dial-In Summary */}
      {lastApprovedDialIn && (
        <section className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-4 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-xs sm:text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Coffee className="w-4 h-4 text-[#8E1B1B]" />
              <span>
                {role === 'member'
                  ? t.cafeOps.lastApprovedDialInOwn
                  : t.cafeOps.lastApprovedDialInCafe}
              </span>
            </h3>
            <span className="text-[11px] text-[#7A675C] tabular-nums">
              {lastApprovedDialIn.byName} · {dayNumberToBaghdadIso(lastApprovedDialIn.dayNumber)}{' '}
              {formatBaghdadClockHHMM(lastApprovedDialIn.createdAtMs)}
            </span>
          </div>
          <div className="text-xs text-[#2A1A14] flex flex-wrap gap-x-3 gap-y-1">
            <span>
              <strong>{String(lastApprovedDialIn.data.crop || '')}</strong>
              {lastApprovedDialIn.data.roastery
                ? ` (${String(lastApprovedDialIn.data.roastery)})`
                : ''}
            </span>
            {Boolean(lastApprovedDialIn.data.grinder) && (
              <span>
                {t.cafeOps.grinderLabel}: {String(lastApprovedDialIn.data.grinder)}
                {lastApprovedDialIn.data.grindSetting
                  ? ` #${String(lastApprovedDialIn.data.grindSetting)}`
                  : ''}
              </span>
            )}
            <span className="tabular-nums">
              {String(lastApprovedDialIn.data.doseGrams || '—')}
              {t.cafeOps.gramUnit} → {String(lastApprovedDialIn.data.yieldGrams || '—')}
              {t.cafeOps.gramUnit} ({String(lastApprovedDialIn.data.ratio || '—')}) ·{' '}
              {String(lastApprovedDialIn.data.timeSeconds || '—')}
              {t.cafeOps.secUnit}
            </span>
          </div>
        </section>
      )}

      {/* 7 Quality Log Cards */}
      <section className="space-y-2.5">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
          <ClipboardCheck className="w-4 h-4 text-[#8E1B1B]" />
          <span>{role === 'member' ? t.cafeOps.myLogsTodayTitle : t.cafeOps.todayLogsTitle}</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {OPS_LOG_TYPES.map((logType) => {
            const latest = latestRelevantByType.get(logType);
            const active = openLogType === logType;
            const showDate =
              latest &&
              (logType === 'cleaning_weekly' ||
                logType === 'cleaning_monthly' ||
                latest.dayNumber !== todayDay);
            return (
              <div
                key={logType}
                className={`bg-[#FFFDF9] border rounded-2xl p-3.5 flex items-center justify-between gap-2 ${
                  active ? 'border-[#8E1B1B] ring-1 ring-[#8E1B1B]/20' : 'border-[#E6D8C6]'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-heading text-xs sm:text-sm font-bold text-[#2A1A14]">
                    {logLabels[logType]}
                  </div>
                  {latest ? (
                    <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1 flex-wrap tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {t.cafeOps.doneLabel} – {latest.byName} –{' '}
                        {showDate
                          ? dayNumberToBaghdadIso(latest.dayNumber)
                          : formatBaghdadClockHHMM(latest.createdAtMs)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#7A675C]">{t.cafeOps.notDoneYet}</div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!isWritable}
                  onClick={() => (active ? setOpenLogType(null) : openLogForm(logType))}
                  className="min-h-[44px] px-3 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold shrink-0 hover:bg-[#efe1cc] disabled:opacity-50"
                >
                  {active ? t.common.close : t.cafeOps.recordButton}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Log Form Panel */}
      {openLogType && isWritable && (
        <section className="bg-[#FFFDF9] border-2 border-[#C49A3F] rounded-2xl p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-heading text-sm sm:text-base font-bold text-[#8E1B1B]">
              {logLabels[openLogType]}
            </h4>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={logDayOffset === 0}
                onClick={() => setLogDayOffset(0)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border ${
                  logDayOffset === 0
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                {t.cafeOps.todayLabel}
              </button>
              <button
                type="button"
                aria-pressed={logDayOffset === -1}
                onClick={() => setLogDayOffset(-1)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border ${
                  logDayOffset === -1
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                {t.cafeOps.yesterdayLabel}
              </button>
            </div>
          </div>

          {/* Checklist Forms */}
          {(openLogType === 'opening' ||
            openLogType === 'closing' ||
            openLogType === 'cleaning_weekly' ||
            openLogType === 'cleaning_monthly') &&
            (() => {
              const tpl = getOpsChecklistTemplate(openLogType);
              let runningIdx = 0;
              return (
                <div className="space-y-3">
                  {tpl.sections.map((sec) => (
                    <div key={sec.heading} className="space-y-1.5">
                      <div className="text-xs font-bold text-[#7A675C]">{sec.heading}</div>
                      <div className="space-y-1.5">
                        {sec.items.map((itemText) => {
                          const idx = runningIdx++;
                          const checked = Boolean(checkedMap[idx]);
                          return (
                            <label
                              key={idx}
                              className={`flex items-start gap-2.5 p-2.5 rounded-xl border min-h-[44px] cursor-pointer ${
                                checked
                                  ? 'bg-emerald-50/70 border-emerald-300'
                                  : 'bg-white border-[#E6D8C6]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setCheckedMap((prev) => ({ ...prev, [idx]: e.target.checked }));
                                  setConfirmIncomplete(false);
                                }}
                                className="w-5 h-5 mt-0.5 accent-[#8E1B1B] shrink-0"
                              />
                              <span className="text-xs text-[#2A1A14] leading-relaxed">
                                {itemText}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {confirmIncomplete && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] space-y-2"
                    >
                      <p className="text-xs font-bold text-[#8E5B00]">
                        {t.cafeOps.incompleteChecklistWarning}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void submitLog(true)}
                          className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                        >
                          {t.cafeOps.submitAnywayButton}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmIncomplete(false)}
                          className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14]"
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* Espresso Dial-In Form */}
          {openLogType === 'dialin' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={dialCrop}
                  onChange={(e) => setDialCrop(e.target.value)}
                  placeholder={t.cafeOps.cropPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <input
                  type="text"
                  value={dialRoastery}
                  onChange={(e) => setDialRoastery(e.target.value)}
                  placeholder={t.cafeOps.roasteryPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <input
                  type="text"
                  value={dialGrinder}
                  onChange={(e) => setDialGrinder(e.target.value)}
                  placeholder={t.cafeOps.grinderPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={dialSetting}
                  onChange={(e) => setDialSetting(e.target.value)}
                  placeholder={t.cafeOps.grindSettingPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dialDose}
                  onChange={(e) => setDialDose(e.target.value)}
                  placeholder={t.cafeOps.dosePlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dialYield}
                  onChange={(e) => setDialYield(e.target.value)}
                  placeholder={t.cafeOps.yieldPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dialTimeSec}
                  onChange={(e) => setDialTimeSec(e.target.value)}
                  placeholder={t.cafeOps.timeSecPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={dialTempC}
                  onChange={(e) => setDialTempC(e.target.value)}
                  placeholder={t.cafeOps.tempCPlaceholder}
                  className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
                />
              </div>

              {liveDialRatio && (
                <div className="p-2.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] text-xs font-bold text-[#2A1A14] tabular-nums">
                  {t.cafeOps.autoRatioLabel} <span dir="ltr">{liveDialRatio}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#7A675C]">{t.cafeOps.tasteLabel}</div>
                <div className="flex flex-wrap gap-2">
                  {tasteOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={dialTaste === opt.value}
                      onClick={() => setDialTaste(opt.value)}
                      className={`min-h-[44px] px-4 rounded-xl text-xs font-bold border ${
                        dialTaste === opt.value
                          ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                          : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dialApproved}
                  onChange={(e) => setDialApproved(e.target.checked)}
                  className="w-5 h-5 accent-[#8E1B1B]"
                />
                <span className="text-xs font-bold text-[#2A1A14]">
                  {t.cafeOps.approvedDialInCheckbox}
                </span>
              </label>
            </div>
          )}

          {/* Temps & Water Form */}
          {openLogType === 'temps_water' && (
            <div className="space-y-3">
              <div className="space-y-2">
                {fridgeRows.map((row, idx) => {
                  const val = parseOpsNumberInput(row.tempInput);
                  const overLimit = val !== null && val > OPS_FRIDGE_TEMP_MAX_C;
                  return (
                    <div key={idx} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) =>
                          setFridgeRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))
                          )
                        }
                        placeholder={t.cafeOps.fridgeNamePlaceholder}
                        className="flex-1 min-w-[140px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        dir="ltr"
                        value={row.tempInput}
                        onChange={(e) =>
                          setFridgeRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, tempInput: e.target.value } : r
                            )
                          )
                        }
                        placeholder="°C"
                        className={`w-24 min-h-[44px] rounded-xl border px-3 text-xs font-bold text-left tabular-nums ${
                          overLimit
                            ? 'border-[#8E1B1B] bg-[#8E1B1B]/5 text-[#8E1B1B]'
                            : 'border-[#E6D8C6] bg-white text-[#2A1A14]'
                        }`}
                      />
                      {fridgeRows.length > 1 && (
                        <button
                          type="button"
                          aria-label={t.cafeOps.deleteFridgeAria}
                          onClick={() =>
                            setFridgeRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/30 bg-white flex items-center justify-center text-[#8E1B1B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setFridgeRows((prev) => [
                      ...prev,
                      { name: `${t.cafeOps.fridgeDefaultPrefix} ${prev.length + 1}`, tempInput: '' },
                    ])
                  }
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{t.cafeOps.addFridgeButton}</span>
                </button>
              </div>

              {liveFridgeAlert && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#8E1B1B]/10 border border-[#8E1B1B] text-xs font-bold text-[#8E1B1B] flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t.cafeOps.fridgeTempAlert}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#2A1A14] flex items-center gap-1.5">
                  <Thermometer className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{t.cafeOps.tdsLabel}</span>
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={tdsInput}
                  onChange={(e) => setTdsInput(e.target.value)}
                  placeholder={t.cafeOps.tdsPlaceholder}
                  className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
                />
              </div>
            </div>
          )}

          {/* Waste Form */}
          {openLogType === 'waste' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {wasteCategories.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={wasteCat === cat.value}
                    onClick={() => setWasteCat(cat.value)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border ${
                      wasteCat === cat.value
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={wasteAmount}
                onChange={(e) => setWasteAmount(e.target.value)}
                placeholder={t.cafeOps.wasteAmountPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left tabular-nums"
              />
              <input
                type="text"
                value={wasteReason}
                onChange={(e) => setWasteReason(e.target.value)}
                placeholder={t.cafeOps.wasteReasonPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
            </div>
          )}

          {/* Optional Note */}
          <textarea
            rows={2}
            maxLength={500}
            value={logNote}
            onChange={(e) => setLogNote(e.target.value.slice(0, 500))}
            placeholder={t.cafeOps.optionalNotePlaceholder}
            className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs text-[#2A1A14]"
          />

          {formError && (
            <p role="alert" className="text-xs font-bold text-[#8E1B1B]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitLog(false)}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{t.cafeOps.saveLogButton}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpenLogType(null)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
            >
              {t.common.cancel}
            </button>
          </div>
        </section>
      )}

      {/* Upcoming Shifts for Current Member */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
          <CalendarClock className="w-4 h-4 text-[#8E1B1B]" />
          <span>{t.cafeOps.myUpcomingShiftsTitle}</span>
        </h3>
        {upcomingMyShifts.length === 0 ? (
          <p className="text-xs text-[#7A675C]">{t.cafeOps.noUpcomingShifts}</p>
        ) : (
          <div className="space-y-2">
            {upcomingMyShifts.map((sh) => {
              const weekdayIdx = getWeekdayIndexSat0(sh.dayNumber);
              const overnight = isOvernightOpsShift(sh.start, sh.end);
              return (
                <div
                  key={sh.id}
                  className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#2A1A14]">
                      {CAFE_WEEKDAY_LABELS[weekdayIdx][lang]} ·{' '}
                      <span className="tabular-nums">{dayNumberToBaghdadIso(sh.dayNumber)}</span>
                    </div>
                    {sh.note && <div className="text-[11px] text-[#7A675C] mt-0.5">{sh.note}</div>}
                  </div>
                  <div className="flex items-center gap-1.5 font-bold text-[#8E1B1B] tabular-nums">
                    <span dir="ltr">
                      {sh.start} – {sh.end}
                    </span>
                    {overnight && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FDF6E7] border border-[#C49A3F] text-[10px] text-[#8E5B00]">
                        {t.cafeOps.nextDayLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Staff Notes visible to the Member */}
      {myStaffNotes.length > 0 && (
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-[#8E1B1B]" />
            <span>{t.cafeOps.myStaffNotesTitle}</span>
          </h3>
          <div className="space-y-2">
            {myStaffNotes.map((note) => (
              <div
                key={note.id}
                className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-1 text-xs"
              >
                <p className="text-[#2A1A14] leading-relaxed break-words">{note.text}</p>
                <div className="text-[10px] text-[#7A675C] tabular-nums">
                  {dayNumberToBaghdadIso(getBaghdadDayNumber(note.createdAtMs || Date.now()))}{' '}
                  {formatBaghdadClockHHMM(note.createdAtMs)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
