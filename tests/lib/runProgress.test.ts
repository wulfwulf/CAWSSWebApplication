import { describe, expect, it } from 'vitest'
import {
  computeRunDeviation,
  computeRunProgress,
  elapsedRuntimeMinutes,
  formatShortDuration,
} from '@/lib/runProgress'
import type { ExecutionPlan } from '@/types/executionPlan'
import type { StatusCode } from '@/types/workload'

const T0 = '2026-09-24T10:00:00Z'
const at = (minutes: number) => new Date(Date.parse(T0) + minutes * 60_000)
const iso = (minutes: number) => at(minutes).toISOString()

function plan(planType: 'Expected' | 'Actual', runtime: number | null, windows: [number, number][], createdMin = 0): ExecutionPlan {
  return {
    workloadId: 'w1',
    planType,
    estimatedRuntimeMinutes: runtime,
    expectedPriceDkk: 1,
    windows: windows.map(([start, end]) => ({ startUtc: iso(start), endUtc: iso(end) })),
    createdAt: iso(createdMin),
  }
}

// Original plan: two 30-minute windows, 10:00-10:30 and 11:00-11:30 (60 minutes total).
const original = plan('Expected', 60, [[0, 30], [60, 90]])
const deadline = iso(180)
// Without earlier runs to compare with: one window from the start until the deadline.
const noEstimate = plan('Expected', null, [[0, 180]])

describe('formatShortDuration', () => {
  it.each([
    [45, '45m'],
    [120, '2h'],
    [135, '2h 15m'],
    [-3, '0m'],
  ])('shows %s when the duration is %d minutes', (minutes, expected) => {
    // Arrange
    const input = minutes

    // Act
    const formatted = formatShortDuration(input)

    // Assert
    expect(formatted).toBe(expected)
  })
})

describe('elapsedRuntimeMinutes', () => {
  it.each([
    { name: 'counts only time inside windows when paused between them', firstRunning: T0, now: 45, expected: 30 },
    { name: 'counts from the first start when it started late', firstRunning: iso(10), now: 30, expected: 20 },
    { name: 'keeps counting when it runs past the last window', firstRunning: T0, now: 100, expected: 70 },
  ])('$name', ({ firstRunning, now, expected }) => {
    // Arrange
    const nowDate = at(now)

    // Act
    const elapsed = elapsedRuntimeMinutes(original, firstRunning, nowDate)

    // Assert
    expect(elapsed).toBe(expected)
  })
})

describe('computeRunProgress', () => {
  it('returns null when a running workload has no Expected plan to measure against', () => {
    // Arrange
    const plans: ExecutionPlan[] = []

    // Act
    const progress = computeRunProgress('running', T0, plans, at(30))

    // Assert
    expect(progress).toBeNull()
  })

  it.each<StatusCode>(['scheduled', 'created'])('returns null before the workload has started (%s)', (statusCode) => {
    // Arrange
    const firstRunningAtUtc = null

    // Act
    const progress = computeRunProgress(statusCode, firstRunningAtUtc, [original], at(5))

    // Assert
    expect(progress).toBeNull()
  })

  it('shows elapsed of planned runtime when running', () => {
    // Arrange
    const now = at(15)

    // Act
    const progress = computeRunProgress('running', T0, [original], now)

    // Assert
    expect(progress).toEqual({ percent: 25, label: '15m elapsed of 1h · 45m remaining' })
  })

  it('says it is paused, with the time left, when paused', () => {
    // Arrange
    const now = at(45)

    // Act
    const progress = computeRunProgress('paused', T0, [original], now)

    // Assert
    expect(progress).toEqual({ percent: 50, label: '30m elapsed of 1h · paused with 30m left' })
  })

  it('uses the revised total when the workload overran its plan', () => {
    // Arrange
    // 70 minutes run; the backend re-estimated to 100 minutes total -> 70%.
    const revised = plan('Expected', 100, [[90, 120]], 95)

    // Act
    const progress = computeRunProgress('running', T0, [original, revised], at(100))

    // Assert
    expect(progress).toEqual({ percent: 70, label: '1h 10m elapsed of 1h 40m (re-estimated) · 30m remaining' })
  })

  it('never reports 100% when still running', () => {
    // Arrange
    const longAfterTheEstimate = at(200)

    // Act
    const progress = computeRunProgress('running', T0, [original], longAfterTheEstimate)

    // Assert
    expect(progress!.percent).toBe(99)
  })

  it('is 100% with the actual runtime when completed', () => {
    // Arrange
    const actual = plan('Actual', 72, [[0, 102]], 102)

    // Act
    const progress = computeRunProgress('completed', T0, [original, actual], at(102))

    // Assert
    expect(progress).toEqual({ percent: 100, label: 'Completed — ran for 1h 12m' })
  })

  it.each<{ statusCode: StatusCode; label: string }>([
    { statusCode: 'running', label: '15m elapsed · no estimate yet' },
    { statusCode: 'paused', label: '15m elapsed · paused · no estimate yet' },
  ])('shows only the elapsed time when $statusCode without an estimate', ({ statusCode, label }) => {
    // Arrange
    const now = at(15)

    // Act
    const progress = computeRunProgress(statusCode, T0, [noEstimate], now)

    // Assert
    expect(progress).toEqual({ percent: null, label })
  })

  it('says only that it completed when the Actual run has no runtime', () => {
    // Arrange
    const actual = plan('Actual', null, [[0, 30]], 30)

    // Act
    const progress = computeRunProgress('completed', T0, [noEstimate, actual], at(30))

    // Assert
    expect(progress).toEqual({ percent: 100, label: 'Completed' })
  })

  it('shows no percentage when the run failed (its end time is unknown)', () => {
    // Arrange
    const now = at(20)

    // Act
    const progress = computeRunProgress('failed', T0, [original], now)

    // Assert
    expect(progress).toEqual({ percent: null, label: 'Did not finish' })
  })
})

