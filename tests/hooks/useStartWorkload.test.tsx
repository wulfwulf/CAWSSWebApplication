import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useStartWorkload } from '@/hooks/useStartWorkload'
import type { Workload } from '@/types/workload'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { startWorkload: vi.fn() },
  }
})

const workload = { id: 'w1' } as unknown as Workload

describe('useStartWorkload (US 2.4)', () => {
  it('is idle when nothing has been started', () => {
    // Arrange
    vi.mocked(apiClient.startWorkload).mockResolvedValue(workload)

    // Act
    const { result } = renderHook(() => useStartWorkload())

    // Assert
    expect(result.current.status).toBe('idle')
  })

  it('returns the started workload and goes back to idle when the start succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.startWorkload).mockResolvedValue(workload)
    const { result } = renderHook(() => useStartWorkload())
    let returned: Workload | null = null

    // Act
    await act(async () => {
      returned = await result.current.start('w1')
    })

    // Assert
    expect(returned).toEqual(workload)
    expect(result.current.status).toBe('idle')
  })

  it('reports the problem title and returns null when the start fails with an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.startWorkload).mockRejectedValue(new ApiError(409, { title: 'Already started' }))
    const { result } = renderHook(() => useStartWorkload())
    let returned: Workload | null = workload

    // Act
    await act(async () => {
      returned = await result.current.start('w1')
    })

    // Assert
    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('Already started')
  })

  it('falls back to a generic message when the start fails with something other than an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.startWorkload).mockRejectedValue(new Error('network down'))
    const { result } = renderHook(() => useStartWorkload())

    // Act
    await act(async () => {
      await result.current.start('w1')
    })

    // Assert
    expect(result.current.error).toBe('Could not start workload.')
  })
})
