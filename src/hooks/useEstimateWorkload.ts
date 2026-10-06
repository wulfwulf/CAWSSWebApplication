import { useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { ExecutionPlan } from '../types/executionPlan'
import type { CreateWorkloadRequest } from '../types/workload'

type EstimateStatus = 'idle' | 'estimating' | 'error'

interface UseEstimateWorkloadResult {
  estimate: (request: CreateWorkloadRequest) => Promise<ExecutionPlan | null>
  status: EstimateStatus
  error: string | null
}

/** US 3.1 - the plan a workload would get, without creating it (POST /api/workloads/estimate). */
export function useEstimateWorkload(): UseEstimateWorkloadResult {
  const [status, setStatus] = useState<EstimateStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function estimate(request: CreateWorkloadRequest): Promise<ExecutionPlan | null> {
    setStatus('estimating')
    setError(null)
    try {
      const result = await apiClient.estimateWorkload(request)
      setStatus('idle')
      return result
    } catch (err: unknown) {
      const message = err instanceof ApiError ? err.message : 'Could not estimate workload.'
      setError(message)
      setStatus('error')
      return null
    }
  }

  return { estimate, status, error }
}
