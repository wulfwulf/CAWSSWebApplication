import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkloadDetailPanel } from '@/components/organisms/WorkloadDetailPanel'
import { useWorkload } from '@/hooks/useWorkload'
import { useExecutionPlans } from '@/hooks/useExecutionPlans'
import { useWorkloadUpdates } from '@/hooks/useWorkloadUpdates'
import type { WorkloadUpdatesHandlers } from '@/hooks/useWorkloadUpdates'
import type { StatusCode, Workload } from '@/types/workload'
import type { ExecutionPlan } from '@/types/executionPlan'
import { workloadFixture } from '../../workloadFixture'

vi.mock('@/hooks/useWorkload', () => ({ useWorkload: vi.fn() }))
vi.mock('@/hooks/useExecutionPlans', () => ({ useExecutionPlans: vi.fn() }))
vi.mock('@/hooks/useWorkloadUpdates', () => ({ useWorkloadUpdates: vi.fn() }))

const NOW = new Date('2026-09-24T10:30:00Z')
const OUTPUT_HEADING = 'Output & logs'

const workload = workloadFixture({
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
})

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

// No earlier runs to compare with: one window from 09:55 until the deadline.
const noEstimatePlan: ExecutionPlan = {
  ...expectedPlan,
  estimatedRuntimeMinutes: null,
  expectedPriceDkk: null,
  windows: [{ startUtc: '2026-09-24T09:55:05Z', endUtc: '2026-09-24T14:00:00Z' }],
}

const actualRun: ExecutionPlan = {
  workloadId: 'w1',
  planType: 'Actual',
  estimatedRuntimeMinutes: 90,
  expectedPriceDkk: 2.5,
  windows: [{ startUtc: '2026-09-24T10:00:00Z', endUtc: '2026-09-24T11:30:00Z' }],
  createdAt: '2026-09-24T11:30:00Z',
}

