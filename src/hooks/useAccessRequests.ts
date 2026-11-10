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
  reject: (email: string) => Promise<boolean>
  /** The email currently being rejected, if any - lets the UI show a per-row loading state. */
  rejectingEmail: string | null
  rejectError: string | null
  refetch: () => void
}

/** US 1.1 - users waiting to be whitelisted, for UserRegisterPage. */
export function useAccessRequests(): UseAccessRequestsResult {
  const { data, status, error, refetch } = useApiQuery<AccessRequestDto[]>(
    () => apiClient.listAccessRequests(),
    { initialData: [], fallbackError: 'Could not load pending requests.' },
  )
  const rejectMutation = useApiMutation(async (email: string) => {
    await apiClient.rejectAccessRequest(email)
    refetch()
    return true
  }, 'Could not reject request.')
  const [rejectingEmail, setRejectingEmail] = useState<string | null>(null)

  async function reject(email: string): Promise<boolean> {
    setRejectingEmail(email)
    const rejected = await rejectMutation.run(email)
    setRejectingEmail(null)
    return rejected ?? false
  }

  return {
    requests: data,
    status,
    error,
    reject,
    rejectingEmail,
    rejectError: rejectMutation.error,
    refetch,
  }
}
