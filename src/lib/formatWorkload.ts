import { formatDanishDateTime } from './danishTime'

export function formatRam(ramMb: number): string {
  return ramMb >= 1024 ? `${(ramMb / 1024).toFixed(0)}GB` : `${ramMb}MB`
}

/** E.g. "2 vCPU". */
export function formatVCpu(vCpu: number): string {
  return `${vCpu} vCPU`
}

/**
 * Danish time with a 24-hour clock, e.g. "26 Sep 2026, 18:00". 'en-GB' is used only for its
 * date/time format.
 */
export function formatDateTime(isoUtc: string): string {
  return formatDanishDateTime(isoUtc)
}
