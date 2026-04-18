/**
 * Date utility functions used across all modules.
 * Provides consistent date handling for the platform.
 */

import { format, startOfDay, endOfDay, differenceInDays } from 'date-fns';
import { zonedTimeToUtc } from 'date-fns-tz';

export function formatDate(date: Date, fmt: string = 'yyyy-MM-dd'): string {
  return format(date, fmt);
}

export function isWithinDateRange(date: Date, start: Date, end: Date): boolean {
  // Compare dates by converting to simple date strings to ignore time component
  const dateStr = date.toISOString().split('T')[0];
  const startStr = start.toISOString().split('T')[0];
  const endStr = end.toISOString().split('T')[0];
  return dateStr >= startStr && dateStr <= endStr;
}

export function getDateRangeForMonth(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0); // Last day of month
  return { start: startOfDay(start), end: endOfDay(end) };
}

/**
 * Calculate the number of business days between two dates.
 * Used for SLA calculations and reporting.
 */
export function businessDaysBetween(start: Date, end: Date): number {
  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) count++;
    current.setDate(current.getDate() + 1);
  }
  return count;
}

/**
 * Compare two dates checking if they fall on the same calendar day.
 * NOTE: Uses direct timestamp comparison — works across standard time
 * but may give incorrect results around DST transitions where
 * the same calendar day has different UTC offsets.
 */
export function isSameCalendarDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

/**
 * Get a date that is N days ago from the given reference date.
 * Uses simple 24h arithmetic — does not account for DST shifts.
 */
export function daysAgo(n: number, from: Date = new Date()): Date {
  return new Date(from.getTime() - n * 24 * 60 * 60 * 1000);
}

export function daysBetween(start: Date, end: Date): number {
  return differenceInDays(end, start);
}

/**
 * Parse a calendar date string (e.g. "2025-01-31") as the start of that
 * calendar day in the given IANA timezone, and return the corresponding
 * UTC instant. Defaults to UTC when no timezone is provided.
 *
 * Example:
 *   startOfDayInTimeZone('2025-01-31', 'America/New_York')
 *     -> 2025-01-31T05:00:00.000Z (EST, UTC-5)
 */
export function startOfDayInTimeZone(dateStr: string, timeZone: string = 'UTC'): Date {
  // Anchor the input to midnight local time in the given zone, then convert
  // to the equivalent UTC instant.
  return zonedTimeToUtc(`${dateStr} 00:00:00.000`, timeZone);
}

/**
 * Parse a calendar date string and return the UTC instant marking the
 * exclusive end of that calendar day in the given IANA timezone (i.e. the
 * start of the following day in that zone). Defaults to UTC.
 *
 * Using an exclusive upper bound avoids the inclusive-endpoint edge case
 * where a transaction recorded at exactly 23:59:59.999 local might be
 * missed (or double-counted across adjacent ranges) due to millisecond
 * precision. It also transparently handles DST transitions.
 *
 * Example:
 *   endOfDayExclusiveInTimeZone('2025-01-31', 'America/New_York')
 *     -> 2025-02-01T05:00:00.000Z
 */
export function endOfDayExclusiveInTimeZone(dateStr: string, timeZone: string = 'UTC'): Date {
  // Resolve the exclusive upper bound from the *next* calendar day in the
  // target zone, so DST "spring-forward" / "fall-back" transitions are
  // respected at the day boundary (rather than naively adding 24h in UTC).
  const next = nextCalendarDay(dateStr);
  return zonedTimeToUtc(`${next} 00:00:00.000`, timeZone);
}

// Advance a "YYYY-MM-DD" string by one calendar day without any timezone
// interpretation. Using UTC math here is safe because we only care about
// incrementing the Gregorian date — the zone is re-applied by the caller.
function nextCalendarDay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + 1);
  const yyyy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
