import { useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { CreateWorkloadResponse } from '../types/api'
import type { CreateWorkloadRequest } from '../types/workload'

type SubmitStatus = 'idle' | 'submitting' | 'error'

interface UseCreateWorkloadResult {
  submit: (request: CreateWorkloadRequest) => Promise<CreateWorkloadResponse | null>
  status: SubmitStatus
  error: string | null
}

export function useCreateWorkload(): UseCreateWorkloadResult {
  const [status, setStatus] = useState<SubmitStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(request: CreateWorkloadRequest): Promise<CreateWorkloadResponse | null> {
    setStatus('submitting')
    setError(null)
    try {
      const result = await apiClient.createWorkload(request)
      setStatus('idle')
      return result
    } catch (err: unknown) {
      const message =
        err instanceof ApiError ? err.message : 'Could not create workload.'
      setError(message)
      setStatus('error')
      return null
    }
  }

  return { submit, status, error }
}
