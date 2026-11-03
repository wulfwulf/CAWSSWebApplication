import type { ExecutionPlan } from './executionPlan'
import type { components } from './generated/backend-api'
import type { Workload } from './workload'

/** Backend API's DTOs, generated from its OpenAPI document (`npm run gen:api`). */
export type Schemas = components['schemas']

/** A DTO with fields narrowed to the values the Backend API sends, such as a string that is one of a few constants. */
export type Narrow<T, Fields extends { [Key in keyof T]?: unknown }> = Omit<T, keyof Fields> & Fields

/** Response of POST /api/workloads: the workload and its Expected plan. */
export type CreateWorkloadResponse = Narrow<
  Schemas['CreateWorkloadResponse'],
  { workload: Workload; executionPlan: ExecutionPlan }
>

/** RFC 7807 ProblemDetails, per contracts.md's validation error format. */
export interface ProblemDetails {
  title?: string
  detail?: string
  status?: number
  errors?: Record<string, string[]>
}
