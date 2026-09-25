import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExecutionWindowRow } from './ExecutionWindowRow'

function renderRow(startUtc: string, endUtc: string) {
  return render(
    <ul>
      <ExecutionWindowRow window={{ startUtc, endUtc }} />
    </ul>,
  )
}

describe('ExecutionWindowRow', () => {
  it('formats a sub-hour duration in minutes', () => {
    renderRow('2026-09-19T02:00:00Z', '2026-09-19T02:45:00Z')
    expect(screen.getByText('· 45m')).toBeInTheDocument()
  })

  it('formats an exact-hour duration without a minutes remainder', () => {
    renderRow('2026-09-19T02:00:00Z', '2026-09-19T04:00:00Z')
    expect(screen.getByText('· 2h')).toBeInTheDocument()
  })

  it('formats an hours+minutes duration', () => {
    renderRow('2026-09-19T02:00:00Z', '2026-09-19T04:05:00Z')
    expect(screen.getByText('· 2h 5m')).toBeInTheDocument()
  })

  it('shows only the end time when the window ends on the same day', () => {
    renderRow('2026-09-19T08:00:00Z', '2026-09-19T09:05:00Z')
    const row = screen.getByRole('listitem')
    // No text space before "·" - the chip's flex gap provides the visual spacing.
    expect(row.textContent).toMatch(/19 Sept? 2026, \d\d:00 – \d\d:05\s?· 1h 5m/)
  })
})
