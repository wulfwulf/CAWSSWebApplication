import type { ExecutionPlan } from './executionPlan'
import type { Workload } from './workload'

/**
 * Response of POST /api/workloads: the workload and its Expected plan.
 */
export interface CreateWorkloadResponse {
  workload: Workload
  executionPlan: ExecutionPlan
}

/** RFC 7807 ProblemDetails, per contracts.md's validation error format. */
export interface ProblemDetails {
  title?: string
  detail?: string
  status?: number
  errors?: Record<string, string[]>
}
