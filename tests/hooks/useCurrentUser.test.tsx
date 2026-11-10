import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import type { UserProfile } from '@/types/user'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { getMe: vi.fn() },
  }
})

const profile: UserProfile = {
  id: 'u1',
  email: 'user@example.com',
  role: 'user',
  createdAt: '2026-09-15T10:00:00Z',
}

describe('useCurrentUser (GET /api/me does not auto-create a user - contracts.md)', () => {
  it('stays idle and does not call the API when disabled', () => {
    // Arrange
    const enabled = false

    // Act
    const { result } = renderHook(() => useCurrentUser(enabled))

    // Assert
    expect(result.current.status).toBe('idle')
    expect(apiClient.getMe).not.toHaveBeenCalled()
  })

  it('resolves to success with the profile when the response is normal', async () => {
    // Arrange
    vi.mocked(apiClient.getMe).mockResolvedValue(profile)

    // Act
    const { result } = renderHook(() => useCurrentUser(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.user).toEqual(profile)
  })

  /** contracts.md is inconsistent between 403 and 404 for a not-whitelisted account, so both count. */
  it.each([
    { status: 403, body: { title: 'email not whitelisted' } },
    { status: 404, body: null },
  ])('resolves to the "pending" state, not an error, when the response is a $status', async ({ status, body }) => {
    // Arrange
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(status, body))

    // Act
    const { result } = renderHook(() => useCurrentUser(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('pending'))
    expect(result.current.error).toBeNull()
  })

  it('exposes the problem title as deniedTitle when the response is a 403 with a title', async () => {
    // Arrange
    const deniedTitle = 'Access revoked'
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(403, { title: deniedTitle }))

    // Act
    const { result } = renderHook(() => useCurrentUser(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('pending'))
    expect(result.current.deniedTitle).toBe(deniedTitle)
  })

  it.each([
    { name: 'a 404', status: 404, body: { title: 'Not Found' } },
    { name: 'a 403 without a title', status: 403, body: {} },
    { name: 'a 403 without a body', status: 403, body: null },
  ])('leaves deniedTitle null when the response is $name', async ({ status, body }) => {
    // Arrange
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(status, body))

    // Act
    const { result } = renderHook(() => useCurrentUser(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('pending'))
    expect(result.current.deniedTitle).toBeNull()
  })

  it('reports a generic error state when the request fails otherwise', async () => {
    // Arrange
    vi.mocked(apiClient.getMe).mockRejectedValue(new Error('network down'))

    // Act
    const { result } = renderHook(() => useCurrentUser(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('network down')
  })
})
