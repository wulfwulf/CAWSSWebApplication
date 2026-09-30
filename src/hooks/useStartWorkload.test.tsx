import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '../api/client'
import { useStartWorkload } from './useStartWorkload'
import type { Workload } from '../types/workload'

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client')
  return {
    ...actual,
    apiClient: { startWorkload: vi.fn() },
  }
})

const workload = { id: 'w1' } as unknown as Workload

describe('useStartWorkload (US 2.4)', () => {
  it('starts idle and returns the started workload on success', async () => {
    vi.mocked(apiClient.startWorkload).mockResolvedValue(workload)

    const { result } = renderHook(() => useStartWorkload())
    expect(result.current.status).toBe('idle')

    let returned: Workload | null = null
    await act(async () => {
      returned = await result.current.start('w1')
    })

    expect(returned).toEqual(workload)
    expect(result.current.status).toBe('idle')
  })

  it('surfaces the ApiError problem title on failure and returns null', async () => {
    vi.mocked(apiClient.startWorkload).mockRejectedValue(new ApiError(409, { title: 'Already started' }))

    const { result } = renderHook(() => useStartWorkload())

    let returned: Workload | null = workload
    await act(async () => {
      returned = await result.current.start('w1')
    })

    expect(returned).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('Already started')
  })

  it('falls back to a generic message for a non-ApiError failure', async () => {
    vi.mocked(apiClient.startWorkload).mockRejectedValue(new Error('network down'))

    const { result } = renderHook(() => useStartWorkload())

    await act(async () => {
      await result.current.start('w1')
    })

    expect(result.current.error).toBe('Could not start workload.')
  })
})
