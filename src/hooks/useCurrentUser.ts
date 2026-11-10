import { ApiError, apiClient } from '../api/client'
import type { UserProfile } from '../types/user'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

export type CurrentUserStatus = FetchStatus | 'pending'

interface UseCurrentUserResult {
  user: UserProfile | null
  status: CurrentUserStatus
  error: string | null
  /** The 403's problem title, which says why the account has no access, or null without one. */
  deniedTitle: string | null
}

/**
 * Loads GET /api/me. A 403 or 404 means the account has no access and is reported as 'pending'.
 */
export function useCurrentUser(enabled: boolean): UseCurrentUserResult {
  const { data, status, error, failure } = useApiQuery<UserProfile | null>(() => apiClient.getMe(), {
    initialData: null,
    fallbackError: 'Could not load your profile.',
    enabled,
  })
  const pending = failure instanceof ApiError && (failure.status === 403 || failure.status === 404)
  const deniedTitle = failure instanceof ApiError && failure.status === 403 ? (failure.problem?.title ?? null) : null
  return { user: data, status: pending ? 'pending' : status, error: pending ? null : error, deniedTitle }
}
