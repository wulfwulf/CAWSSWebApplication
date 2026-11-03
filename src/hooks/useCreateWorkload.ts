import { apiClient } from '../api/client'
import type { CreateWorkloadResponse } from '../types/api'
import type { CreateWorkloadRequest } from '../types/workload'
import type { MutationStatus } from './useApiMutation'
import { useApiMutation } from './useApiMutation'

interface UseCreateWorkloadResult {
  submit: (request: CreateWorkloadRequest) => Promise<CreateWorkloadResponse | null>
  status: MutationStatus
  error: string | null
}

export function useCreateWorkload(): UseCreateWorkloadResult {
  const { run, status, error } = useApiMutation(
    (request: CreateWorkloadRequest) => apiClient.createWorkload(request),
    'Could not create workload.',
  )
  return { submit: run, status, error }
}
