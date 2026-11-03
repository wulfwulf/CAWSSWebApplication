import { useState } from 'react'
import { apiClient } from '../api/client'
import type { AccessRequestDto } from '../types/accessRequest'
import { useApiMutation } from './useApiMutation'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseAccessRequestsResult {
  requests: AccessRequestDto[]
  status: FetchStatus
  error: string | null
  dismiss: (email: string) => Promise<boolean>
  /** The email currently being dismissed, if any - lets the UI show a per-row loading state. */
  dismissingEmail: string | null
  dismissError: string | null
  refetch: () => void
}

/** US 1.1 - users waiting to be whitelisted, for UserRegisterPage. */
export function useAccessRequests(): UseAccessRequestsResult {
  const { data, status, error, refetch } = useApiQuery<AccessRequestDto[]>(
    () => apiClient.listAccessRequests(),
    { initialData: [], fallbackError: 'Could not load pending requests.' },
  )
  const dismissMutation = useApiMutation(async (email: string) => {
    await apiClient.dismissAccessRequest(email)
    refetch()
    return true
  }, 'Could not dismiss request.')
  const [dismissingEmail, setDismissingEmail] = useState<string | null>(null)

  async function dismiss(email: string): Promise<boolean> {
    setDismissingEmail(email)
    const dismissed = await dismissMutation.run(email)
    setDismissingEmail(null)
    return dismissed ?? false
  }

  return {
    requests: data,
    status,
    error,
    dismiss,
    dismissingEmail,
    dismissError: dismissMutation.error,
    refetch,
  }
}
