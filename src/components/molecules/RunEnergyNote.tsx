import { formatCpuTime, formatEnergy } from '../../lib/formatWorkload'
import type { Workload } from '../../types/workload'

type RunEnergyNoteProps = Pick<Workload, 'cpuSeconds' | 'energyWh'>

/**
 * Under an Actual run: the energy the run caused on the server above its idle power, and the CPU time it
 * used, as the Execution Controller measured them. Nothing while neither is known.
 */
export function RunEnergyNote({ cpuSeconds, energyWh }: RunEnergyNoteProps) {
  const parts: string[] = []
  if (energyWh != null) parts.push(`Energy: ${formatEnergy(energyWh)} above the server's idle power`)
  if (cpuSeconds != null) parts.push(`CPU time: ${formatCpuTime(cpuSeconds)}`)
  if (parts.length === 0) {
    return null
  }
  return <p className="run-energy-note">{parts.join(' · ')}</p>
}
