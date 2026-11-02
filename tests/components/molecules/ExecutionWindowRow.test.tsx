import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExecutionWindowRow } from '@/components/molecules/ExecutionWindowRow'

function renderRow(startUtc: string, endUtc: string) {
  return render(
    <ul>
      <ExecutionWindowRow window={{ startUtc, endUtc }} />
    </ul>,
  )
}

describe('ExecutionWindowRow', () => {
  it.each([
    { name: 'in minutes when it is under an hour', endUtc: '2026-09-19T02:45:00Z', duration: '· 45m' },
    { name: 'without minutes when it is a whole number of hours', endUtc: '2026-09-19T04:00:00Z', duration: '· 2h' },
    { name: 'in hours and minutes when it has both', endUtc: '2026-09-19T04:05:00Z', duration: '· 2h 5m' },
  ])('formats the duration $name', ({ endUtc, duration }) => {
    // Arrange
    const startUtc = '2026-09-19T02:00:00Z'

    // Act
    renderRow(startUtc, endUtc)

    // Assert
    expect(screen.getByText(duration)).toBeInTheDocument()
  })

  it('shows only the end time when the window ends on the same day', () => {
    // Arrange
    const startUtc = '2026-09-19T08:00:00Z'
    const endUtc = '2026-09-19T09:05:00Z'

    // Act
    renderRow(startUtc, endUtc)

    // Assert
    // No text space before "·" - the chip's flex gap provides the visual spacing.
    expect(screen.getByRole('listitem').textContent).toMatch(/19 Sept? 2026, \d\d:00 – \d\d:05\s?· 1h 5m/)
  })
})
