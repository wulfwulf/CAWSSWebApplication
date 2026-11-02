export type WorkloadType = 'ai-training' | 'video-rendering'

export type StatusCode =
  | 'created'
  | 'scheduled'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'

export interface Workload {
  id: string
  name: string
  dockerImage: string
  workloadType: WorkloadType
  /** A CPU-time quota, a whole number of CPUs. */
  vCpu: number
  ramMb: number
  deadlineUtc: string
  /** ai-training's parameters; null for a video, and for a legacy workload stored without them. */
  epochs?: number | null
  datasetSizeSamples?: number | null
  /**
   * video-rendering's parameters, all four required for a new video; null for an AI
   * training workload and a legacy one.
   */
  durationSeconds?: number | null
  frameRate?: number | null
  width?: number | null
  height?: number | null
  statusCode: StatusCode
  statusText: string
  createdAt: string
  /** Only set when an administrator views another user's workload (US 5.1). */
  userEmail?: string | null
  /** When the workload was first observed running; null/absent until then. */
  firstRunningAtUtc?: string | null
  /** Where its output volume is mounted in the container (US 4.7). */
  outputPath?: string
  /** The finished run's highest memory use; null/absent until it is known. */
  peakMemoryMb?: number | null
  /** Whether the run came close to its RAM limit, so too little memory may have slowed it down. */
  memoryBound?: boolean
  /** The finished run's CPU time in seconds; null/absent until it is known. */
  cpuSeconds?: number | null
  /** The energy the finished run caused on the server above its idle power, in Wh; null/absent until it is known. */
  energyWh?: number | null
}

export interface CreateWorkloadRequest {
  name: string
  dockerImage: string
  workloadType: WorkloadType
  vCpu: number
  ramMb: number
  deadlineUtc: string
  /**
   * The type's parameters, top-level like vCpu: ai-training requires epochs and
   * datasetSizeSamples (integers), video-rendering durationSeconds, frameRate, width and height (its
   * resolution). A request missing one of them, or with the other type's fields, is rejected with 400.
   */
  epochs?: number
  datasetSizeSamples?: number
  durationSeconds?: number
  frameRate?: number
  width?: number
  height?: number
  /** Absolute directory the workload writes its output to; the server defaults it to DEFAULT_OUTPUT_PATH. */
  outputPath?: string
}

/** Response of GET /api/workloads/limits: the resources a workload may ask for. */
export interface WorkloadLimits {
  maxVCpu: number
  maxRamMb: number
}

/** Query of GET /api/workloads/memory-recommendation; width and height are required for a video only. */
export interface MemoryRecommendationQuery {
  workloadType: WorkloadType
  vCpu: number
  width?: number
  height?: number
}

/**
 * Response of GET /api/workloads/memory-recommendation: what comparable completed runs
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

/** The output resolutions offered for a video-rendering workload. */
export const VIDEO_RESOLUTION_PRESETS: VideoResolution[] = [
  { label: '480p', width: 854, height: 480 },
  { label: '720p', width: 1280, height: 720 },
  { label: '1080p', width: 1920, height: 1080 },
  { label: '1440p', width: 2560, height: 1440 },
  { label: '4K', width: 3840, height: 2160 },
]

/** The value of a resolution's option in the form, e.g. "1920x1080". */
export function videoResolutionValue(resolution: VideoResolution): string {
  return `${resolution.width}x${resolution.height}`
}
