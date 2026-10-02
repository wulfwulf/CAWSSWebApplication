import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useWorkload } from '@/hooks/useWorkload'
import type { Workload } from '@/types/workload'

vi.mock('@/api/client', () => ({
  apiClient: { getWorkload: vi.fn() },
}))

const workload = { id: 'w1', name: 'Train model' } as unknown as Workload

describe('useWorkload', () => {
  it('stays idle and does not call the API when id is undefined', () => {
    // Arrange
    const id = undefined

    // Act
    const { result } = renderHook(() => useWorkload(id))

    // Assert
    expect(result.current.status).toBe('idle')
    expect(apiClient.getWorkload).not.toHaveBeenCalled()
  })

  it('resolves to success with the workload for a given id', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockResolvedValue(workload)

    // Act
    const { result } = renderHook(() => useWorkload('w1'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.workload).toEqual(workload)
    expect(apiClient.getWorkload).toHaveBeenCalledWith('w1')
  })

  it('surfaces an error state when the fetch fails', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockRejectedValue(new Error('not found'))

    // Act
    const { result } = renderHook(() => useWorkload('missing'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('not found')
  })

  it('refetch() triggers another API call', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockResolvedValue(workload)
    const { result } = renderHook(() => useWorkload('w1'))
    await waitFor(() => expect(result.current.status).toBe('success'))
    vi.mocked(apiClient.getWorkload).mockClear()

    // Act
    result.current.refetch()

    // Assert
    await waitFor(() => expect(apiClient.getWorkload).toHaveBeenCalledTimes(1))
  })
})
