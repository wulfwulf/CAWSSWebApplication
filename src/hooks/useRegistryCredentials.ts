import { useState } from 'react'
import { apiClient } from '../api/client'
import type { RegistryCredentialDto } from '../types/registry'
import type { MutationStatus } from './useApiMutation'
import { useApiMutation } from './useApiMutation'

interface UseRegistryCredentialsResult {
  credential: RegistryCredentialDto | null
  rotate: () => Promise<RegistryCredentialDto | null>
  status: MutationStatus
  error: string | null
}

/** KA-04 - generate/rotate the caller's own Docker Registry password for ContainerRegistryPage. */
export function useRegistryCredentials(): UseRegistryCredentialsResult {
  const [credential, setCredential] = useState<RegistryCredentialDto | null>(null)
  const { run, status, error } = useApiMutation(async () => {
    const result = await apiClient.rotateRegistryCredentials()
    setCredential(result)
    return result
  }, 'Could not generate registry credentials.')
  return { credential, rotate: run, status, error }
}
