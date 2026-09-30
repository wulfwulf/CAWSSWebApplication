import { describe, expect, it } from 'vitest'
import {
  computeRunDeviation,
  computeRunProgress,
  elapsedRuntimeMinutes,
  formatShortDuration,
} from './runProgress'
import type { ExecutionPlan } from '../types/executionPlan'

const T0 = '2026-09-24T10:00:00Z'
const at = (minutes: number) => new Date(Date.parse(T0) + minutes * 60_000)
const iso = (minutes: number) => at(minutes).toISOString()

function plan(planType: 'Expected' | 'Actual', runtime: number, windows: [number, number][], createdMin = 0): ExecutionPlan {
  return {
    workloadId: 'w1',
    planType,
    estimatedRuntimeMinutes: runtime,
    expectedPriceDkk: 1,
    windows: windows.map(([s, e]) => ({ startUtc: iso(s), endUtc: iso(e) })),
    createdAt: iso(createdMin),
  }
}

// Original plan: two 30-minute windows, 10:00-10:30 and 11:00-11:30 (60 minutes total).
const original = plan('Expected', 60, [[0, 30], [60, 90]])

describe('formatShortDuration', () => {
  it.each([
    [45, '45m'],
    [120, '2h'],
    [135, '2h 15m'],
    [-3, '0m'],
  ])('%d minutes -> %s', (minutes, expected) => {
    expect(formatShortDuration(minutes)).toBe(expected)
  })
})

describe('elapsedRuntimeMinutes', () => {
  it('counts only time inside windows while paused between them', () => {
    expect(elapsedRuntimeMinutes(original, T0, at(45))).toBe(30)
  })

  it('counts from the first start, not the window start, if it started late', () => {
    expect(elapsedRuntimeMinutes(original, iso(10), at(30))).toBe(20)
  })

  it('keeps counting after the last window (it runs on, overrunning its plan)', () => {
    expect(elapsedRuntimeMinutes(original, T0, at(100))).toBe(70)
  })
})

describe('computeRunProgress', () => {
  it('returns null for a running workload that has no Expected plan to measure against', () => {
    expect(computeRunProgress('running', '2026-09-24T10:00:00Z', [], new Date('2026-09-24T10:30:00Z'))).toBeNull()
  })

  it('returns null before the workload has started', () => {
    expect(computeRunProgress('scheduled', null, [original], at(5))).toBeNull()
    expect(computeRunProgress('created', null, [original], at(5))).toBeNull()
  })

  it('shows elapsed of planned runtime while running', () => {
    expect(computeRunProgress('running', T0, [original], at(15))).toEqual({
      percent: 25,
      label: '15m elapsed of 1h · 45m remaining',
    })
  })

  it('says it is paused, with the time left', () => {
    expect(computeRunProgress('paused', T0, [original], at(45))).toEqual({
      percent: 50,
      label: '30m elapsed of 1h · paused with 30m left',
    })
  })

  it('uses the revised total when the workload overran its plan', () => {
    // 70 minutes run; backend re-estimated to 100 minutes total -> 70%.
    const revised = plan('Expected', 100, [[90, 120]], 95)
    expect(computeRunProgress('running', T0, [original, revised], at(100))).toEqual({
      percent: 70,
      label: '1h 10m elapsed of 1h 40m (re-estimated) · 30m remaining',
    })
  })

  it('never reports 100% while still running', () => {
    expect(computeRunProgress('running', T0, [original], at(200))!.percent).toBe(99)
  })

  it('is 100% with the actual runtime once completed', () => {
    const actual = plan('Actual', 72, [[0, 102]], 102)
    expect(computeRunProgress('completed', T0, [original, actual], at(102))).toEqual({
      percent: 100,
      label: 'Completed — ran for 1h 12m',
    })
  })

  it('shows no percentage for a failed run (its end time is unknown)', () => {
    expect(computeRunProgress('failed', T0, [original], at(20))).toEqual({ percent: null, label: 'Did not finish' })
  })
})

describe('computeRunDeviation', () => {
  const deadline = iso(180)

  it('returns null until there is an Actual run', () => {
    expect(computeRunDeviation([original], deadline)).toBeNull()
  })

  it('flags a run that took longer than the original estimate, and the deadline margin', () => {
    const actual = plan('Actual', 90, [[0, 120]], 120)

    const deviation = computeRunDeviation([original, actual], deadline)!

    expect(deviation.verdict).toBe('longer')
    expect(deviation.differenceMinutes).toBe(30)
    expect(deviation.differencePercent).toBe(50)
    expect(deviation.summary).toBe('Took 30m (50%) longer than expected')
    expect(deviation.deadline).toEqual({ met: true, label: 'Finished 1h before the deadline' })
    expect(deviation.revisedMinutes).toBeNull()
  })

  it('flags a shorter run', () => {
    const actual = plan('Actual', 40, [[0, 40]], 40)
    expect(computeRunDeviation([original, actual], deadline)!.summary).toBe('Took 20m (33%) shorter than expected')
  })

  it('treats a difference within 10% as on plan', () => {
    const actual = plan('Actual', 63, [[0, 93]], 93)
    const deviation = computeRunDeviation([original, actual], deadline)!
    expect(deviation.verdict).toBe('on-plan')
    expect(deviation.summary).toBe('Ran as expected')
  })

  it('reports a missed deadline and the re-estimate made while it overran', () => {
    const revised = plan('Expected', 200, [[90, 200]], 95)
    const actual = plan('Actual', 210, [[0, 240]], 240)

    const deviation = computeRunDeviation([original, revised, actual], deadline)!

    expect(deviation.expectedMinutes).toBe(60) // compared against the ORIGINAL estimate
    expect(deviation.deadline).toEqual({ met: false, label: 'Finished 1h after the deadline' })
    expect(deviation.revisedMinutes).toBe(200)
  })
})
