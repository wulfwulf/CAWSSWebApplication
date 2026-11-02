import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FormField } from '@/components/molecules/FormField'

const LABEL = 'Workload name'

describe('FormField', () => {
  it('associates the label with the child input when htmlFor matches its id', () => {
    // Arrange
    const inputId = 'workload-name'

    // Act
    render(
      <FormField label={LABEL} htmlFor={inputId}>
        <input id={inputId} />
      </FormField>,
    )

    // Assert
    expect(screen.getByLabelText(LABEL)).toBeInTheDocument()
  })

  it('does not render an error message when none is given', () => {
    // Arrange
    const inputId = 'workload-name'

    // Act
    render(
      <FormField label={LABEL} htmlFor={inputId}>
        <input id={inputId} />
      </FormField>,
    )

    // Assert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders the error message with role=alert when given', () => {
    // Arrange
    const error = 'Name is required.'

    // Act
    render(
      <FormField label={LABEL} htmlFor="workload-name" error={error}>
        <input id="workload-name" />
      </FormField>,
    )

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(error)
  })

  it('shows a * that screen readers skip when the field is required', () => {
    // Arrange
    const inputId = 'workload-name'

    // Act
    render(
      <FormField label={LABEL} htmlFor={inputId} required>
        <input id={inputId} />
      </FormField>,
    )

    // Assert
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByLabelText(`${LABEL} *`)).toBeInTheDocument()
  })

  it('renders the hint under the control, with the id the control points at, when a hint is given', () => {
    // Arrange
    const hint = '1–1024 MB'

    // Act
    render(
      <FormField label="RAM (MB)" htmlFor="workload-ram" hint={hint}>
        <input id="workload-ram" />
      </FormField>,
    )

    // Assert
    expect(screen.getByText(hint)).toHaveAttribute('id', 'workload-ram-hint')
  })

  it('renders the warning with role=status, apart from errors, when a warning is given', () => {
    // Arrange
    const warning = 'Comparable runs used up to 514 MB.'

    // Act
    render(
      <FormField label="RAM (MB)" htmlFor="workload-ram" warning={warning}>
        <input id="workload-ram" />
      </FormField>,
    )

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent(warning)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
