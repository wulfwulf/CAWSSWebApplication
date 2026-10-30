import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Select } from '@/components/atoms/Select'

describe('Select', () => {
  it('renders its options without the error class when it has no error', () => {
    // Arrange
    const label = 'type'

    // Act
    render(
      <Select aria-label={label}>
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    )

    // Assert
    const select = screen.getByLabelText(label)
    expect(select).not.toHaveClass('input-error')
    expect(select).toHaveAttribute('aria-invalid', 'false')
  })

  it('applies the error class and aria-invalid=true when hasError is set', () => {
    // Arrange
    const label = 'type'

    // Act
    render(
      <Select aria-label={label} hasError>
        <option value="a">A</option>
      </Select>,
    )

    // Assert
    const select = screen.getByLabelText(label)
    expect(select).toHaveClass('input-error')
    expect(select).toHaveAttribute('aria-invalid', 'true')
  })

  it('selects the option when the user picks it', async () => {
    // Arrange
    const user = userEvent.setup()
    render(
      <Select aria-label="type">
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    )

    // Act
    await user.selectOptions(screen.getByLabelText('type'), 'b')

    // Assert
    expect(screen.getByLabelText('type')).toHaveValue('b')
  })
})
