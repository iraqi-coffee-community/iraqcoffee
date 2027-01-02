import { PRINTABLE_TEMPLATES } from './constants';
import { normalizeArabicDigits } from './cafeMenuLogic';
import { isCafeTeamLeaderForCafe } from './cafeTeamLogic';
import type {
  Cafe,
  CafeOpsAttendance,
  CafeOpsConfig,
  CafeOpsLog,
  CafeOpsLogType,
  CafeOpsShift,
  CafeTeamMember,
} from '../types';

export const BAGHDAD_OFFSET_MS = 3 * 60 * 60 * 1000; // 10,800,000 ms (UTC+3)
export const MS_PER_DAY = 24 * 60 * 60 * 1000; // 86,400,000 ms
export const OPS_TRIAL_DAYS = 91; // Rules allow <= 92d; 91d gives full 3 months safely within server clock skew
export const OPS_LATE_THRESHOLD_MINUTES = 10;
export const OPS_FRIDGE_TEMP_MAX_C = 5;
export const OPS_CHECKOUT_MAX_HOURS = 24;
export const OPS_EXPORT_MAX_DAYS = 92;
export const OPS_LEADER_QUERY_LIMIT = 500;

export const OPS_CLOCK_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export const OPS_LOG_LABELS_AR: Record<CafeOpsLogType, string> = {
  opening: 'الافتتاح',
  closing: 'الإغلاق',
  dialin: 'معايرة الإسبريسو',
  temps_water: 'الحرارة والماء',
  waste: 'الهدر',
  cleaning_weekly: 'التنظيف الأسبوعي',
  cleaning_monthly: 'التنظيف الشهري',
};

export const OPS_LOG_TYPES: readonly CafeOpsLogType[] = [
  'opening',
  'closing',
  'dialin',
  'temps_water',
  'waste',
  'cleaning_weekly',
  'cleaning_monthly',
] as const;

export type OpsTasteChoice = 'sour' | 'balanced' | 'bitter';
export type OpsWasteCategory = 'milk_ml' | 'shots_count' | 'beans_g' | 'other';

export interface OpsFridgeReading {
  name: string;
  tempC: number;
}

/**
 * Computes Baghdad (UTC+3) day number identically to firestore.rules `opsToday()`:
 * `floor((ms + 10800000) / 86400000)`.
 */
export function getBaghdadDayNumber(ms: number = Date.now()): number {
  return Math.floor((ms + BAGHDAD_OFFSET_MS) / MS_PER_DAY);
}

/**
 * Converts a Baghdad dayNumber to YYYY-MM-DD string.
 */
export function dayNumberToBaghdadIso(dayNumber: number): string {
  const d = new Date(dayNumber * MS_PER_DAY);
  return d.toISOString().slice(0, 10);
}

/**
 * Parses a YYYY-MM-DD date string into a Baghdad dayNumber, or null if invalid.
 */
export function baghdadIsoToDayNumber(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const da = Number(m[3]);
  const utcMs = Date.UTC(y, mo - 1, da);
  if (!Number.isFinite(utcMs)) return null;
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== da
  ) {
    return null;
  }
  return Math.floor(utcMs / MS_PER_DAY);
}

/**
 * Returns weekday index for a dayNumber where Saturday = 0, Sunday = 1, ..., Friday = 6.
 * Unix epoch day 0 (1970-01-01) was Thursday (index 5).
 */
export function getWeekdayIndexSat0(dayNumber: number): number {
  return (((dayNumber + 5) % 7) + 7) % 7;
}

/**
 * Returns the Saturday dayNumber starting the Sat..Fri week containing `dayNumber`.
 */
export function getWeekStartSaturday(dayNumber: number): number {
  return dayNumber - getWeekdayIndexSat0(dayNumber);
}

/**
 * Formats a UTC epoch millisecond timestamp as Baghdad (UTC+3) HH:MM (24-hour).
 */
export function formatBaghdadClockHHMM(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms + BAGHDAD_OFFSET_MS);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatBaghdadIsoFromMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  return dayNumberToBaghdadIso(getBaghdadDayNumber(ms));
}

/**
 * Returns the hour of day (0..23) in Baghdad time (UTC+3).
 */
export function getBaghdadHour(ms: number = Date.now()): number {
  const d = new Date(ms + BAGHDAD_OFFSET_MS);
  return d.getUTCHours();
}

/**
 * Returns true between 00:00 and 04:59:59 Baghdad time (after-midnight closing window).
 */
