import { useRef } from 'react'
import { apiClient } from '../api/client'
import { mergePushedWorkload } from '../lib/pushedWorkload'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'
import { useWorkloadUpdates } from './useWorkloadUpdates'

interface UseWorkloadResult {
  workload: Workload | null
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** One workload, kept current by pushed updates for its id. */
export function useWorkload(id: string | undefined): UseWorkloadResult {
  // The latest push since the current fetch started; it is newer than the fetch's result.
  const pushedSinceFetch = useRef<Workload | null>(null)
  const { data, status, error, refetch, setData } = useApiQuery<Workload | null>(
    () => {
      pushedSinceFetch.current = null
      return apiClient
        .getWorkload(id!)
        .then((result) => (pushedSinceFetch.current ? mergePushedWorkload(result, pushedSinceFetch.current) : result))
    },
    { initialData: null, fallbackError: 'Could not load workload.', key: id, enabled: Boolean(id) },
  )

  useWorkloadUpdates({
    onWorkloadUpdated: (pushed) => {
      if (!id || pushed.id !== id) {
        return
      }
      pushedSinceFetch.current = pushed
      setData((current) => mergePushedWorkload(current, pushed))
    },
    onConnected: refetch,
  })

  return { workload: data, status, error, refetch }
}
