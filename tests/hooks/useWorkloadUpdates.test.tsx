import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  isWorkloadUpdatesConnected,
  subscribeToConnected,
  subscribeToWorkloadUpdated,
} from '@/api/workloadUpdates'
import { useWorkloadUpdates } from '@/hooks/useWorkloadUpdates'
import type { Workload } from '@/types/workload'

const { listeners } = vi.hoisted(() => ({
  listeners: {
    workloadUpdated: new Set<(workload: Workload) => void>(),
    connected: new Set<() => void>(),
    connectionState: new Set<() => void>(),
  },
}))

vi.mock('@/api/workloadUpdates', () => ({
  subscribeToWorkloadUpdated: vi.fn((listener: (workload: Workload) => void) => {
    listeners.workloadUpdated.add(listener)
    return () => listeners.workloadUpdated.delete(listener)
  }),
  subscribeToConnected: vi.fn((listener: () => void) => {
    listeners.connected.add(listener)
    return () => listeners.connected.delete(listener)
  }),
  subscribeToConnectionState: vi.fn((listener: () => void) => {
    listeners.connectionState.add(listener)
    return () => listeners.connectionState.delete(listener)
  }),
  isWorkloadUpdatesConnected: vi.fn(() => false),
}))

const pushedWorkload = { id: 'w1', name: 'Train model', statusCode: 'running' } as unknown as Workload

/** Delivers a workload to every subscriber, as the hub connection does. */
function pushWorkload(workload: Workload) {
  act(() => listeners.workloadUpdated.forEach((listener) => listener(workload)))
}

function emitConnected() {
  act(() => listeners.connected.forEach((listener) => listener()))
}

describe('useWorkloadUpdates', () => {
  it.each([true, false])('returns %s when the connection reports that live state', (connected) => {
    // Arrange
    vi.mocked(isWorkloadUpdatesConnected).mockReturnValue(connected)

    // Act
    const { result } = renderHook(() => useWorkloadUpdates())

    // Assert
    expect(result.current).toBe(connected)
  })

  it('passes a pushed workload to onWorkloadUpdated when the server sends one', () => {
    // Arrange
    const onWorkloadUpdated = vi.fn()
    renderHook(() => useWorkloadUpdates({ onWorkloadUpdated }))

    // Act
    pushWorkload(pushedWorkload)

    // Assert
    expect(onWorkloadUpdated).toHaveBeenCalledWith(pushedWorkload)
  })

  it('calls onConnected when the connection goes live', () => {
    // Arrange
    const onConnected = vi.fn()
    renderHook(() => useWorkloadUpdates({ onConnected }))

    // Act
    emitConnected()

    // Assert
    expect(onConnected).toHaveBeenCalledTimes(1)
  })

  it('calls the latest handler when it changed on a rerender', () => {
    // Arrange
    const firstHandler = vi.fn()
    const latestHandler = vi.fn()
    const { rerender } = renderHook(({ handler }) => useWorkloadUpdates({ onWorkloadUpdated: handler }), {
      initialProps: { handler: firstHandler },
    })
    rerender({ handler: latestHandler })

    // Act
    pushWorkload(pushedWorkload)

    // Assert
    expect(latestHandler).toHaveBeenCalledTimes(1)
    expect(firstHandler).not.toHaveBeenCalled()
  })

  it('subscribes once when it rerenders with new handlers', () => {
    // Arrange
    const { rerender } = renderHook(({ handler }) => useWorkloadUpdates({ onWorkloadUpdated: handler }), {
      initialProps: { handler: vi.fn() },
    })

    // Act
    rerender({ handler: vi.fn() })

    // Assert
    expect(subscribeToWorkloadUpdated).toHaveBeenCalledTimes(1)
    expect(subscribeToConnected).toHaveBeenCalledTimes(1)
  })

  it('unsubscribes when it unmounts', () => {
    // Arrange
    const { unmount } = renderHook(() => useWorkloadUpdates({ onWorkloadUpdated: vi.fn(), onConnected: vi.fn() }))

    // Act
    unmount()

    // Assert
    expect(listeners.workloadUpdated.size).toBe(0)
    expect(listeners.connected.size).toBe(0)
    expect(listeners.connectionState.size).toBe(0)
  })
})
