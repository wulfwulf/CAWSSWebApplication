import { describe, expect, it } from 'vitest'
import { evaluatePlanFeasibility } from '@/lib/evaluatePlanFeasibility'
import type { ExecutionPlan } from '@/types/executionPlan'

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
    // Arrange
    const fullyCovered = plan({
      estimatedRuntimeMinutes: 60,
      windows: [{ startUtc: '2026-09-23T12:00:00Z', endUtc: '2026-09-23T13:00:00Z' }],
    })

    // Act
    const result = evaluatePlanFeasibility(fullyCovered, new Date('2026-09-23T14:00:00Z'))

    // Assert
    expect(result.coveredMinutes).toBe(60)
    expect(result.isFeasible).toBe(true)
    expect(result.suggestedEarliestDeadline).toBeNull()
  })

  it('is feasible when there is no estimate, since there is no runtime to cover', () => {
    // Arrange
    const noEstimate = plan({
      estimatedRuntimeMinutes: null,
      expectedPriceDkk: null,
      windows: [{ startUtc: '2026-09-23T12:00:00Z', endUtc: '2026-09-23T14:00:00Z' }],
    })

    // Act
    const result = evaluatePlanFeasibility(noEstimate, new Date('2026-09-23T14:00:00Z'))

    // Assert
    expect(result).toEqual({ coveredMinutes: 120, isFeasible: true, suggestedEarliestDeadline: null })
  })

  it('stays feasible when the runtime is short only by sub-minute rounding', () => {
    // Arrange
    // 59.5 minutes covered - within the 1-minute tolerance.
    const almostCovered = plan({
      estimatedRuntimeMinutes: 60,
      windows: [{ startUtc: '2026-09-23T12:00:00Z', endUtc: '2026-09-23T12:59:30Z' }],
    })

    // Act
    const result = evaluatePlanFeasibility(almostCovered, new Date('2026-09-23T14:00:00Z'))

    // Assert
    expect(result.isFeasible).toBe(true)
  })

  /** A 5-minute job with nothing coverable: the suggestion must be later than the rejected deadline. */
  it('suggests the deadline plus the full runtime when nothing could be scheduled', () => {
    // Arrange
    const submittedDeadline = new Date('2026-09-23T12:44:00Z')
    const uncovered = plan({ estimatedRuntimeMinutes: 5, windows: [] })

    // Act
    const result = evaluatePlanFeasibility(uncovered, submittedDeadline)

    // Assert
    expect(result.coveredMinutes).toBe(0)
    expect(result.isFeasible).toBe(false)
    expect(result.suggestedEarliestDeadline).toEqual(new Date('2026-09-23T12:49:00Z'))
  })

  it('suggests exactly deadline + shortfall when the plan is partially covered', () => {
    // Arrange
    const submittedDeadline = new Date('2026-09-23T12:00:00Z')
    const partlyCovered = plan({
      estimatedRuntimeMinutes: 120,
      windows: [{ startUtc: '2026-09-23T10:00:00Z', endUtc: '2026-09-23T10:30:00Z' }],
    })

    // Act
    const result = evaluatePlanFeasibility(partlyCovered, submittedDeadline)

    // Assert
    expect(result.coveredMinutes).toBe(30)
    expect(result.isFeasible).toBe(false)
    // Short by 90 minutes.
    expect(result.suggestedEarliestDeadline).toEqual(new Date('2026-09-23T13:30:00Z'))
  })

  it.each([1, 5, 30, 60, 500])('never suggests a deadline at or before the submitted one when the windows are %i min short', (estimatedRuntimeMinutes) => {
    // Arrange
    const submittedDeadline = new Date('2026-09-23T00:00:00Z')
    const uncovered = plan({ estimatedRuntimeMinutes, windows: [] })

    // Act
    const result = evaluatePlanFeasibility(uncovered, submittedDeadline)

    // Assert
    expect(result.suggestedEarliestDeadline!.getTime()).toBeGreaterThan(submittedDeadline.getTime())
  })
})
