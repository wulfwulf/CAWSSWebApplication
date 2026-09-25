import type { StatusCode } from '../../types/workload'
import type { RunProgress } from '../../lib/runProgress'

/** "Progress" block from the Monitor design: label + percentage, a bar in the status color, and a
 * one-line explanation underneath. Without a percentage (a failed run) only the explanation shows. */
export function RunProgressBar({ progress, statusCode }: { progress: RunProgress; statusCode: StatusCode }) {
  return (
    <div className="run-progress">
      {progress.percent !== null ? (
        <>
          <div className="run-progress-header">
            <span className="run-progress-title">Progress</span>
            <span className="run-progress-percent">{progress.percent}%</span>
          </div>
          <div
            className="run-progress-track"
            role="progressbar"
            aria-label="Progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
          >
            <div className={`run-progress-fill run-progress-fill-${statusCode}`} style={{ width: `${progress.percent}%` }} />
          </div>
        </>
      ) : (
        <span className="run-progress-title">Progress</span>
      )}
      <p className="run-progress-label">{progress.label}</p>
    </div>
  )
}
