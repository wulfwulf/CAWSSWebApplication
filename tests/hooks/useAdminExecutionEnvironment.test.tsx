import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useAdminExecutionEnvironment } from '@/hooks/useAdminExecutionEnvironment'
import type { AdminExecutionEnvironmentStatus } from '@/types/admin'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { getAdminExecutionEnvironment: vi.fn() },
  }
})

const environment: AdminExecutionEnvironmentStatus = {
  activeWorkloadCount: 2,
  totalVCpuAllocated: 4,
  totalRamMbAllocated: 2048,
  activeWorkloads: [
    {
      workloadId: 'w1',
      userId: 'u1',
      userEmail: 'owner@example.com',
      name: 'job',
      workloadType: 'ai-training',
      vCpu: 2,
      ramMb: 1024,
      statusCode: 'running',
      statusText: null,
      deadlineUtc: '2026-09-25T10:00:00Z',
    },
  ],
}

describe('useAdminExecutionEnvironment (US 5.1)', () => {
  it('stays idle and does not call the API when disabled (non-admin viewer)', () => {
    // Arrange
    const enabled = false

    // Act
    const { result } = renderHook(() => useAdminExecutionEnvironment(enabled))

    // Assert
    expect(result.current.status).toBe('idle')
    expect(result.current.environment).toBeNull()
    expect(apiClient.getAdminExecutionEnvironment).not.toHaveBeenCalled()
  })

  it('fetches and resolves to success when enabled', async () => {
    // Arrange
    vi.mocked(apiClient.getAdminExecutionEnvironment).mockResolvedValue(environment)

    // Act
    const { result } = renderHook(() => useAdminExecutionEnvironment(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.environment).toEqual(environment)
  })

  it('reports a generic error state when the fetch fails', async () => {
    // Arrange
    vi.mocked(apiClient.getAdminExecutionEnvironment).mockRejectedValue(new Error('network down'))

    // Act
    const { result } = renderHook(() => useAdminExecutionEnvironment(true))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('network down')
  })

  it('calls the API again when refetch is called', async () => {
    // Arrange
    vi.mocked(apiClient.getAdminExecutionEnvironment).mockResolvedValue(environment)
    const { result } = renderHook(() => useAdminExecutionEnvironment(true))
    await waitFor(() => expect(result.current.status).toBe('success'))

    // Act
    act(() => {
      result.current.refetch()
    })

    // Assert
    await waitFor(() => expect(apiClient.getAdminExecutionEnvironment).toHaveBeenCalledTimes(2))
  })
})
