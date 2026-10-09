import type { Workload } from '../types/workload'

/**
 * The pushed workload, keeping the shown owner email when the push has none: the owner's copy of a
 * push carries no userEmail, an administrator's does.
 */
export function mergePushedWorkload(existing: Workload | null, pushed: Workload): Workload {
  return { ...pushed, userEmail: pushed.userEmail ?? existing?.userEmail }
}

/** Replaces the workload with the pushed one's id, or puts it first (the list is newest first). */
export function withPushedWorkload(workloads: Workload[], pushed: Workload): Workload[] {
  return workloads.some((workload) => workload.id === pushed.id)
    ? workloads.map((workload) => (workload.id === pushed.id ? mergePushedWorkload(workload, pushed) : workload))
    : [pushed, ...workloads]
}
