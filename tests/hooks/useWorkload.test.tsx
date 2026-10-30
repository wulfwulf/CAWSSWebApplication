import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useWorkload } from '@/hooks/useWorkload'
import { useWorkloadUpdates } from '@/hooks/useWorkloadUpdates'
import type { WorkloadUpdatesHandlers } from '@/hooks/useWorkloadUpdates'
import type { Workload } from '@/types/workload'

vi.mock('@/api/client', () => ({
  apiClient: { getWorkload: vi.fn() },
}))
vi.mock('@/hooks/useWorkloadUpdates', () => ({ useWorkloadUpdates: vi.fn() }))

const workload = { id: 'w1', name: 'Train model', statusCode: 'scheduled' } as unknown as Workload

/** Records the handlers useWorkload gives useWorkloadUpdates on each render. */
function captureWorkloadUpdates() {
  const captured: { handlers: WorkloadUpdatesHandlers } = { handlers: {} }
  vi.mocked(useWorkloadUpdates).mockImplementation((handlers = {}) => {
    captured.handlers = handlers
    return true
  })
  return captured
}

/** Renders the hook with workload w1 loaded, and returns it with the captured update handlers. */
async function renderLoadedWorkload() {
  const captured = captureWorkloadUpdates()
  vi.mocked(apiClient.getWorkload).mockResolvedValue(workload)
  const { result } = renderHook(() => useWorkload(workload.id))
  await waitFor(() => expect(result.current.status).toBe('success'))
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

describe('useWorkload', () => {
  it('stays idle and does not call the API when id is undefined', () => {
    // Arrange
    const id = undefined

    // Act
    const { result } = renderHook(() => useWorkload(id))

    // Assert
    expect(result.current.status).toBe('idle')
    expect(apiClient.getWorkload).not.toHaveBeenCalled()
  })

  it('resolves to success with the workload when given its id', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockResolvedValue(workload)

    // Act
    const { result } = renderHook(() => useWorkload('w1'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.workload).toEqual(workload)
    expect(apiClient.getWorkload).toHaveBeenCalledWith('w1')
  })

  it('surfaces an error state when the fetch fails', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockRejectedValue(new Error('not found'))

    // Act
    const { result } = renderHook(() => useWorkload('missing'))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('not found')
  })

  it('calls the API again when refetch() is called', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkload).mockResolvedValue(workload)
    const { result } = renderHook(() => useWorkload('w1'))
    await waitFor(() => expect(result.current.status).toBe('success'))
    vi.mocked(apiClient.getWorkload).mockClear()

    // Act
    result.current.refetch()

    // Assert
    await waitFor(() => expect(apiClient.getWorkload).toHaveBeenCalledTimes(1))
  })

  it('shows the pushed workload when the server pushes an update for its id', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkload()
    const pushed = { ...workload, statusCode: 'running' } as Workload

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.(pushed))

    // Assert
    expect(result.current.workload).toEqual(pushed)
  })

  it('ignores a pushed workload when it has another id', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkload()
    const otherWorkload = { ...workload, id: 'w2', statusCode: 'running' } as Workload

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.(otherWorkload))

    // Assert
    expect(result.current.workload).toEqual(workload)
  })

  it('refetches the workload when the updates connection has (re)connected', async () => {
    // Arrange
    const { captured } = await renderLoadedWorkload()
    vi.mocked(apiClient.getWorkload).mockClear()

    // Act
    act(() => captured.handlers.onConnected?.())

    // Assert
    await waitFor(() => expect(apiClient.getWorkload).toHaveBeenCalledTimes(1))
  })

  it('keeps a pushed workload when a fetch that started before the push resolves with older data', async () => {
    // Arrange
    const { result, captured } = await renderLoadedWorkload()
    const pendingWorkload = deferred<Workload>()
    vi.mocked(apiClient.getWorkload).mockReturnValue(pendingWorkload.promise)
    act(() => result.current.refetch())
    const pushed = { ...workload, statusCode: 'running' } as Workload
    act(() => captured.handlers.onWorkloadUpdated?.(pushed))

    // Act
    await act(async () => pendingWorkload.resolve(workload))

    // Assert
    expect(result.current.workload).toEqual(pushed)
  })
})
