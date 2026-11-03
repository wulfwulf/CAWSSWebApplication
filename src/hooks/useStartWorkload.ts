import { apiClient } from '../api/client'
import type { Workload } from '../types/workload'
import type { MutationStatus } from './useApiMutation'
import { useApiMutation } from './useApiMutation'

interface UseStartWorkloadResult {
  start: (id: string) => Promise<Workload | null>
  status: MutationStatus
  error: string | null
}

/** US 2.4 — release a created workload for execution according to its plan. */
export function useStartWorkload(): UseStartWorkloadResult {
  const { run, status, error } = useApiMutation((id: string) => apiClient.startWorkload(id), 'Could not start workload.')
  return { start: run, status, error }
}
