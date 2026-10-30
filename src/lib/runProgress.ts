import type { ExecutionPlan } from '../types/executionPlan'
import type { StatusCode } from '../types/workload'

const MS_PER_MINUTE = 60_000

/** Compact duration as in the design: "45m", "2h", "2h 15m". */
export function formatShortDuration(minutes: number): string {
  const totalMinutes = Math.max(0, Math.round(minutes))
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = Math.floor(totalMinutes / 60)
  const remainingMinutes = totalMinutes % 60
  return remainingMinutes === 0 ? `${hours}h` : `${hours}h ${remainingMinutes}m`
}

export function expectedPlans(plans: ExecutionPlan[]): ExecutionPlan[] {
  return plans.filter((plan) => plan.planType === 'Expected')
}

export function actualPlan(plans: ExecutionPlan[]): ExecutionPlan | undefined {
  return plans.find((plan) => plan.planType === 'Actual')
}

/** A second Expected plan only exists once the backend re-estimated an overrunning workload. */
export function isRevised(plans: ExecutionPlan[]): boolean {
  return expectedPlans(plans).length > 1
}

/**
 * Runtime used so far, mirroring the backend's OverrunReestimation: time inside the ORIGINAL plan's
 * windows since the workload first ran (it's paused between windows), plus everything after the last
 * window, since the Execution Controller then keeps it running continuously.
 */
export function elapsedRuntimeMinutes(originalPlan: ExecutionPlan, firstRunningAtUtc: string, now: Date): number {
  const firstRunning = new Date(firstRunningAtUtc).getTime()
  const nowMs = now.getTime()
  const windows = originalPlan.windows.map((planWindow) => ({ start: new Date(planWindow.startUtc).getTime(), end: new Date(planWindow.endUtc).getTime() }))
  const lastEnd = windows.length > 0 ? Math.max(...windows.map((planWindow) => planWindow.end)) : firstRunning

  const inWindows = windows.reduce((sum, planWindow) => {
    const start = Math.max(planWindow.start, firstRunning)
    const end = Math.min(planWindow.end, nowMs)
    return sum + Math.max(0, end - start)
  }, 0)
  const afterLastWindow = Math.max(0, nowMs - Math.max(lastEnd, firstRunning))

  return (inWindows + afterLastWindow) / MS_PER_MINUTE
}

export interface RunProgress {
  /** 0-100, or null when there's no honest number to show (a failed run has no end time, a run
   * without an estimate no total). */
  percent: number | null
  label: string
}

/**
 * Progress of a started workload against its latest Expected plan (the revised one if it overran -
 * whose total the backend extrapolated from the workload's own reported progress, so the percentage
 * then equals what the workload reported). Without an estimate, only the time it has run. Null while
 * it hasn't started.
 */
export function computeRunProgress(
  statusCode: StatusCode,
  firstRunningAtUtc: string | null | undefined,
  plans: ExecutionPlan[],
  now: Date,
): RunProgress | null {
  if (statusCode === 'created' || statusCode === 'scheduled' || !firstRunningAtUtc) {
    return null
  }

  const expected = expectedPlans(plans)
  const actual = actualPlan(plans)

  if (statusCode === 'completed') {
    const ran = actual?.estimatedRuntimeMinutes ?? null
    return { percent: 100, label: ran !== null ? `Completed — ran for ${formatShortDuration(ran)}` : 'Completed' }
  }

  if (statusCode === 'failed') {
    return { percent: null, label: 'Did not finish' }
  }

  if (expected.length === 0) {
    return null
  }

  const total = expected[expected.length - 1].estimatedRuntimeMinutes
  const elapsed = elapsedRuntimeMinutes(expected[0], firstRunningAtUtc, now)
  if (total === null) {
    const paused = statusCode === 'paused' ? ' · paused' : ''
    return { percent: null, label: `${formatShortDuration(elapsed)} elapsed${paused} · no estimate yet` }
  }
  const remaining = Math.max(0, total - elapsed)
  // Still going, so never show "done" even if it has used up its whole estimate.
  const percent = total > 0 ? Math.min(99, Math.floor((elapsed / total) * 100)) : 0
  const of = `${formatShortDuration(elapsed)} elapsed of ${formatShortDuration(total)}${isRevised(plans) ? ' (re-estimated)' : ''}`

  if (statusCode === 'paused') {
    return { percent, label: `${of} · paused with ${formatShortDuration(remaining)} left` }
  }
  return { percent, label: `${of} · ${formatShortDuration(remaining)} remaining` }
}

