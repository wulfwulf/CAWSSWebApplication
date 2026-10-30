import { describe, expect, it } from 'vitest'
import { formatVCpu } from '@/lib/formatWorkload'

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
