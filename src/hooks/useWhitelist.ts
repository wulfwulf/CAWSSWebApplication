import { useCallback, useEffect, useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { WhitelistedEmailDto } from '../types/whitelist'
import type { FetchStatus } from './useWorkloads'

type MutationStatus = 'idle' | 'submitting' | 'error'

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
  const [emails, setEmails] = useState<WhitelistedEmailDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  const [addStatus, setAddStatus] = useState<MutationStatus>('idle')
  const [addError, setAddError] = useState<string | null>(null)

  const [removingEmail, setRemovingEmail] = useState<string | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)

    apiClient
      .listWhitelistedEmails()
      .then((result) => {
        if (cancelled) return
        setEmails(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load whitelisted emails.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  async function addEmail(email: string): Promise<boolean> {
    setAddStatus('submitting')
    setAddError(null)
    try {
      await apiClient.addWhitelistedEmail(email)
      setAddStatus('idle')
      refetch()
      return true
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? (err.problem?.detail ?? err.problem?.title ?? err.message)
          : 'Could not whitelist email.'
      setAddError(message)
      setAddStatus('error')
      return false
    }
  }

  async function removeEmail(email: string): Promise<boolean> {
    setRemovingEmail(email)
    setRemoveError(null)
    try {
      await apiClient.removeWhitelistedEmail(email)
      setRemovingEmail(null)
      refetch()
      return true
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? (err.problem?.detail ?? err.problem?.title ?? err.message)
          : 'Could not remove email.'
      setRemoveError(message)
      setRemovingEmail(null)
      return false
    }
  }

  return {
    emails,
    status,
    error,
    addEmail,
    addStatus,
    addError,
    removeEmail,
    removingEmail,
    removeError,
    refetch,
  }
}
