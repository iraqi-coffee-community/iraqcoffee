import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Edit3,
  Loader2,
  MessageSquare,
  Plus,
  Printer,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  correctCafeOpsAttendanceOutInCloud,
  createCafeOpsShiftInCloud,
  createCafeOpsStaffNoteInCloud,
  deleteCafeOpsLogInCloud,
  deleteCafeOpsShiftInCloud,
  deleteCafeOpsStaffNoteInCloud,
  updateCafeOpsShiftInCloud,
} from '../../data/firebaseSync';
import { CAFE_WEEKDAY_LABELS } from '../../lib/cafeFeaturesLogic';
import {
  baghdadDayClockToUtcMs,
  baghdadIsoToDayNumber,
  buildWeeklyStaffSummaries,
  computeAttendanceLateness,
  dayNumberToBaghdadIso,
  extractFridgesFromLog,
  formatBaghdadClockHHMM,
  generateCafeOpsCsv,
  getBaghdadDayNumber,
  getWeekStartSaturday,
  hasFridgeTempAlert,
  isOvernightOpsShift,
  isValidOpsShiftRange,
  OPS_LOG_TYPES,
  validateAttendanceCheckoutCorrection,
} from '../../lib/cafeOpsLogic';
import type {
  Cafe,
  CafeOpsAttendance,
  CafeOpsLog,
  CafeOpsLogType,
  CafeOpsShift,
  CafeOpsStaffNote,
  CafeTeamMember,
} from '../../types';

interface CafeOpsMonitorTabProps {
  cafe: Cafe;
  isWritable: boolean;
  activeTeam: CafeTeamMember[];
  logs: CafeOpsLog[];
  shifts: CafeOpsShift[];
  attendance: CafeOpsAttendance[];
  staffNotes: CafeOpsStaffNote[];
  onRefresh: () => Promise<void>;
}

const LOG_LABELS_AR: Record<CafeOpsLogType, string> = {
  opening: 'الافتتاح',
  closing: 'الإغلاق',
  dialin: 'معايرة الإسبريسو',
  temps_water: 'الحرارة والماء',
  waste: 'الهدر',
  cleaning_weekly: 'التنظيف الأسبوعي',
  cleaning_monthly: 'التنظيف الشهري',
};

