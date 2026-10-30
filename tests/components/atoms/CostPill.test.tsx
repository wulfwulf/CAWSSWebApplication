import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CostPill } from '@/components/atoms/CostPill'

describe('CostPill (presentational cost tiers only, not the Estimator algorithm - CLAUDE.md §7)', () => {
  it.each([
    { valueDkk: 0.5, text: '0.50 DKK', tier: 'cost-tier-1' },
    { valueDkk: 2, text: '2.00 DKK', tier: 'cost-tier-2' },
    { valueDkk: 5, text: '5.00 DKK', tier: 'cost-tier-3' },
    { valueDkk: 14.352, text: '14.35 DKK', tier: 'cost-tier-4' },
  ])('renders $text as $tier when the price is $valueDkk DKK', ({ valueDkk, text, tier }) => {
    // Arrange
    const value = valueDkk

    // Act
    render(<CostPill valueDkk={value} />)

    // Assert
    expect(screen.getByText(text)).toHaveClass(tier)
  })

  it('renders "unknown" without a cost tier when the price is unknown', () => {
    // Arrange
    const value = null

    // Act
    render(<CostPill valueDkk={value} />)

    // Assert
    expect(screen.getByText('unknown')).toHaveClass('cost-pill', 'cost-unknown')
  })
})
