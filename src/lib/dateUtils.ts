import { Language } from '../types';

export const BAGHDAD_TIMEZONE = 'Asia/Baghdad';

/**
 * Returns a YYYY-MM-DD calendar date string strictly in Asia/Baghdad (UTC+3),
 * avoiding the classic UTC midnight off-by-one-day bug.
 */
export function getBaghdadDateIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BAGHDAD_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

/**
 * Parses a Firestore Timestamp, Date, ISO timestamp, or YYYY-MM-DD string into a Date.
 * Date-only strings (YYYY-MM-DD) are interpreted as Baghdad local noon to prevent timezone drift.
 */
export function parseToDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    const d = (val as { toDate: () => Date }).toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const d = new Date(`${trimmed}T12:00:00+03:00`);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Converts a Firestore timestamp or date input into a full ISO timestamp string
 * so relative time ("قبل ساعتين") and exact Asia/Baghdad date formatting stay accurate.
 */
export function toBaghdadTimestampIso(val: unknown): string {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return val.trim();
  }
  const d = parseToDate(val);
  if (!d) return new Date().toISOString();
  return d.toISOString();
}

/**
 * Formats an exact date in Asia/Baghdad timezone (e.g., "30 ديسمبر 2026" or "2026/12/30").
 */
export function formatBaghdadDate(val: unknown, lang: Language = 'ar'): string {
  const d = parseToDate(val);
  if (!d) return typeof val === 'string' ? val : '';
  const locale = lang === 'en' ? 'en-GB' : lang === 'ku' ? 'ckb-IQ' : 'ar-IQ';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: BAGHDAD_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return getBaghdadDateIso(d);
  }
}

/**
 * Formats full date and time in Asia/Baghdad (for tooltips / exact timestamps).
 */
export function formatBaghdadDateTime(val: unknown, lang: Language = 'ar'): string {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return formatBaghdadDate(val, lang);
  }
  const d = parseToDate(val);
  if (!d) return typeof val === 'string' ? val : '';
  const locale = lang === 'en' ? 'en-GB' : lang === 'ku' ? 'ckb-IQ' : 'ar-IQ';
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: BAGHDAD_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return getBaghdadDateIso(d);
  }
}

function dayDiffInBaghdad(older: Date, newer: Date): number {
  const a = new Date(`${getBaghdadDateIso(older)}T00:00:00Z`).getTime();
  const b = new Date(`${getBaghdadDateIso(newer)}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
}

/**
 * Formats a human-readable relative time anchored to Asia/Baghdad calendar days
 * (e.g., "الآن"، "قبل 5 دقائق"، "قبل ساعتين"، "أمس"، "قبل 3 أيام"، or formatted Baghdad date).
 */
export function formatRelativeBaghdadTime(
  val: unknown,
  lang: Language = 'ar',
  now: Date = new Date()
): string {
  if (!val) return '';

  // Date-only strings (legacy YYYY-MM-DD without clock time) use Baghdad calendar day comparison
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    const parsed = parseToDate(val);
    if (!parsed) return val;
    const days = dayDiffInBaghdad(parsed, now);
    if (days <= 0) {
      return lang === 'en' ? 'Today' : lang === 'ku' ? 'ئەمڕۆ' : 'اليوم';
    }
    if (days === 1) {
      return lang === 'en' ? 'Yesterday' : lang === 'ku' ? 'دوێنێ' : 'أمس';
    }
    if (days === 2) {
      return lang === 'en' ? '2 days ago' : lang === 'ku' ? '٢ ڕۆژ پێش ئێستا' : 'قبل يومين';
    }
    if (days < 7) {
      return lang === 'en'
        ? `${days} days ago`
        : lang === 'ku'
        ? `${days} ڕۆژ پێش ئێستا`
        : `قبل ${days} أيام`;
    }
    return formatBaghdadDate(parsed, lang);
  }

  const d = parseToDate(val);
  if (!d) return typeof val === 'string' ? val : '';

  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
  if (diffSec < 60) {
    return lang === 'en' ? 'Just now' : lang === 'ku' ? 'ئێستا' : 'الآن';
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    if (lang === 'en') return diffMin === 1 ? '1 min ago' : `${diffMin} mins ago`;
    if (lang === 'ku') return `${diffMin} خولەک پێش ئێستا`;
    if (diffMin === 1) return 'قبل دقيقة';
    if (diffMin === 2) return 'قبل دقيقتين';
    if (diffMin <= 10) return `قبل ${diffMin} دقائق`;
    return `قبل ${diffMin} دقيقة`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    if (lang === 'en') return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
    if (lang === 'ku') return `${diffHours} کاتژمێر پێش ئێستا`;
    if (diffHours === 1) return 'قبل ساعة';
    if (diffHours === 2) return 'قبل ساعتين';
    if (diffHours <= 10) return `قبل ${diffHours} ساعات`;
    return `قبل ${diffHours} ساعة`;
  }

  const days = dayDiffInBaghdad(d, now);
  if (days <= 1) {
    return lang === 'en' ? 'Yesterday' : lang === 'ku' ? 'دوێنێ' : 'أمس';
  }
  if (days === 2) {
    return lang === 'en' ? '2 days ago' : lang === 'ku' ? '٢ ڕۆژ پێش ئێستا' : 'قبل يومين';
  }
  if (days < 7) {
    if (lang === 'en') return `${days} days ago`;
    if (lang === 'ku') return `${days} ڕۆژ پێش ئێستا`;
    return `قبل ${days} أيام`;
  }

  return formatBaghdadDate(d, lang);
}
