import { describe, expect, it } from 'vitest'
import { formatVCpu, formatVCpuAmount } from '@/lib/formatWorkload'

describe('formatVCpu (backlog #27)', () => {
  it.each([
    { vCpu: 2, expected: '2 vCPU' },
    { vCpu: 0.5, expected: '0.5 vCPU' },
    { vCpu: 1.5, expected: '1.5 vCPU' },
  ])('shows $vCpu as "$expected"', ({ vCpu, expected }) => {
    // Arrange
    const amount = vCpu

    // Act
    const text = formatVCpu(amount)

    // Assert
    expect(text).toBe(expected)
  })

  it('drops float noise from a summed total', () => {
    // Arrange
    const total = 0.1 + 0.2

    // Act
    const text = formatVCpuAmount(total)

    // Assert
    expect(text).toBe('0.3')
  })
})
