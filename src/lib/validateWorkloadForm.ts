import { VIDEO_RESOLUTION_PRESETS, videoResolutionValue } from '../types/workload'
import type { CreateWorkloadRequest, VideoResolution, WorkloadLimits, WorkloadType } from '../types/workload'
import { parseDanishLocal } from './danishTime'
import { formatVCpu, formatVCpuAmount } from './formatWorkload'

export interface WorkloadFormValues {
  name: string
  dockerImage: string
  workloadType: WorkloadType | ''
  vCpu: string
  ramMb: string
  /** Value of an <input type="datetime-local">, i.e. local time without a timezone offset. */
  deadlineLocal: string
  epochs: string
  datasetSizeSamples: string
  durationSeconds: string
  frameRate: string
  /** A preset's videoResolutionValue, or blank until one is chosen. */
  resolution: string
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
  epochs: '',
  datasetSizeSamples: '',
  durationSeconds: '',
  frameRate: '',
  resolution: '',
  outputPath: '',
}

export type WorkloadFormErrors = Partial<Record<keyof WorkloadFormValues, string>>

/** The vCPU and RAM a workload may ask for; maxVCpu is null when it isn't known. */
export interface ResourceLimits {
  minVCpu: number
  maxVCpu: number | null
  vCpuStep: number
  maxRamMb: number
}

/** P.3: at most 2 GB RAM per workload, same as the server-side cap. */
const MAX_RAM_MB_PER_WORKLOAD = 2048

/** Used when GET /api/workloads/limits can't be fetched; the Backend API still validates. vCPU is a whole
 * number (backend-api decision log 30/10/2026). */
export const FALLBACK_RESOURCE_LIMITS: ResourceLimits = {
  minVCpu: 1,
  maxVCpu: null,
  vCpuStep: 1,
  maxRamMb: MAX_RAM_MB_PER_WORKLOAD,
}

/** RAM is given in whole MB. */
export const MIN_RAM_MB = 1

export function toResourceLimits(limits: WorkloadLimits | null): ResourceLimits {
  return limits ?? FALLBACK_RESOURCE_LIMITS
}

/** The fields Estimate needs besides the selected type's TYPE_FIELDS; the rest are optional. */
const REQUIRED_FIELDS = ['name', 'dockerImage', 'workloadType', 'vCpu', 'ramMb', 'deadlineLocal'] as const

/** The parameters each workload type requires, with the names incompleteFormHint asks for them by. */
const TYPE_FIELDS: Record<WorkloadType, { field: keyof WorkloadFormValues; label: string }[]> = {
  'ai-training': [
    { field: 'epochs', label: 'Epochs' },
    { field: 'datasetSizeSamples', label: 'Data size' },
  ],
  'video-rendering': [
    { field: 'durationSeconds', label: 'Length' },
    { field: 'frameRate', label: 'Framerate' },
    { field: 'resolution', label: 'Resolution' },
  ],
}

