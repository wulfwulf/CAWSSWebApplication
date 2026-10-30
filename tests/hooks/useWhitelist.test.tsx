import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useWhitelist } from '@/hooks/useWhitelist'
import type { WhitelistedEmailDto } from '@/types/whitelist'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: {
      listWhitelistedEmails: vi.fn(),
      addWhitelistedEmail: vi.fn(),
      removeWhitelistedEmail: vi.fn(),
    },
  }
})

const emails: WhitelistedEmailDto[] = [
  { email: 'a@example.com', addedByAdminUserId: 'admin', createdAt: '2026-09-10T10:00:00Z' },
]

/** Renders the hook and waits until the list has loaded. */
async function renderLoadedWhitelist(initialEmails: WhitelistedEmailDto[]) {
  vi.mocked(apiClient.listWhitelistedEmails).mockResolvedValue(initialEmails)
  const rendered = renderHook(() => useWhitelist())
  await waitFor(() => expect(rendered.result.current.status).toBe('success'))
  return rendered
}

describe('useWhitelist (US 1.1/1.3)', () => {
  it('is loading when the list has not arrived yet', () => {
    // Arrange
    vi.mocked(apiClient.listWhitelistedEmails).mockResolvedValue(emails)

    // Act
    const { result } = renderHook(() => useWhitelist())

    // Assert
    expect(result.current.status).toBe('loading')
  })

  it('loads the whitelist when mounted', async () => {
    // Arrange
    vi.mocked(apiClient.listWhitelistedEmails).mockResolvedValue(emails)

    // Act
    const { result } = renderHook(() => useWhitelist())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.emails).toEqual(emails)
  })

  it('reports the error when the list fails to load', async () => {
    // Arrange
    vi.mocked(apiClient.listWhitelistedEmails).mockRejectedValue(new Error('cannot load'))

    // Act
    const { result } = renderHook(() => useWhitelist())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('cannot load')
  })

  it('refetches the list and returns true when addEmail() succeeds', async () => {
    // Arrange
    const { result } = await renderLoadedWhitelist([])
    vi.mocked(apiClient.addWhitelistedEmail).mockResolvedValue(undefined)
    vi.mocked(apiClient.listWhitelistedEmails).mockResolvedValue(emails)
    let added = false

    // Act
    await act(async () => {
      added = await result.current.addEmail('a@example.com')
    })

    // Assert
    expect(added).toBe(true)
    expect(apiClient.addWhitelistedEmail).toHaveBeenCalledWith('a@example.com')
    await waitFor(() => expect(result.current.emails).toEqual(emails))
  })

  it('reports the message and returns false when addEmail() fails with an ApiError', async () => {
    // Arrange
    const { result } = await renderLoadedWhitelist([])
    vi.mocked(apiClient.addWhitelistedEmail).mockRejectedValue(new ApiError(409, { title: 'already whitelisted' }))
    let added = true

    // Act
    await act(async () => {
      added = await result.current.addEmail('dup@example.com')
    })

    // Assert
    expect(added).toBe(false)
    expect(result.current.addStatus).toBe('error')
    expect(result.current.addError).toBe('already whitelisted')
  })

  it('refetches and clears removingEmail when removeEmail() succeeds', async () => {
    // Arrange
    const { result } = await renderLoadedWhitelist(emails)
    vi.mocked(apiClient.removeWhitelistedEmail).mockResolvedValue(undefined)
    vi.mocked(apiClient.listWhitelistedEmails).mockResolvedValue([])
    let removed = false

    // Act
    await act(async () => {
      removed = await result.current.removeEmail('a@example.com')
    })

    // Assert
    expect(removed).toBe(true)
    expect(apiClient.removeWhitelistedEmail).toHaveBeenCalledWith('a@example.com')
    expect(result.current.removingEmail).toBeNull()
  })

  it('reports a generic message and returns false when removeEmail() fails with something other than an ApiError', async () => {
    // Arrange
    const { result } = await renderLoadedWhitelist(emails)
    vi.mocked(apiClient.removeWhitelistedEmail).mockRejectedValue(new Error('cannot remove'))
    let removed = true

    // Act
    await act(async () => {
      removed = await result.current.removeEmail('a@example.com')
    })

    // Assert
    expect(removed).toBe(false)
    expect(result.current.removeError).toBe('Could not remove email.')
    expect(result.current.removingEmail).toBeNull()
  })
})