/** Mocks the data hooks, and returns the handlers the panel gives useWorkloadUpdates on each render. */
function mockHooks({
  workloadState = withWorkload({}),
  planState = withPlans([expectedPlan]),
  connected = true,
}: {
  workloadState?: ReturnType<typeof useWorkload>
  planState?: ReturnType<typeof useExecutionPlans>
  connected?: boolean
} = {}) {
  vi.mocked(useWorkload).mockReturnValue(workloadState)
  vi.mocked(useExecutionPlans).mockReturnValue(planState)
  const captured: { handlers: WorkloadUpdatesHandlers } = { handlers: {} }
  vi.mocked(useWorkloadUpdates).mockImplementation((handlers = {}) => {
    captured.handlers = handlers
    return connected
  })
  return captured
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

  it('shows a loading state when the workload is loading', () => {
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

  it('shows "not found" when the status is success with a null workload', () => {
    // Arrange
    mockHooks({ workloadState: { workload: null, status: 'success', error: null, refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Workload not found.')
  })

  it("renders the execution plan section, without repeating the row's specs, when the workload has loaded", () => {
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

  it('does not show the status text when the workload is running (the progress block covers it)', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusText: 'Running past its planned windows - 60% done; estimated finish 14:32.' }) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByText(/Running past its planned windows/)).not.toBeInTheDocument()
  })

  it('shows why when a workload failed or was cancelled', () => {
    // Arrange
    mockHooks({ workloadState: withWorkload({ statusCode: 'failed', statusText: 'Cancelled by user' }) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('Cancelled by user')).toBeInTheDocument()
  })

  it('shows a progress bar with elapsed and remaining time when the workload is running', () => {
    // Arrange
    mockHooks()

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('30m elapsed of 1h · 30m remaining')).toBeInTheDocument()
  })

  it('shows the elapsed time without a percentage when a workload without an estimate runs', () => {
    // Arrange
    mockHooks({ planState: withPlans([noEstimatePlan]) })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('region', { name: 'Expected plan' })).toHaveTextContent(/There are no earlier runs of this type/)
    expect(screen.getByText('30m elapsed · no estimate yet')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('says it has not started yet instead of showing progress when the workload is scheduled', () => {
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

  it('keeps the original plan visible above, struck through as not having held, when the estimate was revised', () => {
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

  it('does not strike the original plan through when the run overran its windows by seconds but finished on plan', () => {
    // Arrange
    // Revised to 61 minutes at 11:00 for running past its window, but the Actual run is still 60 minutes.
    const revisedBySeconds: ExecutionPlan = {
      ...expectedPlan,
      estimatedRuntimeMinutes: 61,
      windows: [{ startUtc: '2026-09-24T11:00:00Z', endUtc: '2026-09-24T11:00:30Z' }],
      createdAt: '2026-09-24T11:00:00Z',
    }
    const actualOnPlan: ExecutionPlan = {
      ...actualRun,
      estimatedRuntimeMinutes: 60,
      windows: [{ startUtc: '2026-09-24T10:00:00Z', endUtc: '2026-09-24T11:00:10Z' }],
      createdAt: '2026-09-24T11:00:10Z',
    }
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed' }),
      planState: withPlans([expectedPlan, revisedBySeconds, actualOnPlan]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    const original = screen.getByRole('region', { name: 'Original plan' })
    expect(original).not.toHaveTextContent(/Didn't hold/)
    expect(original.querySelector('del')).toBeNull()
    const deviation = screen.getByRole('region', { name: 'Deviation from the expected run' })
    expect(deviation).toHaveTextContent('Ran as expected')
    expect(deviation).not.toHaveTextContent(/revised to/)
  })

  it('strikes the original plan through when the run overran it and took longer than expected', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed' }),
      planState: withPlans([shortPlan, revisedPlan, actualRun]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    const original = screen.getByRole('region', { name: 'Original plan' })
    expect(original).toHaveTextContent(/Didn't hold — the workload ran past it/)
    const deviation = screen.getByRole('region', { name: 'Deviation from the expected run' })
    expect(deviation).toHaveTextContent('so its estimate was revised to 1h while')
  })

  it('shows no separate original plan when the original plan is still the current one', () => {
    // Arrange
    mockHooks()

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByRole('region', { name: 'Original plan' })).not.toBeInTheDocument()
  })

  it('shows how the run deviated from the expected run when there is an Actual run', () => {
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

  it('shows the runtime and deadline but nothing to compare with when a workload without an estimate has an Actual run', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed', workloadType: 'video-rendering' }),
      planState: withPlans([noEstimatePlan, { ...actualRun, expectedPriceDkk: null }]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByRole('region', { name: 'Original plan' })).toHaveTextContent(
      'There were no earlier runs of this type and resolution to compare with, so it started as soon as it was released and ran without pauses.',
    )
    expect(screen.getByRole('region', { name: 'Actual run' })).not.toHaveTextContent(/electricity cost|unknown/)
    const deviation = screen.getByRole('region', { name: 'Deviation from the expected run' })
    expect(deviation).toHaveTextContent('No estimate to compare with')
    expect(deviation).toHaveTextContent('Actual runtime1h 30m')
    expect(deviation).toHaveTextContent('DeadlineMet')
    expect(deviation).not.toHaveTextContent(/Expected runtime|Difference/)
  })

  it('under the Actual run, says when too little memory may have slowed it down (backlog #24)', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed', peakMemoryMb: 1010, memoryBound: true }),
      planState: withPlans([expectedPlan, actualRun]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(
      screen.getByText(
        'It used 1010 of its 1024 MB RAM, so too little memory may have slowed it down. Give it more RAM or fewer vCPU next time.',
      ),
    ).toBeInTheDocument()
  })

  it('shows the memory note even when there is no deviation to compare with', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed', peakMemoryMb: 514, memoryBound: false }),
      planState: withPlans([actualRun]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByRole('region', { name: 'Deviation from the expected run' })).not.toBeInTheDocument()
    expect(screen.getByText('Peak memory: 514 of 1024 MB')).toBeInTheDocument()
  })

  it('shows the energy and CPU time under the Actual run when the workload completed', () => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'completed', cpuSeconds: 120.5, energyWh: 0.0833 }),
      planState: withPlans([expectedPlan, actualRun]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText("Energy: 0.083 Wh above the server's idle power · CPU time: 2m")).toBeInTheDocument()
  })

  it.each([
    { name: 'that ran', firstRunningAtUtc: '2026-09-15T10:05:00Z' },
    { name: 'that never ran', firstRunningAtUtc: null },
  ])('shows the energy and CPU time under the plan when a failed run $name', ({ firstRunningAtUtc }) => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode: 'failed', firstRunningAtUtc, cpuSeconds: 45, energyWh: 0.0125 }),
      planState: withPlans([expectedPlan]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText("Energy: 0.013 Wh above the server's idle power · CPU time: 45s")).toBeInTheDocument()
  })

  it.each<StatusCode>(['running', 'paused'])('shows no energy when the workload is %s', (statusCode) => {
    // Arrange
    mockHooks({
      workloadState: withWorkload({ statusCode, firstRunningAtUtc: '2026-09-15T10:05:00Z', cpuSeconds: 45, energyWh: 0.0125 }),
      planState: withPlans([expectedPlan]),
    })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.queryByText(/Energy:/)).not.toBeInTheDocument()
  })

  it.each<StatusCode>(['created', 'scheduled', 'running', 'paused', 'completed', 'failed'])(
    'never renders a Start workload button when the status is %s',
    (statusCode) => {
      // Arrange
      mockHooks({ workloadState: withWorkload({ statusCode }) })

      // Act
      render(<WorkloadDetailPanel workloadId="w1" />)

      // Assert
      expect(screen.queryByRole('button', { name: /start workload/i })).not.toBeInTheDocument()
    },
  )

  it("shows the plan's loading state when the plan is loading but the workload has loaded", () => {
    // Arrange
    mockHooks({ planState: { plans: [], status: 'loading', error: null, refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('Loading plan...')).toBeInTheDocument()
  })

  it("shows the plan's error message when the plan fails to load", () => {
    // Arrange
    mockHooks({ planState: { plans: [], status: 'error', error: 'plan boom', refetch: vi.fn() } })

    // Act
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Assert
    expect(screen.getByText('plan boom')).toBeInTheDocument()
  })

  it('polls an active workload and its plans every 30 seconds when the updates connection is down', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(NOW)
    const workloadState = withWorkload({ statusCode: 'running' })
    const planState = withPlans([expectedPlan])
    mockHooks({ workloadState, planState, connected: false })
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Act
    act(() => vi.advanceTimersByTime(30_000))

    // Assert
    expect(workloadState.refetch).toHaveBeenCalledTimes(1)
    expect(planState.refetch).toHaveBeenCalledTimes(1)
  })

  it('does not poll when the updates connection is live', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(NOW)
    const workloadState = withWorkload({ statusCode: 'running' })
    const planState = withPlans([expectedPlan])
    mockHooks({ workloadState, planState, connected: true })
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Act
    act(() => vi.advanceTimersByTime(60_000))

    // Assert
    expect(workloadState.refetch).not.toHaveBeenCalled()
    expect(planState.refetch).not.toHaveBeenCalled()
  })

  it('keeps the progress of a running workload moving when the updates connection is live', () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(NOW)
    mockHooks({ connected: true })
    render(<WorkloadDetailPanel workloadId="w1" />)

    // Act
    act(() => vi.advanceTimersByTime(60_000))

    // Assert
    expect(screen.getByText('31m elapsed of 1h · 29m remaining')).toBeInTheDocument()
  })

  it('refetches the plans when the server pushes an update for its workload', () => {
    // Arrange
    const planState = withPlans([expectedPlan])
    const captured = mockHooks({ planState })
    render(<WorkloadDetailPanel workloadId={workload.id} />)

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.({ ...workload, statusCode: 'completed' }))

    // Assert
    expect(planState.refetch).toHaveBeenCalledTimes(1)
  })

  it('does not refetch the plans when the server pushes an update for another workload', () => {
    // Arrange
    const planState = withPlans([expectedPlan])
    const captured = mockHooks({ planState })
    render(<WorkloadDetailPanel workloadId={workload.id} />)

    // Act
    act(() => captured.handlers.onWorkloadUpdated?.({ ...workload, id: 'w2' }))

    // Assert
    expect(planState.refetch).not.toHaveBeenCalled()
  })

  it('refetches the plans when the updates connection has (re)connected', () => {
    // Arrange
    const planState = withPlans([expectedPlan])
    const captured = mockHooks({ planState })
    render(<WorkloadDetailPanel workloadId={workload.id} />)

    // Act
    act(() => captured.handlers.onConnected?.())

    // Assert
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
