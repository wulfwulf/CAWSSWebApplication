import { useCallback, useEffect, useRef, useState } from 'react'
import { apiClient } from '../api/client'
import { FALLBACK_POLL_INTERVAL_MS } from '../api/workloadUpdates'
import { withPushedWorkload } from '../lib/pushedWorkload'
import type { Workload } from '../types/workload'
import { useWorkloadUpdates } from './useWorkloadUpdates'

export type FetchStatus = 'idle' | 'loading' | 'success' | 'error'

interface UseWorkloadsResult {
  workloads: Workload[]
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/**
 * Lists the user's workloads (all workloads for administrators), kept current by pushed updates, or
 * by polling while the updates connection is down.
 */
export function useWorkloads(): UseWorkloadsResult {
  const [workloads, setWorkloads] = useState<Workload[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)
  // Pushes since the current fetch started, by id; they are newer than its result.
  const pushedSinceFetch = useRef(new Map<string, Workload>())

  useEffect(() => {
    let cancelled = false
    pushedSinceFetch.current = new Map()
    // A refetch (e.g. after a reconnect) refreshes the list in place instead of showing "loading" again.
    setStatus((current) => (current === 'success' ? current : 'loading'))
    setError(null)

    apiClient
      .listWorkloads()
      .then((result) => {
        if (cancelled) return
        const pushedWorkloads = [...pushedSinceFetch.current.values()]
        setWorkloads(pushedWorkloads.reduce((list, pushed) => withPushedWorkload(list, pushed), result))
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

  const connected = useWorkloadUpdates({
    onWorkloadUpdated: (pushed) => {
      pushedSinceFetch.current.set(pushed.id, pushed)
      setWorkloads((current) => withPushedWorkload(current, pushed))
    },
    onConnected: refetch,
  })

  useEffect(() => {
    if (connected) {
      return
    }
    const timer = setInterval(refetch, FALLBACK_POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [connected, refetch])

  return { workloads, status, error, refetch }
}
