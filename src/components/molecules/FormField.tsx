import type { ReactNode } from 'react'
import { formFieldMessageId } from '../../lib/formFieldIds'

interface FormFieldProps {
  label: string
  htmlFor: string
  /** Marks the label with *; the control itself should also get aria-required. */
  required?: boolean
  /** Shown under the control, e.g. its allowed range. */
  hint?: string
  error?: string
  /** Advice that doesn't block submitting, styled apart from an error. */
  warning?: string | null
  children: ReactNode
}

/**
 * A labelled control with its hint, error and warning. The control points at them with
 * aria-describedby={formFieldDescribedBy(htmlFor, ...)}.
 */
export function FormField({ label, htmlFor, required = false, hint, error, warning, children }: FormFieldProps) {
  return (
    <div className="form-field">
      <label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="form-field-required" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={formFieldMessageId(htmlFor, 'hint')} className="form-field-hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={formFieldMessageId(htmlFor, 'error')} className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      {warning ? (
        <p id={formFieldMessageId(htmlFor, 'warning')} className="field-warning" role="status">
          {warning}
        </p>
      ) : null}
    </div>
  )
}
