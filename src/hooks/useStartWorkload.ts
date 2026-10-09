import { useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { Workload } from '../types/workload'

type StartStatus = 'idle' | 'starting' | 'error'

interface UseStartWorkloadResult {
  start: (id: string) => Promise<Workload | null>
  status: StartStatus
  error: string | null
}

/** US 2.4 — release a created workload for execution according to its plan. */
export function useStartWorkload(): UseStartWorkloadResult {
  const [status, setStatus] = useState<StartStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function start(id: string): Promise<Workload | null> {
    setStatus('starting')
    setError(null)
    try {
      const result = await apiClient.startWorkload(id)
      setStatus('idle')
      return result
    } catch (error: unknown) {
      const message =
        error instanceof ApiError
          ? (error.problem?.detail ?? error.problem?.title ?? error.message)
          : 'Could not start workload.'
      setError(message)
      setStatus('error')
      return null
    }
  }

  return { start, status, error }
}
