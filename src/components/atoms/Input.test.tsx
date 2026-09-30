import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Input } from './Input'

describe('Input', () => {
  it('renders without the error class and aria-invalid=false by default', () => {
    render(<Input aria-label="name" />)
    const input = screen.getByLabelText('name')
    expect(input).not.toHaveClass('input-error')
    expect(input).toHaveAttribute('aria-invalid', 'false')
  })

  it('applies the error class and aria-invalid=true when hasError is set', () => {
    render(<Input aria-label="name" hasError />)
    const input = screen.getByLabelText('name')
    expect(input).toHaveClass('input-error')
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('merges a custom className and accepts user input', async () => {
    const user = userEvent.setup()
    render(<Input aria-label="name" className="extra" />)
    const input = screen.getByLabelText('name')
    expect(input).toHaveClass('input', 'extra')
    await user.type(input, 'hello')
    expect(input).toHaveValue('hello')
  })
})
