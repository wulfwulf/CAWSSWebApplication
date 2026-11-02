import { formatDanishDateTime } from './danishTime'
import { formatShortDuration } from './runProgress'

export function formatRam(ramMb: number): string {
  return ramMb >= 1024 ? `${(ramMb / 1024).toFixed(0)}GB` : `${ramMb}MB`
}

/** E.g. "2 vCPU". */
export function formatVCpu(vCpu: number): string {
  return `${vCpu} vCPU`
}

/** Energy with a precision that suits its size, e.g. "0.083 Wh", "12.4 Wh" or "1.25 kWh". */
export function formatEnergy(energyWh: number): string {
  if (energyWh >= 1000) return `${(energyWh / 1000).toFixed(2)} kWh`
  if (energyWh >= 10) return `${energyWh.toFixed(1)} Wh`
  return `${energyWh.toFixed(3)} Wh`
}

/** CPU time as seconds below a minute, e.g. "45s", and otherwise as a compact duration, e.g. "2h 15m". */
export function formatCpuTime(cpuSeconds: number): string {
  return cpuSeconds < 60 ? `${Math.round(cpuSeconds)}s` : formatShortDuration(cpuSeconds / 60)
}

/**
 * Danish time with a 24-hour clock, e.g. "26 Sep 2026, 18:00". 'en-GB' is used only for its
 * date/time format.
 */
export function formatDateTime(isoUtc: string): string {
  return formatDanishDateTime(isoUtc)
}
