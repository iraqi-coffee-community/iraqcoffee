import { formatIQD } from './coffeeLogic';
import { getBaghdadDateIso } from './dateUtils';

export const LESSON_MAX_BODY_BLOCKS = 60;

export type LessonBodyBlock =
  | { type: 'heading'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'paragraph'; text: string };

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com']);

/**
 * Validates that a URL is strictly HTTPS (rejects http:, javascript:, data:, etc.).
 */
export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

/**
 * Validates an optional Lesson video URL: strictly HTTPS on YouTube or Instagram only.
 */
export function isValidLessonVideoUrl(raw: string): boolean {
  if (!isValidHttpsUrl(raw)) return false;
  try {
    const parsed = new URL(raw.trim());
    const host = parsed.hostname.toLowerCase();
    const isAllowedHost = YOUTUBE_HOSTS.has(host) || INSTAGRAM_HOSTS.has(host);
    if (!isAllowedHost) return false;
    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

export function getLessonVideoProvider(raw?: string): 'youtube' | 'instagram' | null {
  if (!raw || !isValidLessonVideoUrl(raw)) return null;
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase();
    if (YOUTUBE_HOSTS.has(host)) return 'youtube';
    if (INSTAGRAM_HOSTS.has(host)) return 'instagram';
    return null;
  } catch {
    return null;
  }
}

/**
 * Extracts a safe YouTube video ID (11 alphanumeric/_/- chars) if URL is a standard YouTube video/short link.
 */
export function extractYouTubeVideoId(raw?: string): string | null {
  if (!raw || !isValidLessonVideoUrl(raw)) return null;
  try {
    const parsed = new URL(raw.trim());
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return null;

    let candidate = '';
    if (host === 'youtu.be') {
      candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v') || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      candidate = parsed.pathname.slice('/shorts/'.length).split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      candidate = parsed.pathname.slice('/embed/'.length).split('/')[0] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Safely parses plain-text structured lesson lines into display blocks
 * (subheadings, bulleted lists, numbered lists, and paragraphs).
 * NEVER outputs or interprets raw HTML.
 *
 * Supported plain-text line markers:
 * - `## عنوان` or `### عنوان` -> subheading
 * - `- عنصر` / `* عنصر` / `• عنصر` -> bulleted list item
 * - `1. عنصر` / `2) عنصر` / `١. عنصر` -> numbered list item
 * - Any other non-empty line -> paragraph
 */
export function parseLessonBodyBlocks(lines: string[]): LessonBodyBlock[] {
  const blocks: LessonBodyBlock[] = [];
  for (const rawLine of lines || []) {
    const line = String(rawLine ?? '').trim();
    if (!line) continue;

    const headingMatch = line.match(/^#{2,3}\s+(.+)$/);
    if (headingMatch) {
      const text = headingMatch[1].trim();
      if (text) blocks.push({ type: 'heading', text });
      continue;
    }

    const ulMatch = line.match(/^(?:[-*•])\s+(.+)$/);
    if (ulMatch) {
      const item = ulMatch[1].trim();
      if (item) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'ul') {
          last.items.push(item);
        } else {
          blocks.push({ type: 'ul', items: [item] });
        }
      }
      continue;
    }

    const olMatch = line.match(/^(?:[0-9]+|[٠-٩]+)[.)]\s+(.+)$/);
    if (olMatch) {
      const item = olMatch[1].trim();
      if (item) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'ol') {
          last.items.push(item);
        } else {
          blocks.push({ type: 'ol', items: [item] });
        }
      }
      continue;
    }

    blocks.push({ type: 'paragraph', text: line });
  }
  return blocks;
}

/**
 * Normalizes a multi-line lesson body string into an array of trimmed lines (capped at LESSON_MAX_BODY_BLOCKS).
 */
export function splitLessonBodyInput(text: string): string[] {
  return (text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, LESSON_MAX_BODY_BLOCKS);
}

export const LESSON_LEVEL_ORDER: Record<string, number> = {
  'مبتدئ': 0,
  'متمرس': 1,
  'محترف': 2,
  'خبير': 3,
};

/**
 * Sorts lessons strictly by level order: مبتدئ -> متمرس -> محترف -> خبير.
 */
export function sortLessonsByLevel<T extends { level: string; title?: string }>(lessons: T[]): T[] {
  return [...lessons].sort((a, b) => {
    const rankA = LESSON_LEVEL_ORDER[a.level] ?? 99;
    const rankB = LESSON_LEVEL_ORDER[b.level] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return (a.title || '').localeCompare(b.title || '', 'ar');
  });
}

/**
 * Formats lesson duration with proper Arabic pluralization ("6 دقائق", "دقيقة واحدة", "دقيقتان", "15 دقيقة")
 * as well as Sorani Kurdish and English.
 */
export function formatLessonDuration(durationMin: number, lang: 'ar' | 'ku' | 'en' = 'ar'): string {
  const n = Math.max(1, Math.round(Number(durationMin) || 1));
  if (lang === 'en') {
    return n === 1 ? '1 min' : `${n} mins`;
  }
  if (lang === 'ku') {
    return `${n} خولەک`;
  }
  if (n === 1) return 'دقيقة واحدة';
  if (n === 2) return 'دقيقتان';
  const rem = n % 100;
  if (rem >= 3 && rem <= 10) return `${n} دقائق`;
  return `${n} دقيقة`;
}

