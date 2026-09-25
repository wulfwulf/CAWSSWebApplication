export type WorkloadType = 'ai-training' | 'video-rendering'

export type StatusCode =
  | 'created'
  | 'scheduled'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'

export interface AiTrainingSizeHint {
  epochs: number
  datasetSizeSamples: number
}

export interface VideoRenderingSizeHint {
  durationSeconds: number
  frameRate: number
}

export type SizeHint = AiTrainingSizeHint | VideoRenderingSizeHint

export function isAiTrainingSizeHint(hint: SizeHint): hint is AiTrainingSizeHint {
  return 'epochs' in hint
}

export interface Workload {
  id: string
  name: string
  dockerImage: string
  workloadType: WorkloadType
  vCpu: number
  ramMb: number
  deadlineUtc: string
  sizeHint?: SizeHint
  statusCode: StatusCode
  statusText: string
  createdAt: string
  /** Only set by GET /api/workloads for an administrator viewing another user's workload
   * (US 5.1) - null for a user's own workloads, including an admin's own. */
  userEmail?: string | null
  /** When the workload was first observed running; null/absent until then. */
  firstRunningAtUtc?: string | null
}

export interface CreateWorkloadRequest {
  name: string
  dockerImage: string
  workloadType: WorkloadType
  vCpu: number
  ramMb: number
  deadlineUtc: string
  sizeHint?: SizeHint
}

/** Statuses from which POST /api/workloads/{id}/start (US 2.4) is meaningful to offer. */
export const STARTABLE_STATUS_CODES: readonly StatusCode[] = ['created', 'scheduled']