export const CafeOpsMonitorTab: React.FC<CafeOpsMonitorTabProps> = ({
  cafe,
  isWritable,
  activeTeam,
  logs,
  shifts,
  attendance,
  staffNotes,
  onRefresh,
}) => {
  const { firebaseUser, members, lang, showToast, t } = useApp();
  const uid = firebaseUser?.uid || '';
  const todayDay = getBaghdadDayNumber();

  const [weekStartDay, setWeekStartDay] = useState<number>(() => getWeekStartSaturday(todayDay));
  const [attDay, setAttDay] = useState<number>(todayDay);
  const [exportFromIso, setExportFromIso] = useState<string>(() =>
    dayNumberToBaghdadIso(getWeekStartSaturday(todayDay))
  );
  const [exportToIso, setExportToIso] = useState<string>(() =>
    dayNumberToBaghdadIso(getWeekStartSaturday(todayDay) + 6)
  );

  // Shift form state
  const [shiftFormOpen, setShiftFormOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftMemberUid, setShiftMemberUid] = useState('');
  const [shiftDayNumber, setShiftDayNumber] = useState<number>(todayDay);
  const [shiftStart, setShiftStart] = useState('08:00');
  const [shiftEnd, setShiftEnd] = useState('16:00');
  const [shiftNote, setShiftNote] = useState('');
  const [shiftBusy, setShiftBusy] = useState(false);

  // Attendance correction state
  const [correctingAttId, setCorrectingAttId] = useState<string | null>(null);
  const [correctClock, setCorrectClock] = useState('16:00');
  const [correctNextDay, setCorrectNextDay] = useState(false);
  const [correctBusy, setCorrectBusy] = useState(false);

  // Staff note form state
  const [noteMemberUid, setNoteMemberUid] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const memberNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tm of activeTeam) {
      map[tm.memberUid] = tm.memberName || tm.memberUid;
    }
    for (const m of members) {
      if (!map[m.id]) map[m.id] = m.fullName;
    }
    return map;
  }, [activeTeam, members]);

  // 1. Today's summary: done, missing, temp alerts
  const todayLogs = useMemo(
    () => logs.filter((l) => l.dayNumber === todayDay),
    [logs, todayDay]
  );

  const todayTempAlerts = useMemo(() => {
    const alerts: Array<{ log: CafeOpsLog; hotFridges: string[] }> = [];
    for (const log of todayLogs) {
      if (log.type !== 'temps_water') continue;
      const fridges = extractFridgesFromLog(log);
      if (hasFridgeTempAlert(fridges)) {
        alerts.push({
          log,
          hotFridges: fridges.filter((f) => f.tempC > 5).map((f) => `${f.name} (${f.tempC}°C)`),
        });
      }
    }
    return alerts;
  }, [todayLogs]);

  // 2. Weekly shifts (Sat..Fri)
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekStartDay + i),
    [weekStartDay]
  );

  const handleOpenAddShift = (dayNum: number) => {
    setEditingShiftId(null);
    setShiftDayNumber(dayNum);
    setShiftMemberUid(activeTeam[0]?.memberUid || '');
    setShiftStart('08:00');
    setShiftEnd('16:00');
    setShiftNote('');
    setShiftFormOpen(true);
  };

  const handleOpenEditShift = (sh: CafeOpsShift) => {
    setEditingShiftId(sh.id);
    setShiftDayNumber(sh.dayNumber);
    setShiftMemberUid(sh.memberUid);
    setShiftStart(sh.start);
    setShiftEnd(sh.end);
    setShiftNote(sh.note || '');
    setShiftFormOpen(true);
  };

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !isWritable) return;
    if (!shiftMemberUid) {
      showToast('اختر عضواً من الفريق الفعّال أولاً.', 'error');
      return;
    }
    if (!isValidOpsShiftRange(shiftStart, shiftEnd)) {
      showToast('يرجى إدخال وقت بداية ونهاية مختلفين بصيغة HH:MM.', 'error');
      return;
    }
    setShiftBusy(true);
    try {
      if (editingShiftId) {
        await updateCafeOpsShiftInCloud(cafe.id, editingShiftId, {
          dayNumber: shiftDayNumber,
          start: shiftStart,
          end: shiftEnd,
          note: shiftNote,
        });
      } else {
        await createCafeOpsShiftInCloud(cafe.id, {
          memberUid: shiftMemberUid,
          dayNumber: shiftDayNumber,
          start: shiftStart,
          end: shiftEnd,
          note: shiftNote,
          createdByUid: uid,
        });
      }
      setShiftFormOpen(false);
      showToast(t.cafeOps.shiftSavedToast);
      await onRefresh();
    } catch (err) {
      console.error('Failed to save shift:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setShiftBusy(false);
    }
  };

  const handleDeleteShift = async (shiftId: string) => {
    setShiftBusy(true);
    try {
      await deleteCafeOpsShiftInCloud(cafe.id, shiftId);
      showToast(t.cafeOps.deletedToast);
      await onRefresh();
    } catch (err) {
      console.error('Failed to delete shift:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setShiftBusy(false);
    }
  };

  const handleCopyPreviousWeek = async () => {
    if (!uid || !isWritable) return;
    const prevStart = weekStartDay - 7;
    const prevEnd = weekStartDay - 1;
    const activeUids = new Set(activeTeam.map((m) => m.memberUid));
    const prevShifts = shifts.filter(
      (s) => s.dayNumber >= prevStart && s.dayNumber <= prevEnd && activeUids.has(s.memberUid)
    );
    if (prevShifts.length === 0) {
      showToast(t.cafeOps.noPrevWeekShifts, 'error');
      return;
    }
    setShiftBusy(true);
    try {
      let copied = 0;
      for (const ps of prevShifts) {
        const targetDay = ps.dayNumber + 7;
        const already = shifts.some(
          (s) => s.memberUid === ps.memberUid && s.dayNumber === targetDay && s.start === ps.start
        );
        if (already) continue;
        await createCafeOpsShiftInCloud(cafe.id, {
          memberUid: ps.memberUid,
          dayNumber: targetDay,
          start: ps.start,
          end: ps.end,
          note: ps.note,
          createdByUid: uid,
        });
        copied += 1;
      }
      showToast(copied > 0 ? t.cafeOps.copiedPrevWeekToast : t.cafeOps.noPrevWeekShifts);
      await onRefresh();
    } catch (err) {
      console.error('Failed to copy previous week shifts:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setShiftBusy(false);
    }
  };

  // 3. Attendance comparison for selected `attDay`
  const dayAttendanceRows = useMemo(() => {
    const dayShifts = shifts.filter((s) => s.dayNumber === attDay);
    const dayAtts = attendance.filter((a) => a.dayNumber === attDay);
    const uidSet = new Set<string>();
    dayShifts.forEach((s) => uidSet.add(s.memberUid));
    dayAtts.forEach((a) => uidSet.add(a.memberUid));

    return Array.from(uidSet).map((memberUid) => {
      const shift = dayShifts.find((s) => s.memberUid === memberUid) || null;
      const att = dayAtts.find((a) => a.memberUid === memberUid) || null;
      const lateness = shift && att ? computeAttendanceLateness(shift, att) : { lateMinutes: 0, isLate: false };
      return {
        memberUid,
        memberName: memberNameMap[memberUid] || memberUid,
        shift,
        att,
        lateness,
      };
    });
  }, [shifts, attendance, attDay, memberNameMap]);

  const handleCorrectCheckout = async (att: CafeOpsAttendance) => {
    if (!uid) return;
    const outAtMs = baghdadDayClockToUtcMs(att.dayNumber, correctClock, correctNextDay);
    if (outAtMs === null) {
      showToast('صيغة الوقت غير صالحة (HH:MM).', 'error');
      return;
    }
    const check = validateAttendanceCheckoutCorrection({
      inAtMs: att.inAtMs,
      outAtMs,
    });
    if (!check.ok) {
      const msg =
        check.reason === 'before_in'
          ? 'وقت الانصراف يجب أن يكون بعد وقت الحضور.'
          : check.reason === 'after_24h'
          ? 'وقت الانصراف لا يمكن أن يتجاوز 24 ساعة من الحضور.'
          : 'لا يمكن تسجيل وقت انصراف في المستقبل.';
      showToast(msg, 'error');
      return;
    }
    setCorrectBusy(true);
    try {
      await correctCafeOpsAttendanceOutInCloud(cafe.id, att.id, {
        outAtMs,
        correctedByUid: uid,
      });
      setCorrectingAttId(null);
      showToast(t.cafeOps.checkoutCorrectedToast);
      await onRefresh();
    } catch (err) {
      console.error('Failed to correct checkout:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setCorrectBusy(false);
    }
  };

  // 4. Weekly staff summary (neutral order, no ranking, no "worst employee")
  const weeklySummaries = useMemo(
    () =>
      buildWeeklyStaffSummaries({
        members: activeTeam.map((tm) => ({
          uid: tm.memberUid,
          name: tm.memberName || memberNameMap[tm.memberUid] || tm.memberUid,
        })),
        logs,
        shifts,
        attendance,
        weekStartDay,
        weekEndDay: weekStartDay + 6,
      }),
    [activeTeam, memberNameMap, logs, shifts, attendance, weekStartDay]
  );

  // 5. Staff notes
  const handleAddStaffNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !isWritable) return;
    if (!noteMemberUid || noteText.trim().length < 2) {
      showToast('اختر العضو واكتب ملاحظة لا تقل عن حرفين.', 'error');
      return;
    }
    setNoteBusy(true);
    try {
      await createCafeOpsStaffNoteInCloud(cafe.id, {
        memberUid: noteMemberUid,
        text: noteText.trim(),
        byUid: uid,
      });
      setNoteText('');
      showToast(t.cafeOps.noteSavedToast);
      await onRefresh();
    } catch (err) {
      console.error('Failed to create staff note:', err);
      showToast(t.cafeOps.actionError, 'error');
    } finally {
      setNoteBusy(false);
    }
  };

  // 6. Export CSV
  const handleExportCsv = () => {
    const fromDay = baghdadIsoToDayNumber(exportFromIso) ?? weekStartDay;
    const toDay = baghdadIsoToDayNumber(exportToIso) ?? weekStartDay + 6;
    const csv = generateCafeOpsCsv({
      cafeName: cafe.name,
      fromDay: Math.min(fromDay, toDay),
      toDay: Math.max(fromDay, toDay),
      logs,
      shifts,
      attendance,
      memberNames: memberNameMap,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cafe-ops-${cafe.id}-${exportFromIso}-${exportToIso}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* 1. Today Summary */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14]">
            {t.cafeOps.todaySummaryTitle}
          </h3>
          <span className="text-xs text-[#7A675C] tabular-nums">
            {dayNumberToBaghdadIso(todayDay)}
          </span>
        </div>

        {todayTempAlerts.length > 0 && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#8E1B1B]/10 border border-[#8E1B1B] text-xs font-bold text-[#8E1B1B] space-y-1"
          >
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.cafeOps.fridgeTempAlert}</span>
            </div>
            {todayTempAlerts.map((a) => (
              <div key={a.log.id} className="text-[11px] font-semibold">
                {a.hotFridges.join(' · ')} — {a.log.byName} ({formatBaghdadClockHHMM(a.log.createdAtMs)})
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {OPS_LOG_TYPES.map((type) => {
            const matched = todayLogs.filter((l) => l.type === type);
            const latest = matched[0];
            const missingItems = Array.isArray(latest?.data?.missingItems)
              ? (latest.data.missingItems as string[])
              : [];
            return (
              <div
                key={type}
                className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] flex items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-[#2A1A14]">{LOG_LABELS_AR[type]}</div>
                  {latest ? (
                    <>
                      <div className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          تم – {latest.byName} – {formatBaghdadClockHHMM(latest.createdAtMs)}
                        </span>
                      </div>
                      {missingItems.length > 0 && (
                        <div className="text-[11px] text-[#8E5B00]">
                          بنود ناقصة: {missingItems.length}
                        </div>
                      )}
                      {latest.note && (
                        <div className="text-[11px] text-[#7A675C] break-words">{latest.note}</div>
                      )}
                    </>
                  ) : (
                    <div className="text-[#8E1B1B]/80 font-semibold">{t.cafeOps.missingLabel}</div>
                  )}
                </div>
                {latest && (
                  <button
                    type="button"
                    aria-label="حذف السجل"
                    onClick={async () => {
                      try {
                        await deleteCafeOpsLogInCloud(cafe.id, latest.id);
                        showToast(t.cafeOps.deletedToast);
                        await onRefresh();
                      } catch {
                        showToast(t.cafeOps.actionError, 'error');
                      }
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/25 bg-white text-[#8E1B1B] flex items-center justify-center shrink-0 no-print"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Weekly Shifts Schedule (Saturday -> Friday) */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[#8E1B1B]" />
            <span>{t.cafeOps.weeklyShiftsTitle}</span>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 no-print">
            <button
              type="button"
              aria-label="الأسبوع السابق"
              onClick={() => setWeekStartDay((d) => d - 7)}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold text-[#2A1A14] tabular-nums px-1">
              {dayNumberToBaghdadIso(weekStartDay)} – {dayNumberToBaghdadIso(weekStartDay + 6)}
            </span>
            <button
              type="button"
              aria-label="الأسبوع التالي"
              onClick={() => setWeekStartDay((d) => d + 7)}
              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {isWritable && (
              <button
                type="button"
                disabled={shiftBusy}
                onClick={() => void handleCopyPreviousWeek()}
                className="min-h-[44px] px-3 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5 text-[#8E1B1B]" />
                <span>{t.cafeOps.copyPrevWeekButton}</span>
              </button>
            )}
          </div>
        </div>

        {/* Add / Edit Shift Form */}
        {shiftFormOpen && isWritable && (
          <form
            onSubmit={(e) => void handleSaveShift(e)}
            className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] space-y-2.5 no-print"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={shiftMemberUid}
                disabled={Boolean(editingShiftId)}
                onChange={(e) => setShiftMemberUid(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold"
              >
                <option value="">اختر عضو الفريق</option>
                {activeTeam.map((tm) => (
                  <option key={tm.memberUid} value={tm.memberUid}>
                    {tm.memberName}
                  </option>
                ))}
              </select>

              <select
                value={shiftDayNumber}
                onChange={(e) => setShiftDayNumber(Number(e.target.value))}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold"
              >
                {weekDays.map((dn, idx) => (
                  <option key={dn} value={dn}>
                    {CAFE_WEEKDAY_LABELS[idx][lang]} ({dayNumberToBaghdadIso(dn)})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#7A675C]">من</label>
                <input
                  type="time"
                  dir="ltr"
                  value={shiftStart}
                  onChange={(e) => setShiftStart(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-[#7A675C]">إلى</label>
                <input
                  type="time"
                  dir="ltr"
                  value={shiftEnd}
                  onChange={(e) => setShiftEnd(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
                />
              </div>
            </div>

            {isOvernightOpsShift(shiftStart, shiftEnd) && (
              <div className="text-[11px] font-bold text-[#8E5B00]">
                شفت ممتد بعد منتصف الليل (اليوم التالي)
              </div>
            )}

            <input
              type="text"
              maxLength={200}
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="ملاحظة الشفت (اختياري)"
              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={shiftBusy}
                className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {shiftBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{editingShiftId ? 'تحديث الشفت' : 'حفظ الشفت'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShiftFormOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
              >
                {t.common.cancel}
              </button>
            </div>
          </form>
        )}

        {/* 7 Days List */}
        <div className="space-y-2">
          {weekDays.map((dn, idx) => {
            const dayShifts = shifts.filter((s) => s.dayNumber === dn);
            return (
              <div
                key={dn}
                className="p-3 rounded-xl bg-[#F6EDE0]/50 border border-[#E6D8C6] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#2A1A14]">
                    {CAFE_WEEKDAY_LABELS[idx][lang]}{' '}
                    <span className="text-[#7A675C] font-normal tabular-nums">
                      ({dayNumberToBaghdadIso(dn)})
                    </span>
                  </div>
                  {isWritable && activeTeam.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenAddShift(dn)}
                      className="min-h-[44px] px-3 rounded-xl border border-[#C49A3F] bg-white text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1 no-print"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      <span>إضافة شفت</span>
                    </button>
                  )}
                </div>

                {dayShifts.length === 0 ? (
                  <p className="text-[11px] text-[#7A675C]">لا توجد شفتات مجدولة</p>
                ) : (
                  <div className="space-y-1.5">
                    {dayShifts.map((sh) => (
                      <div
                        key={sh.id}
                        className="p-2.5 rounded-xl bg-white border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#2A1A14]">
                            {memberNameMap[sh.memberUid] || sh.memberUid}
                          </div>
                          <div className="text-[11px] text-[#8E1B1B] font-semibold tabular-nums">
                            <span dir="ltr">
                              {sh.start} – {sh.end}
                            </span>
                            {isOvernightOpsShift(sh.start, sh.end) ? ' (اليوم التالي)' : ''}
                          </div>
                          {sh.note && <div className="text-[11px] text-[#7A675C]">{sh.note}</div>}
                        </div>

                        {isWritable && (
                          <div className="flex items-center gap-1.5 no-print">
                            <button
                              type="button"
                              aria-label="تعديل الشفت"
                              onClick={() => handleOpenEditShift(sh)}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] flex items-center justify-center text-[#2A1A14]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="حذف الشفت"
                              onClick={() => void handleDeleteShift(sh.id)}
                              className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/30 bg-[#FFFDF9] flex items-center justify-center text-[#8E1B1B]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Attendance: Scheduled vs Actual */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#8E1B1B]" />
            <span>{t.cafeOps.attendanceComparisonTitle}</span>
          </h3>
          <input
            type="date"
            dir="ltr"
            value={dayNumberToBaghdadIso(attDay)}
            onChange={(e) => {
              const dn = baghdadIsoToDayNumber(e.target.value);
              if (dn !== null) setAttDay(dn);
            }}
            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums no-print"
          />
        </div>

        {dayAttendanceRows.length === 0 ? (
          <p className="text-xs text-[#7A675C]">لا توجد شفتات أو تسجيلات حضور لهذا اليوم.</p>
        ) : (
          <div className="space-y-2">
            {dayAttendanceRows.map((row) => (
              <div
                key={row.memberUid}
                className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#2A1A14]">{row.memberName}</div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.lateness.isLate && (
                      <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/15 text-[#8E1B1B] text-[11px] font-bold tabular-nums">
                        تأخر {row.lateness.lateMinutes} دقيقة
                      </span>
                    )}
                    {row.att && !row.att.outAtMs && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FDF6E7] border border-[#C49A3F] text-[#8E5B00] text-[11px] font-bold">
                        {t.cafeOps.noCheckoutBadge}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#7A675C] tabular-nums">
                  <span>
                    المجدول:{' '}
                    {row.shift ? (
                      <strong dir="ltr" className="text-[#2A1A14]">
                        {row.shift.start} – {row.shift.end}
                      </strong>
                    ) : (
                      'غير مجدول'
                    )}
                  </span>
                  <span>
                    الفعلي:{' '}
                    {row.att ? (
                      <strong dir="ltr" className="text-[#2A1A14]">
                        {formatBaghdadClockHHMM(row.att.inAtMs)} →{' '}
                        {row.att.outAtMs ? formatBaghdadClockHHMM(row.att.outAtMs) : '—'}
                      </strong>
                    ) : (
                      'لم يسجل حضور'
                    )}
                  </span>
                </div>

                {row.att?.correctedByUid && (
                  <div className="text-[11px] text-[#8E5B00]">
                    مصحح بواسطة: {memberNameMap[row.att.correctedByUid] || 'المسؤول'}
                  </div>
                )}

                {row.att && !row.att.outAtMs && (
                  <div className="pt-1 no-print">
                    {correctingAttId === row.att.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="time"
                          dir="ltr"
                          value={correctClock}
                          onChange={(e) => setCorrectClock(e.target.value)}
                          className="min-h-[44px] rounded-xl border border-[#C49A3F] bg-white px-3 text-xs tabular-nums"
                        />
                        <label className="min-h-[44px] px-2.5 rounded-xl border border-[#E6D8C6] bg-white text-xs inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={correctNextDay}
                            onChange={(e) => setCorrectNextDay(e.target.checked)}
                            className="w-4 h-4 accent-[#8E1B1B]"
                          />
                          <span>اليوم التالي</span>
                        </label>
                        <button
                          type="button"
                          disabled={correctBusy}
                          onClick={() => void handleCorrectCheckout(row.att!)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
                        >
                          حفظ التصحيح
                        </button>
                        <button
                          type="button"
                          onClick={() => setCorrectingAttId(null)}
                          className="min-h-[44px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                        >
                          {t.common.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setCorrectingAttId(row.att!.id);
                          setCorrectClock(row.shift?.end || '16:00');
                          setCorrectNextDay(
                            row.shift ? isOvernightOpsShift(row.shift.start, row.shift.end) : false
                          );
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-xs font-bold text-[#2A1A14]"
                      >
                        {t.cafeOps.fixCheckoutButton}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Weekly Per-Member Summary (No Ranking) */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
          <Users className="w-4 h-4 text-[#8E1B1B]" />
          <span>{t.cafeOps.weeklySummaryTitle}</span>
        </h3>
        {weeklySummaries.length === 0 ? (
          <p className="text-xs text-[#7A675C]">لا يوجد أعضاء فعّالون في فريق الكافيه حالياً.</p>
        ) : (
          <div className="space-y-2">
            {weeklySummaries.map((row) => (
              <div
                key={row.memberUid}
                className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="font-bold text-[#2A1A14]">{row.memberName}</span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7A675C] tabular-nums">
                  <span>
                    السجلات: <strong className="text-[#2A1A14]">{row.logsCount}</strong>
                  </span>
                  <span>
                    الحضور: <strong className="text-[#2A1A14]">{row.attendanceCount}</strong>
                  </span>
                  <span>
                    التأخير:{' '}
                    <strong className={row.lateCount > 0 ? 'text-[#8E1B1B]' : 'text-[#2A1A14]'}>
                      {row.lateCount}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Owner Staff Notes */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-[#8E1B1B]" />
          <span>{t.cafeOps.staffNotesTitle}</span>
        </h3>

        {isWritable && activeTeam.length > 0 && (
          <form onSubmit={(e) => void handleAddStaffNote(e)} className="space-y-2.5 no-print">
            <select
              value={noteMemberUid}
              onChange={(e) => setNoteMemberUid(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-semibold"
            >
              <option value="">اختر العضو</option>
              {activeTeam.map((tm) => (
                <option key={tm.memberUid} value={tm.memberUid}>
                  {tm.memberName}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              maxLength={500}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value.slice(0, 500))}
              placeholder="اكتب ملاحظة للعضو..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs"
            />
            <p className="text-[11px] font-bold text-[#8E5B00]">{t.cafeOps.staffNoteVisibilityHint}</p>
            <button
              type="submit"
              disabled={noteBusy}
              className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {noteBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>إضافة الملاحظة</span>
            </button>
          </form>
        )}

        {staffNotes.length === 0 ? (
          <p className="text-xs text-[#7A675C]">لا توجد ملاحظات مسجلة بعد.</p>
        ) : (
          <div className="space-y-2">
            {staffNotes.map((note) => (
              <div
                key={note.id}
                className="p-3 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-bold text-[#2A1A14]">
                    {memberNameMap[note.memberUid] || note.memberUid}
                  </div>
                  <p className="text-[#2A1A14]/90 break-words">{note.text}</p>
                </div>
                <button
                  type="button"
                  aria-label="حذف الملاحظة"
                  onClick={async () => {
                    try {
                      await deleteCafeOpsStaffNoteInCloud(cafe.id, note.id);
                      showToast(t.cafeOps.deletedToast);
                      await onRefresh();
                    } catch {
                      showToast(t.cafeOps.actionError, 'error');
                    }
                  }}
                  className="min-w-[44px] min-h-[44px] rounded-xl border border-[#8E1B1B]/25 bg-white text-[#8E1B1B] flex items-center justify-center shrink-0 no-print"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Print & CSV Export */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3 no-print">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
          {t.cafeOps.exportPrintTitle}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="date"
            dir="ltr"
            value={exportFromIso}
            onChange={(e) => setExportFromIso(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
          />
          <input
            type="date"
            dir="ltr"
            value={exportToIso}
            onChange={(e) => setExportToIso(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs tabular-nums"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>{t.cafeOps.exportCsvButton}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4 text-[#8E1B1B]" />
            <span>{t.cafeOps.printButton}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
