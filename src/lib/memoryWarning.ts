import type { MemoryRecommendation, MemoryRecommendationQuery } from '../types/workload'
import { formatVCpu } from './formatWorkload'
import { selectedVideoResolution } from './validateWorkloadForm'
import type { ResourceLimits, WorkloadFormErrors, WorkloadFormValues } from './validateWorkloadForm'

/**
 * Which comparable runs to ask GET /api/workloads/memory-recommendation about (backlog #24), or null
 * until a workload type and a valid vCPU are chosen. A video is only compared with runs at its own
 * resolution, so it also waits for one to be chosen.
 */
export function memoryRecommendationQuery(
  values: WorkloadFormValues,
  errors: WorkloadFormErrors,
): MemoryRecommendationQuery | null {
  if (values.workloadType === '' || values.vCpu.trim() === '' || errors.vCpu) {
    return null
  }
  const query = { workloadType: values.workloadType, vCpu: Number(values.vCpu) }
  if (values.workloadType !== 'video-rendering') {
    return query
  }
  const resolution = selectedVideoResolution(values)
  return resolution ? { ...query, width: resolution.width, height: resolution.height } : null
}

/**
 * Backlog #24: warns, without blocking, when the entered RAM is below what comparable runs needed.
 * Null when there's no data, the RAM is empty or invalid, or it's enough. If even the maximum RAM is
 * below the recommendation, it suggests fewer vCPU (or a lower resolution) instead.
 */
export function memoryWarning(
  recommendation: MemoryRecommendation | null,
  values: WorkloadFormValues,
  errors: WorkloadFormErrors,
  limits: ResourceLimits,
): string | null {
  const recommendedRamMb = recommendation?.recommendedRamMb ?? null
  const highestPeakMemoryMb = recommendation?.highestPeakMemoryMb ?? null
  if (recommendedRamMb === null || highestPeakMemoryMb === null || values.ramMb.trim() === '' || errors.ramMb) {
    return null
  }
  const ramMb = Number(values.ramMb)
  if (ramMb >= recommendedRamMb) {
    return null
  }
  const observed =
    `Comparable runs with ${formatVCpu(Number(values.vCpu))} used up to ${highestPeakMemoryMb} MB. ` +
    `With ${ramMb} MB it may run slower or be stopped.`
  if (recommendedRamMb <= limits.maxRamMb) {
    return `${observed} Choose at least ${recommendedRamMb} MB, or fewer vCPU.`
  }
  const alternative = values.workloadType === 'video-rendering' ? 'fewer vCPU or a lower resolution' : 'fewer vCPU'
  return `${observed} Even the maximum of ${limits.maxRamMb} MB may be too little, so choose ${alternative}.`
}
