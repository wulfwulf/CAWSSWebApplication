import { apiClient } from '../api/client'
import type { ExecutionPlan } from '../types/executionPlan'
import type { CreateWorkloadRequest } from '../types/workload'
import type { MutationStatus } from './useApiMutation'
import { useApiMutation } from './useApiMutation'

interface UseEstimateWorkloadResult {
  estimate: (request: CreateWorkloadRequest) => Promise<ExecutionPlan | null>
  status: MutationStatus
  error: string | null
}

/** US 3.1 - the plan a workload would get, without creating it (POST /api/workloads/estimate). */
export function useEstimateWorkload(): UseEstimateWorkloadResult {
  const { run, status, error } = useApiMutation(
    (request: CreateWorkloadRequest) => apiClient.estimateWorkload(request),
    'Could not estimate workload.',
  )
  return { estimate: run, status, error }
}
