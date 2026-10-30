import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Logo } from '@/components/atoms/Logo'

describe('Logo', () => {
  it('renders a 16px square icon when no size is given', () => {
    // Arrange
    const expectedSize = '16'

    // Act
    const { container } = render(<Logo />)

    // Assert
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('width', expectedSize)
    expect(svg).toHaveAttribute('height', expectedSize)
  })

  it('renders at that size when a custom size is given', () => {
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
