import { describe, expect, it } from 'vitest'
import { formatDanishDateTime, formatDanishTime, isSameDanishDay, parseDanishLocal } from '@/lib/danishTime'

describe('formatDanishTime', () => {
  it.each([
    { name: 'UTC+2 when it is summer time', utc: '2026-09-24T15:02:00Z', expected: '17:02' },
    { name: 'UTC+1 when it is winter time', utc: '2026-12-01T15:02:00Z', expected: '16:02' },
  ])('shows the time in $name', ({ utc, expected }) => {
    // Arrange
    const isoUtc = utc

    // Act
    const formatted = formatDanishTime(isoUtc)

    // Assert
    expect(formatted).toBe(expected)
  })
})

describe('formatDanishDateTime', () => {
  it('includes the Danish date and time when formatting a date-time', () => {
    // Arrange
    const isoUtc = '2026-09-24T15:02:00Z'

    // Act
    const formatted = formatDanishDateTime(isoUtc)

    // Assert
    expect(formatted).toMatch(/24 Sept? 2026, 17:02/)
  })
})

describe('isSameDanishDay', () => {
  it.each([
    // 22:30 UTC on 24 Sep is already 25 Sep in Denmark.
    { first: '2026-09-24T21:00:00Z', second: '2026-09-24T22:30:00Z', expected: false },
    { first: '2026-09-24T08:00:00Z', second: '2026-09-24T21:00:00Z', expected: true },
  ])('compares by the Danish calendar day when given $first and $second', ({ first, second, expected }) => {
    // Arrange
    const firstUtc = first

    // Act
    const sameDay = isSameDanishDay(firstUtc, second)

    // Assert
    expect(sameDay).toBe(expected)
  })
})

describe('parseDanishLocal', () => {
  it.each([
    { local: '2026-09-24T17:02', expected: '2026-09-24T15:02:00.000Z' },
    { local: '2026-12-01T16:02', expected: '2026-12-01T15:02:00.000Z' },
    // Clocks go forward 29 Mar 2026 at 02:00 -> 03:00, back 25 Oct 2026 at 03:00 -> 02:00.
    { local: '2026-03-29T12:00', expected: '2026-03-29T10:00:00.000Z' },
    { local: '2026-10-25T12:00', expected: '2026-10-25T11:00:00.000Z' },
  ])('parses it as Danish wall-clock time when given $local', ({ local, expected }) => {
    // Arrange
    const datetimeLocal = local

    // Act
    const parsed = parseDanishLocal(datetimeLocal)

    // Assert
    expect(parsed.toISOString()).toBe(expected)
  })

  it('returns an invalid date when the input is malformed', () => {
    // Arrange
    const input = 'not a date'

    // Act
    const parsed = parseDanishLocal(input)

    // Assert
    expect(Number.isNaN(parsed.getTime())).toBe(true)
  })
})
