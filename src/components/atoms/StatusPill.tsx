import type { StatusCode } from '../../types/workload'

const STATUS_LABELS: Record<StatusCode, string> = {
  created: 'Created',
  scheduled: 'Scheduled',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
}

const STATUS_CLASS: Record<StatusCode, string> = {
  created: 'status-pill status-created',
  scheduled: 'status-pill status-scheduled',
  running: 'status-pill status-running',
  paused: 'status-pill status-paused',
  completed: 'status-pill status-completed',
  failed: 'status-pill status-failed',
}

export function StatusPill({ statusCode }: { statusCode: StatusCode }) {
  return (
    <span className={STATUS_CLASS[statusCode]}>
      <span className="status-pill-dot" aria-hidden="true" />
      {STATUS_LABELS[statusCode]}
    </span>
  )
}
