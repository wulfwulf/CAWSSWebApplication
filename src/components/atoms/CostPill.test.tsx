import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CostPill } from './CostPill'

describe('CostPill (presentational cost tiers only, not the Estimator algorithm - CLAUDE.md §7)', () => {
  it('renders tier 1 for a value below 1.0 DKK', () => {
    render(<CostPill valueDkk={0.5} />)
    const pill = screen.getByText('0.50 DKK')
    expect(pill).toHaveClass('cost-tier-1')
  })

  it('renders tier 2 for a value between 1.0 and 3.0 DKK', () => {
    render(<CostPill valueDkk={2} />)
    expect(screen.getByText('2.00 DKK')).toHaveClass('cost-tier-2')
  })

  it('renders tier 3 for a value between 3.0 and 7.0 DKK', () => {
    render(<CostPill valueDkk={5} />)
    expect(screen.getByText('5.00 DKK')).toHaveClass('cost-tier-3')
  })

  it('renders tier 4 for a value at or above 7.0 DKK', () => {
    render(<CostPill valueDkk={14.352} />)
    expect(screen.getByText('14.35 DKK')).toHaveClass('cost-tier-4')
  })
})
