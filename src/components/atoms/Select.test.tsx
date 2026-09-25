import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Select } from './Select'

describe('Select', () => {
  it('renders its options without the error class by default', () => {
    render(
      <Select aria-label="type">
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    )
    const select = screen.getByLabelText('type')
    expect(select).not.toHaveClass('input-error')
    expect(select).toHaveAttribute('aria-invalid', 'false')
  })

  it('applies the error class and aria-invalid=true when hasError is set', () => {
    render(
      <Select aria-label="type" hasError>
        <option value="a">A</option>
      </Select>,
    )
    const select = screen.getByLabelText('type')
    expect(select).toHaveClass('input-error')
    expect(select).toHaveAttribute('aria-invalid', 'true')
  })

  it('lets the user pick an option', async () => {
    const user = userEvent.setup()
    render(
      <Select aria-label="type">
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    )
    await user.selectOptions(screen.getByLabelText('type'), 'b')
    expect(screen.getByLabelText('type')).toHaveValue('b')
  })
})
