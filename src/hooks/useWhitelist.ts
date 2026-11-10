import { useState } from 'react'
import { apiClient } from '../api/client'
import type { WhitelistedEmailDto } from '../types/whitelist'
import type { MutationStatus } from './useApiMutation'
import { useApiMutation } from './useApiMutation'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseWhitelistResult {
  emails: WhitelistedEmailDto[]
  status: FetchStatus
  error: string | null
  addEmail: (email: string) => Promise<boolean>
  addStatus: MutationStatus
  addError: string | null
  removeEmail: (email: string) => Promise<boolean>
  /** The email currently being removed, if any - lets the UI show a per-row loading state. */
  removingEmail: string | null
  removeError: string | null
  refetch: () => void
}

/** US 1.1/1.3 - admin whitelist management for UserRegisterPage. */
export function useWhitelist(): UseWhitelistResult {
  const { data, status, error, refetch } = useApiQuery<WhitelistedEmailDto[]>(
    () => apiClient.listWhitelistedEmails(),
    { initialData: [], fallbackError: 'Could not load whitelisted emails.' },
  )
  const add = useApiMutation(async (email: string) => {
    await apiClient.addWhitelistedEmail(email)
    refetch()
    return true
  }, 'Could not whitelist email.')
  const remove = useApiMutation(async (email: string) => {
    await apiClient.removeWhitelistedEmail(email)
    refetch()
    return true
  }, 'Could not remove email.')
  const [removingEmail, setRemovingEmail] = useState<string | null>(null)

  async function removeEmail(email: string): Promise<boolean> {
    setRemovingEmail(email)
    const removed = await remove.run(email)
    setRemovingEmail(null)
    return removed ?? false
  }

  return {
    emails: data,
    status,
    error,
    addEmail: async (email) => (await add.run(email)) ?? false,
    addStatus: add.status,
    addError: add.error,
    removeEmail,
    removingEmail,
    removeError: remove.error,
    refetch,
  }
}