export function isAfterMidnightClosingWindow(ms: number = Date.now()): boolean {
  const h = getBaghdadHour(ms);
  return h >= 0 && h < 5;
}

/**
 * Default day offset when opening the "closing" log form:
 * -1 (yesterday) between 00:00 and 05:00 Baghdad time, 0 (today) otherwise.
 */
export function getDefaultClosingLogDayOffset(ms: number = Date.now()): 0 | -1 {
  return isAfterMidnightClosingWindow(ms) ? -1 : 0;
}

export interface ActiveAttendanceResolution {
  /** Most recent open attendance (no outAt) still within the 24h checkout window (today or yesterday). */
  openAttendance: CafeOpsAttendance | null;
  /** True when openAttendance belongs to a previous Baghdad day (e.g. yesterday). */
  isOpenFromPreviousDay: boolean;
  /** Most recent open attendance whose 24h checkout window has already expired (only when no valid open attendance). */
  expiredOpenAttendance: CafeOpsAttendance | null;
  /** Attendance record for today's Baghdad dayNumber, if any. */
  todayAttendance: CafeOpsAttendance | null;
  /** True when member can check in for today (not blocked by expired >24h open attendance). */
  canCheckInToday: boolean;
  /** True when member can check out right now on openAttendance. */
  canCheckOut: boolean;
}

/**
 * Resolves a team member's active check-in/check-out state, supporting overnight shifts after midnight.
 * - Prefers the latest open attendance (no outAt) within 24 hours of inAt (even if yesterday).
 * - If an open attendance is older than 24 hours, surfaces it as expired without blocking a new check-in today.
 */
export function resolveActiveMemberAttendance(
  attendance: readonly CafeOpsAttendance[],
  memberUid: string,
  nowMs: number = Date.now()
): ActiveAttendanceResolution {
  const todayDay = getBaghdadDayNumber(nowMs);
  const maxWindowMs = OPS_CHECKOUT_MAX_HOURS * 60 * 60 * 1000;

  const mine = attendance
    .filter((a) => a.memberUid === memberUid)
    .sort((a, b) => b.inAtMs - a.inAtMs || b.dayNumber - a.dayNumber);

  const todayAttendance = mine.find((a) => a.dayNumber === todayDay) || null;
  const openRecords = mine.filter((a) => !a.outAt && !a.outAtMs);

  const openAttendance =
    openRecords.find((a) => Number.isFinite(a.inAtMs) && a.inAtMs > 0 && nowMs - a.inAtMs <= maxWindowMs) ||
    null;

  const expiredOpenAttendance = openAttendance
    ? null
    : openRecords.find((a) => Number.isFinite(a.inAtMs) && a.inAtMs > 0 && nowMs - a.inAtMs > maxWindowMs) ||
      null;

  const isOpenFromPreviousDay = Boolean(openAttendance && openAttendance.dayNumber < todayDay);
  const canCheckOut = Boolean(openAttendance);
  const canCheckInToday = !openAttendance && !todayAttendance;

  return {
    openAttendance,
    isOpenFromPreviousDay,
    expiredOpenAttendance,
    todayAttendance,
    canCheckInToday,
    canCheckOut,
  };
}

/**
 * Finds the most recent relevant log for a given log type:
 * - `cleaning_weekly`: any log recorded within the current Sat..Fri Baghdad week.
 * - `cleaning_monthly`: any log recorded within the current Baghdad calendar month (YYYY-MM).
 * - `closing`: between 00:00 and 05:00 Baghdad time, accepts today OR yesterday's closing log.
 * - All other types: today's Baghdad day only.
 */
