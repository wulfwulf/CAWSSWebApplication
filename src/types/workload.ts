import type { Narrow, Schemas } from './api'

export type WorkloadType = 'ai-training' | 'video-rendering'

export type StatusCode =
  | 'created'
  | 'scheduled'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'

export type Workload = Narrow<Schemas['WorkloadDto'], { workloadType: WorkloadType; statusCode: StatusCode }>

/**
 * The type's parameters are top-level like vCpu: ai-training requires epochs and datasetSizeSamples (integers),
 * video-rendering durationSeconds, frameRate, width and height (its resolution). A request missing one of them, or
 * with the other type's fields, is rejected with 400.
 */
export type CreateWorkloadRequest = Narrow<Schemas['CreateWorkloadRequest'], { workloadType: WorkloadType }>

/** Response of GET /api/workloads/limits: the resources a workload may ask for. */
export type WorkloadLimits = Schemas['WorkloadLimitsDto']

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
export type MemoryRecommendation = Schemas['MemoryRecommendationDto']

/** The server's default outputPath (US 4.2). */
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
