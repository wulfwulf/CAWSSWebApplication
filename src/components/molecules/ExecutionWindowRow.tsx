import type { ExecutionWindow } from '../../types/executionPlan'
import { formatDanishDateTime, formatDanishTime, isSameDanishDay } from '../../lib/danishTime'
import { formatShortDuration } from '../../lib/runProgress'

/** Design chip: "26 Sep 2026, 02:00 – 04:15 · 2h 15m" (end shown as time only on the same Danish day). */
export function ExecutionWindowRow({ window, struckThrough = false }: { window: ExecutionWindow; struckThrough?: boolean }) {
  const minutes = (new Date(window.endUtc).getTime() - new Date(window.startUtc).getTime()) / 60000
  const end = isSameDanishDay(window.startUtc, window.endUtc)
    ? formatDanishTime(window.endUtc)
    : formatDanishDateTime(window.endUtc)
  const content = (
    <>
      {formatDanishDateTime(window.startUtc)} – {end}
      <span className="execution-window-duration">· {formatShortDuration(minutes)}</span>
    </>
  )

  return (
    <li className={['execution-window-row', struckThrough ? 'execution-window-row-struck' : ''].join(' ').trim()}>
      {/* <del> so assistive tech also announces the window as no longer valid, not just the visual line */}
      {struckThrough ? <del>{content}</del> : content}
    </li>
  )
}