export function findLatestRelevantOpsLog(
  type: CafeOpsLogType,
  logs: readonly CafeOpsLog[],
  nowMs: number = Date.now()
): CafeOpsLog | null {
  const todayDay = getBaghdadDayNumber(nowMs);
  let matched: CafeOpsLog[];

  if (type === 'cleaning_weekly') {
    const weekStart = getWeekStartSaturday(todayDay);
    const weekEnd = weekStart + 6;
    matched = logs.filter(
      (l) => l.type === 'cleaning_weekly' && l.dayNumber >= weekStart && l.dayNumber <= weekEnd
    );
  } else if (type === 'cleaning_monthly') {
    const currentYearMonth = dayNumberToBaghdadIso(todayDay).slice(0, 7);
    matched = logs.filter(
      (l) =>
        l.type === 'cleaning_monthly' &&
        dayNumberToBaghdadIso(l.dayNumber).slice(0, 7) === currentYearMonth
    );
  } else if (type === 'closing' && isAfterMidnightClosingWindow(nowMs)) {
    matched = logs.filter(
      (l) => l.type === 'closing' && (l.dayNumber === todayDay || l.dayNumber === todayDay - 1)
    );
  } else {
    matched = logs.filter((l) => l.type === type && l.dayNumber === todayDay);
  }

  if (matched.length === 0) return null;
  return matched.reduce((best, cur) => {
    if (cur.dayNumber !== best.dayNumber) {
      return cur.dayNumber > best.dayNumber ? cur : best;
    }
    return cur.createdAtMs > best.createdAtMs ? cur : best;
  });
}

export type OpsExportRangeValidation =
  | { ok: true; fromDay: number; toDay: number; spanDays: number }
  | { ok: false; reason: 'invalid_dates' | 'inverted_range' | 'exceeds_92_days'; spanDays?: number };

/**
 * Validates the selected CSV export date range (inclusive max 92 days per file).
 */
export function validateOpsExportRange(fromIso: string, toIso: string): OpsExportRangeValidation {
  const fromDay = baghdadIsoToDayNumber(fromIso);
  const toDay = baghdadIsoToDayNumber(toIso);
  if (fromDay === null || toDay === null) {
    return { ok: false, reason: 'invalid_dates' };
  }
  if (fromDay > toDay) {
    return { ok: false, reason: 'inverted_range' };
  }
  const spanDays = toDay - fromDay + 1;
  if (spanDays > OPS_EXPORT_MAX_DAYS) {
    return { ok: false, reason: 'exceeds_92_days', spanDays };
  }
  return { ok: true, fromDay, toDay, spanDays };
}

export function isValidOpsClock(v: unknown): v is string {
  return typeof v === 'string' && OPS_CLOCK_REGEX.test(v.trim());
}

export function clockToMinutes(clock: string): number | null {
  if (!isValidOpsClock(clock)) return null;
  const [hh, mm] = clock.trim().split(':').map(Number);
  return hh * 60 + mm;
}

export function isValidOpsShiftRange(start: string, end: string): boolean {
  return isValidOpsClock(start) && isValidOpsClock(end) && start.trim() !== end.trim();
}

export function isOvernightOpsShift(start: string, end: string): boolean {
  const s = clockToMinutes(start);
  const e = clockToMinutes(end);
  if (s === null || e === null) return false;
  return e < s;
}

export function computeOpsShiftDurationMinutes(start: string, end: string): number {
  const s = clockToMinutes(start);
  const e = clockToMinutes(end);
  if (s === null || e === null || s === e) return 0;
  return e > s ? e - s : 1440 - s + e;
}

/**
 * Computes the UTC epoch ms corresponding to `clock` (HH:MM) on Baghdad `dayNumber`.
 */
export function baghdadDayClockToUtcMs(
  dayNumber: number,
  clock: string,
  nextDay = false
): number | null {
  const mins = clockToMinutes(clock);
  if (mins === null) return null;
  const effectiveDay = nextDay ? dayNumber + 1 : dayNumber;
  return effectiveDay * MS_PER_DAY + mins * 60_000 - BAGHDAD_OFFSET_MS;
}

/**
 * Checks whether a log's dayNumber is allowed by firestore.rules v11 (today or yesterday only).
 */
export function isOpsLogDayAllowed(dayNumber: number, todayDayNumber: number): boolean {
  return Number.isInteger(dayNumber) && dayNumber <= todayDayNumber && dayNumber >= todayDayNumber - 1;
}

/**
 * Checks whether a shift's dayNumber is allowed by firestore.rules v11 (today - 31 .. today + 62).
 */
export function isOpsShiftDayAllowed(dayNumber: number, todayDayNumber: number): boolean {
  return (
    Number.isInteger(dayNumber) &&
    dayNumber >= todayDayNumber - 31 &&
    dayNumber <= todayDayNumber + 62
  );
}

/**
 * Computes attendance lateness compared to a scheduled shift.
 * Threshold: late ONLY when strictly > 10 minutes after shift start.
 */
