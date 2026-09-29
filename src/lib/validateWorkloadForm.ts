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
}

export type WorkloadFormErrors = Partial<Record<keyof WorkloadFormValues, string>>

function isPositiveNumber(raw: string): boolean {
  if (raw.trim() === '') {
    return false
  }
  const value = Number(raw)
  return Number.isFinite(value) && value > 0
}

/** P.3 (CLAUDE.md §6): "at most 1 GB RAM per workload" - mirrors WorkloadService's server-side cap so
 * the error shows up here instead of only after a round trip to POST /api/workloads. */
const MAX_RAM_MB_PER_WORKLOAD = 1024

/**
 * Pure client-side validation. Mirrors the error scenarios named in FrontendDeveloper.md /
 * BackendDeveloper.md: missing dockerImage, invalid/past deadline. sizeHint stays optional as a
 * whole (CLAUDE.md §7 — a workload must never be rejected for lacking it), but if the user starts
 * filling in one of its fields, both fields for that workloadType are required so we never submit
 * a half-filled sizeHint.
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
    return {
      ...base,
      sizeHint: {
        durationSeconds: Number(values.sizeHintDurationSeconds),
        frameRate: Number(values.sizeHintFrameRate),
      },
    }
  }

  return base
}
