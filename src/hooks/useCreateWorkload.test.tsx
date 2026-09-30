import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '../api/client'
import { useCreateWorkload } from './useCreateWorkload'
import type { CreateWorkloadRequest } from '../types/workload'
import type { CreateWorkloadResponse } from '../types/api'

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client')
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
}

describe('useCreateWorkload (US 2.1-2.3)', () => {
  it('starts idle and returns the response on success', async () => {
    const response = { workload: {}, executionPlan: {} } as unknown as CreateWorkloadResponse
    vi.mocked(apiClient.createWorkload).mockResolvedValue(response)

    const { result } = renderHook(() => useCreateWorkload())
    expect(result.current.status).toBe('idle')

    let returned: CreateWorkloadResponse | null = null
    await act(async () => {
      returned = await result.current.submit(request)
    })

    expect(returned).toEqual(response)
    expect(result.current.status).toBe('idle')
    expect(result.current.error).toBeNull()
  })

  it('surfaces the ApiError problem detail on failure and returns null', async () => {
    vi.mocked(apiClient.createWorkload).mockRejectedValue(
      new ApiError(400, { title: 'Bad Request', detail: 'dockerImage is required' }),
    )

    const { result } = renderHook(() => useCreateWorkload())

    let returned: CreateWorkloadResponse | null = { workload: {}, executionPlan: {} } as unknown as CreateWorkloadResponse
    await act(async () => {
      returned = await result.current.submit(request)
    })

    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('dockerImage is required')
  })

  it('falls back to a generic message for a non-ApiError failure', async () => {
    vi.mocked(apiClient.createWorkload).mockRejectedValue(new Error('network down'))

    const { result } = renderHook(() => useCreateWorkload())

    await act(async () => {
      await result.current.submit(request)
    })

    expect(result.current.error).toBe('Could not create workload.')
  })
})
