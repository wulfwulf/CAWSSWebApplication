import type { Workload } from '../../types/workload'

type RunMemoryNoteProps = Pick<Workload, 'ramMb' | 'peakMemoryMb' | 'memoryBound'>

/**
 * Backlog #24, under an Actual run: whether the run came close to its RAM limit, which may have
 * slowed it down, or else just its peak memory. Nothing while the peak isn't known.
 */
export function RunMemoryNote({ ramMb, peakMemoryMb, memoryBound }: RunMemoryNoteProps) {
  const peak = peakMemoryMb ?? null
  if (memoryBound) {
    const used = peak === null ? `nearly all of its ${ramMb} MB` : `${peak} of its ${ramMb} MB`
    return (
      <p className="run-memory-note run-memory-note-bound">
        It used {used} RAM, so too little memory may have slowed it down. Give it more RAM or fewer vCPU next
        time.
      </p>
    )
  }
  if (peak === null) {
    return null
  }
  return (
    <p className="run-memory-note">
      Peak memory: {peak} of {ramMb} MB
    </p>
  )
}