/**
 * Validates strict 24-hour HH:MM time strings (00:00 to 23:59).
 */
export function isValidTimeHHMM(value?: string): boolean {
  if (typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

/**
 * Returns true when an event spans past midnight (e.g. 20:00 to 00:30).
 */
export function isOvernightEventTime(startTime?: string, endTime?: string): boolean {
  const start = (startTime || '').trim();
  const end = (endTime || '').trim();
  return isValidTimeHHMM(start) && isValidTimeHHMM(end) && end < start;
}

/**
 * Validates Event startTime and endTime (both HH:MM; allows overnight endTime after midnight, rejects identical start/end).
 */
export function validateEventTimes(
  startTime?: string,
  endTime?: string
): { valid: boolean; error?: string; isOvernight?: boolean } {
  const start = (startTime || '').trim();
  const end = (endTime || '').trim();
  if (!start) {
    return { valid: false, error: 'وقت بداية الفعالية مطلوب بصيغة HH:MM.' };
  }
  if (!isValidTimeHHMM(start)) {
    return { valid: false, error: 'صيغة وقت البداية غير صحيحة (مثال: 17:00).' };
  }
  if (end) {
    if (!isValidTimeHHMM(end)) {
      return { valid: false, error: 'صيغة وقت النهاية غير صحيحة (مثال: 20:00).' };
    }
    if (end === start) {
      return { valid: false, error: 'وقت النهاية يجب أن يختلف عن وقت البداية.' };
    }
    return { valid: true, isOvernight: end < start };
  }
  return { valid: true, isOvernight: false };
}

/**
 * Formats an event's time display from `startTime` / `endTime`, appending nextDayLabel when endTime crosses midnight.
 */
export function formatEventTimeRange(
  ev: {
    startTime?: string;
    endTime?: string;
    time?: string;
  },
  nextDayLabel = 'اليوم التالي'
): string {
  const start = (ev.startTime || '').trim();
  const end = (ev.endTime || '').trim();
  if (start && end) {
    if (isOvernightEventTime(start, end)) {
      return `${start} – ${end} (${nextDayLabel})`;
    }
    return `${start} – ${end}`;
  }
  if (start) return start;
  return (ev.time || '').trim();
}

/**
 * Returns the aggregate attendee count for an event (supports public API counts without UID arrays).
 */
export function getEventAttendeesCount(ev: { attendeesCount?: number; attendeeIds: string[] }): number {
  const countVal =
    typeof ev.attendeesCount === 'number' && Number.isFinite(ev.attendeesCount) && ev.attendeesCount >= 0
      ? Math.round(ev.attendeesCount)
      : 0;
  return Math.max(countVal, ev.attendeeIds.length);
}

/**
 * Returns true when an event has a finite positive capacity and has reached or exceeded it.
 */
export function isEventFull(ev: {
  capacity?: number;
  attendeeIds: string[];
  attendeesCount?: number;
}): boolean {
  return (
    typeof ev.capacity === 'number' &&
    Number.isFinite(ev.capacity) &&
    ev.capacity > 0 &&
    getEventAttendeesCount(ev) >= ev.capacity
  );
}

/**
 * Returns the aggregate vote count for a contest entry (supports public API counts without voter UID arrays).
 */
export function getContestEntryVotesCount(entry: { votesCount?: number; voterIds: string[] }): number {
  const countVal =
    typeof entry.votesCount === 'number' && Number.isFinite(entry.votesCount) && entry.votesCount >= 0
      ? Math.round(entry.votesCount)
      : 0;
  return Math.max(countVal, entry.voterIds.length);
}

/**
 * Formats an event ticket price in IQD, returning the localized free label when 0 or unspecified.
 */
export function formatEventPrice(priceIQD: number | undefined, freeLabel: string): string {
  if (typeof priceIQD !== 'number' || !Number.isFinite(priceIQD) || priceIQD <= 0) {
    return freeLabel;
  }
  return formatIQD(priceIQD);
}

/**
 * Validates strict YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(val?: string): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates contest start and end dates: deadline must be valid and strictly after startDate when startDate is set.
 */
export function validateContestDates(
  startDate: string | undefined,
  deadline: string
): { valid: boolean; error?: string } {
  const start = (startDate || '').trim();
  const end = (deadline || '').trim();
  if (!isValidIsoDate(end)) {
    return { valid: false, error: 'تاريخ نهاية المسابقة مطلوب بصيغة صحيحة.' };
  }
  if (start) {
    if (!isValidIsoDate(start)) {
      return { valid: false, error: 'تاريخ بداية المسابقة غير صالح.' };
    }
    if (end <= start) {
      return { valid: false, error: 'تاريخ نهاية المسابقة يجب أن يكون بعد تاريخ البداية.' };
    }
  }
  return { valid: true };
}

/**
 * Returns true if a contest has a startDate in the future relative to Baghdad today.
 */
export function isContestNotStarted(
  contest: { startDate?: string },
  todayIso: string = getBaghdadDateIso()
): boolean {
  if (!contest.startDate || !isValidIsoDate(contest.startDate)) return false;
  return todayIso < contest.startDate;
}

/**
 * Returns true when an editorial item (lesson, event, contest) is published (not a draft).
 */
export function isPublishedContent(item: { status?: 'draft' | 'published' }): boolean {
  return item.status !== 'draft';
}
