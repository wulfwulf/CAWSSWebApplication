import { describe, expect, it } from 'vitest'
import { formatCpuTime, formatEnergy, formatVCpu } from '@/lib/formatWorkload'

describe('formatVCpu', () => {
  it.each([
    { vCpu: 1, expected: '1 vCPU' },
    { vCpu: 2, expected: '2 vCPU' },
  ])('shows "$expected" when the vCPU is $vCpu', ({ vCpu, expected }) => {
    // Arrange
    const amount = vCpu

    // Act
    const text = formatVCpu(amount)

    // Assert
    expect(text).toBe(expected)
  })
})

describe('formatEnergy', () => {
  it.each([
    { energyWh: 0.0833, expected: '0.083 Wh' },
    { energyWh: 12.44, expected: '12.4 Wh' },
    { energyWh: 1250, expected: '1.25 kWh' },
  ])('shows "$expected" when the energy is $energyWh Wh', ({ energyWh, expected }) => {
    // Arrange
    const energy = energyWh

    // Act
    const text = formatEnergy(energy)

    // Assert
    expect(text).toBe(expected)
  })
})

describe('formatCpuTime', () => {
  it.each([
    { cpuSeconds: 45.4, expected: '45s' },
    { cpuSeconds: 120.5, expected: '2m' },
    { cpuSeconds: 8100, expected: '2h 15m' },
  ])('shows "$expected" when the CPU time is $cpuSeconds s', ({ cpuSeconds, expected }) => {
    // Arrange
    const seconds = cpuSeconds

    // Act
    const text = formatCpuTime(seconds)

    // Assert
    expect(text).toBe(expected)
  })
})
