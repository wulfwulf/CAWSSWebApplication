import { useEffect, useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { UserProfile } from '../types/user'

export type CurrentUserStatus = 'idle' | 'loading' | 'success' | 'pending' | 'error'

interface UseCurrentUserResult {
  user: UserProfile | null
  status: CurrentUserStatus
  error: string | null
}

/**
 * GET /api/me no longer auto-creates a user (contracts.md, revised 15/09/2026) - it denies access
 * when the authenticated Google account isn't whitelisted yet. contracts.md is internally
 * inconsistent about the status code for this case (endpoint table says 404, the Login/whitelist-
 * flow narrative says 403) - both are treated as the same 'pending' state here rather than picking
 * one, and the discrepancy is flagged separately to the architects.
 */
export function useCurrentUser(enabled: boolean): UseCurrentUserResult {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [status, setStatus] = useState<CurrentUserStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) {
      setUser(null)
      setStatus('idle')
      setError(null)
      return
    }

    let cancelled = false
    setStatus('loading')
    setError(null)

    apiClient
      .getMe()
      .then((result) => {
        if (cancelled) return
        setUser(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
          setStatus('pending')
          return
        }
        setError(err instanceof Error ? err.message : 'Could not load your profile.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [enabled])

  return { user, status, error }
}
