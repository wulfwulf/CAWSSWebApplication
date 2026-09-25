import type { InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean
}

export function Input({ hasError = false, className, ...rest }: InputProps) {
  const classes = ['input', hasError ? 'input-error' : '', className].filter(Boolean).join(' ')
  return <input className={classes} aria-invalid={hasError} {...rest} />
}
