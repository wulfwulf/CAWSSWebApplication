import { useEffect, useState } from 'react'
import { useWorkload } from '../../hooks/useWorkload'
import { useExecutionPlans } from '../../hooks/useExecutionPlans'
import { useWorkloadUpdates } from '../../hooks/useWorkloadUpdates'
import { FALLBACK_POLL_INTERVAL_MS } from '../../api/workloadUpdates'
import { actualPlan, computeRunDeviation, computeRunProgress, expectedPlans, isRevised } from '../../lib/runProgress'
import { RunDeviationCard } from '../molecules/RunDeviationCard'
import { RunMemoryNote } from '../molecules/RunMemoryNote'
import { RunEnergyNote } from '../molecules/RunEnergyNote'
import { RunProgressBar } from '../molecules/RunProgressBar'
import { ExecutionPlanPanel } from './ExecutionPlanPanel'
import { WorkloadOutputPanel } from './WorkloadOutputPanel'

interface WorkloadDetailPanelProps {
  workloadId: string
}

/** How often an active workload's progress is redrawn. */
const PROGRESS_REDRAW_INTERVAL_MS = 30_000

/**
 * Details shown beneath an expanded row in WorkloadTable. Shows the latest plan (the Actual run,
 * a revised estimate, or the Expected plan), progress or a "not started yet" note, and for an Actual
 * run its deviation from the original plan and its peak memory. Once released for execution, also its output and logs.
 * Kept current by pushed workload updates; polls only while the hub connection is down.
 */
export function WorkloadDetailPanel({ workloadId }: WorkloadDetailPanelProps) {
  const { workload, status, error, refetch: refetchWorkload } = useWorkload(workloadId)
  const { plans, status: planStatus, error: planError, refetch: refetchPlans } = useExecutionPlans(workloadId)
  const [now, setNow] = useState(() => new Date())

  // useWorkload applies the pushed workload itself; its plans change on overrun and completion.
  const connected = useWorkloadUpdates({
    onWorkloadUpdated: (pushed) => {
      if (pushed.id !== workloadId) {
        return
      }
      setNow(new Date())
      refetchPlans()
    },
    onConnected: refetchPlans,
  })

  const isActive =
    workload?.statusCode === 'scheduled' || workload?.statusCode === 'running' || workload?.statusCode === 'paused'

  useEffect(() => {
    if (!isActive) {
      return
    }
    const timer = setInterval(() => setNow(new Date()), PROGRESS_REDRAW_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isActive])

  // Fallback for when pushes can't arrive.
  useEffect(() => {
    if (!isActive || connected) {
      return
    }
    const timer = setInterval(() => {
      refetchWorkload()
      refetchPlans()
    }, FALLBACK_POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [isActive, connected, refetchWorkload, refetchPlans])

  const actual = actualPlan(plans)
  const expected = expectedPlans(plans)
  const shownPlan = actual ?? expected[expected.length - 1]
  const revised = !actual && isRevised(plans)
  const deviation = actual && workload ? computeRunDeviation(plans, workload.deadlineUtc) : null
  // The original plan stays visible once replaced; struck through when the workload overran it. Once
  // finished, only if it also took longer than expected, so it agrees with the deviation card: the
  // windows are as long as the whole-minute estimate, so many runs overrun them by a few seconds.
  const originalPlan = expected[0]
  const showOriginal = originalPlan !== undefined && shownPlan !== originalPlan
  const originalSuperseded = isRevised(plans) && (!actual || deviation?.verdict === 'longer')

  let details = null
  if (workload && shownPlan) {
    if (actual) {
      details = (
        <>
          {deviation ? <RunDeviationCard deviation={deviation} /> : null}
          <RunMemoryNote
            ramMb={workload.ramMb}
            peakMemoryMb={workload.peakMemoryMb}
            memoryBound={workload.memoryBound}
          />
          <RunEnergyNote cpuSeconds={workload.cpuSeconds} energyWh={workload.energyWh} />
        </>
      )
    } else {
      const progress = computeRunProgress(workload.statusCode, workload.firstRunningAtUtc, plans, now)
      // A failed run gets no Actual plan, so what it used is shown under its plan instead.
      const energy =
        workload.statusCode === 'failed' ? (
          <RunEnergyNote cpuSeconds={workload.cpuSeconds} energyWh={workload.energyWh} />
        ) : null
      details = progress ? (
        <>
          <RunProgressBar progress={progress} statusCode={workload.statusCode} />
          {energy}
        </>
      ) : workload.statusCode === 'created' || workload.statusCode === 'scheduled' ? (
        <p className="run-not-started">Not started yet — waiting for its scheduled execution window.</p>
      ) : (
        energy
      )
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
          {/* The reason a workload failed or was cancelled. */}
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
            <ExecutionPlanPanel
              executionPlan={originalPlan}
              workloadType={workload.workloadType}
              original
              superseded={originalSuperseded}
            />
          ) : null}
          {planStatus === 'success' && shownPlan ? (
            <ExecutionPlanPanel
              executionPlan={shownPlan}
              workloadType={workload.workloadType}
              details={details}
              revised={revised}
            />
          ) : null}
          {workload.statusCode !== 'created' ? <WorkloadOutputPanel workload={workload} /> : null}
        </>
      ) : null}
    </div>
  )
}
