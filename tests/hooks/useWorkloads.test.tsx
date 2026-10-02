import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useWorkloads } from '@/hooks/useWorkloads'
import type { Workload } from '@/types/workload'

vi.mock('@/api/client', () => ({
  apiClient: {
    listWorkloads: vi.fn(),
  },
}))

const sampleWorkload: Workload = {
  id: 'w1',
  name: 'Render clip',
  dockerImage: 'img',
  workloadType: 'video-rendering',
  vCpu: 1,
  ramMb: 512,
  deadlineUtc: '2026-09-20T12:00:00Z',
  statusCode: 'created',
  statusText: 'Just created',
  createdAt: '2026-09-15T10:00:00Z',
}

describe('useWorkloads (SE.1 - only the callers own workloads, as returned by GET /api/workloads)', () => {
  it('starts in the loading state', () => {
    // Arrange
    vi.mocked(apiClient.listWorkloads).mockResolvedValue([sampleWorkload])

    // Act
    const { result } = renderHook(() => useWorkloads())

    // Assert
    expect(result.current.status).toBe('loading')
  })

  it('resolves with the workloads returned by the API', async () => {
    // Arrange
    vi.mocked(apiClient.listWorkloads).mockResolvedValue([sampleWorkload])

    // Act
    const { result } = renderHook(() => useWorkloads())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.workloads).toEqual([sampleWorkload])
  })

  it('surfaces an error state when the API call fails', async () => {
    // Arrange
    vi.mocked(apiClient.listWorkloads).mockRejectedValue(new Error('network down'))

    // Act
    const { result } = renderHook(() => useWorkloads())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('network down')
    expect(result.current.workloads).toEqual([])
  })
})
