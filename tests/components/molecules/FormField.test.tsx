import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FormField } from '@/components/molecules/FormField'

const LABEL = 'Workload name'

describe('FormField', () => {
  it('associates the label with the child input via htmlFor/id', () => {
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
})
