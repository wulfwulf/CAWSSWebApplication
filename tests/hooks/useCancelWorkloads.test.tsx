import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useCancelWorkloads } from '@/hooks/useCancelWorkloads'
import type { Workload } from '@/types/workload'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { cancelWorkload: vi.fn() },
  }
})

describe('useCancelWorkloads', () => {
  it('cancels every given workload and returns to idle when all cancels succeed', async () => {
    // Arrange
    vi.mocked(apiClient.cancelWorkload).mockResolvedValue({ id: 'x' } as unknown as Workload)
    const { result } = renderHook(() => useCancelWorkloads())

    // Act
    await act(async () => {
      await result.current.cancel(['w1', 'w2'])
    })

    // Assert
    expect(apiClient.cancelWorkload).toHaveBeenCalledWith('w1')
    expect(apiClient.cancelWorkload).toHaveBeenCalledWith('w2')
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
  })

  it('still cancels the rest when one fails, and reports how many failed', async () => {
    // Arrange
    const conflict = new ApiError(409, { detail: "Workload is in status 'completed' and cannot be cancelled." })
    vi.mocked(apiClient.cancelWorkload).mockImplementation((id: string) =>
      id === 'w1' ? Promise.reject(conflict) : Promise.resolve({ id } as unknown as Workload),
    )
    const { result } = renderHook(() => useCancelWorkloads())

    // Act
    await act(async () => {
      await result.current.cancel(['w1', 'w2'])
    })

    // Assert
    expect(apiClient.cancelWorkload).toHaveBeenCalledWith('w2')
    expect(result.current.status).toBe('error')
    expect(result.current.error).toBe(
      "Could not cancel 1 of 2 workloads: Workload is in status 'completed' and cannot be cancelled.",
    )
  })
})
