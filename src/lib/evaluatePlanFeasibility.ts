import type { ExecutionPlan } from '../types/executionPlan'

export interface PlanFeasibility {
  /** Sum of every scheduled window's duration, in minutes. */
  coveredMinutes: number
  /** True when the plan's windows cover the full estimated runtime before the deadline. */
  isFeasible: boolean
  /**
   * Earliest deadline that would give the scheduler enough room to cover the shortfall, or `null`
   * when the plan is already feasible. Anchored to the deadline actually submitted (`+ shortfall
   * minutes`), never to the current clock time - a suggestion computed from `Date.now()` can end up
   * *before* the very deadline it's responding to (found 23/09/2026: a 5-minute job with 0 minutes
   * coverable suggested "12:43" for a rejected 12:44 deadline, because the client's clock had moved
   * on since the plan was requested). Anchoring to the submitted deadline instead guarantees
   * `suggestedEarliestDeadline > submittedDeadline` whenever the plan is infeasible, since the
   * shortfall is strictly positive in that case - the one invariant that actually matters here.
   * It's a lower bound, not a promise that exact instant is schedulable (the real constraint is
   * which forecast windows the Scheduler can find, which this doesn't attempt to re-simulate).
   */
  suggestedEarliestDeadline: Date | null
}

/** 30-second rounding tolerance, for off-by-a-few-seconds floating point noise in a window's
 * duration - kept well under a minute on purpose: a flat 1-minute tolerance would swallow the
 * entire requirement for a short job (e.g. a 1-minute estimate with 0 minutes actually covered
 * would read as "feasible", `0 >= 1 - 1`), which is exactly backwards. */
const FEASIBILITY_TOLERANCE_MINUTES = 0.5

export function evaluatePlanFeasibility(plan: ExecutionPlan, submittedDeadline: Date): PlanFeasibility {
  const coveredMinutes = plan.windows.reduce(
    (sum, w) => sum + (new Date(w.endUtc).getTime() - new Date(w.startUtc).getTime()) / 60000,
    0,
  )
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
