import type { ExecutionPlan } from './executionPlan'
import type { Workload } from './workload'

/**
 * contracts.md states POST /api/workloads "returnerer WorkloadDto + ExecutionPlanDto (Expected)"
 * but does not publish the exact wrapper shape. Assumed shape — flagged to BackendDeveloper/
 * Architect; adjust here (only) once the real contract is published.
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
