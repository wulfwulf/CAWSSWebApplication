import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useEstimateWorkload } from '@/hooks/useEstimateWorkload'
import type { CreateWorkloadRequest } from '@/types/workload'
import type { ExecutionPlan } from '@/types/executionPlan'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { estimateWorkload: vi.fn() },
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

const plan = { estimatedRuntimeMinutes: 60 } as unknown as ExecutionPlan

describe('useEstimateWorkload (US 3.1)', () => {
  it('is idle when nothing has been estimated', () => {
    // Arrange
    vi.mocked(apiClient.estimateWorkload).mockResolvedValue(plan)

    // Act
    const { result } = renderHook(() => useEstimateWorkload())

    // Assert
    expect(result.current.status).toBe('idle')
  })

  it('returns the plan and goes back to idle when the estimate succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.estimateWorkload).mockResolvedValue(plan)
    const { result } = renderHook(() => useEstimateWorkload())
    let returned: ExecutionPlan | null = null

    // Act
    await act(async () => {
      returned = await result.current.estimate(request)
    })

    // Assert
    expect(returned).toEqual(plan)
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
  })

  it('is estimating when the request is in flight', async () => {
    // Arrange
    vi.mocked(apiClient.estimateWorkload).mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useEstimateWorkload())

    // Act
    act(() => {
      void result.current.estimate(request)
    })

    // Assert
    await waitFor(() => expect(result.current.status).toBe('estimating'))
  })

  it('reports the problem detail and returns null when the estimate fails with an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.estimateWorkload).mockRejectedValue(
      new ApiError(400, { title: 'Bad Request', detail: 'dockerImage is required' }),
    )
    const { result } = renderHook(() => useEstimateWorkload())
    let returned: ExecutionPlan | null = plan

    // Act
    await act(async () => {
      returned = await result.current.estimate(request)
    })

    // Assert
    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('dockerImage is required')
  })

  it('falls back to a generic message when the estimate fails with something other than an ApiError', async () => {
    // Arrange
    vi.mocked(apiClient.estimateWorkload).mockRejectedValue(new Error('network down'))
    const { result } = renderHook(() => useEstimateWorkload())

    // Act
    await act(async () => {
      await result.current.estimate(request)
    })

    // Assert
    expect(result.current.error).toBe('Could not estimate workload.')
  })
})