/** 'no-estimate' when the original plan had none to compare with. */
export type DeviationVerdict = 'on-plan' | 'longer' | 'shorter' | 'no-estimate'

export interface RunDeviation {
  /** Null, like differenceMinutes, when the original plan had no estimate. */
  expectedMinutes: number | null
  actualMinutes: number
  differenceMinutes: number | null
  /** Null without an estimate, or when it was 0 (no meaningful percentage). */
  differencePercent: number | null
  verdict: DeviationVerdict
  summary: string
  /** Whether the run finished by the deadline, and by how much. */
  deadline: { met: boolean; label: string } | null
  /** The runtime it was re-estimated to while running past its plan, if that happened and it took
   * longer than expected. A run that overran its windows by seconds but finished on plan leaves it
   * null, so it isn't reported as having overrun. */
  revisedMinutes: number | null
}

/** Within 10% of the estimate counts as on plan - the estimate is whole minutes anyway. */
const ON_PLAN_TOLERANCE_PERCENT = 10

/** Whether the Actual run finished by the deadline, and by how much; null without windows. */
function deadlineResult(actual: ExecutionPlan, deadlineUtc: string): RunDeviation['deadline'] {
  if (actual.windows.length === 0) {
    return null
  }
  const finishedAt = Math.max(...actual.windows.map((planWindow) => new Date(planWindow.endUtc).getTime()))
  const marginMinutes = (new Date(deadlineUtc).getTime() - finishedAt) / MS_PER_MINUTE
  return marginMinutes >= 0
    ? { met: true, label: `Finished ${formatShortDuration(marginMinutes)} before the deadline` }
    : { met: false, label: `Finished ${formatShortDuration(-marginMinutes)} after the deadline` }
}

/**
 * Compares a completed workload's Actual run against the ORIGINAL Expected plan it was started with.
 * Null until there is an Actual run with a runtime.
 */
export function computeRunDeviation(plans: ExecutionPlan[], deadlineUtc: string): RunDeviation | null {
  const expected = expectedPlans(plans)
  const actual = actualPlan(plans)
  if (!actual || actual.estimatedRuntimeMinutes === null || expected.length === 0) {
    return null
  }

  const expectedMinutes = expected[0].estimatedRuntimeMinutes
  const actualMinutes = actual.estimatedRuntimeMinutes
  const deadline = deadlineResult(actual, deadlineUtc)
  if (expectedMinutes === null) {
    return {
      expectedMinutes,
      actualMinutes,
      differenceMinutes: null,
      differencePercent: null,
      verdict: 'no-estimate',
      summary: 'No estimate to compare with',
      deadline,
      revisedMinutes: null,
    }
  }

  const differenceMinutes = actualMinutes - expectedMinutes
  const differencePercent = expectedMinutes > 0 ? Math.round((differenceMinutes / expectedMinutes) * 100) : null

  let verdict: DeviationVerdict = 'on-plan'
  if (differenceMinutes !== 0 && (differencePercent === null || Math.abs(differencePercent) > ON_PLAN_TOLERANCE_PERCENT)) {
    verdict = differenceMinutes > 0 ? 'longer' : 'shorter'
  }

  const pct = differencePercent !== null ? ` (${Math.abs(differencePercent)}%)` : ''
  const summary =
    verdict === 'on-plan'
      ? 'Ran as expected'
      : `Took ${formatShortDuration(Math.abs(differenceMinutes))}${pct} ${verdict} than expected`

  return {
    expectedMinutes,
    actualMinutes,
    differenceMinutes,
    differencePercent,
    verdict,
    summary,
    deadline,
    revisedMinutes:
      verdict === 'longer' && expected.length > 1 ? expected[expected.length - 1].estimatedRuntimeMinutes : null,
  }
}
