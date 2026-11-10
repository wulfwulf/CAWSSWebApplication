import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useAccessRequests } from '@/hooks/useAccessRequests'
import type { AccessRequestDto } from '@/types/accessRequest'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: {
      listAccessRequests: vi.fn(),
      rejectAccessRequest: vi.fn(),
    },
  }
})

const STRANGER_EMAIL = 'stranger@example.com'
const NOT_FOUND_TITLE = 'Not Found'

const requests: AccessRequestDto[] = [
  { email: STRANGER_EMAIL, requestedAtUtc: '2026-11-03T09:00:00Z', lastRequestedAtUtc: '2026-11-03T10:00:00Z' },
]

/** Renders the hook and waits until the list has loaded. */
async function renderLoadedRequests(initialRequests: AccessRequestDto[]) {
  vi.mocked(apiClient.listAccessRequests).mockResolvedValue(initialRequests)
  const rendered = renderHook(() => useAccessRequests())
  await waitFor(() => expect(rendered.result.current.status).toBe('success'))
  return rendered
}

describe('useAccessRequests', () => {
  it('loads the pending requests when mounted', async () => {
    // Arrange
    vi.mocked(apiClient.listAccessRequests).mockResolvedValue(requests)

    // Act
    const { result } = renderHook(() => useAccessRequests())

    // Assert
    await waitFor(() => expect(result.current.requests).toEqual(requests))
  })

  it('reports the error when the list fails to load', async () => {
    // Arrange
    vi.mocked(apiClient.listAccessRequests).mockRejectedValue(new Error('cannot load'))

    // Act
    const { result } = renderHook(() => useAccessRequests())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('cannot load')
  })

  it('refetches the list and returns true when reject() succeeds', async () => {
    // Arrange
    const { result } = await renderLoadedRequests(requests)
    vi.mocked(apiClient.rejectAccessRequest).mockResolvedValue(undefined)
    vi.mocked(apiClient.listAccessRequests).mockResolvedValue([])
    let rejected = false

    // Act
    await act(async () => {
      rejected = await result.current.reject(STRANGER_EMAIL)
    })

    // Assert
    expect(rejected).toBe(true)
    expect(apiClient.rejectAccessRequest).toHaveBeenCalledWith(STRANGER_EMAIL)
    await waitFor(() => expect(result.current.requests).toEqual([]))
  })

  it('returns false when reject() fails', async () => {
    // Arrange
    const { result } = await renderLoadedRequests(requests)
    vi.mocked(apiClient.rejectAccessRequest).mockRejectedValue(new ApiError(404, { title: NOT_FOUND_TITLE }))
    let rejected = true

    // Act
    await act(async () => {
      rejected = await result.current.reject(STRANGER_EMAIL)
    })

    // Assert
    expect(rejected).toBe(false)
  })

  it('reports the message when reject() fails', async () => {
    // Arrange
    const { result } = await renderLoadedRequests(requests)
    vi.mocked(apiClient.rejectAccessRequest).mockRejectedValue(new ApiError(404, { title: NOT_FOUND_TITLE }))

    // Act
    await act(async () => {
      await result.current.reject(STRANGER_EMAIL)
    })

    // Assert
    expect(result.current.rejectError).toBe(NOT_FOUND_TITLE)
  })

  it('clears rejectingEmail when reject() has finished', async () => {
    // Arrange
    const { result } = await renderLoadedRequests(requests)
    vi.mocked(apiClient.rejectAccessRequest).mockRejectedValue(new ApiError(404, { title: NOT_FOUND_TITLE }))

    // Act
    await act(async () => {
      await result.current.reject(STRANGER_EMAIL)
    })

    // Assert
    expect(result.current.rejectingEmail).toBeNull()
  })
})
