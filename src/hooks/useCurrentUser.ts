import { ApiError, apiClient } from '../api/client'
import type { UserProfile } from '../types/user'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

export type CurrentUserStatus = FetchStatus | 'pending'

interface UseCurrentUserResult {
  user: UserProfile | null
  status: CurrentUserStatus
  error: string | null
}

/**
 * Loads GET /api/me. A 403 or 404 means the account isn't whitelisted yet and is reported as 'pending'.
 */
export function useCurrentUser(enabled: boolean): UseCurrentUserResult {
  const { data, status, error, failure } = useApiQuery<UserProfile | null>(() => apiClient.getMe(), {
    initialData: null,
    fallbackError: 'Could not load your profile.',
    enabled,
  })
  const pending = failure instanceof ApiError && (failure.status === 403 || failure.status === 404)
  return { user: data, status: pending ? 'pending' : status, error: pending ? null : error }
}
