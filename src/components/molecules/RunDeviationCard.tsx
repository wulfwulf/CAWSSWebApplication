import { formatShortDuration } from '../../lib/runProgress'
import type { RunDeviation } from '../../lib/runProgress'

const VERDICT_CLASS: Record<RunDeviation['verdict'], string> = {
  'on-plan': 'deviation-pill deviation-pill-good',
  shorter: 'deviation-pill deviation-pill-good',
  longer: 'deviation-pill deviation-pill-warn',
  'no-estimate': 'deviation-pill deviation-pill-neutral',
}

function signedDifference(differenceMinutes: number, differencePercent: number | null): string {
  if (differenceMinutes === 0) return '±0m'
  const sign = differenceMinutes > 0 ? '+' : '−'
  const pct = differencePercent !== null ? ` (${sign}${Math.abs(differencePercent)}%)` : ''
  return `${sign}${formatShortDuration(Math.abs(differenceMinutes))}${pct}`
}

/** Under an Actual run: how it went compared with the plan it was started with, if that had an estimate. */
export function RunDeviationCard({ deviation }: { deviation: RunDeviation }) {
  return (
    <section className="run-deviation" aria-label="Deviation from the expected run">
      <div className="run-deviation-header">
        <span className="run-progress-title">Deviation from the expected run</span>
        <span className={VERDICT_CLASS[deviation.verdict]}>{deviation.summary}</span>
      </div>
      <dl className="run-deviation-grid">
        {deviation.expectedMinutes !== null ? (
          <div>
            <dt>Expected runtime</dt>
            <dd>{formatShortDuration(deviation.expectedMinutes)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Actual runtime</dt>
          <dd>{formatShortDuration(deviation.actualMinutes)}</dd>
        </div>
        {deviation.differenceMinutes !== null ? (
          <div>
            <dt>Difference</dt>
            <dd>{signedDifference(deviation.differenceMinutes, deviation.differencePercent)}</dd>
          </div>
        ) : null}
        {deviation.deadline ? (
          <div>
            <dt>Deadline</dt>
            <dd className={deviation.deadline.met ? 'run-deviation-good' : 'run-deviation-bad'}>
              {deviation.deadline.met ? 'Met' : 'Missed'}
            </dd>
          </div>
        ) : null}
      </dl>
      {deviation.deadline ? <p className="run-progress-label">{deviation.deadline.label}.</p> : null}
      {deviation.revisedMinutes !== null ? (
        <p className="run-progress-label">
          It ran past its planned windows, so its estimate was revised to {formatShortDuration(deviation.revisedMinutes)} while
          running.
        </p>
      ) : null}
    </section>
  )
}
