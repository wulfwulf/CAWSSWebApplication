import { describe, expect, it } from 'vitest'
import { evaluatePlanFeasibility } from './evaluatePlanFeasibility'
import type { ExecutionPlan } from '../types/executionPlan'

function plan(overrides: Partial<ExecutionPlan> = {}): ExecutionPlan {
  return {
    workloadId: 'w1',
    planType: 'Expected',
    estimatedRuntimeMinutes: 60,
    expectedPriceDkk: 2.5,
    windows: [],
    createdAt: '2026-09-15T10:00:05Z',
    ...overrides,
  }
}

describe('evaluatePlanFeasibility', () => {
  it('is feasible when the windows fully cover the estimated runtime', () => {
    const result = evaluatePlanFeasibility(
      plan({
        estimatedRuntimeMinutes: 60,
        windows: [{ startUtc: '2026-09-23T12:00:00Z', endUtc: '2026-09-23T13:00:00Z' }],
      }),
      new Date('2026-09-23T14:00:00Z'),
    )

    expect(result.coveredMinutes).toBe(60)
    expect(result.isFeasible).toBe(true)
    expect(result.suggestedEarliestDeadline).toBeNull()
  })

  it('tolerates sub-minute rounding without flipping to infeasible', () => {
    const result = evaluatePlanFeasibility(
      plan({
        estimatedRuntimeMinutes: 60,
        // 59.5 minutes covered - within the 1-minute tolerance.
        windows: [{ startUtc: '2026-09-23T12:00:00Z', endUtc: '2026-09-23T12:59:30Z' }],
      }),
      new Date('2026-09-23T14:00:00Z'),
    )

    expect(result.isFeasible).toBe(true)
  })

  // The exact bug report (23/09/2026): a 5-minute job, deadline 12:44, 0 of 5 minutes coverable -
  // the suggested earliest deadline must never be earlier than (or equal to) the deadline that was
  // just rejected as infeasible.
  it('suggests a deadline strictly after the submitted deadline when nothing could be scheduled', () => {
    const submittedDeadline = new Date('2026-09-23T12:44:00Z')
    const result = evaluatePlanFeasibility(
      plan({ estimatedRuntimeMinutes: 5, windows: [] }),
      submittedDeadline,
    )

    expect(result.coveredMinutes).toBe(0)
    expect(result.isFeasible).toBe(false)
    expect(result.suggestedEarliestDeadline).not.toBeNull()
    expect(result.suggestedEarliestDeadline!.getTime()).toBeGreaterThan(submittedDeadline.getTime())
    // Shortfall is the full 5 minutes (0 covered), so the suggestion is exactly 5 minutes later.
    expect(result.suggestedEarliestDeadline).toEqual(new Date('2026-09-23T12:49:00Z'))
  })

  it('suggests exactly deadline + shortfall when the plan is partially covered', () => {
    const submittedDeadline = new Date('2026-09-23T12:00:00Z')
    const result = evaluatePlanFeasibility(
      plan({
        estimatedRuntimeMinutes: 120,
        windows: [{ startUtc: '2026-09-23T10:00:00Z', endUtc: '2026-09-23T10:30:00Z' }],
      }),
      submittedDeadline,
    )

    expect(result.coveredMinutes).toBe(30)
    expect(result.isFeasible).toBe(false)
    // Short by 90 minutes.
    expect(result.suggestedEarliestDeadline).toEqual(new Date('2026-09-23T13:30:00Z'))
  })

  it('never suggests a deadline earlier than or equal to the submitted one, for any shortfall', () => {
    const submittedDeadline = new Date('2026-09-23T00:00:00Z')
    for (const estimatedRuntimeMinutes of [1, 5, 30, 60, 500]) {
      const result = evaluatePlanFeasibility(plan({ estimatedRuntimeMinutes, windows: [] }), submittedDeadline)
      expect(result.suggestedEarliestDeadline!.getTime()).toBeGreaterThan(submittedDeadline.getTime())
    }
  })
})
