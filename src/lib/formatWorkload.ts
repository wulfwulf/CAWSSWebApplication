import { formatDanishDateTime } from './danishTime'

export function formatRam(ramMb: number): string {
  return ramMb >= 1024 ? `${(ramMb / 1024).toFixed(0)}GB` : `${ramMb}MB`
}

/**
 * 24-hour clock, always (e.g. "26 Sep 2026, 18:00") - `Date.prototype.toLocaleString()` picks
 * 12-hour AM/PM under an en-US-like browser locale, which isn't the convention this app uses
 * anywhere else. Locale is fixed to 'en-GB' purely for its day-month-year/24h formatting rules,
 * not to change the language of anything else in the UI. Always Danish time, whatever the
 * browser's own zone (see lib/danishTime.ts).
 */
export function formatDateTime(isoUtc: string): string {
  return formatDanishDateTime(isoUtc)
}
