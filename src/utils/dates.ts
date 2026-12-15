/**
 * Date-only helpers.
 *
 * The API exchanges calendar dates as "YYYY-MM-DD". Converting those through
 * `Date#toISOString()` or `new Date("YYYY-MM-DD")` reinterprets them in UTC and can move the
 * day for users west or east of Greenwich. Everything here stays in the device's local calendar.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local calendar day of `date` as YYYY-MM-DD. */
export function toDateOnly(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parses YYYY-MM-DD into a local Date at midnight. Returns null for anything else, including impossible dates. */
export function parseDateOnly(value: string | null | undefined): Date | null {
  if (typeof value !== 'string') return null;
  const match = DATE_ONLY.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

export function isDateOnly(value: string | null | undefined): boolean {
  return parseDateOnly(value) !== null;
}

/** Lexicographic comparison is correct for zero-padded ISO dates. */
export function compareDateOnly(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function todayDateOnly(now: Date = new Date()): string {
  return toDateOnly(now);
}

/** "Sep 15, 2026" style label, or the fallback when the value is missing or malformed. */
export function formatDateOnly(
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
  fallback = '—',
): string {
  const date = parseDateOnly(value);
  if (!date) return fallback;
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

/** Local "YYYY-MM-DD HH:MM" used by the notification schedule field. */
export function toLocalDateTime(date: Date): string {
  return `${toDateOnly(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Parses local "YYYY-MM-DD HH:MM" into a Date. */
export function parseLocalDateTime(value: string | null | undefined): Date | null {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})$/.exec((value ?? '').trim());
  if (!match) return null;
  const day = parseDateOnly(match[1]);
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (!day || hours > 23 || minutes > 59) return null;
  day.setHours(hours, minutes, 0, 0);
  // Reject nonexistent local times during the spring daylight-saving transition.
  return day.getHours() === hours && day.getMinutes() === minutes ? day : null;
}
