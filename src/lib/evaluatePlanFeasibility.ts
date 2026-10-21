import type { ExecutionPlan } from '../types/executionPlan'

export interface PlanFeasibility {
  /** Sum of every scheduled window's duration, in minutes. */
  coveredMinutes: number
  /** True when the plan's windows cover the full estimated runtime before the deadline, or it has no estimate. */
  isFeasible: boolean
  /**
   * Submitted deadline + shortfall, or `null` when feasible. Always later than the submitted deadline.
   * A lower bound, not a guarantee that the Scheduler finds enough windows.
   */
  suggestedEarliestDeadline: Date | null
}

/** Rounding tolerance for window durations; under a minute so short jobs aren't always feasible. */
const FEASIBILITY_TOLERANCE_MINUTES = 0.5

export function evaluatePlanFeasibility(plan: ExecutionPlan, submittedDeadline: Date): PlanFeasibility {
  const coveredMinutes = plan.windows.reduce(
    (sum, w) => sum + (new Date(w.endUtc).getTime() - new Date(w.startUtc).getTime()) / 60000,
    0,
  )
  // Without an estimate the plan is one window up to the deadline, with no runtime to cover.
  if (plan.estimatedRuntimeMinutes === null) {
    return { coveredMinutes, isFeasible: true, suggestedEarliestDeadline: null }
  }
  const isFeasible = coveredMinutes >= plan.estimatedRuntimeMinutes - FEASIBILITY_TOLERANCE_MINUTES
  const shortfallMinutes = Math.max(0, plan.estimatedRuntimeMinutes - coveredMinutes)

  return {
    coveredMinutes,
    isFeasible,
    suggestedEarliestDeadline: isFeasible
      ? null
      : new Date(submittedDeadline.getTime() + shortfallMinutes * 60000),
  }
}
