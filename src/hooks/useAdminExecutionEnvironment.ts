import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { AdminExecutionEnvironmentStatus } from '../types/admin'
import type { FetchStatus } from './useWorkloads'

interface UseAdminExecutionEnvironmentResult {
  environment: AdminExecutionEnvironmentStatus | null
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/**
 * US 5.1 - cross-user Execution Environment status for MonitorPage's admin-only panel.
 * `enabled` mirrors useCurrentUser's pattern: a non-admin viewer must never call this admin-only
 * endpoint just because MonitorPage mounted, so the fetch only fires once isAdmin is known true.
 */
export function useAdminExecutionEnvironment(enabled: boolean): UseAdminExecutionEnvironmentResult {
  const [environment, setEnvironment] = useState<AdminExecutionEnvironmentStatus | null>(null)
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setEnvironment(null)
      setStatus('idle')
      setError(null)
      return
    }

    let cancelled = false
    setStatus('loading')
    setError(null)

    apiClient
      .getAdminExecutionEnvironment()
      .then((result) => {
        if (cancelled) return
        setEnvironment(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load execution environment status.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [enabled, refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  return { environment, status, error, refetch }
}
