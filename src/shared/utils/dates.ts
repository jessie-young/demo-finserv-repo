/**
 * Date utility functions used across all modules.
 * Provides consistent date handling for the platform.
 */

import { format, startOfDay, endOfDay, differenceInDays } from 'date-fns';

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
