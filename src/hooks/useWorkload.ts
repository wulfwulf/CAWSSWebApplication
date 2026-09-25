import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useWorkloads'

interface UseWorkloadResult {
  workload: Workload | null
  status: FetchStatus
  error: string | null
  refetch: () => void
}

export function useWorkload(id: string | undefined): UseWorkloadResult {
  const [workload, setWorkload] = useState<Workload | null>(null)
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  useEffect(() => {
    if (!id) {
      return
    }
    let cancelled = false
    // A refetch of an already-loaded workload refreshes it in place instead of flashing back to
    // "loading" (WorkloadDetailPanel refetches periodically while a workload is active).
    setStatus((current) => (current === 'success' ? current : 'loading'))
    setError(null)

    apiClient
      .getWorkload(id)
      .then((result) => {
        if (cancelled) return
        setWorkload(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load workload.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [id, refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  return { workload, status, error, refetch }
}
