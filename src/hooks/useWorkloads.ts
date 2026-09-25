import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { Workload } from '../types/workload'

export type FetchStatus = 'idle' | 'loading' | 'success' | 'error'

interface UseWorkloadsResult {
  workloads: Workload[]
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** Lists only the authenticated user's own workloads (SE.1 is enforced server-side by this same call). */
export function useWorkloads(): UseWorkloadsResult {
  const [workloads, setWorkloads] = useState<Workload[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)

    apiClient
      .listWorkloads()
      .then((result) => {
        if (cancelled) return
        setWorkloads(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load workloads.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  return { workloads, status, error, refetch }
}
