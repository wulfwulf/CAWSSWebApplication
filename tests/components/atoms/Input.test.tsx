import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Input } from '@/components/atoms/Input'

describe('Input', () => {
  it('renders without the error class and with aria-invalid=false when it has no error', () => {
    // Arrange
    const label = 'name'

    // Act
    render(<Input aria-label={label} />)

    // Assert
    const input = screen.getByLabelText(label)
    expect(input).not.toHaveClass('input-error')
    expect(input).toHaveAttribute('aria-invalid', 'false')
  })

  it('applies the error class and aria-invalid=true when hasError is set', () => {
    // Arrange
    const label = 'name'

    // Act
    render(<Input aria-label={label} hasError />)

    // Assert
    const input = screen.getByLabelText(label)
    expect(input).toHaveClass('input-error')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('merges the classes when a custom className is given', () => {
    // Arrange
    const className = 'extra'

    // Act
    render(<Input aria-label="name" className={className} />)

    // Assert
    expect(screen.getByLabelText('name')).toHaveClass('input', className)
  })

  it('shows the text when the user types', async () => {
    // Arrange
    const user = userEvent.setup()
    render(<Input aria-label="name" />)

    // Act
    await user.type(screen.getByLabelText('name'), 'hello')

    // Assert
    expect(screen.getByLabelText('name')).toHaveValue('hello')
  })
})
