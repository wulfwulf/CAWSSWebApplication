import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo } from '@/components/atoms/Logo'

describe('Logo', () => {
  it('defaults to a 16px square icon', () => {
    // Arrange
    const expectedSize = '16'

    // Act
    const { container } = render(<Logo />)

    // Assert
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('width', expectedSize)
    expect(svg).toHaveAttribute('height', expectedSize)
  })

  it('accepts a custom size', () => {
    // Arrange
    const size = 28

    // Act
    const { container } = render(<Logo size={size} />)

    // Assert
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('width', String(size))
    expect(svg).toHaveAttribute('height', String(size))
  })
})
