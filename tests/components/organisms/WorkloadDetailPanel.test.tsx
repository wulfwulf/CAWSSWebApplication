import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkloadDetailPanel } from '@/components/organisms/WorkloadDetailPanel'
import { useWorkload } from '@/hooks/useWorkload'
import { useExecutionPlans } from '@/hooks/useExecutionPlans'
import type { StatusCode, Workload } from '@/types/workload'
import type { ExecutionPlan } from '@/types/executionPlan'

vi.mock('@/hooks/useWorkload', () => ({ useWorkload: vi.fn() }))
vi.mock('@/hooks/useExecutionPlans', () => ({ useExecutionPlans: vi.fn() }))

const NOW = new Date('2026-09-24T10:30:00Z')
const OUTPUT_HEADING = 'Output & logs'

const workload: Workload = {
  id: 'w1',
  name: 'Train model',
  dockerImage: 'registry/img:tag',
  workloadType: 'ai-training',
  vCpu: 2,
  ramMb: 1024,
  deadlineUtc: '2026-09-24T14:00:00Z',
  statusCode: 'running',
  statusText: 'In progress',
  createdAt: '2026-09-24T09:55:00Z',
  firstRunningAtUtc: '2026-09-24T10:00:00Z',
}

// One 60-minute window from 10:00; "now" is 10:30 -> 50% through.
const expectedPlan: ExecutionPlan = {
  workloadId: 'w1',
  planType: 'Expected',
  estimatedRuntimeMinutes: 60,
  expectedPriceDkk: 2.5,
  windows: [{ startUtc: '2026-09-24T10:00:00Z', endUtc: '2026-09-24T11:00:00Z' }],
  createdAt: '2026-09-24T09:55:05Z',
}

// A 20-minute plan the workload overran, and the revised estimate made at 10:21.
const shortPlan: ExecutionPlan = {
  ...expectedPlan,
  estimatedRuntimeMinutes: 20,
  windows: [{ startUtc: '2026-09-24T10:00:00Z', endUtc: '2026-09-24T10:20:00Z' }],
}
const revisedPlan: ExecutionPlan = {
  ...expectedPlan,
  windows: [{ startUtc: '2026-09-24T10:20:00Z', endUtc: '2026-09-24T11:00:00Z' }],
  createdAt: '2026-09-24T10:21:00Z',
}

const actualRun: ExecutionPlan = {
  workloadId: 'w1',
  planType: 'Actual',
  estimatedRuntimeMinutes: 90,
  expectedPriceDkk: 2.5,
  windows: [{ startUtc: '2026-09-24T10:00:00Z', endUtc: '2026-09-24T11:30:00Z' }],
  createdAt: '2026-09-24T11:30:00Z',
}

function mockHooks({
  workloadState = withWorkload({}),
  planState = withPlans([expectedPlan]),
}: { workloadState?: ReturnType<typeof useWorkload>; planState?: ReturnType<typeof useExecutionPlans> } = {}) {
  vi.mocked(useWorkload).mockReturnValue(workloadState)
  vi.mocked(useExecutionPlans).mockReturnValue(planState)
}

function withWorkload(overrides: Partial<Workload>) {
  return { workload: { ...workload, ...overrides }, status: 'success', error: null, refetch: vi.fn() } as ReturnType<typeof useWorkload>
}

function withPlans(plans: ExecutionPlan[]) {
  return { plans, status: 'success', error: null, refetch: vi.fn() } as ReturnType<typeof useExecutionPlans>
}

