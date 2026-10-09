import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Workload } from '@/types/workload'

type Handler = (...args: unknown[]) => void

const { hubConnectionMock, builderMock } = vi.hoisted(() => {
  const hubConnectionMock = {
    on: vi.fn(),
    onreconnecting: vi.fn(),
    onreconnected: vi.fn(),
    onclose: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }
  const builderMock = {
    withUrl: vi.fn(),
    withAutomaticReconnect: vi.fn(),
    build: vi.fn(),
  }
  return { hubConnectionMock, builderMock }
})

vi.mock('@microsoft/signalr', () => ({
  // A plain function, so `new HubConnectionBuilder()` returns the mock.
  HubConnectionBuilder: function HubConnectionBuilder() {
    return builderMock
  },
}))

const API_BASE_URL = 'https://api.example.test'
const HUB_URL = `${API_BASE_URL}/hubs/workloads`
const START_RETRY_DELAY_MS = 2_000

const pushedWorkload = { id: 'w1', name: 'Train model', statusCode: 'running' } as unknown as Workload

/** Imports fresh copies of the module and the API client, so module state starts empty. */
async function loadWorkloadUpdates() {
  const workloadUpdates = await import('@/api/workloadUpdates')
  const client = await import('@/api/client')
  return { ...workloadUpdates, setAuthToken: client.setAuthToken }
}

/** The handler the module registered through one of the connection's callback setters. */
function registeredHandler(setter: ReturnType<typeof vi.fn>): Handler {
  return setter.mock.calls[0][0] as Handler
}

function workloadUpdatedHandler(): Handler {
  const call = hubConnectionMock.on.mock.calls.find(([method]) => method === 'WorkloadUpdated')
  return call?.[1] as Handler
}

function connectionOptions() {
  return builderMock.withUrl.mock.calls[0][1] as { accessTokenFactory: () => string; withCredentials: boolean }
}

function retryPolicy() {
  return builderMock.withAutomaticReconnect.mock.calls[0][0] as {
    nextRetryDelayInMilliseconds: (retryContext: { previousRetryCount: number }) => number | null
  }
}

