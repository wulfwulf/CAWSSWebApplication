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
 * Loads GET /api/me. A 403 or 404 means the account isn't whitelisted yet and is reported as 'pending'.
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
