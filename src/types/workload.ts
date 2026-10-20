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
  /** Optional; without both, the Estimator assumes DEFAULT_VIDEO_RESOLUTION. */
  width?: number
  height?: number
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
  /** A CPU-time quota, which may be a fraction such as 0.5 (backlog #27). */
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
  /** The finished run's highest memory use; null/absent until it is known (backlog #24). */
  peakMemoryMb?: number | null
  /** Whether the run came close to its RAM limit, so too little memory may have slowed it down. */
  memoryBound?: boolean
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

/** Response of GET /api/workloads/limits: the resources a workload may ask for (backlog #26). */
export interface WorkloadLimits {
  minVCpu: number
  maxVCpu: number
  vCpuStep: number
  maxRamMb: number
}

/** Query of GET /api/workloads/memory-recommendation; width and height only for a video. */
export interface MemoryRecommendationQuery {
  workloadType: WorkloadType
  vCpu: number
  width?: number
  height?: number
}

/**
 * Response of GET /api/workloads/memory-recommendation (backlog #24): what comparable completed runs
 * used. The values are null and comparableRuns 0 when there are none.
 */
export interface MemoryRecommendation {
  recommendedRamMb: number | null
  highestPeakMemoryMb: number | null
  comparableRuns: number
}

/** The server's default outputPath (US 4.7). */
export const DEFAULT_OUTPUT_PATH = '/data/output'

export interface VideoResolution {
  label: string
  width: number
  height: number
}

/** The resolution the Estimator assumes for a video without width and height (backend-api CLAUDE.md §7). */
export const DEFAULT_VIDEO_RESOLUTION: VideoResolution = { label: '720p', width: 1280, height: 720 }

/** The output resolutions offered for a video-rendering workload. */
export const VIDEO_RESOLUTION_PRESETS: VideoResolution[] = [
  { label: '480p', width: 854, height: 480 },
  DEFAULT_VIDEO_RESOLUTION,
  { label: '1080p', width: 1920, height: 1080 },
  { label: '1440p', width: 2560, height: 1440 },
  { label: '4K', width: 3840, height: 2160 },
]

/** The value of a resolution's option in the form, e.g. "1920x1080". */
export function videoResolutionValue(resolution: VideoResolution): string {
  return `${resolution.width}x${resolution.height}`
}
