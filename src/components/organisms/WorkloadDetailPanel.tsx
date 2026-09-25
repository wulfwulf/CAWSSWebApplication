import { useEffect, useState } from 'react'
import { useWorkload } from '../../hooks/useWorkload'
import { useExecutionPlans } from '../../hooks/useExecutionPlans'
import { actualPlan, computeRunDeviation, computeRunProgress, expectedPlans, isRevised } from '../../lib/runProgress'
import { RunDeviationCard } from '../molecules/RunDeviationCard'
import { RunProgressBar } from '../molecules/RunProgressBar'
import { ExecutionPlanPanel } from './ExecutionPlanPanel'

interface WorkloadDetailPanelProps {
  workloadId: string
}

/** While a workload is in flight, how often its status/plans are refetched and its progress
 * recomputed (the Execution Controller reports progress about once a minute while it overruns). */
const REFRESH_INTERVAL_MS = 30_000

/**
 * Rendered as an inline dropdown directly beneath the selected row in WorkloadTable (via
 * DataTable's expanded-row slot). UIDesigner visual redesign (23/09/2026, see
 * docs/design-notes.md): no longer repeats Docker Image/Type/Resources/Deadline/Status - the row
 * directly above already shows all of those. There is likewise no "Close" button here -
 * WorkloadTable's row (via its trailing chevron) is the only expand/collapse control.
 *
 * No "Start workload" button either (removed 23/09/2026, redundant): the Create Workload flow
 * (WorkloadForm) estimates AND starts a workload in one confirm step. The one gap that reopens: a
 * workload left in "created" via WorkloadForm's "Edit" step has no way to start from here.
 *
 * Plan section per the Monitor design (24/09/2026): the latest plan (the Actual run once completed,
 * the revised estimate if it overran, else the Expected plan), with a progress block for a started
 * workload, a "not started yet" note before that, and - under an Actual run - how it deviated from
 * the plan it was started with.
 */
export function WorkloadDetailPanel({ workloadId }: WorkloadDetailPanelProps) {
  const { workload, status, error, refetch: refetchWorkload } = useWorkload(workloadId)
  const { plans, status: planStatus, error: planError, refetch: refetchPlans } = useExecutionPlans(workloadId)
  const [now, setNow] = useState(() => new Date())

  const isActive =
    workload?.statusCode === 'scheduled' || workload?.statusCode === 'running' || workload?.statusCode === 'paused'

  useEffect(() => {
    if (!isActive) {
      return
    }
    const timer = setInterval(() => {
      setNow(new Date())
      refetchWorkload()
      refetchPlans()
    }, REFRESH_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isActive, refetchWorkload, refetchPlans])

  const actual = actualPlan(plans)
  const expected = expectedPlans(plans)
  const shownPlan = actual ?? expected[expected.length - 1]
  const revised = !actual && isRevised(plans)
  // The plan the workload was started with stays visible once something replaces it (a revised
  // estimate or the Actual run) - struck through when the workload ran past it.
  const originalPlan = expected[0]
  const showOriginal = originalPlan !== undefined && shownPlan !== originalPlan
  const originalSuperseded = isRevised(plans)

  let details = null
  if (workload && shownPlan) {
    if (actual) {
      const deviation = computeRunDeviation(plans, workload.deadlineUtc)
      details = deviation ? <RunDeviationCard deviation={deviation} /> : null
    } else {
      const progress = computeRunProgress(workload.statusCode, workload.firstRunningAtUtc, plans, now)
      details = progress ? (
        <RunProgressBar progress={progress} statusCode={workload.statusCode} />
      ) : workload.statusCode === 'created' || workload.statusCode === 'scheduled' ? (
        <p className="run-not-started">Not started yet — waiting for its scheduled execution window.</p>
      ) : null
    }
  }

  return (
    <div className="workload-detail-panel">
      {status === 'loading' || status === 'idle' ? <p role="status">Loading workload...</p> : null}
      {status === 'error' || (status === 'success' && !workload) ? (
        <p role="alert">{error ?? 'Workload not found.'}</p>
      ) : null}

      {status === 'success' && workload ? (
        <>
          {/* Only the reason a workload failed or was cancelled ("Cancelled by user", "Container exited
              with code 1") - the row above just shows the status pill. For a running workload the
              progress block and revised estimate below already say everything the status text would. */}
          {workload.statusCode === 'failed' && workload.statusText ? (
            <p className="workload-status-text">{workload.statusText}</p>
          ) : null}
          <h3>Execution Plan</h3>
          {planStatus === 'loading' || planStatus === 'idle' ? (
            <p role="status">Loading plan...</p>
          ) : null}
          {planStatus === 'error' ? (
            <p role="alert">{planError ?? 'Could not load execution plan.'}</p>
          ) : null}
          {planStatus === 'success' && showOriginal ? (
            <ExecutionPlanPanel executionPlan={originalPlan} original superseded={originalSuperseded} />
          ) : null}
          {planStatus === 'success' && shownPlan ? (
            <ExecutionPlanPanel executionPlan={shownPlan} details={details} revised={revised} />
          ) : null}
        </>
      ) : null}
    </div>
  )
}
