import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useWorkloadLimits } from '@/hooks/useWorkloadLimits'
import type { WorkloadLimits } from '@/types/workload'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return { ...actual, apiClient: { getWorkloadLimits: vi.fn() } }
})

const limits: WorkloadLimits = { minVCpu: 0.1, maxVCpu: 10, vCpuStep: 0.1, maxRamMb: 1024 }

describe('useWorkloadLimits (backlog #26)', () => {
  it('starts loading without limits', () => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLimits).mockResolvedValue(limits)

    // Act
    const { result } = renderHook(() => useWorkloadLimits())

    // Assert
    expect(result.current).toEqual({ limits: null, status: 'loading', error: null })
  })

  it('resolves to the limits from GET /api/workloads/limits', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLimits).mockResolvedValue(limits)

    // Act
    const { result } = renderHook(() => useWorkloadLimits())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.limits).toEqual(limits)
  })

  it.each([
    { name: 'an Error', rejection: new Error('limits down'), expected: 'limits down' },
    { name: 'a non-Error', rejection: 'boom', expected: 'Could not load the resource limits.' },
  ])('keeps the limits null and reports the error when the fetch fails with $name', async ({ rejection, expected }) => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLimits).mockRejectedValue(rejection)

    // Act
    const { result } = renderHook(() => useWorkloadLimits())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current).toEqual({ limits: null, status: 'error', error: expected })
  })

  it('ignores limits that arrive after unmounting', async () => {
    // Arrange
    let resolve: (value: WorkloadLimits) => void = () => {}
    vi.mocked(apiClient.getWorkloadLimits).mockReturnValue(
      new Promise<WorkloadLimits>((res) => {
        resolve = res
      }),
    )
    const { result, unmount } = renderHook(() => useWorkloadLimits())
    unmount()

    // Act
    await act(async () => {
      resolve(limits)
    })

    // Assert
    expect(result.current.limits).toBeNull()
  })

  it('ignores a failure that arrives after unmounting', async () => {
    // Arrange
    let reject: (reason: Error) => void = () => {}
    vi.mocked(apiClient.getWorkloadLimits).mockReturnValue(
      new Promise<WorkloadLimits>((_, rej) => {
        reject = rej
      }),
    )
    const { result, unmount } = renderHook(() => useWorkloadLimits())
    unmount()

    // Act
    await act(async () => {
      reject(new Error('late'))
    })

    // Assert
    expect(result.current.error).toBeNull()
  })
})
