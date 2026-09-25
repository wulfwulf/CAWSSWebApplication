import { useState } from 'react'
import { ApiError, apiClient } from '../api/client'

type CancelStatus = 'idle' | 'cancelling' | 'error'

interface UseCancelWorkloadsResult {
  /** Cancels every given workload; resolves once all requests have settled. */
  cancel: (ids: string[]) => Promise<void>
  status: CancelStatus
  error: string | null
}

/** Bulk cancel for the Monitor page's "Cancel selected" button. Each workload is cancelled
 * independently, so one failure (e.g. it finished in the meantime - 409) doesn't block the rest. */
export function useCancelWorkloads(): UseCancelWorkloadsResult {
  const [status, setStatus] = useState<CancelStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function cancel(ids: string[]): Promise<void> {
    setStatus('cancelling')
    setError(null)

    const results = await Promise.allSettled(ids.map((id) => apiClient.cancelWorkload(id)))
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')

    if (failures.length === 0) {
      setStatus('idle')
      return
    }

    const first = failures[0].reason
    const detail =
      first instanceof ApiError ? (first.problem?.detail ?? first.problem?.title ?? first.message) : null
    setError(
      `Could not cancel ${failures.length} of ${ids.length} workload${ids.length === 1 ? '' : 's'}` +
        (detail ? `: ${detail}` : '.'),
    )
    setStatus('error')
  }

  return { cancel, status, error }
}
