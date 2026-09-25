/**
 * Every time in the UI is Danish time (Europe/Copenhagen, CET/CEST) - never UTC and never the
 * browser's own zone (decided 24/09/2026), so it reads the same on every machine. The API still
 * speaks UTC ISO strings; conversion happens only here.
 */
export const DANISH_TIME_ZONE = 'Europe/Copenhagen'

/** "26 Sept 2026, 18:00" */
export function formatDanishDateTime(isoUtc: string): string {
  return new Date(isoUtc).toLocaleString('en-GB', {
    timeZone: DANISH_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** "18:00" */
export function formatDanishTime(isoUtc: string): string {
  return new Date(isoUtc).toLocaleTimeString('en-GB', {
    timeZone: DANISH_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** "26/09/2026" */
export function formatDanishDate(isoUtc: string): string {
  return new Date(isoUtc).toLocaleDateString('en-GB', { timeZone: DANISH_TIME_ZONE })
}

/** Whether two instants fall on the same calendar day in Denmark. */
export function isSameDanishDay(aIsoUtc: string, bIsoUtc: string): boolean {
  return formatDanishDate(aIsoUtc) === formatDanishDate(bIsoUtc)
}

/** Denmark's offset from UTC, in minutes, at the given instant (60 in winter, 120 in summer). */
function danishOffsetMinutes(instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DANISH_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const wallClockAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return Math.round((wallClockAsUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000)
}

/**
 * Reads a `<input type="datetime-local">` value ("2026-09-24T16:30") as DANISH wall-clock time,
 * whatever zone the browser is in. Returns an invalid Date for malformed input.
 */
export function parseDanishLocal(local: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local.trim())
  if (!match) {
    return new Date(NaN)
  }
  const [, y, mo, d, h, mi, s] = match.map(Number)
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s || 0)
  // The offset depends on the instant itself (DST), so check it again at the first guess.
  const firstGuess = asUtc - danishOffsetMinutes(new Date(asUtc)) * 60000
  return new Date(asUtc - danishOffsetMinutes(new Date(firstGuess)) * 60000)
}