describe('workloadUpdates', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_API_BASE_URL', API_BASE_URL)
    builderMock.withUrl.mockReturnValue(builderMock)
    builderMock.withAutomaticReconnect.mockReturnValue(builderMock)
    builderMock.build.mockReturnValue(hubConnectionMock)
    hubConnectionMock.start.mockReset().mockResolvedValue(undefined)
    hubConnectionMock.stop.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.useRealTimers()
  })

  it('connects to the workloads hub under the API base URL when started', async () => {
    // Arrange
    const { startWorkloadUpdates } = await loadWorkloadUpdates()

    // Act
    startWorkloadUpdates()

    // Assert
    expect(builderMock.withUrl).toHaveBeenCalledWith(HUB_URL, expect.anything())
  })

  it('sends no cookies when connecting', async () => {
    // Arrange
    const { startWorkloadUpdates } = await loadWorkloadUpdates()

    // Act
    startWorkloadUpdates()

    // Assert
    expect(connectionOptions().withCredentials).toBe(false)
  })

  it('authenticates with the token that is current at connect time when it was refreshed after starting', async () => {
    // Arrange
    const { startWorkloadUpdates, setAuthToken } = await loadWorkloadUpdates()
    setAuthToken('first-token')
    startWorkloadUpdates()
    setAuthToken('refreshed-token')

    // Act
    const token = connectionOptions().accessTokenFactory()

    // Assert
    expect(token).toBe('refreshed-token')
  })

  it.each([
    { previousRetryCount: 0, expectedDelayMs: 0 },
    { previousRetryCount: 1, expectedDelayMs: 2_000 },
    { previousRetryCount: 3, expectedDelayMs: 30_000 },
    { previousRetryCount: 100, expectedDelayMs: 30_000 },
  ])(
    'waits $expectedDelayMs ms before reconnecting when $previousRetryCount retries have failed',
    async ({ previousRetryCount, expectedDelayMs }) => {
      // Arrange
      const { startWorkloadUpdates } = await loadWorkloadUpdates()
      startWorkloadUpdates()

      // Act
      const delay = retryPolicy().nextRetryDelayInMilliseconds({ previousRetryCount })

      // Assert
      expect(delay).toBe(expectedDelayMs)
    },
  )

  it('opens only one connection when started twice, as StrictMode does', async () => {
    // Arrange
    const { startWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()

    // Act
    startWorkloadUpdates()

    // Assert
    expect(builderMock.build).toHaveBeenCalledTimes(1)
    expect(hubConnectionMock.start).toHaveBeenCalledTimes(1)
  })

  it('passes a pushed workload to every subscriber when the server sends WorkloadUpdated', async () => {
    // Arrange
    const { startWorkloadUpdates, subscribeToWorkloadUpdated } = await loadWorkloadUpdates()
    const firstListener = vi.fn()
    const secondListener = vi.fn()
    subscribeToWorkloadUpdated(firstListener)
    subscribeToWorkloadUpdated(secondListener)
    startWorkloadUpdates()

    // Act
    workloadUpdatedHandler()(pushedWorkload)

    // Assert
    expect(firstListener).toHaveBeenCalledWith(pushedWorkload)
    expect(secondListener).toHaveBeenCalledWith(pushedWorkload)
  })

  it('stops calling a subscriber when it has unsubscribed', async () => {
    // Arrange
    const { startWorkloadUpdates, subscribeToWorkloadUpdated } = await loadWorkloadUpdates()
    const listener = vi.fn()
    const unsubscribe = subscribeToWorkloadUpdated(listener)
    startWorkloadUpdates()
    unsubscribe()

    // Act
    workloadUpdatedHandler()(pushedWorkload)

    // Assert
    expect(listener).not.toHaveBeenCalled()
  })

  it('reports the connection as live and notifies connected subscribers when the first start succeeds', async () => {
    // Arrange
    const { startWorkloadUpdates, subscribeToConnected, isWorkloadUpdatesConnected } = await loadWorkloadUpdates()
    const connectedListener = vi.fn()
    subscribeToConnected(connectedListener)

    // Act
    startWorkloadUpdates()

    // Assert
    await vi.waitFor(() => expect(isWorkloadUpdatesConnected()).toBe(true))
    expect(connectedListener).toHaveBeenCalledTimes(1)
  })

  it('reports the connection as down when it starts reconnecting', async () => {
    // Arrange
    const { startWorkloadUpdates, isWorkloadUpdatesConnected } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.waitFor(() => expect(isWorkloadUpdatesConnected()).toBe(true))

    // Act
    registeredHandler(hubConnectionMock.onreconnecting)()

    // Assert
    expect(isWorkloadUpdatesConnected()).toBe(false)
  })

  it('notifies connected subscribers so they refetch when it has reconnected', async () => {
    // Arrange
    const { startWorkloadUpdates, subscribeToConnected } = await loadWorkloadUpdates()
    const connectedListener = vi.fn()
    startWorkloadUpdates()
    registeredHandler(hubConnectionMock.onreconnecting)()
    subscribeToConnected(connectedListener)

    // Act
    registeredHandler(hubConnectionMock.onreconnected)()

    // Assert
    expect(connectedListener).toHaveBeenCalledTimes(1)
  })

  it('notifies connection state subscribers when the connection goes down', async () => {
    // Arrange
    const { startWorkloadUpdates, subscribeToConnectionState, isWorkloadUpdatesConnected } =
      await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.waitFor(() => expect(isWorkloadUpdatesConnected()).toBe(true))
    const stateListener = vi.fn()
    subscribeToConnectionState(stateListener)

    // Act
    registeredHandler(hubConnectionMock.onreconnecting)()

    // Assert
    expect(stateListener).toHaveBeenCalledTimes(1)
  })

  it('closes the connection and reports it as down when stopped', async () => {
    // Arrange
    const { startWorkloadUpdates, stopWorkloadUpdates, isWorkloadUpdatesConnected } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.waitFor(() => expect(isWorkloadUpdatesConnected()).toBe(true))

    // Act
    stopWorkloadUpdates()

    // Assert
    expect(hubConnectionMock.stop).toHaveBeenCalledTimes(1)
    expect(isWorkloadUpdatesConnected()).toBe(false)
  })

  it('opens a new connection when started again after a stop, as on a new login', async () => {
    // Arrange
    const { startWorkloadUpdates, stopWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    stopWorkloadUpdates()

    // Act
    startWorkloadUpdates()

    // Assert
    expect(builderMock.build).toHaveBeenCalledTimes(2)
  })

  it('retries the first start when it failed', async () => {
    // Arrange
    vi.useFakeTimers()
    hubConnectionMock.start.mockRejectedValueOnce(new Error('negotiation failed'))
    const { startWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()

    // Act
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Assert
    expect(hubConnectionMock.start).toHaveBeenCalledTimes(2)
  })

  it('ignores a failed close and reports the connection as down when stopped', async () => {
    // Arrange
    hubConnectionMock.stop.mockRejectedValueOnce(new Error('already closed'))
    const { startWorkloadUpdates, stopWorkloadUpdates, isWorkloadUpdatesConnected } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.waitFor(() => expect(isWorkloadUpdatesConnected()).toBe(true))

    // Act
    stopWorkloadUpdates()

    // Assert
    await expect(hubConnectionMock.stop.mock.results[0].value).rejects.toThrow('already closed')
    expect(isWorkloadUpdatesConnected()).toBe(false)
  })

  it('does not retry the first start when it was stopped before the start failed', async () => {
    // Arrange
    vi.useFakeTimers()
    hubConnectionMock.start.mockRejectedValueOnce(new Error('negotiation failed'))
    const { startWorkloadUpdates, stopWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    stopWorkloadUpdates()

    // Act
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Assert
    expect(hubConnectionMock.start).toHaveBeenCalledTimes(1)
  })

  it('does not retry the first start when it was stopped after the start failed', async () => {
    // Arrange
    vi.useFakeTimers()
    hubConnectionMock.start.mockRejectedValueOnce(new Error('negotiation failed'))
    const { startWorkloadUpdates, stopWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.advanceTimersByTimeAsync(0)
    stopWorkloadUpdates()

    // Act
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Assert
    expect(hubConnectionMock.start).toHaveBeenCalledTimes(1)
  })

  it('starts the connection again when the server closed it', async () => {
    // Arrange
    vi.useFakeTimers()
    const { startWorkloadUpdates } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.advanceTimersByTimeAsync(0)
    registeredHandler(hubConnectionMock.onclose)()

    // Act
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Assert
    expect(hubConnectionMock.start).toHaveBeenCalledTimes(2)
  })

  it('notifies connected subscribers so they refetch when it restarted after the server closed it', async () => {
    // Arrange
    vi.useFakeTimers()
    const { startWorkloadUpdates, subscribeToConnected } = await loadWorkloadUpdates()
    startWorkloadUpdates()
    await vi.advanceTimersByTimeAsync(0)
    const connectedListener = vi.fn()
    subscribeToConnected(connectedListener)
    registeredHandler(hubConnectionMock.onclose)()

    // Act
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Assert
    expect(connectedListener).toHaveBeenCalledTimes(1)
  })

  it('authenticates the restart with the refreshed token when the server closed it on token expiry', async () => {
    // Arrange
    vi.useFakeTimers()
    const { startWorkloadUpdates, setAuthToken } = await loadWorkloadUpdates()
    setAuthToken('expired-token')
    startWorkloadUpdates()
    await vi.advanceTimersByTimeAsync(0)
    registeredHandler(hubConnectionMock.onclose)()
    setAuthToken('refreshed-token')
    await vi.advanceTimersByTimeAsync(START_RETRY_DELAY_MS)

    // Act
    const token = connectionOptions().accessTokenFactory()

    // Assert
    expect(token).toBe('refreshed-token')
  })
})