/** E.g. "Length, Framerate and Resolution". */
function joinLabels(labels: string[]): string {
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}` : labels[0]
}

function isBlank(raw: string): boolean {
  return raw.trim() === ''
}

function isPositiveNumber(raw: string): boolean {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0
}

/** Tolerates float noise, e.g. 0.3 / 0.1 = 2.9999999999999996. */
function isMultipleOf(value: number, step: number): boolean {
  const steps = value / step
  return Math.abs(steps - Math.round(steps)) < 1e-6
}

/** E.g. "1–2 vCPU" for whole vCPU, "0.1–10 vCPU, in steps of 0.1" for another step, or "At least 1 vCPU"
 * when the maximum isn't known. */
export function vCpuRangeHint(limits: ResourceLimits): string {
  const range =
    limits.maxVCpu === null
      ? `At least ${formatVCpu(limits.minVCpu)}`
      : `${formatVCpuAmount(limits.minVCpu)}–${formatVCpu(limits.maxVCpu)}`
  return limits.vCpuStep === 1 ? range : `${range}, in steps of ${formatVCpuAmount(limits.vCpuStep)}`
}

/** E.g. "1–2048 MB". */
export function ramRangeHint(limits: ResourceLimits): string {
  return `${MIN_RAM_MB}–${limits.maxRamMb} MB`
}

function vCpuError(raw: string, { minVCpu, maxVCpu, vCpuStep }: ResourceLimits): string | undefined {
  const value = Number(raw)
  if (!Number.isFinite(value)) {
    return 'vCPU must be a number.'
  }
  if (maxVCpu === null && value < minVCpu) {
    return `vCPU must be at least ${formatVCpuAmount(minVCpu)}.`
  }
  if (maxVCpu !== null && (value < minVCpu || value > maxVCpu)) {
    return `vCPU must be between ${formatVCpuAmount(minVCpu)} and ${formatVCpuAmount(maxVCpu)}.`
  }
  if (!isMultipleOf(value, vCpuStep)) {
    return vCpuStep === 1 ? 'vCPU must be a whole number.' : `vCPU must be a multiple of ${formatVCpuAmount(vCpuStep)}.`
  }
  return undefined
}

function ramError(raw: string, { maxRamMb }: ResourceLimits): string | undefined {
  const value = Number(raw)
  if (!Number.isInteger(value)) {
    return 'RAM (MB) must be a whole number.'
  }
  if (value < MIN_RAM_MB || value > maxRamMb) {
    return `RAM (MB) must be between ${MIN_RAM_MB} and ${maxRamMb}.`
  }
  return undefined
}

/** An empty type parameter is incompleteFormHint's job; once filled it must be a positive number. */
function typeFieldError(raw: string, message: string): string | undefined {
  return isBlank(raw) || isPositiveNumber(raw) ? undefined : message
}

/** For the fields the server stores as integers (epochs, datasetSizeSamples), so it never answers 400. */
function wholeTypeFieldError(raw: string, message: string): string | undefined {
  return isBlank(raw) || (isPositiveNumber(raw) && Number.isInteger(Number(raw))) ? undefined : message
}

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

function deadlineError(raw: string, now: Date): string | undefined {
  if (isBlank(raw)) {
    return undefined
  }
  const deadline = parseDanishLocal(raw)
  if (Number.isNaN(deadline.getTime())) {
    return 'Invalid deadline.'
  }
  return deadline.getTime() <= now.getTime() ? 'Deadline must be in the future.' : undefined
}

/**
 * Client-side validation, run on every change: a field only gets an error once it has a value that
 * breaks its rule, so an empty field never has one. A missing required field is incompleteFormHint's
 * job instead; Estimate stays disabled until the form is complete and has no errors.
 */
export function validateWorkloadForm(
  values: WorkloadFormValues,
  limits: ResourceLimits = FALLBACK_RESOURCE_LIMITS,
  now: Date = new Date(),
): WorkloadFormErrors {
  const isAiTraining = values.workloadType === 'ai-training'
  const isVideoRendering = values.workloadType === 'video-rendering'
  const candidates: WorkloadFormErrors = {
    vCpu: isBlank(values.vCpu) ? undefined : vCpuError(values.vCpu, limits),
    ramMb: isBlank(values.ramMb) ? undefined : ramError(values.ramMb, limits),
    deadlineLocal: deadlineError(values.deadlineLocal, now),
    epochs: isAiTraining
      ? wholeTypeFieldError(values.epochs, 'Epochs must be a whole number greater than 0.')
      : undefined,
    datasetSizeSamples: isAiTraining
      ? wholeTypeFieldError(values.datasetSizeSamples, 'Data size must be a whole number greater than 0.')
      : undefined,
    durationSeconds: isVideoRendering
      ? typeFieldError(values.durationSeconds, 'Length (seconds) must be a number greater than 0.')
      : undefined,
    frameRate: isVideoRendering
      ? typeFieldError(values.frameRate, 'Framerate must be a number greater than 0.')
      : undefined,
    outputPath: outputPathError(values.outputPath),
  }
  // Only fields with a message are errors, so isWorkloadFormValid can count the keys.
  return Object.fromEntries(
    Object.entries(candidates).filter(([, message]) => message !== undefined),
  ) as WorkloadFormErrors
}

export function isWorkloadFormValid(errors: WorkloadFormErrors): boolean {
  return Object.keys(errors).length === 0
}

/**
 * Why the form can't be estimated yet even without errors, or null once it is complete: a required
 * field is empty, or one of the selected type's parameters is, which it then names.
 */
export function incompleteFormHint(values: WorkloadFormValues): string | null {
  if (values.workloadType === '' || REQUIRED_FIELDS.some((field) => isBlank(values[field]))) {
    return 'Fill in every field marked * to estimate.'
  }
  const missing = TYPE_FIELDS[values.workloadType].filter(({ field }) => isBlank(values[field]))
  return missing.length > 0 ? `Fill in ${joinLabels(missing.map(({ label }) => label))} to estimate.` : null
}

/** The resolution preset chosen for a video-rendering workload, if any. */
export function selectedVideoResolution(values: WorkloadFormValues): VideoResolution | undefined {
  return VIDEO_RESOLUTION_PRESETS.find((preset) => videoResolutionValue(preset) === values.resolution)
}

/**
 * Only call once validateWorkloadForm(values) returns no errors and incompleteFormHint(values) null.
 * Only the selected type's parameters are sent: the server rejects a request with the other type's.
 */
export function toCreateWorkloadRequest(values: WorkloadFormValues): CreateWorkloadRequest {
  if (values.workloadType === '') {
    throw new Error('toCreateWorkloadRequest called with an incomplete workloadType')
  }

  const request: CreateWorkloadRequest = {
    name: values.name.trim(),
    dockerImage: values.dockerImage.trim(),
    workloadType: values.workloadType,
    vCpu: Number(values.vCpu),
    ramMb: Number(values.ramMb),
    // The deadline field is Danish wall-clock time, whatever zone the browser is in.
    deadlineUtc: parseDanishLocal(values.deadlineLocal).toISOString(),
    ...toTypeFields(values, values.workloadType),
  }
  const outputPath = normalizeOutputPath(values.outputPath)
  if (outputPath !== undefined) {
    request.outputPath = outputPath
  }
  return request
}

type TypeFields = Pick<
  CreateWorkloadRequest,
  'epochs' | 'datasetSizeSamples' | 'durationSeconds' | 'frameRate' | 'width' | 'height'
>

function toTypeFields(values: WorkloadFormValues, workloadType: WorkloadType): TypeFields {
  if (workloadType === 'ai-training') {
    return {
      epochs: Number(values.epochs),
      datasetSizeSamples: Number(values.datasetSizeSamples),
    }
  }
  // The resolution is required like the other parameters, so a video always sends width and height.
  const resolution = selectedVideoResolution(values)
  if (resolution === undefined) {
    throw new Error('toCreateWorkloadRequest called without a resolution for a video-rendering workload')
  }
  return {
    durationSeconds: Number(values.durationSeconds),
    frameRate: Number(values.frameRate),
    width: resolution.width,
    height: resolution.height,
  }
}
