import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ExecutionPlanPanel } from '@/components/organisms/ExecutionPlanPanel'
import type { ExecutionPlan } from '@/types/executionPlan'
import type { WorkloadType } from '@/types/workload'

const AI_TRAINING: WorkloadType = 'ai-training'
const NO_ESTIMATE_TEXT =
  "There are no earlier runs of this type to compare with, so it starts as soon as it's released and runs without pauses. " +
  'Its runtime is shown after the run.'

const plan: ExecutionPlan = {
  workloadId: 'abc-123',
  planType: 'Expected',
  estimatedRuntimeMinutes: 125,
  expectedPriceDkk: 14.352,
  windows: [{ startUtc: '2026-09-19T02:00:00Z', endUtc: '2026-09-19T04:05:00Z' }],
  createdAt: '2026-09-15T10:00:05Z',
}

// No earlier runs to compare with: one window from now until the deadline.
const noEstimatePlan: ExecutionPlan = {
  ...plan,
  estimatedRuntimeMinutes: null,
  expectedPriceDkk: null,
  windows: [{ startUtc: '2026-09-15T10:00:05Z', endUtc: '2026-09-19T12:00:00Z' }],
}

describe('ExecutionPlanPanel (US 3.1-3.3 — explain the plan to a non-technical user)', () => {
  it('explains the runtime in hours and minutes, and the rounded price, when the plan has an estimate', () => {
    // Arrange
    const expectedPlan = plan

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/2 hours and 5 minutes/)).toBeInTheDocument()
    expect(screen.getByText(/14\.35 DKK/)).toBeInTheDocument()
  })

  it.each([
    [1, '1 minute'],
    [60, '1 hour'],
    [61, '1 hour and 1 minute'],
    [120, '2 hours'],
  ])('uses the singular for one unit when the runtime is %i minutes (%s)', (estimatedRuntimeMinutes, expected) => {
    // Arrange
    const expectedPlan = { ...plan, estimatedRuntimeMinutes }

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(expected, { selector: 'strong' })).toBeInTheDocument()
  })

  it('lists the execution windows with their duration when the plan has windows', () => {
    // Arrange
    const expectedPlan = plan

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/2h 5m/)).toBeInTheDocument()
  })

  it('describes the run in the past tense when the plan is Actual', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual' }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/The workload ran for/)).toBeInTheDocument()
    expect(screen.getByText('It ran:')).toBeInTheDocument()
  })

  it('labels the plan distinctly from an Expected plan when it is Actual', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual' }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Actual run' })).toBeInTheDocument()
  })

  it('labels the plan and explains why when an Expected plan is revised', () => {
    // Arrange
    const revised = true

    // Act
    render(<ExecutionPlanPanel executionPlan={plan} workloadType={AI_TRAINING} revised={revised} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Revised estimate' })).toBeInTheDocument()
    expect(screen.getByText(/ran past its planned windows/)).toBeInTheDocument()
  })

  it('renders the details slot (progress / deviation) inside the panel when details are given', () => {
    // Arrange
    const details = <p>details here</p>

    // Act
    render(<ExecutionPlanPanel executionPlan={plan} workloadType={AI_TRAINING} details={details} />)

    // Assert
    expect(screen.getByText('details here')).toBeInTheDocument()
  })

  it('tells the user when no windows are scheduled yet', () => {
    // Arrange
    const planWithoutWindows: ExecutionPlan = { ...plan, windows: [] }

    // Act
    render(<ExecutionPlanPanel executionPlan={planWithoutWindows} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/No execution windows have been scheduled yet/)).toBeInTheDocument()
  })

  it('formats the runtime in minutes only when it is under an hour', () => {
    // Arrange
    const shortPlan: ExecutionPlan = { ...plan, estimatedRuntimeMinutes: 45 }

    // Act
    render(<ExecutionPlanPanel executionPlan={shortPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/45 minutes/)).toBeInTheDocument()
  })

  it('explains why and that the workload runs without pauses when a plan has no estimate', () => {
    // Arrange
    const expectedPlan = noEstimatePlan

    // Act
    render(<ExecutionPlanPanel executionPlan={expectedPlan} workloadType={AI_TRAINING} />)

    // Assert
    const panel = screen.getByRole('region', { name: 'Expected plan' })
    expect(panel).toHaveTextContent(NO_ESTIMATE_TEXT)
    expect(panel).toHaveTextContent('It can run within this window, up to the deadline:')
    expect(panel).not.toHaveTextContent(/DKK|null|minutes/)
  })

  it('names the resolution when a video has no estimate, since videos only compare with renders at theirs', () => {
    // Arrange
    const workloadType: WorkloadType = 'video-rendering'

    // Act
    render(<ExecutionPlanPanel executionPlan={noEstimatePlan} workloadType={workloadType} />)

    // Assert
    expect(screen.getByText(/There are no earlier runs of this type and resolution to compare with/)).toBeInTheDocument()
  })

  it('explains it in the past tense when an original plan has no estimate', () => {
    // Arrange
    const original = true

    // Act
    render(<ExecutionPlanPanel executionPlan={noEstimatePlan} workloadType={AI_TRAINING} original={original} />)

    // Assert
    const panel = screen.getByRole('region', { name: 'Original plan' })
    expect(panel).toHaveTextContent(
      'There were no earlier runs of this type to compare with, so it started as soon as it was released and ran without pauses.',
    )
    expect(panel).toHaveTextContent('It was allowed to run within this window, up to the deadline:')
  })

  it('leaves out the price of an Actual run when it is not known', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual', expectedPriceDkk: null }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText(/The workload ran for/)).toHaveTextContent('The workload ran for 2 hours and 5 minutes.')
    expect(screen.queryByText(/electricity cost|unknown/)).not.toBeInTheDocument()
  })

  it('says an Actual run took an unknown time when its runtime is missing', () => {
    // Arrange
    const actualPlan: ExecutionPlan = { ...plan, planType: 'Actual', estimatedRuntimeMinutes: null }

    // Act
    render(<ExecutionPlanPanel executionPlan={actualPlan} workloadType={AI_TRAINING} />)

    // Assert
    expect(screen.getByText('an unknown time', { selector: 'strong' })).toBeInTheDocument()
  })
})