export function computeAttendanceLateness(
  shift: Pick<CafeOpsShift, 'dayNumber' | 'memberUid' | 'start'>,
  attendance: Pick<CafeOpsAttendance, 'dayNumber' | 'memberUid' | 'inAtMs'>
): { lateMinutes: number; isLate: boolean } {
  if (
    shift.dayNumber !== attendance.dayNumber ||
    shift.memberUid !== attendance.memberUid ||
    !Number.isFinite(attendance.inAtMs)
  ) {
    return { lateMinutes: 0, isLate: false };
  }
  const shiftStartMs = baghdadDayClockToUtcMs(shift.dayNumber, shift.start, false);
  if (shiftStartMs === null) return { lateMinutes: 0, isLate: false };
  const diffMin = Math.floor((attendance.inAtMs - shiftStartMs) / 60_000);
  if (diffMin > OPS_LATE_THRESHOLD_MINUTES) {
    return { lateMinutes: diffMin, isLate: true };
  }
  return { lateMinutes: Math.max(0, diffMin), isLate: false };
}

/**
 * Validates an owner/manager check-out correction timestamp against firestore.rules v11:
 * outAt > inAt && outAt <= inAt + 24h && outAt <= now
 */
export function validateAttendanceCheckoutCorrection(params: {
  inAtMs: number;
  outAtMs: number;
  nowMs?: number;
}): { ok: true } | { ok: false; reason: 'before_in' | 'after_24h' | 'in_future' } {
  const nowMs = params.nowMs ?? Date.now();
  if (!Number.isFinite(params.outAtMs) || params.outAtMs <= params.inAtMs) {
    return { ok: false, reason: 'before_in' };
  }
  if (params.outAtMs > params.inAtMs + OPS_CHECKOUT_MAX_HOURS * 60 * 60 * 1000) {
    return { ok: false, reason: 'after_24h' };
  }
  if (params.outAtMs > nowMs) {
    return { ok: false, reason: 'in_future' };
  }
  return { ok: true };
}

export interface CafeOpsAccessState {
  isActivated: boolean;
  isWritable: boolean;
  phase: 'unactivated' | 'trial' | 'subscribed' | 'expired';
  effectiveEndsAtMs: number;
  effectiveEndsAtIso: string;
  remainingDays: number;
  reminderLevel: 'none' | '14d' | '3d' | 'expired';
}

/**
 * Evaluates free 3-month trial & super-admin subscription state for `cafe_ops/{cafeId}`.
 */
export function evaluateCafeOpsSubscription(
  config: CafeOpsConfig | null | undefined,
  nowMs: number = Date.now()
): CafeOpsAccessState {
  if (!config) {
    return {
      isActivated: false,
      isWritable: false,
      phase: 'unactivated',
      effectiveEndsAtMs: 0,
      effectiveEndsAtIso: '',
      remainingDays: 0,
      reminderLevel: 'none',
    };
  }

  const trialMs = Number.isFinite(config.trialEndsAtMs) ? config.trialEndsAtMs : 0;
  const subMs =
    typeof config.subscriptionEndsAtMs === 'number' && Number.isFinite(config.subscriptionEndsAtMs)
      ? config.subscriptionEndsAtMs
      : 0;

  const subActive = subMs > nowMs;
  const trialActive = trialMs > nowMs;
  const isWritable = subActive || trialActive;
  const effectiveEndsAtMs = Math.max(trialMs, subMs);
  const effectiveEndsAtIso = effectiveEndsAtMs > 0 ? formatBaghdadIsoFromMs(effectiveEndsAtMs) : '';

  if (!isWritable) {
    return {
      isActivated: true,
      isWritable: false,
      phase: 'expired',
      effectiveEndsAtMs,
      effectiveEndsAtIso,
      remainingDays: 0,
      reminderLevel: 'expired',
    };
  }

  const remainingDays = Math.max(1, Math.ceil((effectiveEndsAtMs - nowMs) / MS_PER_DAY));
  const reminderLevel: CafeOpsAccessState['reminderLevel'] =
    remainingDays <= 3 ? '3d' : remainingDays <= 14 ? '14d' : 'none';

  return {
    isActivated: true,
    isWritable: true,
    phase: subActive ? 'subscribed' : 'trial',
    effectiveEndsAtMs,
    effectiveEndsAtIso,
    remainingDays,
    reminderLevel,
  };
}

/**
 * Parses a decimal number accepting Arabic-Indic digits (٠-٩, ۰-۹, ٫).
 */
