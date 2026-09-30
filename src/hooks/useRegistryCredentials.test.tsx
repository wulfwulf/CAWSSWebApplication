import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '../api/client'
import { useRegistryCredentials } from './useRegistryCredentials'
import type { RegistryCredentialDto } from '../types/registry'

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client')
  return {
    ...actual,
    apiClient: { rotateRegistryCredentials: vi.fn() },
  }
})

const credential: RegistryCredentialDto = {
  registryUrl: 'registry.internal.example',
  username: 'user@example.com',
  password: 'sup3r-secret',
}

describe('useRegistryCredentials (KA-04)', () => {
  it('starts idle with no credential, and returns/stores it on success', async () => {
    vi.mocked(apiClient.rotateRegistryCredentials).mockResolvedValue(credential)

    const { result } = renderHook(() => useRegistryCredentials())
    expect(result.current.status).toBe('idle')
    expect(result.current.credential).toBeNull()

    let returned: RegistryCredentialDto | null = null
    await act(async () => {
      returned = await result.current.rotate()
    })

    expect(returned).toEqual(credential)
    expect(result.current.credential).toEqual(credential)
    expect(result.current.status).toBe('idle')
  })

  it('surfaces the ApiError problem title on failure and returns null', async () => {
    vi.mocked(apiClient.rotateRegistryCredentials).mockRejectedValue(
      new ApiError(401, { title: 'Unauthorized' }),
    )

    const { result } = renderHook(() => useRegistryCredentials())

    let returned: RegistryCredentialDto | null = credential
    await act(async () => {
      returned = await result.current.rotate()
    })

    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('Unauthorized')
    expect(result.current.credential).toBeNull()
  })

  it('falls back to a generic message for a non-ApiError failure', async () => {
    vi.mocked(apiClient.rotateRegistryCredentials).mockRejectedValue(new Error('network down'))

    const { result } = renderHook(() => useRegistryCredentials())

    await act(async () => {
      await result.current.rotate()
    })

    expect(result.current.error).toBe('Could not generate registry credentials.')
  })
})
