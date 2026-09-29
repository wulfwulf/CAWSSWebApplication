import type { StatusCode, WorkloadType } from './workload'

/** Matches Backend.Dtos.ActiveWorkloadSummaryDto. */
export interface ActiveWorkloadSummary {
  workloadId: string
  userId: string
  userEmail: string
  name: string
  workloadType: WorkloadType
  vCpu: number
  ramMb: number
  statusCode: StatusCode
  statusText: string | null
  deadlineUtc: string
}

/** Matches Backend.Dtos.AdminExecutionEnvironmentDto. */
export interface AdminExecutionEnvironmentStatus {
  activeWorkloadCount: number
  totalVCpuAllocated: number
  totalRamMbAllocated: number
  activeWorkloads: ActiveWorkloadSummary[]
}
