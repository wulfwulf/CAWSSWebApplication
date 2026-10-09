import { HubConnectionBuilder } from '@microsoft/signalr'
import type { HubConnection } from '@microsoft/signalr'
import type { Workload } from '../types/workload'
import { API_BASE_URL, getAuthToken } from './client'

export const WORKLOAD_UPDATES_HUB_PATH = '/hubs/workloads'

/** The server-to-client method; its one argument is a Workload shaped like GET /api/workloads/{id}. */
export const WORKLOAD_UPDATED_METHOD = 'WorkloadUpdated'

/** How often a view polls instead while the connection is down. */
export const FALLBACK_POLL_INTERVAL_MS = 30_000

/** Delay before each retry of a lost or failed connection; the last one repeats, so it never gives up. */
export const RETRY_DELAYS_MS = [0, 2_000, 10_000, 30_000]

type WorkloadUpdatedListener = (workload: Workload) => void
type Listener = () => void

const workloadUpdatedListeners = new Set<WorkloadUpdatedListener>()
const connectedListeners = new Set<Listener>()
const connectionStateListeners = new Set<Listener>()

// One connection per signed-in session, shared by every subscriber.
let connection: HubConnection | null = null
let connected = false
let startRetryTimer: ReturnType<typeof setTimeout> | null = null

function retryDelay(previousRetryCount: number): number {
  return RETRY_DELAYS_MS[Math.min(previousRetryCount, RETRY_DELAYS_MS.length - 1)]
}

// Iterates a copy, so a listener that (un)subscribes doesn't change the current round.
function notify(listeners: Set<Listener>): void {
  for (const listener of [...listeners]) {
    listener()
  }
}

function setConnected(value: boolean): void {
  if (connected === value) {
    return
  }
  connected = value
  notify(connectionStateListeners)
  if (value) {
    notify(connectedListeners)
  }
}

/** Starts the connection, retrying until it is live or stopWorkloadUpdates() is called. */
function startConnection(hubConnection: HubConnection, previousRetryCount: number): void {
  hubConnection.start().then(
    () => {
      if (connection === hubConnection) {
        setConnected(true)
      }
    },
    () => {
      if (connection !== hubConnection) {
        return
      }
      startRetryTimer = setTimeout(
        () => startConnection(hubConnection, previousRetryCount + 1),
        retryDelay(previousRetryCount + 1),
      )
    },
  )
}

/** Opens the workload updates hub connection. Does nothing if it is already open. */
export function startWorkloadUpdates(): void {
  if (connection) {
    return
  }
  const hubConnection = new HubConnectionBuilder()
    .withUrl(`${API_BASE_URL}${WORKLOAD_UPDATES_HUB_PATH}`, {
      // Read on every (re)connect, so a refreshed token is used.
      accessTokenFactory: () => getAuthToken() ?? '',
      withCredentials: false,
    })
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds: (retryContext) => retryDelay(retryContext.previousRetryCount),
    })
    .build()

  hubConnection.on(WORKLOAD_UPDATED_METHOD, (workload: Workload) => {
    for (const listener of [...workloadUpdatedListeners]) {
      listener(workload)
    }
  })
  hubConnection.onreconnecting(() => setConnected(false))
  hubConnection.onreconnected(() => setConnected(true))
  hubConnection.onclose(() => {
    setConnected(false)
    // Closed without stopWorkloadUpdates(), e.g. by the server: start over.
    if (connection === hubConnection) {
      startRetryTimer = setTimeout(() => startConnection(hubConnection, 0), retryDelay(1))
    }
  })

  connection = hubConnection
  startConnection(hubConnection, 0)
}

/** Closes the connection, e.g. on logout. Subscriptions are kept for the next session. */
export function stopWorkloadUpdates(): void {
  if (startRetryTimer !== null) {
    clearTimeout(startRetryTimer)
    startRetryTimer = null
  }
  const hubConnection = connection
  connection = null
  setConnected(false)
  if (hubConnection) {
    hubConnection.stop().catch(() => undefined)
  }
}

/** Calls the listener with every pushed workload. Returns a function that unsubscribes. */
export function subscribeToWorkloadUpdated(listener: WorkloadUpdatedListener): () => void {
  workloadUpdatedListeners.add(listener)
  return () => workloadUpdatedListeners.delete(listener)
}

/**
 * Calls the listener each time the connection goes live, the first time included. Pushes sent while
 * not connected are not replayed, so data fetched before then may be stale.
 */
export function subscribeToConnected(listener: Listener): () => void {
  connectedListeners.add(listener)
  return () => connectedListeners.delete(listener)
}

/** Calls the listener whenever isWorkloadUpdatesConnected() changes. */
export function subscribeToConnectionState(listener: Listener): () => void {
  connectionStateListeners.add(listener)
  return () => connectionStateListeners.delete(listener)
}

export function isWorkloadUpdatesConnected(): boolean {
  return connected
}