export function parseOpsNumberInput(raw: string): number | null {
  const cleaned = normalizeArabicDigits(raw).replace(/\s+/g, '').trim();
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Computes espresso brew ratio string (e.g. "1:2.0") from dose and yield grams.
 */
export function computeEspressoRatio(
  doseGrams: number | string,
  yieldGrams: number | string
): string | null {
  const dose = typeof doseGrams === 'number' ? doseGrams : parseOpsNumberInput(doseGrams);
  const yld = typeof yieldGrams === 'number' ? yieldGrams : parseOpsNumberInput(yieldGrams);
  if (dose === null || yld === null || dose <= 0 || yld <= 0) return null;
  const ratio = yld / dose;
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  return `1:${ratio.toFixed(1)}`;
}

/**
 * Checks whether any fridge temperature exceeds 5°C (strictly > 5°C).
 */
export function hasFridgeTempAlert(fridges: readonly OpsFridgeReading[]): boolean {
  return fridges.some((f) => Number.isFinite(f.tempC) && f.tempC > OPS_FRIDGE_TEMP_MAX_C);
}

/**
 * Extracts fridge readings from a raw `temps_water` log `data` map.
 */
export function extractFridgesFromLog(log: CafeOpsLog): OpsFridgeReading[] {
  if (log.type !== 'temps_water') return [];
  const raw = log.data?.fridges;
  if (!Array.isArray(raw)) return [];
  const out: OpsFridgeReading[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    const tempC = typeof rec.tempC === 'number' ? rec.tempC : Number(rec.tempC);
    if (name && Number.isFinite(tempC)) {
      out.push({ name, tempC });
    }
  }
  return out;
}

/**
 * Reads checklist sections/items directly from PRINTABLE_TEMPLATES (tpl-opening, tpl-closing, tpl-cleaning).
 */
export function getOpsChecklistTemplate(
  type: 'opening' | 'closing' | 'cleaning_weekly' | 'cleaning_monthly'
): { sections: { heading: string; items: string[] }[]; flatItems: string[] } {
  if (type === 'opening') {
    const tpl = PRINTABLE_TEMPLATES.find((t) => t.id === 'tpl-opening');
    const sections = tpl ? tpl.sections : [];
    return { sections, flatItems: sections.flatMap((s) => s.items) };
  }
  if (type === 'closing') {
    const tpl = PRINTABLE_TEMPLATES.find((t) => t.id === 'tpl-closing');
    const sections = tpl ? tpl.sections : [];
    return { sections, flatItems: sections.flatMap((s) => s.items) };
  }
  const cleanTpl = PRINTABLE_TEMPLATES.find((t) => t.id === 'tpl-cleaning');
  const secIdx = type === 'cleaning_weekly' ? 0 : 1;
  const sec = cleanTpl?.sections[secIdx];
  const sections = sec ? [sec] : [];
  return { sections, flatItems: sections.flatMap((s) => s.items) };
}

/**
 * Evaluates the user's role in `/cafes/{id}/ops`.
 * Strictly private:
 * - Owner / manager -> 'leader'
 * - Active cafe_team member -> 'member'
 * - Everyone else (including moderators & non-owner admins) -> 'none'
 */
export function resolveCafeOpsRole(
  cafe: Pick<Cafe, 'id' | 'ownerMemberId' | 'managers'> | null | undefined,
  uid: string | null | undefined,
  teamEntries: readonly CafeTeamMember[]
): 'leader' | 'member' | 'none' {
  if (!cafe || !uid) return 'none';
  if (isCafeTeamLeaderForCafe(cafe, uid)) return 'leader';
  const isActiveTeam = teamEntries.some(
    (entry) => entry.cafeId === cafe.id && entry.memberUid === uid && entry.status === 'active'
  );
  return isActiveTeam ? 'member' : 'none';
}

export function buildOpsAttendanceDocId(dayNumber: number, memberUid: string): string {
  return `${dayNumber}_${memberUid.trim()}`;
}

export function buildOpsLogDocId(dayNumber: number, type: CafeOpsLogType): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${dayNumber}_${type}_${rand}`;
}

export function buildOpsShiftDocId(dayNumber: number): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${dayNumber}_${rand}`;
}

export interface WeeklyStaffSummaryRow {
  memberUid: string;
  memberName: string;
  logsCount: number;
  attendanceCount: number;
  lateCount: number;
  totalLateMinutes: number;
}

/**
 * Computes weekly per-member activity summary WITHOUT ranking or "worst employee" labels.
 * Preserves the caller's member order.
 */
