import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExecutionPlanPanel } from './ExecutionPlanPanel'
import type { ExecutionPlan } from '../../types/executionPlan'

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
    render(<ExecutionPlanPanel executionPlan={plan} />)

    expect(screen.getByText(/2 hours and 5 minutes/)).toBeInTheDocument()
    expect(screen.getByText(/14\.35 DKK/)).toBeInTheDocument()
  })

  it('lists the execution windows with a computed duration', () => {
    render(<ExecutionPlanPanel executionPlan={plan} />)

    expect(screen.getByText(/2h 5m/)).toBeInTheDocument()
  })

  it('describes an Actual run in the past tense', () => {
    render(<ExecutionPlanPanel executionPlan={{ ...plan, planType: 'Actual' }} />)
    expect(screen.getByText(/The workload ran for/)).toBeInTheDocument()
    expect(screen.getByText('It ran:')).toBeInTheDocument()
  })

  it('labels a revised Expected plan and explains why', () => {
    render(<ExecutionPlanPanel executionPlan={plan} revised />)
    expect(screen.getByRole('heading', { name: 'Revised estimate' })).toBeInTheDocument()
    expect(screen.getByText(/ran past its planned windows/)).toBeInTheDocument()
  })

  it('renders the details slot (progress / deviation) inside the panel', () => {
    render(<ExecutionPlanPanel executionPlan={plan} details={<p>details here</p>} />)
    expect(screen.getByText('details here')).toBeInTheDocument()
  })

  it('tells the user when no windows are scheduled yet', () => {
    render(<ExecutionPlanPanel executionPlan={{ ...plan, windows: [] }} />)

    expect(screen.getByText(/No execution windows have been scheduled yet/)).toBeInTheDocument()
  })

  it('formats a sub-hour runtime in minutes only', () => {
    render(<ExecutionPlanPanel executionPlan={{ ...plan, estimatedRuntimeMinutes: 45 }} />)
    expect(screen.getByText(/45 minutes/)).toBeInTheDocument()
  })

  it('labels an Actual plan distinctly from an Expected plan', () => {
    render(<ExecutionPlanPanel executionPlan={{ ...plan, planType: 'Actual' }} />)
    expect(screen.getByRole('heading', { name: 'Actual run' })).toBeInTheDocument()
  })
})
