import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useExecutionPlans } from '@/hooks/useExecutionPlans'
import type { ExecutionPlan } from '@/types/executionPlan'

vi.mock('@/api/client', () => ({
  apiClient: { listExecutionPlans: vi.fn() },
}))

const plan: ExecutionPlan = {
  workloadId: 'w1',
  planType: 'Expected',
  estimatedRuntimeMinutes: 60,
  expectedPriceDkk: 3,
  windows: [],
  createdAt: '2026-09-15T10:00:00Z',
}

describe('useExecutionPlans (US 3.1-3.3)', () => {
  it('stays idle and does not call the API when workloadId is undefined', () => {
    // Arrange
    const workloadId = undefined

    // Act
    const { result } = renderHook(() => useExecutionPlans(workloadId))

    // Assert
    expect(result.current.status).toBe('idle')
    expect(apiClient.listExecutionPlans).not.toHaveBeenCalled()
  })

  it('resolves to success with every plan when the fetch succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan, { ...plan, planType: 'Actual' }])

    // Act
    const { result } = renderHook(() => useExecutionPlans('w1'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.plans).toHaveLength(2)
  })

  it('surfaces an error state when the fetch fails', async () => {
    // Arrange
    vi.mocked(apiClient.listExecutionPlans).mockRejectedValue(new Error('no plan yet'))

    // Act
    const { result } = renderHook(() => useExecutionPlans('w1'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('no plan yet')
  })

  it('keeps the plans without going back to loading when it refetches', async () => {
    // Arrange
    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan])
    const { result } = renderHook(() => useExecutionPlans('w1'))
    await waitFor(() => expect(result.current.status).toBe('success'))
    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan, { ...plan, planType: 'Actual' }])

    // Act
    act(() => result.current.refetch())

    // Assert
    expect(result.current.status).toBe('success')
    await waitFor(() => expect(result.current.plans).toHaveLength(2))
  })
})
