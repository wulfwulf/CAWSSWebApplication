import { VIDEO_RESOLUTION_PRESETS, videoResolutionValue } from '../types/workload'
import type { CreateWorkloadRequest, WorkloadType } from '../types/workload'
import { parseDanishLocal } from './danishTime'

export interface WorkloadFormValues {
  name: string
  dockerImage: string
  workloadType: WorkloadType | ''
  vCpu: string
  ramMb: string
  /** Value of an <input type="datetime-local">, i.e. local time without a timezone offset. */
  deadlineLocal: string
  sizeHintEpochs: string
  sizeHintDatasetSizeSamples: string
  sizeHintDurationSeconds: string
  sizeHintFrameRate: string
  /** A preset's videoResolutionValue, or blank when not specified. */
  sizeHintResolution: string
  /** Optional; blank means the server's default. */
  outputPath: string
}

export const EMPTY_WORKLOAD_FORM_VALUES: WorkloadFormValues = {
  name: '',
  dockerImage: '',
  workloadType: '',
  vCpu: '',
  ramMb: '',
  deadlineLocal: '',
  sizeHintEpochs: '',
  sizeHintDatasetSizeSamples: '',
  sizeHintDurationSeconds: '',
  sizeHintFrameRate: '',
  sizeHintResolution: '',
  outputPath: '',
}

export type WorkloadFormErrors = Partial<Record<keyof WorkloadFormValues, string>>

function isPositiveNumber(raw: string): boolean {
  if (raw.trim() === '') {
    return false
  }
  const value = Number(raw)
  return Number.isFinite(value) && value > 0
}

/** P.3: at most 1 GB RAM per workload, same as the server-side cap. */
const MAX_RAM_MB_PER_WORKLOAD = 1024

/** Same as the server's Workloads.OutputPath column. */
const MAX_OUTPUT_PATH_LENGTH = 255

/** Trimmed and without trailing slashes, as the server stores it; undefined when blank. */
function normalizeOutputPath(raw: string): string | undefined {
  const trimmed = raw.trim()
  return trimmed === '' ? undefined : trimmed.replace(/\/+$/, '')
}

/** The server's rules for outputPath (contracts.md), so the user learns before estimating. */
function outputPathError(raw: string): string | undefined {
  const path = normalizeOutputPath(raw)
  if (path === undefined) {
    return undefined
  }
  if (!path.startsWith('/')) {
    return 'Output path must be an absolute directory other than "/", e.g. /data/output.'
  }
  if (path.length > MAX_OUTPUT_PATH_LENGTH) {
    return `Output path must not exceed ${MAX_OUTPUT_PATH_LENGTH} characters.`
  }
  // slice(1) skips the empty segment before the leading slash.
  if (path.split('/').slice(1).some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return 'Output path must not contain ".", ".." or empty segments.'
  }
  return undefined
}

/**
 * Client-side validation. sizeHint is optional, but once one of its fields is filled in, both fields
 * for the workloadType are required.
 */
