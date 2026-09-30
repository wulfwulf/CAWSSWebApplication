import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '../api/client'
import { useCurrentUser } from './useCurrentUser'
import type { UserProfile } from '../types/user'

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client')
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

describe('useCurrentUser (GET /api/me no longer auto-creates a user - contracts.md, revised 15/09/2026)', () => {
  it('stays idle and does not call the API when disabled', () => {
    const { result } = renderHook(() => useCurrentUser(false))
    expect(result.current.status).toBe('idle')
    expect(apiClient.getMe).not.toHaveBeenCalled()
  })

  it('resolves to success with the profile on a normal response', async () => {
    vi.mocked(apiClient.getMe).mockResolvedValue(profile)

    const { result } = renderHook(() => useCurrentUser(true))

    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.user).toEqual(profile)
  })

  it('treats a 403 (not whitelisted) as the "pending" state, not a generic error', async () => {
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(403, { title: 'email not whitelisted' }))

    const { result } = renderHook(() => useCurrentUser(true))

    await waitFor(() => expect(result.current.status).toBe('pending'))
    expect(result.current.error).toBeNull()
  })

  it('also treats a 404 as "pending" (contracts.md is inconsistent between 403 and 404 for this case)', async () => {
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(404, null))

    const { result } = renderHook(() => useCurrentUser(true))

    await waitFor(() => expect(result.current.status).toBe('pending'))
  })

  it('surfaces any other failure as a generic error state', async () => {
    vi.mocked(apiClient.getMe).mockRejectedValue(new Error('network down'))

    const { result } = renderHook(() => useCurrentUser(true))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('network down')
  })
})