export function buildWeeklyStaffSummaries(params: {
  members: readonly { uid: string; name: string }[];
  logs: readonly CafeOpsLog[];
  shifts: readonly CafeOpsShift[];
  attendance: readonly CafeOpsAttendance[];
  weekStartDay: number;
  weekEndDay: number;
}): WeeklyStaffSummaryRow[] {
  const { members, logs, shifts, attendance, weekStartDay, weekEndDay } = params;
  return members.map((m) => {
    const memberLogs = logs.filter(
      (l) => l.byUid === m.uid && l.dayNumber >= weekStartDay && l.dayNumber <= weekEndDay
    );
    const memberAtt = attendance.filter(
      (a) => a.memberUid === m.uid && a.dayNumber >= weekStartDay && a.dayNumber <= weekEndDay
    );
    let lateCount = 0;
    let totalLateMinutes = 0;
    for (const att of memberAtt) {
      const matchingShift = shifts.find(
        (s) => s.memberUid === m.uid && s.dayNumber === att.dayNumber
      );
      if (matchingShift) {
        const res = computeAttendanceLateness(matchingShift, att);
        if (res.isLate) {
          lateCount += 1;
          totalLateMinutes += res.lateMinutes;
        }
      }
    }
    return {
      memberUid: m.uid,
      memberName: m.name,
      logsCount: memberLogs.length,
      attendanceCount: memberAtt.length,
      lateCount,
      totalLateMinutes,
    };
  });
}

/**
 * Escapes a CSV cell and neutralizes Excel formula injection (=, +, -, @ prefix).
 */
export function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const TASTE_LABELS_AR: Record<OpsTasteChoice, string> = {
  sour: 'حامض',
  balanced: 'متوازن',
  bitter: 'مر',
};

const WASTE_LABELS_AR: Record<OpsWasteCategory, { label: string; unit: string }> = {
  milk_ml: { label: 'حليب', unit: 'مل' },
  shots_count: { label: 'شوتات', unit: 'شوت' },
  beans_g: { label: 'بن', unit: 'غ' },
  other: { label: 'أخرى', unit: '' },
};

/**
 * Formats a detailed Arabic summary of a quality log for CSV export.
 */
