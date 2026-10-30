import { formatDanishDateTime } from './danishTime'

export function formatRam(ramMb: number): string {
  return ramMb >= 1024 ? `${(ramMb / 1024).toFixed(0)}GB` : `${ramMb}MB`
}

/** A vCPU amount without float noise, e.g. 2, or 0.5 for a fractional limit. */
export function formatVCpuAmount(vCpu: number): string {
  return String(Number(vCpu.toFixed(2)))
}

/** E.g. "2 vCPU". */
export function formatVCpu(vCpu: number): string {
  return `${formatVCpuAmount(vCpu)} vCPU`
}

/**
 * Danish time with a 24-hour clock, e.g. "26 Sep 2026, 18:00". 'en-GB' is used only for its
 * date/time format.
 */
export function formatDateTime(isoUtc: string): string {
  return formatDanishDateTime(isoUtc)
}
