import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useRegistryCredentials } from '@/hooks/useRegistryCredentials'
import type { RegistryCredentialDto } from '@/types/registry'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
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
  it('is idle with no credential when nothing has been requested', () => {
    // Arrange
    vi.mocked(apiClient.rotateRegistryCredentials).mockResolvedValue(credential)

    // Act
    const { result } = renderHook(() => useRegistryCredentials())

    // Assert
    expect(result.current.status).toBe('idle')
    expect(result.current.credential).toBeNull()
  })

  it('returns and stores the credential when the rotation succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.rotateRegistryCredentials).mockResolvedValue(credential)
    const { result } = renderHook(() => useRegistryCredentials())
    let returned: RegistryCredentialDto | null = null

    // Act
    await act(async () => {
      returned = await result.current.rotate()
    })

    // Assert
    expect(returned).toEqual(credential)
    expect(result.current.credential).toEqual(credential)
    expect(result.current.status).toBe('idle')
  })

  it('reports the problem title and returns null when the rotation fails with an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.rotateRegistryCredentials).mockRejectedValue(new ApiError(401, { title: 'Unauthorized' }))
    const { result } = renderHook(() => useRegistryCredentials())
    let returned: RegistryCredentialDto | null = credential

    // Act
    await act(async () => {
      returned = await result.current.rotate()
    })

    // Assert
    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('Unauthorized')
    expect(result.current.credential).toBeNull()
  })

  it('falls back to a generic message when the rotation fails with something other than an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.rotateRegistryCredentials).mockRejectedValue(new Error('network down'))
    const { result } = renderHook(() => useRegistryCredentials())

    // Act
    await act(async () => {
      await result.current.rotate()
    })

    // Assert
    expect(result.current.error).toBe('Could not generate registry credentials.')
  })
})
