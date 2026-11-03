import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useWorkloads } from '@/hooks/useWorkloads'
import { useWorkloadUpdates } from '@/hooks/useWorkloadUpdates'
import type { WorkloadUpdatesHandlers } from '@/hooks/useWorkloadUpdates'
import type { Workload } from '@/types/workload'
import { workloadFixture } from '../workloadFixture'

vi.mock('@/api/client', () => ({
  apiClient: {
    listWorkloads: vi.fn(),
  },
}))
vi.mock('@/hooks/useWorkloadUpdates', () => ({ useWorkloadUpdates: vi.fn() }))

const sampleWorkload = workloadFixture({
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
})

const otherWorkload: Workload = { ...sampleWorkload, id: 'w2', name: 'Train model' }

const FALLBACK_POLL_INTERVAL_MS = 30_000

/** Records the handlers useWorkloads gives useWorkloadUpdates on each render. */
function captureWorkloadUpdates(connected: boolean) {
  const captured: { handlers: WorkloadUpdatesHandlers } = { handlers: {} }
  vi.mocked(useWorkloadUpdates).mockImplementation((handlers = {}) => {
    captured.handlers = handlers
    return connected
  })
  return captured
}

/** Renders the hook with the given list loaded, and returns it with the captured update handlers. */
async function renderLoadedWorkloads(workloads: Workload[], { connected = true } = {}) {
  const captured = captureWorkloadUpdates(connected)
  vi.mocked(apiClient.listWorkloads).mockResolvedValue(workloads)
  const { result } = renderHook(() => useWorkloads())
  // Settles the resolved fetch; waitFor can't be used, as it polls with the faked setInterval.
  await act(async () => {})
  return { result, captured }
}

/** A promise the test resolves itself, to hold a fetch in flight. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('useWorkloads (SE.1 - only the callers own workloads, as returned by GET /api/workloads)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is loading when the workloads have not arrived yet', () => {
    // Arrange
    vi.mocked(apiClient.listWorkloads).mockResolvedValue([sampleWorkload])

    // Act
    const { result } = renderHook(() => useWorkloads())

    // Assert
    expect(result.current.status).toBe('loading')
  })

  it('resolves with the workloads when the API returns them', async () => {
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

  it('replaces the matching workload in place when the server pushes an update for it', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkloads([otherWorkload, sampleWorkload])
    const pushed: Workload = { ...sampleWorkload, statusCode: 'running', statusText: 'Running' }

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.(pushed))

    // Assert
    expect(result.current.workloads).toEqual([otherWorkload, pushed])
  })

  it('puts a pushed workload first when it is not in the list yet', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkloads([sampleWorkload])

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.(otherWorkload))

    // Assert
    expect(result.current.workloads).toEqual([otherWorkload, sampleWorkload])
  })

  it('refetches the list when the updates connection has (re)connected', async () => {
    // Arrange
    const { captured } = await renderLoadedWorkloads([sampleWorkload])
    vi.mocked(apiClient.listWorkloads).mockClear()

    // Act
    act(() => captured.handlers.onConnected?.())

    // Assert
    await waitFor(() => expect(apiClient.listWorkloads).toHaveBeenCalledTimes(1))
  })

  it('keeps showing the loaded list when it refetches', async () => {
    // Arrange
    const { result } = await renderLoadedWorkloads([sampleWorkload])
    vi.mocked(apiClient.listWorkloads).mockReturnValue(new Promise(() => {}))

    // Act
    act(() => result.current.refetch())

    // Assert
    expect(result.current.status).toBe('success')
    expect(result.current.workloads).toEqual([sampleWorkload])
  })

  it('keeps a pushed workload when a fetch that started before the push resolves with older data', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkloads([sampleWorkload])
    const pendingList = deferred<Workload[]>()
    vi.mocked(apiClient.listWorkloads).mockReturnValue(pendingList.promise)
    act(() => result.current.refetch())
    const pushed: Workload = { ...sampleWorkload, statusCode: 'running', statusText: 'Running' }
    act(() => captured.handlers.onWorkloadUpdated?.(pushed))

    // Act
    await act(async () => pendingList.resolve([sampleWorkload]))

    // Assert
    expect(result.current.workloads).toEqual([pushed])
  })

  it('polls the list every 30 seconds when the updates connection is down', async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await renderLoadedWorkloads([sampleWorkload], { connected: false })
    vi.mocked(apiClient.listWorkloads).mockClear()

    // Act
    act(() => vi.advanceTimersByTime(FALLBACK_POLL_INTERVAL_MS))

    // Assert
    expect(apiClient.listWorkloads).toHaveBeenCalledTimes(1)
  })

  it('does not poll the list when the updates connection is live', async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await renderLoadedWorkloads([sampleWorkload], { connected: true })
    vi.mocked(apiClient.listWorkloads).mockClear()

    // Act
    act(() => vi.advanceTimersByTime(2 * FALLBACK_POLL_INTERVAL_MS))

    // Assert
    expect(apiClient.listWorkloads).not.toHaveBeenCalled()
  })
})
