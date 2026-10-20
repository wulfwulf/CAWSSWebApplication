import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExecutionPlanPanel } from '@/components/organisms/ExecutionPlanPanel'
import type { ExecutionPlan } from '@/types/executionPlan'

const plan: ExecutionPlan = {
  workloadId: 'abc-123',
  planType: 'Expected',
  estimatedRuntimeMinutes: 125,
  expectedPriceDkk: 14.352,
  windows: [{ startUtc: '2026-09-19T02:00:00Z', endUtc: '2026-09-19T04:05:00Z' }],
  createdAt: '2026-09-15T10:00:05Z',
}

describe('ExecutionPlanPanel (US 3.1-3.3 — explain the plan to a non-technical user)', () => {
  it('explains runtime in hours and minutes, and the rounded price', () => {
    // Arrange
    const expectedPlan = plan

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} />)

    // Assert
    expect(screen.getByText(/2 hours and 5 minutes/)).toBeInTheDocument()
    expect(screen.getByText(/14\.35 DKK/)).toBeInTheDocument()
  })

  it.each([
    [1, '1 minute'],
    [60, '1 hour'],
    [61, '1 hour and 1 minute'],
    [120, '2 hours'],
  ])('uses the singular for one unit (%i minutes -> %s)', (estimatedRuntimeMinutes, expected) => {
    // Arrange
    const expectedPlan = { ...plan, estimatedRuntimeMinutes }

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} />)

    // Assert
    expect(screen.getByText(expected, { selector: 'strong' })).toBeInTheDocument()
  })

  it('lists the execution windows with a computed duration', () => {
    // Arrange
    const expectedPlan = plan

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} />)

    // Assert
    expect(screen.getByText(/2h 5m/)).toBeInTheDocument()
  })

  it('describes an Actual run in the past tense', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual' }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} />)

    // Assert
    expect(screen.getByText(/The workload ran for/)).toBeInTheDocument()
    expect(screen.getByText('It ran:')).toBeInTheDocument()
  })

  it('labels an Actual plan distinctly from an Expected plan', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual' }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Actual run' })).toBeInTheDocument()
  })

  it('labels a revised Expected plan and explains why', () => {
    // Arrange
    const revised = true

    // Act
    render(<ExecutionPlanPanel executionPlan={plan} revised={revised} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Revised estimate' })).toBeInTheDocument()
    expect(screen.getByText(/ran past its planned windows/)).toBeInTheDocument()
  })

  it('renders the details slot (progress / deviation) inside the panel', () => {
    // Arrange
    const details = <p>details here</p>

    // Act
    render(<ExecutionPlanPanel executionPlan={plan} details={details} />)

    // Assert
    expect(screen.getByText('details here')).toBeInTheDocument()
  })

  it('tells the user when no windows are scheduled yet', () => {
    // Arrange
    const planWithoutWindows: ExecutionPlan = { ...plan, windows: [] }

    // Act
    render(<ExecutionPlanPanel executionPlan={planWithoutWindows} />)

    // Assert
    expect(screen.getByText(/No execution windows have been scheduled yet/)).toBeInTheDocument()
  })

  it('formats a sub-hour runtime in minutes only', () => {
    // Arrange
    const shortPlan: ExecutionPlan = { ...plan, estimatedRuntimeMinutes: 45 }

    // Act
    render(<ExecutionPlanPanel executionPlan={shortPlan} />)

    // Assert
    expect(screen.getByText(/45 minutes/)).toBeInTheDocument()
  })
})
