import { useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { RegistryCredentialDto } from '../types/registry'

type RotateStatus = 'idle' | 'rotating' | 'error'

interface UseRegistryCredentialsResult {
  credential: RegistryCredentialDto | null
  rotate: () => Promise<RegistryCredentialDto | null>
  status: RotateStatus
  error: string | null
}

/** KA-04 - generate/rotate the caller's own Docker Registry password for ContainerRegistryPage. */
export function useRegistryCredentials(): UseRegistryCredentialsResult {
  const [credential, setCredential] = useState<RegistryCredentialDto | null>(null)
  const [status, setStatus] = useState<RotateStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function rotate(): Promise<RegistryCredentialDto | null> {
    setStatus('rotating')
    setError(null)
    try {
      const result = await apiClient.rotateRegistryCredentials()
      setCredential(result)
      setStatus('idle')
      return result
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? (err.problem?.detail ?? err.problem?.title ?? err.message)
          : 'Could not generate registry credentials.'
      setError(message)
      setStatus('error')
      return null
    }
  }

  return { credential, rotate, status, error }
}
