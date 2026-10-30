import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useCreateWorkload } from '@/hooks/useCreateWorkload'
import type { CreateWorkloadRequest } from '@/types/workload'
import type { CreateWorkloadResponse } from '@/types/api'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { createWorkload: vi.fn() },
  }
})

const request: CreateWorkloadRequest = {
  name: 'n',
  dockerImage: 'img',
  workloadType: 'ai-training',
  vCpu: 1,
  ramMb: 512,
  deadlineUtc: '2026-09-20T12:00:00Z',
  epochs: 10,
  datasetSizeSamples: 50000,
}

const response = { workload: {}, executionPlan: {} } as unknown as CreateWorkloadResponse

describe('useCreateWorkload (US 2.1-2.3)', () => {
  it('is idle when nothing has been submitted', () => {
    // Arrange
    vi.mocked(apiClient.createWorkload).mockResolvedValue(response)

    // Act
    const { result } = renderHook(() => useCreateWorkload())

    // Assert
    expect(result.current.status).toBe('idle')
  })

  it('returns the response and goes back to idle when the create succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.createWorkload).mockResolvedValue(response)
    const { result } = renderHook(() => useCreateWorkload())
    let returned: CreateWorkloadResponse | null = null

    // Act
    await act(async () => {
      returned = await result.current.submit(request)
    })

    // Assert
    expect(returned).toEqual(response)
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
  })

  it('reports the problem detail and returns null when the create fails with an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.createWorkload).mockRejectedValue(
      new ApiError(400, { title: 'Bad Request', detail: 'dockerImage is required' }),
    )
    const { result } = renderHook(() => useCreateWorkload())
    let returned: CreateWorkloadResponse | null = response

    // Act
    await act(async () => {
      returned = await result.current.submit(request)
    })

    // Assert
    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('dockerImage is required')
  })

  it('falls back to a generic message when the create fails with something other than an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.createWorkload).mockRejectedValue(new Error('network down'))
    const { result } = renderHook(() => useCreateWorkload())

    // Act
    await act(async () => {
      await result.current.submit(request)
    })

    // Assert
    expect(result.current.error).toBe('Could not create workload.')
  })
})
