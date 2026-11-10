import { apiClient } from '../api/client'
import type { WorkloadLimits } from '../types/workload'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseWorkloadLimitsResult {
  /** Null until fetched, and if the fetch fails. */
  limits: WorkloadLimits | null
  status: FetchStatus
  error: string | null
}

/** Backlog #26: the vCPU and RAM a workload may ask for (GET /api/workloads/limits). */
export function useWorkloadLimits(): UseWorkloadLimitsResult {
  const { data, status, error } = useApiQuery<WorkloadLimits | null>(() => apiClient.getWorkloadLimits(), {
    initialData: null,
    fallbackError: 'Could not load the resource limits.',
  })
  return { limits: data, status, error }
}
