import type { SelectHTMLAttributes } from 'react'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean
}

export function Select({ hasError = false, className, children, ...rest }: SelectProps) {
  const classes = ['select', hasError ? 'input-error' : '', className].filter(Boolean).join(' ')
  return (
    <select className={classes} aria-invalid={hasError} {...rest}>
      {children}
    </select>
  )
}
