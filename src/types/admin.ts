import type { Narrow, Schemas } from './api'
import type { StatusCode, WorkloadType } from './workload'

export type ActiveWorkloadSummary = Narrow<
  Schemas['ActiveWorkloadSummaryDto'],
  { workloadType: WorkloadType; statusCode: StatusCode }
>

export type AdminExecutionEnvironmentStatus = Narrow<
  Schemas['AdminExecutionEnvironmentDto'],
  { activeWorkloads: ActiveWorkloadSummary[] }
>
