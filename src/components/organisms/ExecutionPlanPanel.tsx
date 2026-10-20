import type { ReactNode } from 'react'
import type { ExecutionPlan } from '../../types/executionPlan'
import { CostPill } from '../atoms/CostPill'
import { ExecutionWindowRow } from '../molecules/ExecutionWindowRow'

function count(value: number, unit: string): string {
  return `${value} ${unit}${value === 1 ? '' : 's'}`
}

function formatRuntime(minutes: number): string {
  if (minutes < 60) {
    return count(minutes, 'minute')
  }
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return remainder === 0 ? count(hours, 'hour') : `${count(hours, 'hour')} and ${count(remainder, 'minute')}`
}

interface ExecutionPlanPanelProps {
  executionPlan: ExecutionPlan
  /** Rendered between the summary and the windows: progress for a started workload, or the
   * deviation card for an Actual run. */
  details?: ReactNode
  /** An Expected plan the backend re-estimated because the workload ran past its planned windows. */
  revised?: boolean
  /** The ORIGINAL plan, shown for reference above a revised estimate or an Actual run. */
  original?: boolean
  /** With `original`: the workload overran this plan, so runtime and windows are struck through. */
  superseded?: boolean
}

/**
 * Explains the ExecutionPlan for a non-technical reader (US 3.3), rather than only dumping the
 * raw numbers.
 */
export function ExecutionPlanPanel({
  executionPlan,
  details,
  revised = false,
  original = false,
  superseded = false,
}: ExecutionPlanPanelProps) {
  const isActual = executionPlan.planType === 'Actual'
  const planLabel = isActual ? 'Actual run' : revised ? 'Revised estimate' : original ? 'Original plan' : 'Expected plan'
  const runtimeText = formatRuntime(executionPlan.estimatedRuntimeMinutes)
  const runtime = superseded ? (
    <del>
      <strong>{runtimeText}</strong>
    </del>
  ) : (
    <strong>{runtimeText}</strong>
  )
  const cost = <CostPill valueDkk={executionPlan.expectedPriceDkk} />

  let windowsIntro = 'It will run in the following window(s), scheduled to hit the cheapest electricity prices before the deadline:'
  if (isActual) windowsIntro = 'It ran:'
  else if (revised) windowsIntro = 'It ran past its planned windows and keeps running until it finishes:'
  else if (original) windowsIntro = 'It was scheduled in the following window(s), timed to the cheapest electricity prices before the deadline:'

  const className = ['execution-plan-panel', superseded ? 'execution-plan-panel-superseded' : ''].join(' ').trim()

  return (
    <section className={className} aria-label={planLabel}>
      <div className="execution-plan-heading">
        <h3>{planLabel}</h3>
        {superseded ? (
          <span className="deviation-pill deviation-pill-warn">Didn&apos;t hold — the workload ran past it</span>
        ) : null}
      </div>
      {isActual ? (
        <p>
          The workload ran for {runtime}, at an estimated electricity cost of {cost}.
        </p>
      ) : original ? (
        <p>
          The workload was expected to take {runtime} to run, at an expected electricity cost of {cost}.
        </p>
      ) : (
        <p>
          The workload is expected to take {runtime} to run, at an expected electricity cost of {cost}.
        </p>
      )}
      {details}
      {executionPlan.windows.length > 0 ? (
        <>
          <p className="execution-window-intro">{windowsIntro}</p>
          <ul className="execution-window-list">
            {executionPlan.windows.map((window) => (
              <ExecutionWindowRow key={`${window.startUtc}-${window.endUtc}`} window={window} struckThrough={superseded} />
            ))}
          </ul>
        </>
      ) : (
        <p>No execution windows have been scheduled yet.</p>
      )}
    </section>
  )
}
