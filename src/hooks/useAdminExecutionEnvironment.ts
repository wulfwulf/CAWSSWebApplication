import { apiClient } from '../api/client'
import type { AdminExecutionEnvironmentStatus } from '../types/admin'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseAdminExecutionEnvironmentResult {
  environment: AdminExecutionEnvironmentStatus | null
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/**
 * US 2.5: Execution Environment status for the admin panel. Only fetches when `enabled` (admin).
 */
export function useAdminExecutionEnvironment(enabled: boolean): UseAdminExecutionEnvironmentResult {
  const { data, status, error, refetch } = useApiQuery<AdminExecutionEnvironmentStatus | null>(
    () => apiClient.getAdminExecutionEnvironment(),
    { initialData: null, fallbackError: 'Could not load execution environment status.', enabled },
  )
  return { environment: data, status, error, refetch }
}
