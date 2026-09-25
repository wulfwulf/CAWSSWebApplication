import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FormField } from './FormField'

describe('FormField', () => {
  it('associates the label with the child input via htmlFor/id', () => {
    render(
      <FormField label="Workload name" htmlFor="workload-name">
        <input id="workload-name" />
      </FormField>,
    )
    expect(screen.getByLabelText('Workload name')).toBeInTheDocument()
  })

  it('does not render an error message when none is given', () => {
    render(
      <FormField label="Workload name" htmlFor="workload-name">
        <input id="workload-name" />
      </FormField>,
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders the error message with role=alert when given', () => {
    render(
      <FormField label="Workload name" htmlFor="workload-name" error="Name is required.">
        <input id="workload-name" />
      </FormField>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Name is required.')
  })
})