export function validateWorkloadForm(
  values: WorkloadFormValues,
  now: Date = new Date(),
): WorkloadFormErrors {
  const errors: WorkloadFormErrors = {}

  if (values.name.trim() === '') {
    errors.name = 'Name is required.'
  }

  if (values.dockerImage.trim() === '') {
    errors.dockerImage = 'Docker image is required.'
  }

  if (values.workloadType === '') {
    errors.workloadType = 'Select a workload type.'
  }

  if (!isPositiveNumber(values.vCpu)) {
    errors.vCpu = 'vCPU must be a number greater than 0.'
  }

  if (!isPositiveNumber(values.ramMb)) {
    errors.ramMb = 'RAM (MB) must be a number greater than 0.'
  } else if (Number(values.ramMb) > MAX_RAM_MB_PER_WORKLOAD) {
    errors.ramMb = `RAM (MB) must not exceed ${MAX_RAM_MB_PER_WORKLOAD} (max 1 GB per workload).`
  }

  if (values.deadlineLocal.trim() === '') {
    errors.deadlineLocal = 'Deadline is required.'
  } else {
    const deadline = parseDanishLocal(values.deadlineLocal)
    if (Number.isNaN(deadline.getTime())) {
      errors.deadlineLocal = 'Invalid deadline.'
    } else if (deadline.getTime() <= now.getTime()) {
      errors.deadlineLocal = 'Deadline must be in the future.'
    }
  }

  if (values.workloadType === 'ai-training') {
    const hasEpochs = values.sizeHintEpochs.trim() !== ''
    const hasDatasetSize = values.sizeHintDatasetSizeSamples.trim() !== ''
    if (hasEpochs || hasDatasetSize) {
      if (!isPositiveNumber(values.sizeHintEpochs)) {
        errors.sizeHintEpochs = 'Epochs must be a number greater than 0.'
      }
      if (!isPositiveNumber(values.sizeHintDatasetSizeSamples)) {
        errors.sizeHintDatasetSizeSamples = 'Data size must be a number greater than 0.'
      }
    }
  } else if (values.workloadType === 'video-rendering') {
    const hasDuration = values.sizeHintDurationSeconds.trim() !== ''
    const hasFrameRate = values.sizeHintFrameRate.trim() !== ''
    if (hasDuration || hasFrameRate) {
      if (!isPositiveNumber(values.sizeHintDurationSeconds)) {
        errors.sizeHintDurationSeconds = 'Length (seconds) must be a number greater than 0.'
      }
      if (!isPositiveNumber(values.sizeHintFrameRate)) {
        errors.sizeHintFrameRate = 'Framerate must be a number greater than 0.'
      }
    }
  }

  const outputPathMessage = outputPathError(values.outputPath)
  if (outputPathMessage) {
    errors.outputPath = outputPathMessage
  }

  return errors
}

export function isWorkloadFormValid(errors: WorkloadFormErrors): boolean {
  return Object.keys(errors).length === 0
}

/** Only call once validateWorkloadForm(values) returns no errors. */
export function toCreateWorkloadRequest(values: WorkloadFormValues): CreateWorkloadRequest {
  if (values.workloadType === '') {
    throw new Error('toCreateWorkloadRequest called with an incomplete workloadType')
  }

  const base: CreateWorkloadRequest = {
    name: values.name.trim(),
    dockerImage: values.dockerImage.trim(),
    workloadType: values.workloadType,
    vCpu: Number(values.vCpu),
    ramMb: Number(values.ramMb),
    // The deadline field is Danish wall-clock time, whatever zone the browser is in.
    deadlineUtc: parseDanishLocal(values.deadlineLocal).toISOString(),
  }
  const outputPath = normalizeOutputPath(values.outputPath)
  if (outputPath !== undefined) {
    base.outputPath = outputPath
  }

  if (
    values.workloadType === 'ai-training' &&
    values.sizeHintEpochs.trim() !== '' &&
    values.sizeHintDatasetSizeSamples.trim() !== ''
  ) {
    return {
      ...base,
      sizeHint: {
        epochs: Number(values.sizeHintEpochs),
        datasetSizeSamples: Number(values.sizeHintDatasetSizeSamples),
      },
    }
  }

  if (
    values.workloadType === 'video-rendering' &&
    values.sizeHintDurationSeconds.trim() !== '' &&
    values.sizeHintFrameRate.trim() !== ''
  ) {
    const resolution = VIDEO_RESOLUTION_PRESETS.find(
      (preset) => videoResolutionValue(preset) === values.sizeHintResolution,
    )
    return {
      ...base,
      sizeHint: {
        durationSeconds: Number(values.sizeHintDurationSeconds),
        frameRate: Number(values.sizeHintFrameRate),
        ...(resolution ? { width: resolution.width, height: resolution.height } : {}),
      },
    }
  }

  return base
}
