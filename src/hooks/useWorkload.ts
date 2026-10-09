import { useCallback, useEffect, useRef, useState } from 'react'
import { apiClient } from '../api/client'
import { mergePushedWorkload } from '../lib/pushedWorkload'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useWorkloads'
import { useWorkloadUpdates } from './useWorkloadUpdates'

interface UseWorkloadResult {
  workload: Workload | null
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** One workload, kept current by pushed updates for its id. */
export function useWorkload(id: string | undefined): UseWorkloadResult {
  const [workload, setWorkload] = useState<Workload | null>(null)
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)
  // The latest push since the current fetch started; it is newer than the fetch's result.
  const pushedSinceFetch = useRef<Workload | null>(null)

  useEffect(() => {
    if (!id) {
      return
    }
    let cancelled = false
    pushedSinceFetch.current = null
    // A refetch refreshes in place instead of showing "loading" again.
    setStatus((current) => (current === 'success' ? current : 'loading'))
    setError(null)

    apiClient
      .getWorkload(id)
      .then((result) => {
        if (cancelled) return
        setWorkload(pushedSinceFetch.current ? mergePushedWorkload(result, pushedSinceFetch.current) : result)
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

  useWorkloadUpdates({
    onWorkloadUpdated: (pushed) => {
      if (!id || pushed.id !== id) {
        return
      }
      pushedSinceFetch.current = pushed
      setWorkload((current) => mergePushedWorkload(current, pushed))
      setStatus('success')
      setError(null)
    },
    onConnected: refetch,
  })

  return { workload, status, error, refetch }
}
