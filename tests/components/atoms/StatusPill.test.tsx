import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusPill } from '@/components/atoms/StatusPill'
import type { StatusCode } from '@/types/workload'

describe('StatusPill', () => {
  it.each<{ statusCode: StatusCode; label: string }>([
    { statusCode: 'running', label: 'Running' },
    { statusCode: 'failed', label: 'Failed' },
  ])('renders the $label label when the status is $statusCode', ({ statusCode, label }) => {
    // Arrange
    const code = statusCode

    // Act
    render(<StatusPill statusCode={code} />)

    // Assert
    expect(screen.getByText(label)).toBeInTheDocument()
  })
})
