import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { ExecutionPlan } from '../types/executionPlan'
import type { FetchStatus } from './useWorkloads'

interface UseExecutionPlansResult {
  plans: ExecutionPlan[]
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** All of a workload's plans (GET /api/workloads/{id}/execution-plans), oldest first. */
export function useExecutionPlans(workloadId: string | undefined): UseExecutionPlansResult {
  const [plans, setPlans] = useState<ExecutionPlan[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  useEffect(() => {
    if (!workloadId) {
      return
    }
    let cancelled = false
    // Same as useWorkload: a refetch refreshes in place rather than flashing "loading".
    setStatus((current) => (current === 'success' ? current : 'loading'))
    setError(null)

    apiClient
      .listExecutionPlans(workloadId)
      .then((result) => {
        if (cancelled) return
        setPlans(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load execution plan.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [workloadId, refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  return { plans, status, error, refetch }
}
