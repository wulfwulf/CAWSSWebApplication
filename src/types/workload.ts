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
  /** Only set when an administrator views another user's workload (US 5.1). */
  userEmail?: string | null
  /** When the workload was first observed running; null/absent until then. */
  firstRunningAtUtc?: string | null
  /** Where its output volume is mounted in the container (US 4.7). */
  outputPath?: string
}

export interface CreateWorkloadRequest {
  name: string
  dockerImage: string
  workloadType: WorkloadType
  vCpu: number
  ramMb: number
  deadlineUtc: string
  sizeHint?: SizeHint
  /** Absolute directory the workload writes its output to; the server defaults it to DEFAULT_OUTPUT_PATH. */
  outputPath?: string
}

/** The server's default outputPath (US 4.7). */
export const DEFAULT_OUTPUT_PATH = '/data/output'

/** Statuses from which POST /api/workloads/{id}/start (US 2.4) is meaningful to offer. */
export const STARTABLE_STATUS_CODES: readonly StatusCode[] = ['created', 'scheduled']