describe('computeRunDeviation', () => {
  it('returns null when there is no Actual run yet', () => {
    // Arrange
    const plans = [original]

    // Act
    const deviation = computeRunDeviation(plans, deadline)

    // Assert
    expect(deviation).toBeNull()
  })

  it('flags the overrun and the deadline margin when a run took longer than the original estimate', () => {
    // Arrange
    const actual = plan('Actual', 90, [[0, 120]], 120)

    // Act
    const deviation = computeRunDeviation([original, actual], deadline)!

    // Assert
    expect(deviation.verdict).toBe('longer')
    expect(deviation.differenceMinutes).toBe(30)
    expect(deviation.differencePercent).toBe(50)
    expect(deviation.summary).toBe('Took 30m (50%) longer than expected')
    expect(deviation.deadline).toEqual({ met: true, label: 'Finished 1h before the deadline' })
    expect(deviation.revisedMinutes).toBeNull()
  })

  it('flags the run when it was shorter', () => {
    // Arrange
    const actual = plan('Actual', 40, [[0, 40]], 40)

    // Act
    const deviation = computeRunDeviation([original, actual], deadline)!

    // Assert
    expect(deviation.summary).toBe('Took 20m (33%) shorter than expected')
  })

  it('treats the run as on plan when the difference is within 10%', () => {
    // Arrange
    const actual = plan('Actual', 63, [[0, 93]], 93)

    // Act
    const deviation = computeRunDeviation([original, actual], deadline)!

    // Assert
    expect(deviation.verdict).toBe('on-plan')
    expect(deviation.summary).toBe('Ran as expected')
  })

  it('reports the missed deadline and the re-estimate when it overran', () => {
    // Arrange
    const revised = plan('Expected', 200, [[90, 200]], 95)
    const actual = plan('Actual', 210, [[0, 240]], 240)

    // Act
    const deviation = computeRunDeviation([original, revised, actual], deadline)!

    // Assert
    expect(deviation.expectedMinutes).toBe(60) // compared against the ORIGINAL estimate
    expect(deviation.deadline).toEqual({ met: false, label: 'Finished 1h after the deadline' })
    expect(deviation.revisedMinutes).toBe(200)
  })

  it('does not report the re-estimate when a run overran its windows by seconds but finished on plan', () => {
    // Arrange
    const revised = plan('Expected', 61, [[60, 61]], 60)
    const actual = plan('Actual', 60, [[0, 60]], 60)

    // Act
    const deviation = computeRunDeviation([original, revised, actual], deadline)!

    // Assert
    expect(deviation.verdict).toBe('on-plan')
    expect(deviation.revisedMinutes).toBeNull()
  })

  it('has nothing to compare with when the original plan had no estimate, but still reports the deadline', () => {
    // Arrange
    const actual = plan('Actual', 45, [[0, 45]], 45)

    // Act
    const deviation = computeRunDeviation([noEstimate, actual], deadline)

    // Assert
    expect(deviation).toEqual({
      expectedMinutes: null,
      actualMinutes: 45,
      differenceMinutes: null,
      differencePercent: null,
      verdict: 'no-estimate',
      summary: 'No estimate to compare with',
      deadline: { met: true, label: 'Finished 2h 15m before the deadline' },
      revisedMinutes: null,
    })
  })

  it('returns null when the Actual run has no runtime', () => {
    // Arrange
    const actual = plan('Actual', null, [[0, 45]], 45)

    // Act
    const deviation = computeRunDeviation([original, actual], deadline)

    // Assert
    expect(deviation).toBeNull()
  })

  it('reports no deadline result when the Actual run has no windows', () => {
    // Arrange
    const actual = plan('Actual', 45, [], 45)

    // Act
    const deviation = computeRunDeviation([original, actual], deadline)!

    // Assert
    expect(deviation.deadline).toBeNull()
  })
})
