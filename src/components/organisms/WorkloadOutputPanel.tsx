import { useDownloadWorkloadOutput, useWorkloadLogs } from '../../hooks/useWorkloadOutput'
import type { Workload } from '../../types/workload'
import { Button } from '../atoms/Button'

interface WorkloadOutputPanelProps {
  workload: Workload
}

/**
 * US 4.7: downloads the files the workload wrote to its output volume once it has finished, and shows the
 * container's stdout/stderr (4.7.3), also while it runs, which are never part of that download.
 */
export function WorkloadOutputPanel({ workload }: WorkloadOutputPanelProps) {
  const { download, status: downloadStatus, error: downloadError, expired: outputExpired } = useDownloadWorkloadOutput()
  const { logs, status: logStatus, error: logError, expired: logsExpired, load } = useWorkloadLogs(workload.id)
  const isFinished = workload.statusCode === 'completed' || workload.statusCode === 'failed'

  return (
    <section className="workload-output-panel">
      <h3>Output &amp; logs</h3>
      <p className="workload-output-path">
        Files written to <code>{workload.outputPath}</code> in the container.
      </p>
      <div className="workload-output-actions">
        {isFinished ? (
          <Button variant="secondary" onClick={() => download(workload)} isLoading={downloadStatus === 'downloading'}>
            Download output
          </Button>
        ) : null}
        <Button variant="secondary" onClick={load} isLoading={logStatus === 'loading'}>
          {logs === null ? 'Show logs' : 'Refresh logs'}
        </Button>
      </div>
      {isFinished ? null : (
        <p className="workload-output-pending">The output can be downloaded once the workload has finished.</p>
      )}
      {outputExpired || logsExpired ? (
        <p className="workload-output-expired" role="status">
          The output and logs of this workload have been deleted. They are only kept for a limited time after
          a workload finishes.
        </p>
      ) : null}
      {downloadError ? (
        <p className="field-error" role="alert">
          {downloadError}
        </p>
      ) : null}
      {logError ? (
        <p className="field-error" role="alert">
          {logError}
        </p>
      ) : null}
      {logs === '' ? <p className="workload-logs-empty">No log output yet.</p> : null}
      {logs ? (
        <pre className="workload-logs" aria-label="Container logs">
          {logs}
        </pre>
      ) : null}
    </section>
  )
}
