import { describe, expect, it } from 'vitest'
import { formatDanishDateTime, formatDanishTime, isSameDanishDay, parseDanishLocal } from './danishTime'

describe('danishTime', () => {
  it('shows summer time as UTC+2', () => {
    expect(formatDanishTime('2026-09-24T15:02:00Z')).toBe('17:02')
    expect(formatDanishDateTime('2026-09-24T15:02:00Z')).toMatch(/24 Sept? 2026, 17:02/)
  })

  it('shows winter time as UTC+1', () => {
    expect(formatDanishTime('2026-12-01T15:02:00Z')).toBe('16:02')
  })

  it('compares calendar days in Denmark, not in UTC', () => {
    // 22:30 UTC on 24 Sep is already 25 Sep in Denmark.
    expect(isSameDanishDay('2026-09-24T21:00:00Z', '2026-09-24T22:30:00Z')).toBe(false)
    expect(isSameDanishDay('2026-09-24T08:00:00Z', '2026-09-24T21:00:00Z')).toBe(true)
  })

  it('parses a datetime-local value as Danish wall-clock time', () => {
    expect(parseDanishLocal('2026-09-24T17:02').toISOString()).toBe('2026-09-24T15:02:00.000Z')
    expect(parseDanishLocal('2026-12-01T16:02').toISOString()).toBe('2026-12-01T15:02:00.000Z')
  })

  it('handles the days daylight saving time changes', () => {
    // Clocks go forward 29 Mar 2026 at 02:00 -> 03:00, back 25 Oct 2026 at 03:00 -> 02:00.
    expect(parseDanishLocal('2026-03-29T12:00').toISOString()).toBe('2026-03-29T10:00:00.000Z')
    expect(parseDanishLocal('2026-10-25T12:00').toISOString()).toBe('2026-10-25T11:00:00.000Z')
  })

  it('returns an invalid date for malformed input', () => {
    expect(Number.isNaN(parseDanishLocal('not a date').getTime())).toBe(true)
  })
})
