import { useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { WorkloadLimits } from '../types/workload'
import type { FetchStatus } from './useWorkloads'

interface UseWorkloadLimitsResult {
  /** Null until fetched, and if the fetch fails. */
  limits: WorkloadLimits | null
  status: FetchStatus
  error: string | null
}

/** Backlog #26: the vCPU and RAM a workload may ask for (GET /api/workloads/limits). */
export function useWorkloadLimits(): UseWorkloadLimitsResult {
  const [limits, setLimits] = useState<WorkloadLimits | null>(null)
  const [status, setStatus] = useState<FetchStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    apiClient
      .getWorkloadLimits()
      .then((result) => {
        if (cancelled) return
        setLimits(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load the resource limits.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { limits, status, error }
}
