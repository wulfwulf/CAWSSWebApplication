import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '../api/client'
import { useExecutionPlans } from './useExecutionPlans'
import type { ExecutionPlan } from '../types/executionPlan'

vi.mock('../api/client', () => ({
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
    const { result } = renderHook(() => useExecutionPlans(undefined))
    expect(result.current.status).toBe('idle')
    expect(apiClient.listExecutionPlans).not.toHaveBeenCalled()
  })

  it('resolves to success with every plan', async () => {
    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan, { ...plan, planType: 'Actual' }])

    const { result } = renderHook(() => useExecutionPlans('w1'))

    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.plans).toHaveLength(2)
  })

  it('surfaces an error state when the fetch fails', async () => {
    vi.mocked(apiClient.listExecutionPlans).mockRejectedValue(new Error('no plan yet'))

    const { result } = renderHook(() => useExecutionPlans('w1'))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('no plan yet')
  })

  it('refetches in place without going back to loading', async () => {
    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan])
    const { result } = renderHook(() => useExecutionPlans('w1'))
    await waitFor(() => expect(result.current.status).toBe('success'))

    vi.mocked(apiClient.listExecutionPlans).mockResolvedValue([plan, { ...plan, planType: 'Actual' }])
    act(() => result.current.refetch())

    expect(result.current.status).toBe('success')
    await waitFor(() => expect(result.current.plans).toHaveLength(2))
  })
})
