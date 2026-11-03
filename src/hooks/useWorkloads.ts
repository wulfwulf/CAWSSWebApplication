import { useEffect, useRef } from 'react'
import { apiClient } from '../api/client'
import { FALLBACK_POLL_INTERVAL_MS } from '../api/workloadUpdates'
import { withPushedWorkload } from '../lib/pushedWorkload'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'
import { useWorkloadUpdates } from './useWorkloadUpdates'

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
  // Pushes since the current fetch started, by id; they are newer than its result.
  const pushedSinceFetch = useRef(new Map<string, Workload>())
  const { data, status, error, refetch, setData } = useApiQuery(
    () => {
      pushedSinceFetch.current = new Map()
      return apiClient
        .listWorkloads()
        .then((result) => [...pushedSinceFetch.current.values()].reduce(withPushedWorkload, result))
    },
    { initialData: [], fallbackError: 'Could not load workloads.' },
  )

  const connected = useWorkloadUpdates({
    onWorkloadUpdated: (pushed) => {
      pushedSinceFetch.current.set(pushed.id, pushed)
      setData((current) => withPushedWorkload(current, pushed))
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

  return { workloads: data, status, error, refetch }
}
