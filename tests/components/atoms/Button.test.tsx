import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/atoms/Button'

describe('Button', () => {
  it('renders children and defaults to the primary variant', () => {
    // Arrange
    const label = 'Click me'

    // Act
    render(<Button>{label}</Button>)

    // Assert
    expect(screen.getByRole('button', { name: label })).toHaveClass('btn', 'btn-primary')
  })

  it('applies the requested variant and merges a custom className', () => {
    // Arrange
    const className = 'extra'

    // Act
    render(
      <Button variant="secondary" className={className}>
        Delete
      </Button>,
    )

    // Assert
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('btn-secondary', className)
  })

  it('shows a loading label and disables itself while isLoading is true', () => {
    // Arrange
    const isLoading = true

    // Act
    render(<Button isLoading={isLoading}>Save</Button>)

    // Assert
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled()
  })

  it('respects an explicit disabled prop independent of isLoading', () => {
    // Arrange
    const disabled = true

    // Act
    render(<Button disabled={disabled}>Save</Button>)

    // Assert
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('fires onClick when enabled', async () => {
    // Arrange
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Go</Button>)

    // Act
    await user.click(screen.getByRole('button', { name: 'Go' }))

    // Assert
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
