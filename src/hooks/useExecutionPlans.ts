import { apiClient } from '../api/client'
import type { ExecutionPlan } from '../types/executionPlan'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseExecutionPlansResult {
  plans: ExecutionPlan[]
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** All of a workload's plans (GET /api/workloads/{id}/execution-plans), oldest first. */
export function useExecutionPlans(workloadId: string | undefined): UseExecutionPlansResult {
  const { data, status, error, refetch } = useApiQuery<ExecutionPlan[]>(
    () => apiClient.listExecutionPlans(workloadId!),
    { initialData: [], fallbackError: 'Could not load execution plan.', key: workloadId, enabled: Boolean(workloadId) },
  )
  return { plans: data, status, error, refetch }
}