export function formatOpsLogCsvDetails(log: CafeOpsLog): string {
  const parts: string[] = [formatBaghdadClockHHMM(log.createdAtMs)];
  const data = log.data || {};

  if (
    log.type === 'opening' ||
    log.type === 'closing' ||
    log.type === 'cleaning_weekly' ||
    log.type === 'cleaning_monthly'
  ) {
    const checked = typeof data.checkedCount === 'number' ? data.checkedCount : null;
    const total = typeof data.totalCount === 'number' ? data.totalCount : null;
    if (checked !== null && total !== null) {
      parts.push(`مكتمل ${checked}/${total}`);
    }
    const missing = Array.isArray(data.missingItems)
      ? data.missingItems.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
    if (missing.length > 0) {
      parts.push(`بنود ناقصة: ${missing.join('، ')}`);
    } else if (checked !== null && total !== null && checked >= total) {
      parts.push('مكتمل بالكامل');
    }
  } else if (log.type === 'dialin') {
    const crop = typeof data.crop === 'string' ? data.crop.trim() : '';
    const roastery = typeof data.roastery === 'string' ? data.roastery.trim() : '';
    const grinder = typeof data.grinder === 'string' ? data.grinder.trim() : '';
    const setting = typeof data.grindSetting === 'string' ? data.grindSetting.trim() : '';
    const dose = data.doseGrams;
    const yld = data.yieldGrams;
    const ratio = typeof data.ratio === 'string' ? data.ratio.trim() : '';
    const timeSec = data.timeSeconds;
    const tempC = data.tempC;
    const tasteKey = data.taste as OpsTasteChoice | undefined;
    const tasteLabel = tasteKey && TASTE_LABELS_AR[tasteKey] ? TASTE_LABELS_AR[tasteKey] : '';
    const approved = data.approved === true;

    if (crop) {
      parts.push(`المحصول: ${crop}${roastery ? ` (${roastery})` : ''}`);
    }
    if (grinder || setting) {
      parts.push(`الطاحونة: ${grinder || '—'}${setting ? ` #${setting}` : ''}`);
    }
    if (dose !== undefined && yld !== undefined) {
      parts.push(`جرعة ${dose}غ → ناتج ${yld}غ${ratio ? ` (${ratio})` : ''}`);
    }
    if (timeSec !== undefined && timeSec !== null) {
      parts.push(`الوقت: ${timeSec}ث`);
    }
    if (tempC !== undefined && tempC !== null && tempC !== '') {
      parts.push(`الحرارة: ${tempC}°م`);
    }
    if (tasteLabel) {
      parts.push(`الطعم: ${tasteLabel}`);
    }
    parts.push(approved ? 'معتمد' : 'غير معتمد');
  } else if (log.type === 'temps_water') {
    const fridges = extractFridgesFromLog(log);
    if (fridges.length > 0) {
      parts.push(
        fridges
          .map((f) => `${f.name}: ${f.tempC}°م${f.tempC > OPS_FRIDGE_TEMP_MAX_C ? ' (تنبيه)' : ''}`)
          .join('، ')
      );
    }
    if (data.tdsPpm !== undefined && data.tdsPpm !== null && data.tdsPpm !== '') {
      parts.push(`TDS: ${data.tdsPpm} ppm`);
    }
  } else if (log.type === 'waste') {
    const catKey = (data.category as OpsWasteCategory) || 'other';
    const catInfo = WASTE_LABELS_AR[catKey] || WASTE_LABELS_AR.other;
    const amount = data.amount;
    const unitSuffix = catInfo.unit ? ` ${catInfo.unit}` : '';
    parts.push(`النوع: ${catInfo.label}`);
    if (amount !== undefined && amount !== null && amount !== '') {
      parts.push(`الكمية: ${amount}${unitSuffix}`);
    }
    const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
    if (reason) {
      parts.push(`السبب: ${reason}`);
    }
  }

  return parts.join(' | ');
}

/**
 * Generates a UTF-8 BOM CSV export for logs, shifts, and attendance within [fromDay, toDay].
 * Strictly excludes any salary, payment amount, or phone number fields.
 */
export function generateCafeOpsCsv(params: {
  cafeName: string;
  fromDay: number;
  toDay: number;
  logs: readonly CafeOpsLog[];
  shifts: readonly CafeOpsShift[];
  attendance: readonly CafeOpsAttendance[];
  memberNames: Record<string, string>;
}): string {
  const { fromDay, toDay, logs, shifts, attendance, memberNames } = params;
  const rows: string[][] = [
    ['النوع', 'التاريخ', 'العضو', 'التفاصيل', 'الملاحظة'],
  ];

  const inRangeLogs = logs
    .filter((l) => l.dayNumber >= fromDay && l.dayNumber <= toDay)
    .sort((a, b) => a.dayNumber - b.dayNumber || a.createdAtMs - b.createdAtMs);
  for (const log of inRangeLogs) {
    rows.push([
      OPS_LOG_LABELS_AR[log.type] || log.type,
      dayNumberToBaghdadIso(log.dayNumber),
      log.byName,
      formatOpsLogCsvDetails(log),
      log.note || '',
    ]);
  }

  const inRangeShifts = shifts
    .filter((s) => s.dayNumber >= fromDay && s.dayNumber <= toDay)
    .sort((a, b) => a.dayNumber - b.dayNumber);
  for (const sh of inRangeShifts) {
    rows.push([
      'شفت',
      dayNumberToBaghdadIso(sh.dayNumber),
      memberNames[sh.memberUid] || sh.memberUid,
      `${sh.start} - ${sh.end}${isOvernightOpsShift(sh.start, sh.end) ? ' (اليوم التالي)' : ''}`,
      sh.note || '',
    ]);
  }

  const inRangeAtt = attendance
    .filter((a) => a.dayNumber >= fromDay && a.dayNumber <= toDay)
    .sort((a, b) => a.dayNumber - b.dayNumber);
  for (const att of inRangeAtt) {
    const inTime = formatBaghdadClockHHMM(att.inAtMs);
    const outTime = att.outAtMs ? formatBaghdadClockHHMM(att.outAtMs) : 'لم يسجل انصراف';
    const note = att.correctedByUid ? 'انصراف مصحح من المسؤول' : '';
    rows.push([
      'حضور',
      dayNumberToBaghdadIso(att.dayNumber),
      memberNames[att.memberUid] || att.memberUid,
      `${inTime} → ${outTime}`,
      note,
    ]);
  }

  return '\uFEFF' + rows.map((r) => r.map(sanitizeCsvCell).join(',')).join('\r\n');
}