describe('WorkloadDetailPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows a loading state while the workload is loading', () => {
    // Arrange
    mockHooks({ workloadState: { workload: null, status: 'loading', error: null, refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent('Loading workload...')
  })

  it('shows an error when the workload failed to load', () => {
    // Arrange
    mockHooks({ workloadState: { workload: null, status: 'error', error: 'boom', refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('boom')
  })

  it('treats a success status with a null workload as "not found"', () => {
    // Arrange
    mockHooks({ workloadState: { workload: null, status: 'success', error: null, refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Workload not found.')
  })

  it('renders the execution plan section on success, without repeating specs already shown in the row above', () => {
    // Arrange
    mockHooks()

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('Execution Plan')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Expected plan' })).toBeInTheDocument()
    expect(screen.queryByText('registry/img:tag')).not.toBeInTheDocument()
    expect(screen.queryByText('AI Training')).not.toBeInTheDocument()
  })

  it('does not show the status text of a running workload (the progress block covers it)', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusText: 'Running past its planned windows - 60% done; estimated finish 14:32.' }) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByText(/Running past its planned windows/)).not.toBeInTheDocument()
  })

  it('shows why a workload failed or was cancelled', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'failed', statusText: 'Cancelled by user' }) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('Cancelled by user')).toBeInTheDocument()
  })

  it('shows a progress bar with elapsed and remaining time for a running workload', () => {
    // Arrange
    mockHooks()

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('30m elapsed of 1h · 30m remaining')).toBeInTheDocument()
  })

  it('says a scheduled workload has not started yet instead of showing progress', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'scheduled', firstRunningAtUtc: null }) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText(/Not started yet/)).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('shows the revised estimate when the workload ran past its plan', () => {
    // Arrange
    mockHooks({ planState: withPlans([shortPlan, revisedPlan]) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Revised estimate' })).toBeInTheDocument()
    expect(screen.getByText('30m elapsed of 1h (re-estimated) · 30m remaining')).toBeInTheDocument()
  })

  it('keeps the original plan visible above a revised estimate, struck through as not having held', () => {
    // Arrange
    mockHooks({ planState: withPlans([shortPlan, revisedPlan]) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    const original = screen.getByRole('region', { name: 'Original plan' })
    expect(original).toHaveTextContent(/Didn't hold — the workload ran past it/)
    expect(original.querySelector('del')).toHaveTextContent('20 minutes')
    expect(original.querySelector('.execution-window-row del')).not.toBeNull()
    const headings = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(headings.indexOf('Original plan')).toBeLessThan(headings.indexOf('Revised estimate'))
  })

  it('shows the original plan above the Actual run without striking it through when it held', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'completed' }), planState: withPlans([expectedPlan, actualRun]) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    const original = screen.getByRole('region', { name: 'Original plan' })
    expect(original).not.toHaveTextContent(/Didn't hold/)
    expect(original.querySelector('del')).toBeNull()
  })

  it('shows no separate original plan while the original plan is still the current one', () => {
    // Arrange
    mockHooks()

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByRole('region', { name: 'Original plan' })).not.toBeInTheDocument()
  })

  it('under the Actual run, shows how it deviated from the expected run', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed', statusText: 'Container exited on its own' }),
      planState: withPlans([expectedPlan, actualRun]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Actual run' })).toBeInTheDocument()
    const deviation = screen.getByRole('region', { name: 'Deviation from the expected run' })
    expect(deviation).toHaveTextContent('Took 30m (50%) longer than expected')
    expect(deviation).toHaveTextContent('Expected runtime1h')
    expect(deviation).toHaveTextContent('Actual runtime1h 30m')
    expect(deviation).toHaveTextContent('+30m (+50%)')
    expect(deviation).toHaveTextContent('DeadlineMet')
    expect(deviation).toHaveTextContent('Finished 2h 30m before the deadline.')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it.each<StatusCode>(['created', 'scheduled', 'running', 'paused', 'completed', 'failed'])(
    'never renders a Start workload button (%s)',
    (statusCode) => {
      // Arrange
      mockHooks({ workloadState: withWorkload({ statusCode }) })

      // Act
      render(<WorkloadDetailPanel workloadId="w1" />)

      // Assert
      expect(screen.queryByRole('button', { name: /start workload/i })).not.toBeInTheDocument()
    },
  )

  it('shows the plan loading state independently of the workload state', () => {
    // Arrange
    mockHooks({ planState: { plans: [], status: 'loading', error: null, refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('Loading plan...')).toBeInTheDocument()
  })

  it('shows a plan error message', () => {
    // Arrange
    mockHooks({ planState: { plans: [], status: 'error', error: 'plan boom', refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('plan boom')).toBeInTheDocument()
  })

  it('refreshes an active workload and its plans every 30 seconds', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(NOW)
    const workloadState = withWorkload({ statusCode: 'running' })
    const planState = withPlans([expectedPlan])
    mockHooks({ workloadState, planState })
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Act
    vi.advanceTimersByTime(30_000)

    // Assert
    expect(workloadState.refetch).toHaveBeenCalledTimes(1)
    expect(planState.refetch).toHaveBeenCalledTimes(1)
  })

  it('offers the output and logs when the workload has been released (US 4.7)', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'completed' }) })

    // Act
    render(<WorkloadDetailPanel workloadId={workload.id} />)

    // Assert
    expect(screen.getByRole('heading', { name: OUTPUT_HEADING })).toBeInTheDocument()
  })

  it('does not offer the output or logs when the workload was never started', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'created' }) })

    // Act
    render(<WorkloadDetailPanel workloadId={workload.id} />)

    // Assert
    expect(screen.queryByRole('heading', { name: OUTPUT_HEADING })).not.toBeInTheDocument()
  })
})
