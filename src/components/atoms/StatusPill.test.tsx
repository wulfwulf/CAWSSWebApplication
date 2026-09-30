import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusPill } from './StatusPill'

describe('StatusPill', () => {
  it('renders a label for each known StatusCode', () => {
    render(<StatusPill statusCode="running" />)
    expect(screen.getByText('Running')).toBeInTheDocument()
  })

  it('renders the failed status distinctly', () => {
    render(<StatusPill statusCode="failed" />)
    expect(screen.getByText('Failed')).toBeInTheDocument()
  })
})
