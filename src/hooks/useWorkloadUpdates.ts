import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import {
  isWorkloadUpdatesConnected,
  subscribeToConnected,
  subscribeToConnectionState,
  subscribeToWorkloadUpdated,
} from '../api/workloadUpdates'
import type { Workload } from '../types/workload'

export interface WorkloadUpdatesHandlers {
  /** A workload the server pushed: only the user's own, or every user's for an administrator. */
  onWorkloadUpdated?: (workload: Workload) => void
  /** The connection went live. Pushes missed before then are not replayed, so refetch here. */
  onConnected?: () => void
}

/**
 * Subscribes to the shared workload updates hub connection (started by App when signed in) and
 * returns whether it is live. The handlers may change on every render.
 */
export function useWorkloadUpdates({ onWorkloadUpdated, onConnected }: WorkloadUpdatesHandlers = {}): boolean {
  const connected = useSyncExternalStore(subscribeToConnectionState, isWorkloadUpdatesConnected)
  const handleWorkloadUpdated = useEffectEvent((workload: Workload) => onWorkloadUpdated?.(workload))
  const handleConnected = useEffectEvent(() => onConnected?.())

  useEffect(() => subscribeToWorkloadUpdated((workload) => handleWorkloadUpdated(workload)), [])
  useEffect(() => subscribeToConnected(() => handleConnected()), [])

  return connected
}
